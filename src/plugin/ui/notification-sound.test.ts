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

  type FakeContext = {
    state: string;
    currentTime: number;
    // Start times of the oscillators scheduled on this context.
    started: Array<number>;
    // Settles the pending resume() calls; the context runs when `running`.
    settleResume: (running: boolean) => void;
    rejectResume: () => void;
  };
  let contexts: Array<FakeContext>;
  // How resume() behaves: settle at once, stay pending until settled, or
  // throw synchronously (as an older web view might).
  let resumeMode: "immediate" | "pending" | "throw";
  let throwOnCreateOscillator: boolean;

  beforeEach((): void => {
    contexts = [];
    resumeMode = "immediate";
    throwOnCreateOscillator = false;
    (window as { AudioContext?: unknown }).AudioContext = class {
      state = "suspended";
      currentTime = 0;
      started: Array<number> = [];
      destination = {};
      private pending: Array<{
        resolve: () => void;
        reject: (e: Error) => void;
      }> = [];
      constructor() {
        contexts.push(this);
      }
      resume = () => {
        if (resumeMode === "throw") {
          throw new Error("resume unsupported");
        }
        if (resumeMode === "immediate") {
          this.state = "running";
          return Promise.resolve();
        }
        return new Promise<void>((resolve, reject) => {
          this.pending.push({ resolve, reject });
        });
      };
      settleResume = (running: boolean) => {
        if (running) {
          this.state = "running";
        }
        this.pending.splice(0).forEach((p) => p.resolve());
      };
      rejectResume = () => {
        this.pending.splice(0).forEach((p) => p.reject(new Error("denied")));
      };
      close = () => Promise.resolve();
      createOscillator = () => {
        if (throwOnCreateOscillator) {
          throw new Error("broken audio");
        }
        return {
          type: "",
          frequency: { value: 0 },
          connect: () => {},
          start: (at: number) => {
            this.started.push(at);
          },
          stop: () => {},
        };
      };
      createGain = () => ({
        connect: () => {},
        gain: {
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
      });
    };
  });

  afterEach((): void => {
    (window as { AudioContext?: unknown }).AudioContext = original;
  });

  // Lets the then() callbacks of settled promises run.
  const flush = (): Promise<void> =>
    new Promise((resolve) => window.setTimeout(resolve, 0));

  function chimeAt(clock: { now: number }) {
    return new WebAudioChime(() => clock.now);
  }

  test("plays two tones once the context is running", async (): Promise<void> => {
    const chime = chimeAt({ now: 0 });
    chime.play();
    await flush();
    expect(contexts[0]!.started).toEqual([0, 0.12]);
  });

  test("schedules from the context's time when resume() settles", async (): Promise<void> => {
    resumeMode = "pending";
    const chime = chimeAt({ now: 0 });
    chime.play();
    const context = contexts[0]!;
    expect(context.started).toEqual([]);
    context.currentTime = 5;
    context.settleResume(true);
    await flush();
    expect(context.started).toEqual([5, 5.12]);
  });

  test("queues nothing while a resume() is blocked, so nothing sounds together later", async (): Promise<void> => {
    resumeMode = "pending";
    const clock = { now: 0 };
    const chime = chimeAt(clock);
    chime.play();
    clock.now += 2000;
    chime.play();
    chime.play();
    const context = contexts[0]!;
    context.settleResume(true);
    await flush();
    // The one resume() in flight settled too late for its popup.
    expect(context.started).toEqual([]);
  });

  test("plays again after a late resume() has settled", async (): Promise<void> => {
    resumeMode = "pending";
    const clock = { now: 0 };
    const chime = chimeAt(clock);
    chime.play();
    clock.now += 2000;
    const context = contexts[0]!;
    context.settleResume(true);
    await flush();
    resumeMode = "immediate";
    chime.play();
    await flush();
    expect(context.started).toEqual([0, 0.12]);
  });

  test("stays silent when the context does not run", async (): Promise<void> => {
    resumeMode = "pending";
    const chime = chimeAt({ now: 0 });
    chime.play();
    const context = contexts[0]!;
    context.settleResume(false);
    await flush();
    expect(context.started).toEqual([]);
  });

  test("stays silent and can play again when resume() rejects", async (): Promise<void> => {
    resumeMode = "pending";
    const chime = chimeAt({ now: 0 });
    chime.play();
    const context = contexts[0]!;
    context.rejectResume();
    await flush();
    expect(context.started).toEqual([]);
    resumeMode = "immediate";
    chime.play();
    await flush();
    expect(context.started).toEqual([0, 0.12]);
  });

  test("does not throw and can play again when resume() throws", async (): Promise<void> => {
    resumeMode = "throw";
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const chime = chimeAt({ now: 0 });
      expect(() => chime.play()).not.toThrow();
      expect(error).toHaveBeenCalled();
      resumeMode = "immediate";
      chime.play();
      await flush();
      expect(contexts[0]!.started).toEqual([0, 0.12]);
    } finally {
      error.mockRestore();
    }
  });

  test("does not throw when Web Audio fails", async (): Promise<void> => {
    throwOnCreateOscillator = true;
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const chime = chimeAt({ now: 0 });
      expect(() => chime.play()).not.toThrow();
      await flush();
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });

  test("does not throw when the context cannot be created", (): void => {
    (window as { AudioContext?: unknown }).AudioContext = class {
      constructor() {
        throw new Error("no audio");
      }
    };
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => chimeAt({ now: 0 }).play()).not.toThrow();
    } finally {
      error.mockRestore();
    }
  });

  test("reuses one context across plays", async (): Promise<void> => {
    const chime = chimeAt({ now: 0 });
    chime.play();
    await flush();
    chime.play();
    expect(contexts.length).toBe(1);
  });

  test("creates no context after close", (): void => {
    const chime = chimeAt({ now: 0 });
    chime.play();
    chime.close();
    chime.play();
    expect(contexts.length).toBe(1);
  });

  test("plays nothing when closed while resuming", async (): Promise<void> => {
    resumeMode = "pending";
    const chime = chimeAt({ now: 0 });
    chime.play();
    const context = contexts[0]!;
    chime.close();
    context.settleResume(true);
    await flush();
    expect(context.started).toEqual([]);
  });
});
