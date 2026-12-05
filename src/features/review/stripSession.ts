import { LookRenderer } from '../../core/look/renderer';
import { faceAwareCrop } from '../../core/perception/framing';
import { renderStrip } from '../../core/strip/renderStrip';
import type { SlotContent, StripDesign } from '../../core/strip/types';
import type { SlotCapture } from '../booth/shootSession';

export interface StripSession {
  render: (design: StripDesign, slots: SlotCapture[]) => Promise<HTMLCanvasElement>;
  dispose: () => void;
}

/** Owns the GL renderer and the decoded source frames; renders run one at a time because they share both. */
export function createStripSession(): StripSession {
  const renderer = new LookRenderer(new OffscreenCanvas(1, 1));
  const decoded = new Map<SlotCapture, ImageBitmap>();
  let queue: Promise<unknown> = Promise.resolve();

  async function sourceFor(slot: SlotCapture): Promise<ImageBitmap> {
    const cached = decoded.get(slot);
    if (cached) return cached;
    const frame = slot.burst[slot.selectedIndex];
    if (!frame) throw new Error('Selected burst frame is missing');
    const bitmap = await createImageBitmap(frame.jpeg);
    decoded.set(slot, bitmap);
    return bitmap;
  }

  async function renderNow(design: StripDesign, slots: SlotCapture[]): Promise<HTMLCanvasElement> {
    for (const [slot, bitmap] of decoded) {
      if (slots.includes(slot)) continue;
      bitmap.close();
      decoded.delete(slot);
    }
    const contents: SlotContent[] = [];
    for (const [i, slot] of slots.entries()) {
      const spec = design.template.slots[i];
      if (!spec) continue;
      const source = await sourceFor(slot);
      contents.push({
        source,
        params: {
          crop: faceAwareCrop(
            slot.faces[slot.selectedIndex] ?? [],
            source.width,
            source.height,
            spec.rect.w / spec.rect.h,
          ),
          mirror: design.mirror,
          exposureGain: 1,
          grainSeed: design.seed + i * 1009,
        },
      });
    }
    return renderStrip(design, contents, renderer);
  }

  return {
    render(design, slots) {
      const next = queue.then(() => renderNow(design, slots));
      queue = next.catch(() => undefined);
      return next;
    },
    dispose() {
      for (const bitmap of decoded.values()) bitmap.close();
      decoded.clear();
      renderer.dispose();
    },
  };
}
