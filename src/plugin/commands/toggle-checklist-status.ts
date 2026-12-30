import type ReminderPlugin from "main";
import { Notice } from "obsidian";
import type { MarkdownView, TFile } from "obsidian";
import { toggleChecklist } from "plugin/toggle-checklist";

async function toggleCheck(
  plugin: ReminderPlugin,
  file: TFile,
  lineNumber: number,
) {
  if (!plugin.fileSystem.isMarkdownFile(file)) {
    return;
  }
  const vault = plugin.app.vault;
  await toggleChecklist(
    {
      read: () => vault.read(file),
      write: (text) => vault.modify(file, text),
      notify: (message) => new Notice(message),
    },
    file.path,
    lineNumber,
  );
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
