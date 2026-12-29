import { onLanguageChange, t, tn } from "i18n";
import type ReminderPlugin from "main";
import { noteNameOf } from "model/note/reader";
import {
  hasUnreadableRepeatRule,
  propertyOf,
} from "model/note/property-format";
import { DONE_SUFFIX, REPEAT_SUFFIX } from "model/note/sources";
import type { NoteReminderAction } from "model/note/format";
import { TASKNOTES_FORMAT_ID } from "model/note/tasknotes-format";
import { snoozeTimeFor } from "model/note/value";
import type { ReadOnlyReference } from "model/ref";
import type { Reminder } from "model/reminder";
import { DateTime, snoozeChoiceAhead, snoozeTime } from "model/time";
import {
  App,
  Editor,
  Keymap,
  MarkdownView,
  Notice,
  Platform,
  PluginSettingTab,
  TFile,
  WorkspaceLeaf,
} from "obsidian";
import { refreshCommandNames, registerCommands } from "plugin/commands";
import type { WriteResult } from "plugin/note-reminders";
import { showPauseDurationChooser } from "plugin/dnd";
import { applyLineAction } from "plugin/line-reminders";
import type { LineReminderAction } from "plugin/line-reminders";
import { muteAll } from "plugin/mute-all";
import type { MuteAllDeps } from "plugin/mute-all";
import { rebuildMarkdownViews } from "plugin/obsidian-hack/leaf";
import { monkeyPatchConsole } from "plugin/obsidian-hack/obsidian-debug-mobile";
import { HOVER_LINK_SOURCE } from "ui/markdown-link";
import { VIEW_TYPE_REMINDER_LIST } from "./constants";
import { DndStatusBar } from "./dnd-status-bar";
import { findLeafShowingFile } from "./find-leaf-showing-file";
import { NoteReminderIndicator } from "./note-reminder-indicator";
import {
  canSetNoteReminder,
  closeNoteReminderModals,
  hasNoteReminder,
  openNoteReminderModal,
} from "./note-reminder-modal";
import { OverdueStatusBar } from "./overdue-status-bar";
import { chooseReminderOpenTarget } from "./reminder-open-target";
import type { NewLeafType } from "./reminder-open-target";
import { ReminderListItemViewProxy } from "./reminder-list";
import { AutoComplete } from "./autocomplete";
import type { AutoCompletableEditor } from "./autocomplete";
import { buildCodeMirrorPlugin } from "./editor-extension";
import {
  createReminderPillExtension,
  createRenderedBlockPillPostProcessor,
} from "./editor-reminder-display";
import {
  createReminderLineHighlightExtension,
  highlightReminderLine,
} from "./reminder-line-highlight";
import type { NotificationTrigger } from "./notification-surfaces";
import type { ReminderActions } from "./reminder-actions";
import { ReminderNotifier } from "./reminder-notifier";

export class ReminderPluginUI {
  private autoComplete: AutoComplete;
  private editDetector: EditDetector;
  private reminderNotifier: ReminderNotifier;
  private viewProxy: ReminderListItemViewProxy;
  private dndStatusBar: DndStatusBar;
  private overdueStatusBar: OverdueStatusBar;
  private noteReminderIndicator: NoteReminderIndicator;
  // Kept so a language change can re-render the open settings tab.
  private settingTab?: ReminderSettingTab;
  constructor(private plugin: ReminderPlugin) {
    this.viewProxy = new ReminderListItemViewProxy(
      this.plugin,
      // On select a reminder in the list
      (reminder, evt) => {
        if (
          !this.plugin.settings.openNoteOnReminderClick.value &&
          reminder.muteNotification
        ) {
          // Re-shown in the app: the user is looking at Obsidian, not at the
          // OS notification center (#105).
          this.showReminder(reminder, "list");
          return;
        }
        // Callback is synchronous; opening the file is fire-and-forget here.
        void this.openReminderFile(reminder, Keymap.isModEvent(evt));
      },
    );
    this.autoComplete = new AutoComplete(
      plugin.settings.autoCompleteTrigger,
      plugin.settings.reminderTimeStep,
      plugin.settings.primaryFormat,
      plugin.settings.convertNonTaskLines,
      plugin.settings.weekStart,
      plugin.settings.laters,
    );
    this.editDetector = new EditDetector(plugin.settings.editDetectionSec);
    this.reminderNotifier = new ReminderNotifier(
      plugin.app,
      plugin.settings.useSystemNotification,
      plugin.settings.laters,
      plugin.settings.reminderTime,
      plugin.settings.openNoteOnReminderClick,
      plugin.settings.showPopupWithSystemNotification,
      plugin.settings.keepSystemNotificationOnScreen,
      plugin.settings.focusDoneButtonOnPopup,
      plugin.settings.notificationPopupStyle,
      plugin.settings.playNotificationSound,
    );
    this.dndStatusBar = new DndStatusBar(plugin);
    this.overdueStatusBar = new OverdueStatusBar(plugin);
    this.noteReminderIndicator = new NoteReminderIndicator(plugin);
  }

