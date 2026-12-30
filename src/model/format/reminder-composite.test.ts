import { Reminder } from "model/reminder";
import { ConstantReference } from "model/ref";
import { DATE_TIME_FORMATTER, DateTime } from "model/time";
import { moment } from "model/moment";
import { MarkdownDocument } from "./markdown";
import {
  CompositeReminderFormat,
  ReminderFormatConfig,
  ReminderFormatParameterKey,
} from "./reminder-base";
import type { ReminderFormat, ReminderSpan } from "./reminder-base";
import { DataviewReminderFormat } from "./reminder-dataview";
import { DefaultReminderFormat } from "./reminder-default";
import { KanbanReminderFormat } from "./reminder-kanban-plugin";
import { TasksPluginFormat } from "./reminder-tasks-plugin";

/** A format that returns fixed spans, to pin down the overlap rule. */
function fixedFormat(
  title: string,
  spans: Array<{ row: number; start: number; end: number }>,
): ReminderFormat {
  const time = new DateTime(moment("2023-03-21 10:00"), true);
  return {
    setConfig: () => {},
    parse: (): ReminderSpan[] =>
      spans.map(({ row, start, end }) => ({
        reminder: Reminder.ofLine("file", title, time, row, false),
        columnStart: start,
        columnEnd: end,
      })),
    modify: () => Promise.resolve(false),
    appendReminder: () => null,
  };
}

function composite(formats: ReminderFormat[]): CompositeReminderFormat {
  const sut = new CompositeReminderFormat();
  sut.setConfig(new ReminderFormatConfig());
  sut.resetFormat(formats);
  return sut;
}

function titles(spans: ReminderSpan[]): string[] {
  return spans.map((s) => s.reminder.title);
}

describe("CompositeReminderFormat.parse() - overlapping formats", (): void => {
  const doc = new MarkdownDocument("file", "");

  test("a later format's reminder overlapping an earlier one is dropped", (): void => {
    const sut = composite([
      fixedFormat("first", [{ row: 0, start: 10, end: 20 }]),
      fixedFormat("second", [{ row: 0, start: 15, end: 25 }]),
    ]);
    expect(titles(sut.parse(doc))).toEqual(["first"]);
  });

  test("the earlier format wins whichever it is", (): void => {
    const sut = composite([
      fixedFormat("second", [{ row: 0, start: 15, end: 25 }]),
      fixedFormat("first", [{ row: 0, start: 10, end: 20 }]),
    ]);
    expect(titles(sut.parse(doc))).toEqual(["second"]);
  });

  test("a span inside another overlaps", (): void => {
    const sut = composite([
      fixedFormat("outer", [{ row: 0, start: 10, end: 30 }]),
      fixedFormat("inner", [{ row: 0, start: 12, end: 20 }]),
    ]);
    expect(titles(sut.parse(doc))).toEqual(["outer"]);
  });

  test("adjacent spans on one line are both kept", (): void => {
    const sut = composite([
      fixedFormat("first", [{ row: 0, start: 10, end: 20 }]),
      fixedFormat("second", [{ row: 0, start: 20, end: 30 }]),
    ]);
    expect(titles(sut.parse(doc))).toEqual(["first", "second"]);
  });

  test("the same columns on different lines are both kept", (): void => {
    const sut = composite([
      fixedFormat("first", [{ row: 0, start: 10, end: 20 }]),
      fixedFormat("second", [{ row: 1, start: 10, end: 20 }]),
    ]);
    expect(titles(sut.parse(doc))).toEqual(["first", "second"]);
  });

  test("only reminders from different formats are compared", (): void => {
    // A single format's own results are passed through unchanged.
    const sut = composite([
      fixedFormat("same", [
        { row: 0, start: 10, end: 20 },
        { row: 0, start: 15, end: 25 },
      ]),
    ]);
    expect(titles(sut.parse(doc))).toEqual(["same", "same"]);
  });
});

