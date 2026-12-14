/** A popup that can be closed from outside, without producing a result. */
export interface CancelablePopup {
  cancel(): void;
}

/**
 * Keeps at most one popup of a kind open: opening one closes the one that
 * was open before. Kept free of the DOM so it can be unit-tested.
 */
export class ExclusivePopup<P extends CancelablePopup> {
  private current?: P;

  /** Records `popup` as the open one, closing the one open before it. */
  open(popup: P): void {
    const previous = this.current;
    // Before cancel(): a previous popup calls release() while it closes,
    // which must not clear the record of the new one.
    this.current = popup;
    if (previous !== undefined && previous !== popup) {
      previous.cancel();
    }
  }

  /** Forgets `popup` once it has closed, unless another one replaced it. */
  release(popup: P): void {
    if (this.current === popup) {
      this.current = undefined;
    }
  }

  /** Whether a popup is open. */
  get isOpen(): boolean {
    return this.current !== undefined;
  }
}
