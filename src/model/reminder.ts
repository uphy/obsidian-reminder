import { t } from "i18n";
import type { ReadOnlyReference } from "model/ref";
import { DateTime, Time } from "model/time";

/**
 * Where a reminder comes from.
 *
 * - `line`: a task line in the note's body, addressed by its row.
 * - `note`: the note's frontmatter. `format` names the code that understands
 *   the format, `key` identifies the reminder inside the note (a property
 *   name, for instance), and `label` is the short text shown to the user
 *   to tell it from other note reminders (empty when there is nothing to
 *   tell apart).
 */
export type ReminderOrigin =
  | { kind: "line"; row: number }
  | { kind: "note"; format: string; key: string; label: string };

export type NoteReminderOrigin = Extract<ReminderOrigin, { kind: "note" }>;

// Separates the parts of a note reminder's key. A control character cannot
// appear in a path or a property name, so the parts cannot run together.
const KEY_SEPARATOR = "\u0001";

/**
 * `title` with its runs of white space collapsed. A reminder restored from
 * data.json keeps the title an earlier version read, which may space the gap
 * its date left differently (`task  #tag` for `task @{2021-09-12} #tag`).
 */
export function comparableTitle(title: string): string {
  return title.replace(/\s+/g, " ").trim();
}

/**
 * Checks whether one title is the other with every occurrence of a single
 * word removed, which is how adding or removing the Tasks plugin's global
 * filter changes a title.
 */
function differsByOneWord(a: string, b: string): boolean {
  const wordsA = a.split(/\s+/).filter((word) => word !== "");
  const wordsB = b.split(/\s+/).filter((word) => word !== "");
  const [longer, shorter] =
    wordsA.length >= wordsB.length ? [wordsA, wordsB] : [wordsB, wordsA];
  if (longer.length === shorter.length) {
    return false;
  }
  return Array.from(new Set(longer)).some((word) => {
    const rest = longer.filter((w) => w !== word);
    return (
      rest.length === shorter.length && rest.every((w, i) => w === shorter[i])
    );
  });
}

export class Reminder {
  // To avoid duplicate notification, set this flag true before notification and set false on notification done.
  public muteNotification: boolean = false;

  /* Given that `muteNotification` above is playing double duty, we need a flag
   * that lets us serialize reminder display to prevent overload problems on
   * mobile.
   *
   * It should be set to `true` before the reminder is displayed, and then set
   * to false once the reminder is dealt with.
   */
  public beingDisplayed: boolean = false;

  constructor(
    public file: string,
    public title: string,
    public time: DateTime,
    public origin: ReminderOrigin,
    public done: boolean,
  ) {}

  /** A reminder written on a task line. */
  static ofLine(
    file: string,
    title: string,
    time: DateTime,
    row: number,
    done: boolean,
  ): Reminder {
    return new Reminder(file, title, time, { kind: "line", row }, done);
  }

  /**
   * A reminder read from the note's frontmatter. Such a reminder only exists
   * while it is pending, so it is never `done`.
   */
  static ofNote(
    file: string,
    title: string,
    time: DateTime,
    origin: NoteReminderOrigin,
  ): Reminder {
    return new Reminder(file, title, time, origin, false);
  }

  /** The row of the task line, or `undefined` for a note reminder. */
  row(): number | undefined {
    return this.origin.kind === "line" ? this.origin.row : undefined;
  }

  isNote(): boolean {
    return this.origin.kind === "note";
  }

  /**
   * A note reminder whose property holds a date without a time. Snoozing it
   * writes a date back, so it is only offered whole-day options (see
   * `latersFor()`).
   */
  isDateOnlyNote(): boolean {
    return this.isNote() && !this.time.hasTimePart;
  }

  /**
   * Identifies the reminder for mute flags.
   *
   * The line form must not change: mute flags saved by earlier versions are
   * matched by it. A note reminder leaves the title out, so that editing the
   * title does not make an already dismissed reminder notify again.
   */
  key() {
    if (this.origin.kind === "note") {
      return [
        this.file,
        this.origin.format,
        this.origin.key,
        this.time.toString(),
      ].join(KEY_SEPARATOR);
    }
    return this.file + this.title + this.time.toString();
  }

  /**
   * Identifies the reminder for the notifications on screen: `key()`, but
   * with the white space in a line reminder's title collapsed.
   * `Reminders.replaceFile()` keeps a reminder muted when only that spacing
   * changed, so its notification has to stay open as well: once closed, it
   * would never be shown again.
   */
  notificationKey(): string {
    if (this.origin.kind === "note") {
      return this.key();
    }
    return this.file + comparableTitle(this.title) + this.time.toString();
  }

