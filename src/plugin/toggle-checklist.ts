import { t } from "i18n";
import { Content } from "model/content";
import { taskStatusRegistry } from "model/format";
import { noteNameOf } from "model/note/reader";

/** What `toggleChecklist()` needs from the plugin, injected so it can be tested. */
export interface ToggleChecklistDeps {
  /** Reads the text of the note. */
  read(): Promise<string>;
  /** Replaces the text of the note. */
  write(text: string): Promise<void>;
  /** Shows `message` to the user (an Obsidian `Notice`). */
  notify(message: string): void;
}

/**
 * Checks or unchecks the task on line `lineNumber` of the note at `path`.
 *
 * A reminder's format can refuse the edit in two ways. A Tasks recurring task
 * whose series has ended has no next line to add, but its checkbox has been
 * changed, and that is written. A line left as it was is not written, and the
 * user is told so.
 */
export async function toggleChecklist(
  deps: ToggleChecklistDeps,
  path: string,
  lineNumber: number,
): Promise<void> {
  const original = await deps.read();
  const content = new Content(path, original);

  const reminder = content
    .getReminders(false)
    .find((r) => r.row() === lineNumber);
  if (reminder) {
    const result = await content.updateReminder(reminder, {
      checked: !reminder.done,
    });
    if (result === "refused" && content.getContent() === original) {
      // Without this, the command would look like it did nothing.
      deps.notify(
        t(
          '"{title}" in {file} could not be updated, so "Done" was not recorded',
          { title: reminder.title, file: noteNameOf(path) },
        ),
      );
      return;
    }
  } else {
    const todo = content.getTodos().find((t) => t.lineIndex === lineNumber);
    if (!todo) {
      return;
    }
    const statuses = taskStatusRegistry();
    todo.setChecked(!todo.isChecked(statuses), statuses);
  }
  await deps.write(content.getContent());
}
