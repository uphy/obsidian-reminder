import {
  type MarkdownLinkOpener,
  handleMarkdownLinkClick,
  markdownLinkTarget,
  tagSearchQuery,
} from "./markdown-link";

// Parsed rather than built through `innerHTML` or `createElement`, which the
// lint rules turn into Obsidian's `createSpan()`/`createEl()` — helpers jsdom
// doesn't have.
function element(html: string): HTMLElement {
  const el = new DOMParser().parseFromString(html, "text/html").body
    .firstElementChild as HTMLElement;
  document.body.appendChild(el);
  return el;
}

// The markup `MarkdownRenderer` produces for `Call [[Alice|her]] about #work/q4`.
function renderedTitle(): HTMLElement {
  return element(
    '<span class="reminder-markdown"><p>Call <a data-href="Alice" href="Alice" class="internal-link" target="_blank" rel="noopener nofollow">her</a>' +
      ' about <a href="#work/q4" class="tag" target="_blank" rel="noopener nofollow">#work/q4</a>' +
      ' <a href="https://example.com" class="external-link">site</a></p></span>',
  );
}

function anchor(root: HTMLElement, selector: string): HTMLElement {
  return root.querySelector<HTMLElement>(selector)!;
}

function recordingOpener(): MarkdownLinkOpener & {
  calls: Array<string>;
} {
  const calls: Array<string> = [];
  return {
    calls,
    openNote: (linktext) => calls.push(`note:${linktext}`),
    search: (query) => calls.push(`search:${query}`),
  };
}

function click(
  el: HTMLElement,
  root: HTMLElement,
  opener: MarkdownLinkOpener,
  init: MouseEventInit = {},
): { handled: boolean; evt: MouseEvent } {
  const evt = new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  let handled = false;
  root.addEventListener(
    "click",
    (e) => {
      handled = handleMarkdownLinkClick(e, root, opener);
    },
    { once: true },
  );
  el.dispatchEvent(evt);
  return { handled, evt };
}

afterEach((): void => {
  document.body.replaceChildren();
});

describe("markdownLinkTarget()", (): void => {
  test("an internal link points at its link text, not its display text", (): void => {
    const root = renderedTitle();
    expect(markdownLinkTarget(anchor(root, ".internal-link"), root)).toEqual({
      kind: "note",
      linktext: "Alice",
    });
  });

  test("a click on an element inside the link still finds the link", (): void => {
    const root = element(
      '<span><a data-href="Alice" href="Alice" class="internal-link"><strong>her</strong></a></span>',
    );
    expect(markdownLinkTarget(anchor(root, "strong"), root)).toEqual({
      kind: "note",
      linktext: "Alice",
    });
  });

  test("a tag points at the tag including nested parts", (): void => {
    const root = renderedTitle();
    expect(markdownLinkTarget(anchor(root, ".tag"), root)).toEqual({
      kind: "tag",
      tag: "#work/q4",
    });
  });

  test("plain text is no link", (): void => {
    const root = renderedTitle();
    expect(markdownLinkTarget(anchor(root, "p"), root)).toBeNull();
  });

  test("an external link is some other anchor", (): void => {
    const root = renderedTitle();
    expect(markdownLinkTarget(anchor(root, ".external-link"), root)).toEqual({
      kind: "other",
    });
  });

  test("a link rendered in another window is found", (): void => {
    // A popout window has its own `Element`, so its nodes fail an
    // `instanceof Element` check made in the main window.
    const frame = element("<iframe></iframe>") as HTMLIFrameElement;
    const frameWindow = frame.contentWindow as Window & typeof window;
    const root = new frameWindow.DOMParser().parseFromString(
      '<span><a data-href="Alice" class="internal-link">Alice</a></span>',
      "text/html",
    ).body.firstElementChild!;
    expect(frameWindow.Element).not.toBe(Element);
    expect(markdownLinkTarget(root.firstElementChild, root)).toEqual({
      kind: "note",
      linktext: "Alice",
    });
  });

  test("an anchor outside the rendered title is ignored", (): void => {
    const outer = element(
      '<a data-href="Outer" class="internal-link"><span>Plain text</span></a>',
    );
    const root = anchor(outer, "span");
    expect(markdownLinkTarget(root, root)).toBeNull();
  });
});

describe("tagSearchQuery()", (): void => {
  test("searches for the tag the way Obsidian does", (): void => {
    expect(tagSearchQuery("#work/q4")).toBe("tag:#work/q4");
    expect(tagSearchQuery("work")).toBe("tag:#work");
  });
});

describe("handleMarkdownLinkClick()", (): void => {
  test("opens the linked note and keeps the click from the browser and the row", (): void => {
    const root = renderedTitle();
    let rowClicked = false;
    document.body.addEventListener("click", () => {
      rowClicked = true;
    });
    const opener = recordingOpener();
    const { handled, evt } = click(
      anchor(root, ".internal-link"),
      root,
      opener,
    );
    expect(handled).toBe(true);
    expect(opener.calls).toEqual(["note:Alice"]);
    expect(evt.defaultPrevented).toBe(true);
    expect(rowClicked).toBe(false);
  });

  test("opens the search for a clicked tag", (): void => {
    const root = renderedTitle();
    const opener = recordingOpener();
    const { handled, evt } = click(anchor(root, ".tag"), root, opener);
    expect(handled).toBe(true);
    expect(opener.calls).toEqual(["search:tag:#work/q4"]);
    expect(evt.defaultPrevented).toBe(true);
  });

  test("passes the click on so the opener can read the modifier keys", (): void => {
    const root = renderedTitle();
    const events: Array<MouseEvent> = [];
    const opener: MarkdownLinkOpener = {
      openNote: (_linktext, evt) => events.push(evt),
      search: () => {},
    };
    click(anchor(root, ".internal-link"), root, opener, { ctrlKey: true });
    expect(events).toHaveLength(1);
    expect(events[0]!.ctrlKey).toBe(true);
  });

  test("a middle click opens the link too", (): void => {
    const root = renderedTitle();
    const opener = recordingOpener();
    const { handled } = click(anchor(root, ".internal-link"), root, opener, {
      button: 1,
    });
    expect(handled).toBe(true);
    expect(opener.calls).toEqual(["note:Alice"]);
  });

  test("a right click is left to the default handling", (): void => {
    const root = renderedTitle();
    const opener = recordingOpener();
    const { handled, evt } = click(
      anchor(root, ".internal-link"),
      root,
      opener,
      {
        button: 2,
      },
    );
    expect(handled).toBe(false);
    expect(opener.calls).toEqual([]);
    expect(evt.defaultPrevented).toBe(false);
  });

  test("a click on plain text reaches the row", (): void => {
    const root = renderedTitle();
    let rowClicked = false;
    document.body.addEventListener("click", () => {
      rowClicked = true;
    });
    const opener = recordingOpener();
    const { handled, evt } = click(anchor(root, "p"), root, opener);
    expect(handled).toBe(false);
    expect(opener.calls).toEqual([]);
    expect(evt.defaultPrevented).toBe(false);
    expect(rowClicked).toBe(true);
  });

  test("an external link keeps its default action but doesn't reach the row", (): void => {
    const root = renderedTitle();
    let rowClicked = false;
    document.body.addEventListener("click", () => {
      rowClicked = true;
    });
    const opener = recordingOpener();
    const { handled, evt } = click(
      anchor(root, ".external-link"),
      root,
      opener,
    );
    expect(handled).toBe(false);
    expect(opener.calls).toEqual([]);
    expect(evt.defaultPrevented).toBe(false);
    expect(rowClicked).toBe(false);
  });
});
