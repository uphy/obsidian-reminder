<script lang="typescript">
  import { Keymap, MarkdownRenderer } from "obsidian";
  import { afterUpdate } from "svelte";
  import {
    type MarkdownLinkOpener,
    createHoverParent,
    handleMarkdownLinkClick,
    markdownLinkHover,
  } from "./markdown-link";
  export let sourcePath: string;
  export let markdown: string;
  // Called after a link or a tag in the markdown was opened, so a popup can
  // get out of the way of the note or the search it opened.
  export let onLinkOpened: () => void = () => {};
  let span: HTMLElement;

  // Links and tags rendered here are not inside a note view, so Obsidian
  // doesn't follow them; see `markdown-link.ts`.
  const opener: MarkdownLinkOpener = {
    openNote: (linktext, evt) => {
      void window.app.workspace.openLinkText(
        linktext,
        sourcePath,
        Keymap.isModEvent(evt),
      );
    },
    search: (query) => {
      window.app.internalPlugins
        .getPluginById("global-search")
        ?.instance?.openGlobalSearch?.(query);
    },
  };

  function onClick(evt: MouseEvent) {
    if (handleMarkdownLinkClick(evt, span, opener)) {
      onLinkOpened();
    }
  }

  // Hovering a link shows the Page preview core plugin's preview, as it does
  // in a note's reading view.
  const hoverParent = createHoverParent();
  function onMouseOver(evt: MouseEvent) {
    const hover = markdownLinkHover(evt, span, sourcePath, hoverParent);
    if (hover != null) {
      window.app.workspace.trigger("hover-link", hover);
    }
  }

  afterUpdate(() => {
    span.empty();
    MarkdownRenderer.renderMarkdown(
      markdown,
      span,
      sourcePath,
      window.app.plugins.plugins["obsidian-reminder-plugin"],
    );
    span.childNodes.forEach((n) => {
      if (n instanceof HTMLElement) {
        n.style.display = "inline";
      }
    });
  });
</script>

<span>
  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions a11y-mouse-events-have-key-events -->
  <span
    class="reminder-markdown"
    bind:this={span}
    on:click={onClick}
    on:auxclick={onClick}
    on:mouseover={onMouseOver}
  ></span>
</span>

<style>
  /* A preview opened from the reminder modal or a toast would be drawn under
     it, since popovers sit on a lower layer than modals and the toast
     container sits on the notice layer, the highest of the three. Popovers
     are children of the document body, hence global. */
  :global(.hover-popover.reminder-hover-popover) {
    z-index: calc(var(--layer-notice) + 1);
  }
</style>
