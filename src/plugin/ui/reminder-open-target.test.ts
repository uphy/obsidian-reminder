import { chooseReminderOpenTarget } from "./reminder-open-target";

type FakeLeaf = { id: string };

describe("chooseReminderOpenTarget", (): void => {
  const existing: FakeLeaf = { id: "existing" };

  test("replaces the current tab by default", (): void => {
    expect(chooseReminderOpenTarget<FakeLeaf>(null, false, false)).toEqual({
      kind: "new",
      newLeaf: false,
    });
  });

  test("opens a new tab on Ctrl/Cmd-click", (): void => {
    expect(chooseReminderOpenTarget<FakeLeaf>(null, "tab", false)).toEqual({
      kind: "new",
      newLeaf: "tab",
    });
  });

  test("opens a new tab on middle-click", (): void => {
    expect(chooseReminderOpenTarget<FakeLeaf>(null, true, false)).toEqual({
      kind: "new",
      newLeaf: "tab",
    });
  });

  test("keeps a split or window requested by the modifiers", (): void => {
    expect(chooseReminderOpenTarget<FakeLeaf>(null, "split", true)).toEqual({
      kind: "new",
      newLeaf: "split",
    });
    expect(chooseReminderOpenTarget<FakeLeaf>(null, "window", false)).toEqual({
      kind: "new",
      newLeaf: "window",
    });
  });

  test("opens a new tab without a modifier when the setting is on", (): void => {
    expect(chooseReminderOpenTarget<FakeLeaf>(null, false, true)).toEqual({
      kind: "new",
      newLeaf: "tab",
    });
  });

  test("switches to a tab already showing the note, whatever was requested", (): void => {
    for (const requested of [false, true, "tab", "split", "window"] as const) {
      for (const alwaysNewTab of [false, true]) {
        expect(
          chooseReminderOpenTarget(existing, requested, alwaysNewTab),
        ).toEqual({ kind: "existing", leaf: existing });
      }
    }
  });
});
