import { effect, signal } from '@preact/signals';
import { settings } from '../../app/stores';
import type { FrameClock } from '../../core/camera/frameClock';
import { LOOKS } from '../../core/look/looks';
import { coverCrop, LookRenderer } from '../../core/look/renderer';
import { createTierController, TIER_SPECS, type QualityTier } from '../../core/look/tiers';
import { debugEnabled } from '../../debug/log';
import { WebGl2Unavailable } from '../../lib/gl/context';

export type PreviewStatus = 'live' | 'restoring' | 'unsupported';

export const previewStats = signal<{ tier: QualityTier; halation: '16f' | '8' | '-' }>({
  tier: 0,
  halation: '-',
});

function forcedTier(): QualityTier | null {
  if (!debugEnabled) return null;
  const raw = new URLSearchParams(location.search).get('tier');
  return raw === '0' || raw === '1' || raw === '2' ? (Number(raw) as QualityTier) : null;
}

function previewSize(canvas: HTMLCanvasElement, tier: QualityTier): { outW: number; outH: number } {
  const { maxW, maxH } = TIER_SPECS[tier];
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, canvas.clientWidth * dpr);
  const h = Math.max(1, canvas.clientHeight * dpr);
  const scale = Math.min(1, maxW / w, maxH / h);
  return { outW: Math.max(1, Math.round(w * scale)), outH: Math.max(1, Math.round(h * scale)) };
}

export function startPreview(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  clock: FrameClock,
  onStatus: (status: PreviewStatus) => void,
): () => void {
  let renderer: LookRenderer | null = null;
  const forced = forcedTier();
  let tier: QualityTier = forced ?? 0;
  const publish = () => {
    previewStats.value = { tier, halation: renderer?.halationFormat ?? '-' };
  };
  const controller = createTierController({
    onChange: (next) => {
      tier = next;
      publish();
    },
  });
  let lastRaf = performance.now();
  let rafId = 0;
  const tick = (now: number) => {
    if (forced === null) controller.push(now - lastRaf);
    lastRaf = now;
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  const build = () => {
    try {
      renderer = new LookRenderer(canvas);
    } catch (err) {
      if (err instanceof WebGl2Unavailable) {
        onStatus('unsupported');
        return;
      }
      throw err;
    }
    renderer.setLook(LOOKS[settings.peek().lookId]);
    publish();
    onStatus('live');
  };

  const onLost = (event: Event) => {
    // Without preventDefault the browser never fires webglcontextrestored.
    event.preventDefault();
    renderer?.dispose();
    renderer = null;
    onStatus('restoring');
  };

  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', build);
  build();

  const stopLook = effect(() => {
    const look = LOOKS[settings.value.lookId];
    renderer?.setLook(look);
  });

  const stopFrames = clock.onFrame(() => {
    if (!renderer || video.videoWidth === 0) return;
    const { outW, outH } = previewSize(canvas, tier);
    renderer.render(video, {
      crop: coverCrop(video.videoWidth, video.videoHeight, outW, outH),
      mirror: settings.peek().mirror,
      exposureGain: 1,
      outW,
      outH,
      grainSeed: 0,
      quality: tier,
    });
  });

  return () => {
    cancelAnimationFrame(rafId);
    stopFrames();
    stopLook();
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', build);
    renderer?.dispose();
    renderer = null;
  };
}
