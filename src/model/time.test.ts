import { getLanguage, setLanguage } from "i18n";
import { moment } from "model/moment";
import {
  DateTime,
  Later,
  Time,
  futureLaters,
  latersFor,
  nextWeekday,
  parseLater,
  parseLaters,
  quickPicks,
  snoozeChoiceAhead,
  snoozeTime,
} from "model/time";

/**
 * Obsidian's bundled moment ships every locale, which is why the display
 * formats can render month and weekday names in the selected language at all.
 * The npm moment jest uses ships locales as separate modules, so the one these
 * tests need is defined here instead of being imported (importing it would add
 * it to the global moment for the whole test file, hiding the "the plugin never
 * calls moment.locale()" assertion below).
 */
beforeAll(() => {
  if (!moment.locales().includes("zh-cn")) {
    moment.defineLocale("zh-cn", {
      months:
        "一月_二月_三月_四月_五月_六月_七月_八月_九月_十月_十一月_十二月".split(
          "_",
        ),
      monthsShort: "1月_2月_3月_4月_5月_6月_7月_8月_9月_10月_11月_12月".split(
        "_",
      ),
      weekdays: "星期日_星期一_星期二_星期三_星期四_星期五_星期六".split("_"),
      weekdaysShort: "周日_周一_周二_周三_周四_周五_周六".split("_"),
      weekdaysMin: "日_一_二_三_四_五_六".split("_"),
    });
  }
  if (!moment.locales().includes("ja")) {
    moment.defineLocale("ja", {
      months: "1月_2月_3月_4月_5月_6月_7月_8月_9月_10月_11月_12月".split("_"),
      monthsShort: "1月_2月_3月_4月_5月_6月_7月_8月_9月_10月_11月_12月".split(
        "_",
      ),
      weekdays: "日曜日_月曜日_火曜日_水曜日_木曜日_金曜日_土曜日".split("_"),
      weekdaysShort: "日_月_火_水_木_金_土".split("_"),
      weekdaysMin: "日_月_火_水_木_金_土".split("_"),
      meridiem: (hour) => (hour < 12 ? "午前" : "午後"),
    });
  }
  // defineLocale() also makes the new locale global; put the app's back.
  moment.locale("en");
});

afterEach(() => {
  setLanguage("en");
  window.localStorage.clear();
  moment.locale("en");
});

describe("parseLater()", () => {
  test("labels a relative option in English", () => {
    expect(parseLater("in 2 hours").label).toBe("In 2 hours");
  });

  test("keeps the singular unit singular", () => {
    expect(parseLater("in 1 minute").label).toBe("In 1 minute");
    // The count decides the unit word, so "1 hours" is labelled in the
    // singular too.
    expect(parseLater("in 1 hours").label).toBe("In 1 hour");
  });

  test("translates the label but still parses the English input", () => {
    setLanguage("zh-cn");

    expect(parseLater("in 2 hours").label).toBe("2 小时后");
    expect(parseLater("in 1 minute").label).toBe("1 分钟后");
    expect(parseLater("tomorrow").label).toBe("明天");
  });

  test("parses a whole list of English options under another language", () => {
    setLanguage("zh-cn");

    expect(
      parseLaters("In 30 minutes\nTomorrow").map((later) => later.label),
    ).toEqual(["30 分钟后", "明天"]);
  });

  test("rejects an unsupported option in the selected language", () => {
    setLanguage("zh-cn");

    expect(() => parseLater("in 2 fortnights")).toThrow("不支持的格式");
  });
});

describe("parseLater() - counts", () => {
  test("rejects a count that is not a number", () => {
    expect(() => parseLater("in some minutes")).toThrow("Unsupported format");
  });
});

describe("quickPicks()", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const laters = (): Array<Later> =>
    parseLaters("In 30 minutes\nIn 1 hour\nTomorrow\nNext week");
  const labels = (
    query: string,
    from: Array<Later> = laters(),
  ): Array<string> => quickPicks(from, query).map((later) => later.label);

  test("lists every option for an empty filter", () => {
    expect(labels("")).toEqual([
      "In 30 minutes",
      "In 1 hour",
      "Tomorrow",
      "Next week",
    ]);
  });

  test("keeps the options whose label contains the text", () => {
    expect(labels("in")).toEqual(["In 30 minutes", "In 1 hour"]);
    expect(labels("WEEK")).toEqual(["Next week"]);
  });

  test("leads with the typed text when it reads as an option", () => {
    jest.useFakeTimers({ now: moment("2026-11-29 10:00").toDate() });
    const picks = quickPicks(laters(), "  in 20   minutes ");
    expect(picks.map((later) => later.label)).toEqual(["In 20 minutes"]);
    expect(picks[0]!.later().toString()).toBe("2026-11-29 10:20");
  });

  test("leaves the typed text out when an option already has its label", () => {
    expect(labels("tomorrow")).toEqual(["Tomorrow"]);
    expect(labels("in 1 hours")).toEqual(["In 1 hour"]);
  });

  test("reads the typed text in English under another language", () => {
    setLanguage("ja");
    expect(labels("in 20 minutes")[0]).toBe(parseLater("in 20 minutes").label);
    expect(labels("tomorrow")).toEqual(["明日"]);
  });

  test("lists an option once when two have the same label", () => {
    expect(labels("", parseLaters("In 1 hour\nin 1 hours\nTomorrow"))).toEqual([
      "In 1 hour",
      "Tomorrow",
    ]);
  });

  test("offers nothing for text that is neither an option nor readable", () => {
    expect(labels("in 20")).toEqual([]);
    expect(labels("someday")).toEqual([]);
  });
});

