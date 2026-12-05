import { debugLog } from '../../debug/log';
import { ANIMATION_FPS, animationFrameCount } from '../../core/export/frameSource';
import type { LookRenderer } from '../../core/look/renderer';
import { renderStrip } from '../../core/strip/renderStrip';
import type { SlotContent, StripDesign } from '../../core/strip/types';

const ON_DEMAND_LIMIT_MS = 50;
const PROBE_FRAMES = 3;
const PRERENDER_MAX_HEIGHT = 600;
const FRAME_MS = 1000 / ANIMATION_FPS;

export interface LivePlayerHandle {
  dispose: () => void;
}

/**
 * Plays the boomerang clip into `display`. Frames are rendered on demand when that keeps up with 15 fps;
 * otherwise all frames are rendered once up front at display size.
 */
export function startLivePlayer(
  display: HTMLCanvasElement,
  design: StripDesign,
  contents: SlotContent[],
  renderer: LookRenderer,
  onPreparing: (preparing: boolean) => void,
): LivePlayerHandle {
  const count = animationFrameCount(Math.min(...contents.map((c) => c.clip.length)), true);
  const scratch = document.createElement('canvas');
  const bitmaps: ImageBitmap[] = [];
  const state = { disposed: false };
  const isDisposed = (): boolean => state.disposed;
  let raf = 0;

  const paint = (source: CanvasImageSource) => {
    display.getContext('2d')?.drawImage(source, 0, 0, display.width, display.height);
  };

  const loop = (draw: (k: number) => Promise<void> | void) => {
    let k = 0;
    let last = performance.now();
    let busy = false;
    const tick = (now: number) => {
      if (state.disposed) return;
      raf = requestAnimationFrame(tick);
      if (busy || now - last < FRAME_MS) return;
      last = now - ((now - last) % FRAME_MS);
      busy = true;
      k = (k + 1) % count;
      void Promise.resolve(draw(k)).then(() => {
        busy = false;
      });
    };
    raf = requestAnimationFrame(tick);
  };

  const run = async () => {
    const { widthPx, heightPx } = design.template;
    const times: number[] = [];
    for (let k = 0; k < PROBE_FRAMES && !state.disposed; k++) {
      const started = performance.now();
      await renderStrip(design, contents, renderer, k, scratch);
      times.push(performance.now() - started);
      if (k === 0) {
        display.width = widthPx;
        display.height = heightPx;
        paint(scratch);
      }
    }
    if (isDisposed()) return;
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    debugLog(`live strip: mean frame ${mean.toFixed(0)} ms`);

    if (mean <= ON_DEMAND_LIMIT_MS) {
      loop(async (k) => {
        await renderStrip(design, contents, renderer, k, scratch);
        if (!state.disposed) paint(scratch);
      });
      return;
    }

    onPreparing(true);
    const height = Math.min(PRERENDER_MAX_HEIGHT, heightPx);
    const width = Math.round((widthPx * height) / heightPx);
    display.width = width;
    display.height = height;
    for (let k = 0; k < count; k++) {
      await renderStrip(design, contents, renderer, k, scratch);
      const bitmap = await createImageBitmap(scratch, {
        resizeWidth: width,
        resizeHeight: height,
        resizeQuality: 'high',
      });
      if (isDisposed()) {
        bitmap.close();
        return;
      }
      bitmaps.push(bitmap);
    }
    onPreparing(false);
    loop((k) => {
      const bitmap = bitmaps[k];
      if (bitmap) paint(bitmap);
    });
  };

  void run();

  return {
    dispose() {
      state.disposed = true;
      cancelAnimationFrame(raf);
      for (const bitmap of bitmaps) bitmap.close();
      bitmaps.length = 0;
    },
  };
}
