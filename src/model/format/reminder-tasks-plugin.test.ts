import { MarkdownDocument } from "model/format/markdown";
import {
  TasksPluginFormat,
  TasksPluginReminderModel,
} from "model/format/reminder-tasks-plugin";
import { ConstantReference } from "model/ref";
import { DATE_TIME_FORMATTER, DateTime } from "model/time";
import { moment } from "model/moment";
import {
  ReminderFormatConfig,
  ReminderFormatParameterKey,
} from "./reminder-base";
import { StatusRegistry } from "./status";
import type { TaskStatus } from "./status";

describe("TasksPluginReminderLine", (): void => {
  test("parse()", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "this is a title 🔁 every hour 📅 2021-09-08 ✅ 2021-08-31",
    );
    expect(parsed.getTitle()).toBe("this is a title");
    expect(parsed.getTime()!.toString()).toBe("2021-09-08");
    expect(parsed.getDoneDate()!.toString()).toBe("2021-08-31");
    // "this is a title " (16) + "🔁 every hour " (14, 🔁 is a UTF-16
    // surrogate pair) = 30 chars before "📅"; the span covers "📅 2021-09-08"
    // (13 chars), trimmed of the trailing separator space before "✅".
    const span = parsed.computeSpan();
    expect(span.start).toBe(30);
    expect(span.end).toBe(43);
  });
  test("parse() - due date with time part", (): void => {
    const parsed = TasksPluginReminderModel.parse("task 📅 2021-09-16 10:00");
    expect(parsed.getDueDate()!.toString()).toBe("2021-09-16 10:00");
    expect(parsed.getDueDate()!.hasTimePart).toBe(true);
    // Without custom emoji, getTime() reads from the due-date symbol too.
    expect(parsed.getTime()!.toString()).toBe("2021-09-16 10:00");
  });
  test("parse() - due date without time part (unchanged)", (): void => {
    const parsed = TasksPluginReminderModel.parse("task 📅 2021-09-16");
    expect(parsed.getDueDate()!.toString()).toBe("2021-09-16");
    expect(parsed.getDueDate()!.hasTimePart).toBe(false);
  });
  test("getTitle() - remove tags", (): void => {
    const parse = (line: string) =>
      TasksPluginReminderModel.parse(line, false, true);
    expect(parse("Task1 #task 📅 2021-09-08").getTitle()).toBe("Task1");
    // nested tag
    expect(parse("Task1 #task/sub 📅 2021-09-08").getTitle()).toBe("Task1");
    // non-ASCII tag (https://github.com/uphy/obsidian-reminder/issues/169)
    expect(parse("Task1 #zokjfkdsaób 📅 2021-09-08").getTitle()).toBe("Task1");
  });
  test("getTitle() - remove the Tasks plugin's global filter (#305)", (): void => {
    const parse = (line: string, removeTags: boolean) =>
      TasksPluginReminderModel.parse(line, false, removeTags, false, "TODO");
    const parsed = parse("TODO Task1 #task 📅 2021-09-08", true);
    expect(parsed.getTitle()).toBe("Task1");
    // Only the title drops it: the line keeps the filter the Tasks plugin
    // needs to recognize the task, also across a clone (recurrence).
    expect(parsed.toMarkdown()).toBe("TODO Task1 #task 📅 2021-09-08");
    expect(parsed.clone().getTitle()).toBe("Task1");
    // Follows "Remove tags from reminder title": kept while it is off.
    expect(parse("TODO Task1 📅 2021-09-08", false).getTitle()).toBe(
      "TODO Task1",
    );
  });
  test("setDueDate() - a tag inside a code span survives a date edit", (): void => {
    // Regression guard for the tag-preservation split (#311): the tag is
    // split out of the 📅 token even when it sits inside a code span, and the
    // backtick that stays in the token is kept along with it.
    const parsed = TasksPluginReminderModel.parse(
      "Task 📅 2021-09-08 ` #mytag ` done",
    );
    parsed.setDueDate(new DateTime(moment("2026-09-01"), false));
    expect(parsed.toMarkdown()).toBe("Task 📅 2026-09-01 ` #mytag ` done");
  });
  test("a date edit replaces the date only, not the markers after it", (): void => {
    // ⏫ and ➕ are not split into tokens of their own, so they are part of the
    // text of the date before them.
    const parsed = TasksPluginReminderModel.parse(
      "Task ⏰ 2021-09-07 09:00 ⏫ 🛫 2021-09-05 ➕ 2021-09-01 ⏳ 2021-09-06 🔽 📅 2021-09-08 ^block",
      true,
    );
    parsed.setTime(new DateTime(moment("2021-10-07 10:00"), true));
    parsed.setStartDate(new DateTime(moment("2021-10-05"), false));
    parsed.setScheduledDate(new DateTime(moment("2021-10-06"), false));
    parsed.setDueDate(new DateTime(moment("2021-10-08"), false));
    expect(parsed.toMarkdown()).toBe(
      "Task ⏰ 2021-10-07 10:00 ⏫ 🛫 2021-10-05 ➕ 2021-09-01 ⏳ 2021-10-06 🔽 📅 2021-10-08 ^block",
    );
  });
  test.each([
    ["Task 📅 2021-09-08 9:00 ⏫", "Task 📅 2021-10-08 15:00 ⏫"],
    ["Task 📅 2021-09-08 10:00 PM", "Task 📅 2021-10-08 15:00"],
    ["Task 📅 2021-09-08 9:00pm ⏫", "Task 📅 2021-10-08 15:00 ⏫"],
    ["Task 📅 2021-09-08 10 apples", "Task 📅 2021-10-08 15:00 10 apples"],
  ])("a time that was not read goes with its date: %s", (line, expected) => {
    const parsed = TasksPluginReminderModel.parse(line);
    parsed.setTime(new DateTime(moment("2021-10-08 15:00"), true));
    expect(parsed.toMarkdown()).toBe(expected);
  });
  test("setTime() - date", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "this is a title 🔁 every hour 📅 2021-09-08 ✅ 2021-08-31",
    );
    parsed.setTime(new DateTime(moment("2021-09-09"), false));
    expect(parsed.getTime()!.toString()).toBe("2021-09-09");
    expect(parsed.toMarkdown()).toBe(
      "this is a title 🔁 every hour 📅 2021-09-09 ✅ 2021-08-31",
    );
    const span = parsed.computeSpan();
    expect(span.start).toBe(30);
    expect(span.end).toBe(43);
  });
  test("setTime() - due date with time part", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "this is a title 🔁 every hour 📅 2021-09-08 ✅ 2021-08-31",
    );
    parsed.setTime(new DateTime(moment("2021-09-16 10:00"), true));
    expect(parsed.getTime()!.toString()).toBe("2021-09-16 10:00");
    expect(parsed.toMarkdown()).toBe(
      "this is a title 🔁 every hour 📅 2021-09-16 10:00 ✅ 2021-08-31",
    );
  });
  test("setTime() - string", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "this is a title 🔁 every hour 📅 2021-09-08 ✅ 2021-08-31",
    );
    parsed.setRawTime("XXX");
    expect(parsed.getTime()).toBe(null);
    expect(parsed.toMarkdown()).toBe(
      "this is a title 🔁 every hour 📅 XXX ✅ 2021-08-31",
    );
    const span = parsed.computeSpan();
    expect(span.start).toBe(30);
    expect(span.end).toBe(36);
  });
  test("setTime() - append - with space", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "this is a title 🔁 every hour ✅ 2021-08-31",
    );
    parsed.setTime(new DateTime(moment("2021-09-08"), false));
    expect(parsed.getTime()!.toString()).toBe("2021-09-08");
    expect(parsed.toMarkdown()).toBe(
      "this is a title 🔁 every hour ✅ 2021-08-31 📅 2021-09-08",
    );
    // 📅 is the last token here (no trailing separator), so the span runs to
    // the very end of the line (verified against `toMarkdown().length`).
    const span = parsed.computeSpan();
    expect(span.start).toBe(43);
    expect(span.end).toBe(56);
  });
  test("setTime() - append - without space", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "this is a title 🔁every hour ✅2021-08-31",
    );
    parsed.setTime(new DateTime(moment("2021-09-08"), false));
    expect(parsed.getTime()!.toString()).toBe("2021-09-08");
    expect(parsed.toMarkdown()).toBe(
      "this is a title 🔁every hour ✅2021-08-31 📅2021-09-08",
    );
    // 📅 is again the last token, so the span runs to the end of the line.
    const span = parsed.computeSpan();
    expect(span.start).toBe(41);
    expect(span.end).toBe(53);
  });
  test("setTime() - tag after due date is preserved (#141)", (): void => {
    const parsed = TasksPluginReminderModel.parse("Task 📅 2021-09-08 #mytag");
    parsed.setTime(new DateTime(moment("2021-09-09"), false));
    expect(parsed.getTime()!.toString()).toBe("2021-09-09");
    expect(parsed.toMarkdown()).toBe("Task 📅 2021-09-09 #mytag");
  });
  test("setTime() - tag between due date and done date is preserved (#141)", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "Task 📅 2021-09-08 #mytag ✅ 2021-08-31",
    );
    parsed.setTime(new DateTime(moment("2021-09-09"), false));
    expect(parsed.getTime()!.toString()).toBe("2021-09-09");
    expect(parsed.toMarkdown()).toBe("Task 📅 2021-09-09 #mytag ✅ 2021-08-31");
  });
  test("setTime() - date without a tag still works (#141 regression guard)", (): void => {
    const parsed = TasksPluginReminderModel.parse("Task 📅 2021-09-08");
    parsed.setTime(new DateTime(moment("2021-09-09"), false));
    expect(parsed.getTime()!.toString()).toBe("2021-09-09");
    expect(parsed.toMarkdown()).toBe("Task 📅 2021-09-09");
  });
  test("setTime() - append - no advice", (): void => {
    const parsed = TasksPluginReminderModel.parse("this is a title");
    parsed.setTime(new DateTime(moment("2021-09-08"), false));
    expect(parsed.getTime()!.toString()).toBe("2021-09-08");
    expect(parsed.toMarkdown()).toBe("this is a title 📅 2021-09-08");
    // 📅 is the only/last token, so the span covers the full remaining text.
    const span = parsed.computeSpan();
    expect(span.start).toBe(16);
    expect(span.end).toBe(29);
  });
  test("modify() - default", async () => {
    await testModify({
      now: "2021-09-13",
      customEmoji: false,
      inputMarkdown: "- [ ] Task 🔁 every day 📅 2021-09-12",
      expectedMarkdown: `- [ ] Task 🔁 every day 📅 2021-09-14
- [x] Task 🔁 every day 📅 2021-09-12 ✅ 2021-09-13`,
    });
  });
  test("modify() - custom emoji", async () => {
    await testModify({
      now: "2021-09-13 09:10",
      customEmoji: true,
      inputMarkdown:
        "- [ ] Task ⏰ 2021-09-13 09:00 🔁 every day 📅 2021-09-12",
      expectedMarkdown: `- [ ] Task ⏰ 2021-09-15 09:00 🔁 every day 📅 2021-09-14
- [x] Task ⏰ 2021-09-13 09:00 🔁 every day 📅 2021-09-12 ✅ 2021-09-13`,
    });
  });
  test("modify() - custom emoji - reminder omission", async () => {
    await testModify({
      now: "2021-09-15 09:10",
      customEmoji: true,
      inputMarkdown:
        "- [ ] Task ⏰ 2021-09-13 09:00 🔁 every day 📅 2021-09-12",
      expectedMarkdown: `- [ ] Task ⏰ 2021-09-17 09:00 🔁 every day 📅 2021-09-16
- [x] Task ⏰ 2021-09-13 09:00 🔁 every day 📅 2021-09-12 ✅ 2021-09-15`,
    });
  });
  test("modify() - custom emoji - reminder emoji only", async () => {
    await testModify({
      now: "2021-09-15 09:10",
      customEmoji: true,
      inputMarkdown: "- [ ] Task ⏰ 2021-09-13 09:00",
      expectedMarkdown: undefined,
    });
  });
  test("modify() - custom emoji - reminder emoji only", async () => {
    await testModify({
      now: "2021-09-15 09:10",
      customEmoji: true,
      inputMarkdown: "- [ ] Task ⏰ 2021-09-13 09:00 📅 2021-09-13",
      expectedMarkdown:
        "- [x] Task ⏰ 2021-09-13 09:00 📅 2021-09-13 ✅ 2021-09-15",
    });
  });
  test("modify() - default - due date with time part is preserved across recurrence", async () => {
    await testModify({
      now: "2021-09-13",
      customEmoji: false,
      inputMarkdown: "- [ ] Task 🔁 every day 📅 2021-09-12 10:00",
      expectedMarkdown: `- [ ] Task 🔁 every day 📅 2021-09-14 10:00
- [x] Task 🔁 every day 📅 2021-09-12 10:00 ✅ 2021-09-13`,
    });
  });
  test("modify() - default - every month", async () => {
    await testModify({
      now: "2021-09-13",
      customEmoji: false,
      inputMarkdown: "- [ ] Task 🔁 every month on the 5th 📅 2021-09-12",
      expectedMarkdown: `- [ ] Task 🔁 every month on the 5th 📅 2021-10-05
- [x] Task 🔁 every month on the 5th 📅 2021-09-12 ✅ 2021-09-13`,
    });
  });
  test("modify() - default - every month with time", async () => {
    await testModify({
      now: "2021-09-13 09:10",
      customEmoji: true,
      inputMarkdown:
        "- [ ] Task ⏰ 2021-09-05 11:00 🔁 every month on the 5th 📅 2021-09-12",
      expectedMarkdown: `- [ ] Task ⏰ 2021-09-28 11:00 🔁 every month on the 5th 📅 2021-10-05
- [x] Task ⏰ 2021-09-05 11:00 🔁 every month on the 5th 📅 2021-09-12 ✅ 2021-09-13`,
    });
  });
  test("modify() - custom emoji - every Year preserves reminder and due dates when resolved later", async () => {
    await testModify({
      now: "2026-10-17 12:00",
      customEmoji: true,
      inputMarkdown:
        "- [ ] Valentines 🔁 every Year ⏰ 2026-01-05 📅 2026-02-14",
      expectedMarkdown: `- [ ] Valentines 🔁 every Year ⏰ 2027-01-05 📅 2027-02-14
- [x] Valentines 🔁 every Year ⏰ 2026-01-05 📅 2026-02-14 ✅ 2026-10-17`,
    });
  });
  test("modify() - custom emoji - every Year preserves reminder and due dates when resolved on due date", async () => {
    await testModify({
      now: "2026-02-14 18:00",
      customEmoji: true,
      inputMarkdown:
        "- [ ] Valentines 🔁 every Year ⏰ 2026-01-05 📅 2026-02-14",
      expectedMarkdown: `- [ ] Valentines 🔁 every Year ⏰ 2027-01-05 📅 2027-02-14
- [x] Valentines 🔁 every Year ⏰ 2026-01-05 📅 2026-02-14 ✅ 2026-02-14`,
    });
  });
  test("modify() - custom emoji - late completion keeps reminder before due date when ⏰ and 📅 fall in different periods relative to now", async () => {
    await testModify({
      now: "2026-02-08 12:00",
      customEmoji: true,
      inputMarkdown: "- [ ] Task ⏰ 2026-01-05 📅 2026-01-20 🔁 every month",
      expectedMarkdown: `- [ ] Task ⏰ 2026-02-05 📅 2026-02-20 🔁 every month
- [x] Task ⏰ 2026-01-05 📅 2026-01-20 🔁 every month ✅ 2026-02-08`,
    });
  });
  test("modify() - custom emoji - 'when done' keeps reminder offset relative to due date", async () => {
    await testModify({
      now: "2026-02-08 12:00",
      customEmoji: true,
      inputMarkdown:
        "- [ ] Task ⏰ 2026-01-05 📅 2026-01-20 🔁 every month when done",
      expectedMarkdown: `- [ ] Task ⏰ 2026-02-21 📅 2026-03-08 🔁 every month when done
- [x] Task ⏰ 2026-01-05 📅 2026-01-20 🔁 every month when done ✅ 2026-02-08`,
    });
  });
});

