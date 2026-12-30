import { DATE_TIME_FORMATTER, DateTime } from "model/time";
import { moment } from "model/moment";
import type { MarkdownDocument, Todo } from "./markdown";
import { findNextOccurrence, isWhenDoneRule, timeNeededBy } from "./recurrence";
import {
  ReminderFormatParameterKey,
  TodoBasedReminderFormat,
} from "./reminder-base";
import type {
  ReminderEdit,
  ReminderModel,
  ReminderModifyResult,
} from "./reminder-base";

export class DefaultReminderModel implements ReminderModel {
  public static readonly regexp =
    /^(?<title1>.*?)\(@(?<time>.+?)\)(?<title2>.*)$/;
  private static readonly recurrenceSymbol = "🔁";

  static parse(
    line: string,
    linkDatesToDailyNotes?: boolean,
  ): DefaultReminderModel | null {
    if (linkDatesToDailyNotes == null) {
      linkDatesToDailyNotes = false;
    }
    const result = DefaultReminderModel.regexp.exec(line);
    if (result == null) {
      return null;
    }
    const title1 = result.groups!["title1"]!;
    let time = result.groups!["time"];
    if (time == null) {
      return null;
    }
    const title2 = result.groups!["title2"]!;
    if (linkDatesToDailyNotes) {
      time = time.replace("[[", "");
      time = time.replace("]]", "");
    }
    let recurrence: string | null = null;
    const symbolIndex = time.indexOf(DefaultReminderModel.recurrenceSymbol);
    if (symbolIndex >= 0) {
      const head = time.substring(0, symbolIndex).trim();
      const tail = time
        .substring(symbolIndex + DefaultReminderModel.recurrenceSymbol.length)
        .trim();
      // An empty tail (e.g. "(@2026-07-13 🔁)") is treated as non-recurring:
      // keep the whole group as `time` (exactly today's behavior) instead of
      // splitting it.
      if (tail !== "") {
        time = head;
        recurrence = tail;
      }
    }
    const model = new DefaultReminderModel(
      linkDatesToDailyNotes,
      title1,
      time,
      title2,
      recurrence,
    );
    model.sourceGroupLength = line.length - title1.length - title2.length;
    return model;
  }

  /**
   * Length of the `(@...)` group as it appeared in the parsed line. The
   * rendered group can differ from the source (e.g. a plain date gets
   * wrapped in `[[...]]` when linking dates to daily notes), so the span
   * must be measured from the source text while it still matches the
   * document. Cleared when the time is rewritten, since the document text
   * then becomes `toMarkdown()`.
   */
  private sourceGroupLength: number | undefined;

  constructor(
    private linkDatesToDailyNotes: boolean,
    public title1: string,
    public time: string,
    public title2: string,
    public recurrence: string | null = null,
  ) {}

  getTitle(): string {
    return `${this.title1.trim()} ${this.title2.trim()}`.trim();
  }
  getTime(): DateTime | null {
    return DATE_TIME_FORMATTER.parse(this.time);
  }
  setTime(time: DateTime): void {
    this.time = DATE_TIME_FORMATTER.toString(time);
    this.sourceGroupLength = undefined;
  }
  setRawTime(rawTime: string): boolean {
    this.time = rawTime;
    this.sourceGroupLength = undefined;
    return true;
  }
  getEndOfTimeTextIndex(): number {
    return this.toMarkdown().length - this.title2.length;
  }
  computeSpan(): { start: number; end: number } {
    const start = this.title1.length;
    const groupLength =
      this.sourceGroupLength ?? this.computeGroupText().length;
    return { start, end: start + groupLength };
  }
  toMarkdown(): string {
    return `${this.title1}${this.computeGroupText()}${this.title2}`;
  }

  /**
   * Render the whole `(@...)` group text, including the recurrence segment
   * (if any) and the daily-note-link rendering (if enabled). This is the
   * single source of truth for `toMarkdown()`, and for `computeSpan()` when
   * there is no source text to measure.
   */
  private computeGroupText(): string {
    const timeText =
      this.recurrence !== null
        ? `${this.time} ${DefaultReminderModel.recurrenceSymbol}${this.recurrence}`
        : this.time;
    return `(@${this.renderTimeText(timeText)})`;
  }

  /**
   * Apply the daily-note-link rendering to the time text only (not the
   * whole line), so that a date-like string in the title is never
   * mistakenly turned into a link.
   */
  private renderTimeText(timeText: string): string {
    if (!this.linkDatesToDailyNotes) {
      return timeText;
    }

    const time = DATE_TIME_FORMATTER.parse(this.time);
    if (!time) {
      return timeText;
    }

    const date = DATE_TIME_FORMATTER.toString(time.clone(false));
    return timeText.replace(date, `[[${date}]]`);
  }

  clone(): DefaultReminderModel {
    return DefaultReminderModel.parse(
      this.toMarkdown(),
      this.linkDatesToDailyNotes,
    )!;
  }
}

