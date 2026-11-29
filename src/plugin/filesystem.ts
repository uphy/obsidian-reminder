import type ReminderPlugin from "main";
import { Content } from "model/content";
import type { ReminderTodoEdit, ReminderUpdateResult } from "model/content";
import { isPathExcluded } from "model/exclusion";
import type { Reminder, Reminders } from "model/reminder";
import type { DateTime } from "model/time";
import { TAbstractFile, TFile, Vault } from "obsidian";

export class ReminderPluginFileSystem {
  // The last pending `updateReminder()` per file. Each update waits for the
  // previous one on the same file, so it reads the text the previous one
  // wrote instead of overwriting it with an edit of the older text.
  private pendingUpdates = new Map<string, Promise<ReminderUpdateResult>>();

  constructor(
    private vault: Vault,
    private reminders: Reminders,
    private onRemindersChanged: () => void,
    private excludedPaths: () => Array<string>,
    private dataLoaded: () => Promise<void>,
    // Reads the note reminders (reminders kept in the note's properties) out
    // of a note's text. They are merged with the line reminders before the
    // single `replaceFile()` call below, because that call replaces
    // everything stored for the file.
    private readNoteReminders: (
      path: string,
      content: string,
    ) => Array<Reminder> = () => [],
  ) {}

  onload(plugin: ReminderPlugin) {
    [
      this.vault.on("create", async (file) => {
        if (await this.reloadRemindersInFile(file)) {
          this.onRemindersChanged();
        }
      }),
      this.vault.on("modify", async (file) => {
        if (await this.reloadRemindersInFile(file)) {
          this.onRemindersChanged();
        }
      }),
      this.vault.on("delete", async (file) => {
        if (await this.removeRemindersByFile(file.path)) {
          this.onRemindersChanged();
        }
      }),
      this.vault.on("rename", async (file, oldPath) => {
        // We only reload the file if it CAN be deleted, otherwise this can
        // cause crashes.
        if (await this.removeRemindersByFile(oldPath)) {
          // We need to do the reload synchronously so as to avoid racing.
          await this.reloadRemindersInFile(file);
          this.onRemindersChanged();
        }
      }),
    ].forEach((eventRef) => {
      plugin.registerEvent(eventRef);
    });
  }

  async removeRemindersByFile(path: string): Promise<boolean> {
    console.debug("Remove file: path=%s", path);
    return this.reminders.removeByFile(path);
  }

  async reloadRemindersInFile(file: TAbstractFile) {
    console.debug("Reload file and collect reminders: file=%s", file.path);
    if (!(file instanceof TFile)) {
      console.debug("Cannot read file other than TFile: file=%o", file);
      return false;
    }
    if (!this.isMarkdownFile(file)) {
      console.debug("Not a markdown file: file=%o", file);
      return false;
    }
    if (isPathExcluded(file.path, this.excludedPaths())) {
      console.debug("Excluded file: file=%o", file);
      // The file may have had reminders from before it was excluded; make
      // sure those are removed so the exclusion actually hides them.
      return this.reminders.removeByFile(file.path);
    }
    const text = await this.vault.cachedRead(file);
    const content = new Content(file.path, text);
    const reminders = [
      ...content.getReminders(),
      ...this.readNoteReminders(file.path, text),
    ];
    if (reminders.length > 0) {
      if (!this.reminders.replaceFile(file.path, reminders)) {
        return false;
      }
    } else {
      if (!this.reminders.removeByFile(file.path)) {
        return false;
      }
    }
    return true;
  }

  async reloadRemindersInAllFiles() {
    // A full rescan can be requested before `PluginData.load()` has restored
    // the persisted state: the `Rescan all files` command is available as soon
    // as the plugin registers its commands, and the notification worker runs
    // its initial scan on its first tick. Parsing every file before the
    // settings are restored would use the default reminder formats and
    // excluded paths.
    await this.dataLoaded();
    console.debug("Reload all files and collect reminders");
    // Reload file by file instead of clearing first. `replaceFile()` carries
    // the mute flag over to a reminder that comes back unchanged, so a rescan
    // (which every parsing-related setting change triggers) neither notifies
    // again about reminders the user already dismissed nor disturbs a
    // notification that is on screen.
    const scanned = new Set<string>();
    for (const file of this.vault.getMarkdownFiles()) {
      scanned.add(file.path);
      await this.reloadRemindersInFile(file);
    }
    // What is left belongs to files that no longer exist (excluded files were
    // already dropped by `reloadRemindersInFile()`).
    for (const path of [...this.reminders.fileToReminders.keys()]) {
      if (!scanned.has(path)) {
        this.reminders.removeByFile(path);
      }
    }
    this.onRemindersChanged();
  }

  isMarkdownFile(file: TFile) {
    return file.extension.toLowerCase() === "md";
  }

  /**
   * Writes `edit` to the line of `reminder`, a line reminder that may have
   * been read before the file last changed (see `Content.updateReminder`).
   *
   * @param expectedTime the time the line held when the reminder was shown
   * @returns whether the line was found and written, and if not, why
   */
  updateReminder(
    reminder: Reminder,
    edit: ReminderTodoEdit,
    expectedTime: DateTime,
  ): Promise<ReminderUpdateResult> {
    const path = reminder.file;
    const previous: Promise<unknown> =
      this.pendingUpdates.get(path) ?? Promise.resolve();
    const update = previous
      .catch(() => undefined)
      .then(() => this.writeReminder(reminder, edit, expectedTime));
    this.pendingUpdates.set(path, update);
    const forget = () => {
      if (this.pendingUpdates.get(path) === update) {
        this.pendingUpdates.delete(path);
      }
    };
    update.then(forget, forget);
    return update;
  }

  private async writeReminder(
    reminder: Reminder,
    edit: ReminderTodoEdit,
    expectedTime: DateTime,
  ): Promise<ReminderUpdateResult> {
    const file = this.vault.getAbstractFileByPath(reminder.file);
    if (!(file instanceof TFile)) {
      console.error("file is not instance of TFile: %o", file);
      return "missing";
    }
    const content = new Content(file.path, await this.vault.read(file));
    const result = await content.updateReminder(reminder, edit, expectedTime);
    if (result !== "written") {
      return result;
    }
    await this.vault.modify(file, content.getContent());
    return result;
  }
}