describe("recurrence moves ⏳ and 🛫 along with the other dates", (): void => {
  test.each<{
    name: string;
    now: string;
    customEmoji: boolean;
    dueDateFallback?: boolean;
    input: string;
    next: string;
  }>([
    {
      name: "📅 is the reference, and every gap is kept",
      now: "2026-12-23 10:00",
      customEmoji: true,
      input:
        "Task ⏰ 2026-12-22 09:00 🛫 2026-12-19 ⏳ 2026-12-21 📅 2026-12-23 🔁 every week",
      next: "Task ⏰ 2026-12-29 09:00 🛫 2026-12-26 ⏳ 2026-12-28 📅 2026-12-30 🔁 every week",
    },
    {
      name: "without a separate reminder date",
      now: "2026-12-23 10:00",
      customEmoji: false,
      input: "Task 🔁 every day 🛫 2026-12-20 ⏳ 2026-12-21 📅 2026-12-23",
      next: "Task 🔁 every day 🛫 2026-12-21 ⏳ 2026-12-22 📅 2026-12-24",
    },
    {
      name: "'when done' counts 📅 from the completion date",
      now: "2026-12-23 10:00",
      customEmoji: true,
      input:
        "Task ⏰ 2026-12-14 09:00 🛫 2026-12-10 ⏳ 2026-12-12 📅 2026-12-15 🔁 every week when done",
      next: "Task ⏰ 2026-12-29 09:00 🛫 2026-12-25 ⏳ 2026-12-27 📅 2026-12-30 🔁 every week when done",
    },
    {
      name: "the gaps are kept in days when 📅 is clamped to the end of a month",
      now: "2026-01-31 10:00",
      customEmoji: true,
      input: "Task ⏰ 2026-01-30 🛫 2026-01-24 📅 2026-01-31 🔁 every month",
      next: "Task ⏰ 2026-02-27 🛫 2026-02-21 📅 2026-02-28 🔁 every month",
    },
    {
      name: "without 📅, ⏳ is the reference rather than 🛫 or ⏰",
      now: "2026-12-23 10:00",
      customEmoji: true,
      dueDateFallback: true,
      input:
        "Task ⏰ 2026-12-18 09:00 🛫 2026-12-19 ⏳ 2026-12-21 🔁 every week on Monday",
      next: "Task ⏰ 2026-12-25 09:00 🛫 2026-12-26 ⏳ 2026-12-28 🔁 every week on Monday",
    },
    {
      name: "without 📅 and ⏳, 🛫 is the reference rather than ⏰",
      now: "2026-12-23 10:00",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏰ 2026-12-22 09:00 🛫 2026-12-21 🔁 every week on Monday",
      next: "Task ⏰ 2026-12-29 09:00 🛫 2026-12-28 🔁 every week on Monday",
    },
    {
      name: "a rule that repeats within a day counts from ⏰, which has the time",
      now: "2026-12-23 23:10",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏰ 2026-12-23 10:00 ⏳ 2026-12-23 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-24 00:00 ⏳ 2026-12-24 🔁 every 2 hours",
    },
    {
      name: "a rule with a time of day counts from ⏰, not from the start of the ⏳ day",
      now: "2026-12-23 09:05",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-23 🔁 every day at 9",
      next: "Task ⏰ 2026-12-24 09:00 ⏳ 2026-12-24 🔁 every day at 9",
    },
    {
      name: "a rule with a weekday and an hour keeps ⏳ on the weekday when ⏰ is on another day",
      now: "2026-12-23 10:00",
      customEmoji: true,
      dueDateFallback: true,
      input:
        "Task ⏰ 2026-12-18 09:00 ⏳ 2026-12-21 🔁 every week on Monday at 9",
      next: "Task ⏰ 2026-12-25 09:00 ⏳ 2026-12-28 🔁 every week on Monday at 9",
    },
    {
      name: "a rule with an hour moves past the ⏳ day when ⏰ is on another day",
      now: "2026-12-23 08:00",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏰ 2026-12-22 09:00 ⏳ 2026-12-23 🔁 every day at 9",
      next: "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-24 🔁 every day at 9",
    },
    {
      name: "a rule with two hours moves ⏰ to the later hour of the same day",
      now: "2026-12-23 09:05",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-23 🔁 every day at 9 and 17",
      next: "Task ⏰ 2026-12-23 17:00 ⏳ 2026-12-23 🔁 every day at 9 and 17",
    },
    {
      name: "a rule with an hour moves past a 📅 without a time",
      now: "2026-12-23 09:05",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏰ 2026-12-23 09:00 📅 2026-12-23 🔁 every day at 9",
      next: "Task ⏰ 2026-12-24 09:00 📅 2026-12-24 🔁 every day at 9",
    },
    ...[
      {
        name: "a ⏳ left behind by earlier versions catches up with ⏰",
        input: "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-01 🔁 every day",
        next: "Task ⏰ 2026-12-24 09:00 ⏳ 2026-12-24 🔁 every day",
      },
      {
        name: "🛫 keeps its gap to a ⏳ that catches up",
        input:
          "Task ⏰ 2026-12-23 09:00 🛫 2026-11-29 ⏳ 2026-12-01 🔁 every day",
        next: "Task ⏰ 2026-12-24 09:00 🛫 2026-12-22 ⏳ 2026-12-24 🔁 every day",
      },
      {
        name: "a ⏳ left behind with 'when done' catches up too",
        input:
          "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-01 🔁 every 3 days when done",
        next: "Task ⏰ 2026-12-26 09:00 ⏳ 2026-12-26 🔁 every 3 days when done",
      },
      {
        name: "a ⏳ left behind with a rule that names an hour catches up too",
        input: "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-01 🔁 every day at 9",
        next: "Task ⏰ 2026-12-24 09:00 ⏳ 2026-12-24 🔁 every day at 9",
      },
      {
        name: "⏰ exactly on the occurrence after ⏳ has overtaken it",
        input: "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-22 🔁 every day",
        next: "Task ⏰ 2026-12-24 09:00 ⏳ 2026-12-24 🔁 every day",
      },
      {
        name: "⏰ within one period of a rule that names an hour keeps its gap",
        input:
          "Task ⏰ 2026-12-23 09:00 ⏳ 2026-12-21 🔁 every week on Monday at 9",
        next: "Task ⏰ 2026-12-30 09:00 ⏳ 2026-12-28 🔁 every week on Monday at 9",
      },
      {
        name: "⏰ a few days after 🛫, within one period, keeps its gap",
        input: "Task ⏰ 2026-12-23 09:00 🛫 2026-12-21 🔁 every week",
        next: "Task ⏰ 2026-12-30 09:00 🛫 2026-12-28 🔁 every week",
      },
    ].map((c) => ({
      ...c,
      now: "2026-12-23 10:00",
      customEmoji: true,
      dueDateFallback: true,
    })),
    // The next two only tell something in a zone that skips midnight, e.g.
    // under `TZ=America/Santiago`, where 2026-09-06 starts at 01:00.
    {
      name: "⏰ on a day without a midnight has not overtaken ⏳",
      now: "2026-09-06 10:00",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏰ 2026-09-06 09:00 ⏳ 2026-08-31 🔁 every week",
      next: "Task ⏰ 2026-09-13 09:00 ⏳ 2026-09-07 🔁 every week",
    },
    {
      name: "a day without a midnight counts as a whole day",
      now: "2026-09-06 10:00",
      customEmoji: true,
      dueDateFallback: false,
      input: "Task ⏰ 2026-09-05 09:00 📅 2026-09-06 🔁 every day",
      next: "Task ⏰ 2026-09-06 09:00 📅 2026-09-07 🔁 every day",
    },
    {
      name: "a rule that repeats within a day counts from ⏰ when 📅 has no time",
      now: "2026-12-24 07:29",
      customEmoji: true,
      dueDateFallback: false,
      input: "Task ⏰ 2026-12-24 07:28 📅 2026-12-24 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-24 09:28 📅 2026-12-24 🔁 every 2 hours",
    },
    {
      name: "📅 moves to the next day when ⏰ passes midnight",
      now: "2026-12-24 23:10",
      customEmoji: true,
      dueDateFallback: false,
      input: "Task ⏰ 2026-12-24 23:00 📅 2026-12-25 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-25 01:00 📅 2026-12-26 🔁 every 2 hours",
    },
    {
      name: "a late Done moves ⏰ past now, and 📅 by the days that passed",
      now: "2026-12-24 10:00",
      customEmoji: true,
      dueDateFallback: false,
      input:
        "Task ⏰ 2026-12-22 07:00 ⏳ 2026-12-21 📅 2026-12-23 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-24 11:00 ⏳ 2026-12-23 📅 2026-12-25 🔁 every 2 hours",
    },
    {
      name: "'when done' counts ⏰ from the completion time",
      now: "2026-12-24 10:15",
      customEmoji: true,
      dueDateFallback: false,
      input:
        "Task ⏰ 2026-12-24 07:28 📅 2026-12-24 🔁 every 2 hours when done",
      next: "Task ⏰ 2026-12-24 12:15 📅 2026-12-24 🔁 every 2 hours when done",
    },
    {
      name: "a 📅 with a time keeps its distance to ⏰",
      now: "2026-12-24 09:05",
      customEmoji: true,
      dueDateFallback: false,
      input: "Task ⏰ 2026-12-24 09:00 📅 2026-12-24 10:00 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-24 11:00 📅 2026-12-24 12:00 🔁 every 2 hours",
    },
    {
      name: "a 📅 that is the reminder and has a time moves by hours",
      now: "2026-12-24 09:05",
      customEmoji: false,
      dueDateFallback: false,
      input: "Task ⏳ 2026-12-24 📅 2026-12-24 09:00 🔁 every 2 hours",
      next: "Task ⏳ 2026-12-24 📅 2026-12-24 11:00 🔁 every 2 hours",
    },
    {
      name: "without a time, a rule that repeats within a day moves to the next day",
      now: "2026-12-24 09:05",
      customEmoji: false,
      dueDateFallback: false,
      input: "Task ⏳ 2026-12-23 📅 2026-12-24 🔁 every 2 hours",
      next: "Task ⏳ 2026-12-24 📅 2026-12-25 🔁 every 2 hours",
    },
    {
      name: "without a time, a late Done moves to the day after now",
      now: "2026-12-24 09:05",
      customEmoji: false,
      dueDateFallback: false,
      input: "Task 📅 2026-12-20 🔁 every 2 hours",
      next: "Task 📅 2026-12-25 🔁 every 2 hours",
    },
    {
      name: "without a time, 'when done' moves to the day after now",
      now: "2026-12-24 23:50",
      customEmoji: false,
      dueDateFallback: false,
      input: "Task 📅 2026-12-20 🔁 every 2 hours when done",
      next: "Task 📅 2026-12-25 🔁 every 2 hours when done",
    },
    {
      name: "without a time, a Done before the day moves to the day after it",
      now: "2026-12-24 09:05",
      customEmoji: false,
      dueDateFallback: false,
      input: "Task 📅 2026-12-26 🔁 every 2 hours",
      next: "Task 📅 2026-12-27 🔁 every 2 hours",
    },
    {
      name: "without a time, a rule longer than a day keeps its length",
      now: "2026-12-24 09:05",
      customEmoji: false,
      dueDateFallback: false,
      input: "Task 📅 2026-12-24 🔁 every 48 hours",
      next: "Task 📅 2026-12-26 🔁 every 48 hours",
    },
    {
      name: "without a time, a rule longer than a day keeps its length with 'when done'",
      now: "2026-12-24 09:05",
      customEmoji: false,
      dueDateFallback: false,
      input: "Task 📅 2026-12-20 🔁 every 48 hours when done",
      next: "Task 📅 2026-12-26 🔁 every 48 hours when done",
    },
    {
      name: "a ⏰ without a time moves to the next day",
      now: "2026-12-24 09:05",
      customEmoji: true,
      dueDateFallback: false,
      input: "Task ⏰ 2026-12-24 📅 2026-12-24 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-25 📅 2026-12-25 🔁 every 2 hours",
    },
    {
      name: "fallback: a ⏳ without a time moves to the next day, like the ⏰ written for it",
      now: "2026-12-24 09:05",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task ⏳ 2026-12-24 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-25 ⏳ 2026-12-25 🔁 every 2 hours",
    },
    {
      name: "fallback: a 🛫 without a time moves to the next day, like the ⏰ written for it",
      now: "2026-12-24 09:05",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task 🛫 2026-12-24 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-25 🛫 2026-12-25 🔁 every 2 hours",
    },
    {
      name: "fallback: a 📅 without a time moves to the next day, like the ⏰ written for it",
      now: "2026-12-24 09:05",
      customEmoji: true,
      dueDateFallback: true,
      input: "Task 📅 2026-12-24 🔁 every 2 hours",
      next: "Task ⏰ 2026-12-25 📅 2026-12-25 🔁 every 2 hours",
    },
    {
      name: "a ⏳ with no date of its own is left alone",
      now: "2026-12-23 10:00",
      customEmoji: false,
      input: "Task 🔁 every day ⏳ someday 📅 2026-12-23",
      next: "Task 🔁 every day ⏳ someday 📅 2026-12-24",
    },
  ])(
    "$name",
    async ({
      now,
      customEmoji,
      dueDateFallback,
      input,
      next,
    }): Promise<void> => {
      await testModify({
        now,
        customEmoji,
        dueDateFallback: dueDateFallback ?? false,
        inputMarkdown: `- [ ] ${input}`,
        expectedMarkdown: `- [ ] ${next}\n- [x] ${input} ✅ ${now.slice(0, 10)}`,
      });
    },
  );
});

