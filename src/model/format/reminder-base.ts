import type { MarkdownDocument } from "model/format/markdown";
import type { ReadOnlyReference } from "model/ref";
import { Reminder } from "model/reminder";
import { DateTime, Time } from "model/time";
import { Todo } from "./markdown";
import { StatusRegistry } from "./status";

export type ReminderEdit = {
  time?: DateTime;
  rawTime?: string;
  checked?: boolean;
};
/**
 * What a format did with an edit: `true` it was applied, `false` it was not
 * (the line may belong to another format), `"refused"` the format read the
 * reminder but the line must stay as it is, so no other format may edit it.
 */
export type ReminderModifyResult = boolean | "refused";
export type ReminderInsertion = {
  insertedLine: string;
  caretPosition: number;
};

export interface ReminderModel {
  getTitle(): string | null;
  getTime(): DateTime | null;
  /** insertAt is a optional argument representing string index for indicating where to insert the time. */
  setTime(time: DateTime, insertAt?: number): void;
  /** return false when this reminder doesn't support raw time. */
  setRawTime(rawTime: string): boolean;
  toMarkdown(): string;
  /**
   * get the string index at the end of time part.
   * this is used for decision of caret position after inserting reminder.
   */
  getEndOfTimeTextIndex(): number;

  /**
   * Compute the span `[start, end)` of the reminder time text, expressed as
   * 0-based UTF-16 column indices within the todo *body* (i.e. before the
   * todo header, such as `- [ ] `, is prepended). Callers that need the span
   * within the full line must add `todo.getHeaderLength()` themselves (see
   * `TodoBasedReminderFormat.parse`).
   */
  computeSpan(): { start: number; end: number };
}

export class ReminderFormatParameterKey<T> {
  static readonly now = new ReminderFormatParameterKey<DateTime>(
    "now",
    DateTime.now(),
  );
  // The "Reminder Time" setting: when a date without a time is due.
  static readonly reminderTime = new ReminderFormatParameterKey<Time>(
    "reminderTime",
    Time.parse("09:00"),
  );
  static readonly useCustomEmojiForTasksPlugin =
    new ReminderFormatParameterKey<boolean>(
      "useCustomEmojiForTasksPlugin",
      false,
    );
  static readonly removeTagsForTasksPlugin =
    new ReminderFormatParameterKey<boolean>("removeTagsForTasksPlugin", false);
  // The Tasks plugin's own "Global filter" setting, read from that plugin at
  // load time (see `main.ts`). Removed from titles together with the tags.
  static readonly tasksPluginGlobalFilter =
    new ReminderFormatParameterKey<string>("tasksPluginGlobalFilter", "");
  static readonly useReminderTimeFallbackForTasksPlugin =
    new ReminderFormatParameterKey<boolean>(
      "useReminderTimeFallbackForTasksPlugin",
      false,
    );
  static readonly dataviewReminderFieldName =
    new ReminderFormatParameterKey<string>(
      "dataviewReminderFieldName",
      "reminder",
    );
  static readonly linkDatesToDailyNotes =
    new ReminderFormatParameterKey<boolean>("linkDatesToDailyNotes", false);
  static readonly strictDateFormat = new ReminderFormatParameterKey<boolean>(
    "strictDateFormat",
    false,
  );
  static readonly taskStatuses = new ReminderFormatParameterKey<StatusRegistry>(
    "taskStatuses",
    StatusRegistry.EMPTY,
  );
  constructor(
    public readonly key: string,
    public readonly defaultValue: T,
  ) {}
}

type ReminderFormatParameterSource<T> = () => T;

export class ReminderFormatConfig {
  private parameters: Map<string, ReminderFormatParameterSource<unknown>> =
    new Map();
  constructor() {}

  /**
   * Set parameter for this format.
   *
   * @param key parameter key
   */
  setParameter<T>(
    key: ReminderFormatParameterKey<T>,
    value: ReadOnlyReference<T>,
  ): void {
    this.parameters.set(key.key, () => value.value);
  }

  /**
   * Set parameter for this format.
   *
   * @param key parameter key
   */
  setParameterFunc<T>(
    key: ReminderFormatParameterKey<T>,
    f: ReminderFormatParameterSource<T>,
  ): void {
    this.parameters.set(key.key, f);
  }

