import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import type { GifWorkerIn, GifWorkerOut } from './gifMessages';

declare const self: DedicatedWorkerGlobalScope;

const PALETTE_SAMPLE_FRAMES = [0, 12, 23];
const PIXEL_STRIDE = 4;
const PALETTE_COLOURS = 256;

const frames: Uint8ClampedArray[] = [];

function buildPalette(): number[][] {
  const picked = PALETTE_SAMPLE_FRAMES.map((i) => frames[Math.min(i, frames.length - 1)]).filter(
    (f): f is Uint8ClampedArray => f !== undefined,
  );
  const pixels = picked.reduce((sum, f) => sum + Math.ceil(f.length / 4 / PIXEL_STRIDE), 0);
  const sample = new Uint8Array(pixels * 4);
  let at = 0;
  for (const frame of picked) {
    for (let p = 0; p < frame.length; p += 4 * PIXEL_STRIDE) {
      sample.set(frame.subarray(p, p + 4), at);
      at += 4;
    }
  }
  return quantize(sample, PALETTE_COLOURS, { format: 'rgb565' });
}

self.onmessage = (event: MessageEvent<GifWorkerIn>) => {
  const message = event.data;
  if (message.type === 'frame') {
    frames.push(new Uint8ClampedArray(message.buffer));
    return;
  }
  const palette = buildPalette();
  const gif = GIFEncoder();
  for (const [i, rgba] of frames.entries()) {
    const index = applyPalette(rgba, palette, 'rgb565');
    gif.writeFrame(index, message.width, message.height, {
      palette: i === 0 ? palette : undefined,
      delay: message.delayMs,
      repeat: 0,
    });
    self.postMessage({ type: 'progress', done: i + 1 } satisfies GifWorkerOut);
  }
  gif.finish();
  frames.length = 0;
  const bytes = gif.bytes();
  self.postMessage({ type: 'done', bytes } satisfies GifWorkerOut, [bytes.buffer]);
};
