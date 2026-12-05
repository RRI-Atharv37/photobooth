import { effect } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { coverCrop } from '../../core/look/renderer';
import { faceAwareCrop } from '../../core/perception/framing';
import { liveFaces, showFramingGuide } from './perceptionSession';

interface FramingGuideProps {
  video: HTMLVideoElement;
  mirror: boolean;
  slotAspect: number;
}

const GUIDE_RADIUS_PX = 14;

export function FramingGuide({ video, mirror, slotAspect }: FramingGuideProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(
    () =>
      effect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const faces = liveFaces.value;
        const visible = showFramingGuide.value;
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.clearRect(0, 0, w, h);
        if (!visible || faces.length === 0 || video.videoWidth === 0 || w === 0 || h === 0) return;

        const crop = faceAwareCrop(faces, video.videoWidth, video.videoHeight, slotAspect);
        const shown = coverCrop(video.videoWidth, video.videoHeight, w, h);
        const u = (crop.x - shown.x) / shown.w;
        const v = (crop.y - shown.y) / shown.h;
        const uw = crop.w / shown.w;
        const vh = crop.h / shown.h;
        ctx.strokeStyle = 'rgb(246 242 234 / 85%)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.roundRect((mirror ? 1 - u - uw : u) * w, v * h, uw * w, vh * h, GUIDE_RADIUS_PX);
        ctx.stroke();
      }),
    [video, mirror, slotAspect],
  );

  return <canvas ref={canvasRef} class="framing-guide" aria-hidden="true" />;
}
