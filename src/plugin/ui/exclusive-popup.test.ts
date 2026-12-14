import { type CancelablePopup, ExclusivePopup } from "./exclusive-popup";

class FakePopup implements CancelablePopup {
  cancelled = 0;
  constructor(private slot?: ExclusivePopup<FakePopup>) {}
  cancel(): void {
    this.cancelled++;
    // Like the real popup: closing releases it.
    this.slot?.release(this);
  }
}

describe("ExclusivePopup", (): void => {
  test("opening a popup closes the one already open", (): void => {
    const slot = new ExclusivePopup<FakePopup>();
    const first = new FakePopup(slot);
    const second = new FakePopup(slot);
    slot.open(first);
    slot.open(second);
    expect(first.cancelled).toBe(1);
    expect(second.cancelled).toBe(0);
    expect(slot.isOpen).toBe(true);
  });

  test("the closed popup releasing itself keeps the new one recorded", (): void => {
    const slot = new ExclusivePopup<FakePopup>();
    const first = new FakePopup(slot);
    const second = new FakePopup(slot);
    const third = new FakePopup(slot);
    slot.open(first);
    slot.open(second);
    // The second is still the open one, so the third closes it.
    slot.open(third);
    expect(second.cancelled).toBe(1);
    expect(first.cancelled).toBe(1);
  });

  test("a popup that closed on its own is not cancelled again", (): void => {
    const slot = new ExclusivePopup<FakePopup>();
    const first = new FakePopup(slot);
    slot.open(first);
    slot.release(first);
    expect(slot.isOpen).toBe(false);
    slot.open(new FakePopup(slot));
    expect(first.cancelled).toBe(0);
  });

  test("a late release of a replaced popup does not forget the open one", (): void => {
    const slot = new ExclusivePopup<FakePopup>();
    const first = new FakePopup();
    const second = new FakePopup();
    slot.open(first);
    slot.open(second);
    slot.release(first);
    expect(slot.isOpen).toBe(true);
    slot.open(new FakePopup());
    expect(second.cancelled).toBe(1);
  });

  test("opening the same popup twice does not close it", (): void => {
    const slot = new ExclusivePopup<FakePopup>();
    const popup = new FakePopup(slot);
    slot.open(popup);
    slot.open(popup);
    expect(popup.cancelled).toBe(0);
  });
});
