import { t } from "i18n";
import type { ReminderTodoEdit } from "model/content";
import { noteNameOf } from "model/note/reader";
import type { Reminder } from "model/reminder";
import type { DateTime } from "model/time";

/** What `applyLineAction()` needs from the plugin, injected so it can be tested. */
export interface LineReminderDeps {
  /**
   * Writes `edit` to the line of `reminder` if the line still holds
   * `expectedTime` (`ReminderPluginFileSystem.updateReminder`).
   *
   * @returns whether the line was found and written
   */
  write(
    reminder: Reminder,
    edit: ReminderTodoEdit,
    expectedTime: DateTime,
  ): Promise<boolean>;
  /** Reads the reminders of the file at `path` again. */
  reload(path: string): Promise<void>;
  /** Shows `message` to the user (an Obsidian `Notice`). */
  notify(message: string): void;
}

/** "Done" or "Snooze" on a line reminder's notification. */
export type LineReminderAction =
  | { type: "done"; shownTime: DateTime }
  | { type: "snooze"; shownTime: DateTime; time: DateTime };

export type LineWriteResult = "applied" | "stale" | "failed";

/**
 * Writes "Done" / "Snooze" of a line reminder to its task line.
 *
 * The line may have changed while the notification was open: sync brought in
 * another device's edit (#85), or the user edited the task. Then the line no
 * longer holds the time the notification was shown for, nothing is written,
 * and the user is told so, because the button they pressed had no effect.
 * The file is read again in that case: the caller has already updated the
 * in-memory reminder optimistically (removed it on "Done", moved its time on
 * "Snooze"), and no write means no `modify` event would ever correct it.
 *
 * A write that throws is reported but not followed by a reload: reading the
 * unchanged line back would notify the same reminder again within seconds,
 * for a cause a retry from the notification would not fix.
 */
export async function applyLineAction(
  deps: LineReminderDeps,
  reminder: Reminder,
  action: LineReminderAction,
): Promise<LineWriteResult> {
  const edit: ReminderTodoEdit =
    action.type === "done"
      ? { checked: true, time: action.shownTime }
      : { checked: false, time: action.time };
  let result: LineWriteResult;
  try {
    result = (await deps.write(reminder, edit, action.shownTime))
      ? "applied"
      : "stale";
  } catch (e) {
    console.error("Failed to update the reminder: reminder=%o", reminder, e);
    result = "failed";
  }
  if (result === "applied") {
    return result;
  }
  const file = noteNameOf(reminder.file);
  deps.notify(
    result === "failed"
      ? t("Could not update the reminder in {file}", { file })
      : action.type === "done"
        ? t(
            '"{title}" in {file} changed after the reminder was shown, so "Done" was not recorded',
            { title: reminder.title, file },
          )
        : t(
            '"{title}" in {file} changed after the reminder was shown, so "Snooze" was not recorded',
            { title: reminder.title, file },
          ),
  );
  if (result === "stale") {
    await deps.reload(reminder.file);
  }
  return result;
}
