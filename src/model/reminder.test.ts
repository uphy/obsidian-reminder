import { moment } from "model/moment";
import { ConstantReference } from "./ref";
import { DateTime, Time } from "./time";
import { Reminder, Reminders, groupReminders } from "./reminder";
import type { DateDisplayFormat, GroupedReminder } from "./reminder";

describe("Reminder", (): void => {
  test("extractFileName()", (): void => {
    expect(Reminder.extractFileName("/dir1/dir2/file")).toBe("file");
    expect(Reminder.extractFileName("/dir1/dir2/file.md")).toBe("file");
    expect(Reminder.extractFileName("/dir1/dir2/file.md.zip")).toBe("file");
    expect(Reminder.extractFileName("/dir1/dir2/file.")).toBe("file.");

    expect(Reminder.extractFileName("file.md")).toBe("file");
  });

  test("the key of a line reminder is file, title and time run together", (): void => {
    // Saved mute flags are matched by this exact string.
    const reminder = Reminder.ofLine(
      "dir/file.md",
      "Task",
      DateTime.parse("2021-09-08 10:00"),
      3,
      false,
    );
    expect(reminder.key()).toBe("dir/file.mdTask2021-09-08 10:00");
    expect(reminder.row()).toBe(3);
    expect(reminder.isNote()).toBe(false);
  });

  test("the notification key of a line reminder ignores the title's spacing", (): void => {
    const line = (title: string, time = "2021-09-08 10:00"): Reminder =>
      Reminder.ofLine("file.md", title, DateTime.parse(time), 0, false);
    const shown = line("task   #tag").notificationKey();

    expect(line("task #tag").notificationKey()).toBe(shown);
    expect(line("other #tag").notificationKey()).not.toBe(shown);
    expect(line("task #tag", "2021-09-09").notificationKey()).not.toBe(shown);
  });

  test("the key of a note reminder separates properties and ignores the title", (): void => {
    const time = DateTime.parse("2021-09-08");
    const note = (key: string, title: string): Reminder =>
      Reminder.ofNote("file.md", title, time, {
        kind: "note",
        format: "property",
        key,
        label: key,
      });

    expect(note("a", "title").key()).not.toBe(note("b", "title").key());
    expect(note("a", "title").key()).toBe(note("a", "another").key());
    expect(note("a", "title").notificationKey()).toBe(note("a", "title").key());
    expect(note("a", "title").row()).toBeUndefined();
    expect(note("a", "title").isNote()).toBe(true);
  });

  test("isDateOnlyNote() is true only for a note reminder with a date", (): void => {
    const note = (time: string): Reminder =>
      Reminder.ofNote("file.md", "title", DateTime.parse(time), {
        kind: "note",
        format: "property",
        key: "due",
        label: "due",
      });
    const line = (time: string): Reminder =>
      Reminder.ofLine("file.md", "title", DateTime.parse(time), 0, false);

    expect(note("2021-09-08").isDateOnlyNote()).toBe(true);
    expect(note("2021-09-08 10:00").isDateOnlyNote()).toBe(false);
    expect(line("2021-09-08").isDateOnlyNote()).toBe(false);
    expect(line("2021-09-08 10:00").isDateOnlyNote()).toBe(false);
  });

  test("equals() tells a line reminder from a note reminder", (): void => {
    const time = DateTime.parse("2021-09-08");
    const line = Reminder.ofLine("file.md", "title", time, 0, false);
    const note = (title: string, label: string): Reminder =>
      Reminder.ofNote("file.md", title, time, {
        kind: "note",
        format: "property",
        key: "a",
        label,
      });

    expect(line.equals(note("title", "a"))).toBe(false);
    expect(note("title", "a").equals(line)).toBe(false);
    expect(note("title", "a").equals(note("title", "a"))).toBe(true);
    expect(note("title", "a").equals(note("changed", "a"))).toBe(false);
    expect(note("title", "a").equals(note("title", "changed"))).toBe(false);
  });
});

