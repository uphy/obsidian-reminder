import { chooseNotificationSurfaces } from "./notification-surfaces";
import type { NotificationTrigger } from "./notification-surfaces";

function choose(
  trigger: NotificationTrigger,
  useSystemNotification: boolean,
  showPopupWithSystemNotification = false,
  systemNotificationAvailable = true,
) {
  return chooseNotificationSurfaces({
    trigger,
    systemNotificationAvailable,
    useSystemNotification,
    showPopupWithSystemNotification,
  });
}

describe("chooseNotificationSurfaces", (): void => {
  test("shows only the popup when system notification is off", (): void => {
    expect(choose("scheduled", false)).toEqual({
      builtin: true,
      system: "none",
    });
  });

  test("shows only the system notification when it is on", (): void => {
    expect(choose("scheduled", true)).toEqual({
      builtin: false,
      system: "actions",
    });
  });

  test("shows the popup with an alert-only system notification when both are on", (): void => {
    expect(choose("scheduled", true, true)).toEqual({
      builtin: true,
      system: "alert",
    });
  });

  test("falls back to the popup when system notification is unavailable", (): void => {
    expect(choose("scheduled", true, false, false)).toEqual({
      builtin: true,
      system: "none",
    });
  });

  test("a click in the list shows the popup even with system notification on (#105)", (): void => {
    for (const showBoth of [false, true]) {
      expect(choose("list", true, showBoth)).toEqual({
        builtin: true,
        system: "none",
      });
    }
  });
});