  onload() {
    this.dndStatusBar.onload();
    this.overdueStatusBar.onload();
    this.noteReminderIndicator.onload();
    this.plugin.registerEvent(
      this.plugin.app.workspace.on("file-menu", (menu, file) => {
        if (
          !(file instanceof TFile) ||
          !canSetNoteReminder(this.plugin, file)
        ) {
          return;
        }
        // Built each time the menu opens, so it can say which of the two
        // the dialog will do for this note.
        const edit = hasNoteReminder(this.plugin, file);
        menu.addItem((item) => {
          item
            .setTitle(
              edit
                ? t("Edit this note's reminder")
                : t("Set reminder for this note"),
            )
            .setIcon(edit ? "bell" : "bell-plus")
            .onClick(() => {
              openNoteReminderModal(this.plugin, file);
            });
        });
      }),
    );

    // Links in reminder titles (the list, the modal and the toast) show a
    // page preview on hover; see `ui/Markdown.svelte`. `defaultMod: false`
    // as in a note's reading view, which these titles are rendered like.
    this.plugin.registerHoverLinkSource(HOVER_LINK_SOURCE, {
      display: this.plugin.manifest.name,
      defaultMod: false,
    });

    // Reminder List
    this.plugin.registerView(VIEW_TYPE_REMINDER_LIST, (leaf: WorkspaceLeaf) => {
      return this.viewProxy.createView(leaf);
    });
    this.plugin.addSettingTab(
      (this.settingTab = new ReminderSettingTab(this.plugin.app, this.plugin)),
    );
    // Every label this plugin renders is translated when it is rendered, so a
    // language change has to re-render the surfaces that are already on
    // screen. Open popups/modals are short-lived and pick the new language up
    // the next time they open.
    this.plugin.register(
      onLanguageChange(() => {
        this.onLanguageChanged();
      }),
    );

    // Listen on the main window's document, which the workspace container
    // always lives in. `activeDocument` would be a popout window's document
    // when the plugin loads while a popout is focused, and the listener would
    // stop hearing the main window, and die with the popout.
    this.plugin.registerDomEvent(
      this.plugin.app.workspace.containerEl.doc,
      "keydown",
      () => {
        this.editDetector.fileChanged();
      },
    );
    if (Platform.isDesktopApp) {
      this.plugin.registerEditorExtension(
        buildCodeMirrorPlugin(
          this.plugin.app,
          this.plugin.reminders,
          this.plugin.settings,
        ),
      );
      this.plugin.registerEditorExtension(
        createReminderPillExtension(this.plugin),
      );
      this.plugin.registerEditorExtension(
        createReminderLineHighlightExtension(),
      );
      // Live Preview replaces callouts (and other rendered blocks) with a
      // block widget, which discards the editor extension's decorations
      // inside them. Those widgets render through the markdown
      // post-processor pipeline instead, so the pills have to be built
      // there as well (#359).
      this.plugin.registerMarkdownPostProcessor(
        createRenderedBlockPillPostProcessor(this.plugin),
      );
      // Reconfiguring editor extensions is how CM6 signals every open
      // editor's `StateField` that something changed (`tr.reconfigured`),
      // which is what lets the pill extension re-check the toggle
      // immediately instead of only on the editor's next edit/selection
      // change.
      // The post-processor's pills live in widgets Obsidian owns, which keep
      // their DOM until the view is recreated — `updateOptions()` alone would
      // leave callouts showing the old state until the note is reopened.
      this.plugin.settings.editorReminderDisplay.rawValue.onChanged(() => {
        this.plugin.app.workspace.updateOptions();
        rebuildMarkdownViews(this.plugin.app);
      });
    }

    registerCommands(this.plugin);
  }

