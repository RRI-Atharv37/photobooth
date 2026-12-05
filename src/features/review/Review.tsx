import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { design as designSignal } from '../../app/stores';
import { debugEnabled } from '../../debug/log';
import { Button } from '../common/Button';
import { keepShoot, releaseShoot, retakeIndex, shoot } from '../booth/shootSession';
import { BurstPicker } from './BurstPicker';
import { CustomisePanel } from './CustomisePanel';
import { createStripSession, type StripSession } from './stripSession';

const RENDER_DEBOUNCE_MS = 150;

export function Review() {
  const { route } = useLocation();
  const state = shoot.value;
  const design = designSignal.value;
  const ready = state.phase === 'done' && design !== null;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessionRef = useRef<StripSession | null>(null);
  const [rendered, setRendered] = useState(false);
  const [renderMs, setRenderMs] = useState('');
  const [pickerIndex, setPickerIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!ready) route('/', true);
  }, [ready, route]);

  useEffect(
    () => () => {
      sessionRef.current?.dispose();
      sessionRef.current = null;
      releaseShoot();
    },
    [],
  );

  const { slots } = state;
  useEffect(() => {
    if (!design || !ready) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      sessionRef.current ??= createStripSession();
      const started = performance.now();
      void sessionRef.current.render(design, slots).then((strip) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        canvas.width = strip.width;
        canvas.height = strip.height;
        ctx.drawImage(strip, 0, 0);
        setRendered(true);
        if (debugEnabled) setRenderMs(`Render ${(performance.now() - started).toFixed(0)} ms`);
      });
    }, RENDER_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [design, slots, ready]);

  if (!design || !ready) return null;
  const { template } = design;

  const pickFrame = (slotIndex: number, selectedIndex: number) => {
    shoot.value = {
      ...state,
      slots: state.slots.map((slot, i) => (i === slotIndex ? { ...slot, selectedIndex } : slot)),
    };
    setPickerIndex(null);
  };

  const pickerSlot = pickerIndex === null ? undefined : state.slots[pickerIndex];

  const retake = (index: number) => {
    retakeIndex.value = index;
    route('/booth');
  };

  return (
    <main class="page review">
      <h1>Make it yours</h1>
      <div class="review__layout">
        <div
          class="strip-preview"
          style={`--strip-w:${String(template.widthPx)};--strip-h:${String(template.heightPx)}`}
        >
          <canvas
            ref={canvasRef}
            class="strip-preview__canvas"
            width={template.widthPx}
            height={template.heightPx}
          />
          {template.slots.map(({ rect }, i) => (
            <div
              key={i}
              class="strip-preview__slot"
              style={`left:${String((rect.x / template.widthPx) * 100)}%;top:${String((rect.y / template.heightPx) * 100)}%;width:${String((rect.w / template.widthPx) * 100)}%;height:${String((rect.h / template.heightPx) * 100)}%`}
            >
              <button
                type="button"
                class="strip-preview__retake"
                onClick={() => {
                  setPickerIndex(i);
                }}
              >
                Frames
                <span class="visually-hidden"> for shot {i + 1}</span>
              </button>
              <button
                type="button"
                class="strip-preview__retake"
                onClick={() => {
                  retake(i);
                }}
              >
                Retake
                <span class="visually-hidden"> shot {i + 1}</span>
              </button>
            </div>
          ))}
        </div>
        <CustomisePanel design={design} renderMs={renderMs} />
      </div>
      <div class="review__actions">
        <button
          type="button"
          class="btn"
          disabled={!rendered}
          onClick={() => {
            keepShoot.value = true;
            route('/result');
          }}
        >
          Finish
        </button>
        <Button
          variant="ghost"
          onClick={() => {
            route('/booth');
          }}
        >
          Shoot again
        </Button>
      </div>
      {pickerIndex !== null && pickerSlot && (
        <BurstPicker
          slot={pickerSlot}
          slotNumber={pickerIndex + 1}
          mirror={design.mirror}
          onPick={(index) => {
            pickFrame(pickerIndex, index);
          }}
          onClose={() => {
            setPickerIndex(null);
          }}
        />
      )}
    </main>
  );
}
