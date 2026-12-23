import type { Todo } from "model/format/markdown";
import { DATE_TIME_FORMATTER, DateTime } from "model/time";
import { moment } from "model/moment";
import { ReminderFormatParameterKey } from "./reminder-base";
import {
  TasksLikeReminderFormat,
  removeGlobalFilter,
  removeTags,
} from "./reminder-tasks-like";
import type { TasksLikeReminderModel } from "./reminder-tasks-like";
import { Symbol, Tokens, splitBySymbol } from "./splitter";
import type { Token } from "./splitter";

/** `🆔 abc` or `⛔ abc,def`. Only ⛔ takes a list. */
const idField = String.raw`(?:🆔\uFE0F? *[\w-]+|⛔\uFE0F? *[\w-]+(?: *, *[\w-]+)*)`;
/** What the Tasks plugin allows after a field, besides this plugin's symbols. */
const trailingFields = [
  idField,
  String.raw`[🔺⏫🔼🔽⏬]\uFE0F?`,
  // The Tasks plugin also reads ⌛ as a scheduled date.
  String.raw`[➕⌛]\uFE0F? *\d{4}-\d{2}-\d{2}`,
  String.raw`🏁\uFE0F? *[a-zA-Z]+`,
  // Not a backtick: the tag would be inside a code span.
  "#[^\\s`]+(?=\\s|$)",
  String.raw`\^[a-zA-Z0-9-]+\s*$`,
].join("|");
/**
 * A 🆔 or ⛔ field. The Tasks plugin reads fields from the end of the line, so
 * a marker with prose after it (`⛔ Do not skip`) or inside a code span is part
 * of the description, not a field.
 */
const idFieldPattern = new RegExp(
  String.raw`\s*${idField}(?=(?:\s*(?:${trailingFields}))*\s*$)`,
  "gu",
);

/**
 * A time after a date that was not read as part of it (`2021-09-08 9:00`, or
 * the PM of `2021-09-08 10:00 PM`). It belongs to the date being replaced.
 */