export class DefaultReminderFormat extends TodoBasedReminderFormat<DefaultReminderModel> {
  public static readonly instance = new DefaultReminderFormat();

  parseReminder(todo: Todo): DefaultReminderModel | null {
    return DefaultReminderModel.parse(todo.body, this.linkDatesToDailyNotes());
  }

  override modifyReminder(
    doc: MarkdownDocument,
    todo: Todo,
    parsed: DefaultReminderModel,
    edit: ReminderEdit,
  ): ReminderModifyResult {
    if (edit.checked !== true || parsed.recurrence === null) {
      return super.modifyReminder(doc, todo, parsed, edit);
    }
    const next = this.nextTime(
      edit.time ?? parsed.getTime(),
      parsed.recurrence,
    );
    if (next === "rejected") {
      // Whatever is written would read back as already due, and "Done" would
      // add a line and notify again without end. Leave the line as it is; the
      // caller tells the user that it could not be updated.
      console.warn(
        "No occurrence can be written that is later than now: recurrence=%s",
        parsed.recurrence,
      );
      return "refused";
    }
    if (super.modifyReminder(doc, todo, parsed, edit) !== true) {
      return false;
    }
    // "none" means either the recurrence text couldn't be parsed (already
    // warned about in `findNextOccurrence`) or the series legitimately ended
    // (an `until` rule whose date has passed). Either way, complete normally
    // without inserting a next occurrence.
    if (next !== "none") {
      const nextModel = parsed.clone();
      nextModel.setTime(next);
      const nextTodo = todo.clone()!;
      nextTodo.body = nextModel.toMarkdown();
      nextTodo.setChecked(false, this.statusRegistry());
      doc.insertTodo(todo.lineIndex, nextTodo);
    }
    return true;
  }

  /**
   * The occurrence of `recurrence` to write after `current` is completed.
   *
   * A date without a time stands for the "Reminder Time" on that day. A rule
   * that needs a time (`every 2 hours`, `every day at 9`) is counted from
   * there and gives the next occurrence a time: without one, the next line
   * would hold the same date and be due again at once. Any other rule keeps
   * the date a date.
   *
   * The result, as it reads once written, is later than now, and than
   * `current` unless the rule says "when done". `"rejected"` when the date format can't express such an occurrence.
   */
  private nextTime(
    current: DateTime | null,
    recurrence: string,
  ): DateTime | "none" | "rejected" {
    if (current === null) {
      return "none";
    }
    const now = this.config.getParameter(ReminderFormatParameterKey.now);
    const reminderTime = this.config.getParameter(
      ReminderFormatParameterKey.reminderTime,
    );
    const needed = current.hasTimePart ? null : timeNeededBy(recurrence);
    const start = current.moment().clone();
    if (needed === "interval") {
      start.set({
        hour: Math.floor(reminderTime.minutes / 60),
        minute: reminderTime.minutes % 60,
      });
    }
    // For "hour" the count starts at midnight: from 09:30, "at 17" would give
    // 17:30.
    const hasTimePart = current.hasTimePart || needed !== null;
    const whenDone = isWhenDoneRule(recurrence);
    // Completed ahead of time, a "when done" rule counts from now and may come
    // before the date it was completed for.
    const passed = whenDone
      ? now.getTimeInMillis()
      : Math.max(current.getTimeInMillis(reminderTime), now.getTimeInMillis());
    // Counted from midnight, a named hour still ahead today would come up, but
    // "when done" means the first one after the day it was completed on.
    const skipsToday = needed === "hour" && whenDone;
    const next = findNextOccurrence(recurrence, start, now, (occurrence) => {
      if (skipsToday && now.moment().isSame(occurrence, "day")) {
        return "skip";
      }
      const time = new DateTime(moment(occurrence), hasTimePart);
      if (time.getTimeInMillis(reminderTime) <= passed) {
        return "skip";
      }
      const written = DATE_TIME_FORMATTER.parse(
        DATE_TIME_FORMATTER.toString(time),
      );
      return written !== null &&
        // A format without a year reads next January as this one.
        written.moment().isSame(occurrence, "day") &&
        written.getTimeInMillis(reminderTime) > passed
        ? "take"
        : "unwritable";
    });
    return next instanceof Date
      ? new DateTime(moment(next), hasTimePart)
      : next;
  }

  newReminder(
    title: string,
    time: DateTime,
    insertAt?: number,
  ): DefaultReminderModel {
    let title1: string;
    let title2: string;
    if (insertAt != null) {
      title1 = title.substring(0, insertAt);
      title2 = title.substring(insertAt);
    } else {
      title1 = title;
      title2 = "";
    }
    return new DefaultReminderModel(
      this.linkDatesToDailyNotes(),
      title1,
      time.toString(),
      title2,
    );
  }

  private linkDatesToDailyNotes() {
    return this.config.getParameter(
      ReminderFormatParameterKey.linkDatesToDailyNotes,
    );
  }
}
