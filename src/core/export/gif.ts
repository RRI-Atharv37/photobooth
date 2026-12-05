import { scaledSize, yieldToEventLoop, type AnimationSource } from './frameSource';
import type { GifWorkerIn, GifWorkerOut } from './gifMessages';

const GIF_SCALE = 0.5;

export async function encodeGif(
  source: AnimationSource,
  fps: number,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const { w, h } = scaledSize(source, GIF_SCALE);
  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas is unavailable');

  const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' });
  const total = source.count * 2;
  let sent = 0;
  let encoded = 0;
  const result = new Promise<Blob>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<GifWorkerOut>) => {
      const message = event.data;
      if (message.type === 'progress') {
        encoded = message.done;
        onProgress((sent + encoded) / total);
      } else resolve(new Blob([message.bytes], { type: 'image/gif' }));
    };
    worker.onerror = (event) => {
      reject(new Error(event.message));
    };
  });
  result.catch(() => undefined);

  try {
    for await (const frame of source.frames()) {
      signal.throwIfAborted();
      ctx.drawImage(frame, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      worker.postMessage({ type: 'frame', buffer: data.buffer } satisfies GifWorkerIn, [
        data.buffer,
      ]);
      sent++;
      onProgress((sent + encoded) / total);
      await yieldToEventLoop();
    }
    signal.throwIfAborted();
    worker.postMessage({
      type: 'finish',
      width: w,
      height: h,
      delayMs: Math.round(1000 / fps),
    } satisfies GifWorkerIn);
    const abort = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => {
        reject(signal.reason as Error);
      });
    });
    return await Promise.race([result, abort]);
  } finally {
    worker.terminate();
  }
}
