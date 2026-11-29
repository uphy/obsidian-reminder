# Kanban Plugin

[Kanban Plugin](https://github.com/mgmeyers/obsidian-kanban) allows creating markdown-backed Kanban boards.

## Kanban Plugin's date time format

By default, Kanban Plugin's date time format is like following:

```markdown
- [ ] Task @{2021-09-16} @@{20:26}
```

The trigger characters `@`, `@@` and date time format is customizable in Kanban Plugin's setting.

Also, Kanban Plugin supports to link dates to daily notes.

```markdown
- [ ] Task @[[2021-09-16]] @@{20:26}
```

If you enable [Kanban Plugin format setting](/setting/#enable-kanban-plugin-format), reminder plugin will recognize all of the above format based on Kanban Plugin's setting.

When both this format and the [Reminder plugin format](/guide/set-reminders.html#reminder-format) are enabled and both link dates to daily notes, a reminder written as `(@[[2021-09-16]] 20:26)` also contains Kanban Plugin's `@[[2021-09-16]]`. Text that more than one enabled format can read becomes a single reminder, read by the format listed first in the settings (Reminder plugin format, then Tasks plugin format, Kanban plugin format, and Dataview format).
