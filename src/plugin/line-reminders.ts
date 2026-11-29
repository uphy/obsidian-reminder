import { t } from "i18n";
import type { ReminderTodoEdit, ReminderUpdateResult } from "model/content";
import { noteNameOf } from "model/note/reader";
import type { Reminder } from "model/reminder";
import type { DateTime } from "model/time";

/** What `applyLineAction()` needs from the plugin, injected so it can be tested. */
export interface LineReminderDeps {
  /**
   * Writes `edit` to the line of `reminder` if the line still holds
   * `expectedTime` (`ReminderPluginFileSystem.updateReminder`).
   *
   * @returns whether the line was found and written, and if not, why
   */
  write(
    reminder: Reminder,
    edit: ReminderTodoEdit,
    expectedTime: DateTime,
  ): Promise<ReminderUpdateResult>;
  /** Reads the reminders of the file at `path` again. */
  reload(path: string): Promise<void>;
  /** Shows `message` to the user (an Obsidian `Notice`). */
  notify(message: string): void;
}

/** "Done" or "Snooze" on a line reminder's notification. */
export type LineReminderAction =
  | { type: "done"; shownTime: DateTime }
  | { type: "snooze"; shownTime: DateTime; time: DateTime };

export type LineWriteResult = "applied" | "stale" | "refused" | "failed";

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
 * A write that throws, or a line whose format can't apply the action (e.g.
 * "Done" on a Tasks recurring task whose series has ended), is reported but
 * not followed by a reload: reading the unchanged line back would notify the
 * same reminder again within seconds, for a cause a retry from the
 * notification would not fix.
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
    const written = await deps.write(reminder, edit, action.shownTime);
    result =
      written === "written"
        ? "applied"
        : written === "missing"
          ? "stale"
          : "refused";
  } catch (e) {
    console.error("Failed to update the reminder: reminder=%o", reminder, e);
    result = "failed";
  }
  if (result === "applied") {
    return result;
  }
  deps.notify(noticeOf(result, reminder, action));
  if (result === "stale") {
    await deps.reload(reminder.file);
  }
  return result;
}

function noticeOf(
  result: Exclude<LineWriteResult, "applied">,
  reminder: Reminder,
  action: LineReminderAction,
): string {
  const file = noteNameOf(reminder.file);
  const params = { title: reminder.title, file };
  switch (result) {
    case "failed":
      return t("Could not update the reminder in {file}", { file });
    case "refused":
      return action.type === "done"
        ? t(
            '"{title}" in {file} could not be updated, so "Done" was not recorded',
            params,
          )
        : t(
            '"{title}" in {file} could not be updated, so "Snooze" was not recorded',
            params,
          );
    case "stale":
      return action.type === "done"
        ? t(
            '"{title}" in {file} changed after the reminder was shown, so "Done" was not recorded',
            params,
          )
        : t(
            '"{title}" in {file} changed after the reminder was shown, so "Snooze" was not recorded',
            params,
          );
  }
}
