import { Reminder } from "model/reminder";
import { DateTime } from "model/time";
import { canMuteAll, muteAll } from "./mute-all";
import type { MuteAllDeps } from "./mute-all";

function makeReminder(title: string, muteNotification = false): Reminder {
  const reminder = Reminder.ofLine(
    "file.md",
    title,
    DateTime.now().add(-1, "hours"),
    0,
    false,
  );
  reminder.muteNotification = muteNotification;
  return reminder;
}

class FakeDeps implements MuteAllDeps {
  dismissCount = 0;

  constructor(
    public expired: Array<Reminder>,
    public shown: Array<Reminder> = [],
  ) {}

  expiredReminders(): ReadonlyArray<Reminder> {
    return this.expired;
  }

  shownReminders(): ReadonlyArray<Reminder> {
    return this.shown;
  }

  dismissShown(): void {
    this.dismissCount++;
    this.shown = [];
  }
}

describe("canMuteAll()", (): void => {
  test("true while an overdue reminder is not muted", (): void => {
    const deps = new FakeDeps([makeReminder("a", true), makeReminder("b")]);
    expect(canMuteAll(deps)).toBe(true);
  });

  test("false when every overdue reminder is muted and nothing is on screen", (): void => {
    const deps = new FakeDeps([makeReminder("a", true)]);
    expect(canMuteAll(deps)).toBe(false);
  });

  test("false when nothing is overdue", (): void => {
    expect(canMuteAll(new FakeDeps([]))).toBe(false);
  });

  // #459: every reminder on screen is flagged muted at display time, so a
  // stack of toasts must still make the command available.
  test("true while notifications are on screen, even though their reminders are flagged muted", (): void => {
    const a = makeReminder("a", true);
    const b = makeReminder("b", true);
    const deps = new FakeDeps([a, b], [a, b]);
    expect(canMuteAll(deps)).toBe(true);
  });
});

describe("muteAll()", (): void => {
  test("mutes the overdue reminders that are not muted yet and counts them", (): void => {
    const alreadyMuted = makeReminder("already-muted", true);
    const newlyMuted = makeReminder("newly-muted");
    const deps = new FakeDeps([alreadyMuted, newlyMuted]);

    expect(muteAll(deps)).toBe(1);
    expect(alreadyMuted.muteNotification).toBe(true);
    expect(newlyMuted.muteNotification).toBe(true);
  });

  test("closes the notifications on screen and counts their reminders", (): void => {
    const shown1 = makeReminder("shown1", true);
    const shown2 = makeReminder("shown2", true);
    const deps = new FakeDeps([shown1, shown2], [shown1, shown2]);

    expect(muteAll(deps)).toBe(2);
    expect(deps.dismissCount).toBe(1);
    expect(deps.shown).toEqual([]);
  });

  test("counts a reminder once when it is both overdue and on screen, or on two surfaces", (): void => {
    const shown = makeReminder("shown");
    const other = makeReminder("other");
    // Shown on a toast and a system notification at once.
    const deps = new FakeDeps([shown, other], [shown, shown]);

    expect(muteAll(deps)).toBe(2);
    expect(shown.muteNotification).toBe(true);
    expect(other.muteNotification).toBe(true);
  });

  test("mutes and counts the reminder of the popup the action came from", (): void => {
    const popup = makeReminder("popup", true);
    const deps = new FakeDeps([popup]);

    expect(muteAll(deps, [popup])).toBe(1);
    expect(popup.muteNotification).toBe(true);
  });

  test("mutes a reminder on screen whose flag was cleared", (): void => {
    const shown = makeReminder("shown");
    const deps = new FakeDeps([], [shown]);

    expect(muteAll(deps)).toBe(1);
    expect(shown.muteNotification).toBe(true);
  });
});
