"use client";

import { downsample, encodeWav, level, SPEECH_SAMPLE_RATE } from "@/src/lib/voice/wav";

/** Longest single recording; the server refuses anything over 30 seconds. */
export const MAX_RECORDING_SECONDS = 28;

export type MicrophoneProblem = "unsupported" | "denied" | "missing" | "failed";

/**
 * Push-to-talk recording from the browser's microphone. Open once per call (asks for the microphone), then
 * start() while the button is held and stop() to get a WAV ready to send. Close at the end of the call so the
 * browser's recording indicator goes away.
 */
export class PushToTalkRecorder {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];
  private recording = false;
  private startedAt = 0;

  constructor(private readonly onLevel: (value: number) => void = () => {}, private readonly onLimit: () => void = () => {}) {}

  static supported() {
    return typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && typeof AudioContext !== "undefined";
  }

  async open(): Promise<void> {
    if (this.stream) return;
    if (!PushToTalkRecorder.supported()) throw problem("unsupported");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (error) {
      const name = (error as { name?: string }).name;
      throw problem(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" ? "missing" : "failed");
    }
    this.context = new AudioContext();
    this.source = this.context.createMediaStreamSource(this.stream);
    // ScriptProcessorNode works in every browser without loading a worklet module; the chunks are small.
    this.processor = this.context.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = (event) => {
      if (!this.recording) return;
      const chunk = new Float32Array(event.inputBuffer.getChannelData(0));
      this.chunks.push(chunk);
      this.onLevel(level(chunk));
      if ((performance.now() - this.startedAt) / 1000 >= MAX_RECORDING_SECONDS) this.onLimit();
    };
    this.source.connect(this.processor);
    this.processor.connect(this.context.destination);
  }

  get isOpen() {
    return this.stream !== null;
  }

  async start(): Promise<void> {
    if (!this.context) await this.open();
    if (this.context?.state === "suspended") await this.context.resume();
    this.chunks = [];
    this.startedAt = performance.now();
    this.recording = true;
  }

  /** What has been recorded so far, at 16 kHz, without stopping: for streaming it while the caller speaks. */
  samples(): Float32Array {
    if (!this.recording) return new Float32Array(0);
    return downsample(this.chunks, this.context?.sampleRate ?? SPEECH_SAMPLE_RATE);
  }

  /** The recording as 16 kHz WAV, and how long it is. */
  stop(): { wav: Blob; seconds: number } {
    this.recording = false;
    this.onLevel(0);
    const rate = this.context?.sampleRate ?? SPEECH_SAMPLE_RATE;
    const samples = downsample(this.chunks, rate);
    this.chunks = [];
    return { wav: new Blob([encodeWav(samples)], { type: "audio/wav" }), seconds: samples.length / SPEECH_SAMPLE_RATE };
  }

  async close(): Promise<void> {
    this.recording = false;
    this.processor?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    await this.context?.close().catch(() => undefined);
    this.stream = null;
    this.context = null;
    this.source = null;
    this.processor = null;
  }
}

function problem(kind: MicrophoneProblem) {
  return Object.assign(new Error(kind), { microphone: kind });
}

export function microphoneProblem(error: unknown): MicrophoneProblem | null {
  return (error as { microphone?: MicrophoneProblem })?.microphone ?? null;
}
