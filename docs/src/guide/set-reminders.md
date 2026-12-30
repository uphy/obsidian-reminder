# Set Reminders

## Reminder Format

You can set reminders by putting `(@YYYY-MM-DD HH:mm)` to the TODO list.

```markdown
- [ ] Task 1 (@2021-09-15 20:40)
```

A line is read as a TODO when it starts with a list marker followed by a checkbox (`[ ]`, `[x]`, …). The list marker can be a bullet (`-`, `*`, or `+`) or a number followed by `.` or `)`, so numbered tasks work too.

```markdown
* [ ] Task 1 (@2021-09-15 20:40)
1. [ ] Task 2 (@2021-09-15 20:40)
2) [ ] Task 3 (@2021-09-15 20:40)
```

The line can be indented or inside a blockquote/callout (`> - [ ] Task`). Lines inside fenced code blocks are ignored. This applies to every reminder format, including the [Tasks plugin format](/guide/interop-tasks).

Time is omittable.

```markdown
- [ ] Task 1 (@2021-09-15)
```

When you omit the time, reminder will be notified at [default reminder time](/setting/#reminder-time).

::: tip
Reminder plugin is interoperable with other plugins which has different date time format.  
For more information on interoperability, please click [here](/guide/interop-tasks).
:::

## Recurring reminders

You can make a reminder recur by appending `🔁` and a recurrence rule inside the parentheses, after the date/time.

```markdown
- [ ] Water plants (@2026-07-13 09:00 🔁every monday)
- [ ] Pay rent (@2026-08-01 🔁every month)
```

The recurrence rule uses the same natural-language vocabulary as the [Tasks plugin format](/guide/interop-tasks.html) (`every day`, `every 2 weeks`, `every month on the 1st`, `every day until 2026-12-31`, `every day for 3 times`, …).

When a recurring reminder is completed (via the [notification's "Done"](/guide/notification.html) button, or the `Toggle checklist status` command/hotkey), a new unchecked TODO line for the next occurrence is inserted above the completed line, and the recurrence rule is carried over to it.

The next occurrence keeps the original weekday or day of the month from the current reminder date. Append `when done` to the rule (e.g. `🔁every week when done`) to compute the next occurrence from the completion date instead.

A reminder with a time can also repeat within a day, e.g. `🔁every hour`, `🔁every 12 hours` or `🔁every 30 minutes`. Its next occurrence is the first one after the moment it is completed, so it is never already in the past, and it stays on the original schedule: a reminder at 10:00 with `every hour`, completed at 15:20, comes back at 16:00. With `when done` (`🔁every 2 hours when done`) it is counted from the completion time instead, giving 17:20.

A reminder without a time stands for the [default reminder time](/setting/#reminder-time). When its rule repeats within a day, the next occurrence is counted from there and gets a time. With a default reminder time of 09:00, completing this at 10:15:

```markdown
- [ ] Take a break (@2026-12-30 🔁every 2 hours)
```

gives:

```markdown
- [ ] Take a break (@2026-12-30 11:00 🔁every 2 hours)
- [x] Take a break (@2026-12-30 🔁every 2 hours)
```

With `when done` it would be 12:15. A rule that names an hour, such as `🔁every day at 17`, gives the next occurrence that hour; write it as a whole number from 0 to 23. Rules that move by whole days, such as `🔁every day` or `🔁every 24 hours`, keep the date without a time.

The [Tasks plugin](/guide/interop-tasks.html#recurring-tasks) and [Dataview](/guide/interop-dataview.html#recurring-tasks) formats move such a reminder to a later day instead, because those dates are shared with other plugins, which may not be able to read a time in them.

::: tip
Snoozing ("Snooze") re-anchors the series: the next occurrence after completion is computed from the snoozed time, not the original one.
:::

::: warning
Recurrence only takes effect when the reminder is completed through this plugin (the notification modal or the `Toggle checklist status` command/hotkey). Clicking the native checkbox directly in the editor (live preview or reading mode) — or having another plugin edit the file — just flips `[ ]` to `[x]` without going through the plugin, so no next occurrence is inserted.
:::

## Date Time Format

You can change time format by setting.
See following settings.

- [Date Format](/setting/#date-format)
- [Date and Time Format](/setting/#date-and-time-format)
- For display formats (how dates/times are shown in the UI), see the [Display](/setting/#display) settings

## Reminder date input support

To make it easy to set reminder times, this plugin provides calendar/time picker popup.  
By clicking on the calendar, the date will be entered into the markdown file.
Also, you can set reminder time with time picker.

::: tip

- You can change the format by [primary reminder format](/setting/#primary-reminder-format) setting.
- Time step in time picker is set by [Reminder time step (minutes)](/setting/#reminder-time-step-minutes) setting.

:::

::: tip
The calendar popup can only insert a reminder into a checklist/task line (e.g. `- [ ] Task`). On other lines, a notice is shown instead.
:::

There are multiple ways to display the calendar popup.

### Key input trigger (Desktop only)

When you input `(@` in TODO list item, you will see calendar/time picker popup. In Live Preview, the popup appears inline, right next to the cursor. It's dismissed with <kbd>Esc</kbd> or by clicking outside of it.

<img :src="$withBase('/images/reminder-input-support.png')" width="400px">

This popup trigger `(@` can be changed with [calendar popup trigger](/setting/#calendar-popup-trigger) setting.

In this popup, you can select date and time by calendar and time picker dropdown.

#### Quick picks

Click the clock icon at the top right of the calendar, or press <kbd>+</kbd> while the calendar has focus, to switch to a list of quick picks. Picking one writes the absolute date and time it stands for, e.g. `(@2026-11-29 10:20)` for `In 20 minutes` at 10:00.

- The list is the [Remind me later](/setting/#remind-me-later) setting, the same options as snoozing a notification.
- Type into the filter box to narrow the list down. <kbd>Up</kbd>/<kbd>Down</kbd> move the selection, <kbd>Enter</kbd> picks it, and <kbd>Esc</kbd> goes back to the calendar.
- A time that isn't in the list can be typed in the same words as the setting: `in 20 minutes`, `in 2 hours`, `in 3 days`, `next friday`, `tomorrow`. It appears at the top of the list as soon as it can be read, so <kbd>Enter</kbd> picks it.

The markdown always gets an absolute time, never the words typed: a relative time would change meaning depending on when it was read, and other devices and plugins couldn't read it.

#### Keybindings

You can use keyboard to select date and time.

##### Calendar

The default focus is on the calendar.

- <kbd>Left</kbd>(or <kbd>Ctrl</kbd>+<kbd>B</kbd>): 1 day ago
- <kbd>Right</kbd>(or <kbd>Ctrl</kbd>+<kbd>F</kbd>): 1 day later
- <kbd>Up</kbd>(or <kbd>Ctrl</kbd>+<kbd>P</kbd>): 1 week ago
- <kbd>Down</kbd>(or <kbd>Ctrl</kbd>+<kbd>N</kbd>): 1 week later
- <kbd>Enter</kbd>: Select date
- <kbd>Esc</kbd>: Cancel input support
- <kbd>(Number)</kbd>: Select date of the current month (1st ~ 9th)
- <kbd>(Number)(Number)</kbd>: Select date of the current month (1th ~ 31st)
- <kbd>(Number)(Number)(Number)(Number)</kbd>: Select date of the current year (e.g. 0115 -> January 15th)

##### Time Picker

You can move focus to time picker by <kbd>Tab</kbd> key.

- <kbd>(Number)</kbd>: Select hour (00 ~ 09)
- <kbd>(Number)(Number)</kbd>: Select hour (00 ~ 23)
- <kbd>(Number)(Number)(Number)(Number)</kbd>: Select hour/minute (00:00 ~ 23:59)

### Command trigger

Open the command palette and search `Show calendar popup`.
It will open the calendar popup.

On desktop, it opens inline next to the cursor, the same popup as when you type the trigger. On mobile, where typing the trigger doesn't show a popup, it opens as a dialog.

No shortcut is assigned to it by default; you can assign one from `Obsidian > Settings > Hotkeys > Reminder: Show calendar popup`.

::: tip
For mobile users, it would be useful to add a button to the toolbar at the bottom of the markdown editor to show the calendar popup.

1. `Options` > `Mobile`
2. `Configure`
3. Select the command named `Show calendar popup`

:::

### Using the trigger on a non-task line

If you pick a date while the cursor is on a line that isn't a task list item, that line is automatically converted into an unchecked task (`- [ ] `) before the reminder is inserted. Bullets get a checkbox; plain text and empty lines get `- [ ] ` prepended.

Headings, numbered lists, table rows, and code fences are not converted — a notice is shown instead, and nothing is inserted.

This behavior is controlled by [Convert non-task lines when inserting a reminder](/setting/#convert-non-task-lines-when-inserting-a-reminder). If you disable it, a notice is always shown for non-task lines instead of converting them.

## Toggle checklist status

This plugin provides 2 ways to toggle checklist status.

::: tip
If you are using [Tasks Plugin format](/guide/interop-tasks.html), this action do the following additionally:

- Insert done date (`✅ YYYY-MM-DD`)
- Create next recurring task (if you use `🔁 XXX`)

:::

**By keyboard shortcut**

No shortcut is assigned by default.  
You can assign one from `Obsidian > Settings > Hotkeys > Reminder: Toggle checklist status`.

**From reminder notification**

You can click `Done` on the [reminder notification](/guide/notification.html).

## Link dates to daily notes

Obsidian has a feature to create [daily notes](https://help.obsidian.md/Plugins/Daily+notes).  
You can create links to daily notes in reminder.

First, you have to set [Link dates to daily notes](/setting/#link-dates-to-daily-notes) option ON.

After that, the date part of the reminder will become the link.

```markdown
- [ ] Task 1 (@[[2021-09-15]] 20:40)
```

::: tip
You need to change existing reminder date manually.
:::

## Canceling a reminder

You can create a TODO item that is not a reminder by formatting it as `- [-] xxx`.

```markdown
- [-] Task 1 (@2024-12-24)
```

::: tip
Which checkbox symbols count as done or cancelled can be customized with
the [Task statuses](/setting/#task-statuses) setting.
:::