describe("the next occurrence has no 🆔, ⛔ or block link", (): void => {
  test.each([
    [
      "Task 🔁 every day 📅 2021-09-12 🆔 abc",
      "Task 🔁 every day 📅 2021-09-14",
    ],
    [
      "Task 🆔 a_b-1 ⛔ x1, y2 ⏫ 🔁 every day 📅 2021-09-12 #tag ^block-1",
      "Task ⏫ 🔁 every day 📅 2021-09-14 #tag",
    ],
    [
      "Task 📅 2021-09-12 🔁 every day ^block",
      "Task 📅 2021-09-14 🔁 every day",
    ],
    [
      "Task 🆔 abc #tag 🏁 delete ➕ 2021-09-01 ⛔ x1 🔁 every day 📅 2021-09-12",
      "Task #tag 🏁 delete ➕ 2021-09-01 🔁 every day 📅 2021-09-14",
    ],
    [
      "Task 🆔 abc ⌛ 2021-09-11 🔁 every day 📅 2021-09-12",
      "Task ⌛ 2021-09-11 🔁 every day 📅 2021-09-14",
    ],
    // Prose, not fields
    [
      "⛔ Do not skip meds 🔁 every day 📅 2021-09-12",
      "⛔ Do not skip meds 🔁 every day 📅 2021-09-14",
    ],
    [
      "Read `🆔 abc` docs 🔁 every day 📅 2021-09-12",
      "Read `🆔 abc` docs 🔁 every day 📅 2021-09-14",
    ],
    [
      "Read `🆔 abc` 🔁 every day 📅 2021-09-12",
      "Read `🆔 abc` 🔁 every day 📅 2021-09-14",
    ],
    [
      "Read `🆔 abc #tag` 🔁 every day 📅 2021-09-12",
      "Read `🆔 abc #tag` 🔁 every day 📅 2021-09-14",
    ],
  ])("%s", async (input, next): Promise<void> => {
    await testModify({
      now: "2021-09-13",
      customEmoji: false,
      inputMarkdown: `- [ ] ${input}`,
      expectedMarkdown: `- [ ] ${next}\n- [x] ${input} ✅ 2021-09-13`,
    });
  });
});

