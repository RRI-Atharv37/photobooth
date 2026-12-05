import { useEffect, useRef } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { CLIP_FPS } from '../../core/camera/captureConstants';
import { Button } from '../common/Button';
import { disposeShoot, shoot, type SlotCapture } from '../booth/shootSession';

function SlotPreview({ slot, label }: { slot: SlotCapture; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timerRef = useRef(0);
  const thumb = slot.burst[slot.selectedIndex]?.thumb;

  const drawThumb = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (thumb && ctx) ctx.drawImage(thumb, 0, 0);
  };

  const stop = () => {
    clearInterval(timerRef.current);
    drawThumb();
  };

  const play = () => {
    clearInterval(timerRef.current);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || slot.clip.length === 0) return;
    let frame = 0;
    timerRef.current = window.setInterval(() => {
      const current = slot.clip[frame % slot.clip.length];
      if (current) ctx.drawImage(current.bitmap, 0, 0, canvas.width, canvas.height);
      frame += 1;
    }, 1000 / CLIP_FPS);
  };

  useEffect(() => {
    drawThumb();
    return () => {
      clearInterval(timerRef.current);
    };
  }, [thumb]);

  if (!thumb) return null;
  return (
    <canvas
      ref={canvasRef}
      class="review__slot"
      width={thumb.width}
      height={thumb.height}
      tabIndex={0}
      aria-label={label}
      onPointerEnter={play}
      onPointerLeave={stop}
      onFocus={play}
      onBlur={stop}
    />
  );
}

export function Review() {
  const { route } = useLocation();
  const state = shoot.value;
  const ready = state.phase === 'done';

  useEffect(() => {
    if (!ready) route('/', true);
  }, [ready, route]);

  useEffect(() => disposeShoot, []);

  if (!ready) return null;

  const shootAgain = () => {
    route('/booth');
  };

  return (
    <main class="page review">
      <h1>Review</h1>
      <div class="review__grid">
        {state.slots.map((slot, i) => (
          <SlotPreview
            key={i}
            slot={slot}
            label={`Shot ${String(i + 1)}, hover to play the clip`}
          />
        ))}
      </div>
      <Button onClick={shootAgain}>Shoot again</Button>
    </main>
  );
}