  setParameterValue<T>(key: ReminderFormatParameterKey<T>, value: T): void {
    this.parameters.set(key.key, () => value);
  }

  getParameter<T>(key: ReminderFormatParameterKey<T>): T {
    const value = this.parameters.get(key.key);
    if (value == null) {
      return key.defaultValue;
    }
    // The map holds sources for every parameter key, so it cannot be typed to
    // a single T. Every setter above takes a ReminderFormatParameterKey<T>
    // and stores a source of that same T under `key.key`, so the source found
    // for this key produces T.
    return value() as T;
  }
}

/**
 * A parsed reminder paired with the column span (within the full line text)
 * of the reminder time text it was parsed from, e.g. `(@2021-09-14)`,
 * `📅 2021-09-08`, or `@{2021-09-08} @@{12:15}`.
 */
export type ReminderSpan = {
  reminder: Reminder;
  columnStart: number;
  columnEnd: number;
};

export interface ReminderFormat {
  setConfig(config: ReminderFormatConfig): void;
  /**
   * Parse given line if possible.
   */
  parse(doc: MarkdownDocument): Array<ReminderSpan> | null;
  /**
   * Modify the given line if possible.
   *
   * @param doc Update target document.  In case of tasks plugin, we update Obsidian's file via tasks plugin command instead of this document.
   * @param reminder Reminder to edit.
   * @param edit defines how to edit
   * @returns true if modified (see `ReminderModifyResult`)
   */
  modify(
    doc: MarkdownDocument,
    reminder: Reminder,
    edit: ReminderEdit,
  ): Promise<ReminderModifyResult>;

  /**
   * Append a reminder information to the given line.
   *
   * @param line line in editor
   * @param time time to append
   * @param insertAt position at `line` to insert reminder. (this is available only when the format supports insertion)
   */
  appendReminder(
    line: string,
    time: DateTime,
    insertAt?: number,
  ): ReminderInsertion | null;
}

export abstract class TodoBasedReminderFormat<
  E extends ReminderModel,
> implements ReminderFormat {
  protected config: ReminderFormatConfig = new ReminderFormatConfig();

  setConfig(config: ReminderFormatConfig): void {
    this.config = config;
  }

  protected statusRegistry(): StatusRegistry {
    return this.config.getParameter(ReminderFormatParameterKey.taskStatuses);
  }

  parse(doc: MarkdownDocument): ReminderSpan[] {
    return doc
      .getTodos()
      .map((todo) => {
        const parsed = this.parseValidReminder(todo);
        if (parsed == null) {
          return null;
        }
        const title = parsed.getTitle();
        if (title == null) {
          return null;
        }
        const time = parsed.getTime();
        if (time == null) {
          return null;
        }
        const reminder = Reminder.ofLine(
          doc.file,
          title,
          time,
          todo.lineIndex,
          this.isDone(todo, parsed),
        );
        const span = parsed.computeSpan();
        const headerLength = todo.getHeaderLength();
        return {
          reminder,
          columnStart: span.start + headerLength,
          columnEnd: span.end + headerLength,
        };
      })
      .filter((span): span is ReminderSpan => span != null);
  }

  async modify(
    doc: MarkdownDocument,
    reminder: Reminder,
    edit: ReminderEdit,
  ): Promise<ReminderModifyResult> {
    const row = reminder.row();
    if (row === undefined) {
      // A note reminder lives in the frontmatter; no line format edits it.
      return false;
    }
    const todo = doc.getTodo(row);
    if (todo === null) {
      console.warn("Not a todo: reminder=%o", reminder);
      return false;
    }
    const parsed = this.parseValidReminder(todo);
    if (parsed === null) {
      return false;
    }

    const modified = this.modifyReminder(doc, todo, parsed, edit);
    if (modified !== true) {
      return modified;
    }
    todo.body = parsed.toMarkdown();
    return true;
  }

  private parseValidReminder(todo: Todo): E | null {
    const parsed = this.parseReminder(todo);
    if (parsed === null) {
      return null;
    }
    if (!this.isValidReminder(parsed)) {
      return null;
    }
    return parsed;
  }

  /** Whether the reminder parsed from `todo` should be treated as done. */
  protected isDone(todo: Todo, _parsed: E): boolean {
    return todo.isChecked(this.statusRegistry());
  }

  isValidReminder(reminder: E): boolean {
    return reminder.getTime() !== null;
  }

  modifyReminder(
    doc: MarkdownDocument,
    todo: Todo,
    parsed: E,
    edit: ReminderEdit,
  ): ReminderModifyResult {
    if (edit.rawTime !== undefined) {
      if (!parsed.setRawTime(edit.rawTime)) {
        console.warn(
          "The reminder doesn't support raw time: parsed=%o",
          parsed,
        );
        return false;
      }
    } else if (edit.time !== undefined) {
      parsed.setTime(edit.time);
    }
    if (edit.checked !== undefined) {
      todo.setChecked(edit.checked, this.statusRegistry());
    }
    return true;
  }

  appendReminder(
    line: string,
    time: DateTime,
    insertAt?: number,
  ): ReminderInsertion | null {
    const todo = Todo.parse(0, line);
    if (todo == null) {
      return null;
    }
    let parsed = this.parseReminder(todo);
    const todoHeaderLength = todo.getHeaderLength();
    if (insertAt != null) {
      // insert at position of TODO body part
      insertAt -= todoHeaderLength;
    }
    if (parsed != null) {
      parsed.setTime(time, insertAt);
    } else {
      parsed = this.newReminder(todo.body, time, insertAt);
      parsed.setTime(time);
    }
    todo.body = parsed.toMarkdown();
    return {
      insertedLine: todo.toMarkdown(),
      caretPosition: todoHeaderLength + parsed.getEndOfTimeTextIndex(),
    };
  }

  abstract parseReminder(todo: Todo): E | null;

  abstract newReminder(title: string, time: DateTime, insertAt?: number): E;

  protected isStrictDateFormat() {
    return this.config.getParameter(
      ReminderFormatParameterKey.strictDateFormat,
    );
  }
}