  onLayoutReady() {
    if (this.plugin.data.debug.value) {
      monkeyPatchConsole(this.plugin);
    }

    // Open reminder list view. This callback will fire immediately if the
    // layout is ready, and will otherwise be enqueued.
    this.viewProxy.openView();
  }

  onunload() {
    // The reminder list's leaves are deliberately not detached: Obsidian
    // unloads the plugin on every update too, and a detached leaf could only
    // come back in the default place instead of where the user docked it
    // (#472). Obsidian replaces the view itself when the type is unregistered.
    this.reminderNotifier.destroy();
    closeNoteReminderModals();
  }

  isEditing(): boolean {
    return this.editDetector.isEditing();
  }

  /**
   * Re-renders everything that is already on screen in the language that was
   * just selected: command names, the settings tab (if open), the status bar
   * items, and the reminder list.
   */
  private onLanguageChanged(): void {
    refreshCommandNames(this.plugin);
    if (this.settingTab?.containerEl.isConnected) {
      // Deferred: this runs from inside the language dropdown's own change
      // handler, and re-rendering the tab synchronously would tear down the
      // element that is still dispatching the event.
      //
      // `display()` is avoided (deprecated since 1.13); re-rendering the
      // plugin's own tab model is exactly what it did.
      window.setTimeout(() => {
        if (this.settingTab?.containerEl.isConnected) {
          this.plugin.settings.settings.displayOn(this.settingTab.containerEl);
        }
      }, 0);
    }
    this.overdueStatusBar.refresh();
    this.noteReminderIndicator.refresh();
    this.dndStatusBar.refresh();
    if (Platform.isDesktopApp) {
      // The pills are editor widgets whose `eq()` compares only what is
      // rendered, and the ones inside callouts live in Obsidian-owned
      // widgets. Reconfiguring the editor extensions re-runs their `eq()`
      // (picking up the new tooltip text) and rebuilding the markdown views
      // refreshes the post-processor output, without either of them waiting
      // for the note to be edited or reopened.
      this.plugin.app.workspace.updateOptions();
      rebuildMarkdownViews(this.plugin.app);
    }
    this.viewProxy.invalidate();
    this.viewProxy.reload(true);
    // Also needed on load: Obsidian rebuilds a leaf left open by the previous
    // load as soon as the view is registered, before the "Language" setting
    // has been read.
    this.viewProxy.refreshTitles();
  }

  invalidate() {
    this.viewProxy.invalidate();
    this.overdueStatusBar.refresh();
    this.noteReminderIndicator.refresh();
    this.reminderNotifier.sync(
      new Set(
        this.plugin.reminders.reminders.map((reminder) => reminder.key()),
      ),
    );
  }

  reload(force: boolean = false) {
    this.viewProxy.reload(force);
    this.overdueStatusBar.refresh();
    if (force) {
      // A full rescan ends here without `invalidate()` when no reminder
      // changed, and a source's "Managed" flag changes which notes get a
      // bell without changing any reminder.
      this.noteReminderIndicator.refresh();
    }
  }

  showAutoComplete(editor: AutoCompletableEditor) {
    this.autoComplete.show(this.plugin.app, editor, this.plugin.reminders);
  }

  refreshDndStatusBar() {
    this.dndStatusBar.refresh();
  }

