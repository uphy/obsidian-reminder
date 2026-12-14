import type ReminderPlugin from "main";
import { canMuteAll } from "plugin/mute-all";

export function muteAllReminders(
  checking: boolean,
  plugin: ReminderPlugin,
): boolean {
  // Only available when the command would actually do something: mute an
  // overdue reminder, or close a notification still on screen (see
  // `canMuteAll()`). Otherwise running it would just report "Muted 0
  // reminders".
  if (!canMuteAll(plugin.ui.muteAllDeps())) {
    return false;
  }
  if (!checking) {
    plugin.ui.muteAllNotifications();
  }
  return true;
}