describe("DateTime.formatForDisplay()", () => {
  test("applies the selected language per instance, not to moment", () => {
    setLanguage("zh-cn");

    const time = DateTime.parse("2026-11-05");

    expect(time.formatForDisplay("MMMM YYYY")).toBe("十一月 2026");
    expect(time.formatForDisplay("ddd")).toBe("周四");
    // The app's locale is shared with Obsidian's own date parsing, so the
    // plugin must never change it.
    expect(moment.locale()).toBe("en");
  });

  test("renders Japanese month and weekday names for ja", () => {
    setLanguage("ja");

    const time = DateTime.parse("2026-11-05");

    expect(time.formatForDisplay("YYYY年MMMM")).toBe("2026年11月");
    expect(time.formatForDisplay("ddd")).toBe("木");
    expect(time.formatForDisplay("A")).toBe("午前");
    expect(moment.locale()).toBe("en");
  });

  test("leaves format() on the app's locale, whatever the setting is", () => {
    setLanguage("zh-cn");

    // format() is the write path (DATE_TIME_FORMATTER.toString()); changing it
    // with the display language would make written dates unreadable to the
    // parser, which uses the app's locale.
    expect(DateTime.parse("2026-11-05").format("MMMM YYYY")).toBe(
      "November 2026",
    );
    expect(DateTime.parse("2026-11-05").formatForDisplay("MMMM")).toBe(
      "十一月",
    );
  });

  test("renders in the app's locale when the setting is automatic", () => {
    // "Automatic" is deliberately a no-op for dates: Obsidian already sets
    // moment's locale from its own UI language, and taking the resolved
    // language instead would change how dates render for everyone who never
    // touched the setting.
    window.localStorage.setItem("language", "zh");
    setLanguage("auto");

    expect(getLanguage()).toBe("zh-cn");
    expect(DateTime.parse("2026-11-05").formatForDisplay("MMMM")).toBe(
      "November",
    );
  });

  test("applies the default time before formatting", () => {
    const time = DateTime.parse("2026-11-05");

    expect(time.formatForDisplay("HH:mm[ on ]MMMM", Time.parse("09:30"))).toBe(
      "09:30 on November",
    );
  });
});

describe("parseLater() - today", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('"today" is today, as a date', () => {
    jest.useFakeTimers({ now: moment("2026-11-29 00:05").toDate() });
    const later = parseLater("Today");
    expect(later.label).toBe("Today");
    expect(later.later().toString()).toBe("2026-11-29");
  });
});

describe("snoozeTime()", () => {
  const snoozed = (current: string, chosen: string): string =>
    snoozeTime(DateTime.parse(current), DateTime.parse(chosen)).toString();

  test("a whole-day choice keeps the time of day of a timed reminder", () => {
    expect(snoozed("2021-08-28 12:00", "2021-09-04")).toBe("2021-09-04 12:00");
  });

  test("a whole-day choice with the time it was computed at keeps the reminder's time", () => {
    // `tomorrow()` and its kin carry the time they were computed at.
    const chosen = new DateTime(moment("2026-11-30 17:42:13"), false);
    const moved = snoozeTime(DateTime.parse("2026-11-29 09:15"), chosen);
    expect(moved.hasTimePart).toBe(true);
    expect(moved.moment().format("YYYY-MM-DD HH:mm:ss")).toBe(
      "2026-11-30 09:15:00",
    );
  });

  test("the time of day is the wall-clock time on a day the clocks change", () => {
    // Only tells something in a zone with daylight saving time, e.g. under
    // `TZ=America/New_York`, where 2027-03-14 has 23 hours and 2027-11-07
    // has 25. Elsewhere these are ordinary days.
    expect(snoozed("2027-03-13 09:00", "2027-03-14")).toBe("2027-03-14 09:00");
    expect(snoozed("2027-11-06 09:00", "2027-11-07")).toBe("2027-11-07 09:00");
  });

  test("a reminder without a time stays a date", () => {
    expect(snoozed("2021-08-28", "2021-09-04")).toBe("2021-09-04");
  });

  test("a timed choice is used as is", () => {
    expect(snoozed("2021-08-28 12:00", "2021-08-28 12:30")).toBe(
      "2021-08-28 12:30",
    );
    expect(snoozed("2021-08-28", "2021-08-28 12:30")).toBe("2021-08-28 12:30");
  });
});