describe("Reminder plugin format + Kanban plugin format, dates linked to daily notes (#142)", (): void => {
  const originalApp = window.app;

  beforeEach((): void => {
    // The Kanban format reads its settings from the Kanban plugin at parse time.
    window.app = {
      plugins: {
        plugins: {
          "obsidian-kanban": {
            settings: { "link-date-to-daily-note": true },
          },
        },
      },
    } as unknown as Window["app"];
  });

  afterEach((): void => {
    window.app = originalApp;
  });

  function sut(): CompositeReminderFormat {
    const format = new CompositeReminderFormat();
    const config = new ReminderFormatConfig();
    config.setParameterValue(
      ReminderFormatParameterKey.linkDatesToDailyNotes,
      true,
    );
    format.setConfig(config);
    format.resetFormat([
      new DefaultReminderFormat(),
      new KanbanReminderFormat(),
    ]);
    return format;
  }

  test("a Reminder plugin format line yields one reminder", (): void => {
    const doc = new MarkdownDocument(
      "file",
      "- [ ] Reminder (@[[2023-03-21]] 10:00)",
    );
    const spans = sut().parse(doc);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.title).toBe("Reminder");
    expect(spans[0]!.reminder.time.toString()).toBe("2023-03-21 10:00");
  });

  test("a Kanban plugin format line is still read", (): void => {
    const doc = new MarkdownDocument(
      "file",
      "- [ ] Card @[[2023-03-21]] @@{10:00}",
    );
    const spans = sut().parse(doc);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.reminder.title).toBe("Card");
    expect(spans[0]!.reminder.time.toString()).toBe("2023-03-21 10:00");
  });

  test("after snoozing, the line still yields one reminder at the new time", async (): Promise<void> => {
    const format = sut();
    const doc = new MarkdownDocument(
      "file",
      "- [ ] Reminder (@[[2023-03-21]] 10:00)",
    );
    const [span] = format.parse(doc);
    const modified = await format.modify(doc, span!.reminder, {
      time: new DateTime(moment("2023-03-22 09:00"), true),
    });
    expect(modified).toBe(true);
    expect(doc.toMarkdown()).toBe("- [ ] Reminder (@[[2023-03-22]] 09:00)");

    const reparsed = format.parse(doc);
    expect(reparsed).toHaveLength(1);
    expect(reparsed[0]!.reminder.time.toString()).toBe("2023-03-22 09:00");
  });
});

describe("Tasks plugin format + another format on one line, different text", (): void => {
  function times(formats: ReminderFormat[], line: string): string[] {
    const doc = new MarkdownDocument("file", line);
    return composite(formats)
      .parse(doc)
      .map((s) => s.reminder.time.toString())
      .sort();
  }

  test("a Dataview field after a 📅 date is a reminder of its own", (): void => {
    expect(
      times(
        [new TasksPluginFormat(), new DataviewReminderFormat()],
        "- [ ] Task 📅 2023-03-22 [reminder:: 2023-03-21T10:00]",
      ),
    ).toEqual(["2023-03-21 10:00", "2023-03-22"]);
  });

  test("a Reminder plugin format time after a 📅 date is a reminder of its own", (): void => {
    expect(
      times(
        [new DefaultReminderFormat(), new TasksPluginFormat()],
        "- [ ] Task 📅 2023-03-22 (@2023-03-21 10:00)",
      ),
    ).toEqual(["2023-03-21 10:00", "2023-03-22"]);
  });

  test("a Kanban date after a 📅 date is a reminder of its own", (): void => {
    expect(
      times(
        [new TasksPluginFormat(), new KanbanReminderFormat()],
        "- [ ] Card 📅 2023-03-22 @{2023-03-21} @@{10:00}",
      ),
    ).toEqual(["2023-03-21 10:00", "2023-03-22"]);
  });
});

describe("CompositeReminderFormat.modify() - a format that refuses the edit", (): void => {
  const setFormats = (date: string, dateTime: string) => {
    DATE_TIME_FORMATTER.setTimeFormat(
      new ConstantReference(date),
      new ConstantReference(dateTime),
      new ConstantReference(false),
    );
  };

  afterEach((): void => {
    setFormats("YYYY-MM-DD", "YYYY-MM-DD HH:mm");
  });

  test("the line is not passed on to a later format that reads it too", async (): Promise<void> => {
    // Without a year, no occurrence after 12/31 can be written.
    setFormats("MM/DD", "MM/DD HH:mm");
    const year = moment().year();
    const config = new ReminderFormatConfig();
    config.setParameterValue(
      ReminderFormatParameterKey.now,
      new DateTime(moment(`${year}-12-31 10:15`), true),
    );
    const sut = new CompositeReminderFormat();
    sut.setConfig(config);
    sut.resetFormat([new DefaultReminderFormat(), new TasksPluginFormat()]);
    const line = `- [ ] Task (@12/31 🔁every day) 📅 ${year}-12-31`;
    const doc = new MarkdownDocument("file", line);
    const warn = jest.spyOn(console, "warn").mockImplementation();

    const modified = await sut.modify(doc, sut.parse(doc)[0]!.reminder, {
      checked: true,
    });

    warn.mockRestore();
    expect(modified).toBe(false);
    expect(doc.toMarkdown()).toBe(line);
  });

  test("a format that does not read the line leaves it to the next one", async (): Promise<void> => {
    const sut = composite([
      new DefaultReminderFormat(),
      new TasksPluginFormat(),
    ]);
    const doc = new MarkdownDocument("file", "- [ ] Task 📅 2023-03-22");

    const modified = await sut.modify(doc, sut.parse(doc)[0]!.reminder, {
      time: new DateTime(moment("2023-03-23"), false),
    });

    expect(modified).toBe(true);
    expect(doc.toMarkdown()).toBe("- [ ] Task 📅 2023-03-23");
  });
});
