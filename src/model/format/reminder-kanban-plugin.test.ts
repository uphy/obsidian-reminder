/**
 * @jest-environment
 */
import { DateTime } from "model/time";
import { moment } from "model/moment";
import {
  KanbanDateTimeFormat,
  KanbanReminderFormat,
  KanbanReminderModel,
} from "./reminder-kanban-plugin";

describe("KanbanDateTimeFormat", (): void => {
  test("format - no page link", (): void => {
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: false,
    });
    expect(sut.format(new DateTime(moment("2021-09-12"), false))).toBe(
      "@{2021-09-12}",
    );
    expect(sut.format(new DateTime(moment("2021-09-12 07:51"), true))).toBe(
      "@{2021-09-12} @@{07:51}",
    );
  });
  test("format - with page link", (): void => {
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: true,
    });
    expect(sut.format(new DateTime(moment("2021-09-12"), false))).toBe(
      "@[[2021-09-12]]",
    );
    expect(sut.format(new DateTime(moment("2021-09-12 07:51"), true))).toBe(
      "@[[2021-09-12]] @@{07:51}",
    );
  });
  test("split - no page link", (): void => {
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: false,
    });

    {
      const res = sut.split("a b c @{2021-09-12} @@{08:06}");
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12 08:06");
    }
    {
      const res = sut.split("a b c @{2021-09-12}");
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12");
    }
    // invalid
    {
      const res = sut.split("a b c @{2021-09-12} @@{invalid}");
      expect(res.title).toBe("a b c @{2021-09-12} @@{invalid}");
      expect(res.time).toBe(undefined);
    }
    {
      const res = sut.split("a b c @@{invalid}");
      expect(res.title).toBe("a b c @@{invalid}");
      expect(res.time).toBe(undefined);
    }
  });
  test("split - the body has one space where the date was, the title keeps both", (): void => {
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: false,
    });
    // Saved reminders are matched by their title, so it must not change.
    expect(sut.split("task @{2021-09-12} #tag").title).toBe("task  #tag");
    const body = (text: string) => sut.split(text).body;
    expect(body("task @{2021-09-12} #tag")).toBe("task #tag");
    expect(body("task @{2021-09-12} @@{08:06} #tag")).toBe("task #tag");
    expect(body("task @{2021-09-12} and @@{08:06} #tag")).toBe("task and #tag");
    expect(body("@{2021-09-12} task")).toBe("task");
    // Only the gap the date leaves is closed.
    expect(body("a  b @{2021-09-12} c  d")).toBe("a  b c  d");
    expect(body("task@{2021-09-12} #tag")).toBe("task #tag");
  });
  test("split - time part is always parsed strictly regardless of strictDateFormat (#108)", (): void => {
    // The Kanban plugin's time picker can emit 12-hour times (`2:30 PM`)
    // even when the configured/assumed time format is `HH:mm`. Non-strict
    // parsing used to silently drop the " PM" suffix and register 2:30 AM
    // instead — a silently wrong reminder time. The time part must now
    // always be parsed strictly, trying known fallback formats, regardless
    // of the strictDateFormat parameter passed in.
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: false,
    });

    // existing behavior preserved: configured HH:mm matches directly.
    {
      const res = sut.split("a b c @{2021-09-12} @@{14:30}");
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12 14:30");
    }
    // the #108 case: 12-hour time with a single-digit hour, parsed via the
    // "h:mm A" fallback.
    {
      const res = sut.split("a b c @{2021-09-12} @@{2:30 PM}");
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12 14:30");
    }
    // 12-hour time with a zero-padded hour, parsed via the "hh:mm A"
    // fallback.
    {
      const res = sut.split("a b c @{2021-09-12} @@{02:30 PM}");
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12 14:30");
    }
    // nonsense time text must not silently parse to a wrong time, even
    // when strictDateFormat=false is explicitly passed.
    {
      const res = sut.split("a b c @{2021-09-12} @@{2:30 PM X}", false);
      expect(res.title).toBe("a b c @{2021-09-12} @@{2:30 PM X}");
      expect(res.time).toBe(undefined);
    }
    {
      const res = sut.split("a b c @{2021-09-12} @@{25:99}", false);
      expect(res.title).toBe("a b c @{2021-09-12} @@{25:99}");
      expect(res.time).toBe(undefined);
    }
    // date-only input is unaffected and still honors strictDateFormat.
    {
      const res = sut.split("a b c @{2021-09-12}", false);
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12");
    }
  });
  test("split - span covers the matched text, not its canonical form", (): void => {
    // Re-formatting a parsed 12-hour time yields a canonical 24-hour string
    // of a different length (`@@{2:30 PM}` -> `@@{14:30}`), so the span must
    // be taken from the text actually matched in the input.
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: false,
    });

    const expectSpanCovers = (
      res: { span?: { start: number; end: number } },
      input: string,
      matchedText: string,
    ): void => {
      const start = input.indexOf(matchedText);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(res.span).toEqual({ start, end: start + matchedText.length });
    };

    // 12-hour time (the #108 case).
    {
      const input = "a b c @{2021-09-12} @@{2:30 PM}";
      expectSpanCovers(sut.split(input), input, "@{2021-09-12} @@{2:30 PM}");
    }
    // 24-hour time.
    {
      const input = "a b c @{2021-09-12} @@{14:30}";
      expectSpanCovers(sut.split(input), input, "@{2021-09-12} @@{14:30}");
    }
    // date only.
    {
      const input = "a b c @{2021-09-12}";
      expectSpanCovers(sut.split(input), input, "@{2021-09-12}");
    }
    // daily-note-link form.
    {
      const linked = new KanbanDateTimeFormat({
        dateTrigger: "@",
        dateFormat: "YYYY-MM-DD",
        timeTrigger: "@@",
        timeFormat: "HH:mm",
        linkDateToDailyNote: true,
      });
      const input = "a b c @[[2021-09-12]] @@{2:30 PM}";
      expectSpanCovers(
        linked.split(input),
        input,
        "@[[2021-09-12]] @@{2:30 PM}",
      );
    }
  });
  test("split - time part uses the configured format first when it is 12-hour", (): void => {
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "h:mm A",
      linkDateToDailyNote: false,
    });

    const res = sut.split("a b c @{2021-09-12} @@{2:30 PM}");
    expect(res.title).toBe("a b c");
    expect(res.time!.toString()).toBe("2021-09-12 14:30");
  });
  test("split - reflects setting changes after construction", (): void => {
    // The Kanban plugin's settings are read lazily, so toggling
    // "link date to daily note" must be reflected without recreating the
    // format instance (https://github.com/uphy/obsidian-reminder/issues/30).
    const setting = {
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: false,
    };
    const sut = new KanbanDateTimeFormat(setting);
    expect(sut.split("a b c @{2021-09-12}").time!.toString()).toBe(
      "2021-09-12",
    );
    expect(sut.split("a b c @[[2021-09-12]]").time).toBe(undefined);

    setting.linkDateToDailyNote = true;
    const res = sut.split("a b c @[[2021-09-12]]");
    expect(res.title).toBe("a b c");
    expect(res.time!.toString()).toBe("2021-09-12");
  });
  test("split - with page link", (): void => {
    const sut = new KanbanDateTimeFormat({
      dateTrigger: "@",
      dateFormat: "YYYY-MM-DD",
      timeTrigger: "@@",
      timeFormat: "HH:mm",
      linkDateToDailyNote: true,
    });

    {
      const res = sut.split("a b c @[[2021-09-12]] @@{08:06}");
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12 08:06");
    }
    {
      const res = sut.split("a b c @[[2021-09-12]]");
      expect(res.title).toBe("a b c");
      expect(res.time!.toString()).toBe("2021-09-12");
    }
    // invalid
    {
      const res = sut.split("a b c @[[2021-09-12]] @@{invalid}");
      expect(res.title).toBe("a b c @[[2021-09-12]] @@{invalid}");
      expect(res.time).toBe(undefined);
    }
    {
      const res = sut.split("a b c @@{invalid}");
      expect(res.title).toBe("a b c @@{invalid}");
      expect(res.time).toBe(undefined);
    }
  });
});

