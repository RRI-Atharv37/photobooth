import { LookRenderer, coverCrop } from '../../core/look/renderer';
import type { LookSpec } from '../../core/look/types';
import type { SlotCapture } from '../booth/shootSession';

const THUMB_WIDTH = 480;
const THUMB_GRAIN_SEED = 1;

export async function renderLookThumbs(
  slots: SlotCapture[],
  look: LookSpec,
): Promise<ImageBitmap[]> {
  const renderer = new LookRenderer(new OffscreenCanvas(1, 1));
  renderer.setLook(look);
  const out: ImageBitmap[] = [];
  try {
    for (const slot of slots) {
      const frame = slot.burst[slot.selectedIndex];
      if (!frame) continue;
      const decoded = await createImageBitmap(frame.jpeg);
      const outW = THUMB_WIDTH;
      const outH = Math.round((THUMB_WIDTH * decoded.height) / decoded.width);
      out.push(
        await renderer.renderToBitmap(decoded, {
          crop: coverCrop(decoded.width, decoded.height, outW, outH),
          mirror: false,
          exposureGain: 1,
          outW,
          outH,
          grainSeed: THUMB_GRAIN_SEED,
          quality: 'final',
        }),
      );
      decoded.close();
    }
  } finally {
    renderer.dispose();
  }
  return out;
}
