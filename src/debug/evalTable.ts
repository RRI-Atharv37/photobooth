import type { SlotCapture } from '../features/booth/shootSession';

export interface SlotLabel {
  closed: boolean[];
  human: number | null;
  second: number | null;
}

export interface EvalRow {
  session: number;
  slot: number;
  faces: number;
  singleClosed: boolean;
  autoClosed: boolean;
  humanIndex: number;
  autoIndex: number;
  agree: boolean;
  autoScore: number;
  humanScore: number;
  humanSecondIndex: number | '';
}

export interface EvalSummary {
  slots: number;
  singleClosedRate: number;
  autoClosedRate: number;
  agreementRate: number;
  top2Rate: number;
}

// The single-shot frame is the burst frame at the shutter, which is index 0.
const SINGLE_SHOT_INDEX = 0;

export function buildRow(
  session: number,
  slotNumber: number,
  slot: SlotCapture,
  label: SlotLabel,
): EvalRow | null {
  if (label.human === null) return null;
  const autoIndex = slot.bestIndex;
  return {
    session,
    slot: slotNumber,
    faces: Math.max(0, ...slot.faces.map((f) => f.length)),
    singleClosed: label.closed[SINGLE_SHOT_INDEX] ?? false,
    autoClosed: label.closed[autoIndex] ?? false,
    humanIndex: label.human,
    autoIndex,
    agree: autoIndex === label.human,
    autoScore: slot.scores[autoIndex]?.score ?? 0,
    humanScore: slot.scores[label.human]?.score ?? 0,
    humanSecondIndex: label.second ?? '',
  };
}

export function summarise(rows: EvalRow[]): EvalSummary | null {
  if (rows.length === 0) return null;
  const rate = (hit: (row: EvalRow) => boolean) => rows.filter(hit).length / rows.length;
  return {
    slots: rows.length,
    singleClosedRate: rate((r) => r.singleClosed),
    autoClosedRate: rate((r) => r.autoClosed),
    agreementRate: rate((r) => r.agree),
    top2Rate: rate((r) => r.agree || r.autoIndex === r.humanSecondIndex),
  };
}

const CSV_COLUMNS: (keyof EvalRow)[] = [
  'session',
  'slot',
  'faces',
  'singleClosed',
  'autoClosed',
  'humanIndex',
  'autoIndex',
  'agree',
  'autoScore',
  'humanScore',
  'humanSecondIndex',
];

function csvCell(value: EvalRow[keyof EvalRow]): string {
  return typeof value === 'number' && !Number.isInteger(value) ? value.toFixed(4) : String(value);
}

export function toCsv(rows: EvalRow[]): string {
  const lines = rows.map((row) => CSV_COLUMNS.map((key) => csvCell(row[key])).join(','));
  return [CSV_COLUMNS.join(','), ...lines].join('\n') + '\n';
}

export function downloadCsv(rows: EvalRow[]): void {
  const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `best-of-burst-${stamp}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
