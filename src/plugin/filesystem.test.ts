import { Reminder, Reminders } from "model/reminder";
import { DateTime } from "model/time";
import { TFile } from "obsidian";
import type { Vault } from "obsidian";
import { ReminderPluginFileSystem } from "./filesystem";

/** A vault holding `notes` (path to text); only what a scan reads. */
function createFileSystem(
  notes: Map<string, string>,
  readNoteReminders: (
    path: string,
    content: string,
  ) => Array<Reminder> = () => [],
): { fileSystem: ReminderPluginFileSystem; reminders: Reminders } {
  const vault = {
    getMarkdownFiles: () =>
      [...notes.keys()].map((path) =>
        Object.assign(new TFile(), { path, extension: "md" }),
      ),
    cachedRead: async (file: TFile) => notes.get(file.path) ?? "",
  } as unknown as Vault;
  const reminders = new Reminders(() => {});
  const fileSystem = new ReminderPluginFileSystem(
    vault,
    reminders,
    () => {},
    () => [],
    async () => {},
    readNoteReminders,
  );
  return { fileSystem, reminders };
}

function titlesOf(reminders: Reminders, path: string): Array<string> {
  return (reminders.fileToReminders.get(path) ?? []).map((r) => r.title);
}

describe("ReminderPluginFileSystem#reloadRemindersInAllFiles()", (): void => {
  test("a rescan keeps a reminder muted when its note is unchanged", async (): Promise<void> => {
    const notes = new Map([["a.md", "- [ ] Task (@2021-09-14)"]]);
    const { fileSystem, reminders } = createFileSystem(notes);
    await fileSystem.reloadRemindersInAllFiles();
    expect(reminders.reminders).toHaveLength(1);
    reminders.reminders[0]!.muteNotification = true;

    await fileSystem.reloadRemindersInAllFiles();

    expect(reminders.reminders).toHaveLength(1);
    expect(reminders.reminders[0]!.muteNotification).toBe(true);
  });

  test("a rescan drops the reminders of a note that no longer exists", async (): Promise<void> => {
    const notes = new Map([
      ["a.md", "- [ ] Task A (@2021-09-14)"],
      ["b.md", "- [ ] Task B (@2021-09-15)"],
    ]);
    const { fileSystem, reminders } = createFileSystem(notes);
    await fileSystem.reloadRemindersInAllFiles();
    expect(reminders.reminders).toHaveLength(2);

    notes.delete("b.md");
    await fileSystem.reloadRemindersInAllFiles();

    expect([...reminders.fileToReminders.keys()]).toStrictEqual(["a.md"]);
    expect(reminders.reminders.map((r) => r.title)).toStrictEqual(["Task A"]);
  });

  test("a note keeps both its line reminders and its note reminders", async (): Promise<void> => {
    const notes = new Map([["a.md", "- [ ] Task (@2021-09-14)"]]);
    const { fileSystem, reminders } = createFileSystem(notes, (path) => [
      Reminder.ofNote(path, "a", DateTime.parse("2021-09-15"), {
        kind: "note",
        format: "property",
        key: "due",
        label: "due",
      }),
    ]);

    await fileSystem.reloadRemindersInAllFiles();

    expect(titlesOf(reminders, "a.md").sort()).toStrictEqual(["Task", "a"]);
  });
});

describe("ReminderPluginFileSystem#updateReminder()", (): void => {
  /**
   * A vault holding one note whose reads and writes each take a tick; the
   * first `failingWrites` writes reject without changing the note.
   */
  function createWritableFileSystem(
    initial: string,
    failingWrites = 0,
  ): {
    fileSystem: ReminderPluginFileSystem;
    text: () => string;
  } {
    let text = initial;
    let writesToFail = failingWrites;
    const tick = () => new Promise((resolve) => window.setTimeout(resolve, 0));
    const vault = {
      getAbstractFileByPath: (path: string) =>
        Object.assign(new TFile(), { path, extension: "md" }),
      read: async () => {
        const current = text;
        await tick();
        return current;
      },
      modify: async (_file: TFile, data: string) => {
        await tick();
        if (writesToFail > 0) {
          writesToFail--;
          throw new Error("write failed");
        }
        text = data;
      },
    } as unknown as Vault;
    const fileSystem = new ReminderPluginFileSystem(
      vault,
      new Reminders(() => {}),
      () => {},
      () => [],
      async () => {},
    );
    return { fileSystem, text: () => text };
  }

  test("two actions on one note fired together both land (#89)", async (): Promise<void> => {
    const initial =
      "- [ ] a (@2021-09-14 10:00)\n- [ ] b (@2021-09-14 10:00)\n";
    const { fileSystem, text } = createWritableFileSystem(initial);
    const time = DateTime.parse("2021-09-14 10:00");
    const a = Reminder.ofLine("a.md", "a", time, 0, false);
    const b = Reminder.ofLine("a.md", "b", time, 1, false);

    const results = await Promise.all([
      fileSystem.updateReminder(a, { checked: true }, time),
      fileSystem.updateReminder(b, { checked: true }, time),
    ]);

    expect(results).toEqual(["written", "written"]);
    expect(text()).toBe(
      "- [x] a (@2021-09-14 10:00)\n- [x] b (@2021-09-14 10:00)\n",
    );
  });

  test("a failed write doesn't block the next action on the same note", async (): Promise<void> => {
    const initial =
      "- [ ] a (@2021-09-14 10:00)\n- [ ] b (@2021-09-14 10:00)\n";
    const { fileSystem, text } = createWritableFileSystem(initial, 1);
    const time = DateTime.parse("2021-09-14 10:00");
    const a = Reminder.ofLine("a.md", "a", time, 0, false);
    const b = Reminder.ofLine("a.md", "b", time, 1, false);

    const results = await Promise.allSettled([
      fileSystem.updateReminder(a, { checked: true }, time),
      fileSystem.updateReminder(b, { checked: true }, time),
    ]);

    expect(results[0].status).toBe("rejected");
    expect(results[1]).toEqual({ status: "fulfilled", value: "written" });
    expect(text()).toBe(
      "- [ ] a (@2021-09-14 10:00)\n- [x] b (@2021-09-14 10:00)\n",
    );
  });

  test("writes nothing when the line no longer matches", async (): Promise<void> => {
    const initial = "- [ ] a (@2021-09-15 10:00)\n";
    const { fileSystem, text } = createWritableFileSystem(initial);
    const time = DateTime.parse("2021-09-14 10:00");
    const a = Reminder.ofLine("a.md", "a", time, 0, false);

    expect(await fileSystem.updateReminder(a, { checked: true }, time)).toBe(
      "missing",
    );
    expect(text()).toBe(initial);
  });
});
