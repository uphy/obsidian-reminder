import { MarkdownDocument, modifyReminder, parseReminder } from "model/format";
import type { ReminderEdit } from "model/format";
import type { Reminder } from "model/reminder";
import type { DateTime } from "model/time";
import type { Todo } from "./format/markdown";

export type ReminderTodoEdit = ReminderEdit & {
  checked?: boolean;
};

/**
 * What `Content.updateReminder()` did: `"written"` the line was changed,
 * `"missing"` no line matches the reminder any more, `"refused"` the line is
 * there but its format can't apply the edit (e.g. completing a Tasks
 * recurring task whose series has ended).
 */
export type ReminderUpdateResult = "written" | "missing" | "refused";

/**
 * `title` with its runs of white space collapsed. A reminder restored from
 * data.json keeps the title an earlier version read, which may space the gap
 * its date left differently (`task  #tag` for `task @{2021-09-12} #tag`).
 */
function comparableTitle(title: string): string {
  return title.replace(/\s+/g, " ").trim();
}

export class Content {
  private doc: MarkdownDocument;

  constructor(file: string, content: string) {
    this.doc = new MarkdownDocument(file, content);
  }

  public getReminders(doneOnly: boolean = true): Array<Reminder> {
    const reminders = parseReminder(this.doc).map((span) => span.reminder);
    if (!doneOnly) {
      return reminders;
    }
    return reminders.filter((reminder) => !reminder.done);
  }

  public getTodos(): Array<Todo> {
    return this.doc.getTodos();
  }

  public async modifyReminderLines(
    modifyFunc: (reminder: Reminder) => ReminderTodoEdit | null,
  ) {
    for (const reminder of this.getReminders(false)) {
      const edit = modifyFunc(reminder);
      if (edit === null) {
        return;
      }
      await this.modifyReminderLine(reminder, edit);
    }
  }

  /**
   * Applies `edit` to the line `reminder` was read from.
   *
   * `reminder` may come from an earlier read of the file: a notification
   * keeps the reminder it was shown for while the file changes underneath
   * it (completing a recurring task inserts a line above it, the user edits
   * the note). Its row is then only a hint, so the line is looked up again
   * by title, time and done state (see `locate()`), and nothing is written
   * when no line matches any more.
   *
   * @param expectedTime the time the line is expected to hold. Defaults to
   *   `reminder.time`; pass the shown time when `reminder.time` has already
   *   been moved to the new time.
   * @returns whether a line was changed, and if not, why
   */
  public async updateReminder(
    reminder: Reminder,
    edit: ReminderTodoEdit,
    expectedTime: DateTime = reminder.time,
  ): Promise<ReminderUpdateResult> {
    const target = this.locate(reminder, expectedTime);
    if (target === null) {
      console.warn(
        "The reminder's line is no longer in the file: reminder=%o",
        reminder,
      );
      return "missing";
    }
    return (await this.modifyReminderLine(target, edit))
      ? "written"
      : "refused";
  }

  /**
   * Finds the reminder in the current text that stands for `reminder`: same
   * title (up to white space), `expectedTime`, same done state. The one on
   * `reminder`'s row wins; otherwise the nearest one, as the line has most
   * likely moved by a few rows.
   */
  private locate(reminder: Reminder, expectedTime: DateTime): Reminder | null {
    const row = reminder.row();
    if (row === undefined) {
      return null;
    }
    const title = comparableTitle(reminder.title);
    let found: Reminder | null = null;
    let foundDistance = Infinity;
    for (const candidate of this.getReminders(false)) {
      const candidateRow = candidate.row();
      if (
        candidateRow === undefined ||
        comparableTitle(candidate.title) !== title ||
        candidate.done !== reminder.done ||
        !candidate.time.equals(expectedTime)
      ) {
        continue;
      }
      const distance = Math.abs(candidateRow - row);
      if (distance < foundDistance) {
        found = candidate;
        foundDistance = distance;
      }
    }
    return found;
  }

  private async modifyReminderLine(reminder: Reminder, edit: ReminderTodoEdit) {
    const modified = await modifyReminder(this.doc, reminder, edit);
    if (modified) {
      console.debug("Reminder was updated: reminder=%o", reminder);
    } else {
      console.warn(
        "Cannot modify reminder because it's not a reminder todo: reminder=%o",
        reminder,
      );
    }
    return modified;
  }

  public getContent(): string {
    return this.doc.toMarkdown();
  }
}
