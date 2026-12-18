import "./cm6-datetime-chooser.css";
import type { EditorView } from "@codemirror/view";
import type { Reminders } from "model/reminder";
import type { DateTime, Later } from "model/time";
import { moment } from "model/moment";
import DateTimeChooser from "ui/DateTimeChooser.svelte";
import { type PopupSide, placePopup } from "ui/popup-placement";
import { ExclusivePopup } from "./exclusive-popup";

/**
 * Inline date/time chooser popup for the CodeMirror 6 (Live Preview) editor.
 *
 * This mirrors the CM5-era `DateTimeChooserView` (./datetime-chooser.ts):
 * a `position: fixed` div holding `ui/DateTimeChooser.svelte`, positioned
 * near the cursor. The main differences are:
 * - Positioning uses CM6's `EditorView.coordsAtPos()` instead of CM5's
 *   `charCoords()`. `coordsAtPos()` already returns viewport-relative
 *   coordinates, so no offset against the body's bounding rect is
 *   needed.
 * - Keyboard interaction (arrow keys / Enter inside the calendar and time
 *   picker) is handled by giving the popup real DOM focus, which is picked
 *   up by the existing `on:keydown` handlers in Calendar.svelte and
 *   TimePicker.svelte. Escape and clicking outside the popup close it here.
 * - Focus is returned to the editor when the popup closes, so typing can
 *   continue seamlessly whether the user picked a date/time or cancelled.
 */
/** Minimum gap between the popup and the viewport edges. */
const VIEWPORT_MARGIN = 8;

/**
 * The chooser popup that is open, in any editor and window. Showing one
 * closes the one already open: running "Show calendar popup" again while a
 * popup was open used to stack a second one on top, and Escape then closed
 * only the one with focus.
 */
const openPopup = new ExclusivePopup<CM6DateTimeChooserPopup>();

export class CM6DateTimeChooserPopup {
  private view: HTMLElement;
  private dateTimeChooser?: DateTimeChooser;
  private resultResolve?: (result: DateTime) => void;
  private resultReject?: () => void;
  // The document position the popup is anchored to (right after the trigger).
  private anchorPos = 0;
  // The side of the line the popup is on, once placed (see placePopup()).
  private side?: PopupSide;
  // The popup is placed again whenever its content changes size: the
  // chooser switching between the calendar and the quick picks, or another
  // day's reminder list. Without it the popup kept the top it was given for
  // the first content, so a popup placed above the line was left floating
  // away from it once the content shrank. Those changes are the chooser's
  // own updates, reported by its `onLayoutChange` before they are painted.
  // This observer catches the rest (e.g. a title's Markdown rendered later)
  // on the next frame: placing it inside the observer's callback would
  // resize the observed element there, which the browser reports as a
  // "ResizeObserver loop" error.
  private resizeObserver?: ResizeObserver;
  private repositionFrame?: number;

  private onDocumentMouseDown = (event: MouseEvent): void => {
    if (!this.view.contains(event.target as Node)) {
      this.cancel();
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.cancel();
    }
  };

  // Follow editor scrolling (and window resizes) so the fixed-position popup
  // stays anchored to the trigger's text position. Reading the layout via
  // coordsAtPos() is fine here: the restriction only applies inside the CM6
  // update cycle.
  private onReposition = (): void => {
    this.position(this.anchorPos);
  };

  /** The document and window of the editor's own window (main or popout). */
  private get doc(): Document {
    return this.editorView.dom.doc;
  }

  private get win(): Window {
    return this.editorView.dom.win;
  }

  constructor(
    private editorView: EditorView,
    private reminders: Reminders,
    private laters: Array<Later>,
    private timeStep: number,
    private weekStart: number,
  ) {
    // Created in, and later attached to, the editor's own document: in a
    // popout window that is not the global `document`, and a popup attached
    // to the main window's body would show up in the wrong window. It stays
    // detached until show().
    this.view = editorView.dom.doc.body.createDiv("date-time-chooser-popup");
    this.view.detach();
  }

