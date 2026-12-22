import type { ChangeSet, Text, Transaction } from "@codemirror/state";
import type { ReminderInsertion } from "model/format/reminder-base";
import type { AutoCompletableEditor } from "./autocomplete";

/**
 * Find where the user just typed the autocomplete trigger (e.g. `(@`) in an
 * editor update, and return the document positions right after each one.
 *
 * Only changes the user made in this editor count. When the same note is
 * open in several editors (another tab, a split, a popout window), Obsidian
 * copies every edit into the other editors with its own transactions, which
 * carry the `set` user event instead of `input`. Reacting to those opened one
 * date chooser per editor showing the note, including editors that are not
 * visible, so transactions without an `input.*` user event (typing, pasting,
 * IME composition) are ignored.
 */
export function findTypedTriggers(
  transactions: readonly Transaction[],
  changes: ChangeSet,
  doc: Text,
  trigger: string,
): number[] {
  if (trigger.length === 0) {
    return [];
  }
  if (!transactions.some((tr) => tr.isUserEvent("input"))) {
    return [];
  }
  const positions: number[] = [];
  changes.iterChanges((_fromA, _toA, _fromB, toB, inserted) => {
    if (inserted.length === 0) {
      return;
    }
    if (doc.sliceString(Math.max(0, toB - trigger.length), toB) === trigger) {
      positions.push(toB);
    }
  });
  return positions;
}

/** Where a trigger sits on a line: `from` is its start, `to` its end. */
export interface TriggerRange {
  from: number;
  to: number;
}

/**
 * The trigger that ends at `ch` on `line`, if there is one. The range also
 * takes in the `)` right after it when the trigger starts with `(`: with
 * "Auto pair brackets" on, Obsidian adds that `)` as the user types `(`.
 */
export function triggerEndingAt(
  line: string,
  ch: number,
  trigger: string,
): TriggerRange | null {
  if (trigger.length === 0 || ch < trigger.length) {
    return null;
  }
  const from = ch - trigger.length;
  if (line.substring(from, ch) !== trigger) {
    return null;
  }
  const to = trigger.startsWith("(") && line.charAt(ch) === ")" ? ch + 1 : ch;
  return { from, to };
}

/**
 * A trigger typed right before the cursor and left on the line, for "Show
 * calendar popup" to replace. It is left there when the popup the trigger
 * opened closes without a date: Escape, a click outside, or the command
 * itself, which closes the open popup before showing its own. Inserting
 * after it gave `(@(@2026-12-23)`.
 *
 * Only a trigger at the end of the line counts: nothing but white space may
 * follow it (and the `)` paired with it). Anything else after it may be the
 * rest of a reminder the line already has, such as the `2026-12-23)` of
 * `(@2026-12-23)`, or `(@ 2026-12-23)`, which the lenient date parser also
 * reads as one; taking its `(@` out would break that reminder.
 */
export function findLeftoverTrigger(
  line: string,
  ch: number,
  trigger: string,
): TriggerRange | null {
  const range = triggerEndingAt(line, ch, trigger);
  if (range == null || line.substring(range.to).trim() !== "") {
    return null;
  }
  return range;
}

/**
 * `line` without the trigger {@link findLeftoverTrigger} finds before `ch`,
 * and where it was: the position to insert the reminder at, as when a date
 * is picked in the popup the trigger opened. `at` is unset, and `line`
 * unchanged, when there is no such trigger.
 */
export function withoutLeftoverTrigger(
  line: string,
  ch: number,
  trigger: string,
): { line: string; at?: number } {
  const range = findLeftoverTrigger(line, ch, trigger);
  if (range == null) {
    return { line };
  }
  return {
    line: line.substring(0, range.from) + line.substring(range.to),
    at: range.from,
  };
}

/** The part of the editor {@link insertReminderAtCursor} works with. */
export type LineEditor = Pick<
  AutoCompletableEditor,
  "getCursor" | "getLine" | "replaceRange" | "setCursor"
>;

/**
 * What "Show calendar popup" does with the date picked: rewrite the cursor's
 * line with a reminder for it, made by `append` from the line and the
 * position to insert at. A trigger left at the end of the line gives way to
 * the reminder (see {@link withoutLeftoverTrigger}).
 *
 * Returns the insertion, or null when `append` could not add a reminder to
 * the line, which is then left as it is.
 */
export function insertReminderAtCursor(
  editor: LineEditor,
  trigger: string,
  append: (line: string, at: number | undefined) => ReminderInsertion | null,
): ReminderInsertion | null {
  const pos = editor.getCursor();
  const original = editor.getLine(pos.line);
  const { line, at } = withoutLeftoverTrigger(original, pos.ch, trigger);
  const insertion = append(line, at);
  if (insertion == null) {
    return null;
  }
  editor.replaceRange(
    insertion.insertedLine,
    { line: pos.line, ch: 0 },
    { line: pos.line, ch: original.length },
  );
  // Rewriting the whole line moves a cursor inside it to the start of the
  // line. Put it at the end of the date instead, wherever it was: where the
  // typed trigger's own popup leaves it, ready for a time to be typed.
  editor.setCursor({ line: pos.line, ch: insertion.caretPosition });
  return insertion;
}