  async showReminderList() {
    const workspace = this.plugin.app.workspace;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_REMINDER_LIST)[0];
    if (leaf == null) {
      const rightLeaf = workspace.getRightLeaf(false);
      if (rightLeaf == null) {
        return;
      }
      await rightLeaf.setViewState({
        type: VIEW_TYPE_REMINDER_LIST,
      });
      leaf = rightLeaf;
    }
    // Without revealing the leaf, the view stays hidden when the right
    // sidebar is collapsed or another view is on top of it.
    await workspace.revealLeaf(leaf);
  }

  /**
   * `requested` is where the user asked to open the note
   * (`Keymap.isModEvent()` of the click); see `chooseReminderOpenTarget()`.
   */
  private async openReminderFile(
    reminder: Reminder,
    requested: NewLeafType | boolean = false,
  ) {
    const workspace = this.plugin.app.workspace;

    console.debug("Open reminder: ", reminder);
    const file = this.plugin.app.vault.getAbstractFileByPath(reminder.file);
    if (!(file instanceof TFile)) {
      console.error("Cannot open file because it isn't a TFile: %o", file);
      return;
    }

    // Reuse a tab already showing the file. `getLeaf(false)` alone opens a
    // new tab whenever the current one is pinned, even if that pinned tab
    // shows this very file (#383). The path is read from the view state
    // rather than `leaf.view` so deferred (not yet loaded) tabs match too.
    const existingLeaf = findLeafShowingFile(
      file.path,
      workspace.getMostRecentLeaf(),
      workspace.getLeavesOfType("markdown"),
      (l) => {
        const path = l.getViewState().state?.["file"];
        return typeof path === "string" ? path : undefined;
      },
    );
    const target = chooseReminderOpenTarget(
      existingLeaf,
      requested,
      this.plugin.settings.alwaysOpenInNewTab.value,
    );
    let leaf: WorkspaceLeaf;
    if (target.kind === "existing") {
      leaf = target.leaf;
      await workspace.revealLeaf(leaf);
      workspace.setActiveLeaf(leaf, { focus: true });
    } else {
      // Open the reminder file and jump to the reminder's line.
      leaf = workspace.getLeaf(target.newLeaf);
      await leaf.openFile(file);
    }
    if (!(leaf.view instanceof MarkdownView)) {
      return;
    }
    const row = reminder.row();
    if (row === undefined) {
      // A note reminder has no line to jump to; opening the note is enough.
      return;
    }
    const editor = leaf.view.editor;
    // A reused tab that was deferred (not yet loaded) gets its content a
    // moment after `revealLeaf` resolves; until then the editor is empty.
    if (!(await waitForLine(editor, row))) {
      console.warn("Reminder line is not in the editor: %o", reminder);
      return;
    }
    const line = editor.getLine(row);
    // Place the cursor on the line (no selection held) and scroll it into
    // view, matching Obsidian's own search-result jump behavior rather than
    // leaving the whole line selected (which risked the user accidentally
    // overwriting it while typing).
    editor.setCursor({ line: row, ch: 0 });
    editor.scrollIntoView(
      {
        from: { line: row, ch: 0 },
        to: { line: row, ch: line.length },
      },
      true,
    );

    // Highlight the line via the CM6 extension registered in `onload()`.
    // `.cm` is declared in `global.d.ts`: not part of Obsidian's public
    // `Editor` type, and only present on desktop, so this is a silent no-op
    // otherwise.
    const cm = editor.cm;
    if (cm) {
      const cmLine = cm.state.doc.line(row + 1);
      cm.dispatch({
        effects: highlightReminderLine.of({
          from: cmLine.from,
          to: cmLine.to,
        }),
      });
    }
  }

  /**
   * The state "Mute all current notifications" works on: the overdue
   * reminders and the notifications on screen (see `plugin/mute-all.ts`).
   */
  muteAllDeps(): MuteAllDeps {
    return {
      expiredReminders: () =>
        this.plugin.reminders.getExpiredReminders(
          this.plugin.settings.reminderTime.value,
        ),
      shownReminders: () => this.reminderNotifier.shownReminders(),
      dismissShown: () => this.reminderNotifier.dismissAll(),
    };
  }

  /**
   * Mutes every overdue reminder, closes every toast and system
   * notification, and tells the user how many reminders that was.
   *
   * @param alsoMuted reminders shown on a surface that isn't tracked, i.e.
   * the popup modal the action came from.
   */
  muteAllNotifications(alsoMuted: ReadonlyArray<Reminder> = []) {
    const count = muteAll(this.muteAllDeps(), alsoMuted);
    this.reload(true);
    void this.plugin.data.save(true);
    new Notice(tn(count, "Muted {count} reminder", "Muted {count} reminders"));
  }

  showReminder(reminder: Reminder, trigger: NotificationTrigger = "scheduled") {
    reminder.muteNotification = true;
    // The time this notification is shown for. An action on a note reminder
    // carries it, so that it writes nothing when the note has moved on.
    const shownTime = reminder.time;
    const actions: ReminderActions = {
      remindMeLater: (picked) => {
        // The options were filtered when the notification was shown; "Today"
        // may have passed since, so it moves on to the next day instead.
        const time = snoozeChoiceAhead(
          shownTime,
          picked,
          this.plugin.settings.reminderTime.value,
        );
        console.debug("Remind me later: time=%o", time);
        if (reminder.isNote()) {
          // `reminder.time` is not touched: the reload after the write
          // replaces the reminder, and another surface showing it must keep
          // seeing the time it was shown for.
          this.applyToNote(reminder, {
            type: "snooze",
            expected: shownTime,
            time: snoozeTimeFor(shownTime, time),
          });
          return;
        }
        // A whole-day choice keeps the time of day of a task line that has
        // one (#11).
        const moved = snoozeTime(shownTime, time);
        reminder.muteNotification = false;
        this.plugin.reminders.reschedule(reminder, moved);
        this.applyToLine(reminder, {
          type: "snooze",
          shownTime,
          time: moved,
        });
        void this.plugin.data.save(true);
      },
      done: () => {
        console.debug("done");
        if (reminder.isNote()) {
          this.applyToNote(reminder, {
            type: "done",
            expected: shownTime,
            now: DateTime.now(),
          });
          return;
        }
        reminder.muteNotification = false;
        this.applyToLine(reminder, { type: "done", shownTime });
        this.plugin.reminders.removeReminder(reminder);
        void this.plugin.data.save(true);
      },
      mute: () => {
        console.debug("Mute");
        reminder.muteNotification = true;
        this.reload(true);
        void this.plugin.data.save(true);
      },
      openFile: (requested) => {
        console.debug("Open");
        // Callback is synchronous; opening the file is fire-and-forget here.
        void this.openReminderFile(reminder, requested);
      },
      pauseAll: () => {
        console.debug("Pause all notifications");
        // Unlike Mute, this must not leave this specific reminder muted:
        // pausing suppresses notifications globally without touching
        // individual reminders, so it re-fires once the pause ends.
        //
        // However, we must NOT clear the mute flag right here. The duration
        // chooser (`showPauseDurationChooser`) is opened but DND isn't set
        // yet -- that only happens once the user actually picks a duration
        // (see `pauseNotifications()` in `plugin/dnd.ts`). If we cleared
        // `muteNotification` immediately, this reminder would be
        // unprotected for however long the chooser stays open: the next
        // `NotificationWorker` tick (every `reminderCheckIntervalSec`,
        // default 5s) would see an expired, unmuted reminder with no DND in
        // effect and pop the same reminder's modal again right on top of
        // the still-open chooser. So keep `muteNotification` at the `true`
        // it was set to when this reminder was displayed (top of
        // `showReminder()`), and only flip it back to `false` in the
        // chooser's `onClose` callback below, once the chooser is gone --
        // by then either DND is active (chooser closed via a selected
        // duration) or the user cancelled and expects normal re-notification
        // on the next tick. Do not "simplify" this back to an immediate
        // `reminder.muteNotification = false` without re-reading this
        // comment; that is the exact regression this code fixes.
        showPauseDurationChooser(this.plugin, () => {
          reminder.muteNotification = false;
        });
      },
      muteAll: () => {
        console.debug("Mute all reminders");
        // The reminder of this popup is passed along: a modal is not among
        // the notifications `ReminderNotifier` tracks, but from the user's
        // perspective this action is what mutes it.
        this.muteAllNotifications([reminder]);
      },
    };
    this.reminderNotifier.show(reminder, actions, trigger);
  }

  /**
   * Writes "Done" / "Remind me later" of a line reminder to its task line.
   *
   * The line is looked up again by title and the time the notification was
   * shown for rather than trusted by row: while the notification was open,
   * the file may have changed, e.g. "Done" on another recurring task of the
   * same note inserted a line above (#89), or sync brought in another
   * device's edit (#85). When no line matches any more, nothing is written
   * and the user is told (see `applyLineAction()`).
   */
  private applyToLine(reminder: Reminder, action: LineReminderAction) {
    // Callback is synchronous; the write is fire-and-forget here.
    void applyLineAction(
      {
        write: (r, edit, expectedTime) =>
          this.plugin.fileSystem.updateReminder(r, edit, expectedTime),
        reload: async (path) => {
          const file = this.plugin.app.vault.getAbstractFileByPath(path);
          if (
            file != null &&
            (await this.plugin.fileSystem.reloadRemindersInFile(file))
          ) {
            this.reload(true);
          }
        },
        notify: (message) => {
          new Notice(message);
        },
      },
      reminder,
      action,
    );
  }

  /**
   * Writes "Done" / "Remind me later" of a note reminder to its note. The
   * reminder stays muted (it was muted when it was shown) until the write
   * lands and the note's reload removes or moves it.
   *
   * - `unchanged`: the snooze chose the time the note already holds, so
   *   nothing was written and no reload will replace the reminder. It is
   *   unmuted, and is notified again as a line reminder in the same
   *   situation is.
   * - `stale` / `missing`: the note has moved on (another plugin changed the
   *   date, another device handled it). Nothing was written; the note is
   *   reloaded so the outdated reminder goes away.
   * - `blocked` / `failed`: the user is told. The reminder stays muted and
   *   overdue in the list: unmuting it would show the same notification
   *   again within seconds, for a cause the user has to fix in the note.
   */
  private applyToNote(reminder: Reminder, action: NoteReminderAction) {
    void this.plugin.noteReminders.apply(reminder, action).then((result) => {
      if (result === "unchanged") {
        // The note may have been reloaded while the notification was open,
        // so `reminder` is not necessarily the object the worker looks at.
        this.plugin.reminders.unmute(reminder);
        return;
      }
      this.reportNoteWrite(
        reminder.file,
        noteKeyOf(
          reminder,
          this.plugin.settings.taskNotesOptions().properties.reminders ?? "",
        ),
        result,
      );
      if (result === "applied" && action.type === "done") {
        this.checkRepeatRule(reminder);
      }
    });
  }

  /**
   * After "Done" on a managed property: tells the user when its repeat rule
   * could not be read, because the reminder was then only recorded as done
   * and will not come back.
   */
  private checkRepeatRule(reminder: Reminder) {
    const property = propertyOf(reminder);
    if (
      property == null ||
      !this.plugin
        .managedNoteReminderSources()
        .some((source) => source.property === property)
    ) {
      return;
    }
    void this.plugin.noteReminders
      .readFrontmatter(reminder.file)
      .then((fm) => {
        if (hasUnreadableRepeatRule(fm, property)) {
          this.reportUnreadableRepeatRule(reminder.file, property);
        }
      })
      .catch(() => {
        // The note is gone or unreadable; there is nothing to warn about.
      });
  }

  reportUnreadableRepeatRule(path: string, property: string) {
    new Notice(
      t(
        'The repeat rule in "{property}" of {file} is not understood, so the reminder will not repeat',
        { property: property + REPEAT_SUFFIX, file: noteNameOf(path) },
      ),
    );
  }

  /** Tells the user about a write that did not happen; see `applyToNote`. */
  reportNoteWrite(path: string, property: string, result: WriteResult) {
    const note = noteNameOf(path);
    if (result === "blocked") {
      new Notice(
        t(
          '"{property}" in {file} holds a value that is not a date, so "Done" was not recorded',
          { property: property + DONE_SUFFIX, file: note },
        ),
      );
    } else if (result === "failed") {
      new Notice(t("Could not update the reminder in {file}", { file: note }));
    } else if (result !== "applied") {
      const file = this.plugin.app.vault.getAbstractFileByPath(path);
      if (file != null) {
        void this.plugin.fileSystem
          .reloadRemindersInFile(file)
          .then((changed) => {
            if (changed) {
              this.reload(true);
            }
          });
      }
    }
  }
}

