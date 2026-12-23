import { DateTime } from "model/time";
import type { Moment } from "moment";
import { RRule } from "rrule";
import type { Frequency } from "rrule";

/**
 * Whether `recurrence` is a rule `nextOccurrence` can read. Lets a caller
 * tell a rule that was not understood from one that has simply ended (both
 * make `nextOccurrence` return undefined).
 */
export function isValidRecurrence(recurrence: string): boolean {
  const cleaned = recurrence.replace(/\bwhen\s+done\b/gi, "").trim();
  if (cleaned === "") {
    return false;
  }
  try {
    const options = RRule.parseText(cleaned);
    return options != null && options.freq != null;
  } catch {
    return false;
  }
}

/**
 * Whether `freq` repeats within a day (hours, minutes, seconds), so that the
 * time of day matters and not only the date.
 */
function isSubDailyFrequency(freq: Frequency | undefined): boolean {
  return (
    freq === RRule.HOURLY || freq === RRule.MINUTELY || freq === RRule.SECONDLY
  );
}

/**
 * How the time of day matters to `recurrence`: it repeats within a day
 * (`every 2 hours`), names an hour (`every day at 9`), or neither (null).
 */
export function timeOfDayRule(recurrence: string): "subDaily" | "hour" | null {
  const cleaned = recurrence.replace(/\bwhen\s+done\b/gi, "").trim();
  try {
    const options = RRule.parseText(cleaned);
    if (isSubDailyFrequency(options?.freq)) {
      return "subDaily";
    }
    return options?.byhour != null ? "hour" : null;
  } catch {
    return null;
  }
}

/**
 * Compute the next occurrence of a recurrence rule after `dtStart` and `now`.
 *
 * By default, recurrence is anchored to `dtStart` (preserving its weekday /
 * day of month / month of year) and advances past `now`. When `recurrence`
 * includes `when done`, the series is re-anchored to `now`'s date instead.
 * Rules that repeat within a day (hours, minutes) advance past `now` itself
 * rather than past `dtStart`'s time of day on `now`'s date, and with
 * `when done` they are re-anchored to `now` (to the minute).
 *
 * Both `dtStart` and the moment inside `now` are cloned on entry: neither
 * argument is mutated by this function.
 *
 * @param recurrence natural-language recurrence text accepted by
 *   `RRule.parseText` (e.g. "every day", "every month on the 1st"), optionally
 *   suffixed with "when done".
 * @param dtStart the current occurrence's date/time; recurrence is computed
 *   relative to this (unless "when done" is specified).
 * @param now the current time, used to advance overdue series past today (or
 *   as the new anchor when "when done" is specified) while keeping `dtStart`'s
 *   time of day.
 * @returns the next occurrence, or `undefined` when the recurrence text
 *   can't be parsed (a warning is logged in that case) or the series has
 *   legitimately ended (an `until` rule whose date has passed, or `for 1 time`).
 */
