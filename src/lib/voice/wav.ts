/**
 * Turns microphone samples into the 16 kHz mono 16-bit WAV that Voice Agent's speech service reads.
 * Kept free of browser APIs so it can be tested on its own.
 */

export const SPEECH_SAMPLE_RATE = 16_000;

/** Joins chunks of float samples (-1..1) recorded at `inputRate` and resamples them to `outputRate`. */
export function downsample(chunks: Float32Array[], inputRate: number, outputRate = SPEECH_SAMPLE_RATE): Float32Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const joined = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }
  if (inputRate === outputRate) return joined;
  if (inputRate < outputRate) throw new Error("The microphone rate is below the speech rate.");
  const ratio = inputRate / outputRate;
  const length = Math.floor(total / ratio);
  const out = new Float32Array(length);
  for (let index = 0; index < length; index += 1) {
    // Average the input samples that fall into this output sample: a simple low-pass that avoids aliasing.
    const start = Math.floor(index * ratio);
    const end = Math.min(total, Math.floor((index + 1) * ratio));
    let sum = 0;
    for (let cursor = start; cursor < end; cursor += 1) sum += joined[cursor];
    out[index] = end > start ? sum / (end - start) : joined[start] ?? 0;
  }
  return out;
}

/** A WAV file (RIFF, PCM 16-bit, mono) from float samples. */
export function encodeWav(samples: Float32Array, sampleRate = SPEECH_SAMPLE_RATE): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (at: number, text: string) => { for (let index = 0; index < text.length; index += 1) view.setUint8(at + index, text.charCodeAt(index)); };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index += 1) view.setInt16(44 + index * 2, toInt16(samples[index]), true);
  return buffer;
}

function toInt16(value: number): number {
  const sample = Math.max(-1, Math.min(1, value));
  return sample < 0 ? sample * 0x8000 : sample * 0x7fff;
}

/** Float samples as 16-bit little-endian PCM, the same bytes encodeWav puts after its header. */
export function toPcm16(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < samples.length; index += 1) view.setInt16(index * 2, toInt16(samples[index]), true);
  return bytes;
}

/** Loudness of a chunk, 0..1, for the level meter while recording. */
export function level(chunk: Float32Array): number {
  if (!chunk.length) return 0;
  let sum = 0;
  for (let index = 0; index < chunk.length; index += 1) sum += chunk[index] * chunk[index];
  return Math.min(1, Math.sqrt(sum / chunk.length) * 4);
}

/** Bytes of a base64 string, for playing the agent's answer. */
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
