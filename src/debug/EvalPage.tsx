import { useCallback, useEffect, useState } from 'preact/hooks';
import { settings } from '../app/stores';
import Booth from '../features/booth/Booth';
import { cancelShoot, shoot, type SlotCapture } from '../features/booth/shootSession';
import { Button } from '../features/common/Button';
import { EvalLabelGrid } from './EvalLabelGrid';
import { buildRow, downloadCsv, summarise, type EvalRow, type SlotLabel } from './evalTable';

function percent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function emptyLabels(slots: SlotCapture[]): SlotLabel[] {
  return slots.map((slot) => ({
    closed: slot.burst.map(() => false),
    human: null,
    second: null,
  }));
}

function EvalSummaryPanel({ rows }: { rows: EvalRow[] }) {
  const summary = summarise(rows);
  if (!summary) return <p class="eval__summary">No data yet</p>;
  return (
    <div class="eval__summary">
      <ul>
        <li>Slots: {summary.slots}</li>
        <li>Single-shot closed-eye rate: {percent(summary.singleClosedRate)}</li>
        <li>Best-of-burst closed-eye rate: {percent(summary.autoClosedRate)}</li>
        <li>Auto and human agree: {percent(summary.agreementRate)}</li>
        <li>Auto pick in human top 2: {percent(summary.top2Rate)}</li>
      </ul>
      <Button
        onClick={() => {
          downloadCsv(rows);
        }}
      >
        Download CSV
      </Button>
    </div>
  );
}

export default function EvalPage() {
  const [rows, setRows] = useState<EvalRow[]>([]);
  const [session, setSession] = useState(1);
  const [labelling, setLabelling] = useState<{ slots: SlotCapture[]; labels: SlotLabel[] } | null>(
    null,
  );

  useEffect(() => {
    const before = settings.peek();
    settings.value = { ...before, templateId: 'strip-4', countdownSec: 3 };
    return () => {
      settings.value = before;
      cancelShoot();
    };
  }, []);

  const onFinished = useCallback(() => {
    const { slots } = shoot.peek();
    setLabelling({ slots, labels: emptyLabels(slots) });
  }, []);

  const complete = labelling?.labels.every((label) => label.human !== null) ?? false;

  const saveSession = () => {
    if (!labelling) return;
    const added = labelling.slots.flatMap((slot, i) => {
      const label = labelling.labels[i];
      const row = label ? buildRow(session, i + 1, slot, label) : null;
      return row ? [row] : [];
    });
    setRows((prev) => [...prev, ...added]);
    cancelShoot();
    setLabelling(null);
    setSession((n) => n + 1);
  };

  if (!labelling) {
    return (
      <div>
        <Booth onFinished={onFinished} />
        <div class="eval__panel">
          <p role="status">Eval session {session}</p>
          <EvalSummaryPanel rows={rows} />
        </div>
      </div>
    );
  }

  return (
    <main class="page eval">
      <h1>Label session {session}</h1>
      <p class="page__note">
        Click a frame to mark it as eyes closed or bad. Choose your pick for every slot. A runner-up
        is optional.
      </p>
      {labelling.slots.map((slot, i) => {
        const label = labelling.labels[i];
        if (!label) return null;
        return (
          <EvalLabelGrid
            key={slot.burst[0]?.index ?? i}
            slot={slot}
            slotNumber={i + 1}
            label={label}
            mirror={settings.value.mirror}
            onChange={(next) => {
              setLabelling({
                ...labelling,
                labels: labelling.labels.map((existing, j) => (j === i ? next : existing)),
              });
            }}
          />
        );
      })}
      <div class="eval__bar">
        <Button onClick={saveSession}>
          {complete ? 'Save session' : 'Save labelled slots only'}
        </Button>
        <EvalSummaryPanel rows={rows} />
      </div>
    </main>
  );
}
