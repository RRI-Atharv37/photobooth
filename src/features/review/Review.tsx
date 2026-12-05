import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { settings } from '../../app/stores';
import { CLIP_FPS } from '../../core/camera/captureConstants';
import { LOOK_ORDER, LOOKS } from '../../core/look/looks';
import { Button } from '../common/Button';
import { disposeShoot, shoot, type SlotCapture } from '../booth/shootSession';
import { renderLookThumbs } from './lookThumbs';

function SlotPreview({
  slot,
  thumb,
  label,
}: {
  slot: SlotCapture;
  thumb: ImageBitmap | undefined;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timerRef = useRef(0);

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

  const [thumbs, setThumbs] = useState<ImageBitmap[]>([]);
  const shown = useRef<ImageBitmap[]>([]);
  const { lookId } = settings.value;
  const { slots } = state;

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void renderLookThumbs(slots, LOOKS[lookId]).then((bitmaps) => {
      if (cancelled) {
        for (const bitmap of bitmaps) bitmap.close();
        return;
      }
      // Old bitmaps stay open until the new set is ready so a hover redraw never hits a closed one.
      for (const bitmap of shown.current) bitmap.close();
      shown.current = bitmaps;
      setThumbs(bitmaps);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, slots, lookId]);

  useEffect(
    () => () => {
      for (const bitmap of shown.current) bitmap.close();
      shown.current = [];
    },
    [],
  );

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
            thumb={thumbs[i]}
            label={`Shot ${String(i + 1)}, hover to play the clip`}
          />
        ))}
      </div>
      <div class="review__looks" role="group" aria-label="Look">
        {LOOK_ORDER.map((id) => LOOKS[id]).map((look) => (
          <button
            key={look.id}
            type="button"
            class="review__look"
            aria-pressed={lookId === look.id}
            onClick={() => {
              settings.value = { ...settings.value, lookId: look.id };
            }}
          >
            {look.name}
          </button>
        ))}
      </div>
      <Button onClick={shootAgain}>Shoot again</Button>
    </main>
  );
}
