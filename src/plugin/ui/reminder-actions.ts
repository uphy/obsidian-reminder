import type { DateTime } from "model/time";
import type { NewLeafType } from "./reminder-open-target";

/**
 * The actions a user can take on a displayed reminder, bundled together so
 * they can be assembled once and threaded through the toast/modal/system
 * notification layers as a single value instead of six separate callback
 * parameters.
 */
export interface ReminderActions {
  remindMeLater(time: DateTime): void;
  done(): void;
  mute(): void;
  /**
   * `requested` is where the click asked to open the note
   * (`Keymap.isModEvent()`); omitted when there is no modifier to read.
   */
  openFile(requested?: NewLeafType | boolean): void;
  pauseAll(): void;
  muteAll(): void;
}
