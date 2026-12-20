import { ChangeSet, EditorState } from "@codemirror/state";
import type { TransactionSpec } from "@codemirror/state";
import { appendReminderToKanbanCardLine } from "model/format/kanban-card";
import { convertToTodoLine } from "model/format/markdown";
import {
  ReminderFormatConfig,
  ReminderFormatParameterKey,
} from "model/format/reminder-base";
import type { ReminderFormat } from "model/format/reminder-base";
import { DefaultReminderFormat } from "model/format/reminder-default";
import { KanbanReminderFormat } from "model/format/reminder-kanban-plugin";
import { TasksPluginFormat } from "model/format/reminder-tasks-plugin";
import { moment } from "model/moment";
import { DateTime } from "model/time";
import {
  findLeftoverTrigger,
  findTypedTriggers,
  triggerEndingAt,
  withoutLeftoverTrigger,
} from "./autocomplete-trigger";

function apply(
  initial: string,
  ...specs: TransactionSpec[]
): { positions: (trigger: string) => number[] } {
  let state = EditorState.create({ doc: initial });
  const startDoc = state.doc;
  const transactions = specs.map((spec) => {
    const tr = state.update(spec);
    state = tr.state;
    return tr;
  });
  // ViewUpdate.changes is the composition of every transaction's changes.
  const changes = transactions.reduce(
    (composed, tr) => composed.compose(tr.changes),
    ChangeSet.empty(startDoc.length),
  );
  return {
    positions: (trigger) =>
      findTypedTriggers(transactions, changes, state.doc, trigger),
  };
}

describe("findTypedTriggers", (): void => {
  const line = "- [ ] task";

  test("finds a trigger the user typed", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([line.length + 3]);
  });

  test("finds a trigger completed by typing its last character", (): void => {
    const r = apply(line + " (", {
      changes: { from: line.length + 2, insert: "@" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([line.length + 3]);
  });

  test("finds a pasted trigger", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "input.paste",
    });
    expect(r.positions("(@")).toEqual([line.length + 3]);
  });

  test("ignores the copy Obsidian makes into another editor of the same note", (): void => {
    // Obsidian mirrors each edit into the other editors showing the note
    // with the "set" user event.
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "set",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores a change with no user event", (): void => {
    const r = apply(line, { changes: { from: line.length, insert: " (@" } });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores typing that does not end with the trigger", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores a deletion, whose user event is not input", (): void => {
    const r = apply(line + " (@x", {
      changes: { from: line.length + 3, to: line.length + 4 },
      userEvent: "delete.backward",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("ignores an input change that only deletes and leaves the trigger before the cursor", (): void => {
    const r = apply(line + " (@x", {
      changes: { from: line.length + 3, to: line.length + 4 },
      userEvent: "input",
    });
    expect(r.positions("(@")).toEqual([]);
  });

  test("honors a trigger of another length", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " @@@" },
      userEvent: "input.type",
    });
    expect(r.positions("@@@")).toEqual([line.length + 4]);
    expect(r.positions("@")).toEqual([line.length + 4]);
  });

  test("an empty trigger never matches", (): void => {
    const r = apply(line, {
      changes: { from: line.length, insert: " (@" },
      userEvent: "input.type",
    });
    expect(r.positions("")).toEqual([]);
  });

  test("a trigger at the very start of the document", (): void => {
    const r = apply("", {
      changes: { from: 0, insert: "@" },
      userEvent: "input.type",
    });
    expect(r.positions("(@")).toEqual([]);
    expect(r.positions("@")).toEqual([1]);
  });
});

describe("triggerEndingAt", (): void => {
  test("finds the trigger that ends at the position", (): void => {
    expect(triggerEndingAt("- [ ] task(@", 12, "(@")).toEqual({
      from: 10,
      to: 12,
    });
  });

  test("takes in the `)` Obsidian pairs with a typed `(`", (): void => {
    expect(triggerEndingAt("- [ ] task(@)", 12, "(@")).toEqual({
      from: 10,
      to: 13,
    });
  });

  test("leaves a `)` alone when the trigger does not start with `(`", (): void => {
    expect(triggerEndingAt("- [ ] task @@)", 13, "@@")).toEqual({
      from: 11,
      to: 13,
    });
  });

  test("uses the position, not the last trigger on the line", (): void => {
    expect(triggerEndingAt("- [ ] a(@) b (@x)", 9, "(@")).toEqual({
      from: 7,
      to: 10,
    });
  });

  test("no trigger ends at the position", (): void => {
    expect(triggerEndingAt("- [ ] task(@", 11, "(@")).toBeNull();
    expect(triggerEndingAt("- [ ] task", 10, "(@")).toBeNull();
    expect(triggerEndingAt("(@", 1, "(@")).toBeNull();
  });

  test("an empty trigger never matches", (): void => {
    expect(triggerEndingAt("- [ ] task", 10, "")).toBeNull();
  });
});