export function nextOccurrence(
  recurrence: string,
  dtStart: Moment,
  now: DateTime,
): Date | undefined {
  const isWhenDone = /\bwhen\s+done\b/i.test(recurrence);
  const cleanedRecurrence = recurrence.replace(/\bwhen\s+done\b/gi, "").trim();

  let rruleOptions;
  try {
    rruleOptions = RRule.parseText(cleanedRecurrence);
  } catch (e) {
    console.warn(
      "Failed to parse recurrence text: recurrence=%s, error=%o",
      recurrence,
      e,
    );
    return undefined;
  }
  if (!rruleOptions) {
    return undefined;
  }

  dtStart = dtStart.clone();
  const timeOfDay = {
    hour: dtStart.get("hour"),
    minute: dtStart.get("minute"),
    second: dtStart.get("second"),
    millisecond: dtStart.get("millisecond"),
  };

  // Rules that repeat within a day (`every hour`, `every 12 hours`,
  // `every 30 minutes`) look for the next occurrence after `now` itself.
  // Moving `now` to `dtStart`'s time of day would land earlier today, and
  // the next occurrence after that can already be in the past.
  const subDaily = isSubDailyFrequency(rruleOptions.freq);

  let anchor: Moment;
  let afterDate: Moment;
  if (isWhenDone) {
    anchor = subDaily
      ? now.moment().clone().set({ second: 0, millisecond: 0 })
      : now.moment().clone().set(timeOfDay);
    afterDate = anchor.clone();
  } else {
    anchor = dtStart.clone();
    afterDate = subDaily
      ? now.moment().clone()
      : now.moment().clone().set(timeOfDay);
    if (afterDate.isBefore(anchor)) {
      afterDate = anchor.clone();
    }
  }

  // Count rules with count > 1 never end the series because the markdown line
  // does not track remaining occurrences across completions. Keeping `count`
  // when anchored to `dtStart` would cause `rrule.after()` to return null if
  // the task is completed more than `count` periods late. (`for 1 time` has
  // `count === 1` and intentionally yields no occurrence after `dtStart`.)
  if (rruleOptions.count != null && rruleOptions.count > 1) {
    delete rruleOptions.count;
  }

  // Clamp month-end dates (29th, 30th, 31st) to the last day of short months
  // (e.g. Jan 31 -> Feb 28/29 instead of skipping February to Mar 31),
  // matching the Tasks plugin's behavior when no explicit day rule is given.
  if (
    rruleOptions.freq === RRule.MONTHLY &&
    rruleOptions.bymonthday == null &&
    rruleOptions.byweekday == null &&
    rruleOptions.bynweekday == null &&
    rruleOptions.bysetpos == null &&
    anchor.date() >= 29
  ) {
    const targetDay = anchor.date();
    rruleOptions.bymonthday = Array.from(
      { length: targetDay - 28 + 1 },
      (_, i) => 28 + i,
    );
    rruleOptions.bysetpos = -1;
  } else if (
    rruleOptions.freq === RRule.YEARLY &&
    rruleOptions.bymonth == null &&
    rruleOptions.bymonthday == null &&
    rruleOptions.byweekday == null &&
    rruleOptions.bynweekday == null &&
    rruleOptions.bysetpos == null &&
    anchor.month() === 1 &&
    anchor.date() === 29
  ) {
    rruleOptions.bymonth = [2];
    rruleOptions.bymonthday = [28, 29];
    rruleOptions.bysetpos = -1;
  }

  const base = anchor.clone();
  const utcAnchor = anchor.clone().utc(true);
  rruleOptions.dtstart = utcAnchor.toDate();
  const rrule = new RRule(rruleOptions);

  const utcAfterDate = afterDate.clone().utc(true);
  const rdate = rrule.after(utcAfterDate.toDate(), false);
  if (rdate == null) {
    return undefined;
  }

  const next = base.clone();
  next.set({
    year: rdate.getUTCFullYear(),
    month: rdate.getUTCMonth(),
    date: rdate.getUTCDate(),
    hour: rdate.getUTCHours(),
    minute: rdate.getUTCMinutes(),
    second: rdate.getUTCSeconds(),
  });
  return next.toDate();
}

/**
 * The next occurrence of a rule that repeats within a day (`every 2 hours`)
 * for a `date` without a time of day.
 *
 * Such a date can't tell one hour from the next, so the occurrences left on
 * the day itself, and on today, would write the same or a passed date back and
 * the reminder would be shown again at once. The first one on a later day is
 * the next one that can be written. The rule is counted from the start of the
 * day, so `every 48 hours` still skips a day.
 */
export function nextOccurrenceOnLaterDay(
  recurrence: string,
  date: DateTime,
  now: DateTime,
): Date | undefined {
  const isWhenDone = /\bwhen\s+done\b/i.test(recurrence);
  const start = (isWhenDone ? now : date).moment().clone().startOf("day");
  const latest = start.isAfter(now.moment()) ? start : now.moment();
  return nextOccurrence(
    recurrence.replace(/\bwhen\s+done\b/gi, ""),
    start,
    new DateTime(latest.clone().endOf("day"), true),
  );
}
