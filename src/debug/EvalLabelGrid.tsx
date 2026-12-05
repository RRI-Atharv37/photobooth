import { ThumbCanvas } from '../features/review/BurstPicker';
import type { SlotCapture } from '../features/booth/shootSession';
import type { SlotLabel } from './evalTable';

interface EvalLabelGridProps {
  slot: SlotCapture;
  slotNumber: number;
  label: SlotLabel;
  mirror: boolean;
  onChange: (label: SlotLabel) => void;
}

export function EvalLabelGrid({ slot, slotNumber, label, mirror, onChange }: EvalLabelGridProps) {
  const toggleClosed = (i: number) => {
    onChange({ ...label, closed: label.closed.map((c, j) => (j === i ? !c : c)) });
  };
  return (
    <section class="eval__slot" aria-label={`Slot ${String(slotNumber)}`}>
      <h2 class="eval__slot-title">Slot {slotNumber}</h2>
      <div class="eval__frames">
        {slot.burst.map((frame, i) => (
          <div key={frame.index} class="eval__frame">
            <button
              type="button"
              class="eval__thumb"
              aria-pressed={label.closed[i] ?? false}
              onClick={() => {
                toggleClosed(i);
              }}
            >
              <ThumbCanvas bitmap={frame.thumb} mirror={mirror} />
              <span class="eval__tags">
                {i === 0 && 'single shot '}
                {slot.bestIndex === i && 'auto pick'}
              </span>
              <span>{label.closed[i] ? 'Closed or bad' : 'Fine'}</span>
            </button>
            <div class="eval__picks">
              <button
                type="button"
                class="eval__pick"
                aria-pressed={label.human === i}
                onClick={() => {
                  onChange({
                    ...label,
                    human: i,
                    second: label.second === i ? null : label.second,
                  });
                }}
              >
                My pick
              </button>
              <button
                type="button"
                class="eval__pick"
                aria-pressed={label.second === i}
                disabled={label.human === i}
                onClick={() => {
                  onChange({ ...label, second: label.second === i ? null : i });
                }}
              >
                Runner-up
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
