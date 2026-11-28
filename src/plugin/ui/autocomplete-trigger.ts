import type { ChangeSet, Text, Transaction } from "@codemirror/state";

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
