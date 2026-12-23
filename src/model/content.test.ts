import { Content } from "model/content";
import type { ReminderUpdateResult } from "model/content";
import { setReminderFormatConfig } from "model/format";
import {
  ReminderFormatConfig,
  ReminderFormatParameterKey,
} from "model/format/reminder-base";
import { Reminder } from "model/reminder";
import { DateTime } from "model/time";

const FILE = "file.md";

beforeAll((): void => {
  // Recurring tasks advance from "now"; pin it so the next occurrence is
  // the day after the task's date.
  const config = new ReminderFormatConfig();
  config.setParameterValue(
    ReminderFormatParameterKey.now,
    DateTime.parse("2026-01-01 09:00"),
  );
  setReminderFormatConfig(config);
});

afterAll((): void => {
  setReminderFormatConfig(new ReminderFormatConfig());
});

function lines(...l: Array<string>): string {
  return [...l, ""].join("\n");
}

/** The reminders a notification would hold: read once, from `text`. */
function shownFrom(text: string): Map<string, Reminder> {
  return new Map(
    new Content(FILE, text).getReminders().map((r) => [r.title, r]),
  );
}

async function update(
  text: string,
  reminder: Reminder,
  edit: { checked: boolean; time?: DateTime },
  expectedTime?: DateTime,
): Promise<{ written: ReminderUpdateResult; text: string }> {
  const content = new Content(FILE, text);
  const written = await content.updateReminder(reminder, edit, expectedTime);
  return { written, text: content.getContent() };
}

describe("Content#updateReminder()", (): void => {
  test("completes each task of a note in turn after recurring ones inserted lines above them (#89)", async (): Promise<void> => {
    const text = lines(
      "- [ ] a (@2026-01-01 10:00 🔁every day)",
      "- [ ] b (@2026-01-01 10:00 🔁every day)",
      "- [ ] c (@2026-01-01 10:00)",
    );
    const shown = shownFrom(text);

    const first = await update(text, shown.get("a")!, { checked: true });
    const second = await update(first.text, shown.get("b")!, {
      checked: true,
    });
    const third = await update(second.text, shown.get("c")!, {
      checked: true,
    });

    expect([first.written, second.written, third.written]).toEqual([
      "written",
      "written",
      "written",
    ]);
    expect(third.text).toBe(
      lines(
        "- [ ] a (@2026-01-02 10:00 🔁every day)",
        "- [x] a (@2026-01-01 10:00 🔁every day)",
        "- [ ] b (@2026-01-02 10:00 🔁every day)",
        "- [x] b (@2026-01-01 10:00 🔁every day)",
        "- [x] c (@2026-01-01 10:00)",
      ),
    );
  });

  test("snoozes the task that moved, matching it by the time it was shown for", async (): Promise<void> => {
    const shown = shownFrom(
      lines("- [ ] a (@2026-01-01 10:00)", "- [ ] b (@2026-01-01 10:00)"),
    );
    const b = shown.get("b")!;
    const shownTime = b.time;
    const later = DateTime.parse("2026-01-01 11:00");
    // The notification moves `reminder.time` before the write happens.
    b.time = later;

    const result = await update(
      lines(
        "- [ ] added (@2026-01-01 10:00)",
        "- [ ] a (@2026-01-01 10:00)",
        "- [ ] b (@2026-01-01 10:00)",
      ),
      b,
      { checked: false, time: later },
      shownTime,
    );

    expect(result).toEqual({
      written: "written",
      text: lines(
        "- [ ] added (@2026-01-01 10:00)",
        "- [ ] a (@2026-01-01 10:00)",
        "- [ ] b (@2026-01-01 11:00)",
      ),
    });
  });

  test("writes nothing when the task's row now holds another task and the task is gone", async (): Promise<void> => {
    const shown = shownFrom(lines("- [ ] a (@2026-01-01 10:00)"));
    const text = lines("- [ ] other (@2026-01-01 10:00)");

    const result = await update(text, shown.get("a")!, { checked: true });

    expect(result).toEqual({ written: "missing", text });
  });

  test("finds the line of a reminder whose stored title has other spacing", async (): Promise<void> => {
    // Stored by a version that left the date's gap in the Kanban title.
    const stored = Reminder.ofLine(
      FILE,
      "task   #tag",
      DateTime.parse("2026-01-01 10:00"),
      0,
      false,
    );

    const result = await update(
      lines("- [ ] task #tag (@2026-01-01 10:00)"),
      stored,
      { checked: true },
    );

    expect(result).toEqual({
      written: "written",
      text: lines("- [x] task #tag (@2026-01-01 10:00)"),
    });
  });

  test("writes nothing when the task now holds another time", async (): Promise<void> => {
    const shown = shownFrom(lines("- [ ] a (@2026-01-01 10:00)"));
    const text = lines("- [ ] a (@2026-01-02 10:00)");

    const result = await update(text, shown.get("a")!, { checked: true });

    expect(result).toEqual({ written: "missing", text });
  });

  test("leaves an already completed line with the same title and time alone", async (): Promise<void> => {
    const shown = shownFrom(lines("- [ ] a (@2026-01-01 10:00)"));
    const text = lines("- [x] a (@2026-01-01 10:00)");

    const result = await update(text, shown.get("a")!, { checked: true });

    expect(result).toEqual({ written: "missing", text });
  });

  test("of identical tasks, edits the one on the reminder's row, else the nearest", async (): Promise<void> => {
    const text = lines(
      "- [ ] a (@2026-01-01 10:00)",
      "- [ ] a (@2026-01-01 10:00)",
      "- [ ] a (@2026-01-01 10:00)",
    );
    const onRow = new Content(FILE, text).getReminders()[1]!;

    expect((await update(text, onRow, { checked: true })).text).toBe(
      lines(
        "- [ ] a (@2026-01-01 10:00)",
        "- [x] a (@2026-01-01 10:00)",
        "- [ ] a (@2026-01-01 10:00)",
      ),
    );

    const moved = lines(
      "- [ ] x (@2026-01-01 10:00)",
      "- [ ] x (@2026-01-01 10:00)",
      "- [ ] a (@2026-01-01 10:00)",
      "- [ ] a (@2026-01-01 10:00)",
    );
    expect((await update(moved, onRow, { checked: true })).text).toBe(
      lines(
        "- [ ] x (@2026-01-01 10:00)",
        "- [ ] x (@2026-01-01 10:00)",
        "- [x] a (@2026-01-01 10:00)",
        "- [ ] a (@2026-01-01 10:00)",
      ),
    );
  });
});