describe("TasksPluginReminderModel - reminder-time fallback (⏰ → 📅 → ⏳ → 🛫)", (): void => {
  test("fallback off, custom emoji off: reads 📅 regardless of ⏰/⏳/🛫 presence", (): void => {
    const spans = parseLine(
      "- [ ] Task ⏰ 2021-09-10 📅 2021-09-08 ⏳ 2021-09-05 🛫 2021-09-01",
    );
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-08");
  });

  test("legacy (fallback off, custom emoji on): 📅 without ⏰ is not recognized", (): void => {
    const spans = parseLine("- [ ] Task 📅 2021-09-08", { customEmoji: true });
    expect(spans).toHaveLength(0);
  });

  test("legacy (fallback off, custom emoji on): ⏰ + 📅 both present reads ⏰", (): void => {
    const spans = parseLine("- [ ] Task ⏰ 2021-09-10 📅 2021-09-08", {
      customEmoji: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-10");
  });

  test("legacy (fallback off, custom emoji on): ⏰ without 📅 is not recognized (unchanged)", (): void => {
    const spans = parseLine("- [ ] Task ⏰ 2021-09-10", { customEmoji: true });
    expect(spans).toHaveLength(0);
  });

  test("fallback on: falls back to 📅 when ⏰ is absent (#67)", (): void => {
    const spans = parseLine("- [ ] Task 📅 2021-09-08", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-08");
  });

  test("fallback on: falls back to ⏳ when ⏰ and 📅 are absent (#113, ⏳-only)", (): void => {
    const spans = parseLine("- [ ] Task ⏳ 2021-09-05", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-05");
  });

  test("fallback on: falls back to 🛫 when ⏰, 📅, and ⏳ are absent", (): void => {
    const spans = parseLine("- [ ] Task 🛫 2021-09-01", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-01");
  });

  test("fallback on: 📅 outranks ⏳ when both are present (intentional priority-ranking gap)", (): void => {
    const spans = parseLine("- [ ] Task 📅 2021-09-08 ⏳ 2021-09-05", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-08");
  });

  test("a marker written inside an inline code span does not arm a reminder", (): void => {
    // #338 taught the same rule for fenced blocks, one layer up in
    // MarkdownDocument.parse. An inline code span never reaches that guard: the
    // line is a real task, and the marker is prose *about* a marker.
    const spans = parseLine(
      "- [ ] `⏳` this cannot be parsed by reminder plugin ➕ 2026-08-17",
      { customEmoji: true, dueDateFallback: true },
    );
    expect(spans).toHaveLength(0);
  });

  test("a marker outside a code span still arms when the line also contains one", (): void => {
    const spans = parseLine("- [ ] `⏳` prose ⏳ 2021-09-05", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-05");
  });

  test("fallback on: a malformed ⏰ blocks fallback to a valid 📅 (presence, not validity)", (): void => {
    const spans = parseLine("- [ ] Task ⏰ not-a-date 📅 2021-09-08", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(0);
  });

  describe("appendReminder() gate parity", (): void => {
    const line = "- [ ] Task ⏰ 2021-09-13 09:00";
    const time = new DateTime(moment("2021-09-20 10:00"), true);

    test("fallback on: the ⏰-only line is already tracked, so appendReminder() only calls setTime() and does not back-fill 📅", (): void => {
      const sut = new TasksPluginFormat();
      const config = new ReminderFormatConfig();
      config.setParameterValue(
        ReminderFormatParameterKey.useCustomEmojiForTasksPlugin,
        true,
      );
      config.setParameterValue(
        ReminderFormatParameterKey.useReminderTimeFallbackForTasksPlugin,
        true,
      );
      sut.setConfig(config);
      const inserted = sut.appendReminder(line, time);
      expect(inserted!.insertedLine).toContain("⏰ 2021-09-20 10:00");
      expect(inserted!.insertedLine).not.toContain("📅");
    });

    test("fallback off: the same ⏰-only line is not tracked, so appendReminder() goes through newReminder() and back-fills 📅", (): void => {
      const sut = new TasksPluginFormat();
      const config = new ReminderFormatConfig();
      config.setParameterValue(
        ReminderFormatParameterKey.useCustomEmojiForTasksPlugin,
        true,
      );
      sut.setConfig(config);
      const inserted = sut.appendReminder(line, time);
      expect(inserted!.insertedLine).toContain("📅");
    });
  });

  describe("appendReminder() puts the caret after the date", (): void => {
    test.each([
      {
        name: "markers the plugin does not tokenise follow the date",
        line: "- [ ] Task 📅 2026-12-23 ⏫ ➕ 2026-12-20",
        beforeCaret: "- [ ] Task 📅 2026-12-24 ",
        afterCaret: "⏫ ➕ 2026-12-20",
      },
      {
        name: "a known symbol follows the date",
        line: "- [ ] Task 📅 2026-12-23 🔁 every day",
        beforeCaret: "- [ ] Task 📅 2026-12-24 ",
        afterCaret: "🔁 every day",
      },
      {
        name: "the date ends the line",
        line: "- [ ] Task 📅 2026-12-23",
        beforeCaret: "- [ ] Task 📅 2026-12-24",
        afterCaret: "",
      },
    ])("$name", ({ line, beforeCaret, afterCaret }): void => {
      const inserted = new TasksPluginFormat().appendReminder(
        line,
        new DateTime(moment("2026-12-24"), false),
      )!;
      expect(inserted.insertedLine).toBe(beforeCaret + afterCaret);
      expect(inserted.caretPosition).toBe(beforeCaret.length);
    });
  });

  describe("newReminder(): the back-filled 📅 carries only the date", (): void => {
    const time = new DateTime(moment("2099-08-30 16:45"), true);
    const newFormat = (customEmoji: boolean, fallback = false) => {
      const sut = new TasksPluginFormat();
      const config = new ReminderFormatConfig();
      config.setParameterValue(
        ReminderFormatParameterKey.useCustomEmojiForTasksPlugin,
        customEmoji,
      );
      config.setParameterValue(
        ReminderFormatParameterKey.useReminderTimeFallbackForTasksPlugin,
        fallback,
      );
      sut.setConfig(config);
      return sut;
    };

    test("custom emoji on: a line without 📅 gets ⏰ with the time and 📅 with the date only", (): void => {
      const inserted = newFormat(true).appendReminder("- [ ] Task", time);
      expect(inserted!.insertedLine).toBe(
        "- [ ] Task ⏰ 2099-08-30 16:45 📅 2099-08-30",
      );
    });

    test("custom emoji on, fallback on: the back-filled 📅 is also date-only", (): void => {
      const inserted = newFormat(true, true).appendReminder("- [ ] Task", time);
      expect(inserted!.insertedLine).toBe(
        "- [ ] Task ⏰ 2099-08-30 16:45 📅 2099-08-30",
      );
    });

    test("custom emoji on: the back-filled 📅 parses back as a date-only due date", (): void => {
      const inserted = newFormat(true).appendReminder("- [ ] Task", time);
      const model = TasksPluginReminderModel.parse(
        inserted!.insertedLine,
        true,
      );
      expect(model.getTime()!.toString()).toBe("2099-08-30 16:45");
      expect(model.getDueDate()!.toString()).toBe("2099-08-30");
    });

    test("custom emoji on: a line ending with a space gets one space before ⏰", (): void => {
      const inserted = newFormat(true).appendReminder("- [ ] Task ", time);
      expect(inserted!.insertedLine).toBe(
        "- [ ] Task ⏰ 2099-08-30 16:45 📅 2099-08-30",
      );
    });

    test("custom emoji off: a line ending with a space gets one space before 📅", (): void => {
      const inserted = newFormat(false).appendReminder("- [ ] Task ", time);
      expect(inserted!.insertedLine).toBe("- [ ] Task 📅 2099-08-30 16:45");
    });

    test.each([
      {
        name: "a line with ⏰ but no 📅 gets the new date in place, and 📅",
        customEmoji: true,
        line: "Task ⏰ 2099-08-01",
        expected: "Task ⏰ 2099-08-30 16:45 📅 2099-08-30",
      },
      {
        name: "a line with ⏰ and a tag keeps one of each",
        customEmoji: true,
        line: "Task ⏰ 2099-08-01 09:00 #tag",
        expected: "Task ⏰ 2099-08-30 16:45 #tag 📅 2099-08-30",
      },
      {
        name: "custom emoji off: ⏰ is not the reminder, so it stays",
        customEmoji: false,
        line: "Task ⏰ 2099-08-01 #tag",
        expected: "Task ⏰ 2099-08-01 #tag 📅 2099-08-30 16:45",
      },
      {
        name: "a line with only ⏳ keeps one ⏳ and one tag",
        customEmoji: true,
        line: "Task ⏳ 2099-08-01 #tag",
        expected: "Task ⏰ 2099-08-30 16:45 ⏳ 2099-08-01 #tag 📅 2099-08-30",
      },
      {
        name: "a line whose last field is 🔁 gets no space at its end",
        customEmoji: true,
        line: "Task 📅 2099-08-31 🔁 every week",
        expected: "Task ⏰ 2099-08-30 16:45 📅 2099-08-31 🔁 every week",
      },
      {
        name: "a line without a space before 📅 gets one before ⏰",
        customEmoji: true,
        line: "Task📅 2099-08-31",
        expected: "Task ⏰ 2099-08-30 16:45 📅 2099-08-31",
      },
      {
        name: "text after ⏰ that is not a date stays",
        customEmoji: true,
        line: "buy ⏰ alarm clock",
        expected: "buy ⏰ alarm clock ⏰ 2099-08-30 16:45 📅 2099-08-30",
      },
      {
        name: "text after 📅 that is not a date stays",
        customEmoji: true,
        line: "Check 📅 app",
        expected: "Check 📅 app ⏰ 2099-08-30 16:45 📅 2099-08-30",
      },
      {
        name: "custom emoji off: text after 📅 that is not a date stays",
        customEmoji: false,
        line: "Check 📅 app",
        expected: "Check 📅 app 📅 2099-08-30 16:45",
      },
      {
        name: "what follows the replaced date stays",
        customEmoji: true,
        line: "Task ⏰ 2099-08-01 🔼 🆔 abc ^blk",
        expected: "Task ⏰ 2099-08-30 16:45 🔼 🆔 abc ^blk 📅 2099-08-30",
      },
      {
        name: "a line that starts with 📅 gets no space before ⏰",
        customEmoji: true,
        line: "📅 2099-08-31",
        expected: "⏰ 2099-08-30 16:45 📅 2099-08-31",
      },
      {
        name: "an empty task gets no space at its end",
        customEmoji: true,
        line: "",
        expected: "⏰ 2099-08-30 16:45 📅 2099-08-30",
      },
    ])("$name", ({ customEmoji, line, expected }): void => {
      const inserted = newFormat(customEmoji).appendReminder(
        `- [ ] ${line}`,
        time,
      )!;
      expect(inserted.insertedLine).toBe(`- [ ] ${expected}`);
      // The caret goes right after the reminder's own date.
      expect(inserted.insertedLine.slice(0, inserted.caretPosition)).toMatch(
        /2099-08-30 16:45 ?$/,
      );
      const written = parseLine(inserted.insertedLine, { customEmoji });
      expect(written.map((s) => s.reminder.time.toString())).toEqual([
        "2099-08-30 16:45",
      ]);
    });

    describe("a date that cannot be read is replaced, not kept next to the new one", (): void => {
      const replaced: Array<[value: string, rest?: string]> = [
        ["2026-9-8"],
        ["2026/12/24"],
        ["2026.12.24"],
        ["24/12/2026"],
        ["2026年12月24日"],
        ["2026-13-45"],
        ["2026-12-30T10:00"],
        ["2026-12-30T10:00:00+09:00"],
        ["2026-9-8 10:00"],
        ["2026-9-8 9:00 PM"],
        ["[[2026-12-30]]"],
        ["[[2026-12-30]] 10:00"],
        ["[[Daily/2026-12-30|Wed]]"],
        ["2026-12-24⏫", " ⏫"],
        ["2026-9-8 ⏫ ➕ 2026-12-01 #tag ^blk", " ⏫ ➕ 2026-12-01 #tag ^blk"],
        ["2026-9-8 release notes", " release notes"],
        ["20261224"],
        ["2026-12"],
        ["12/24"],
        ["12/24/26 10:00"],
        ["9:00"],
        ["9:00 PM ⏫", " ⏫"],
        ["tomorrow"],
        ["Today 10:00 #tag", " #tag"],
      ];
      test.each(replaced)("📅 %s", (value, rest = ""): void => {
        const inserted = newFormat(false).appendReminder(
          `- [ ] Task 📅 ${value}`,
          time,
        )!;
        expect(inserted.insertedLine).toBe(
          `- [ ] Task 📅 2099-08-30 16:45${rest}`,
        );
        expect(
          parseLine(inserted.insertedLine, { customEmoji: false }).map((x) =>
            x.reminder.time.toString(),
          ),
        ).toEqual(["2099-08-30 16:45"]);
      });

      test.each([
        "app",
        "app 2026-9-8",
        "2 apples",
        "1.10.5 release",
        "1.10.5",
        "192.168.1.1",
        "12/24 party",
        "9:00 standup",
        "tomorrow's plan",
        "tomorrow buy milk",
        "2026-12-30-notes.md",
        "2026-12-30_notes",
        "[[2026-12-30 meeting]]",
        "[[Meeting]]",
        "20261",
      ])("text that stays: 📅 %s", (value): void => {
        const inserted = newFormat(false).appendReminder(
          `- [ ] Check 📅 ${value}`,
          time,
        )!;
        expect(inserted.insertedLine).toBe(
          `- [ ] Check 📅 ${value} 📅 2099-08-30 16:45`,
        );
      });

      test.each([
        {
          name: "⏰ is replaced, and a readable 📅 stays",
          line: "Task ⏰ tomorrow 📅 2099-08-31",
          expected: "Task ⏰ 2099-08-30 16:45 📅 2099-08-31",
        },
        {
          name: "⏰ goes before a 📅 that cannot be read, which is replaced too",
          line: "Task 📅 2026-9-8 ⏫",
          expected: "Task ⏰ 2099-08-30 16:45 📅 2099-08-30 ⏫",
        },
        {
          name: "⏰ goes before a ⏳ that cannot be read, which stays",
          line: "Task ⏳ 2026-9-8",
          expected: "Task ⏰ 2099-08-30 16:45 ⏳ 2026-9-8 📅 2099-08-30",
        },
        {
          name: "text in the title stays when a later 📅 cannot be read",
          line: "Check 📅 app 📅 2026-9-8",
          expected: "Check 📅 app ⏰ 2099-08-30 16:45 📅 2099-08-30",
        },
        {
          name: "a date that can be read is the one replaced",
          line: "Task ⏰ 2099-08-01 ⏰ tomorrow",
          expected: "Task ⏰ 2099-08-30 16:45 ⏰ tomorrow 📅 2099-08-30",
        },
      ])("custom emoji on: $name", ({ line, expected }): void => {
        const inserted = newFormat(true).appendReminder(`- [ ] ${line}`, time)!;
        expect(inserted.insertedLine).toBe(`- [ ] ${expected}`);
      });
    });

    test("custom emoji on: an existing 📅 is left as it is", (): void => {
      const inserted = newFormat(true).appendReminder(
        "- [ ] Task 📅 2099-09-01",
        time,
      );
      expect(inserted!.insertedLine).toContain("📅 2099-09-01");
      expect(inserted!.insertedLine).not.toContain("📅 2099-08-30");
    });

    test("custom emoji off: 📅 is the reminder itself and keeps the time", (): void => {
      const inserted = newFormat(false).appendReminder("- [ ] Task", time);
      expect(inserted!.insertedLine).toBe("- [ ] Task 📅 2099-08-30 16:45");
    });
  });

  describe("recurrence / #106: ⏰-only recurring line with no 📅", (): void => {
    test("fallback on: regenerates with an advanced ⏰ and no fabricated 📅", async () => {
      await testModify({
        now: "2021-09-13 09:10",
        customEmoji: true,
        dueDateFallback: true,
        inputMarkdown: "- [ ] Task ⏰ 2021-09-13 09:00 🔁 every day",
        expectedMarkdown: `- [ ] Task ⏰ 2021-09-14 09:00 🔁 every day
- [x] Task ⏰ 2021-09-13 09:00 🔁 every day ✅ 2021-09-13`,
      });
    });

    test("fallback off: the same line never becomes a tracked reminder (gate rejects before recurrence is reachable)", async () => {
      await testModify({
        now: "2021-09-13 09:10",
        customEmoji: true,
        dueDateFallback: false,
        inputMarkdown: "- [ ] Task ⏰ 2021-09-13 09:00 🔁 every day",
        expectedMarkdown: undefined,
      });
    });
  });

  describe("recurrence: the next occurrence does not take over the task's ids", (): void => {
    test.each([
      {
        name: "after 📅, keeping the priority",
        customEmoji: false,
        line: "Task 🔁 every day 📅 2021-09-12 🔼 🆔 abc ^blk",
        next: "Task 🔁 every day 📅 2021-09-14 🔼",
      },
      {
        name: "after ⏰",
        customEmoji: true,
        line: "Task 🔁 every day 📅 2021-09-12 ⏰ 2021-09-12 ⛔ abc, d-e ^blk",
        next: "Task 🔁 every day 📅 2021-09-14 ⏰ 2021-09-14",
      },
      {
        name: "before the other fields and a tag",
        customEmoji: false,
        line: "Task 🆔 abc ⛔ def #tag 🆔 ghi 🔁 every day 📅 2021-09-12",
        next: "Task #tag 🔁 every day 📅 2021-09-14",
      },
      {
        name: "but keeps the emoji in the description",
        customEmoji: false,
        line: "Renew 🆔 card at 2^10 `🆔 abc` 🔁 every day 📅 2021-09-12 note",
        next: "Renew 🆔 card at 2^10 `🆔 abc` 🔁 every day 📅 2021-09-14 note",
      },
      {
        name: "but keeps a comma list after 🆔, which takes a single id",
        customEmoji: false,
        line: "Renew 🆔 card, visa 🔁 every day 📅 2021-09-12",
        next: "Renew 🆔 card, visa 🔁 every day 📅 2021-09-14",
      },
    ])("$name", async ({ customEmoji, line, next }) => {
      await testModify({
        now: "2021-09-13",
        customEmoji,
        inputMarkdown: `- [ ] ${line}`,
        expectedMarkdown: `- [ ] ${next}\n- [x] ${line} ✅ 2021-09-13`,
      });
    });
  });

  describe("recurrence hasTimePart fix: date-only ⏰ stays date-only (both fallback modes)", (): void => {
    test("fallback on: date-only ⏰ recurring line (with 📅 present) regenerates without a fabricated 00:00", async () => {
      await testModify({
        now: "2021-09-13",
        customEmoji: true,
        dueDateFallback: true,
        inputMarkdown: "- [ ] Task ⏰ 2021-09-12 🔁 every day 📅 2021-09-12",
        expectedMarkdown: `- [ ] Task ⏰ 2021-09-14 🔁 every day 📅 2021-09-14
- [x] Task ⏰ 2021-09-12 🔁 every day 📅 2021-09-12 ✅ 2021-09-13`,
      });
    });

    test("fallback off: date-only ⏰ recurring line (with 📅 present) regenerates without a fabricated 00:00", async () => {
      await testModify({
        now: "2021-09-13",
        customEmoji: true,
        dueDateFallback: false,
        inputMarkdown: "- [ ] Task ⏰ 2021-09-12 🔁 every day 📅 2021-09-12",
        expectedMarkdown: `- [ ] Task ⏰ 2021-09-14 🔁 every day 📅 2021-09-14
- [x] Task ⏰ 2021-09-12 🔁 every day 📅 2021-09-12 ✅ 2021-09-13`,
      });
    });
  });
});

describe("TasksPluginFormat - done state from Tasks plugin dates (#374)", (): void => {
  test("unchecked task without done/cancelled date is not done", (): void => {
    const spans = parseLine("- [ ] Task ⏳ 2026-10-06", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.done).toBe(false);
  });

  test("custom status with a cancelled date is done", (): void => {
    const spans = parseLine("- [*] Task ⏳ 2026-10-06 ❌ 2026-10-06", {
      customEmoji: true,
      dueDateFallback: true,
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.title).toBe("Task");
    expect(spans[0]!.reminder.time.toString()).toBe("2026-10-06");
    expect(spans[0]!.reminder.done).toBe(true);
  });

  test("custom status with a done date is done", (): void => {
    const spans = parseLine("- [d] Task 📅 2026-10-06 ✅ 2026-10-06");
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.done).toBe(true);
  });

  test("a cancelled date doesn't leak into the preceding date", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "Task 📅 2026-10-06 ❌ 2026-10-07",
    );
    expect(parsed.getTime()!.toString()).toBe("2026-10-06");
    expect(parsed.getCancelledDate()!.toString()).toBe("2026-10-07");
  });
});

describe("TasksPluginFormat - global filter from the Tasks plugin (#305)", (): void => {
  test("the configured global filter is removed from the title", (): void => {
    const spans = parseLine("- [ ] TODO Buy milk 📅 2026-10-06", {
      removeTags: true,
      globalFilter: "TODO",
    });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.title).toBe("Buy milk");
  });

  test("the global filter stays while tags are not removed", (): void => {
    const spans = parseLine("- [ ] TODO Buy milk 📅 2026-10-06", {
      globalFilter: "TODO",
    });
    expect(spans[0]!.reminder.title).toBe("TODO Buy milk");
  });
});

function parseLine(
  markdown: string,
  options: {
    customEmoji?: boolean;
    dueDateFallback?: boolean;
    statuses?: Array<TaskStatus>;
    removeTags?: boolean;
    globalFilter?: string;
  } = {},
) {
  const sut = new TasksPluginFormat();
  const config = new ReminderFormatConfig();
  if (options.statuses !== undefined) {
    config.setParameterValue(
      ReminderFormatParameterKey.taskStatuses,
      new StatusRegistry(options.statuses),
    );
  }
  if (options.customEmoji !== undefined) {
    config.setParameterValue(
      ReminderFormatParameterKey.useCustomEmojiForTasksPlugin,
      options.customEmoji,
    );
  }
  if (options.dueDateFallback !== undefined) {
    config.setParameterValue(
      ReminderFormatParameterKey.useReminderTimeFallbackForTasksPlugin,
      options.dueDateFallback,
    );
  }
  if (options.removeTags !== undefined) {
    config.setParameterValue(
      ReminderFormatParameterKey.removeTagsForTasksPlugin,
      options.removeTags,
    );
  }
  if (options.globalFilter !== undefined) {
    config.setParameterValue(
      ReminderFormatParameterKey.tasksPluginGlobalFilter,
      options.globalFilter,
    );
  }
  sut.setConfig(config);
  return sut.parse(new MarkdownDocument("file", markdown));
}

async function testModify({
  now,
  customEmoji,
  dueDateFallback = false,
  statuses,
  inputMarkdown,
  expectedMarkdown,
}: {
  now: string;
  customEmoji: boolean;
  dueDateFallback?: boolean;
  statuses?: Array<TaskStatus>;
  inputMarkdown: string;
  expectedMarkdown: string | undefined;
}) {
  const doc = new MarkdownDocument("file", inputMarkdown);
  const sut = new TasksPluginFormat();
  const config = new ReminderFormatConfig();
  if (statuses !== undefined) {
    config.setParameterValue(
      ReminderFormatParameterKey.taskStatuses,
      new StatusRegistry(statuses),
    );
  }
  config.setParameterValue(
    ReminderFormatParameterKey.now,
    new DateTime(moment(now), true),
  );
  config.setParameterValue(
    ReminderFormatParameterKey.useCustomEmojiForTasksPlugin,
    customEmoji,
  );
  config.setParameterValue(
    ReminderFormatParameterKey.useReminderTimeFallbackForTasksPlugin,
    dueDateFallback,
  );
  sut.setConfig(config);

  const spans = sut.parse(doc);
  if (spans.length === 0 && expectedMarkdown === undefined) {
    return;
  }
  await sut.modify(doc, spans[0]!.reminder, { checked: true });
  expect(doc.toMarkdown()).toBe(expectedMarkdown);
}

describe("TasksPluginFormat - numbered list tasks (#258)", (): void => {
  test("parse()", (): void => {
    const spans = parseLine("1. [ ] Task 📅 2025-10-10");
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2025-10-10");
    expect(spans[0]!.reminder.title).toBe("Task");
    expect(parseLine("2) [ ] Task 📅 2025-10-10")).toHaveLength(1);
  });
  test("modify() - the next occurrence keeps the marker", async () => {
    await testModify({
      now: "2021-09-13",
      customEmoji: false,
      inputMarkdown: "1. [ ] Task 🔁 every day 📅 2021-09-12",
      expectedMarkdown: `1. [ ] Task 🔁 every day 📅 2021-09-14
1. [x] Task 🔁 every day 📅 2021-09-12 ✅ 2021-09-13`,
    });
  });
});

describe("the date must be the head of the token", (): void => {
  const opts = { customEmoji: true, dueDateFallback: true };

  test("a marker with no date of its own borrows none from later in the line", (): void => {
    expect(
      parseLine(
        "- [ ] scenario4 ⏳ without date is parsed? ➕ 2026-08-17",
        opts,
      ),
    ).toHaveLength(0);
  });

  test("a ⏰ with no date of its own does not fabricate a midnight", (): void => {
    expect(
      parseLine("- [ ] x ⏰ no date here ➕ 2026-08-17", opts),
    ).toHaveLength(0);
  });

  test("a 📅 with no date of its own borrows none", (): void => {
    expect(
      parseLine("- [ ] x 📅 no date here ➕ 2026-08-17", opts),
    ).toHaveLength(0);
  });

  test("a date that is not the first field is not the token's date", (): void => {
    // The miniature of the whole defect: lenient moment finds "2026-08-17"
    // inside "prose 2026-08-17" and hands it back as the scheduled date. The
    // Tasks plugin allows only spaces between marker and date, so this line has
    // no scheduled date at all.
    expect(parseLine("- [ ] x ⏳ prose 2026-08-17", opts)).toHaveLength(0);
  });

  test("markers the plugin does not tokenise may follow the date (⏳)", (): void => {
    // The Tasks plugin's own ➕/🆔 are not symbols here, so the token swallows
    // them. This is why a strict parse of the whole token text is the wrong fix.
    const spans = parseLine(
      "- [v] rule ⏳ 2026-08-23 ➕ 2026-08-09 🆔 an-id",
      opts,
    );
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2026-08-23");
  });

  test("markers the plugin does not tokenise may follow the date (📅)", (): void => {
    const spans = parseLine("- [ ] x 📅 2026-08-25 🆔 an-id", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2026-08-25");
  });

  test("a ⏰ keeps its time part when unknown markers follow", (): void => {
    const spans = parseLine("- [ ] x ⏰ 2026-08-25 14:30 🆔 an-id", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2026-08-25 14:30");
  });

  test("a 📅 keeps the optional time-part extension", (): void => {
    const spans = parseLine("- [ ] x 📅 2026-08-25 14:30", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2026-08-25 14:30");
  });
});

describe("TasksPluginReminderModel - duplicated symbol: the dated token wins", (): void => {
  test("a symbol in prose does not shadow the real date after it", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "talk about the 📅 emoji 📅 2026-08-20",
    );
    expect(parsed.getDueDate()!.toString()).toBe("2026-08-20");
  });
  test("two dated tokens: the LAST one wins (Tasks reads from the end)", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "x 📅 2026-08-19 stuff 📅 2026-08-20",
    );
    expect(parsed.getDueDate()!.toString()).toBe("2026-08-20");
  });
  test("no dated token: the date gets a token of its own, the prose stays", (): void => {
    const parsed = TasksPluginReminderModel.parse("talk about the 📅 emoji");
    expect(parsed.getDueDate()).toBe(null);
    parsed.setDueDate(new DateTime(moment("2026-09-01"), false));
    expect(parsed.toMarkdown()).toBe("talk about the 📅 emoji 📅 2026-09-01");
  });
  test("rewriting the date targets the dated token, not the prose one", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "talk about the 📅 emoji 📅 2026-08-20",
    );
    parsed.setDueDate(new DateTime(moment("2026-09-01"), false));
    expect(parsed.toMarkdown()).toBe("talk about the 📅 emoji 📅 2026-09-01");
  });
  test("computeSpan() covers the dated token", (): void => {
    const parsed = TasksPluginReminderModel.parse("a 📅 b 📅 2026-08-20");
    const span = parsed.computeSpan();
    expect(parsed.toMarkdown().slice(span.start, span.end)).toBe(
      "📅 2026-08-20",
    );
  });
  test("computeSpan() ends at the date, not at prose after it", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "Task 📅 2023-03-22 [reminder:: 2023-03-21T10:00]",
    );
    const span = parsed.computeSpan();
    expect(parsed.toMarkdown().slice(span.start, span.end)).toBe(
      "📅 2023-03-22",
    );
  });
  test("computeSpan() keeps the time of a due date with a time part", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "Task 📅 2023-03-22 10:00 #mytag",
    );
    const span = parsed.computeSpan();
    expect(parsed.toMarkdown().slice(span.start, span.end)).toBe(
      "📅 2023-03-22 10:00",
    );
  });
  test("⏳ via fallback: prose ⏳ does not shadow the scheduled date", (): void => {
    const parsed = TasksPluginReminderModel.parse(
      "task ⏳ soon ⏳ 2026-08-20",
      true,
      false,
      true,
    );
    expect(parsed.getTime()!.toString()).toBe("2026-08-20");
  });
});

