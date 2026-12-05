import { yieldToEventLoop, type AnimationSource } from './frameSource';

const MIME_CANDIDATES = [
  'video/mp4;codecs=avc1',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];
const BITS_PER_SECOND = 6_000_000;

export function recorderMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  return MIME_CANDIDATES.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Records in real time: the clip takes as long to export as it does to play. */
export async function recordVideo(
  mime: string,
  source: AnimationSource,
  fps: number,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = source.width - (source.width % 2);
  canvas.height = source.height - (source.height % 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is unavailable');

  const stream = canvas.captureStream(0);
  const [track] = stream.getVideoTracks() as [CanvasCaptureMediaStreamTrack];
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: BITS_PER_SECOND,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      resolve();
    };
  });

  const interval = 1000 / fps;
  recorder.start();
  const started = performance.now();
  try {
    let index = 0;
    for await (const frame of source.frames()) {
      signal.throwIfAborted();
      const delay = started + index * interval - performance.now();
      if (delay > 0) await wait(delay);
      ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
      track.requestFrame();
      index++;
      onProgress(index / source.count);
      await yieldToEventLoop();
    }
    await wait(interval);
    signal.throwIfAborted();
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    track.stop();
    await stopped;
  }
  return new Blob(chunks, { type: mime.split(';')[0] });
}
