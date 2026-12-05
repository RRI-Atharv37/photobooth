import { encodeAnimation } from 'wasm-webp';
import { scaledSize, yieldToEventLoop, type AnimationSource } from './frameSource';

const WEBP_SCALE = 0.75;
const WEBP_QUALITY = 75;

export async function encodeWebp(
  source: AnimationSource,
  fps: number,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const { w, h } = scaledSize(source, WEBP_SCALE);
  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas is unavailable');

  const duration = Math.round(1000 / fps);
  const frames: { data: Uint8Array; duration: number }[] = [];
  for await (const frame of source.frames()) {
    signal.throwIfAborted();
    ctx.drawImage(frame, 0, 0, w, h);
    frames.push({ data: new Uint8Array(ctx.getImageData(0, 0, w, h).data.buffer), duration });
    onProgress((frames.length / source.count) * 0.8);
    await yieldToEventLoop();
  }
  signal.throwIfAborted();
  const bytes = await encodeAnimation(
    w,
    h,
    false,
    frames.map((f) => ({ ...f, config: { lossless: 0, quality: WEBP_QUALITY } })),
  );
  if (!bytes) throw new Error('WebP encoder produced no data');
  onProgress(1);
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/webp' });
}
