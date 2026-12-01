/**
 * Clicks on the links and tags inside a reminder title rendered by
 * `Markdown.svelte` (the reminder list and the reminder popup).
 *
 * `MarkdownRenderer` draws `[[link]]` as `a.internal-link` and `#tag` as
 * `a.tag`, but Obsidian only follows those inside its own note views. Outside
 * them nothing handles the click, so the browser follows the anchor's `href`
 * and the operating system is asked to open an `app://obsidian.md/...` URL.
 */

/** What a click on a rendered reminder title points at. */
export type MarkdownLinkTarget =
  | { kind: "note"; linktext: string }
  | { kind: "tag"; tag: string }
  /** Any other anchor, e.g. an external link, which the browser follows. */
  | { kind: "other" };

/** How a link or a tag is opened; the Obsidian calls behind it. */
export interface MarkdownLinkOpener {
  /** `evt` decides whether the note opens in a new tab. */
  openNote(linktext: string, evt: MouseEvent): void;
  /** `query` is a search query, e.g. `tag:#project`. */
  search(query: string): void;
}

/**
 * The link or tag the click landed on, or null when it landed outside any
 * anchor in the title (then the click is left to the surrounding element). Only anchors
 * inside `root` count, so a title rendered inside a link-like parent doesn't
 * pick the parent up.
 */
export function markdownLinkTarget(
  target: EventTarget | null,
  root: Element,
): MarkdownLinkTarget | null {
  const anchor = anchorIn(target, root);
  if (anchor == null) {
    return null;
  }
  if (anchor.classList.contains("internal-link")) {
    const linktext =
      anchor.getAttribute("data-href") ?? anchor.getAttribute("href");
    return linktext ? { kind: "note", linktext } : null;
  }
  if (anchor.classList.contains("tag")) {
    const href = anchor.getAttribute("href");
    const tag = href?.startsWith("#") ? href : anchor.textContent?.trim();
    return tag ? { kind: "tag", tag } : null;
  }
  return { kind: "other" };
}

/** The anchor inside `root` that `target` is in, if any. */
function anchorIn(target: EventTarget | null, root: Element): Element | null {
  // Not `instanceof Element`: in a popout window the nodes belong to that
  // window, whose `Element` is a different object from this one's.
  if (target == null || typeof (target as Element).closest !== "function") {
    return null;
  }
  const anchor = (target as Element).closest("a");
  return anchor != null && root.contains(anchor) ? anchor : null;
}

/** The search query Obsidian itself uses when a tag is clicked. */
export function tagSearchQuery(tag: string): string {
  return `tag:${tag.startsWith("#") ? tag : `#${tag}`}`;
}

/**
 * Opens the link or tag the click landed on. Returns whether it did; when it
 * did, the click's default action (following the `href`) is prevented and the
 * click doesn't reach the parent, so clicking a link in a list row doesn't
 * also open the reminder's own note.
 *
 * Any other anchor, such as an external link, keeps its default action, so
 * Obsidian still opens it in the browser, but the click doesn't reach the
 * parent either. It returns false then, since nothing was opened here.
 *
 * Handles a left click and a middle click (`auxclick` with button 1, which
 * `Keymap.isModEvent()` reads as "new tab"); other buttons are ignored.
 */
export function handleMarkdownLinkClick(
  evt: MouseEvent,
  root: Element,
  opener: MarkdownLinkOpener,
): boolean {
  if (evt.button !== 0 && evt.button !== 1) {
    return false;
  }
  const target = markdownLinkTarget(evt.target, root);
  if (target == null) {
    return false;
  }
  evt.stopPropagation();
  if (target.kind === "other") {
    return false;
  }
  evt.preventDefault();
  if (target.kind === "note") {
    opener.openNote(target.linktext, evt);
  } else {
    opener.search(tagSearchQuery(target.tag));
  }
  return true;
}

/**
 * The ID the rendered titles' link previews are registered under with the
 * Page preview core plugin (`Plugin.registerHoverLinkSource()`), which lists
 * it in its settings so the preview can be set to need the Mod key.
 */
export const HOVER_LINK_SOURCE = "obsidian-reminder-plugin";

/**
 * The class added to a page preview opened from a rendered title, so it can
 * be raised above the reminder modal, which would otherwise cover it.
 */
export const HOVER_POPOVER_CLASS = "reminder-hover-popover";

/** The part of Obsidian's `HoverPopover` used here. */
export interface HoverPopoverLike {
  hoverEl: HTMLElement;
}

/** Obsidian's `HoverParent`: owns the preview opened for a title. */
export interface HoverParentLike {
  hoverPopover: HoverPopoverLike | null;
}

/**
 * A `HoverParent` for one rendered title. Obsidian sets `hoverPopover` when
 * it opens a preview for a link in the title; that preview gets
 * `HOVER_POPOVER_CLASS`.
 */
export function createHoverParent(): HoverParentLike {
  let popover: HoverPopoverLike | null = null;
  return {
    get hoverPopover() {
      return popover;
    },
    set hoverPopover(value) {
      popover = value;
      value?.hoverEl.classList.add(HOVER_POPOVER_CLASS);
    },
  };
}

/**
 * The payload of the workspace's `hover-link` event, which the Page preview
 * core plugin listens to.
 */
export interface HoverLinkEvent {
  event: MouseEvent;
  source: string;
  hoverParent: HoverParentLike;
  targetEl: HTMLElement;
  linktext: string;
  sourcePath: string;
}

/**
 * The `hover-link` event to trigger for a `mouseover` in a rendered title, or
 * null when the pointer isn't over an internal link. Like a note's reading
 * view, only `[[links]]` get a preview, not tags or external links. Links
 * inside an embed are left to the embed, which previews them itself.
 */
export function markdownLinkHover(
  evt: MouseEvent,
  root: Element,
  sourcePath: string,
  hoverParent: HoverParentLike,
): HoverLinkEvent | null {
  const target = markdownLinkTarget(evt.target, root);
  if (target?.kind !== "note") {
    return null;
  }
  const anchor = anchorIn(evt.target, root) as HTMLElement;
  // An embed (`![[note#^block]]`) is rendered by Obsidian as a note view of
  // its own, which already triggers `hover-link` for the links inside it.
  // Triggering it again here would open a second preview for the same link.
  const embed = anchor.closest(".markdown-embed");
  if (embed != null && root.contains(embed)) {
    return null;
  }
  return {
    event: evt,
    source: HOVER_LINK_SOURCE,
    hoverParent,
    targetEl: anchor,
    linktext: target.linktext,
    sourcePath,
  };
}
