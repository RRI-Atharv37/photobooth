import { LOOK_ORDER, LOOKS } from '../core/look/looks';
import { coverCrop, LookRenderer } from '../core/look/renderer';
import { drawTestCard } from '../core/look/testCard';
import { debugLog } from './log';

const W = 240;
const H = 180;

async function readPixels(
  renderer: LookRenderer,
  card: OffscreenCanvas,
): Promise<Uint8ClampedArray> {
  const bitmap = await renderer.renderToBitmap(card, {
    crop: coverCrop(W, H, W, H),
    mirror: false,
    exposureGain: 1,
    outW: W,
    outH: H,
    grainSeed: 42,
    quality: 'final',
  });
  const flat = new OffscreenCanvas(W, H);
  const ctx = flat.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return ctx.getImageData(0, 0, W, H).data;
}

export async function checkRenderDeterminism(): Promise<void> {
  const card = drawTestCard(W, H);
  const renderer = new LookRenderer(new OffscreenCanvas(1, 1));
  try {
    for (const id of LOOK_ORDER) {
      renderer.setLook(LOOKS[id]);
      const a = await readPixels(renderer, card);
      const b = await readPixels(renderer, card);
      debugLog(`determinism ${id} identical: ${String(a.every((v, i) => v === b[i]))}`);
    }
  } finally {
    renderer.dispose();
  }
}