describe("KanbanReminderFormat", (): void => {
  test("appendReminder() - updating a reminder before a tag leaves one space", (): void => {
    const inserted = new KanbanReminderFormat().appendReminder(
      "- [ ] task @{2021-09-08} @@{12:15} #tag",
      new DateTime(moment("2021-09-10"), false),
    );
    expect(inserted!.insertedLine).toBe("- [ ] task #tag @{2021-09-10}");
  });
  test("parse()", (): void => {
    const parsed = KanbanReminderModel.parse("task1 @{2021-09-08}");
    expect(parsed!.time.toString()).toBe("2021-09-08");
    expect(parsed!.getTime()!.toString()).toBe("2021-09-08");
    expect(parsed!.title).toBe("task1");
    // computeSpan(): "task1 " is 6 chars, "@{2021-09-08}" is 13 chars.
    const span = parsed!.computeSpan();
    expect(span.start).toBe(6);
    expect(span.end).toBe(19);
  });
  test("parse() with time", (): void => {
    const parsed = KanbanReminderModel.parse("task1 @{2021-09-08} @@{12:15}");
    expect(parsed!.time.toString()).toBe("2021-09-08 12:15");
    expect(parsed!.title).toBe("task1");
    // computeSpan(): "task1 " (6) + "@{2021-09-08} @@{12:15}" (23) => end 29.
    const span = parsed!.computeSpan();
    expect(span.start).toBe(6);
    expect(span.end).toBe(29);
  });
  test("parse() with 12-hour time - computeSpan() covers the original text", (): void => {
    // The matched text is 2 chars longer than its canonical form
    // (`@@{2:30 PM}` vs `@@{14:30}`); the span must cover the original.
    const line = "task1 @{2021-09-08} @@{2:30 PM}";
    const parsed = KanbanReminderModel.parse(line);
    expect(parsed!.time.toString()).toBe("2021-09-08 14:30");
    const span = parsed!.computeSpan();
    expect(line.slice(span.start, span.end)).toBe("@{2021-09-08} @@{2:30 PM}");
    expect(span.end).toBe(line.length);
  });
  test("setDate() simple", (): void => {
    const parsed = KanbanReminderModel.parse("task1 @{2021-09-07}");
    parsed!.setTime(new DateTime(moment("2021-09-08"), false));
    expect(parsed!.toMarkdown()).toBe("task1 @{2021-09-08}");
    // computeSpan() after update: same shape as parse() without time.
    const span = parsed!.computeSpan();
    expect(span.start).toBe(6);
    expect(span.end).toBe(19);
  });
  test("setDate() with time", (): void => {
    const parsed = KanbanReminderModel.parse("task1 @{2021-09-07}");
    parsed!.setTime(new DateTime(moment("2021-09-08 10:00"), true));
    expect(parsed!.toMarkdown()).toBe("task1 @{2021-09-08} @@{10:00}");
    // "task1 " (6) + "@{2021-09-08} @@{10:00}" (23) => end 29.
    const span = parsed!.computeSpan();
    expect(span.start).toBe(6);
    expect(span.end).toBe(29);
  });
});