describe("latersFor()", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const reminderTime = Time.parse("09:00");
  const settingLaters = (): Array<Later> =>
    parseLaters("In 30 minutes\nIn 1 hour\nIn 3 hours\nTomorrow\nNext week");
  const labelsFor = (
    current: string,
    dateOnly: boolean,
    laters: Array<Later>,
  ): Array<string> =>
    latersFor(DateTime.parse(current), dateOnly, laters, reminderTime).map(
      (l) => l.label,
    );

  test("a date-only reminder is offered the whole-day options only", () => {
    expect(labelsFor("2026-11-29", true, settingLaters())).toEqual([
      "Tomorrow",
      "Next week",
    ]);
  });

  test("any other reminder is offered every option", () => {
    expect(labelsFor("2026-11-29 09:00", false, settingLaters())).toEqual(
      settingLaters().map((l) => l.label),
    );
  });

  test('"Today" is offered for a reminder from the day before, shown after midnight', () => {
    jest.useFakeTimers({ now: moment("2026-11-29 00:05").toDate() });
    const laters = parseLaters("Today\nTomorrow");
    expect(labelsFor("2026-11-28 23:59", false, laters)).toEqual([
      "Today",
      "Tomorrow",
    ]);
  });

  test('"Today" is left out once the time of day has passed today', () => {
    jest.useFakeTimers({ now: moment("2026-11-29 09:00").toDate() });
    const laters = parseLaters("Today\nTomorrow");
    expect(labelsFor("2026-11-29 09:00", false, laters)).toEqual(["Tomorrow"]);
  });

  test('"Today" for a date is due at the reminder time', () => {
    const laters = parseLaters("Today\nTomorrow");
    jest.useFakeTimers({ now: moment("2026-11-29 08:00").toDate() });
    expect(labelsFor("2026-11-28", true, laters)).toEqual([
      "Today",
      "Tomorrow",
    ]);
    jest.setSystemTime(moment("2026-11-29 09:30").toDate());
    expect(labelsFor("2026-11-28", true, laters)).toEqual(["Tomorrow"]);
  });
});

describe("snoozeChoiceAhead()", () => {
  const reminderTime = Time.parse("09:00");
  const ahead = (current: string, chosen: string, now: string): string =>
    snoozeChoiceAhead(
      DateTime.parse(current),
      DateTime.parse(chosen),
      reminderTime,
      DateTime.parse(now),
    ).toString();

  test('"Today" still ahead is used as is', () => {
    expect(ahead("2026-11-28", "2026-11-29", "2026-11-29 08:40")).toBe(
      "2026-11-29",
    );
  });

  test('"Today" for a date picked after the reminder time moves to tomorrow', () => {
    expect(ahead("2026-11-28", "2026-11-29", "2026-11-29 09:20")).toBe(
      "2026-11-30",
    );
  });

  test('"Today" for a timed reminder picked after its time moves to tomorrow', () => {
    expect(ahead("2026-11-27 23:50", "2026-11-28", "2026-11-28 23:55")).toBe(
      "2026-11-29",
    );
  });

  test("a time of day is used as is", () => {
    expect(ahead("2026-11-28", "2026-11-29 09:00", "2026-11-29 09:20")).toBe(
      "2026-11-29 09:00",
    );
  });
});

describe("futureLaters()", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('"Today" cannot pause notifications', () => {
    jest.useFakeTimers({ now: moment("2026-11-29 10:00").toDate() });
    const laters = parseLaters("Today\nIn 1 hour\nTomorrow");
    expect(futureLaters(laters).map((l) => l.label)).toEqual([
      "In 1 hour",
      "Tomorrow",
    ]);
  });
});

describe("nextWeekday()", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  // 2026-11-29 is a Sunday; the week runs through Saturday 2026-12-05.
  const week = [
    "2026-11-29",
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
  ];
  const names = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  week.forEach((today, todayIndex) => {
    names.forEach((name, weekday) => {
      test(`on ${names[todayIndex]}, next ${name} is within the next 7 days`, () => {
        jest.useFakeTimers({ now: moment(`${today} 10:00`).toDate() });
        const time = nextWeekday(weekday)();
        expect(time.hasTimePart).toBe(false);
        expect(time.moment().day()).toBe(weekday);
        const days = time.moment().diff(moment(today), "days");
        expect(days).toBeGreaterThanOrEqual(1);
        expect(days).toBeLessThanOrEqual(7);
      });
    });
  });

  test("on a Monday, next Monday is a week later", () => {
    jest.useFakeTimers({ now: moment("2026-11-30 10:00").toDate() });
    expect(nextWeekday(1)().format("YYYY-MM-DD")).toBe("2026-12-07");
  });

  test("on a Sunday, next Sunday is a week later", () => {
    jest.useFakeTimers({ now: moment("2026-11-29 10:00").toDate() });
    expect(nextWeekday(0)().format("YYYY-MM-DD")).toBe("2026-12-06");
  });

  test("on a Saturday, next Sunday is the next day", () => {
    jest.useFakeTimers({ now: moment("2026-12-05 23:30").toDate() });
    expect(nextWeekday(0)().format("YYYY-MM-DD")).toBe("2026-12-06");
  });
});
