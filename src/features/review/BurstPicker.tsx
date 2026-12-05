import { useEffect, useRef, useState } from 'preact/hooks';
import { debugEnabled } from '../../debug/log';
import type { SlotCapture } from '../booth/shootSession';

interface BurstPickerProps {
  slot: SlotCapture;
  slotNumber: number;
  mirror: boolean;
  onPick: (index: number) => void;
  onClose: () => void;
}

const EYES_CLOSED_BELOW = 0.5;

export function ThumbCanvas({ bitmap, mirror }: { bitmap: ImageBitmap; mirror: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    ref.current?.getContext('2d')?.drawImage(bitmap, 0, 0);
  }, [bitmap]);
  return (
    <canvas
      ref={ref}
      class={mirror ? 'burst-picker__image burst-picker__image--mirror' : 'burst-picker__image'}
      width={bitmap.width}
      height={bitmap.height}
    />
  );
}

function eyesLabel(faces: number, eyesMin: number): string {
  if (faces === 0) return 'No face';
  return eyesMin < EYES_CLOSED_BELOW ? 'Eyes closed' : 'Eyes open';
}

export function BurstPicker({ slot, slotNumber, mirror, onPick, onClose }: BurstPickerProps) {
  const [cursor, setCursor] = useState(slot.selectedIndex);
  const dialogRef = useRef<HTMLDivElement>(null);
  const count = slot.burst.length;

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
    else if (event.key === 'ArrowRight') setCursor((c) => Math.min(count - 1, c + 1));
    else if (event.key === 'ArrowLeft') setCursor((c) => Math.max(0, c - 1));
    else if (event.key === 'Enter') onPick(cursor);
    else return;
    event.preventDefault();
  };

  return (
    <div class="burst-picker" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        class="burst-picker__dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`Choose a frame for shot ${String(slotNumber)}`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <h2 class="burst-picker__title">Shot {slotNumber}</h2>
        <div class="burst-picker__row">
          {slot.burst.map((frame, i) => {
            const score = slot.scores[i];
            return (
              <button
                key={frame.index}
                type="button"
                class="burst-picker__thumb"
                aria-pressed={slot.selectedIndex === i}
                data-cursor={cursor === i}
                onClick={() => {
                  onPick(i);
                }}
              >
                <ThumbCanvas bitmap={frame.thumb} mirror={mirror} />
                {slot.bestIndex === i && <span class="burst-picker__badge">Picked</span>}
                <span class="burst-picker__eyes">
                  {score ? eyesLabel(score.faces, score.eyesMin) : ''}
                </span>
                {debugEnabled && score && (
                  <>
                    <span class="burst-picker__bar">
                      <span style={`width:${String(Math.round(score.score * 100))}%`} />
                    </span>
                    <span class="burst-picker__reason">{score.reason}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <p class="burst-picker__hint">Arrow keys to move, Enter to choose, Esc to close.</p>
      </div>
    </div>
  );
}