describe("groupReminders()", (): void => {
  const format: DateDisplayFormat = {
    yearMonthFormat: "YYYY, MMMM",
    monthDayFormat: "MM/DD",
    shortDateWithWeekdayFormat: "M/DD (ddd)",
    timeFormat: "HH:mm",
  };
  const reminderTime = Time.parse("09:00");

  function makeReminder(time: DateTime): Reminder {
    return Reminder.ofLine("file.md", "title", time, 0, false);
  }

  // `groupReminders` calls `DateTime.now()` internally. The clock is pinned
  // to local noon so "an hour ago" and "a minute from now" stay on the same
  // calendar day; tests about the day boundary set their own time.
  function setNow(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number = 0,
  ): void {
    jest.setSystemTime(new Date(year, month - 1, day, hour, minute, second));
  }

  beforeEach((): void => {
    jest.useFakeTimers();
    setNow(2026, 11, 29, 12, 0);
  });

  afterEach((): void => {
    jest.useRealTimers();
  });

  function groupOf(
    groups: Array<GroupedReminder>,
    reminder: Reminder,
  ): GroupedReminder | undefined {
    return groups.find((g) => g.reminders.includes(reminder));
  }

  test("an unmuted reminder whose time is in the past is grouped as Overdue", (): void => {
    const reminder = makeReminder(DateTime.now().add(-1, "hours"));

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Overdue");
    expect(group?.isOverdue).toBe(true);
  });

  test("a muted reminder is grouped as Overdue even if its time is in the future", (): void => {
    const reminder = makeReminder(DateTime.now().add(1, "days"));
    reminder.muteNotification = true;

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Overdue");
    expect(group?.isOverdue).toBe(true);
  });

  test("an unmuted reminder later today is grouped as Today, not Overdue", (): void => {
    const reminder = makeReminder(DateTime.now().add(1, "minutes"));

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Today");
    expect(group?.isOverdue).toBe(false);
  });

  test("a date-only reminder for today is not overdue before the default reminder time", (): void => {
    const reminder = makeReminder(
      DateTime.parse(moment().format("YYYY-MM-DD")),
    );
    // A default time that is still in the future for the current day.
    const futureReminderTime = Time.parse(
      moment().add(1, "minutes").format("HH:mm"),
    );

    const groups = groupReminders([reminder], futureReminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Today");
    expect(group?.isOverdue).toBe(false);
  });

  test("a date-only reminder for a past date is grouped as Overdue", (): void => {
    const reminder = makeReminder(
      DateTime.parse(moment().subtract(1, "days").format("YYYY-MM-DD")),
    );

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Overdue");
    expect(group?.isOverdue).toBe(true);
  });

  test("Overdue timeToString() shows the date only (no time) for a reminder from a previous day", (): void => {
    // The fixture intentionally has a time component to prove it is dropped.
    const reminder = makeReminder(
      DateTime.parse(
        moment().subtract(3, "days").format("YYYY-MM-DD") + " 10:30",
      ),
    );

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Overdue");
    expect(group?.timeToString(reminder.time)).toBe(
      moment().subtract(3, "days").format("MM/DD"),
    );
  });

  test("Overdue timeToString() shows only the time for a reminder from earlier today", (): void => {
    const time = DateTime.now().add(-1, "hours");
    const reminder = makeReminder(time);

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Overdue");
    expect(group?.timeToString(reminder.time)).toBe(time.format("HH:mm"));
  });

  test("Overdue timeToString() shows the date for a reminder an hour ago that fell on the previous day", (): void => {
    setNow(2026, 11, 29, 0, 30);
    const reminder = makeReminder(DateTime.parse("2026-11-28 23:30"));

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Overdue");
    expect(group?.timeToString(reminder.time)).toBe("11/28");
  });

  test("a reminder a minute after midnight is grouped as Tomorrow, not Today", (): void => {
    setNow(2026, 11, 29, 23, 59, 30);
    const reminder = makeReminder(DateTime.parse("2026-11-30 00:00"));

    const groups = groupReminders([reminder], reminderTime, format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Tomorrow");
    expect(group?.isOverdue).toBe(false);
  });

  test("a date-only reminder for today is overdue once the default reminder time has passed", (): void => {
    setNow(2026, 11, 29, 9, 0, 30);
    const reminder = makeReminder(DateTime.parse("2026-11-29"));

    const groups = groupReminders([reminder], Time.parse("09:00"), format);

    const group = groupOf(groups, reminder);
    expect(group?.name).toBe("Overdue");
    expect(group?.isOverdue).toBe(true);
  });
});

describe("Reminders#unmute()", (): void => {
  function makeNote(key: string): Reminder {
    return Reminder.ofNote("file.md", "title", DateTime.parse("2021-09-08"), {
      kind: "note",
      format: "property",
      key,
      label: key,
    });
  }

  test("unmutes the stored reminder", (): void => {
    const reminders = new Reminders(() => {});
    const shown = makeNote("remind");
    reminders.replaceFile("file.md", [shown]);
    shown.muteNotification = true;

    reminders.unmute(shown);

    expect(shown.muteNotification).toBe(false);
  });

  test("unmutes the reminder that replaced the given one on a reload", (): void => {
    const reminders = new Reminders(() => {});
    const shown = makeNote("remind");
    reminders.replaceFile("file.md", [shown]);
    shown.muteNotification = true;
    // The note is reloaded with one more reminder while the notification is
    // open: the mute flag moves to a new object with the same key.
    const reloaded = makeNote("remind");
    const other = makeNote("other");
    other.muteNotification = true;
    reminders.replaceFile("file.md", [reloaded, other]);
    expect(reloaded.muteNotification).toBe(true);

    reminders.unmute(shown);

    expect(reloaded.muteNotification).toBe(false);
    expect(shown.muteNotification).toBe(false);
    expect(other.muteNotification).toBe(true);
  });

  test("unmutes the given reminder when its note is no longer stored", (): void => {
    const reminders = new Reminders(() => {});
    const shown = makeNote("remind");
    shown.muteNotification = true;

    reminders.unmute(shown);

    expect(shown.muteNotification).toBe(false);
  });
});

describe("Reminders#replaceFile()", (): void => {
  function makeReminder(title: string, time: string): Reminder {
    return Reminder.ofLine("file.md", title, DateTime.parse(time), 0, false);
  }

  test("an equal list reports no change and keeps the mute flag", (): void => {
    const reminders = new Reminders(() => {});
    const original = makeReminder("task", "2021-09-08 10:00");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    const changed = reminders.replaceFile("file.md", [
      makeReminder("task", "2021-09-08 10:00"),
    ]);

    expect(changed).toBe(false);
    expect(reminders.reminders[0]?.muteNotification).toBe(true);
  });

  test("a reminder that comes back with the same key stays muted", (): void => {
    const reminders = new Reminders(() => {});
    const original = makeReminder("task", "2021-09-08 10:00");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    const changed = reminders.replaceFile("file.md", [
      makeReminder("task", "2021-09-08 10:00"),
      makeReminder("another", "2021-09-09 10:00"),
    ]);

    expect(changed).toBe(true);
    const byTitle = new Map(
      reminders.reminders.map((r) => [r.title, r.muteNotification]),
    );
    expect(byTitle.get("task")).toBe(true);
    expect(byTitle.get("another")).toBe(false);
  });

  test("a reminder whose time changed is not muted", (): void => {
    const reminders = new Reminders(() => {});
    const original = makeReminder("task", "2021-09-08 10:00");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    reminders.replaceFile("file.md", [
      makeReminder("task", "2021-09-08 11:00"),
    ]);

    expect(reminders.reminders[0]?.muteNotification).toBe(false);
  });
  test("a line reminder whose title changed on the same line stays muted", (): void => {
    // A rescan after the Tasks plugin's global filter changed renames the
    // reminder; a dismissed one must not notify again.
    const reminders = new Reminders(() => {});
    const original = makeReminder("TODO Pay rent", "2021-09-08 10:00");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    reminders.replaceFile("file.md", [
      makeReminder("Pay rent", "2021-09-08 10:00"),
    ]);

    expect(reminders.reminders[0]?.muteNotification).toBe(true);
  });

  test("a line reminder whose global filter was removed mid-title stays muted", (): void => {
    const reminders = new Reminders(() => {});
    const original = makeReminder("Pay #task rent", "2021-09-08 10:00");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    reminders.replaceFile("file.md", [
      makeReminder("Pay rent", "2021-09-08 10:00"),
    ]);

    expect(reminders.reminders[0]?.muteNotification).toBe(true);
  });

  test("a line reminder whose title only changed its spacing stays muted, and its notification open", (): void => {
    // Earlier versions saved the gap a Kanban date left in the title.
    const reminders = new Reminders(() => {});
    const original = makeReminder("task   #tag", "2021-09-08 10:00");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    reminders.replaceFile("file.md", [
      makeReminder("task #tag", "2021-09-08 10:00"),
    ]);

    expect(reminders.reminders[0]?.muteNotification).toBe(true);
    expect(reminders.reminders[0]?.notificationKey()).toBe(
      original.notificationKey(),
    );
  });

  test("a task inserted onto a muted task's line with the same time is not muted", (): void => {
    const reminders = new Reminders(() => {});
    const time = DateTime.parse("2026-11-29");
    const original = Reminder.ofLine("file.md", "Call Bob", time, 2, false);
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    const inserted = Reminder.ofLine("file.md", "Buy milk", time, 2, false);
    const moved = Reminder.ofLine("file.md", "Call Bob", time, 3, false);
    reminders.replaceFile("file.md", [inserted, moved]);

    expect(inserted.muteNotification).toBe(false);
    expect(moved.muteNotification).toBe(true);
  });

  test("a muted line rewritten as another task with the same time is not muted", (): void => {
    const reminders = new Reminders(() => {});
    const original = makeReminder("Call Bob", "2026-11-29");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    reminders.replaceFile("file.md", [
      makeReminder("Call Alice", "2026-11-29"),
    ]);

    expect(reminders.reminders[0]?.muteNotification).toBe(false);
  });

  test("a line reminder whose title changed on another line is not muted", (): void => {
    const reminders = new Reminders(() => {});
    const original = makeReminder("TODO Pay rent", "2021-09-08 10:00");
    reminders.replaceFile("file.md", [original]);
    original.muteNotification = true;

    reminders.replaceFile("file.md", [
      Reminder.ofLine(
        "file.md",
        "Pay rent",
        DateTime.parse("2021-09-08 10:00"),
        1,
        false,
      ),
    ]);

    expect(reminders.reminders[0]?.muteNotification).toBe(false);
  });
});

describe("Reminders#timeOfDay()", (): void => {
  function remindersAt(reminderTime: string): Reminders {
    const reminders = new Reminders(() => {});
    reminders.reminderTime = new ConstantReference(Time.parse(reminderTime));
    return reminders;
  }

  test("a reminder without a time shows the reminder time, not midnight", (): void => {
    const date = new DateTime(moment("2026-11-14", "YYYY-MM-DD"), false);
    expect(remindersAt("09:00").timeOfDay(date)).toBe("09:00");
  });

  test("a reminder with a time shows its own time", (): void => {
    const time = new DateTime(
      moment("2026-11-14 18:30", "YYYY-MM-DD HH:mm"),
      true,
    );
    expect(remindersAt("09:00").timeOfDay(time)).toBe("18:30");
  });
});

describe("Reminders#reschedule()", (): void => {
  const minutes = (n: number): DateTime =>
    DateTime.ofEpochMillis(Date.now() + n * 60 * 1000);
  const line = (title: string, time: DateTime, row: number): Reminder =>
    Reminder.ofLine("file.md", title, time, row, false);

  test("a snoozed reminder no longer holds back a later one that comes due", (): void => {
    const reminders = new Reminders(() => {});
    const a = line("A", minutes(-2), 0);
    const b = line("B", minutes(-1), 1);
    reminders.replaceFile("file.md", [a, b]);
    const moved = minutes(60 * 24);

    // "Remind me later" on A, then the re-read of the rewritten line, which
    // finds the same reminders as the ones already stored.
    reminders.reschedule(a, moved);
    const changed = reminders.replaceFile("file.md", [
      line("A", moved, 0),
      line("B", b.time, 1),
    ]);

    expect(changed).toBe(false);
    expect(a.time).toBe(moved);
    expect(reminders.reminders.map((r) => r.title)).toEqual(["B", "A"]);
    expect(
      reminders.getExpiredReminders(Time.parse("09:00")).map((r) => r.title),
    ).toEqual(["B"]);
  });

  test("tells the listeners that the list changed", (): void => {
    const onChange = jest.fn();
    const reminders = new Reminders(onChange);
    const a = line("A", minutes(-2), 0);
    reminders.replaceFile("file.md", [a]);
    onChange.mockClear();

    reminders.reschedule(a, minutes(30));

    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
