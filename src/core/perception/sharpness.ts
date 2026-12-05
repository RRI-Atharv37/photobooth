import type { FaceBox } from './types';

const ANALYSIS_WIDTH = 160;
const MIN_SOURCE_PX = 4;
const CLIP_LUMA = 0.97;

export interface RegionStats {
  sharpRaw: number;
  meanL: number;
  clipFrac: number;
}

function varianceOfLaplacian(luma: Float32Array, w: number, h: number): number {
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v =
        (luma[i - 1] ?? 0) +
        (luma[i + 1] ?? 0) +
        (luma[i - w] ?? 0) +
        (luma[i + w] ?? 0) -
        4 * (luma[i] ?? 0);
      sum += v;
      sumSq += v * v;
      n += 1;
    }
  }
  if (n === 0) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** Sharpness, mean luma and clipped share of a normalised region, measured at a fixed 160 px width. */
export function measureRegion(bitmap: ImageBitmap, box: FaceBox): RegionStats {
  const sx = Math.min(Math.max(0, Math.floor(box.x * bitmap.width)), bitmap.width - MIN_SOURCE_PX);
  const sy = Math.min(
    Math.max(0, Math.floor(box.y * bitmap.height)),
    bitmap.height - MIN_SOURCE_PX,
  );
  const sw = Math.max(MIN_SOURCE_PX, Math.min(bitmap.width - sx, Math.ceil(box.w * bitmap.width)));
  const sh = Math.max(
    MIN_SOURCE_PX,
    Math.min(bitmap.height - sy, Math.ceil(box.h * bitmap.height)),
  );
  const w = ANALYSIS_WIDTH;
  const h = Math.max(3, Math.round((w * sh) / sw));

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx === null) throw new Error('2d context unavailable in perception worker');
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const luma = new Float32Array(w * h);
  let total = 0;
  let clipped = 0;
  for (let i = 0; i < luma.length; i++) {
    const p = i * 4;
    const l =
      (0.2126 * (data[p] ?? 0) + 0.7152 * (data[p + 1] ?? 0) + 0.0722 * (data[p + 2] ?? 0)) / 255;
    luma[i] = l;
    total += l;
    if (l > CLIP_LUMA) clipped += 1;
  }
  return {
    sharpRaw: varianceOfLaplacian(luma, w, h),
    meanL: total / luma.length,
    clipFrac: clipped / luma.length,
  };
}
