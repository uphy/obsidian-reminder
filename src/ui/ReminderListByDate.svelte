<script lang="typescript">
  import { t } from "i18n";
  import type { DateTime } from "model/time";
  import type { Reminder } from "model/reminder";
  import IconText from "./IconText.svelte";
  import Markdown from "./Markdown.svelte";
  import { listOrigin } from "./reminder-origin";

  export let reminders: Array<Reminder>;
  export let onOpenReminder: (
    reminder: Reminder,
    evt: MouseEvent,
  ) => void = () => {};
  export let timeToString = (time: DateTime) => time.format("HH:mm");
  export let generateLink: (reminder: Reminder) => string = () => "";

  function tooltip(reminder: Reminder): string {
    return `[${reminder.time.toString()}] ${reminder.title} - ${reminder.getFileName()}`;
  }
</script>

<div class="reminder-group">
  {#if reminders.length === 0}
    <div class="reminder-list-item no-reminders">{t("No reminders")}</div>
  {:else}
    <div>
      <!-- Keyed by position, not by `reminder.key()`: that key is
           file + title + time, which two identical task lines in one file
           share. Svelte rejects a duplicate key by throwing, and the throw
           took down the whole list — a single repeated line anywhere in the
           vault left the reminder list empty. A `Reminder` carries no id that
           is unique across the list, so there is nothing better to key on. -->
      {#each reminders as reminder, i (i)}
        <!-- The `reminder-plugin-list-*` classes are a public hook for CSS
             snippets (e.g. wrapping long titles, see the "List Reminders"
             docs). Keep their names stable: the other classes here get
             scoped by Svelte and are not meant to be targeted. -->
        <button
          class="reminder-list-item reminder-plugin-list-item hover-highlight"
          aria-label={tooltip(reminder)}
          draggable="true"
          on:dragstart={(e) => {
            e.dataTransfer?.setData("text/plain", generateLink(reminder));
          }}
          on:click={(evt) => {
            onOpenReminder(reminder, evt);
          }}
        >
          <span class="reminder-time">
            {timeToString(reminder.time)}
          </span>
          <div class="reminder-title-container reminder-plugin-list-title-row">
            {#if reminder.isNote()}
              <span class="reminder-note-icon" aria-label={t("Note reminder")}
                ><IconText icon="file-text" /></span
              >
            {/if}
            <span class="reminder-title reminder-plugin-list-title">
              <Markdown markdown={reminder.title} sourcePath={reminder.file} />
            </span>
            <span class="reminder-file reminder-plugin-list-origin">
              {listOrigin(reminder)}
            </span>
          </div>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .reminder-note-icon {
    display: inline-flex;
    flex-shrink: 0;
    margin-right: 0.25rem;
    color: var(--text-faint);
    --icon-size: 13px;
  }

  button {
    background-color: transparent;
    box-shadow: none;
    justify-content: flex-start;
    gap: 0.3rem;
    display: inline-flex;
  }

  .reminder-group {
    margin-bottom: 1rem;
    font-size: 13px;
    color: var(--text-muted);
  }
  .reminder-list-item {
    padding: 3px;
    width: 100%;
  }
  .reminder-list-item:hover {
    color: var(--text-normal);
    background-color: var(--background-modifier-hover);
  }
  .reminder-time {
    display: inline-block;
    font-size: 14px;
    font-family: var(--font-monospace);
  }
  .reminder-title-container {
    display: inline-flex;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex-grow: 1;
    justify-content: flex-start;
    align-items: center;
  }
  .reminder-title {
    /* The title keeps at least half of the row: without this a long origin
       squeezes it down to a few letters in a narrow list. */
    min-width: 50%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex-grow: 1;
    text-align: left;
  }
  .reminder-file {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    color: var(--text-faint);
  }
  .no-reminders {
    font-style: italic;
  }
  .no-reminders:hover {
    color: var(--text-muted);
    background-color: transparent;
  }
</style>