/**
 * The property a notice about `reminder` names: its own for a property
 * reminder, the reminders list (`taskNotesReminders`, as TaskNotes names it)
 * for a TaskNotes one, whose key is the id of an entry in that list.
 */
function noteKeyOf(reminder: Reminder, taskNotesReminders: string): string {
  const origin = reminder.origin;
  if (origin.kind !== "note") {
    return "";
  }
  return origin.format === TASKNOTES_FORMAT_ID
    ? taskNotesReminders
    : origin.key;
}

class EditDetector {
  private lastModified?: Date;

  constructor(private editDetectionSec: ReadOnlyReference<number>) {}

  fileChanged() {
    this.lastModified = new Date();
  }

  isEditing(): boolean {
    if (this.editDetectionSec.value <= 0) {
      return false;
    }
    if (this.lastModified == null) {
      return false;
    }
    const elapsedSec =
      (new Date().getTime() - this.lastModified.getTime()) / 1000;
    return elapsedSec < this.editDetectionSec.value;
  }
}

export class ReminderSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: ReminderPlugin,
  ) {
    super(app, plugin);
  }

  override display(): void {
    const { containerEl } = this;

    this.plugin.settings.settings.displayOn(containerEl);
  }
}

/**
 * Wait (up to `timeoutMs`) until the editor has a line `row`. Returns whether
 * it does.
 */
async function waitForLine(
  editor: Editor,
  row: number,
  timeoutMs = 2000,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (editor.lineCount() <= row) {
    if (Date.now() > deadline) {
      return false;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }
  return true;
}