  /** Show the popup near the given document position and wait for a result. */
  show(pos: number): Promise<DateTime> {
    this.anchorPos = pos;
    // Closes the popup already open, before this one takes the focus: the
    // closing one hands the focus back to its editor.
    openPopup.open(this);

    // Attach the container to the DOM before mounting the Svelte component:
    // Calendar.svelte's onMount reads `table.clientWidth` to size the footer
    // slot, which is 0 while the container is detached (that would collapse
    // the reminder list in the footer to zero width). Positioning in turn
    // needs the popup's own size, known only after mounting — so keep it
    // invisible until it has been measured and placed, to avoid a visible
    // jump.
    this.view.addClass("is-measuring");
    this.doc.body.appendChild(this.view);
    this.dateTimeChooser = new DateTimeChooser({
      target: this.view,
      props: {
        onSelect: (time: DateTime) => {
          this.setResult(time);
          this.hide();
        },
        reminders: this.reminders,
        laters: this.laters,
        timeStep: this.timeStep,
        weekStart: this.weekStart,
        date: moment(),
        onLayoutChange: this.onReposition,
      },
    });
    this.position(pos);
    this.view.removeClass("is-measuring");
    const content = this.view.firstElementChild;
    if (content != null) {
      // The editor's own window's constructor, as for the document above.
      const win = this.win as Window & typeof globalThis;
      this.resizeObserver = new win.ResizeObserver(() => {
        if (this.repositionFrame === undefined) {
          this.repositionFrame = this.win.requestAnimationFrame(() => {
            this.repositionFrame = undefined;
            this.onReposition();
          });
        }
      });
      this.resizeObserver.observe(content);
    }

    this.doc.addEventListener("mousedown", this.onDocumentMouseDown, true);
    this.view.addEventListener("keydown", this.onKeyDown);
    this.editorView.scrollDOM.addEventListener("scroll", this.onReposition, {
      passive: true,
    });
    this.win.addEventListener("resize", this.onReposition, { passive: true });

    // Move real DOM focus into the popup so arrow keys / Enter reach the
    // calendar's own keydown handling (Calendar.svelte).
    this.view.querySelector<HTMLElement>(".reminder-calendar")?.focus();

    return new Promise<DateTime>((resolve, reject) => {
      this.resultResolve = resolve;
      this.resultReject = reject;
    });
  }

  /**
   * Place the popup at the given document position, next to the line and
   * inside the viewport: below the line, or above it when it does not fit
   * below. When it fits on neither side it is limited to the larger one and
   * its content scrolls, so it never covers the line.
   */
  private position(pos: number): void {
    const coords = this.editorView.coordsAtPos(pos);
    const editorRect = this.editorView.dom.getBoundingClientRect();
    // Measured without the max-height an earlier call set, to get the
    // height the content takes when nothing limits it. Nothing overflows
    // during that measurement, so the browser resets the scroll position of
    // a limited popup to the top: it is saved here and put back below, or
    // the list would jump back to its top on every update (hovering a
    // quick pick, focusing the time).
    const lists = Array.from(
      this.view.querySelectorAll<HTMLElement>(".reminder-calendar > .footer"),
    );
    const scrollers = [this.view, ...lists];
    const scrollTops = scrollers.map((el) => el.scrollTop);
    const content = this.view.querySelector<HTMLElement>(":scope > .dtchooser");
    this.view.style.maxHeight = "";
    if (content != null) {
      content.style.minHeight = "";
    }
    const { width, height } = this.view.getBoundingClientRect();
    // Only the day's reminder list may shrink when the popup is limited.
    // The flex rules in cm6-datetime-chooser.css let every box around it
    // shrink too, so without a floor the calendar was squeezed under the
    // time row once the list was gone, instead of the popup scrolling.
    if (content != null) {
      const listsHeight = lists.reduce(
        (sum, el) => sum + el.getBoundingClientRect().height,
        0,
      );
      content.style.minHeight = `${content.getBoundingClientRect().height - listsHeight}px`;
    }
    const placement = placePopup({
      anchor: {
        top: coords?.top ?? editorRect.top,
        bottom: coords?.bottom ?? editorRect.top,
        left: coords?.left ?? editorRect.left,
      },
      size: { width, height },
      viewport: { width: this.win.innerWidth, height: this.win.innerHeight },
      margin: VIEWPORT_MARGIN,
      currentSide: this.side,
    });
    this.side = placement.side;

    this.view.style.top = `${placement.top}px`;
    this.view.style.left = `${placement.left}px`;
    if (placement.maxHeight !== undefined) {
      this.view.style.maxHeight = `${placement.maxHeight}px`;
    }
    scrollers.forEach((el, i) => {
      el.scrollTop = scrollTops[i]!;
    });
  }

  /** Close the popup without producing a result (used for Escape/click-outside/destroy). */
  cancel(): void {
    this.setResult(null);
    this.hide();
  }

  private setResult(result: DateTime | null): void {
    if (this.resultReject == null || this.resultResolve == null) {
      return;
    }
    if (result === null) {
      this.resultReject();
    } else {
      this.resultResolve(result);
    }
    this.resultReject = undefined;
    this.resultResolve = undefined;
  }

  private hide(): void {
    openPopup.release(this);
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    if (this.repositionFrame !== undefined) {
      this.win.cancelAnimationFrame(this.repositionFrame);
      this.repositionFrame = undefined;
    }
    this.doc.removeEventListener("mousedown", this.onDocumentMouseDown, true);
    this.view.removeEventListener("keydown", this.onKeyDown);
    this.editorView.scrollDOM.removeEventListener("scroll", this.onReposition);
    this.win.removeEventListener("resize", this.onReposition);
    // The popup is single-use: destroy the Svelte component along with
    // detaching the container.
    this.dateTimeChooser?.$destroy();
    this.dateTimeChooser = undefined;
    if (this.view.parentNode) {
      this.view.parentNode.removeChild(this.view);
    }
    // Return focus to the editor so typing continues seamlessly.
    this.editorView.focus();
  }
}
