import {
  NOTIFICATION_SOUND_MIN_INTERVAL_MS,
  NotificationSound,
} from "./notification-sound";

describe("NotificationSound", (): void => {
  function setup() {
    let now = 10_000;
    let played = 0;
    const sound = new NotificationSound({
      now: () => now,
      play: () => {
        played++;
      },
    });
    return {
      sound,
      advance: (ms: number) => {
        now += ms;
      },
      played: () => played,
    };
  }

  test("plays on the first ring", (): void => {
    const { sound, played } = setup();
    sound.ring();
    expect(played()).toBe(1);
  });

  test("plays once for reminders shown together", (): void => {
    const { sound, advance, played } = setup();
    sound.ring();
    sound.ring();
    advance(NOTIFICATION_SOUND_MIN_INTERVAL_MS - 1);
    sound.ring();
    expect(played()).toBe(1);
  });

  test("plays again once the interval has passed", (): void => {
    const { sound, advance, played } = setup();
    sound.ring();
    advance(NOTIFICATION_SOUND_MIN_INTERVAL_MS);
    sound.ring();
    expect(played()).toBe(2);
  });
});
