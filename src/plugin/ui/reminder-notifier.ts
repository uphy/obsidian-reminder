import type { ReadOnlyReference } from "model/ref";
import type { Reminder } from "model/reminder";
import { latersFor } from "model/time";
import type { Later, Time } from "model/time";
import type { App } from "obsidian";
import { NotificationSound, WebAudioChime } from "./notification-sound";
import {
  chooseNotificationSurfaces,
  shouldPlayNotificationSound,
} from "./notification-surfaces";
import type { NotificationTrigger } from "./notification-surfaces";
import type { ReminderActions } from "./reminder-actions";
import { NotificationModal } from "./reminder-modal";
import { ReminderToastManager } from "./reminder-toast";
import { SystemNotifier } from "./system-notification";

/**
 * Picks which surface(s) a reminder is shown on -- toast, popup modal,
 * and/or OS-level system notification -- and orchestrates their shared
 * lifecycle (`sync()`/`destroy()`).
 */
export class ReminderNotifier {
  private toastManager: ReminderToastManager = new ReminderToastManager();
  private systemNotifier: SystemNotifier;
  private chime: WebAudioChime = new WebAudioChime();
  private sound: NotificationSound = new NotificationSound({
    now: () => Date.now(),
    play: () => this.chime.play(),
  });

  constructor(
    private app: App,
    private useSystemNotification: ReadOnlyReference<boolean>,
    private laters: ReadOnlyReference<Array<Later>>,
    private reminderTime: ReadOnlyReference<Time>,
    openNoteOnReminderClick: ReadOnlyReference<boolean>,
    private showPopupWithSystemNotification: ReadOnlyReference<boolean>,
    keepSystemNotificationOnScreen: ReadOnlyReference<boolean>,
    private focusDoneButtonOnPopup: ReadOnlyReference<boolean>,
    private notificationPopupStyle: ReadOnlyReference<string>,
    private playNotificationSound: ReadOnlyReference<boolean>,
  ) {
    this.systemNotifier = new SystemNotifier(
      (reminder) => this.latersFor(reminder),
      openNoteOnReminderClick,
      keepSystemNotificationOnScreen,
      (reminder, actions) => this.showBuiltinReminder(reminder, actions),
    );
  }

  /** Unmounts every open toast, closes every tracked system notification and releases the audio context (for plugin unload). */
  destroy() {
    this.toastManager.destroy();
    this.systemNotifier.destroy();
    this.chime.close();
  }

  /**
   * The reminders with a toast or a system notification on screen, one per
   * surface (a reminder shown on both appears twice). A popup modal is not
   * tracked here.
   */
  shownReminders(): Array<Reminder> {
    return [
      ...this.toastManager.shownReminders(),
      ...this.systemNotifier.shownReminders(),
    ];
  }

  /**
   * Removes every toast and closes every system notification without acting
   * on them (for "Mute all current notifications").
   */
  dismissAll() {
    this.toastManager.dismissAll();
    this.systemNotifier.dismissAll();
  }

  /**
   * Removes toasts and closes system notifications whose reminder key is no
   * longer present in the current data -- e.g. the reminder was marked done
   * or snoozed on another device and synced in, its date was edited into the
   * future, the line was deleted, or the task was checked off directly in
   * the file.
   */
  sync(currentKeys: Set<string>) {
    this.toastManager.sync(currentKeys);
    this.systemNotifier.sync(currentKeys);
  }

  /**
   * `trigger` says why the reminder is shown; a click in the reminder list
   * always uses the in-app popup (see `chooseNotificationSurfaces()`).
   */
  public show(
    reminder: Reminder,
    actions: ReminderActions,
    trigger: NotificationTrigger = "scheduled",
  ) {
    const surfaces = chooseNotificationSurfaces({
      trigger,
      systemNotificationAvailable: this.systemNotifier.isAvailable(),
      useSystemNotification: this.useSystemNotification.value,
      showPopupWithSystemNotification:
        this.showPopupWithSystemNotification.value,
    });
    if (surfaces.builtin) {
      this.showBuiltinReminder(reminder, actions);
    }
    if (surfaces.system !== "none") {
      this.systemNotifier.show(reminder, actions, surfaces.system === "alert");
    }
    if (
      shouldPlayNotificationSound({
        trigger,
        surfaces,
        playSound: this.playNotificationSound.value,
      })
    ) {
      this.sound.ring();
    }
  }

  /** The snooze options offered for `reminder` (see `latersFor()`). */
  private latersFor(reminder: Reminder): Array<Later> {
    return latersFor(
      reminder.time,
      reminder.isDateOnlyNote(),
      this.laters.value,
      this.reminderTime.value,
    );
  }

  private showBuiltinReminder(reminder: Reminder, actions: ReminderActions) {
    const laters = this.latersFor(reminder);
    if (this.notificationPopupStyle.value === "toast") {
      this.toastManager.show(reminder, laters, actions);
      return;
    }
    new NotificationModal(
      this.app,
      laters,
      reminder,
      actions,
      this.focusDoneButtonOnPopup.value,
    ).open();
  }
}
