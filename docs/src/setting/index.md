---
sidebar: false
---

# Config

## Notifications

### Reminder time

Time when a reminder with no time part will show.

- Type: `string`
- Format: `HH:mm` (HH: hour, mm: minute)
- Default: `09:00`

### Reminder time step (minutes)

Step of time for reminder time.

- Type: `number`
- Default: `15`

### Remind me later

You can change the options shown in the `Snooze` dropdown of the [notification](/guide/notification.html) popup, and as buttons on the system notification.
The same options are listed as quick picks in the [calendar popup](/guide/set-reminders.html#quick-picks).

- Type: `string`
- Format: Line-separated following options
  - In N minutes/hours/days/weeks/months/years
  - Next Sunday/Monday/Tuesday/Wednesday/Thursday/Friday/Saturday/day/week/month/year
  - Tomorrow
  - Today

An option that moves by whole days keeps the time of a reminder that has one; see [Notification](/guide/notification.html).

`Today` is not in the default list; add it if you want it. It moves the reminder to today, at its own time, which helps when a reminder for 23:59 is shown just after midnight: `Today` brings it back at 23:59 of the new day instead of skipping a day. `Today` is only listed while that time is still ahead, and is never offered by `Pause notifications`.

A [note reminder](/guide/note-reminders.html) whose property holds a date without a time only lists the options that move by whole days (`Tomorrow`, `Next week`, `Next Monday`, and so on).

### Enable reminder notifications

Show reminder popups and system notifications when a reminder is due.

- Type: `boolean`
- Values:
  - ON: Reminder popups/system notifications are shown when due (default)
  - OFF: Reminder popups/system notifications are suppressed. The [reminder list view](/guide/list-reminders.html) keeps updating, and expired reminders still move to the [Overdue section](/guide/list-reminders.html#overdue-reminders).
- Default: ON

### Re-notify muted reminders on startup

Clear every [muted](/guide/notification.html#mute-notification) reminder when Obsidian starts, so overdue reminders you muted in an earlier session notify you again.

- Type: `boolean`
- Values:
  - ON: All mute flags are dropped on startup. Every overdue reminder is notified again, one after another. Muting is not distinguished by how it happened, so reminders muted via [Mute all current notifications](/guide/notification.html#muting-all-reminders-at-once) are cleared too.
  - OFF: Muted reminders stay muted across restarts (default)
- Default: OFF

Turning this on takes effect at the next startup; it does not unmute anything right away.

### Reminder popup style

Choose how the [builtin notification popup](/guide/notification.html#builtin-notification-modal) is presented.

- Type: `select`
- Values:
  - Toast (corner card): a card stacked in the bottom-right corner of the window that does not take focus or interrupt what you're doing (default). Multiple toasts stack when several reminders fire close together. Keyboard shortcuts apply only to the most recently shown toast; older toasts are mouse/touch only. Toasts appear immediately, even while you're typing — see [Edit Detection Time](#edit-detection-time).
  - Modal (center dialog): a dialog in the center of the window that takes focus.
- Default: Toast (corner card)

### Open note on reminder click

Open the note directly instead of showing the reminder popup when you click a reminder.

- Type: `boolean`
- Values:
  - ON: Clicking a reminder in the [reminder list](/guide/list-reminders.html), or clicking a system notification, opens the note directly.
  - OFF: Clicking an overdue/muted reminder shows the [reminder popup](/guide/notification.html) again. Clicking a system notification shows the builtin notification in Obsidian.
- Default: OFF

### Always open notes in a new tab

Open a reminder's note in a new tab instead of replacing the note in the current tab.

- Type: `boolean`
- Values:
  - ON: Opening a note from the [reminder list](/guide/list-reminders.html#opening-a-reminder-in-a-new-tab), the [reminder popup](/guide/notification.html#opening-the-note-in-a-new-tab), or a system notification opens it in a new tab.
  - OFF: The note replaces the one in the current tab. <kbd>Ctrl</kbd>-click (<kbd>Cmd</kbd>-click on macOS) in the reminder list or on the popup's file name still opens a new tab.
- Default: OFF

Either way, if a tab already shows the note, that tab is reused.

### Use system notification

Use system notification instead of builtin notification. Clicking an overdue reminder in the [reminder list](/guide/list-reminders.html#overdue-reminders) still shows the builtin popup.

Only available on desktop OS.

- Type: `boolean`
- Values:
  - ON: Use system notification. In mobile devices, this setting is ignored and builtin notification is used.
  - OFF: Use builtin notification

On Windows, a system notification can have at most 5 buttons, so only the first few [Remind me later](#remind-me-later) options appear on it: 4, or 3 when [Keep system notification on screen](#keep-system-notification-on-screen) is enabled, because a close button is added. Clicking the notification opens the builtin popup, which offers every option (unless [Open note on reminder click](#open-note-on-reminder-click) is enabled, in which case it opens the note).

### Show popup together with system notification

Show the built-in reminder popup at the same time as the system notification.

Only takes effect while [Use system notification](#use-system-notification) is enabled.

- Type: `boolean`
- Values:
  - ON: Both surfaces are shown at once. The popup handles the reminder actions (Done/Snooze/Mute/open note); the system notification acts as an alert only, so clicking it just closes it, or opens the note when [Open note on reminder click](#open-note-on-reminder-click) is enabled.
  - OFF: Only the system notification is shown, and it handles the reminder actions itself.
- Default: OFF

### Keep system notification on screen

Keep the system notification on screen until you interact with it, instead of it disappearing after a few seconds.

Only effective on Windows and Linux; ignored on macOS.

Enable this if you use the same vault on multiple devices (e.g. via Obsidian Sync): it allows the plugin to dismiss the notification when you complete or snooze the reminder on another device.

- Type: `boolean`
- Values:
  - ON: The notification stays on screen until dismissed
  - OFF: The notification disappears on its own after a few seconds (default)
- Default: OFF

### Focus Done button on popup

Automatically focus the Done button when a reminder popup opens, so pressing Enter completes the task. Off by default to prevent accidentally completing a reminder you haven't read.

- Type: `boolean`
- Values:
  - ON: The Done button is focused when the popup opens; pressing Enter immediately marks the reminder as done.
  - OFF: Nothing is focused when the popup opens, so a stray Enter/Space keypress does nothing (default). Use the [keyboard shortcuts](/guide/notification.html#builtin-notification-modal) to operate the popup quickly instead.
- Default: OFF

### Play a sound

Play a short chime when a reminder popup appears. See [Sound](/guide/notification.html#sound) for when it plays.

Not played when a [system notification](#use-system-notification) is shown, because the OS already plays its own notification sound. On mobile, the chime is only heard while Obsidian is open, and on iPhone and iPad most likely not while the device is in silent mode.

- Type: `boolean`
- Values:
  - ON: A chime plays when a reminder popup appears.
  - OFF: Reminder popups are silent (default).
- Default: OFF

### Show overdue count in status bar

Show the number of overdue reminders in the status bar (e.g. `⏰ 3`). Muted overdue reminders are still counted. Click the status bar item to open the [reminder list view](/guide/list-reminders.html).

- Type: `boolean`
- Values:
  - ON: The status bar item is shown whenever there is at least one overdue reminder (default)
  - OFF: The status bar item is never shown
- Default: ON

## Editor

### Calendar popup trigger

Trigger to show calendar popup.

- Type: `string`
- Format: Any string. If you make this setting empty string, calendar popup will be disabled.
- Default: `(@`

### Convert non-task lines when inserting a reminder

When inserting a reminder from the [calendar popup](/guide/set-reminders.html#reminder-date-input-support) on a line that is not a task, the line is automatically converted into a task list item (`- [ ] `). Bullets (`- `, `* `, `+ `) get a checkbox inserted after the marker, and plain text or empty lines get `- [ ] ` prepended. Headings, numbered list items without a checkbox, tables, and code fences are not converted; a notice is shown instead. A numbered task such as `1. [ ] Task` is already a task, so the reminder is added to it directly.

- Type: `boolean`
- Values:
  - ON: Non-task lines are converted into tasks automatically (default)
  - OFF: A notice is always shown for non-task lines
- Default: ON

### Primary reminder format

Reminder format for generated reminder by calendar popup.

- Type: `select`
- Values:
  - [Reminder plugin format](/guide/set-reminders.html#reminder-format)
  - [Tasks plugin format](/guide/interop-tasks.html)
  - [Kanban plugin format](/guide/interop-kanban.html)
  - [Dataview format](/guide/interop-dataview.html)

### Show reminder pills in editor

Render each reminder's time as a clickable pill (⏰) in [Live Preview](https://help.obsidian.md/Editing+and+formatting/Editing+modes). Clicking a pill opens the date/time chooser to change it, only available on desktop.

- Type: `boolean`
- Values:
  - ON: Reminder times are shown as clickable pills in Live Preview (default)
  - OFF: Reminder times are shown as raw text
- Default: ON

## Reminder formats

### Date format

Format for reminder date without time.

- Type: `string`
- Format: [momentjs format](https://momentjs.com/docs/#/displaying/format/)
- Default: `YYYY-MM-DD`

### Date and time format

Format for reminder date time.

- Type: `string`
- Format: [momentjs format](https://momentjs.com/docs/#/displaying/format/)
- Default: `YYYY-MM-DD HH:mm`

### Link dates to daily notes

You can link dates to daily notes with this option.

- Type: `boolean`
- Values:
  - ON: Reminder date links to daily notes
  - OFF: Reminder date doesn't link to daily notes
- Default: OFF

Example (OFF)

```markdown
- [ ] Task (@2021-09-15 10:00)
```

Example (ON)

```markdown
- [ ] Task ([[@2021-09-15]] 10:00)
```

### Enable Tasks plugin format

Enable support for [Tasks Plugin](https://github.com/schemar/obsidian-tasks)

- Type: `boolean`
- Values:
  - ON: Enable Tasks plugin format
  - OFF: Disable Tasks plugin format (default)

### Distinguish between reminder date and due date

Use custom emoji ⏰ instead of 📅 and distinguish between reminder date/time and Tasks Plugin's due date.

- Type: `boolean`
- Values:
  - ON: Reminder is set using ⏰
  - OFF: Reminder is set using 📅 (default)

### Fall back to due, scheduled, or start date

Only available when [Distinguish between reminder date and due
date](#distinguish-between-reminder-date-and-due-date) is enabled. When the
reminder date (⏰) is missing, use the due date (📅), then the scheduled
date (⏳), then the start date (🛫), in that order.

- Type: `boolean`
- Values:
  - ON: Fall back through 📅 → ⏳ → 🛫 when ⏰ is missing
  - OFF: Only ⏰ is recognized as the reminder date (default)

### Remove tags from reminder title

If checked, the tags (#xxx) will be removed from the reminder title.
The Tasks plugin's global filter is removed too, even when it isn't a tag (e.g. `TODO`): it is read from the Tasks plugin's settings when this plugin loads (so a changed global filter applies after restarting Obsidian), and removed wherever it stands as a whole word.
This setting affects only the Tasks plugin format and the Dataview format.

- Type: `boolean`
- Values:
  - ON: Tags are removed
  - OFF: Tags are not removed (default)

### Enable Dataview format

Enable support for the [Dataview format](/guide/interop-dataview.html)
(`[due:: 2021-09-08]`), including the Tasks plugin's own Dataview task
format.

- Type: `boolean`
- Values:
  - ON: Enable Dataview format
  - OFF: Disable Dataview format (default)

### Reminder field name

The name of the inline field (e.g. `[reminder:: 2021-09-08]`) read as the
reminder date. On a line that also has a `due` field, this field takes
precedence — see [Distinguish due date and reminder
date](/guide/interop-dataview.html#distinguish-due-date-and-reminder-date).

- Type: `string`
- Default: `reminder`

### Enable Kanban plugin format

Enable support for [Kanban Plugin](https://github.com/mgmeyers/obsidian-kanban)

- Type: `boolean`
- Values:
  - ON: Enable Kanban plugin format
  - OFF: Disable Kanban plugin format (default)

### Task statuses

Defines what each checkbox symbol (the character between the brackets)
means: which lines count as done, and which symbol the Done button writes.
Although the automatic fallback reads the Tasks plugin's settings, the
statuses themselves apply to **every** reminder format and to the
`Toggle checklist status` command.

- Type: `string` (multi-line)
- Default: empty

One status per line:

```
[symbol] -> [next symbol] TYPE
```

- `symbol` — the checkbox character the status describes (a space for `[ ]`).
- `next symbol` — the character that clicking the checkbox writes next.
- `TYPE` — one of six types, matching the Tasks plugin's:
  - `TODO`, `IN_PROGRESS`, `ON_HOLD` — the line is not done and can remind.
  - `DONE` — the line is done; completing a line onto a `DONE` symbol also
    stamps its done date.
  - `CANCELLED` — the line is closed without being done: it never reminds,
    but gets no done date either.
  - `NON_TASK` — the line is not a task at all, so it never reminds.

A symbol that appears in no line is treated as `TODO`, like the Tasks
plugin does. Unparseable lines are skipped, and an unknown type is
reported under the setting (and treated as `TODO`).

In the [Tasks plugin format](/guide/interop-tasks.html), a line that
carries a done date (`✅`) or a cancelled date (`❌`) also counts as done,
whatever its symbol.

Lines you write here **extend** the defaults and win over them on a
duplicate symbol. The defaults are:

- the Tasks plugin's own status settings, when that plugin is enabled —
  so the common case needs no configuration at all;
- otherwise the built-in set, which reproduces the plugin's historical
  behavior: `[ ]` TODO, `[x]` DONE, `[-]` CANCELLED.

Leave the setting empty to follow the defaults alone.

Example — keep the defaults, and add an in-progress status that the Done
button completes to `[x]`:

```
[/] -> [x] IN_PROGRESS
```

## Note reminders

Settings for [note reminders](/guide/note-reminders.html): reminders read from a note's properties.

### Properties to remind from

The date or date & time properties to read. A note with a value in one of them gets a reminder at that time. The list is empty by default, so no property is read until you add one.

Type a property name and click `Add`. Each property then has its own block: its name with a trash button, followed by one line per setting:

- `Managed`
  - ON: The [reminder dialog](/guide/note-reminders.html#set-a-reminder-from-a-dialog) may create, edit and remove the value, the note header shows a bell while a reminder is waiting, and `<property>-title` sets the reminder's title.
  - OFF: The value is only read. `Done` records the handled date in `<property>-done`, and `Snooze` moves the date. The value is never created or removed.
  - Default: OFF
- `Ignore dates before`: A date. Values dated earlier are not read. Empty by default. When the property already has past dates in the vault at the moment you add it, it is set to that day, so that they do not all notify at once. The line shows how many values are currently ignored.
- The trash button removes the property from the list. Notes are not changed.

### Show a bell in every note's header

Shows a bell in the header of every note. Clicking it opens the [reminder dialog](/guide/note-reminders.html#set-a-reminder-from-a-dialog). A note without a reminder gets a faint bell.

- ON: Every note has the bell.
- OFF: The bell is shown only while a reminder is waiting.
- Default: ON

A name cannot be added twice, and a name that another listed property uses for its `-done` or `-title` value (for example `follow-up-done` next to `follow-up`) is rejected.

Changing this setting rescans the vault.

### Read TaskNotes reminders

Shows the reminders the [TaskNotes plugin](/guide/interop-tasknotes.html) keeps in its task notes.

- ON: A reminder in the `reminders` property of a task note is shown at its time. `Done` records it in `reminders-done`; `Snooze` also adds one reminder to the list.
- OFF: Task notes are not read.
- Default: OFF

TaskNotes notifies for the same reminders itself, so turn notifications off in one of the two plugins.

The settings below follow TaskNotes' own settings: left empty, each uses the value set in TaskNotes, shown greyed in the field. Fill one in only to use another value. When TaskNotes is not enabled on the device, the values it had the last time it was running are used, and TaskNotes' factory defaults if it was never seen; a line under this setting says so.

### Identify tasks by

How TaskNotes tells a task note from other notes (TaskNotes: Task identification).

- Same as TaskNotes: the method, the tag and the property set in TaskNotes. The line under the setting shows what that is.
- Tag: a note with the [task tag](#task-tag) is a task.
- Property: a note whose [task property](#task-property) holds the [task property value](#task-property-value) is a task.
- Default: Same as TaskNotes

### Task tag

The tag that marks a note as a TaskNotes task, when `Identify tasks by` is `Tag`. A tag nested under it (`task/work`) counts as well. Empty uses TaskNotes' tag (`task` unless changed there).

### Task property

The property that marks a note as a TaskNotes task, when `Identify tasks by` is `Property`. Empty uses the property set in TaskNotes.

### Task property value

The value the task property holds in a task note, when `Identify tasks by` is `Property`. A list matches when it contains the value, and a checkbox matches `true` or `false`. Empty means any note that has the property.

### Completed statuses

The status values that mean a task is completed, separated by commas. A completed task has no reminders. Empty uses the statuses marked as completed in TaskNotes (`done` unless changed there).

### Archive tag

The tag of an archived task. An archived task has no reminders. Empty uses TaskNotes' archive tag (`archived` unless changed there).

### TaskNotes property names

The names of the properties this plugin reads from a task note. Empty uses the name set in TaskNotes (Task properties).

| Setting | TaskNotes' default | Used for |
| --- | --- | --- |
| Reminders property | `reminders` | The list of a task's reminders. Handled reminders are recorded in this name with `-done` appended |
| Due property | `due` | The date a reminder "before due" counts from |
| Scheduled property | `scheduled` | The date a reminder "before scheduled" counts from |
| Status property | `status` | Compared with the completed statuses |
| Title property | `title` | The notification's title; without it the note's name is shown |
| Recurrence property | `recurrence` | A task with a value here is recurring: a completed date does not complete it, and occurrences completed or skipped in TaskNotes have no reminder |
| Completed date property | `completedDate` | A task with a date here is completed |

### Ignore TaskNotes reminders before

Reminders dated earlier are not read. It is set to today when you turn on `Read TaskNotes reminders` while it is empty, so that reminders already in the past do not all notify at once. Empty reads every date.

## Display

### Language

Language of the plugin's own interface: setting names and descriptions, notices, the reminder popup, the reminder list, the calendar and the command names.

- Type: `select`
- Values:
  - `Automatic` — follow Obsidian's own UI language (default)
  - `English`
  - `日本語` (Japanese)
  - `简体中文` (Simplified Chinese)
  - `繁體中文` (Traditional Chinese)
- Default: `Automatic`

The switch takes effect immediately: the settings tab, the reminder list, the status bar items, the reminders shown inline in notes and the command names are re-rendered in the new language. A reminder popup or date picker that is already open keeps the language it was opened with, until it is closed.

On `Automatic`, an Obsidian displayed in Japanese (`ja`) shows the plugin in Japanese, and one displayed in Simplified Chinese (`zh`, `zh-CN`) shows it in Simplified Chinese, and one displayed in Traditional Chinese (`zh-TW`, `zh-Hant`, `zh-HK`, `zh-MO`) shows it in Traditional Chinese. Obsidian languages without a translation of their own (e.g. `fr`, `uk`) fall back to English, except for month and weekday names: the calendar header, like the display formats below, then uses Obsidian's own names for them. Adding a language means adding a dictionary next to `src/i18n/zh-cn.ts` and registering it in `src/i18n/index.ts`.

You can customize how dates and times are displayed in the Reminder List and related UI. This affects:

- Group headers such as Year/Month, Today, Tomorrow, and weekday lines
- Time display for each reminder item

Four independent Moment-style display formats are available, plus the first day of the week used by the calendar popup.

::: tip Month and weekday names follow the language setting
Format tokens that spell out a name — `MMMM` (August / 8月), `ddd` (Sun / 日), `A` (PM / 午後) — are rendered in the language selected above when you pick one explicitly. On `Automatic` they keep following Obsidian's own language, as they always have. Numeric tokens such as `MM`, `DD` and `HH` are unaffected.

This only changes how the plugin displays dates. Reminder dates are still read from and written to your notes using Obsidian's language, so the setting can never make an existing reminder unreadable or rewrite its date. The examples below are written as they appear in an English Obsidian.
:::

### Year & month format

- Type: `string`
- Format: [momentjs format](https://momentjs.com/docs/#/displaying/format/)
- Default: `YYYY, MMMM`
- Example: `2025, August`

### Month & day format

- Type: `string`
- Format: [momentjs format](https://momentjs.com/docs/#/displaying/format/)
- Default: `MM/DD`
- Example: `08/03`

### Short date with weekday format

- Type: `string`
- Format: [momentjs format](https://momentjs.com/docs/#/displaying/format/)
- Default: `M/DD (ddd)`
- Example: `8/03 (Sun)`

### Time format

- Type: `string`
- Format: [momentjs format](https://momentjs.com/docs/#/displaying/format/)
- Default: `HH:mm`
- Example: `09:30`

### Presets

You can quickly apply a preset via the command palette:

- Command: “Set date display format”
  Preset names describe the **order** the date parts appear in, not the language they are written in — month and weekday names follow the language setting (Obsidian's own language on `Automatic`), as above. `JP Style` additionally uses 年 / 月 / 日 as literal separators.

- Presets include typical regional styles, e.g.:
  - US Style (12h): `MMMM YYYY`, `MM/DD`, `M/DD (ddd)`, `h:mm A`
  - US Style (24h): `MMMM YYYY`, `MM/DD`, `M/DD (ddd)`, `HH:mm`
  - EU Style (24h): `MMMM YYYY`, `DD/MM`, `D/MM (ddd)`, `HH:mm`
  - EU Style (12h): `MMMM YYYY`, `DD/MM`, `D/MM (ddd)`, `h:mm A`
  - JP Style (24h): `YYYY年MM月`, `MM/DD`, `M月D日 (ddd)`, `HH:mm`

Running the command opens a chooser with live examples. Selecting a preset immediately saves settings and refreshes the Reminder List.

### Week start

Select which day is considered the first day of the week. This affects the Calendar popup.

- Type: `select`
- Values: Localized weekday names Sunday, Monday, ... Saturday
- Default: `Sunday`

Notes:

- Changing this updates the calendar grid to start on your chosen day.
- Weekend highlighting adapts automatically based on this setting.

## Advanced

### Excluded files/folders

Reminders in these files/folders are ignored when scanning the vault, and any reminders already found in them are removed.

- Type: `string`
- Format: Line-separated list of vault-relative paths. One path per line.
  - An entry matches the file/folder itself and everything under it, on a path-segment boundary. For example, `Templates` excludes `Templates/Daily.md`, but not `Templates2/Daily.md`.
  - Leading/trailing slashes are ignored.
  - Matching is case-sensitive.
- Default: (empty)

Example

```
Templates
Archive/2020
```

Takes effect immediately; you don't need to restart Obsidian.

### Edit detection time

In order not to interfere with normal Markdown editing, the Reminder Plugin will not show reminders while the user is editing a file.
The value of this setting is the minimum amount of time (in seconds) after a key is typed that it will be identified as notifiable.

This only applies to the [Modal popup style](#reminder-popup-style), which takes focus and would otherwise interrupt typing. The Toast popup style is not focus-stealing, so toasts appear immediately regardless of this setting.

- Type: `number`
- Value: The value of this setting is the minimum amount of time (in seconds) after a key is typed that it will be identified as notifiable. If this value is set to 0, the reminder will be displayed even if the file is being edited.
- Default: `10`

### Reminder check interval

Interval(in seconds) to periodically check whether or not you should be notified of reminders.  
You will need to restart Obsidian for this setting to take effect.

- Type: `number`
- Default: `5`

## ntfy

Experimental: see [Notifications when Obsidian isn't running](/guide/notification.html#notifications-when-obsidian-isn-t-running-mobile) for background and setup.

### Enable ntfy scheduled notifications (experimental)

Publish upcoming reminders to the ntfy server below as scheduled push notifications, so you're notified even when Obsidian isn't running (useful on mobile, where plugins can't run in the background).

This sends reminder titles and note names to that server, so only enable it if you trust the server. Requires an ntfy server running v2.16.0 or later (needed for sequence-ID based scheduled message replacement/deletion). Only reminders due within the next 24 hours are registered — ntfy itself allows scheduling at most 3 days ahead, and this plugin periodically re-registers reminders to roll that 24-hour window forward.

- Type: `boolean`
- Default: OFF

### ntfy server URL

The ntfy server to publish scheduled notifications to.

- Type: `string`
- Default: `https://ntfy.sh`

### ntfy topic

Topic to publish reminders to. Anyone who knows this topic name can subscribe to it and read your reminder titles and note names, so use a long, hard-to-guess name rather than something predictable.

A topic name may only contain letters, digits, dashes and underscores, and be at most 64 characters long — ntfy's own rule. A name that breaks it is rejected in the settings tab, and nothing is published until it's fixed.

- Type: `string`
- Default: (empty)

### ntfy access token

Only needed for a server that requires authentication (a self-hosted instance with access control, for example); leave it empty otherwise, and requests are sent without credentials exactly as before.

Create a token with `ntfy token add <user>` on the server, or from the ntfy web app under Account → Access tokens. It needs read-write access to the topic above, because this plugin reads the topic's scheduled messages, publishes new ones and deletes them again.

The token is stored in plain text in this plugin's `data.json`, which is synced along with your vault if you sync your Obsidian configuration folder (`.obsidian` unless you changed it). Prefer a token scoped to just this topic over one with access to your whole account.

The **Test** button next to the field checks the settings by making the same three requests a sync does — read the topic, publish a message, delete it again — and reports what failed. Nothing is delivered to your devices: the test message is scheduled a day out and deleted immediately.

- Type: `string`
- Default: (empty)
