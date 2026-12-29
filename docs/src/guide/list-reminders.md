# List Reminders

## Reminder List View

Reminders defined in your all of the markdown files are listed like below:

<img :src="$withBase('/images/reminder-list-view.png')" width="500px">

::: tip

- By default, reminder list view is displayed in the right pane of Obsidian app. You can move it by DnD, and it stays where you put it when the plugin is updated.
- If you can't find the view, run `Open list view` from Obsidian's command palette
- If you turn the plugin off, Obsidian shows a notice that the plugin is no longer active in place of the view. Close it there, or turn the plugin on again to get the list back in the same place.

:::

If you click the reminder, the file in which you defined the reminder will be opened.
If a tab already shows that file (even a pinned one), that tab is reused instead of opening a new one.

Links and tags in a reminder's title work as they do in a note: clicking a link opens the linked note instead of the reminder's file, and clicking a tag opens search for that tag. An external link opens in the browser without opening the reminder's file. Clicking anywhere else on the row opens the reminder's file as above.

An embed in the title, such as `![[Project#^next-step]]`, shows the embedded block's text in line with the rest of the title, and the links and tags inside it work the same way.

Hovering a link shows a preview of the linked note, as in a note's reading view. The preview comes from the Page preview core plugin, so it needs that plugin turned on. To show it only while you hold <kbd>Ctrl</kbd> (<kbd>Cmd</kbd> on macOS), turn on `Reminder` under the Page preview plugin's settings.

[Note reminders](/guide/note-reminders.html) are listed together with task reminders. They are marked with a note icon. When you read more than one property, the name of the property they come from is shown after the title. Clicking one opens the note.

### Opening a reminder in a new tab

Clicking a reminder replaces the note in the current tab. To keep the note you're working on, hold <kbd>Ctrl</kbd> (<kbd>Cmd</kbd> on macOS) while clicking: the note opens in a new tab, as it does for links elsewhere in Obsidian. Adding <kbd>Alt</kbd> opens it in a split, and <kbd>Alt</kbd>+<kbd>Shift</kbd> in a new window.

To open a new tab on every click, turn on [Always open notes in a new tab](/setting/#always-open-notes-in-a-new-tab). Either way, a tab that already shows the note is reused.

### Wrapping long titles

Each reminder takes one line, and a title that doesn't fit is cut off with an ellipsis. Hover over the reminder to see its full title.

To show long titles in full, wrap them onto more lines with a [CSS snippet](https://help.obsidian.md/snippets). Save the following as a `.css` file in the `snippets` folder of your Obsidian configuration folder (`.obsidian` unless you changed it), then turn it on under **Settings → Appearance → CSS snippets**:

```css
.workspace-leaf-content[data-type="reminder-list"] .reminder-plugin-list-item {
  height: auto;
  min-height: var(--input-height);
  align-items: flex-start;
}
.workspace-leaf-content[data-type="reminder-list"] .reminder-plugin-list-title-row {
  align-items: flex-start;
}
.workspace-leaf-content[data-type="reminder-list"] .reminder-plugin-list-title-row,
.workspace-leaf-content[data-type="reminder-list"] .reminder-plugin-list-title {
  white-space: normal;
  overflow-wrap: anywhere;
}
```

`overflow-wrap: anywhere` also breaks a long URL or a word with no spaces, such as a title in Chinese or Japanese. A title that fits keeps the row at its usual height, and the name of the file or property a reminder comes from stays on one line, next to the first line of the title.

The list marks its parts with these classes for snippets:

| Class | Element |
| --- | --- |
| `reminder-plugin-list-item` | One reminder in the list |
| `reminder-plugin-list-title-row` | The title and the name of the file or property it comes from |
| `reminder-plugin-list-title` | The title |
| `reminder-plugin-list-origin` | The name of the file or property the reminder comes from |

## Overdue Reminders

Reminders whose time has passed are displayed in the `Overdue` section in reminder list view, whether or not you [muted](/guide/notification.html#mute-notification) them. This keeps the list meaningful even when [Enable reminder notifications](/setting/#enable-reminder-notifications) is off.

<img :src="$withBase('/images/reminder-list-overdue.png')" width="300px">

When you click the overdue reminder, the [reminder notification](/guide/notification.html) will be shown again as the built-in popup. This is the case even when [Use system notification](/setting/#use-system-notification) is enabled: you are looking at Obsidian when you click, so no system notification is shown for the click.

<img :src="$withBase('/images/notification-builtin.png')" width="400px">

::: tip
If [Open note on reminder click](/setting/#open-note-on-reminder-click) is enabled, clicking an overdue reminder opens the note directly instead.
:::