describe("⏰ honours the Strict date format setting (📅/⏳/🛫 stay strict)", (): void => {
  // ⏰ is this plugin's own symbol with a user-configurable format, so it
  // follows the setting; the Tasks plugin's symbols are always YYYY-MM-DD on
  // their side and stay strict here.
  const opts = { customEmoji: true, dueDateFallback: true };

  function setFormat(
    dateFormat: string,
    dateTimeFormat: string,
    strict: boolean,
  ) {
    DATE_TIME_FORMATTER.setTimeFormat(
      new ConstantReference(dateFormat),
      new ConstantReference(dateTimeFormat),
      new ConstantReference(strict),
    );
  }

  afterEach(() => {
    // DATE_TIME_FORMATTER is shared module state; restore the lenient
    // defaults so these tests don't leak into other test files.
    setFormat("YYYY-MM-DD", "YYYY-MM-DD HH:mm", false);
  });

  test("lenient: a loosely formatted ⏰ date-time still parses", (): void => {
    setFormat("YYYY-MM-DD", "YYYY-MM-DD HH:mm", false);
    const spans = parseLine("- [ ] task ⏰ 2021-9-8 10:00", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.toString()).toBe("2021-09-08 10:00");
  });

  test("strict: the same loosely formatted ⏰ is rejected", (): void => {
    setFormat("YYYY-MM-DD", "YYYY-MM-DD HH:mm", true);
    expect(parseLine("- [ ] task ⏰ 2021-9-8 10:00", opts)).toHaveLength(0);
  });

  test("lenient: prose before the date still yields no date (head rule holds)", (): void => {
    setFormat("YYYY-MM-DD", "YYYY-MM-DD HH:mm", false);
    expect(
      parseLine("- [ ] x ⏰ no date here ➕ 2026-08-17", opts),
    ).toHaveLength(0);
    expect(parseLine("- [ ] x ⏰ prose 2026-08-17", opts)).toHaveLength(0);
    expect(parseLine("- [ ] x ⏰ soon 2026-08-17", opts)).toHaveLength(0);
  });

  test("lenient: 📅 does not follow the setting", (): void => {
    setFormat("YYYY-MM-DD", "YYYY-MM-DD HH:mm", false);
    expect(
      parseLine("- [ ] task 📅 2021-9-8", { customEmoji: false }),
    ).toHaveLength(0);
  });

  test("a custom multi-field format spans more fields than the Tasks formats", (): void => {
    // "MMM D, YYYY h:mm A" is five whitespace fields; a fixed cap of four
    // would silently drop the time part and parse the date-only prefix.
    setFormat("MMM D, YYYY", "MMM D, YYYY h:mm A", true);
    const spans = parseLine("- [ ] task ⏰ Sep 8, 2021 10:00 AM", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.moment().format("YYYY-MM-DD HH:mm")).toBe(
      "2021-09-08 10:00",
    );
  });

  test("custom format, lenient: trailing prose after the date is still rejected", (): void => {
    setFormat("MMM D, YYYY", "MMM D, YYYY h:mm A", false);
    const spans = parseLine("- [ ] task ⏰ Sep 8, 2021 party", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.time.moment().format("YYYY-MM-DD")).toBe(
      "2021-09-08",
    );
    expect(spans[0]!.reminder.time.hasTimePart).toBe(false);
  });
});

