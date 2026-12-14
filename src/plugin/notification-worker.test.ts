import { Reminder } from "model/reminder";
import { DateTime } from "model/time";
import { NotificationWorker } from "./notification-worker";
import type { NotificationWorkerDeps } from "./notification-worker";

function makeReminder(title: string): Reminder {
  return Reminder.ofLine(
    "file.md",
    title,
    DateTime.parse("2021-09-08"),
    0,
    false,
  );
}

function makeLineReminder(title: string, row: number): Reminder {
  return Reminder.ofLine(
    "file.md",
    title,
    DateTime.parse("2021-09-08"),
    row,
    false,
  );
}

function createDeps(
  overrides: Partial<NotificationWorkerDeps> = {},
): NotificationWorkerDeps {
  return {
    registerInterval: () => {},
    isLayoutReady: () => true,
    reloadUI: () => {},
    isEditing: () => false,
    isPopupIntrusive: () => true,
    showReminder: () => {},
    isScanned: () => true,
    markScanned: () => {},
    saveData: () => {},
    reloadRemindersInAllFiles: async () => {},
    getExpiredReminders: () => [],
    checkIntervalSec: () => 60,
    isNotificationEnabled: () => true,
    isNotificationPaused: () => false,
    ...overrides,
  };
}

// `periodicTask` is private; call it directly to test its behavior without
// going through `startPeriodicTask()`'s `setInterval` scheduling, which is
// trivial pass-through wiring and not the concern of these tests.
function callPeriodicTask(worker: NotificationWorker): Promise<void> {
  return (
    worker as unknown as { periodicTask(): Promise<void> }
  ).periodicTask();
}

