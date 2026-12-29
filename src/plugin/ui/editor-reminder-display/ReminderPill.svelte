<script lang="typescript">
  import { createEventDispatcher } from "svelte";

  export let label: string;
  export let title: string;

  const dispatch = createEventDispatcher<{ activate: void }>();

  function handleActivate(e: Event) {
    e.preventDefault();
    e.stopPropagation();
    dispatch("activate");
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      dispatch("activate");
    }
  }
</script>

<span
  class="reminder-pill"
  role="button"
  tabindex="0"
  {title}
  on:click={handleActivate}
  on:keydown={handleKeydown}
  on:mousedown|preventDefault|stopPropagation
>
  {label}
</span>

<style>
  /*
   * Has to stay a plain inline box. Obsidian (or a theme) strikes a finished
   * task through by putting `text-decoration` on the whole line, and CSS does
   * not carry that line into atomic inlines such as inline-flex and
   * inline-block, which left the date without it (#473).
   */
  .reminder-pill {
    background: var(--tag-background);
    border: 1px solid var(--tag-border-color);
    color: var(--text-normal);
    border-radius: calc(var(--radius-s) + 4px);
    padding: 0.15em 6px;
    display: inline;
    white-space: nowrap;
    font-size: 0.95em;
    cursor: pointer;
    user-select: none;
  }

  .reminder-pill:hover,
  .reminder-pill:focus {
    outline: 2px solid var(--interactive-accent);
    outline-offset: 1px;
  }
</style>