  /**
   * Checks whether this reminder's time has already passed at `nowMillis`.
   * A date-only reminder falls back to `defaultTime` (the "Reminder Time"
   * setting) for its time part. This is the single expiry predicate shared
   * by the notification flow (`Reminders.getExpiredReminders()`) and the
   * "Overdue" grouping (`groupReminders()`).
   */
  isExpired(nowMillis: number, defaultTime?: Time): boolean {
    return this.time.getTimeInMillis(defaultTime) <= nowMillis;
  }

  equals(reminder: Reminder) {
    const a = this.origin;
    const b = reminder.origin;
    const sameOrigin =
      a.kind === "line"
        ? b.kind === "line" && a.row === b.row
        : b.kind === "note" &&
          a.format === b.format &&
          a.key === b.key &&
          a.label === b.label;
    return (
      sameOrigin &&
      this.title === reminder.title &&
      this.time.equals(reminder.time) &&
      this.file === reminder.file
    );
  }

  public getFileName(): string {
    return Reminder.extractFileName(this.file);
  }

  static extractFileName(path: string) {
    const p = path.split(/[/\\]/);
    return p[p.length - 1]!.replace(/^(.*?)(\..+)?$/, "$1");
  }
}

export class Reminders {
  public fileToReminders: Map<string, Array<Reminder>> = new Map();
  public reminders: Array<Reminder> = [];
  public reminderTime?: ReadOnlyReference<Time>;

  constructor(private onChange: () => void) {}

  public getExpiredReminders(defaultTime: Time): Array<Reminder> {
    const now = new Date().getTime();
    const result: Array<Reminder> = [];
    for (let i = 0; i < this.reminders.length; i++) {
      const reminder = this.reminders[i]!;
      if (reminder.isExpired(now, defaultTime)) {
        result.push(reminder);
      } else {
        break;
      }
    }
    return result;
  }

  /**
   * Unmutes a reminder so that it is notified again. `reminder` may be an
   * object captured when its notification was shown: a reload of the note in
   * the meantime (`replaceFile()`) stores new objects and copies the mute
   * flag onto them by key, so the flag is cleared on the stored reminder with
   * the same key as well as on the given object.
   */
  public unmute(reminder: Reminder) {
    reminder.muteNotification = false;
    const key = reminder.key();
    for (const stored of this.fileToReminders.get(reminder.file) ?? []) {
      if (stored.key() === key) {
        stored.muteNotification = false;
      }
    }
  }

  /**
   * The time of day a reminder is notified at, as `HH:mm`. A reminder
   * without a time part is notified at the "Reminder time" setting, so that
   * is what is shown for it, not midnight.
   */
  public timeOfDay(time: DateTime): string {
    return time.format("HH:mm", this.reminderTime?.value);
  }

  public byDate(date: DateTime) {
    return this.reminders.filter(
      (reminder) => reminder.time.toYYYYMMDD() === date.toYYYYMMDD(),
    );
  }

  /**
   * Moves `reminder` to `time` and sorts the list again, for a snooze that
   * updates the reminder before the rewritten line is read back.
   *
   * Setting `reminder.time` alone would leave the list out of order: the
   * re-read then finds the reminders it already holds, so `replaceFile()`
   * returns early without sorting, and `getExpiredReminders()`, which stops
   * at the first reminder that is not due, would never reach the ones after
   * the snoozed reminder's old place.
   */
  public reschedule(reminder: Reminder, time: DateTime) {
    reminder.time = time;
    this.sortReminders();
  }

  public removeReminder(reminder: Reminder) {
    console.debug("Remove reminder: %o", reminder);
    this.reminders.remove(reminder);
    const file = this.fileToReminders.get(reminder.file);
    if (file) {
      file.remove(reminder);
      if (file.length === 0) {
        this.fileToReminders.delete(reminder.file);
      }
    }
    this.onChange();
  }

  public clear() {
    this.fileToReminders.clear();
    this.reminders = [];
    this.onChange();
  }

  public removeByFile(filePath: string) {
    if (this.fileToReminders.delete(filePath)) {
      this.sortReminders();
      return true;
    }
    return false;
  }

