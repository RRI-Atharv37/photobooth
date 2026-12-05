import type { LookRenderer } from '../look/renderer';
import { renderStrip } from '../strip/renderStrip';
import type { SlotContent, StripDesign } from '../strip/types';

export const ANIMATION_FPS = 15;

export interface AnimationSource {
  width: number;
  height: number;
  count: number;
  /** Yields one reused canvas; the consumer must finish with it before asking for the next frame. */
  frames(): AsyncGenerator<HTMLCanvasElement, void, undefined>;
}

export function animationFrameCount(clipLength: number, boomerang: boolean): number {
  return boomerang ? 2 * clipLength - 1 : clipLength;
}

export function createAnimationSource(
  design: StripDesign,
  contents: SlotContent[],
  renderer: LookRenderer,
  boomerang: boolean,
): AnimationSource {
  const clipLength = Math.min(...contents.map((c) => c.clip.length));
  const count = animationFrameCount(clipLength, boomerang);
  const { widthPx, heightPx } = design.template;
  return {
    width: widthPx,
    height: heightPx,
    count,
    async *frames() {
      const target = document.createElement('canvas');
      for (let k = 0; k < count; k++) {
        yield await renderStrip(design, contents, renderer, k, target);
      }
    },
  };
}

export function yieldToEventLoop(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
}

export function scaledSize(source: AnimationSource, scale: number): { w: number; h: number } {
  return { w: Math.round(source.width * scale), h: Math.round(source.height * scale) };
}

export function evenSize(w: number, h: number): { w: number; h: number } {
  return { w: w - (w % 2), h: h - (h % 2) };
}