describe("NotificationWorker", (): void => {
  test("shows expired reminders in order via showReminder", async (): Promise<void> => {
    const r1 = makeReminder("r1");
    const r2 = makeReminder("r2");
    const r3 = makeReminder("r3");
    const shown: Array<Reminder> = [];
    const deps = createDeps({
      getExpiredReminders: () => [r1, r2, r3],
      showReminder: (reminder) => {
        shown.push(reminder);
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toStrictEqual([r1, r2, r3]);
  });

  test("skips reminders with muteNotification", async (): Promise<void> => {
    const r1 = makeReminder("r1");
    r1.muteNotification = true;
    const r2 = makeReminder("r2");
    const shown: Array<Reminder> = [];
    const deps = createDeps({
      getExpiredReminders: () => [r1, r2],
      showReminder: (reminder) => {
        shown.push(reminder);
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toStrictEqual([r2]);
  });

  test("shows nothing while isEditing() is true and the popup is intrusive (modal)", async (): Promise<void> => {
    const showReminder = jest.fn();
    const getExpiredReminders = jest.fn(() => [makeReminder("r1")]);
    const deps = createDeps({
      isEditing: () => true,
      isPopupIntrusive: () => true,
      getExpiredReminders,
      showReminder,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(getExpiredReminders).not.toHaveBeenCalled();
    expect(showReminder).not.toHaveBeenCalled();
  });

  test("shows reminders while isEditing() is true when the popup is not intrusive (toast)", async (): Promise<void> => {
    const showReminder = jest.fn();
    const reminder = makeReminder("r1");
    const deps = createDeps({
      isEditing: () => true,
      isPopupIntrusive: () => false,
      getExpiredReminders: () => [reminder],
      showReminder,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(showReminder).toHaveBeenCalledWith(reminder);
  });

  test("shows reminders when not editing, regardless of popup intrusiveness", async (): Promise<void> => {
    const showReminder = jest.fn();
    const reminder = makeReminder("r1");
    const deps = createDeps({
      isEditing: () => false,
      isPopupIntrusive: () => true,
      getExpiredReminders: () => [reminder],
      showReminder,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(showReminder).toHaveBeenCalledWith(reminder);
  });

  test("does not show reminders when notifications are disabled", async (): Promise<void> => {
    const showReminder = jest.fn();
    const deps = createDeps({
      isNotificationEnabled: () => false,
      getExpiredReminders: () => [makeReminder("r1")],
      showReminder,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(showReminder).not.toHaveBeenCalled();
  });

  test("still reloads UI and scans when notifications are disabled", async (): Promise<void> => {
    const reloadUI = jest.fn();
    const reloadRemindersInAllFiles = jest.fn(async () => {});
    const deps = createDeps({
      isNotificationEnabled: () => false,
      isScanned: () => false,
      reloadUI,
      reloadRemindersInAllFiles,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(reloadUI).toHaveBeenCalled();
    expect(reloadRemindersInAllFiles).toHaveBeenCalled();
  });

  test("force-reloads the list when a reminder newly expires while notifications are disabled", async (): Promise<void> => {
    const reloadUI = jest.fn();
    const deps = createDeps({
      isNotificationEnabled: () => false,
      getExpiredReminders: () => [makeReminder("r1")],
      reloadUI,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(reloadUI).toHaveBeenCalledWith(true);
  });

  test("does not force-reload again for the same expired reminders", async (): Promise<void> => {
    // Typed so `mock.calls` below yields the `force` flag rather than any.
    const reloadUI = jest.fn<void, [force: boolean]>();
    const deps = createDeps({
      isNotificationEnabled: () => false,
      getExpiredReminders: () => [makeReminder("r1")],
      reloadUI,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);
    await callPeriodicTask(worker);

    // The second tick only calls `reloadUI(false)` at the top of
    // `periodicTask()`; the forced reload must not repeat for reminders
    // that were already expired on the previous tick.
    const forcedReloads = reloadUI.mock.calls.filter(
      (args) => args[0] === true,
    );
    expect(forcedReloads).toHaveLength(1);
  });

  test("force-reloads and shows a newly expired reminder when notifications are enabled", async (): Promise<void> => {
    const reloadUI = jest.fn();
    const showReminder = jest.fn();
    const reminder = makeReminder("r1");
    const deps = createDeps({
      getExpiredReminders: () => [reminder],
      reloadUI,
      showReminder,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(reloadUI).toHaveBeenCalledWith(true);
    expect(showReminder).toHaveBeenCalledWith(reminder);
  });

  test("does not show reminders while paused (do-not-disturb)", async (): Promise<void> => {
    const showReminder = jest.fn();
    const deps = createDeps({
      isNotificationPaused: () => true,
      getExpiredReminders: () => [makeReminder("r1")],
      showReminder,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(showReminder).not.toHaveBeenCalled();
  });

  test("still reloads UI and scans while paused (do-not-disturb)", async (): Promise<void> => {
    const reloadUI = jest.fn();
    const reloadRemindersInAllFiles = jest.fn(async () => {});
    const deps = createDeps({
      isNotificationPaused: () => true,
      isScanned: () => false,
      reloadUI,
      reloadRemindersInAllFiles,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(reloadUI).toHaveBeenCalled();
    expect(reloadRemindersInAllFiles).toHaveBeenCalled();
  });

  test("shows a still-expired reminder on the tick after the pause ends", async (): Promise<void> => {
    const showReminder = jest.fn();
    const reminder = makeReminder("r1");
    let paused = true;
    const deps = createDeps({
      isNotificationPaused: () => paused,
      getExpiredReminders: () => [reminder],
      showReminder,
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);
    expect(showReminder).not.toHaveBeenCalled();

    paused = false;
    await callPeriodicTask(worker);

    expect(showReminder).toHaveBeenCalledWith(reminder);
  });

  test("waits for the previous reminder's beingDisplayed flag before showing the next", async (): Promise<void> => {
    const r1 = makeReminder("r1");
    const r2 = makeReminder("r2");
    const events: Array<string> = [];
    const deps = createDeps({
      getExpiredReminders: () => [r1, r2],
      showReminder: (reminder) => {
        events.push(`show:${reminder.title}`);
        if (reminder === r1) {
          // Simulate the modal being displayed, then dismissed shortly
          // after — the worker must not show `r2` until this clears.
          r1.beingDisplayed = true;
          window.setTimeout(() => {
            r1.beingDisplayed = false;
            events.push("cleared");
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(events).toStrictEqual(["show:r1", "cleared", "show:r2"]);
  });

  test("skips a reminder muted while the previous popup was displayed", async (): Promise<void> => {
    const r1 = makeReminder("r1");
    const r2 = makeReminder("r2");
    const r3 = makeReminder("r3");
    const shown: Array<string> = [];
    const deps = createDeps({
      getExpiredReminders: () => [r1, r2, r3],
      showReminder: (reminder) => {
        shown.push(reminder.title);
        if (reminder === r1) {
          // "Mute all reminders..." on the r1 popup mutes the rest while it
          // is open, then closes it.
          r1.beingDisplayed = true;
          window.setTimeout(() => {
            r2.muteNotification = true;
            r3.muteNotification = true;
            r1.beingDisplayed = false;
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toStrictEqual(["r1"]);
  });

  test("skips a reminder whose note was reloaded and muted while the previous popup was displayed", async (): Promise<void> => {
    const r1 = makeReminder("r1");
    const r2 = makeReminder("r2");
    let expired = [r1, r2];
    const shown: Array<string> = [];
    const deps = createDeps({
      getExpiredReminders: () => expired,
      showReminder: (reminder) => {
        shown.push(reminder.title);
        if (reminder === r1) {
          r1.beingDisplayed = true;
          window.setTimeout(() => {
            // The note of r2 is reloaded into a new object, which "Mute all
            // reminders..." on the r1 popup then mutes. The old object the
            // worker started with stays unmuted.
            const reloaded = makeReminder("r2");
            reloaded.muteNotification = true;
            expired = [r1, reloaded];
            r1.beingDisplayed = false;
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toStrictEqual(["r1"]);
  });

  test("skips a reminder that is no longer overdue after the previous popup was displayed", async (): Promise<void> => {
    const r1 = makeReminder("r1");
    const r2 = makeReminder("r2");
    let expired = [r1, r2];
    const shown: Array<string> = [];
    const deps = createDeps({
      getExpiredReminders: () => expired,
      showReminder: (reminder) => {
        shown.push(reminder.title);
        if (reminder === r1) {
          r1.beingDisplayed = true;
          window.setTimeout(() => {
            // r2 was marked done in its note meanwhile.
            expired = [r1];
            r1.beingDisplayed = false;
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toStrictEqual(["r1"]);
  });

  test("shows the second of two identical task lines right after the first", async (): Promise<void> => {
    // Identical lines share a key, so the re-lookup must not resolve the
    // second one to the first, which showing it has just muted.
    const a = makeLineReminder("Water plants", 0);
    const b = makeLineReminder("Water plants", 1);
    const shown: Array<Reminder> = [];
    const deps = createDeps({
      getExpiredReminders: () => [a, b],
      showReminder: (reminder) => {
        shown.push(reminder);
        reminder.muteNotification = true;
        if (reminder === a) {
          a.beingDisplayed = true;
          window.setTimeout(() => {
            a.beingDisplayed = false;
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toHaveLength(2);
    expect(shown[0]).toBe(a);
    expect(shown[1]).toBe(b);
  });

  test("shows the reloaded line on the same row when two identical lines were reloaded", async (): Promise<void> => {
    const a = makeLineReminder("Water plants", 0);
    const b = makeLineReminder("Water plants", 1);
    let expired = [a, b];
    const reloadedA = makeLineReminder("Water plants", 0);
    const reloadedB = makeLineReminder("Water plants", 1);
    const shown: Array<Reminder> = [];
    const deps = createDeps({
      getExpiredReminders: () => expired,
      showReminder: (reminder) => {
        shown.push(reminder);
        if (reminder === a) {
          a.beingDisplayed = true;
          window.setTimeout(() => {
            // The note is reloaded; the line shown first stays muted.
            reloadedA.muteNotification = true;
            expired = [reloadedA, reloadedB];
            a.beingDisplayed = false;
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toHaveLength(2);
    expect(shown[1]).toBe(reloadedB);
  });

  test("shows the reloaded line on the nearest row when identical lines were reloaded and moved", async (): Promise<void> => {
    // Three identical lines, so the nearest candidate for the second one is
    // not the last one with its key: taking the last match would show the
    // third line twice and the second one never.
    const a = makeLineReminder("Water plants", 0);
    const b = makeLineReminder("Water plants", 5);
    const c = makeLineReminder("Water plants", 10);
    let expired = [a, b, c];
    const reloadedA = makeLineReminder("Water plants", 0);
    const reloadedB = makeLineReminder("Water plants", 6);
    const reloadedC = makeLineReminder("Water plants", 11);
    const shown: Array<Reminder> = [];
    const deps = createDeps({
      getExpiredReminders: () => expired,
      showReminder: (reminder) => {
        shown.push(reminder);
        if (reminder === a) {
          a.beingDisplayed = true;
          window.setTimeout(() => {
            // A line was inserted above the second task, so it and the
            // third one moved down a row; the line shown first stays muted
            // on row 0.
            reloadedA.muteNotification = true;
            expired = [reloadedA, reloadedB, reloadedC];
            a.beingDisplayed = false;
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toHaveLength(3);
    expect(shown[0]).toBe(a);
    expect(shown[1]).toBe(reloadedB);
    expect(shown[2]).toBe(reloadedC);
  });

  test("shows the reloaded reminder object when the previous popup was displayed", async (): Promise<void> => {
    const r1 = makeReminder("r1");
    const r2 = makeReminder("r2");
    let expired = [r1, r2];
    const reloaded = makeReminder("r2");
    const shown: Array<Reminder> = [];
    const deps = createDeps({
      getExpiredReminders: () => expired,
      showReminder: (reminder) => {
        shown.push(reminder);
        if (reminder === r1) {
          r1.beingDisplayed = true;
          window.setTimeout(() => {
            // The note of r2 is reloaded into a new, unmuted object. Showing
            // the stale r2 would mute an object `Reminders` no longer holds,
            // and the stored one would pop up again on the next tick.
            expired = [r1, reloaded];
            r1.beingDisplayed = false;
          }, 50);
        }
      },
    });
    const worker = new NotificationWorker(deps);

    await callPeriodicTask(worker);

    expect(shown).toHaveLength(2);
    expect(shown[1]).toBe(reloaded);
    expect(shown[1]).not.toBe(r2);
  });
});
