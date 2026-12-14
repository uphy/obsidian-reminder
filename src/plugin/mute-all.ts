import type { Reminder } from "model/reminder";

/**
 * What "Mute all current notifications" works on. Kept free of `obsidian`
 * so the rule can be unit-tested; the plugin wires it to `Reminders` and
 * `ReminderNotifier`.
 */
export interface MuteAllDeps {
  /** The reminders that are overdue now (`Reminders.getExpiredReminders()`). */
  expiredReminders(): ReadonlyArray<Reminder>;
  /** The reminders that have a toast or system notification on screen. */
  shownReminders(): ReadonlyArray<Reminder>;
  /** Closes every toast and system notification, without acting on them. */
  dismissShown(): void;
}

/**
 * Whether "Mute all current notifications" has anything to do: an overdue
 * reminder that is not muted yet, or a notification still on screen.
 *
 * The notifications on screen have to count on their own. A reminder is
 * flagged muted the moment it is shown, so that the next check does not show
 * it again; with only the flag to go by, a screen full of toasts -- e.g. the
 * burst "Re-notify muted reminders on startup" brings -- looked like there was
 * nothing left to mute, and the command vanished from the command palette
 * exactly when it was needed (#459).
 */
export function canMuteAll(deps: MuteAllDeps): boolean {
  return (
    deps.shownReminders().length > 0 ||
    deps.expiredReminders().some((r) => !r.muteNotification)
  );
}

/**
 * Mutes every overdue reminder and closes every notification on screen.
 *
 * @param alsoMuted reminders the caller shows on a surface `deps` does not
 * track, e.g. the popup modal whose "Mute all reminders…" button was pressed.
 * @returns the number of distinct reminders this muted or closed, which is
 * what the user sees go away. Reminders that were already muted and had no
 * notification on screen don't count.
 */
export function muteAll(
  deps: MuteAllDeps,
  alsoMuted: ReadonlyArray<Reminder> = [],
): number {
  const keys = new Set<string>();
  for (const reminder of deps.expiredReminders()) {
    if (!reminder.muteNotification) {
      reminder.muteNotification = true;
      keys.add(reminder.key());
    }
  }
  for (const reminder of [...deps.shownReminders(), ...alsoMuted]) {
    // Already true in the common case (flagged at display time), but a
    // notification on screen is muted by this action from the user's view,
    // so make it so regardless.
    reminder.muteNotification = true;
    keys.add(reminder.key());
  }
  deps.dismissShown();
  return keys.size;
}
