/**
 * Owns the `Component` that one rendering of a reminder title belongs to
 * (see `Markdown.svelte`).
 *
 * `MarkdownRenderer.render()` attaches whatever the markdown loads — an
 * embedded note or block, and the event handlers it registers — to the
 * component it is given, and only unloads them when that component unloads.
 * Passing the plugin itself would keep every embed the title ever rendered
 * alive until the plugin is disabled, and a title is rendered again on every
 * update. So each rendering gets a component of its own, added as a child of
 * the plugin (so disabling the plugin still unloads it) and removed — which
 * unloads it — when the title renders again or goes away.
 */

/** The part of Obsidian's `Component` used here. */
export interface ChildComponentHost<C> {
  addChild(child: C): C;
  removeChild(child: C): C;
}

export class RenderScope<C> {
  private current: C | null = null;

  constructor(
    private readonly host: ChildComponentHost<C>,
    private readonly create: () => C,
  ) {}

  /**
   * Releases the previous rendering's component and returns a new one,
   * already added to the host, for the next rendering.
   */
  next(): C {
    this.dispose();
    const component = this.create();
    this.host.addChild(component);
    this.current = component;
    return component;
  }

  /** Releases the current rendering's component, if any. */
  dispose(): void {
    if (this.current != null) {
      this.host.removeChild(this.current);
      this.current = null;
    }
  }
}
