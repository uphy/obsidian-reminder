import type { MarkdownDocument, Todo } from "model/format/markdown";
import { DateTime } from "model/time";
import { moment } from "model/moment";
import type { Moment } from "moment";
import {
  nextOccurrence,
  nextOccurrenceOnLaterDay,
  timeOfDayRule,
} from "./recurrence";
import {
  ReminderFormatParameterKey,
  TodoBasedReminderFormat,
} from "./reminder-base";
import type { ReminderEdit, ReminderModel } from "./reminder-base";

/**
 * Strip Obsidian tags (`#tag`, including nested `#tag/sub` and non-ASCII
 * tags) from `text`. Shared by every format whose title may carry the
 * user's own tags inline (Tasks plugin emoji format, Dataview format).
 */
export function removeTags(text: string): string {
  // Obsidian tags may contain any letters and digits (including non-ASCII
  // characters), plus "-", "_" and "/" for nested tags.
  return text.replace(/#[\p{L}\p{N}\p{M}_/-]+/gu, "").trim();
}

/**
 * Strip the Tasks plugin's global filter (e.g. `TODO` or `#task`) from
 * `text` wherever it stands as a whole word, i.e. surrounded by whitespace
 * or the ends of the text. This is how the Tasks plugin itself recognizes
 * and removes the filter, so `TODOs` or `#task/sub` are left alone. An
 * empty filter removes nothing.
 */
export function removeGlobalFilter(text: string, globalFilter: string): string {
  const filter = globalFilter.trim();
  if (filter === "") {
    return text;
  }
  const escaped = filter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // The lookahead leaves the trailing whitespace unconsumed, so a filter
  // repeated back to back ("TODO TODO") is removed every time.
  const removed = text.replace(
    new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "gu"),
    "$1",
  );
  if (removed === text) {
    return text;
  }
  // Close the gap the filter leaves in the middle of the title.
  return removed.replace(/\s{2,}/g, " ").trim();
}

function endOfDay(date: DateTime): Moment {
  return date.moment().clone().endOf("day");
}

/** Calendar days from `from` to `to`, whatever their times of day. */
function daysBetween(from: Moment, to: Moment): number {
  // In UTC, because a local day may start at 01:00 when the clocks change.
  const utcDay = (m: Moment): Moment => m.clone().utc(true).startOf("day");
  return utcDay(to).diff(utcDay(from), "days");
}

/** Full 24-hour days of wall-clock time from `from` to `to`. */
function wholeDaysBetween(from: Moment, to: Moment): number {
  return to.clone().utc(true).diff(from.clone().utc(true), "days");
}

/** `date` moved by the wall-clock time between `from` and `to`. */
function shiftByWallClock(date: Moment, from: Moment, to: Moment): Moment {
  // In UTC, so that a clock change between the two doesn't alter the gap.
  const elapsed = to.clone().utc(true).diff(from.clone().utc(true));
  return date.clone().utc(true).add(elapsed, "milliseconds").local(true);
}

/**
 * The narrow model surface that the Tasks-plugin-compatible recurrence-on-
 * done logic (`TasksLikeReminderFormat.modifyReminder`) depends on. Both the
 * Tasks plugin's emoji format and the Dataview format implement this, each
 * over their own line syntax (see `reminder-tasks-plugin.ts` /
 * `reminder-dataview.ts`).
 */
export interface TasksLikeReminderModel extends ReminderModel {
  getDueDate(): DateTime | null;
  setDueDate(time: DateTime): void;
  getScheduledDate(): DateTime | null;
  setScheduledDate(time: DateTime): void;
  getStartDate(): DateTime | null;
  setStartDate(time: DateTime): void;
  getRecurrence(): string | null;
  setDoneDate(time: DateTime | string | undefined): void;
  clone(): TasksLikeReminderModel;
  /**
   * A copy to write the next occurrence into: like `clone()`, but without
   * what identifies this one task and so must not appear on two lines.
   */
  cloneForNextOccurrence(): TasksLikeReminderModel;
}