describe("task statuses follow the registry (scenarios 2 and 3)", (): void => {
  // The fixture vault's registry, trimmed: the two core statuses plus the
  // custom ones the scenarios exercise.
  const statuses: Array<TaskStatus> = [
    { symbol: " ", nextStatusSymbol: "x", type: "TODO" },
    { symbol: "x", nextStatusSymbol: " ", type: "DONE" },
    { symbol: "-", nextStatusSymbol: "-", type: "CANCELLED" },
    { symbol: "v", nextStatusSymbol: " ", type: "DONE" },
    { symbol: "d", nextStatusSymbol: "d", type: "CANCELLED" },
    { symbol: "w", nextStatusSymbol: "v", type: "ON_HOLD" },
  ];
  const opts = { customEmoji: true, dueDateFallback: true, statuses };

  test("scenario 2: Done on a [w] writes [v], not [x]", async () => {
    await testModify({
      now: "2026-08-18",
      customEmoji: true,
      dueDateFallback: true,
      statuses,
      inputMarkdown: "- [w] waiting task ⏳ 2026-08-17",
      expectedMarkdown: "- [v] waiting task ⏳ 2026-08-17 ✅ 2026-08-18",
    });
  });

  test("scenario 3: a cancelled [-] does not arm", (): void => {
    const spans = parseLine("- [-] cancelled ⏳ 2026-08-17", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.done).toBe(true);
  });

  test("[v] and [d] count as done (armed today only by luck of x/-)", (): void => {
    for (const symbol of ["v", "d"]) {
      const spans = parseLine(`- [${symbol}] closed ⏳ 2026-08-17`, opts);
      expect(spans).toHaveLength(1);
      expect(spans[0]!.reminder.done).toBe(true);
    }
  });

  test("a registry-unchecked symbol with a done or cancelled date is still done (#374)", (): void => {
    for (const markdown of [
      "- [w] waiting ⏳ 2026-08-17 ✅ 2026-08-18",
      "- [w] waiting ⏳ 2026-08-17 ❌ 2026-08-18",
    ]) {
      const spans = parseLine(markdown, opts);
      expect(spans).toHaveLength(1);
      expect(spans[0]!.reminder.done).toBe(true);
    }
  });

  test("[w] is not done — an ON_HOLD line still reminds", (): void => {
    const spans = parseLine("- [w] waiting ⏳ 2026-08-17", opts);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.done).toBe(false);
  });

  test("Done on a [w] whose prose repeats ⏳ writes [v] after the dated token (#360)", async () => {
    // Combines the registry (#361: [w] completes to [v]) with the dated token
    // winning over a prose one (#360). Without #360 the prose ⏳ shadows the
    // date and the line never parses; without #361 Done writes [x].
    await testModify({
      now: "2026-08-18",
      customEmoji: true,
      dueDateFallback: true,
      statuses,
      inputMarkdown: "- [w] waiting ⏳ soon ⏳ 2026-08-17",
      expectedMarkdown: "- [v] waiting ⏳ soon ⏳ 2026-08-17 ✅ 2026-08-18",
    });
  });

  test("without a registry, Done keeps writing [x] (historical)", async () => {
    await testModify({
      now: "2026-08-18",
      customEmoji: true,
      dueDateFallback: true,
      inputMarkdown: "- [ ] plain task ⏳ 2026-08-17",
      expectedMarkdown: "- [x] plain task ⏳ 2026-08-17 ✅ 2026-08-18",
    });
  });

  test("recurrence: completing a [w] leaves a [ ] next occurrence and a [v] done line", async () => {
    await testModify({
      now: "2026-08-18",
      customEmoji: true,
      dueDateFallback: true,
      statuses,
      inputMarkdown: "- [w] chores 🔁 every day ⏳ 2026-08-17",
      // This test is about the status symbols: [ ] next, [v] done.
      expectedMarkdown: `- [ ] chores ⏰ 2026-08-19 🔁 every day ⏳ 2026-08-19
- [v] chores 🔁 every day ⏳ 2026-08-17 ✅ 2026-08-18`,
    });
  });

  test("recurrence: completing a late [w] with ⏰ and 📅 keeps their offset (#384)", async () => {
    // Combines the registry (#361: [w] completes to [v], the next occurrence
    // starts at [ ]) with #384's anchored recurrence: 📅 advances to the next
    // Monday after now, and ⏰ moves by the same number of days. Without #361
    // the lines read [x]/[ ]; without #384 both dates jump to now + 1 week.
    await testModify({
      now: "2026-08-18",
      customEmoji: true,
      statuses,
      inputMarkdown: "- [w] chores ⏰ 2026-08-03 📅 2026-08-10 🔁 every week",
      expectedMarkdown: `- [ ] chores ⏰ 2026-08-17 📅 2026-08-24 🔁 every week
- [v] chores ⏰ 2026-08-03 📅 2026-08-10 🔁 every week ✅ 2026-08-18`,
    });
  });
});

