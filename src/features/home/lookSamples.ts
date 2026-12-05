import { LOOK_ORDER, LOOKS } from '../../core/look/looks';
import { coverCrop, LookRenderer } from '../../core/look/renderer';
import { drawTestCard } from '../../core/look/testCard';
import type { LookId } from '../../core/look/types';

const SAMPLE_W = 240;
const SAMPLE_H = 180;
const SAMPLE_GRAIN_SEED = 7;

export async function renderLookSamples(): Promise<Map<LookId, string>> {
  const card = drawTestCard(SAMPLE_W, SAMPLE_H);
  const renderer = new LookRenderer(new OffscreenCanvas(1, 1));
  const out = new Map<LookId, string>();
  try {
    for (const id of LOOK_ORDER) {
      renderer.setLook(LOOKS[id]);
      const bitmap = await renderer.renderToBitmap(card, {
        crop: coverCrop(SAMPLE_W, SAMPLE_H, SAMPLE_W, SAMPLE_H),
        mirror: false,
        exposureGain: 1,
        outW: SAMPLE_W,
        outH: SAMPLE_H,
        grainSeed: SAMPLE_GRAIN_SEED,
        quality: 'final',
      });
      const flat = new OffscreenCanvas(SAMPLE_W, SAMPLE_H);
      flat.getContext('2d')?.drawImage(bitmap, 0, 0);
      bitmap.close();
      out.set(id, URL.createObjectURL(await flat.convertToBlob({ type: 'image/png' })));
    }
  } finally {
    renderer.dispose();
  }
  return out;
}
