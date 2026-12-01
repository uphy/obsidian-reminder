<script lang="typescript">
  import { t } from "i18n";
  import { isValidRecurrence } from "model/format/recurrence";
  import { pickInitialProperty } from "model/note/property-format";
  import type { PropertyReminderState } from "model/note/property-format";
  import type { Reminders } from "model/reminder";
  import type { DateTime, Later } from "model/time";
  import DateTimeChooser from "./DateTimeChooser.svelte";

  export let noteName: string;
  // The managed properties, the only ones this dialog writes to.
  export let properties: Array<string>;
  // What the note holds for each of them, read when the dialog opened.
  export let states: Record<string, PropertyReminderState>;
  export let reminders: Reminders;
  export let laters: Array<Later>;
  export let timeStep = 15;
  export let weekStart = 0;
  export let onSave: (
    property: string,
    edit: { time: DateTime; title: string; repeat: string },
  ) => void;
  export let onDone: (property: string) => void;
  export let onRemindAgain: (property: string) => void;
  export let onRemove: (property: string) => void;

  let property = pickInitialProperty(properties, states) ?? "";
  let title = "";
  let repeat = "";
  let loadedProperty: string | undefined = undefined;

  // Load the title of the selected property (on open and on switching).
  $: if (property !== loadedProperty) {
    loadedProperty = property;
    title = states[property]?.title ?? "";
    repeat = states[property]?.repeat ?? "";
  }

  // Checked as the user types: a rule that can't be read would otherwise
  // only show up when "Done" fails to bring the reminder back.
  $: repeatInvalid = repeat.trim() !== "" && !isValidRecurrence(repeat);

  $: state = states[property];
  $: existing = state?.time ?? undefined;
  // One string per state with the time inside, so that a translation
  // decides what goes between the label and the time.
  $: status =
    existing == null
      ? ""
      : state?.done
        ? t("Done: {time}", { time: existing.toString() })
        : state?.pending
          ? t("Scheduled: {time}", { time: existing.toString() })
          : t("Not shown (before the cut-off): {time}", {
              time: existing.toString(),
            });
</script>

<div class="note-reminder-editor">
  <div class="note-reminder-heading">
    {t("Reminder for {note}", { note: noteName })}
  </div>
  {#if existing}
    <div class="note-reminder-status" class:is-inactive={!state?.pending}>
      {status}
    </div>
  {/if}
  <div class="note-reminder-fields">
    {#if properties.length > 1}
      <label>
        <span>{t("Property")}</span>
        <select class="dropdown" bind:value={property}>
          {#each properties as p (p)}
            <option value={p}>{p}</option>
          {/each}
        </select>
      </label>
    {/if}
    {#if state?.foreignValue == null}
      <label>
        <span>{t("Title")}</span>
        <input type="text" bind:value={title} placeholder={noteName} />
      </label>
      <label>
        <span>{t("Repeat")}</span>
        <input
          type="text"
          bind:value={repeat}
          placeholder={t("Does not repeat")}
          aria-invalid={repeatInvalid}
        />
      </label>
      {#if repeatInvalid}
        <div class="note-reminder-error">
          {t(
            'This rule is not understood. Examples: "every day", "every week on Monday", "every month".',
          )}
        </div>
      {/if}
    {/if}
  </div>
  {#if state?.foreignValue != null}
    <div class="note-reminder-error">
      {t(
        '"{property}" holds "{value}", which is not a date. Change it in the note\'s properties before setting a reminder here.',
        { property, value: state.foreignValue },
      )}
    </div>
  {:else}
    <!-- Re-created per property: the chooser and its time list read the
         initial time only once. The time has a checkbox: a new reminder
         starts with it on, so pressing OK saves the time that is shown
         (the Reminder time), and an existing value starts in its own
         shape. -->
    {#key property}
      <div class="note-reminder-chooser">
        <DateTimeChooser
          {reminders}
          {laters}
          {timeStep}
          {weekStart}
          initialTime={existing}
          timeToggle
          initialTimeSelected={existing == null ? true : existing.hasTimePart}
          onSelect={(time) => {
            // Stay open on a rule that can't be read, so it can be fixed.
            if (!repeatInvalid) {
              onSave(property, { time, title, repeat });
            }
          }}
        />
      </div>
    {/key}
  {/if}
  {#if existing}
    <div class="note-reminder-actions">
      <button class="note-reminder-remove" on:click={() => onRemove(property)}>
        {t("Remove reminder")}
      </button>
      {#if state?.pending}
        <button on:click={() => onDone(property)}>{t("Mark as Done")}</button>
      {:else if state?.done}
        <button on:click={() => onRemindAgain(property)}>
          {t("Remind again")}
        </button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .note-reminder-editor {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    /* About the calendar's width, for the state without a calendar (a
       value that is not a date), where only text is left to size by. */
    min-width: 16.5rem;
  }
  /* The dialog is as wide as the calendar. Text must not widen it: a long
     note name or an error message would otherwise stretch the dialog and
     leave the calendar floating in the middle. With no width of its own,
     the text takes the width the calendar gives the dialog. */
  .note-reminder-heading,
  .note-reminder-status,
  .note-reminder-error {
    width: 0;
    min-width: 100%;
  }
  .note-reminder-heading {
    font-weight: var(--font-semibold);
    padding-right: 1.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note-reminder-status {
    color: var(--text-accent);
    font-size: var(--font-ui-small);
  }
  .note-reminder-status.is-inactive {
    color: var(--text-faint);
  }
  .note-reminder-fields {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  label > span {
    flex: 0 0 4.5rem;
    color: var(--text-muted);
    font-size: var(--font-ui-small);
  }
  label > input,
  label > select {
    flex: 1;
    min-width: 0;
  }
  /* The chooser sizes to its calendar. In a dialog wider than that (a phone
     or tablet, where the dialog fills the screen) it sits in the middle. */
  .note-reminder-chooser {
    display: flex;
    justify-content: center;
    /* The chooser carries the z-index of the popup it also is. Kept to
       itself here, or it would paint over the sticky actions below. */
    isolation: isolate;
  }
  .note-reminder-error {
    color: var(--text-error);
    font-size: var(--font-ui-smaller);
  }
  .note-reminder-actions {
    display: flex;
    gap: 0.5rem;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
  }
  /* On a phone or tablet the dialog fills the screen and its content
     scrolls: the calendar and the day's reminder list are taller than the
     dialog. The actions stay in view there. */
  :global(.is-mobile) .note-reminder-actions {
    position: sticky;
    bottom: 0;
    padding: 0.5rem 0;
    background-color: var(--modal-background, var(--background-primary));
    border-top: 1px solid var(--background-modifier-border);
    z-index: 1;
  }
  /* The close button is larger there. */
  :global(.is-mobile) .note-reminder-heading {
    padding-right: 2.5rem;
  }
  .note-reminder-remove {
    padding: 0;
    color: var(--text-error);
    background-color: transparent;
    border: none;
    box-shadow: none;
    cursor: pointer;
    font-size: var(--font-ui-small);
  }
  .note-reminder-remove:hover {
    text-decoration: underline;
  }
</style>
