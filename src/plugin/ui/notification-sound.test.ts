import {
  NOTIFICATION_SOUND_MIN_INTERVAL_MS,
  NotificationSound,
  WebAudioChime,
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

  test("plays again after the clock is set back", (): void => {
    const { sound, advance, played } = setup();
    sound.ring();
    advance(-30 * 60 * 1000);
    sound.ring();
    expect(played()).toBe(2);
  });
});

describe("WebAudioChime", (): void => {
  const original = (window as { AudioContext?: unknown }).AudioContext;
  let created = 0;

  beforeEach((): void => {
    created = 0;
    const node = () => ({
      connect: () => {},
      start: () => {},
      stop: () => {},
      type: "",
      frequency: { value: 0 },
      gain: {
        setValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      },
    });
    (window as { AudioContext?: unknown }).AudioContext = class {
      currentTime = 0;
      destination = {};
      constructor() {
        created++;
      }
      resume = () => Promise.resolve();
      close = () => Promise.resolve();
      createOscillator = node;
      createGain = node;
    };
  });

  afterEach((): void => {
    (window as { AudioContext?: unknown }).AudioContext = original;
  });

  test("reuses one context across plays", (): void => {
    const chime = new WebAudioChime();
    chime.play();
    chime.play();
    expect(created).toBe(1);
  });

  test("creates no context after close", (): void => {
    const chime = new WebAudioChime();
    chime.play();
    chime.close();
    chime.play();
    expect(created).toBe(1);
  });
});
