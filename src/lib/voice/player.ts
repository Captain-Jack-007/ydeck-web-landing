"use client";

/**
 * Plays a reply that arrives in pieces (one WAV clip per sentence) back to back with no gap, starting with the
 * first piece as soon as it is here. start() for each new reply, add() each clip in order, finish() when no more
 * will come; onDone runs once the last clip has played. stop() silences it at once, as when the caller talks over it.
 */
export class ReplyPlayer {
  private context: AudioContext | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private nextStart = 0;
  private decoding: Promise<void> = Promise.resolve();
  private waiting = 0;
  private finished = false;
  private reply = 0;

  constructor(private readonly onDone: () => void = () => {}) {}

  static supported() {
    return typeof AudioContext !== "undefined";
  }

  /** Ready for a new reply. Call from a click or key press, so the browser lets it make sound. */
  start(): void {
    this.stop();
    this.finished = false;
    this.context ??= new AudioContext();
    if (this.context.state === "suspended") void this.context.resume().catch(() => undefined);
  }

  /** The next clip of the reply, as WAV bytes; played right after the one before it. */
  add(wav: Uint8Array): void {
    const context = this.context;
    if (!context) return;
    const reply = this.reply;
    this.waiting += 1;
    const copy = wav.slice().buffer as ArrayBuffer;
    this.decoding = this.decoding.then(async () => {
      try {
        const buffer = await context.decodeAudioData(copy);
        if (reply !== this.reply) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        const at = Math.max(context.currentTime + 0.02, this.nextStart);
        this.nextStart = at + buffer.duration;
        this.sources.add(source);
        source.onended = () => {
          this.sources.delete(source);
          this.check(reply);
        };
        source.start(at);
      } catch {
        // A clip that cannot be decoded is skipped; the rest still plays.
      } finally {
        if (reply === this.reply) {
          this.waiting -= 1;
          this.check(reply);
        }
      }
    });
  }

  /** No more clips for this reply. */
  finish(): void {
    this.finished = true;
    this.check(this.reply);
  }

  /** Silences the reply at once; nothing more from it plays and onDone is not called. */
  stop(): void {
    this.reply += 1;
    this.waiting = 0;
    this.finished = false;
    for (const source of this.sources) {
      source.onended = null;
      try { source.stop(); } catch { /* already stopped */ }
    }
    this.sources.clear();
    this.nextStart = 0;
  }

  async close(): Promise<void> {
    this.stop();
    await this.context?.close().catch(() => undefined);
    this.context = null;
  }

  private check(reply: number) {
    if (reply !== this.reply || !this.finished || this.waiting > 0 || this.sources.size > 0) return;
    this.finished = false;
    this.onDone();
  }
}
