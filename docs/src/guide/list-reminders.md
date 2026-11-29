# List Reminders

## Reminder List View

Reminders defined in your all of the markdown files are listed like below:

<img :src="$withBase('/images/reminder-list-view.png')" width="500px">

::: tip

- By default, reminder list view is displayed in the right pane of Obsidian app. You can move it by DnD.
- If you can't find the view, run `Open list view` from Obsidian's command palette

:::

If you click the reminder, the file in which you defined the reminder will be opened.
If a tab already shows that file (even a pinned one), that tab is reused instead of opening a new one.

Links and tags in a reminder's title work as they do in a note: clicking a link opens the linked note instead of the reminder's file, and clicking a tag opens search for that tag. An external link opens in the browser without opening the reminder's file. Clicking anywhere else on the row opens the reminder's file as above.

Hovering a link shows a preview of the linked note, as in a note's reading view. The preview comes from the Page preview core plugin, so it needs that plugin turned on. To show it only while you hold <kbd>Ctrl</kbd> (<kbd>Cmd</kbd> on macOS), turn on `Reminder` under the Page preview plugin's settings.

[Note reminders](/guide/note-reminders.html) are listed together with task reminders. They are marked with a note icon. When you read more than one property, the name of the property they come from is shown after the title. Clicking one opens the note.

### Opening a reminder in a new tab

Clicking a reminder replaces the note in the current tab. To keep the note you're working on, hold <kbd>Ctrl</kbd> (<kbd>Cmd</kbd> on macOS) while clicking: the note opens in a new tab, as it does for links elsewhere in Obsidian. Adding <kbd>Alt</kbd> opens it in a split, and <kbd>Alt</kbd>+<kbd>Shift</kbd> in a new window.

To open a new tab on every click, turn on [Always open notes in a new tab](/setting/#always-open-notes-in-a-new-tab). Either way, a tab that already shows the note is reused.

## Overdue Reminders

Reminders whose time has passed are displayed in the `Overdue` section in reminder list view, whether or not you [muted](/guide/notification.html#mute-notification) them. This keeps the list meaningful even when [Enable reminder notifications](/setting/#enable-reminder-notifications) is off.

<img :src="$withBase('/images/reminder-list-overdue.png')" width="300px">

When you click the overdue reminder, the [reminder notification](/guide/notification.html) will be shown again as the built-in popup. This is the case even when [Use system notification](/setting/#use-system-notification) is enabled: you are looking at Obsidian when you click, so no system notification is shown for the click.

<img :src="$withBase('/images/notification-builtin.png')" width="400px">

::: tip
If [Open note on reminder click](/setting/#open-note-on-reminder-click) is enabled, clicking an overdue reminder opens the note directly instead.
:::
