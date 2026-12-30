import {
  changeReminderFormat,
  reminderPluginReminderFormat,
  setReminderFormatConfig,
  tasksPluginReminderFormat,
} from "model/format";
import {
  ReminderFormatConfig,
  ReminderFormatParameterKey,
} from "model/format/reminder-base";
import { moment } from "model/moment";
import { ConstantReference } from "model/ref";
import { DATE_TIME_FORMATTER, DateTime } from "model/time";
import { toggleChecklist } from "./toggle-checklist";

function setFormats(date: string, dateTime: string) {
  DATE_TIME_FORMATTER.setTimeFormat(
    new ConstantReference(date),
    new ConstantReference(dateTime),
    new ConstantReference(false),
  );
}

function setNow(now: string) {
  const config = new ReminderFormatConfig();
  config.setParameterValue(
    ReminderFormatParameterKey.now,
    new DateTime(moment(now), true),
  );
  setReminderFormatConfig(config);
}

/** Toggles `lineNumber` of a note and records what was written and shown. */
async function toggle(text: string, lineNumber = 0) {
  const writes: Array<string> = [];
  const notices: Array<string> = [];
  await toggleChecklist(
    {
      read: async () => text,
      write: async (written) => {
        writes.push(written);
      },
      notify: (message) => notices.push(message),
    },
    "folder/Tasks.md",
    lineNumber,
  );
  return { writes, notices };
}

describe("toggleChecklist()", (): void => {
  let warn: jest.SpyInstance;

  beforeEach((): void => {
    warn = jest.spyOn(console, "warn").mockImplementation();
  });

  afterEach((): void => {
    warn.mockRestore();
    // All of these are shared module state.
    setFormats("YYYY-MM-DD", "YYYY-MM-DD HH:mm");
    setReminderFormatConfig(new ReminderFormatConfig());
    changeReminderFormat([reminderPluginReminderFormat]);
  });

  test("a line whose next occurrence cannot be written is left alone and the user is told", async (): Promise<void> => {
    // Without a year, no occurrence after 12/31 can be written.
    setFormats("MM/DD", "MM/DD HH:mm");
    setNow(`${moment().year()}-12-31 10:15`);

    const { writes, notices } = await toggle("- [ ] Task (@12/31 🔁every day)");

    expect(writes).toEqual([]);
    expect(notices).toEqual([
      '"Task" in Tasks could not be updated, so "Done" was not recorded',
    ]);
  });

  test("a Tasks recurring task whose series has ended is still checked off", async (): Promise<void> => {
    changeReminderFormat([tasksPluginReminderFormat]);
    setNow("2025-07-01 10:15");

    const { writes, notices } = await toggle(
      "- [ ] Daily report 🔁 every day until 2025-07-01 📅 2025-07-01",
    );

    expect(writes).toEqual([
      "- [x] Daily report 🔁 every day until 2025-07-01 📅 2025-07-01",
    ]);
    expect(notices).toEqual([]);
  });

  test("a task without a reminder is toggled", async (): Promise<void> => {
    const { writes, notices } = await toggle("text\n- [ ] Task", 1);

    expect(writes).toEqual(["text\n- [x] Task"]);
    expect(notices).toEqual([]);
  });

  test("a line that is not a task writes nothing", async (): Promise<void> => {
    const { writes, notices } = await toggle("text\n- [ ] Task", 0);

    expect(writes).toEqual([]);
    expect(notices).toEqual([]);
  });
});
