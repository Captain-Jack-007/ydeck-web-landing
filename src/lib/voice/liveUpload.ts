import { toPcm16 } from "@/src/lib/voice/wav";

/**
 * Streams a recording to the server while the caller is still speaking, so the speech service has heard most of
 * it by the time they let go of the button. One piece is in flight at a time; each carries everything recorded
 * since the last one. Anything that goes wrong stops the streaming, and the turn then sends the whole recording,
 * as it always does.
 */
export class LiveUpload {
  private listenId: string | null = null;
  private sent = 0;
  private busy = false;
  private stopped = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly deps: {
    /** Opens the server's listening session; null when it has none to offer. */
    open: () => Promise<string | null>;
    /** Sends bytes of 16-bit PCM starting `offset` bytes into the recording; false when the session is gone. */
    send: (listenId: string, offset: number, bytes: Uint8Array) => Promise<boolean>;
    /** The recording so far, as 16 kHz float samples. */
    samples: () => Float32Array;
    everyMs?: number;
  }) {}

  start(): void {
    this.deps.open().then((id) => {
      if (this.stopped || !id) return;
      this.listenId = id;
      void this.pump();
    }, () => undefined);
    this.timer = setInterval(() => void this.pump(), this.deps.everyMs ?? 300);
  }

  /** Stops streaming. The session to name with the turn, or null when there is none to use. */
  stop(): string | null {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    return this.listenId;
  }

  /** Bytes the server has taken so far. */
  get sentBytes(): number {
    return this.sent;
  }

  private async pump(): Promise<void> {
    if (this.stopped || this.busy || !this.listenId) return;
    const bytes = toPcm16(this.deps.samples());
    if (bytes.length <= this.sent) return;
    const offset = this.sent;
    const listenId = this.listenId;
    this.busy = true;
    try {
      if (await this.deps.send(listenId, offset, bytes.subarray(offset))) this.sent = bytes.length;
      else this.listenId = null;
    } catch {
      // A piece that may not have arrived: the session no longer matches the recording, so it is not used.
      this.listenId = null;
    } finally {
      this.busy = false;
    }
  }
}