  public replaceFile(filePath: string, reminders: Array<Reminder>): boolean {
    // migrate muteNotification property
    const oldReminders = this.fileToReminders.get(filePath);
    if (oldReminders) {
      if (this.equals(oldReminders, reminders)) {
        return false;
      }
      const keyToMuteNotification = new Map<string, boolean>();
      for (const reminder of oldReminders) {
        keyToMuteNotification.set(reminder.key(), reminder.muteNotification);
      }
      // A line reminder's key holds its title, so a rescan that only changes
      // the title (the Tasks plugin's global filter added or removed from it,
      // or a title saved by an earlier version with other spacing) would lose
      // the flag and notify an already dismissed reminder again. Fall back to
      // the old reminder on the same line with the same time, but only when
      // its title differs by white space or by one word added or removed, and
      // no new reminder kept its key: a different task that moved onto that
      // line, or a line rewritten as another task, must not inherit the flag.
      const newKeys = new Set(reminders.map((reminder) => reminder.key()));
      const lineToOldReminder = new Map<string, Reminder>();
      for (const reminder of oldReminders) {
        const lineKey = Reminders.lineKey(reminder);
        if (lineKey !== undefined && !newKeys.has(reminder.key())) {
          lineToOldReminder.set(lineKey, reminder);
        }
      }
      for (const reminder of reminders) {
        let mute = keyToMuteNotification.get(reminder.key());
        if (mute === undefined) {
          const lineKey = Reminders.lineKey(reminder);
          const old =
            lineKey === undefined ? undefined : lineToOldReminder.get(lineKey);
          if (
            old &&
            (comparableTitle(old.title) === comparableTitle(reminder.title) ||
              differsByOneWord(old.title, reminder.title))
          ) {
            mute = old.muteNotification;
          }
        }
        keyToMuteNotification.set(reminder.key(), reminder.muteNotification);
        if (mute !== undefined) {
          reminder.muteNotification = mute;
        }
      }
    }
    // update
    this.fileToReminders.set(filePath, reminders);
    this.sortReminders();
    return true;
  }

  private static lineKey(reminder: Reminder): string | undefined {
    const row = reminder.row();
    if (row === undefined) {
      return undefined;
    }
    return [row, reminder.time.toString()].join(KEY_SEPARATOR);
  }

  private equals(r1: Array<Reminder>, r2: Array<Reminder>) {
    if (r1.length !== r2.length) {
      return false;
    }
    // Sort copies so we don't mutate the arrays passed in (r1 may be the
    // array stored inside fileToReminders, and an equality check must not
    // change stored state).
    const sorted1 = [...r1];
    const sorted2 = [...r2];
    this.sort(sorted1);
    this.sort(sorted2);
    return sorted1.every((a, i) => a.equals(sorted2[i]!));
  }

  private sortReminders() {
    const reminders: Array<Reminder> = [];

    for (const r of this.fileToReminders.values()) {
      reminders.push(...r);
    }

    this.sort(reminders);
    this.reminders = reminders;
    this.onChange();
  }

  private sort(reminders: Array<Reminder>) {
    reminders.sort((a, b) => {
      const d =
        a.time.getTimeInMillis(this.reminderTime?.value) -
        b.time.getTimeInMillis(this.reminderTime?.value);
      return d > 0 ? 1 : d < 0 ? -1 : 0;
    });
  }
}

export type DateDisplayFormat = {
  yearMonthFormat: string;
  monthDayFormat: string;
  shortDateWithWeekdayFormat: string;
  timeFormat: string;
};

export type DateDisplayFormatPreset = {
  name: string;
  format: DateDisplayFormat;
};

export const dateDisplayFormatPresets: DateDisplayFormatPreset[] = [
  {
    name: "US Style (12h)",
    format: {
      yearMonthFormat: "MMMM YYYY",
      monthDayFormat: "MM/DD",
      shortDateWithWeekdayFormat: "M/DD (ddd)",
      timeFormat: "h:mm A",
    },
  },
  {
    name: "US Style (24h)",
    format: {
      yearMonthFormat: "MMMM YYYY",
      monthDayFormat: "MM/DD",
      shortDateWithWeekdayFormat: "M/DD (ddd)",
      timeFormat: "HH:mm",
    },
  },
  {
    name: "EU Style (24h)",
    format: {
      yearMonthFormat: "MMMM YYYY",
      monthDayFormat: "DD/MM",
      shortDateWithWeekdayFormat: "D/MM (ddd)",
      timeFormat: "HH:mm",
    },
  },
  {
    name: "EU Style (12h)",
    format: {
      yearMonthFormat: "MMMM YYYY",
      monthDayFormat: "DD/MM",
      shortDateWithWeekdayFormat: "D/MM (ddd)",
      timeFormat: "h:mm A",
    },
  },
  {
    name: "JP Style (24h)",
    format: {
      yearMonthFormat: "YYYY年MM月",
      monthDayFormat: "MM/DD",
      shortDateWithWeekdayFormat: "M月D日 (ddd)",
      timeFormat: "HH:mm",
    },
  },
  {
    name: "JP Style (12h)",
    format: {
      yearMonthFormat: "YYYY年MM月",
      monthDayFormat: "MM/DD",
      shortDateWithWeekdayFormat: "M月D日 (ddd)",
      timeFormat: "h:mm A",
    },
  },
];

