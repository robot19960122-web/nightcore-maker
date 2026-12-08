export const defaultSpeed = 1.25;
export const minSpeed = 1;
export const maxSpeed = 2;
export type AudioFormat = 'wav' | 'mp3';
export const pitchShift = (speed: number) => 12 * Math.log2(speed);
export const outputDuration = (sourceSeconds: number, speed: number) => sourceSeconds / speed;

/** One peak per column, drawn from all decoded channels. */
export function waveform(buffer: AudioBuffer, columns = 96): number[] {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  return Array.from({ length: columns }, (_, i) => {
    const start = Math.floor(i * buffer.length / columns);
    const end = Math.min(buffer.length, Math.max(start + 1, Math.floor((i + 1) * buffer.length / columns)));
    let peak = 0;
    for (const samples of channels) {
      for (let j = start; j < end; j++) peak = Math.max(peak, Math.abs(samples[j]));
    }
    return Math.min(peak, 1);
  });
}

function pcm16(sample: number): number {
  const bounded = Math.max(-1, Math.min(1, sample));
  return Math.round(bounded * (bounded < 0 ? 32768 : 32767));
}

const nextTask = () => new Promise<void>(resolve => setTimeout(resolve, 0));
type Progress = (fraction: number) => void;

export async function encodeWave(buffer: AudioBuffer, progress: Progress): Promise<Blob> {
  const { numberOfChannels: channels, length, sampleRate } = buffer;
  const frameBytes = channels * 2;
  const dataBytes = length * frameBytes;
  const bytes = new DataView(new ArrayBuffer(44 + dataBytes));
  const fourCC = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) bytes.setUint8(offset + i, text.charCodeAt(i));
  };
  fourCC(0, 'RIFF');
  bytes.setUint32(4, dataBytes + 36, true);
  fourCC(8, 'WAVE');
  fourCC(12, 'fmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, channels, true);
  bytes.setUint32(24, sampleRate, true);
  bytes.setUint32(28, sampleRate * frameBytes, true);
  bytes.setUint16(32, frameBytes, true);
  bytes.setUint16(34, 16, true);
  fourCC(36, 'data');
  bytes.setUint32(40, dataBytes, true);
  const samples = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let start = 0; start < length; start += 65536) {
    const end = Math.min(start + 65536, length);
    for (let i = start; i < end; i++) {
      for (const channel of samples) {
        bytes.setInt16(offset, pcm16(channel[i]), true);
        offset += 2;
      }
    }
    progress(end / length);
    if (end < length) await nextTask();
  }
  return new Blob([bytes.buffer], { type: 'audio/wav' });
}

async function encodeMp3(buffer: AudioBuffer, progress: Progress): Promise<Blob> {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const encoder = new Mp3Encoder(buffer.numberOfChannels, buffer.sampleRate, 192);
  const parts: BlobPart[] = [];
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels === 2 ? buffer.getChannelData(1) : undefined;
  const leftPcm = new Int16Array(1152);
  const rightPcm = new Int16Array(1152);
  for (let start = 0; start < buffer.length; start += 1152) {
    const count = Math.min(1152, buffer.length - start);
    for (let i = 0; i < count; i++) {
      leftPcm[i] = pcm16(left[start + i]);
      if (right) rightPcm[i] = pcm16(right[start + i]);
    }
    const frame = encoder.encodeBuffer(leftPcm.subarray(0, count), right ? rightPcm.subarray(0, count) : undefined);
    if (frame.length) parts.push(Uint8Array.from(frame));
    if (start % (1152 * 12) === 0) {
      progress((start + count) / buffer.length);
      await nextTask();
    }
  }
  parts.push(Uint8Array.from(encoder.flush()));
  progress(1);
  return new Blob(parts, { type: 'audio/mpeg' });
}

/** Export never uses the current playhead. The Web Audio resampler applies the
 * same linked tempo/pitch transform as preview's AudioBufferSourceNode. */
export async function exportNightcore(buffer: AudioBuffer, speed: number, format: AudioFormat, progress: Progress): Promise<Blob> {
  if (!Number.isFinite(speed) || speed < minSpeed || speed > maxSpeed) throw new RangeError('Invalid playback rate');
  progress(0);
  const sampleRate = format === 'mp3' ? 44100 : buffer.sampleRate;
  const channels = Math.min(2, buffer.numberOfChannels);
  const frames = Math.max(1, Math.round(outputDuration(buffer.duration, speed) * sampleRate));
  const context = new OfflineAudioContext(channels, frames, sampleRate);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = speed;
  source.connect(context.destination);
  source.start();
  const rendered = await context.startRendering();
  progress(0.25);
  const encode = format === 'wav' ? encodeWave : encodeMp3;
  return encode(rendered, fraction => progress(0.25 + fraction * 0.75));
}