describe("done date with ✅ in the description", (): void => {
  test.each(["today", "9:00", "12/24", "9:00 #tag"])(
    "Done keeps the text of `✅ %s`",
    async (text) => {
      const doc = new MarkdownDocument(
        "file",
        `- [ ] Mark ✅ ${text} 📅 2026-12-24`,
      );
      const sut = new TasksPluginFormat();
      const config = new ReminderFormatConfig();
      config.setParameterValue(
        ReminderFormatParameterKey.now,
        new DateTime(moment("2026-12-24 10:00"), true),
      );
      sut.setConfig(config);
      const spans = sut.parse(doc);
      expect(spans).toHaveLength(1);
      await sut.modify(doc, spans[0]!.reminder, { checked: true });
      expect(doc.toMarkdown()).toBe(
        `- [x] Mark ✅ ${text} 📅 2026-12-24 ✅ 2026-12-24`,
      );
    },
  );
});

describe("done date on un-check", (): void => {
  async function modifyUnchecked(inputMarkdown: string): Promise<string> {
    const doc = new MarkdownDocument("file", inputMarkdown);
    const sut = new TasksPluginFormat();
    const config = new ReminderFormatConfig();
    config.setParameterValue(
      ReminderFormatParameterKey.now,
      new DateTime(moment("2021-09-15 10:00"), true),
    );
    sut.setConfig(config);
    const spans = sut.parse(doc);
    expect(spans).toHaveLength(1);
    await sut.modify(doc, spans[0]!.reminder, {
      checked: false,
      time: new DateTime(moment("2021-09-16"), false),
    });
    return doc.toMarkdown();
  }

  test("a real uncheck clears the done date", async () => {
    expect(
      await modifyUnchecked("- [x] Task 📅 2021-09-08 ✅ 2021-09-09"),
      // The trailing space is the removed token's separator, a pre-existing
      // removeToken() artifact.
    ).toBe("- [ ] Task 📅 2021-09-16 ");
  });

  test("a no-op uncheck (custom status, #269) keeps the done date", async () => {
    // The registry leaves "/" as it is, so the checkbox still reads the same
    // state; stripping ✅ here would desynchronize the line from itself.
    expect(
      await modifyUnchecked("- [/] Task 📅 2021-09-08 ✅ 2021-09-09"),
    ).toBe("- [/] Task 📅 2021-09-16 ✅ 2021-09-09");
  });
});