function generateGroup(
  time: DateTime,
  now: DateTime,
  reminderTime: Time,
  format: DateDisplayFormat,
) {
  const days = DateTime.duration(now, time, "days", reminderTime);
  if (days > 30) {
    return new Group(
      time.formatForDisplay(format.yearMonthFormat, reminderTime),
      (time) => time.formatForDisplay(format.monthDayFormat, reminderTime),
    );
  }
  if (days >= 7) {
    return new Group(t("Over 1 week"), (time) =>
      time.formatForDisplay(format.monthDayFormat, reminderTime),
    );
  }
  if (time.toYYYYMMDD(reminderTime) === now.toYYYYMMDD(reminderTime)) {
    const todaysGroup = new Group(t("Today"), (time) =>
      time.formatForDisplay(format.timeFormat, reminderTime),
    );
    todaysGroup.isToday = true;
    return todaysGroup;
  }
  if (
    time.toYYYYMMDD(reminderTime) ===
    now.add(1, "days", reminderTime).toYYYYMMDD()
  ) {
    return new Group(t("Tomorrow"), (time) =>
      time.formatForDisplay(format.timeFormat, reminderTime),
    );
  }
  return new Group(
    time.formatForDisplay(format.shortDateWithWeekdayFormat, reminderTime),
    (time) => time.formatForDisplay(format.timeFormat, reminderTime),
  );
}

class Group {
  public isToday: boolean = false;
  public isOverdue: boolean = false;
  constructor(
    public name: string,
    private timeToStringFunc: (time: DateTime) => string,
  ) {}

  timeToString(time: DateTime): string {
    return this.timeToStringFunc(time);
  }
}

export function groupReminders(
  sortedReminders: Array<Reminder>,
  reminderTime: Time,
  format: DateDisplayFormat,
): Array<GroupedReminder> {
  const now = DateTime.now();
  const nowMillis = now.getTimeInMillis();
  const result: Array<GroupedReminder> = [];
  let currentReminders: Array<Reminder> = [];
  const overdueReminders: Array<Reminder> = [];
  // Always shows today's group
  let previousGroup: Group = generateGroup(now, now, reminderTime, format);
  for (let i = 0; i < sortedReminders.length; i++) {
    const r = sortedReminders[i]!;
    // The Overdue group must reflect actual time, not just mute state:
    // `muteNotification` is only set by the notification flow, so with
    // notifications disabled (or at startup, before the first notification
    // fires) it never gets set. Use the same expiry predicate as
    // `Reminders.getExpiredReminders()`.
    if (r.muteNotification || r.isExpired(nowMillis, reminderTime)) {
      overdueReminders.push(r);
      continue;
    }
    const group = generateGroup(r.time, now, reminderTime, format);
    if (group.name !== previousGroup.name) {
      if (currentReminders.length > 0 || previousGroup.isToday) {
        result.push(new GroupedReminder(previousGroup, currentReminders));
      }
      currentReminders = [];
    }
    currentReminders.push(r);
    previousGroup = group;
  }
  if (currentReminders.length > 0) {
    result.push(new GroupedReminder(previousGroup, currentReminders));
  }
  if (overdueReminders.length > 0) {
    const overdueGroup: Group = new Group(t("Overdue"), (time) => {
      // Overdue reminders can be from a previous day, so a time-only label
      // like "09:00" would be ambiguous about which day it refers to.
      // Show the date only (no time) for previous days: once a reminder is
      // days overdue the exact time matters little, and with the default
      // formats the date label has the same width as the time label, keeping
      // the titles within the group aligned.
      if (time.toYYYYMMDD(reminderTime) === now.toYYYYMMDD(reminderTime)) {
        return time.formatForDisplay(format.timeFormat, reminderTime);
      }
      return time.formatForDisplay(format.monthDayFormat, reminderTime);
    });
    overdueGroup.isOverdue = true;
    result.splice(0, 0, new GroupedReminder(overdueGroup, overdueReminders));
  }
  return result;
}

export class GroupedReminder {
  constructor(
    private group: Group,
    public reminders: Array<Reminder>,
  ) {}

  get name() {
    return this.group.name;
  }

  get isOverdue() {
    return this.group.isOverdue;
  }

  timeToString(time: DateTime): string {
    return this.group.timeToString(time);
  }
}
