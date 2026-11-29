/**
 * Plays the short chime for a reminder popup.
 *
 * A published plugin ships only main.js, manifest.json and styles.css, so
 * there is no audio file to play: the chime is synthesized with Web Audio.
 */

/** Reminders shown within this many milliseconds of a chime share it. */
export const NOTIFICATION_SOUND_MIN_INTERVAL_MS = 1000;

export interface NotificationSoundDeps {
  /** Current time in milliseconds. */
  now: () => number;
  /** Plays the chime once. */
  play: () => void;
}

/**
 * Rings once for a burst of reminders -- e.g. the overdue reminders shown
 * one after another at startup -- instead of once per reminder.
 */
export class NotificationSound {
  private lastPlayedAt: number | undefined;

  constructor(private deps: NotificationSoundDeps) {}

  ring() {
    const now = this.deps.now();
    // A negative difference means the wall clock was set back; treat it as
    // the interval having passed instead of staying silent until it catches up.
    if (
      this.lastPlayedAt !== undefined &&
      now >= this.lastPlayedAt &&
      now - this.lastPlayedAt < NOTIFICATION_SOUND_MIN_INTERVAL_MS
    ) {
      return;
    }
    this.lastPlayedAt = now;
    this.deps.play();
  }
}

/** A chime made of two short sine tones, synthesized with Web Audio. */
export class WebAudioChime {
  private context: AudioContext | undefined;
  private closed = false;

  play() {
    // A popup can still appear after unload (an in-flight worker loop), so a
    // closed chime must not create a new context that nothing would close.
    if (this.closed) {
      return;
    }
    const context = this.audioContext();
    if (context === undefined) {
      return;
    }
    // A context created without a user gesture may start suspended (mobile
    // web views); resuming is a no-op when it is already running.
    void context.resume().catch(() => {});
    const start = context.currentTime;
    this.tone(context, 880, start, 0.18);
    this.tone(context, 1320, start + 0.12, 0.3);
  }

  /** Releases the audio context (for plugin unload). */
  close() {
    this.closed = true;
    void this.context?.close().catch(() => {});
    this.context = undefined;
  }

  private audioContext(): AudioContext | undefined {
    if (this.context === undefined) {
      if (typeof AudioContext === "undefined") {
        return undefined;
      }
      try {
        this.context = new AudioContext();
      } catch (e) {
        console.error("Failed to create an AudioContext", e);
        return undefined;
      }
    }
    return this.context;
  }

  private tone(
    context: AudioContext,
    frequency: number,
    start: number,
    duration: number,
  ) {
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    // A quick attack and an exponential decay, so the tone neither clicks
    // nor lingers.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
}