function spansOverlap(a: ReminderSpan, b: ReminderSpan): boolean {
  return (
    a.reminder.row() === b.reminder.row() &&
    a.columnStart < b.columnEnd &&
    b.columnStart < a.columnEnd
  );
}

export class CompositeReminderFormat implements ReminderFormat {
  private config?: ReminderFormatConfig;
  private formats: Array<ReminderFormat> = [];

  setConfig(config: ReminderFormatConfig): void {
    this.config = config;
    this.syncConfig();
  }

  /**
   * Parse `doc` with every enabled format, in order.
   *
   * Two formats can read the same text: with "Link dates to daily notes" on,
   * the Reminder plugin format writes `(@[[2023-03-21]] 10:00)`, and the
   * Kanban plugin format reads the `@[[2023-03-21]]` inside it as a date of
   * its own. A reminder whose time text overlaps one an earlier format
   * already read is dropped, so each piece of text yields one reminder and
   * the earlier format wins — the same one `modify()` tries first.
   */
  parse(doc: MarkdownDocument): ReminderSpan[] {
    const reminders: Array<ReminderSpan> = [];
    for (const format of this.formats) {
      const parsed = format.parse(doc);
      if (parsed == null) {
        continue;
      }
      const accepted = parsed.filter(
        (span) => !reminders.some((earlier) => spansOverlap(earlier, span)),
      );
      reminders.push(...accepted);
    }
    return reminders;
  }

  async modify(
    doc: MarkdownDocument,
    reminder: Reminder,
    edit: ReminderEdit,
  ): Promise<boolean> {
    for (const format of this.formats) {
      const modified = await format.modify(doc, reminder, edit);
      if (modified === "refused") {
        return false;
      }
      if (modified) {
        return true;
      }
    }
    return false;
  }

  resetFormat(formats: Array<ReminderFormat>) {
    this.formats = formats;
    this.syncConfig();
  }

  private syncConfig() {
    if (this.config == null) {
      return;
    }
    this.formats.forEach((f) => f.setConfig(this.config!));
  }

  appendReminder(line: string, time: DateTime): ReminderInsertion | null {
    if (this.formats[0] == null) {
      return null;
    }
    return this.formats[0].appendReminder(line, time);
  }
}
