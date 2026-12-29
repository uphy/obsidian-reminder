import { REMINDER_LIST_ICON, VIEW_TYPE_REMINDER_LIST } from "./constants";

/** The part of Obsidian's `WorkspaceLeaf` used here. */
export interface ReminderListLeaf {
  readonly isDeferred: boolean;
  getIcon(): string;
  loadIfDeferred(): Promise<void>;
  getViewState(): { type: string };
  setViewState(state: { type: string }): Promise<void>;
}

/** The part of Obsidian's `Workspace` used here. */
export interface ReminderListWorkspace {
  getLeavesOfType(type: string): Array<ReminderListLeaf>;
  getRightLeaf(split: boolean): ReminderListLeaf | null;
}

/**
 * Makes sure the reminder list has a leaf once the plugin has loaded.
 *
 * A leaf that is already there, wherever the user docked it, is kept: the
 * previous load of the plugin leaves it open on unload, and Obsidian rebuilds
 * its view in place when the view type is registered again. Only without one
 * is a new leaf opened in the right sidebar.
 */
export async function ensureReminderListLeaf(
  workspace: ReminderListWorkspace,
): Promise<void> {
  const leaves = workspace.getLeavesOfType(VIEW_TYPE_REMINDER_LIST);
  if (leaves.length === 0) {
    await workspace
      .getRightLeaf(false)
      ?.setViewState({ type: VIEW_TYPE_REMINDER_LIST });
    return;
  }
  // While the plugin is unloaded, Obsidian shows a "plugin no longer active"
  // placeholder in the leaf. A leaf hidden behind another tab is rebuilt as a
  // deferred view, which takes over the placeholder's icon and title and
  // would keep them until the user opens the tab. Other deferred leaves have
  // the right icon and are left for Obsidian to load when they are shown.
  await Promise.all(
    leaves
      .filter(
        (leaf) => leaf.isDeferred && leaf.getIcon() !== REMINDER_LIST_ICON,
      )
      .map((leaf) => leaf.loadIfDeferred()),
  );
}

/**
 * Re-renders the tab title of the open reminder lists. Obsidian reads
 * `getDisplayText()` only when it updates a leaf's header, which setting the
 * same view state does without rebuilding the view. A deferred leaf is
 * skipped because this would load it.
 */
export async function refreshReminderListTitles(
  workspace: ReminderListWorkspace,
): Promise<void> {
  await Promise.all(
    workspace
      .getLeavesOfType(VIEW_TYPE_REMINDER_LIST)
      .filter((leaf) => !leaf.isDeferred)
      .map((leaf) => leaf.setViewState(leaf.getViewState())),
  );
}
