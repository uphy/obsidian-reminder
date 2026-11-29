import { monthShortName, usesOwnDateNames, weekdayShortName } from "i18n";
import { moment } from "model/moment";

export class Day {
  constructor(public date: moment.Moment) {}

  public isToday(date: moment.Moment) {
    if (this.date === undefined) {
      return false;
    }
    return (
      this.date.date() === date.date() &&
      this.date.month() === date.month() &&
      this.date.year() === date.year()
    );
  }

  public isHoliday() {
    // Weekend highlighting is intentionally absolute Saturday/Sunday
    // (locale- and week-start-independent), using `.day()` (0=Sunday..6=Saturday).
    return [0, 6].includes(this.date.day());
  }
}

export class Week {
  public days: Array<Day> = [];
  constructor(private weekStart: moment.Moment) {
    const current = weekStart.clone();
    for (let i: number = 0; i < 7; i++) {
      this.days.push(new Day(current.clone()));
      current.add(1, "day");
    }
  }

  get key(): number {
    return this.weekStart.valueOf();
  }
}

export class Month {
  public weeks: Array<Week> = [];
  private weekStart: number;
  constructor(
    public monthStart: moment.Moment,
    weekStart?: number,
  ) {
    this.weekStart = weekStart || 0;
    const current = monthStart
      .clone()
      .add(-(monthStart.day() - this.weekStart + 7) % 7, "day");
    for (let i: number = 0; i < 6; i++) {
      if (i > 0 && !this.isThisMonth(current)) {
        break;
      }
      this.weeks.push(new Week(current.clone()));
      current.add(1, "week");
    }
  }

  public isThisMonth(date: moment.Moment) {
    return (
      this.monthStart.month() === date.month() &&
      this.monthStart.year() === date.year()
    );
  }
}

export class Calendar {
  private _current: Month;
  public today: moment.Moment;
  public weekStart: number;

  constructor(
    today?: moment.Moment,
    monthStart?: moment.Moment,
    weekStart?: number,
  ) {
    this.weekStart = weekStart || 0;
    if (today) {
      this.today = today;
    } else {
      this.today = moment();
    }

    if (monthStart) {
      this._current = new Month(
        monthStart.clone().set("date", 1),
        this.weekStart,
      );
    } else {
      this._current = new Month(
        this.today.clone().set("date", 1),
        this.weekStart,
      );
    }
  }

  public nextMonth() {
    return new Calendar(
      this.today,
      this._current.monthStart.clone().add(1, "month"),
      this.weekStart,
    );
  }

  public previousMonth() {
    return new Calendar(
      this.today,
      this._current.monthStart.clone().add(-1, "month"),
      this.weekStart,
    );
  }

  public calendarString() {
    const daysOfWeek = Array.from({ length: 7 }, (_, i) =>
      moment()
        .day((this.weekStart + i) % 7)
        .format("ddd"),
    ).join(" ");
    let str = `${this._current.monthStart.format("YYYY, MMM")}\n${daysOfWeek}\n`;
    this._current.weeks.forEach((week) => {
      let line = " ";
      week.days.forEach((slot) => {
        let s;
        if (slot.date) {
          if (this._current.isThisMonth(slot.date)) {
            s = slot.date.format("DD");
          } else {
            s = "  ";
          }
        } else {
          s = "  ";
        }
        line = line + s + "  ";
      });
      str = str + line + "\n";
    });
    return str;
  }

  get current() {
    return this._current;
  }
}

/**
 * Where the calendar header can read localized names from: moment's
 * `localeData()`, injected so tests can pass a fixed set of names.
 */
export interface DateNameSource {
  weekdaysShort(): string[];
  monthsShort(): string[];
}

/**
 * The short weekday name for the calendar header, indexed by moment's `day()`
 * (0 = Sunday).
 *
 * Uses the plugin's translation when it has one, and otherwise the app's
 * moment locale, so an Obsidian in a language the plugin does not translate
 * gets its own weekday names instead of English.
 */
export function calendarWeekdayShortName(
  day: number,
  source: DateNameSource = moment.localeData(),
): string {
  if (usesOwnDateNames()) {
    return weekdayShortName(day);
  }
  return source.weekdaysShort()[((day % 7) + 7) % 7] ?? weekdayShortName(day);
}

/**
 * The short month name for the calendar header, indexed by month
 * (0 = January), chosen the same way as `calendarWeekdayShortName()`.
 */
export function calendarMonthShortName(
  month: number,
  source: DateNameSource = moment.localeData(),
): string {
  if (usesOwnDateNames()) {
    return monthShortName(month);
  }
  return (
    source.monthsShort()[((month % 12) + 12) % 12] ?? monthShortName(month)
  );
}