/**
 * Hosts the recurrence-on-done semantics shared by every Tasks-plugin-
 * compatible format: on completion, compute the next occurrence from the
 * recurrence text, clone the todo, insert the clone above as the new
 * (unchecked) occurrence, and stamp the completed line with its done date.
 *
 * The one behavior that differs between concrete formats is whether the
 * reminder date is tracked separately from the due date (the Tasks plugin's
 * emoji format needs a global toggle for this; the Dataview format decides
 * per-line, based on which fields are present) — that's factored out into
 * `usesSeparateReminderDate()`.
 */
export abstract class TasksLikeReminderFormat<
  M extends TasksLikeReminderModel,
> extends TodoBasedReminderFormat<M> {
  override modifyReminder(
    doc: MarkdownDocument,
    todo: Todo,
    parsed: M,
    edit: ReminderEdit,
  ): boolean {
    const checkBefore = todo.check;
    if (super.modifyReminder(doc, todo, parsed, edit) !== true) {
      return false;
    }
    if (edit.checked !== undefined) {
      if (edit.checked) {
        const recurrence = parsed.getRecurrence();
        if (recurrence !== null) {
          const nextReminderTodo = todo.clone()!;
          const nextReminder = this.nextReminder(parsed, recurrence);
          if (nextReminder == null) {
            return false;
          }
          nextReminderTodo.body = nextReminder.toMarkdown();
          nextReminderTodo.setChecked(false, this.statusRegistry());
          doc.insertTodo(todo.lineIndex, nextReminderTodo);
        }
        // The Tasks plugin stamps ✅ only on DONE lines — a CANCELLED
        // landing gets no done date. `todo.check` already carries the
        // landed symbol (super.modifyReminder ran first).
        if (this.statusRegistry().isDone(todo.check)) {
          parsed.setDoneDate(
            this.config.getParameter(ReminderFormatParameterKey.now),
          );
        }
      } else if (todo.check !== checkBefore) {
        // Clearing the done date belongs to an actual uncheck. When
        // `setChecked(false)` was a no-op — the registry left the symbol as
        // it was, e.g. "Remind me later" on a custom status (#269) or on a
        // line whose symbol the registry cannot uncheck — stripping ✅ would
        // leave a line that still reads checked but has lost its done date.
        parsed.setDoneDate(undefined);
      }
    }
    return true;
  }

  /**
   * Build the next occurrence of `parsed`, or null when there is none.
   *
   * As in the Tasks plugin, one date is the reference the recurrence rule is
   * applied to (due, else scheduled, else start), and every other date moves
   * by the same number of days, so the gaps between them stay as they were.
   * The reminder date, which the Tasks plugin doesn't know, moves along too,
   * and is the reference when the line has none of the three. Without a due
   * date it is also the reference for a rule that names an hour when it is on
   * the scheduled/start day, and when it has overtaken the scheduled/start
   * date (see `hasOvertaken`).
   *
   * A rule that repeats within a day always counts from the reminder date:
   * the others rarely have a time of day, and moving the reminder by the days
   * between them would leave it where it is. A date with a time then moves by
   * the same hours, and a date without one by the days that have changed.
   */
  private nextReminder(
    parsed: M,
    recurrence: string,
  ): TasksLikeReminderModel | null {
    const separate = this.usesSeparateReminderDate(parsed);
    const time = parsed.getTime();
    const dueDate = parsed.getDueDate();
    if (separate ? time == null : dueDate == null) {
      return null;
    }
    const scheduledDate = parsed.getScheduledDate();
    const startDate = parsed.getStartDate();

    // `at 9` takes its time from ⏰ only on the same day: counted from another
    // day, ⏳ would move off the weekday the rule names.
    const rule = timeOfDayRule(recurrence);
    const plannedDate = scheduledDate ?? startDate;
    const overtaken =
      dueDate == null &&
      time != null &&
      plannedDate != null &&
      this.hasOvertaken(time, plannedDate, recurrence);
    const countsFromTime =
      plannedDate == null ||
      overtaken ||
      (rule === "hour" &&
        time != null &&
        time.moment().isSame(plannedDate.moment(), "day"));
    const reference =
      rule === "subDaily"
        ? time
        : (dueDate ?? (countsFromTime ? time : plannedDate));
    if (reference == null) {
      return null;
    }
    // Counted from the midnight of a date without a time, the next `at 9`
    // would be on the day that was just completed.
    const countFrom =
      rule === "hour" && !reference.hasTimePart
        ? endOfDay(reference)
        : reference.moment();
    const now = this.config.getParameter(ReminderFormatParameterKey.now);
    const next =
      rule === "subDaily" && !reference.hasTimePart
        ? nextOccurrenceOnLaterDay(recurrence, reference, now)
        : nextOccurrence(recurrence, countFrom, now);
    if (next == null) {
      return null;
    }
    const offsetDays = daysBetween(reference.moment(), moment(next));
    const movesByHours = (date: DateTime): boolean =>
      rule === "subDaily" && reference.hasTimePart && date.hasTimePart;
    // An overtaken scheduled/start date catches up with the reminder. One that
    // moves by hours is not behind just because midnight lies between them.
    const lagDays =
      overtaken && time != null && plannedDate != null
        ? (movesByHours(plannedDate) ? wholeDaysBetween : daysBetween)(
            plannedDate.moment(),
            time.moment(),
          )
        : 0;
    const advance = (date: DateTime, extraDays = 0): DateTime => {
      if (date === reference) {
        return new DateTime(moment(next), date.hasTimePart);
      }
      const moved = movesByHours(date)
        ? shiftByWallClock(date.moment(), reference.moment(), moment(next))
        : date.moment().clone().add(offsetDays, "days");
      return new DateTime(moved.add(extraDays, "days"), date.hasTimePart);
    };

    const nextReminder = parsed.cloneForNextOccurrence();
    // The Dataview format's reminder field can be configured to be one of the
    // fields below. Writing the reference last keeps its exact next time.
    if (startDate != null) {
      nextReminder.setStartDate(advance(startDate, lagDays));
    }
    if (scheduledDate != null) {
      nextReminder.setScheduledDate(advance(scheduledDate, lagDays));
    }
    if (separate && time != null) {
      nextReminder.setTime(advance(time));
    }
    if (dueDate != null) {
      nextReminder.setDueDate(advance(dueDate));
    }
    return nextReminder;
  }

  /**
   * Whether the reminder has moved on to a later occurrence than
   * `plannedDate` (the scheduled or start date) belongs to.
   *
   * Earlier versions of this plugin advanced only the reminder date, so a
   * daily task may read `⏰ 2026-12-23 ⏳ 2026-12-01`; snoozing past the next
   * occurrence gives the same shape. The distance between the two is not a
   * gap to keep then: added to the next scheduled date, it would put the next
   * reminder weeks too late.
   */
  private hasOvertaken(
    time: DateTime,
    plannedDate: DateTime,
    recurrence: string,
  ): boolean {
    const from = endOfDay(plannedDate);
    const following = nextOccurrence(
      recurrence,
      // The end of the day only matters to a rule that names a time of day.
      timeOfDayRule(recurrence) == null ? plannedDate.moment() : from,
      new DateTime(from, true),
    );
    return (
      following != null && daysBetween(moment(following), time.moment()) >= 0
    );
  }

  /**
   * Whether `parsed`'s reminder date should be tracked (and advanced on
   * recurrence) separately from its due date.
   *
   * - The Tasks plugin's emoji format returns a global setting
   *   (`useCustomEmojiForTasksPlugin`): it's an all-or-nothing toggle
   *   because the emoji vocabulary (⏰ vs 📅) doesn't vary per line.
   * - The Dataview format returns whether *this line* has a distinct
   *   reminder field: field names are explicit per line, so no global
   *   toggle is needed.
   */
  protected abstract usesSeparateReminderDate(parsed: M): boolean;
}
