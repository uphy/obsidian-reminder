# Tasks Plugin

[Tasks Plugin](https://github.com/schemar/obsidian-tasks) track tasks across your entire vault and helps users to manage tasks.

## Tasks Plugin's Task Format

If you enable [setting](/setting/#enable-tasks-plugin-format), following format recognized as reminder.

```markdown
- [ ] Task 📅 2021-09-16
```

In this case, reminder will be notified on 2021-09-16.  
Reminder time is based on the [default reminder time](/setting/#reminder-time).

When you [toggle checklist status](/guide/set-reminders.html#toggle-checklist-status), done date will be inserted like following.

```markdown
- [x] Task 📅 2021-09-16 ✅ 2021-09-17
```

The due date can also carry a time, as an extension beyond what the Tasks Plugin itself supports. In this case, the reminder fires at that time instead of the [default reminder time](/setting/#reminder-time).

```markdown
- [ ] Task 📅 2021-09-16 10:00
```

::: warning Note

- You can't customize the due date format (`YYYY-MM-DD`, optionally followed by ` HH:mm`) for interoperability with Tasks Plugin
- Dates after 📅, ⏳, and 🛫 are always parsed strictly, so `📅 2021-9-8` is not a due date. The [Strict Date format](/setting/#strict-date-format) setting doesn't loosen this, because the Tasks Plugin only accepts `YYYY-MM-DD`.
- When you pick a date for a line whose date can't be read, such as `📅 2021-9-8`, `📅 2021/09/08`, `📅 [[2021-09-08]]` or `📅 tomorrow`, the new date replaces it. Other text after an emoji, as in `Check 📅 app`, is part of the task's title and stays. The same goes for ⏰.
- The date must come right after the emoji. In `⏳ someday 2021-09-16`, the date isn't read as the scheduled date.
- An emoji inside an inline code span (`` `📅` ``) is not treated as a date marker.
- If you want to specify the reminder time separately from the due date in the Tasks Plugin, you can use [reminder emoji](#distinguish-due-date-and-reminder-date).

:::

## Recurring tasks

Tasks plugin supports recurring tasks.

```markdown
- [ ] Task 🔁 every Sunday 📅 2021-09-16
```

Reminder plugin also supports this feature.

When you [toggle checklist status](/guide/set-reminders.html#toggle-checklist-status), next recurring task will be created.

The next occurrence keeps the original weekday or day of the month from the due date (📅). Without a due date it is counted from the scheduled date (⏳), then the start date (🛫), then the `⏰` reminder date. All the other dates on the line move by the same number of days, so the gaps between them stay the same:

```markdown
- [ ] Task 🔁 every week 🛫 2021-09-20 ⏳ 2021-09-22 📅 2021-09-23
- [x] Task 🔁 every week 🛫 2021-09-13 ⏳ 2021-09-15 📅 2021-09-16 ✅ 2021-09-16
```

A rule that repeats within a day, such as `every 2 hours`, is counted from the `⏰` reminder date instead, even when there is a due date. The other dates move only when the day changes, or by the same hours if they have a time:

```markdown
- [ ] Task 🔁 every 2 hours ⏰ 2021-09-16 11:00 📅 2021-09-16
- [x] Task 🔁 every 2 hours ⏰ 2021-09-16 09:00 📅 2021-09-16 ✅ 2021-09-16
```

If the reminder date has no time, such a rule can't tell one hour from the next, so the next occurrence is on a later day: the day after the one you complete it on, or after the reminder date if that is still ahead. To be reminded several times a day, give the reminder a time.

When there is no due date, a rule that names a time, such as `every day at 9`, is counted from the `⏰` time only when `⏰` is on the same day as the scheduled date (or the start date, if there is no scheduled date), or when the line has neither.

If there is no due date and `⏰` has already moved on to a later occurrence than ⏳ or 🛫, for example after snoozing a daily task for several days, the next occurrence is counted from `⏰` and the other dates catch up with it.

As in the Tasks Plugin, the next occurrence gets no 🆔, no ⛔ and no block link.

Append `when done` to the rule (e.g. `🔁 every week when done`) to compute the next occurrence from the completion date instead.

## Custom statuses

The Tasks Plugin lets you define your own checkbox statuses, such as
`[/]` for in progress or `[-]` for cancelled. This plugin follows them:
which symbols count as done, and which symbol the Done button (or the
`Toggle checklist status` command) writes next, come from the Tasks
Plugin's status settings. You can add or override statuses with the
[Task statuses](/setting/#task-statuses) setting.

- The done date (`✅ YYYY-MM-DD`) is inserted only when the line lands on a
  `DONE` status. Landing on a `CANCELLED` status inserts no date.
- A line that carries a done date (`✅`) or a cancelled date (`❌`) counts
  as done, whatever its symbol, so it never reminds.

## Distinguish due date and reminder date

If you want to specify the reminder time separately from the due date in the Tasks Plugin, enable this [setting](/setting/#distinguish-between-reminder-date-and-due-date).

When you enable this option, the following task's reminder date will be 2021-09-16 (Not 2021-09-17).

```markdown
- [ ] Task ⏰ 2021-09-16 📅 2021-09-17
```

Also you can specify time:

```markdown
- [ ] Task ⏰ 2021-09-16 10:00 📅 2021-09-17
```

A line with ⏰ but no 📅, such as `- [ ] Task ⏰ 2021-09-16` written by hand, is not treated as a reminder. To have such lines read, enable [Fall back to due, scheduled, or start date](#fall-back-to-due-scheduled-or-start-date): then ⏰ alone is enough. Reminders inserted by this plugin always get 📅 too (see [Where ⏰ is inserted](#where-⏰-is-inserted)).

Unlike 📅, the ⏰ date follows your [date and time format](/guide/set-reminders.html#date-time-format) and the [Strict Date format](/setting/#strict-date-format) setting.

::: tip
You can change date/time format. See [Date Time Format](/guide/set-reminders.html#date-time-format).
:::

### Where ⏰ is inserted

When you add a reminder to a task that has no ⏰ yet (for example by picking
a date after typing `(@`), the ⏰ date is inserted right after the task's
title, before any Tasks Plugin fields, wherever you typed the trigger.

```markdown
- [ ] Task ⏰ 2021-09-16 📅 2021-09-17 🛫 2021-09-15 ⏫
```

This is on purpose. The Tasks Plugin reads its fields from the end of the
line and stops at the first value it doesn't recognize, and ⏰ is not one of
its fields. If ⏰ came after 📅 and the other fields, the Tasks Plugin would
treat those fields as part of the description, so the task would lose its
due date, priority, and so on.

A task that already has ⏰ keeps it where it is: changing the date (or
snoozing) only replaces the date.

If the task has no 📅 yet, 📅 is added too, with the reminder's date only.
Picking 2021-09-16 10:00 for `- [ ] Task` gives:

```markdown
- [ ] Task ⏰ 2021-09-16 10:00 📅 2021-09-16
```

A ⏰ without 📅 is updated in place, and 📅 goes at the end of the line. Picking
the same time for `- [ ] Task ⏰ 2021-09-10 #tag` gives:

```markdown
- [ ] Task ⏰ 2021-09-16 10:00 #tag 📅 2021-09-16
```

The time stays on ⏰, because the Tasks Plugin can't read a time after 📅.

### Fall back to due, scheduled, or start date

With "Distinguish between reminder date and due date" enabled, a task
without ⏰ is normally not treated as a reminder at all. If you enable
[Fall back to due, scheduled, or start
date](/setting/#fall-back-to-due-scheduled-or-start-date), the reminder
date falls back through 📅 (due), then ⏳ (scheduled), then 🛫 (start), in
that order, whenever ⏰ is missing.

```markdown
- [ ] Task ⏳ 2021-09-16
```

Here, the reminder fires on 2021-09-16 even though no ⏰ is present.

::: tip
When both 📅 and ⏳ are present, 📅 always wins — the fallback order
mirrors the Tasks Plugin's own specificity (due date is more specific
than scheduled date). To make a task remind on its scheduled date instead
of its due date, set an explicit ⏰ equal to the scheduled date.
:::

Snoozing ("Snooze") always writes ⏰ and never overwrites
📅/⏳/🛫, so the due/scheduled/start date on the line is preserved even
after you snooze a fallback-triggered reminder.

## Using the Tasks plugin's Dataview task format

The Tasks plugin also supports writing task metadata as Dataview inline
fields (`[due:: 2021-09-16]`) instead of emoji. This plugin reads that
syntax through a separate format — see the [Dataview
format](/guide/interop-dataview.html) guide.
