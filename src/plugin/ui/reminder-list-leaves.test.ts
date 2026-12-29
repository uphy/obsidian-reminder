import { VIEW_TYPE_REMINDER_LIST } from "./constants";
import {
  ensureReminderListLeaf,
  refreshReminderListTitles,
} from "./reminder-list-leaves";
import type {
  ReminderListLeaf,
  ReminderListWorkspace,
} from "./reminder-list-leaves";

class FakeLeaf implements ReminderListLeaf {
  loaded = 0;
  readonly states: Array<{ type: string }> = [];

  constructor(
    private type: string,
    public isDeferred: boolean = false,
    private icon: string = "clock",
  ) {}

  getIcon(): string {
    return this.icon;
  }

  async loadIfDeferred(): Promise<void> {
    this.loaded++;
    this.isDeferred = false;
    this.icon = "clock";
  }

  getViewState(): { type: string } {
    return { type: this.type };
  }

  async setViewState(state: { type: string }): Promise<void> {
    this.type = state.type;
    this.states.push(state);
  }
}

class FakeWorkspace implements ReminderListWorkspace {
  /** Leaves `getRightLeaf()` created, all in the right sidebar. */
  readonly created: Array<FakeLeaf> = [];

  constructor(
    readonly docked: Array<FakeLeaf> = [],
    private hasRightSidebar: boolean = true,
  ) {}

  getLeavesOfType(type: string): Array<FakeLeaf> {
    return [...this.docked, ...this.created].filter(
      (leaf) => leaf.getViewState().type === type,
    );
  }

  getRightLeaf(): FakeLeaf | null {
    if (!this.hasRightSidebar) {
      return null;
    }
    const leaf = new FakeLeaf("empty");
    this.created.push(leaf);
    return leaf;
  }
}

describe("ensureReminderListLeaf()", (): void => {
  test("opens the list in the right sidebar when there is none", async (): Promise<void> => {
    const workspace = new FakeWorkspace([new FakeLeaf("backlink")]);
    await ensureReminderListLeaf(workspace);
    expect(workspace.created).toHaveLength(1);
    expect(workspace.getLeavesOfType(VIEW_TYPE_REMINDER_LIST)).toEqual(
      workspace.created,
    );
  });

  test("keeps the leaf the user docked and adds no second one", async (): Promise<void> => {
    const docked = new FakeLeaf(VIEW_TYPE_REMINDER_LIST);
    const workspace = new FakeWorkspace([docked]);
    await ensureReminderListLeaf(workspace);
    await ensureReminderListLeaf(workspace);
    expect(workspace.created).toEqual([]);
    expect(docked.states).toEqual([]);
  });

  test("adds no second leaf for a list hidden behind another tab", async (): Promise<void> => {
    const workspace = new FakeWorkspace([
      new FakeLeaf(VIEW_TYPE_REMINDER_LIST, true),
    ]);
    await ensureReminderListLeaf(workspace);
    expect(workspace.created).toEqual([]);
  });

  test("loads a hidden leaf that shows the placeholder's icon", async (): Promise<void> => {
    const stale = new FakeLeaf(VIEW_TYPE_REMINDER_LIST, true, "lucide-ghost");
    await ensureReminderListLeaf(new FakeWorkspace([stale]));
    expect(stale.loaded).toBe(1);
    expect(stale.getIcon()).toBe("clock");
  });

  test("leaves other hidden leaves deferred", async (): Promise<void> => {
    const deferred = new FakeLeaf(VIEW_TYPE_REMINDER_LIST, true);
    await ensureReminderListLeaf(new FakeWorkspace([deferred]));
    expect(deferred.isDeferred).toBe(true);
  });

  test("does nothing when there is no right sidebar", async (): Promise<void> => {
    const workspace = new FakeWorkspace([], false);
    await ensureReminderListLeaf(workspace);
    expect(workspace.getLeavesOfType(VIEW_TYPE_REMINDER_LIST)).toEqual([]);
  });
});

describe("refreshReminderListTitles()", (): void => {
  test("sets the same view state again, except on deferred leaves", async (): Promise<void> => {
    const open = new FakeLeaf(VIEW_TYPE_REMINDER_LIST);
    const deferred = new FakeLeaf(VIEW_TYPE_REMINDER_LIST, true);
    const other = new FakeLeaf("backlink");
    await refreshReminderListTitles(new FakeWorkspace([open, deferred, other]));
    expect(open.states).toEqual([{ type: VIEW_TYPE_REMINDER_LIST }]);
    expect(deferred.states).toEqual([]);
    expect(other.states).toEqual([]);
  });
});
