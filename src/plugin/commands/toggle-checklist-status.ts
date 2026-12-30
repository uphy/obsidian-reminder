import { t } from "i18n";
import type ReminderPlugin from "main";
import { Content } from "model/content";
import { taskStatusRegistry } from "model/format";
import { noteNameOf } from "model/note/reader";
import { Notice } from "obsidian";
import type { MarkdownView, TFile } from "obsidian";

async function toggleCheck(
  plugin: ReminderPlugin,
  file: TFile,
  lineNumber: number,
) {
  if (!plugin.fileSystem.isMarkdownFile(file)) {
    return;
  }
  const vault = plugin.app.vault;
  const original = await vault.read(file);
  const content = new Content(file.path, original);

  const reminder = content
    .getReminders(false)
    .find((r) => r.row() === lineNumber);
  if (reminder) {
    const result = await content.updateReminder(reminder, {
      checked: !reminder.done,
    });
    if (result === "refused" && content.getContent() === original) {
      // Without this, the command would look like it did nothing.
      new Notice(
        t(
          '"{title}" in {file} could not be updated, so "Done" was not recorded',
          { title: reminder.title, file: noteNameOf(file.path) },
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
  await vault.modify(file, content.getContent());
}

export function toggleChecklistStatus(
  checking: boolean,
  view: MarkdownView,
  plugin: ReminderPlugin,
): boolean | void {
  if (checking) {
    return true;
  }
  if (view && view.file) {
    // The command's check callback must return synchronously; the toggle
    // itself is intentionally fire-and-forget here.
    void toggleCheck(plugin, view.file, view.editor.getCursor().line);
  }
}
