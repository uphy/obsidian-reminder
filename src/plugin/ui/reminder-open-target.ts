/**
 * Where a new leaf is opened: Obsidian's `PaneType`, kept local so this file
 * needs nothing from the `obsidian` package.
 */
export type NewLeafType = "tab" | "split" | "window";

/**
 * Where to open a reminder's note: an already-open leaf to switch to, or the
 * argument to pass to `workspace.getLeaf()` (`false` replaces the current
 * tab).
 */
export type ReminderOpenTarget<L> =
  { kind: "existing"; leaf: L } | { kind: "new"; newLeaf: NewLeafType | false };

/**
 * Decide where opening a reminder's note goes.
 *
 * - A leaf already showing the note always wins, so opening the same
 *   reminder twice never makes a duplicate tab.
 * - Otherwise, `requested` is what the click asked for: the result of
 *   `Keymap.isModEvent()` (Ctrl/Cmd-click opens a new tab, with Alt a split,
 *   with Alt+Shift a window, and middle-click returns `true`, a new tab), or
 *   `false` when there is no modifier to read (a system notification, a
 *   keyboard shortcut).
 * - When nothing was requested, `alwaysNewTab` (the "Always open in a new
 *   tab" setting) turns replacing the current tab into opening a new one.
 */
export function chooseReminderOpenTarget<L>(
  existingLeaf: L | null,
  requested: NewLeafType | boolean,
  alwaysNewTab: boolean,
): ReminderOpenTarget<L> {
  if (existingLeaf != null) {
    return { kind: "existing", leaf: existingLeaf };
  }
  if (requested === true) {
    return { kind: "new", newLeaf: "tab" };
  }
  if (requested !== false) {
    return { kind: "new", newLeaf: requested };
  }
  return { kind: "new", newLeaf: alwaysNewTab ? "tab" : false };
}
