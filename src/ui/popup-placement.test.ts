import { placePopup } from "./popup-placement";
import type { PopupPlacementInput } from "./popup-placement";

const viewport = { width: 1000, height: 1000 };
const margin = 8;

function input(
  anchorTop: number,
  height: number,
  extra: Partial<PopupPlacementInput> = {},
): PopupPlacementInput {
  return {
    anchor: { top: anchorTop, bottom: anchorTop + 20, left: 300 },
    size: { width: 300, height },
    viewport,
    margin,
    ...extra,
  };
}

describe("placePopup()", (): void => {
  test("goes right below the line when it fits there", (): void => {
    expect(placePopup(input(100, 400))).toEqual({
      top: 120,
      left: 300,
      side: "below",
    });
  });

  test("goes right above the line when it fits only there", (): void => {
    // 1000 - 8 - 720 = 272 below, 700 - 8 = 692 above.
    expect(placePopup(input(700, 400))).toEqual({
      top: 300,
      left: 300,
      side: "above",
    });
  });

  test("its bottom follows the line when the content above shrinks", (): void => {
    // The chooser switching from the calendar to the quick picks: the
    // bottom stays on the line instead of leaving a gap under the list.
    const tall = placePopup(input(700, 600));
    const short = placePopup(input(700, 200, { currentSide: tall.side }));
    expect(tall.top + 600).toBe(700);
    expect(short).toEqual({ top: 500, left: 300, side: "above" });
  });

  test("stays above when the shrunk content would fit below too", (): void => {
    // 1000 - 8 - 520 = 472 below: 200 fits there, but the popup was above.
    expect(placePopup(input(500, 200, { currentSide: "above" }))).toEqual({
      top: 300,
      left: 300,
      side: "above",
    });
  });

  test("moves to the other side when the grown content no longer fits", (): void => {
    expect(placePopup(input(100, 700, { currentSide: "above" }))).toEqual({
      top: 120,
      left: 300,
      side: "below",
    });
  });

  test("is limited to the larger side when it fits on neither", (): void => {
    // 1000 - 8 - 620 = 372 below, 600 - 8 = 592 above.
    expect(placePopup(input(600, 1400))).toEqual({
      top: 8,
      left: 300,
      side: "above",
      maxHeight: 592,
    });
    // 1000 - 8 - 320 = 672 below, 300 - 8 = 292 above.
    expect(placePopup(input(300, 1400))).toEqual({
      top: 320,
      left: 300,
      side: "below",
      maxHeight: 672,
    });
  });

  test("a limited popup does not cover the line", (): void => {
    for (const anchorTop of [100, 300, 480, 500, 700, 900]) {
      const p = placePopup(input(anchorTop, 1400));
      const bottom = p.top + p.maxHeight!;
      expect(bottom <= anchorTop || p.top >= anchorTop + 20).toBe(true);
    }
  });

  test("is kept inside the viewport when the line is scrolled out of it", (): void => {
    expect(placePopup(input(-200, 300)).top).toBe(margin);
    expect(placePopup(input(1200, 300)).top).toBe(1000 - 300 - margin);
  });

  test("a limited popup stays inside the viewport when the line is scrolled out of it", (): void => {
    // 1100 fits in neither 1000 - 8 - 8 = 984 nor 0 once the line is
    // clamped into the viewport, so it is limited too.
    for (const anchorTop of [-200, 1200]) {
      for (const height of [1100, 1400]) {
        const p = placePopup(input(anchorTop, height));
        expect(p.maxHeight).toBe(1000 - 2 * margin);
        expect(p.top).toBeGreaterThanOrEqual(margin);
        expect(p.top + p.maxHeight!).toBeLessThanOrEqual(1000 - margin);
      }
    }
  });

  test("is moved left to stay inside the viewport", (): void => {
    const p = placePopup({
      ...input(100, 300),
      anchor: { top: 100, bottom: 120, left: 900 },
    });
    expect(p.left).toBe(1000 - 300 - margin);
  });
});
