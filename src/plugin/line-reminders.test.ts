import {
  changeReminderFormat,
  reminderPluginReminderFormat,
  tasksPluginReminderFormat,
} from "model/format";
import { Reminders } from "model/reminder";
import type { Reminder } from "model/reminder";
import { DateTime } from "model/time";
import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import { ReminderPluginFileSystem } from "./filesystem";
import { applyLineAction } from "./line-reminders";
import type { LineReminderAction } from "./line-reminders";

/**
 * One note behind a real `ReminderPluginFileSystem`, so that the write goes
 * through the same line lookup as in the app. `sync()` replaces the note's
 * text the way a sync tool does, before the vault's `modify` event has been
 * handled: the stored reminders still describe the old text.
 */
async function setup(initial: string) {
  const path = "folder/Tasks.md";
  let text = initial;
  const file = Object.assign(new TFile(), { path, extension: "md" });
  const vault = {
    getAbstractFileByPath: () => file,
    getMarkdownFiles: () => [file],
    read: async () => text,
    cachedRead: async () => text,
    modify: async (_file: TFile, data: string) => {
      text = data;
    },
  } as unknown as Vault;
  const reminders = new Reminders(() => {});
  const fileSystem = new ReminderPluginFileSystem(
    vault,
    reminders,
    () => {},
    () => [],
    async () => {},
  );
  await fileSystem.reloadRemindersInAllFiles();
  const notices: Array<string> = [];
  const reloads: Array<string> = [];
  const apply = (reminder: Reminder, action: LineReminderAction) =>
    applyLineAction(
      {
        write: (r, edit, expectedTime) =>
          fileSystem.updateReminder(r, edit, expectedTime),
        reload: async (p) => {
          reloads.push(p);
          await fileSystem.reloadRemindersInFile(file);
        },
        notify: (message) => notices.push(message),
      },
      reminder,
      action,
    );
  return {
    reminders,
    notices,
    reloads,
    apply,
    text: () => text,
    sync: (synced: string) => {
      text = synced;
    },
    shown: () => reminders.reminders[0]!,
  };
}

function storedTimes(reminders: Reminders): Array<string> {
  return reminders.reminders.map((r) => r.time.toString());
}

describe("applyLineAction()", (): void => {
  test('"Done" after sync moved the task to another date writes nothing and tells the user (#85)', async (): Promise<void> => {
    const s = await setup("- [ ] Task (@2025-07-01)\n");
    const shown = s.shown();
    const shownTime = shown.time;
    s.sync("- [ ] Task (@2025-10-01)\n");

    // `showReminder()` also removes the reminder from the list before the
    // write lands; `removeReminder()` relies on Obsidian's `Array#remove`, so
    // here the list simply still holds the reminder of the old text.
    const result = await s.apply(shown, { type: "done", shownTime });

    expect(result).toBe("stale");
    // Before the fix this became "- [x] Task (@2025-07-01)".
    expect(s.text()).toBe("- [ ] Task (@2025-10-01)\n");
    expect(s.notices).toEqual([
      '"Task" in Tasks changed after the reminder was shown, so "Done" was not recorded',
    ]);
    expect(s.reloads).toEqual(["folder/Tasks.md"]);
    // The list shows the synced date, not the reminder of the old text.
    expect(storedTimes(s.reminders)).toEqual(["2025-10-01"]);
  });

  test('"Snooze" after sync moved the task to another date writes nothing and tells the user (#85)', async (): Promise<void> => {
    const s = await setup("- [ ] Task (@2025-07-01)\n");
    const shown = s.shown();
    const shownTime = shown.time;
    s.sync("- [ ] Task (@2025-10-01)\n");

    // What `showReminder()`'s "Remind me later" does before the write lands.
    const time = DateTime.parse("2025-07-02");
    shown.time = time;
    const result = await s.apply(shown, { type: "snooze", shownTime, time });

    expect(result).toBe("stale");
    // Before the fix this became "- [ ] Task (@2025-07-02)".
    expect(s.text()).toBe("- [ ] Task (@2025-10-01)\n");
    expect(s.notices).toEqual([
      '"Task" in Tasks changed after the reminder was shown, so "Snooze" was not recorded',
    ]);
    expect(storedTimes(s.reminders)).toEqual(["2025-10-01"]);
  });

  test('"Done" on an unchanged line writes it and says nothing', async (): Promise<void> => {
    const s = await setup("- [ ] Task (@2025-07-01)\n");
    const shown = s.shown();

    const result = await s.apply(shown, {
      type: "done",
      shownTime: shown.time,
    });

    expect(result).toBe("applied");
    expect(s.text()).toBe("- [x] Task (@2025-07-01)\n");
    expect(s.notices).toEqual([]);
    expect(s.reloads).toEqual([]);
  });

  test('"Snooze" on an unchanged line writes the new time and says nothing', async (): Promise<void> => {
    const s = await setup("- [ ] Task (@2025-07-01)\n");
    const shown = s.shown();
    const shownTime = shown.time;
    const time = DateTime.parse("2025-07-02");
    shown.time = time;

    const result = await s.apply(shown, { type: "snooze", shownTime, time });

    expect(result).toBe("applied");
    expect(s.text()).toBe("- [ ] Task (@2025-07-02)\n");
    expect(s.notices).toEqual([]);
  });

  test('"Done" the format can\'t apply to an unchanged line is reported without reading the line back', async (): Promise<void> => {
    changeReminderFormat([tasksPluginReminderFormat]);
    const spy = jest.spyOn(console, "warn").mockImplementation(() => {});
    try {
      // The series has ended, so there is no next occurrence to insert and
      // the Tasks format refuses to complete the line.
      const initial =
        "- [ ] Daily report 🔁 every day until 2025-07-01 📅 2025-07-01\n";
      const s = await setup(initial);
      const shown = s.shown();

      const result = await s.apply(shown, {
        type: "done",
        shownTime: shown.time,
      });

      expect(result).toBe("refused");
      expect(s.text()).toBe(initial);
      // Not "changed after the reminder was shown": nothing changed.
      expect(s.notices).toEqual([
        '"Daily report" in Tasks could not be updated, so "Done" was not recorded',
      ]);
      // Reading the unchanged line back would notify it again within seconds.
      expect(s.reloads).toEqual([]);
    } finally {
      spy.mockRestore();
      changeReminderFormat([reminderPluginReminderFormat]);
    }
  });

  test("a write that throws is reported without reading the line back", async (): Promise<void> => {
    const time = DateTime.parse("2025-07-01");
    const notices: Array<string> = [];
    const reloads: Array<string> = [];
    const shown = (await setup("- [ ] Task (@2025-07-01)\n")).shown();
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});

    const result = await applyLineAction(
      {
        write: async () => {
          throw new Error("disk full");
        },
        reload: async (path) => {
          reloads.push(path);
        },
        notify: (message) => notices.push(message),
      },
      shown,
      { type: "done", shownTime: time },
    );

    expect(result).toBe("failed");
    expect(notices).toEqual(["Could not update the reminder in Tasks"]);
    // Reading it back would notify the same reminder again within seconds.
    expect(reloads).toEqual([]);
    spy.mockRestore();
  });
});
