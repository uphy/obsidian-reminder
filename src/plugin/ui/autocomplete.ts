import type { EditorView } from "@codemirror/view";
import type { ReadOnlyReference } from "model/ref";
import type { Reminders } from "model/reminder";
import type { DateTime, Later } from "model/time";
import { App, Platform } from "obsidian";
import type { EditorPosition } from "obsidian";
import type { ReminderFormatType } from "model/format";
// obsidian's own type definitions dropped their (unused) re-export of the
// legacy CodeMirror 5 types in 1.13, so import them directly here for
// `isTrigger()`'s CM5-era change-detection signature below.
import type * as CodeMirror from "codemirror";
import { withoutLeftoverTrigger } from "./autocomplete-trigger";
import { CM6DateTimeChooserPopup } from "./cm6-datetime-chooser";
import { showDateTimeChooserModal } from "./date-chooser-modal";
import {
  appendReminderOrConvert,
  isKanbanCardEditor,
  showReminderInsertionFailureNotice,
} from "./util";

export interface AutoCompletableEditor {
  getCursor(): EditorPosition;

  getLine(line: number): string;

  replaceRange(
    replacement: string,
    from: EditorPosition,
    to?: EditorPosition,
    origin?: string,
  ): void;

  setCursor(pos: EditorPosition): void;

  /**
   * The CodeMirror 6 view backing the editor. Mirrors the same member
   * declared on Obsidian's `Editor` in `global.d.ts`: not public API, and
   * absent on mobile, so callers have to handle undefined.
   */
  cm?: EditorView;
}

export class AutoComplete {
  constructor(
    private trigger: ReadOnlyReference<string>,
    private timeStep: ReadOnlyReference<number>,
    private primaryFormat: ReadOnlyReference<ReminderFormatType>,
    private convertNonTaskLines: ReadOnlyReference<boolean>,
    private weekStart: ReadOnlyReference<string>,
    private laters: ReadOnlyReference<Array<Later>>,
  ) {}

  isTrigger(cmEditor: CodeMirror.Editor, changeObj: CodeMirror.EditorChange) {
    const trigger = this.trigger.value;
    if (trigger.length === 0) {
      return false;
    }
    if (changeObj.text.contains(trigger.charAt(trigger.length - 1))) {
      const line =
        cmEditor.getLine(changeObj.from.line).substring(0, changeObj.to.ch) +
        changeObj.text.join("\n");
      if (!line.match(/^\s*- \[.\]\s.*/)) {
        // is not a TODO line
        return false;
      }
      if (line.endsWith(trigger)) {
        return true;
      }
    }
    return false;
  }

  show(app: App, editor: AutoCompletableEditor, reminders: Reminders): void {
    let result: Promise<DateTime>;
    if (Platform.isDesktopApp) {
      // `.cm` is declared in `global.d.ts`: it is not part of Obsidian's
      // public `Editor` type, but it's how the CM6 `EditorView` backing the
      // active editor is reached from here.
      const view: EditorView | undefined = editor.cm;
      if (view == null) {
        console.error("Cannot get CodeMirror 6 editor view.");
        result = showDateTimeChooserModal(
          app,
          reminders,
          this.laters.value,
          this.timeStep.value,
          Number(this.weekStart.value),
        );
      } else {
        const pos = view.state.selection.main.head;
        const popup = new CM6DateTimeChooserPopup(
          view,
          reminders,
          this.laters.value,
          this.timeStep.value,
          Number(this.weekStart.value),
        );
        result = popup.show(pos);
      }
    } else {
      result = showDateTimeChooserModal(
        app,
        reminders,
        this.laters.value,
        this.timeStep.value,
        Number(this.weekStart.value),
      );
    }

    result
      .then((value) => {
        this.insert(editor, value);
      })
      .catch(() => {
        /* do nothing on cancel */
      });
  }

  insert(editor: AutoCompletableEditor, value: DateTime): void {
    const pos = editor.getCursor();
    const original = editor.getLine(pos.line);
    const endPos = {
      line: pos.line,
      ch: original.length,
    };

    // A trigger typed right before the cursor is still on the line when its
    // popup closed without a date (Escape, a click outside, or this command
    // replacing it). The reminder takes its place, as when a date is picked
    // in that popup, instead of being appended after it.
    const { line, at } = withoutLeftoverTrigger(
      original,
      pos.ch,
      this.trigger.value,
    );
    // append reminder to the line
    const format = this.primaryFormat.value.format;
    try {
      const insertion = appendReminderOrConvert(
        format,
        line,
        value,
        at,
        this.convertNonTaskLines.value,
        isKanbanCardEditor(editor.cm),
      );
      if (insertion == null) {
        showReminderInsertionFailureNotice();
        console.error(
          "Cannot append reminder time to the line: line=%s, date=%s",
          line,
          value,
        );
        return;
      }
      editor.replaceRange(
        insertion.insertedLine,
        { line: pos.line, ch: 0 },
        endPos,
      );
      if (at != null) {
        // Where the typed trigger would have left it: at the end of the date.
        editor.setCursor({ line: pos.line, ch: insertion.caretPosition });
      }
    } catch (ex) {
      console.error(ex);
    }
  }
}