describe("findLeftoverTrigger", (): void => {
  test("a trigger at the end of the line", (): void => {
    expect(findLeftoverTrigger("- [ ] task(@", 12, "(@")).toEqual({
      from: 10,
      to: 12,
    });
    expect(findLeftoverTrigger("- [ ] task(@)", 12, "(@")).toEqual({
      from: 10,
      to: 13,
    });
  });

  test("a trigger followed by white space to the end of the line", (): void => {
    expect(findLeftoverTrigger("- [ ] task (@)  ", 13, "(@")).toEqual({
      from: 11,
      to: 14,
    });
  });

  test("not a trigger with more text after it", (): void => {
    // It may be read as the start of a reminder further on the line.
    expect(findLeftoverTrigger("- [ ] task (@) #tag", 13, "(@")).toBeNull();
    expect(
      findLeftoverTrigger("- [ ] task (@) see (@2026-12-23)", 13, "(@"),
    ).toBeNull();
  });

  test("not the start of a reminder the line already has", (): void => {
    expect(
      findLeftoverTrigger("- [ ] task (@2026-12-23)", 13, "(@"),
    ).toBeNull();
  });

  test("not the start of a reminder written with a space after the trigger", (): void => {
    // The lenient date parser reads ` 2026-12-23` as a date, so this is a
    // reminder the line already has, not a trigger followed by white space.
    expect(
      findLeftoverTrigger("- [ ] task (@ 2026-12-23)", 13, "(@"),
    ).toBeNull();
  });

  test("not when the cursor is somewhere else", (): void => {
    expect(findLeftoverTrigger("- [ ] task (@)", 10, "(@")).toBeNull();
  });
});

describe("withoutLeftoverTrigger", (): void => {
  const defaultFormat = new DefaultReminderFormat();

  test("takes the trigger out and says where it was", (): void => {
    expect(withoutLeftoverTrigger("- [ ] task(@)", 12, "(@")).toEqual({
      line: "- [ ] task",
      at: 10,
    });
  });

  test("leaves a line without one as it is", (): void => {
    expect(withoutLeftoverTrigger("- [ ] task", 10, "(@")).toEqual({
      line: "- [ ] task",
    });
  });

  test("updates a reminder with a space after the trigger in place", (): void => {
    // The cursor right after the `(@` of a reminder the line already has:
    // the line went to `- [ ] task (@2026-12-24) 2026-12-23)` before.
    const line = "- [ ] task (@ 2026-12-23)";
    const { line: rest, at } = withoutLeftoverTrigger(line, 13, "(@");
    expect(rest).toBe(line);
    expect(
      defaultFormat.appendReminder(
        rest,
        new DateTime(moment("2026-12-24"), false),
        at,
      )?.insertedLine,
    ).toBe("- [ ] task (@2026-12-24)");
  });

  test("updates a reminder on a Kanban card's text in place", (): void => {
    // The card editor holds the text without `- [ ] `: the card went to
    // `task (@2026-12-24) 2026-12-23)` before.
    const line = "task (@ 2026-12-23)";
    const { line: rest, at } = withoutLeftoverTrigger(line, 7, "(@");
    expect(rest).toBe(line);
    expect(
      appendReminderToKanbanCardLine(
        defaultFormat,
        rest,
        new DateTime(moment("2026-12-24"), false),
        at,
      )?.insertedLine,
    ).toBe("task (@2026-12-24)");
  });

  test("updates a reminder on a line about to be converted in place", (): void => {
    // With "Convert non-task lines" on, the line went to
    // `- [ ] task (@2026-12-24) 2026-12-23)` before.
    const line = "* task (@ 2026-12-23)";
    const { line: rest, at } = withoutLeftoverTrigger(line, 9, "(@");
    expect(rest).toBe(line);
    expect(at).toBeUndefined();
    expect(
      defaultFormat.appendReminder(
        convertToTodoLine(rest)!,
        new DateTime(moment("2026-12-24"), false),
      )?.insertedLine,
    ).toBe("* [ ] task (@2026-12-24)");
  });

  test("keeps a reminder whatever the primary format is", (): void => {
    // With the Tasks plugin format as the primary one, nothing parses
    // `(@ 2026-12-23)` as the primary format's reminder, yet it is a reminder
    // of the Reminder plugin format and stays.
    const line = "- [ ] task (@ 2026-12-23)";
    expect(withoutLeftoverTrigger(line, 13, "(@")).toEqual({ line });
  });

  test("takes the trigger out of a line that is not a task yet", (): void => {
    expect(withoutLeftoverTrigger("task(@)", 6, "(@")).toEqual({
      line: "task",
      at: 4,
    });
  });

  // What "Show calendar popup" writes after a typed `(@` whose popup closed
  // without a date: the line went to `- [ ] task(@(@2026-12-23)` before.
  const time = new DateTime(moment("2026-12-23"), false);
  const formats: Array<[string, () => ReminderFormat, string]> = [
    ["default format", () => new DefaultReminderFormat(), "(@2026-12-23)"],
    [
      "tasks plugin format, with the reminder emoji",
      () => {
        const format = new TasksPluginFormat();
        const config = new ReminderFormatConfig();
        config.setParameterValue(
          ReminderFormatParameterKey.useCustomEmojiForTasksPlugin,
          true,
        );
        format.setConfig(config);
        return format;
      },
      " ⏰ 2026-12-23 📅 2026-12-23",
    ],
    [
      "kanban plugin format",
      () => new KanbanReminderFormat(),
      " @{2026-12-23}",
    ],
  ];
  describe.each(formats)("%s", (_name, newFormat, written): void => {
    function insert(line: string, ch: number): string | undefined {
      const format = newFormat();
      const { line: rest, at } = withoutLeftoverTrigger(line, ch, "(@");
      return format.appendReminder(rest, time, at)?.insertedLine;
    }

    test("the reminder replaces the trigger", (): void => {
      expect(insert("- [ ] task(@", 12)).toBe(`- [ ] task${written}`);
      expect(insert("- [ ] task(@)", 12)).toBe(`- [ ] task${written}`);
    });

    test("the same as on a line without a trigger", (): void => {
      expect(insert("- [ ] task", 10)).toBe(`- [ ] task${written}`);
    });
  });
});
