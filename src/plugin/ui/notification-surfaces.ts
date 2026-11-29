/**
 * Where a reminder notification is shown.
 *
 * - `builtin`: the in-app popup (toast or modal, per the popup style).
 * - `system`: the OS-level notification -- `"none"` for not shown,
 *   `"actions"` when it carries the reminder actions itself, `"alert"` when
 *   the popup owns the actions and the system notification only alerts.
 */
export type NotificationSurfaces = {
  builtin: boolean;
  system: "none" | "actions" | "alert";
};

/**
 * - `"scheduled"`: the reminder came due and the notification worker shows it.
 * - `"list"`: the user clicked an overdue reminder in the reminder list.
 */
export type NotificationTrigger = "scheduled" | "list";

/**
 * Chooses the surfaces a reminder notification is shown on.
 *
 * A click in the reminder list always shows the in-app popup and never a
 * system notification: the user is looking at Obsidian, and an OS
 * notification is easy to miss or suppressed entirely by Focus / Do Not
 * Disturb, so the click looked like it did nothing (#105).
 */
export function chooseNotificationSurfaces(options: {
  trigger: NotificationTrigger;
  systemNotificationAvailable: boolean;
  useSystemNotification: boolean;
  showPopupWithSystemNotification: boolean;
}): NotificationSurfaces {
  if (
    options.trigger === "list" ||
    !options.systemNotificationAvailable ||
    !options.useSystemNotification
  ) {
    return { builtin: true, system: "none" };
  }
  if (options.showPopupWithSystemNotification) {
    // The popup is the single owner of the reminder's lifecycle in this
    // mode, so the system notification must not also wire up mute/done
    // actions -- otherwise both surfaces would fire onDone/onMute for the
    // same reminder.
    return { builtin: true, system: "alert" };
  }
  return { builtin: false, system: "actions" };
}
