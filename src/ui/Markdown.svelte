<script lang="typescript">
  import { Component, Keymap, MarkdownRenderer } from "obsidian";
  import { afterUpdate, onDestroy } from "svelte";
  import {
    type MarkdownLinkOpener,
    createHoverParent,
    handleMarkdownLinkClick,
    markdownLinkHover,
  } from "./markdown-link";
  import { RenderScope } from "./render-scope";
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

  // `render()` rather than the deprecated `renderMarkdown()`: only `render()`
  // loads embeds such as `![[note#^block]]`, which `renderMarkdown()` leaves
  // as an empty placeholder showing the link text.
  const scope = new RenderScope<Component>(
    window.app.plugins.plugins["obsidian-reminder-plugin"],
    () => new Component(),
  );
  onDestroy(() => scope.dispose());

  afterUpdate(() => {
    span.empty();
    void MarkdownRenderer.render(
      window.app,
      markdown,
      span,
      sourcePath,
      scope.next(),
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
  /* An embed such as `![[note#^block]]` is drawn as a block with a border and
     padding, as in a note. In a reminder title it reads as part of the title,
     so its text flows on the title's line, in the title's font, instead.
     Other blocks the embedded note may hold (headings, lists, images) keep
     their own layout. */
  .reminder-markdown :global(.markdown-embed),
  .reminder-markdown :global(.markdown-embed .markdown-embed-content),
  .reminder-markdown :global(.markdown-embed .markdown-preview-view),
  .reminder-markdown :global(.markdown-embed .markdown-preview-view > p) {
    display: inline;
    margin: 0;
    padding: 0;
    border: none;
    /* A note's text size, which would be smaller than the popup's heading. */
    font-size: inherit;
    font-weight: inherit;
  }
  .reminder-markdown :global(.markdown-embed .markdown-embed-title:empty) {
    display: none;
  }
  /* A preview opened from the reminder modal or a toast would be drawn under
     it, since popovers sit on a lower layer than modals and the toast
     container sits on the notice layer, the highest of the three. Popovers
     are children of the document body, hence global. */
  :global(.hover-popover.reminder-hover-popover),
  /* A link inside an embed is previewed by the embed itself (see
     `markdownLinkHover()`), so its preview doesn't get the class above.
     Raise every preview instead while the modal or a toast shows a title
     with an embed. */
  :global(
      body:has(.modal-container .reminder-markdown .markdown-embed)
        > .hover-popover
    ),
  :global(
      body:has(.reminder-toast-card .reminder-markdown .markdown-embed)
        > .hover-popover
    ) {
    z-index: calc(var(--layer-notice) + 1);
  }
</style>