const unreadTime = /^(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?(?:\s*[ap]m)?(?=\s|$)/i;

const clockTime = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?`;
/** `2026-9-8`, `2026/12/24`, `24.12.2026`, `2026年12月24日`. */
const numericDate = String.raw`(?:\d{4}([-/.])\d{1,2}\1\d{1,2}|\d{1,2}([-/.])\d{1,2}\2\d{4}|\d{4}年\d{1,2}月\d{1,2}日)`;
/**
 * A date the user meant to write but this plugin cannot read. As with a date
 * it can read, only the text right after the symbol counts.
 *
 * - A full date with a year, also as a link to a daily note or with an ISO
 *   time, whatever follows it. `2026-12-30-notes` is a name, not a date.
 * - A shorter value that prose may start with as well (`12/24`, `9:00`,
 *   `tomorrow`), only when nothing but fields follows it.
 */
const unreadDate = new RegExp(
  [
    String.raw`^${numericDate}(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?(?![-/.]?\w)`,
    String.raw`^\[\[(?:[^\]|#]*/)?\d{4}([-/.])\d{1,2}\3\d{1,2}(?:[|#][^\]]*)?\]\]`,
    `^(?:${[
      String.raw`(?:\d{1,2}[-/]\d{1,2}(?:[-/]\d{2})?|\d{4}[-/]\d{1,2}|(?:19|20)\d{6}|today|tomorrow|yesterday)(?:\s+${clockTime})?`,
      clockTime,
    ].join("|")})(?=(?:\\s*(?:${trailingFields}))*\\s*$)`,
  ].join("|"),
  "iu",
);

export class TasksPluginReminderModel implements TasksLikeReminderModel {
  private static readonly dateFormat = "YYYY-MM-DD";
  // The Tasks plugin itself only supports a date-only due date (📅 is
  // documented/parsed as `YYYY-MM-DD`). This plugin extends the due-date
  // symbol to optionally also carry a time (`YYYY-MM-DD HH:mm`), which is
  // why parsing tries this strict datetime format first and falls back to
  // the date-only format the Tasks plugin expects.
  private static readonly dueDateTimeFormat = "YYYY-MM-DD HH:mm";
  private static readonly symbolDueDate = Symbol.ofChars([..."📅📆🗓"]);
  private static readonly symbolDoneDate = Symbol.ofChar("✅");
  private static readonly symbolCancelledDate = Symbol.ofChar("❌");
  private static readonly symbolRecurrence = Symbol.ofChar("🔁");
  private static readonly symbolReminder = Symbol.ofChar("⏰");
  private static readonly symbolScheduled = Symbol.ofChar("⏳");
  private static readonly symbolStart = Symbol.ofChar("🛫");
  private static readonly plannedDateSymbols = [
    TasksPluginReminderModel.symbolDueDate,
    TasksPluginReminderModel.symbolReminder,
    TasksPluginReminderModel.symbolStart,
    TasksPluginReminderModel.symbolScheduled,
  ];
  private static readonly allSymbols = [
    TasksPluginReminderModel.symbolDueDate,
    TasksPluginReminderModel.symbolDoneDate,
    TasksPluginReminderModel.symbolCancelledDate,
    TasksPluginReminderModel.symbolRecurrence,
    TasksPluginReminderModel.symbolReminder,
    TasksPluginReminderModel.symbolStart,
    TasksPluginReminderModel.symbolScheduled,
  ];

  public static parse(
    line: string,
    useCustomEmoji?: boolean,
    removeTags?: boolean,
    useDueDateFallback?: boolean,
    globalFilter?: string,
  ): TasksPluginReminderModel {
    return new TasksPluginReminderModel(
      useCustomEmoji ?? false,
      removeTags ?? false,
      useDueDateFallback ?? false,
      globalFilter ?? "",
      new Tokens(splitBySymbol(line, this.allSymbols)),
    );
  }

  private constructor(
    private useCustomEmoji: boolean,
    private removeTags: boolean,
    private useDueDateFallback: boolean,
    private globalFilter: string,
    private tokens: Tokens,
  ) {}

  getTitle(): string | null {
    let title = this.tokens.getTokenText("", true);
    if (title != null && this.removeTags) {
      title = removeTags(removeGlobalFilter(title, this.globalFilter));
    }
    return title;
  }
  getTime(): DateTime | null {
    return this.getDate(this.resolveReminderSymbol());
  }
  setTime(time: DateTime, insertAt?: number): void {
    if (this.useCustomEmoji) {
      this.setDate(this.writeReminderSymbol(), time, 1);
    } else {
      this.setDate(this.writeReminderSymbol(), time, insertAt);
    }
  }
  getDueDate(): DateTime | null {
    return this.getDate(TasksPluginReminderModel.symbolDueDate);
  }
  setDueDate(time: DateTime): void {
    this.setDate(TasksPluginReminderModel.symbolDueDate, time);
  }
  getScheduledDate(): DateTime | null {
    return this.getDate(TasksPluginReminderModel.symbolScheduled);
  }
  setScheduledDate(time: DateTime): void {
    this.setDate(TasksPluginReminderModel.symbolScheduled, time);
  }
  getStartDate(): DateTime | null {
    return this.getDate(TasksPluginReminderModel.symbolStart);
  }
  setStartDate(time: DateTime): void {
    this.setDate(TasksPluginReminderModel.symbolStart, time);
  }
  setRawTime(rawTime: string): boolean {
    this.setDate(this.writeReminderSymbol(), rawTime);
    return true;
  }

  /**
   * Symbol used to read the reminder time. Unlike `writeReminderSymbol()`,
   * this may cascade through 📅/⏳/🛫 when the fallback setting is on, so
   * reads and writes intentionally use different symbol-resolution rules
   * (see design doc "Reminder-time resolution rule").
   */
  private resolveReminderSymbol(): Symbol {
    if (!this.useCustomEmoji) {
      return TasksPluginReminderModel.symbolDueDate;
    }
    if (!this.useDueDateFallback) {
      return TasksPluginReminderModel.symbolReminder;
    }
    const chain = [
      TasksPluginReminderModel.symbolReminder,
      TasksPluginReminderModel.symbolDueDate,
      TasksPluginReminderModel.symbolScheduled,
      TasksPluginReminderModel.symbolStart,
    ];
    for (const symbol of chain) {
      // Fallback is based on token presence, not parse validity: a
      // malformed higher-priority token still blocks fallback to a
      // lower-priority one.
      if (this.tokens.getToken(symbol) != null) {
        return symbol;
      }
    }
    return TasksPluginReminderModel.symbolReminder;
  }

  /**
   * Symbol used to write the reminder time (snooze). Always ⏰ in
   * custom-emoji mode, independent of the fallback setting, so snoozing
   * never clobbers 📅/⏳/🛫.
   */
  private writeReminderSymbol(): Symbol {
    if (this.useCustomEmoji) {
      return TasksPluginReminderModel.symbolReminder;
    } else {
      return TasksPluginReminderModel.symbolDueDate;
    }
  }

  getEndOfTimeTextIndex(): number {
    // get the end of the string index of due date or reminder date
    const markdown = this.toMarkdown();
    if (this.tokens.getToken(this.resolveReminderSymbol()) === null) {
      return markdown.length;
    }
    // The token may go on after the date, so end at the date and its space.
    const { end } = this.computeSpan();
    const rest = markdown.slice(end);
    return end + rest.length - rest.trimStart().length;
  }

  computeSpan(): { start: number; end: number } {
    const symbol = this.resolveReminderSymbol();
    const prefer = this.carriesDate(symbol);
    const range = this.tokens.rangeOfSymbol(symbol, prefer);
    const token = this.tokens.getToken(symbol, prefer);
    if (range == null || token == null) {
      return { start: 0, end: 0 };
    }
    // The token runs to the next symbol this plugin knows, so it may carry
    // prose, tags or another format's reminder after the date (see
    // `getDate`). End the span at the date that was actually read, so it
    // covers exactly the time text (symbol + value): the composite format
    // compares spans to tell whether two formats read the same text.
    const leadingSpace = token.text.length - token.text.trimStart().length;
    const value = token.text.slice(leadingSpace);
    const head = this.leadingDate(symbol, value);
    if (head !== null) {
      return {
        start: range.start,
        end:
          range.start + token.symbol.length + leadingSpace + head.text.length,
      };
    }
    // No date (e.g. a raw time was written): cover the whole token, trimmed
    // of the trailing separator space that belongs before the *next* token
    // (see `splitBySymbol`).
    const trimmedTextLength = token.text.replace(/\s+$/, "").length;
    return {
      start: range.start,
      end: range.start + token.symbol.length + trimmedTextLength,
    };
  }

  toMarkdown(): string {
    return this.tokens.join();
  }

  getDoneDate(): DateTime | null {
    return this.getDate(TasksPluginReminderModel.symbolDoneDate);
  }

  setDoneDate(time: DateTime | string | undefined) {
    this.setDate(TasksPluginReminderModel.symbolDoneDate, time);
  }

  getCancelledDate(): DateTime | null {
    return this.getDate(TasksPluginReminderModel.symbolCancelledDate);
  }

  getRecurrence() {
    return this.tokens.getTokenText(
      TasksPluginReminderModel.symbolRecurrence,
      true,
    );
  }

  clone(): TasksPluginReminderModel {
    return TasksPluginReminderModel.parse(
      this.toMarkdown(),
      this.useCustomEmoji,
      this.removeTags,
      this.useDueDateFallback,
      this.globalFilter,
    );
  }

  /**
   * The Tasks plugin gives the next occurrence no id (🆔), no dependencies
   * (⛔) and no block link: two lines with the same one would be ambiguous.
   * A 🆔 or ⛔ written in the title's prose stays.
   */
  cloneForNextOccurrence(): TasksPluginReminderModel {
    const next = this.clone();
    next.tokens.forEachTokens((token) => {
      token.text = token.text.replace(idFieldPattern, "");
    });
    next.tokens.removeAtEnd(/\s+\^[a-zA-Z0-9-]+\s*$/);
    return next;
  }

  /**
   * Field count of the longest date format any symbol here may carry. ⏰'s
   * formats are user-configurable via `DATE_TIME_FORMATTER`, so this cannot be
   * a constant: a cap below the format's own field count would silently
   * truncate the candidate ("Sep 8, 2021 10:00 AM" parsing as date-only).
   */
  private static maxLeadingFields(): number {
    const fieldCount = (format: string): number =>
      (format.match(/\S+/g) ?? []).length;
    return Math.max(
      fieldCount(TasksPluginReminderModel.dateFormat),
      fieldCount(TasksPluginReminderModel.dueDateTimeFormat),
      DATE_TIME_FORMATTER.maxFieldCount(),
    );
  }

  /**
   * Whitespace-delimited prefixes of `text`, longest first.
   *
   * Capped, because each candidate is parsed as a whole: no date format in
   * play spans more fields than `maxLeadingFields()`, and the cap keeps the
   * scan bounded on the long prose lines this plugin routinely sees.
   */
  private static leadingCandidates(text: string): Array<string> {
    const out: Array<string> = [];
    const max = TasksPluginReminderModel.maxLeadingFields();
    const word = /\S+/g;
    let match: RegExpExecArray | null;
    while (out.length < max && (match = word.exec(text)) !== null) {
      out.push(text.slice(0, match.index + match[0].length));
    }
    return out.reverse();
  }

  /**
   * The date is the HEAD of the token's text, and only the head.
   *
   * A token runs to the next symbol *this plugin* knows, so it routinely
   * carries what it does not tokenise — the Tasks plugin's own ➕/🆔/⛔, a tag,
   * prose. moment's lenient mode searches such a string and borrows a date from
   * anywhere in it, which is how "⏳ no date here ➕ 2026-08-17" acquires a
   * scheduled date it does not have, and how "⏰ no date here ➕ 2026-08-17"
   * fabricates a midnight.
   *
   * The Tasks plugin anchors the other way — its regexes end in `$` and allow
   * only spaces between marker and date — so requiring the date at the head of
   * the token is that same invariant seen from this side. Parsing the whole
   * token strictly instead would reject every line that carries a marker this
   * plugin does not know, which is most of them.
   */
  private getDate(symbol: Symbol): DateTime | null {
    const dateText = this.tokens.getTokenText(
      symbol,
      true,
      this.carriesDate(symbol),
    );
    if (dateText === null) {
      return null;
    }
    return this.leadingDate(symbol, dateText)?.date ?? null;
  }

  /** The date at the head of `text`, with the exact text it was read from. */
  private leadingDate(
    symbol: Symbol,
    text: string,
  ): { text: string; date: DateTime } | null {
    for (const candidate of TasksPluginReminderModel.leadingCandidates(text)) {
      const date = this.parseExactDate(symbol, candidate);
      if (date !== null) {
        return { text: candidate, date };
      }
    }
    return null;
  }

  /**
   * Prefer-predicate for token resolution: does this token's text start with
   * a date this symbol accepts? A symbol that also occurs in prose produces
   * two tokens, and first-wins used to hand every reader — and the snooze
   * writer — the prose one, losing (or clobbering) the real date. All
   * resolution sites share this predicate so read, span and write land on
   * the same token.
   */
  private carriesDate(symbol: Symbol): (token: Token) => boolean {
    return (token) => {
      return this.leadingDate(symbol, token.text.trim()) !== null;
    };
  }

  /**
   * Prefer-predicate for writing: the token whose date is to be replaced. One
   * with a date that can be read comes first, as that is the one shown, then
   * one with a date that cannot (see `unreadDate`).
   */
  private holdsDate(symbol: Symbol): (token: Token) => boolean {
    const carriesDate = this.carriesDate(symbol);
    const current = this.tokens.getToken(symbol, carriesDate);
    return current !== null && carriesDate(current)
      ? carriesDate
      : (token) => this.unreadDateText(symbol, token.text.trim()) !== null;
  }

  /**
   * The date at the head of `text` that cannot be read (see `unreadDate`).
   * Only for the dates the user picks: ✅ is stamped by Done, which must not
   * overwrite the user's own words (`Mark ✅ today`).
   */
  private unreadDateText(symbol: Symbol, text: string): string | null {
    if (!TasksPluginReminderModel.plannedDateSymbols.includes(symbol)) {
      return null;
    }
    return unreadDate.exec(text)?.[0] ?? null;
  }

  /**
   * End of the last 📅/⏰/🛫/⏳ that holds text instead of a date
   * (`Check 📅 app`), or 0. It is part of the description, so a new date goes
   * after it rather than in the middle of the sentence.
   */
  private endOfUndatedText(): number {
    let end = 0;
    let undatedEnd = 0;
    this.tokens.forEachTokens((token) => {
      end += token.symbol.length + token.text.length;
      const symbol = TasksPluginReminderModel.plannedDateSymbols.find((s) =>
        s.isSymbol(token.symbol),
      );
      if (
        symbol !== undefined &&
        token.text.trim() !== "" &&
        !this.carriesDate(symbol)(token) &&
        !unreadDate.test(token.text.trim())
      ) {
        undatedEnd = end;
      }
    });
    return undatedEnd;
  }

  private parseExactDate(symbol: Symbol, text: string): DateTime | null {
    if (symbol === TasksPluginReminderModel.symbolReminder) {
      // ⏰ is this plugin's own symbol and its format is user-configured
      // (unlike 📅/⏳/🛫, whose format the Tasks plugin owns), so it honours
      // the "Strict date format" setting; `parseWhole` keeps the head-of-token
      // guarantee even on the lenient pass.
      return DATE_TIME_FORMATTER.parseWhole(text);
    }
    if (symbol === TasksPluginReminderModel.symbolDueDate) {
      // Opt-in extension: 📅 may also carry a time.
      const dateTime = moment(
        text,
        TasksPluginReminderModel.dueDateTimeFormat,
        true,
      );
      if (dateTime.isValid()) {
        return new DateTime(dateTime, true);
      }
    }
    const date = moment(text, TasksPluginReminderModel.dateFormat, true);
    if (!date.isValid()) {
      return null;
    }
    return new DateTime(date, false);
  }

  private setDate(
    symbol: Symbol,
    time: DateTime | string | undefined,
    insertAt?: number,
  ) {
    if (time == null) {
      this.tokens.removeToken(symbol);
      return;
    }
    let timeStr: string;
    if (time instanceof DateTime) {
      if (symbol === TasksPluginReminderModel.symbolReminder) {
        timeStr = DATE_TIME_FORMATTER.toString(time);
      } else if (
        symbol === TasksPluginReminderModel.symbolDueDate &&
        time.hasTimePart
      ) {
        // Opt-in extension: only write the time suffix when the caller
        // explicitly gave us a time-bearing DateTime. Date-only due dates
        // keep writing the plain Tasks-plugin-compatible format.
        timeStr = time.format(TasksPluginReminderModel.dueDateTimeFormat);
      } else {
        timeStr = time.format(TasksPluginReminderModel.dateFormat);
      }
    } else {
      timeStr = time;
    }
    // The token may carry more than its date, such as the Tasks plugin's ⏫ or
    // ➕ (see `getDate`). Replace the date only and keep the rest.
    const holdsDate = this.holdsDate(symbol);
    const current = this.tokens.getToken(symbol, holdsDate)?.text.trim();
    if (current != null) {
      const date =
        this.leadingDate(symbol, current)?.text ??
        this.unreadDateText(symbol, current);
      if (date !== null) {
        const rest = current.slice(date.length).replace(unreadTime, "");
        // Without a space (`2026-12-24⏫`) the new date could not be read.
        timeStr += /^\S/.test(rest) ? ` ${rest}` : rest;
      }
    }
    this.tokens.setTokenText(
      symbol,
      timeStr,
      true,
      true,
      this.shouldSplitBetweenSymbolAndText(),
      insertAt == null
        ? undefined
        : Math.max(insertAt, this.endOfUndatedText()),
      holdsDate,
    );
  }

  private shouldSplitBetweenSymbolAndText(): boolean {
    let withSpace = 0;
    let noSpace = 0;
    this.tokens.forEachTokens((token) => {
      if (token.symbol === "") {
        return;
      }
      if (token.text.match(/^\s.*$/)) {
        withSpace += 1;
      } else {
        noSpace++;
      }
    });
    if (withSpace > noSpace) {
      return true;
    } else if (withSpace < noSpace) {
      return false;
    } else {
      return true;
    }
  }
}

export class TasksPluginFormat extends TasksLikeReminderFormat<TasksPluginReminderModel> {
  public static readonly instance = new TasksPluginFormat();

  parseReminder(todo: Todo): TasksPluginReminderModel | null {
    const parsed = TasksPluginReminderModel.parse(
      todo.body,
      this.useCustomEmoji(),
      this.removeTagsEnabled(),
      this.useDueDateFallback(),
      this.globalFilter(),
    );
    if (this.useCustomEmoji()) {
      if (this.useDueDateFallback()) {
        if (parsed.getTime() == null) {
          return null;
        }
      } else {
        if (parsed.getDueDate() == null) {
          return null;
        }
      }
    }
    return parsed;
  }

  /**
   * The Tasks plugin lets users define custom statuses (e.g. `[*]`) whose
   * type is DONE or CANCELLED, so the checkbox character alone can't tell
   * whether a task is finished. The Tasks plugin stamps such tasks with ✅
   * (done date) or ❌ (cancelled date, since Tasks 5.5.0), so treat either
   * date as done too.
   */
  protected override isDone(
    todo: Todo,
    parsed: TasksPluginReminderModel,
  ): boolean {
    return (
      super.isDone(todo, parsed) ||
      parsed.getDoneDate() != null ||
      parsed.getCancelledDate() != null
    );
  }

  private removeTagsEnabled() {
    return this.config.getParameter(
      ReminderFormatParameterKey.removeTagsForTasksPlugin,
    );
  }

  private globalFilter() {
    return this.config.getParameter(
      ReminderFormatParameterKey.tasksPluginGlobalFilter,
    );
  }

  private useCustomEmoji() {
    return this.config.getParameter(
      ReminderFormatParameterKey.useCustomEmojiForTasksPlugin,
    );
  }

  private useDueDateFallback() {
    return this.config.getParameter(
      ReminderFormatParameterKey.useReminderTimeFallbackForTasksPlugin,
    );
  }

  protected override usesSeparateReminderDate(): boolean {
    return this.useCustomEmoji();
  }

  newReminder(
    title: string,
    time: DateTime,
    insertAt?: number,
  ): TasksPluginReminderModel {
    const parsed = TasksPluginReminderModel.parse(
      title,
      this.useCustomEmoji(),
      this.removeTagsEnabled(),
      this.useDueDateFallback(),
      this.globalFilter(),
    );
    parsed.setTime(time, insertAt);
    if (this.useCustomEmoji() && parsed.getDueDate() == null) {
      // Back-fill 📅 with the date only. `setDueDate()` writes a time suffix
      // for a time-bearing DateTime, and the Tasks plugin can't read
      // `📅 YYYY-MM-DD HH:mm` (nor anything after it on the line).
      parsed.setDueDate(time.clone(false));
    }
    return parsed;
  }
}
