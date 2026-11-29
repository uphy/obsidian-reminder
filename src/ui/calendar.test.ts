import { setLanguage } from "i18n";
import { moment } from "model/moment";
import {
  Calendar,
  type DateNameSource,
  calendarMonthShortName,
  calendarWeekdayShortName,
} from "ui/calendar";

describe("Calendar", (): void => {
  let calendar = new Calendar(moment("2021-09-23"));
  test("constructor()", (): void => {
    expect(calendar.current.monthStart.format("YYYY-MM-DD")).toBe("2021-09-01");
    expect(calendar.current.weeks.length).toBe(5);
    expect(calendar.current.weeks[0]!.days[0]!.date.format("YYYY-MM-DD")).toBe(
      "2021-08-29",
    );
    expect(calendar.current.weeks[4]!.days[6]!.date.format("YYYY-MM-DD")).toBe(
      "2021-10-02",
    );
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[0]!.days[2]!.date),
    ).toBe(false); // 8/31
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[0]!.days[3]!.date),
    ).toBe(true); // 9/1
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[4]!.days[4]!.date),
    ).toBe(true); // 9/30
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[4]!.days[5]!.date),
    ).toBe(false); // 10/1
  });
  test("nextMonth()", (): void => {
    calendar = calendar.nextMonth();
    expect(calendar.current.monthStart.format("YYYY-MM-DD")).toBe("2021-10-01");
    expect(calendar.current.weeks.length).toBe(6);
    expect(calendar.current.weeks[0]!.days[0]!.date.format("YYYY-MM-DD")).toBe(
      "2021-09-26",
    );
    expect(calendar.current.weeks[5]!.days[6]!.date.format("YYYY-MM-DD")).toBe(
      "2021-11-06",
    );
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[0]!.days[4]!.date),
    ).toBe(false); // 9/30
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[0]!.days[5]!.date),
    ).toBe(true); // 10/1
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[5]!.days[0]!.date),
    ).toBe(true); // 10/31
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[5]!.days[1]!.date),
    ).toBe(false); // 11/1
  });
  test("previousMonth()", (): void => {
    calendar = calendar.previousMonth();
    expect(calendar.current.monthStart.format("YYYY-MM-DD")).toBe("2021-09-01");
    expect(calendar.current.weeks.length).toBe(5);
    expect(calendar.current.weeks[0]!.days[0]!.date.format("YYYY-MM-DD")).toBe(
      "2021-08-29",
    );
    expect(calendar.current.weeks[4]!.days[6]!.date.format("YYYY-MM-DD")).toBe(
      "2021-10-02",
    );
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[0]!.days[2]!.date),
    ).toBe(false); // 8/31
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[0]!.days[3]!.date),
    ).toBe(true); // 9/1
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[4]!.days[4]!.date),
    ).toBe(true); // 9/30
    expect(
      calendar.current.isThisMonth(calendar.current.weeks[4]!.days[5]!.date),
    ).toBe(false); // 10/1
  });
});

describe("Calendar with weekStart=Monday", (): void => {
  const calendar = new Calendar(moment("2021-09-23"), undefined, 1);
  test("constructor() starts weeks on Monday", (): void => {
    expect(calendar.current.weeks[0]!.days[0]!.date.format("YYYY-MM-DD")).toBe(
      "2021-08-30",
    );
    expect(calendar.current.weeks[0]!.days[0]!.date.day()).toBe(1);
    expect(calendar.current.weeks[0]!.days[6]!.date.format("YYYY-MM-DD")).toBe(
      "2021-09-05",
    );
  });
  test("isHoliday() is absolute Sat/Sun regardless of week start", (): void => {
    const saturday = calendar.current.weeks[0]!.days.find(
      (day) => day.date.format("YYYY-MM-DD") === "2021-09-04",
    )!;
    const monday = calendar.current.weeks[1]!.days.find(
      (day) => day.date.format("YYYY-MM-DD") === "2021-09-06",
    )!;
    expect(saturday.isHoliday()).toBe(true);
    expect(monday.isHoliday()).toBe(false);
  });
});

describe("calendar header names", (): void => {
  // Ukrainian names, standing in for an Obsidian locale the plugin does not
  // translate.
  const ukrainian: DateNameSource = {
    weekdaysShort: () => ["нд", "пн", "вт", "ср", "чт", "пт", "сб"],
    monthsShort: () => [
      "січ",
      "лют",
      "бер",
      "квіт",
      "трав",
      "черв",
      "лип",
      "серп",
      "вер",
      "жовт",
      "лист",
      "груд",
    ],
  };

  afterEach((): void => {
    setLanguage("en");
    window.localStorage.clear();
  });

  test("use the app's locale on Automatic when the plugin has no translation", (): void => {
    window.localStorage.setItem("language", "uk");
    setLanguage("auto");

    expect(calendarWeekdayShortName(1, ukrainian)).toBe("пн");
    expect(calendarWeekdayShortName(7, ukrainian)).toBe("нд");
    expect(calendarMonthShortName(0, ukrainian)).toBe("січ");
    expect(calendarMonthShortName(-1, ukrainian)).toBe("груд");
  });

  test("use the plugin's translation on Automatic when it has one", (): void => {
    window.localStorage.setItem("language", "ja");
    setLanguage("auto");

    expect(calendarWeekdayShortName(1, ukrainian)).toBe("月");
    expect(calendarMonthShortName(0, ukrainian)).toBe("1月");
  });

  test("use the plugin's names for an explicitly selected language", (): void => {
    window.localStorage.setItem("language", "uk");
    setLanguage("en");

    expect(calendarWeekdayShortName(1, ukrainian)).toBe("Mon");
    expect(calendarMonthShortName(0, ukrainian)).toBe("Jan");
  });

  test("read moment's locale by default", (): void => {
    // moment's locale is English under jest, which matches the plugin's own
    // names, so stub it with names English cannot produce. Never call
    // moment.locale(): it would change the global locale for every test.
    const localeData = jest
      .spyOn(moment, "localeData")
      .mockReturnValue(ukrainian as never);
    try {
      window.localStorage.setItem("language", "uk");
      setLanguage("auto");

      expect(calendarWeekdayShortName(1)).toBe("пн");
      expect(calendarMonthShortName(0)).toBe("січ");
    } finally {
      localeData.mockRestore();
    }
  });
});
