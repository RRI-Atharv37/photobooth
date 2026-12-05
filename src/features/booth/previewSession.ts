import { effect } from '@preact/signals';
import { settings } from '../../app/stores';
import type { FrameClock } from '../../core/camera/frameClock';
import { LOOKS } from '../../core/look/looks';
import { coverCrop, LookRenderer } from '../../core/look/renderer';
import { WebGl2Unavailable } from '../../lib/gl/context';

export type PreviewStatus = 'live' | 'restoring' | 'unsupported';

const MAX_W = 1280;
const MAX_H = 720;

function previewSize(canvas: HTMLCanvasElement): { outW: number; outH: number } {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, canvas.clientWidth * dpr);
  const h = Math.max(1, canvas.clientHeight * dpr);
  const scale = Math.min(1, MAX_W / w, MAX_H / h);
  return { outW: Math.max(1, Math.round(w * scale)), outH: Math.max(1, Math.round(h * scale)) };
}

export function startPreview(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  clock: FrameClock,
  onStatus: (status: PreviewStatus) => void,
): () => void {
  let renderer: LookRenderer | null = null;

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
    const { outW, outH } = previewSize(canvas);
    renderer.render(video, {
      crop: coverCrop(video.videoWidth, video.videoHeight, outW, outH),
      mirror: settings.peek().mirror,
      exposureGain: 1,
      outW,
      outH,
    });
  });

  return () => {
    stopFrames();
    stopLook();
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', build);
    renderer?.dispose();
    renderer = null;
  };
}
