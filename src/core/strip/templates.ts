import type { TemplateId, TemplateSpec } from './types';

export const UNDER_SLOT_BAND = 40;

export const TEMPLATE_ORDER = ['strip-4', 'strip-3', 'grid-4', 'four-cut'] as const;
export type SoloTemplateId = (typeof TEMPLATE_ORDER)[number];

type Owner = 'A' | 'B' | 'any';

interface GridSpec {
  id: TemplateId;
  name: string;
  widthPx: number;
  heightPx: number;
  cols: number;
  margin: number;
  colGap: number;
  rowGap: number;
  aspect: number;
  band: number;
  minFooter: number;
  captionMode: TemplateSpec['captionMode'];
  copiesOnSheet: 1 | 2;
  collaborative: boolean;
  owner: (row: number, col: number) => Owner;
}

const anyOwner = (): Owner => 'any';

const STRIP_BASE = { widthPx: 600, heightPx: 1800, cols: 1, captionMode: 'footer' } as const;
const DUO_BASE = {
  widthPx: 1200,
  heightPx: 1800,
  cols: 2,
  margin: 48,
  colGap: 36,
  rowGap: 24,
  aspect: 4 / 3,
  band: 0,
  minFooter: 150,
  captionMode: 'none',
  copiesOnSheet: 1,
  collaborative: true,
} as const;

const SPECS: Record<TemplateId, GridSpec> = {
  'strip-4': {
    ...STRIP_BASE,
    id: 'strip-4',
    name: 'Strip of 4',
    margin: 36,
    colGap: 0,
    rowGap: 20,
    aspect: 4 / 3,
    band: 0,
    minFooter: 100,
    copiesOnSheet: 2,
    collaborative: false,
    owner: anyOwner,
  },
  'strip-3': {
    ...STRIP_BASE,
    id: 'strip-3',
    name: 'Strip of 3',
    margin: 36,
    colGap: 0,
    rowGap: 24,
    aspect: 4 / 3,
    band: 0,
    minFooter: 140,
    copiesOnSheet: 2,
    collaborative: false,
    owner: anyOwner,
  },
  'grid-4': {
    id: 'grid-4',
    name: 'Grid of 4',
    widthPx: 1800,
    heightPx: 1200,
    cols: 2,
    margin: 60,
    colGap: 30,
    rowGap: 30,
    aspect: 3 / 2,
    band: UNDER_SLOT_BAND,
    minFooter: 0,
    captionMode: 'under-slot',
    copiesOnSheet: 1,
    collaborative: false,
    owner: anyOwner,
  },
  'four-cut': {
    ...STRIP_BASE,
    id: 'four-cut',
    name: 'Four-cut',
    margin: 30,
    colGap: 0,
    rowGap: 14,
    aspect: 1.38,
    band: 0,
    minFooter: 220,
    copiesOnSheet: 2,
    collaborative: false,
    owner: anyOwner,
  },
  'duo-columns': {
    ...DUO_BASE,
    id: 'duo-columns',
    name: 'Duo columns',
    owner: (_row, col) => (col === 0 ? 'A' : 'B'),
  },
  'duo-alternate': {
    ...DUO_BASE,
    id: 'duo-alternate',
    name: 'Duo alternate',
    owner: (row, col) => ((row + col) % 2 === 0 ? 'A' : 'B'),
  },
};

const SOLO_ROWS: Partial<Record<TemplateId, number>> = {
  'strip-4': 4,
  'strip-3': 3,
  'grid-4': 2,
  'four-cut': 4,
};

/** Slots shrink uniformly (aspect kept) until the footer reaches its minimum height. */
export function layoutTemplate(id: TemplateId, framesPerPerson: 4 | 6 = 4): TemplateSpec {
  const s = SPECS[id];
  const rows = SOLO_ROWS[id] ?? framesPerPerson;
  const colW = (s.widthPx - 2 * s.margin - (s.cols - 1) * s.colGap) / s.cols;
  const bottom = s.minFooter > 0 ? s.minFooter : s.margin;
  const availH = s.heightPx - s.margin - bottom;
  const rowMaxH = (availH - (rows - 1) * s.rowGap) / rows - s.band;
  const h = Math.floor(Math.min(rowMaxH, colW / s.aspect));
  const w = Math.min(Math.floor(colW), Math.round(h * s.aspect));
  const contentH = rows * (h + s.band) + (rows - 1) * s.rowGap;
  const top = s.minFooter > 0 ? s.margin : Math.round((s.heightPx - contentH) / 2);

  const slots: TemplateSpec['slots'] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < s.cols; col++) {
      slots.push({
        rect: {
          x: Math.round(s.margin + col * (colW + s.colGap) + (colW - w) / 2),
          y: top + row * (h + s.band + s.rowGap),
          w,
          h,
        },
        aspect: s.aspect,
        owner: s.owner(row, col),
      });
    }
  }

  const footerTop = top + contentH;
  return {
    id,
    name: s.name,
    widthPx: s.widthPx,
    heightPx: s.heightPx,
    slots,
    footer:
      s.minFooter > 0 ? { x: 0, y: footerTop, w: s.widthPx, h: s.heightPx - footerTop } : null,
    captionMode: s.captionMode,
    copiesOnSheet: s.copiesOnSheet,
    collaborative: s.collaborative,
  };
}
