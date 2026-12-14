/**
 * Where a popup anchored to a line of text goes, kept clear of that line.
 *
 * Used by the inline date/time chooser (`plugin/ui/cm6-datetime-chooser.ts`).
 * Kept free of the DOM so the geometry can be unit-tested.
 */

/** Which side of the anchored line the popup sits on. */
export type PopupSide = "below" | "above";

export interface PopupPlacementInput {
  /** The anchored line, in viewport coordinates. */
  anchor: { top: number; bottom: number; left: number };
  /** The popup's natural size: what its content takes without a limit. */
  size: { width: number; height: number };
  viewport: { width: number; height: number };
  /** Minimum gap between the popup and the viewport edges. */
  margin: number;
  /**
   * The side the popup is on now, when it is already shown. It stays there
   * as long as it still fits, so a popup whose content shrinks or grows (the
   * chooser switching between the calendar and the quick picks) stays next
   * to the line instead of jumping to the other side.
   */
  currentSide?: PopupSide;
}

export interface PopupPlacement {
  top: number;
  left: number;
  side: PopupSide;
  /**
   * Set when the popup fits on neither side: the height it is limited to
   * (the content scrolls), so that it does not cover the line.
   */
  maxHeight?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Places the popup right below the line, or right above it when it does not
 * fit below. When it fits on neither side, it goes on the side with more room
 * and is limited to that room, rather than being pushed over the line.
 */
export function placePopup(input: PopupPlacementInput): PopupPlacement {
  const { anchor, size, viewport, margin, currentSide } = input;
  // The room is measured from the line clamped into the viewport: a line the
  // editor scrolled out of it would otherwise leave more room on one side
  // than the viewport has, and a popup sized to it would run past the edge.
  const edgeMax = Math.max(viewport.height - margin, margin);
  const room: Record<PopupSide, number> = {
    below: viewport.height - margin - clamp(anchor.bottom, margin, edgeMax),
    above: clamp(anchor.top, margin, edgeMax) - margin,
  };
  const order: Array<PopupSide> =
    currentSide === "above" ? ["above", "below"] : ["below", "above"];

  let side = order.find((s) => size.height <= room[s]);
  let maxHeight: number | undefined;
  if (side === undefined) {
    side = room.below >= room.above ? "below" : "above";
    maxHeight = Math.max(room[side], 0);
  }
  const height = maxHeight ?? size.height;

  // The clamp only matters when the line itself is out of the viewport (the
  // editor scrolled it away): the popup then stays at the nearest edge.
  const top = clamp(
    side === "below" ? anchor.bottom : anchor.top - height,
    margin,
    Math.max(viewport.height - height - margin, margin),
  );
  const left = clamp(
    anchor.left,
    margin,
    Math.max(viewport.width - size.width - margin, margin),
  );
  return maxHeight === undefined
    ? { top, left, side }
    : { top, left, side, maxHeight };
}
