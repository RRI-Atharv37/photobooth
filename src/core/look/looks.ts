import type { LookId, LookSpec } from './types';

export const LOOKS: Record<LookId, LookSpec> = {
  original: {
    id: 'original',
    name: 'Original',
    lut: {
      matrix: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      sat: 1,
      curve: { toe: 0, shoulder: 0, gamma: 1, contrast: 0 },
      split: { shadowTint: [0, 0, 0], highlightTint: [0, 0, 0], balance: 0.5 },
      mono: null,
      paper: null,
    },
    flash: { boost: 1, rolloff: 0 },
  },
  'classic-bw': {
    id: 'classic-bw',
    name: 'Black and white',
    lut: {
      matrix: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      sat: 1,
      curve: { toe: 0.035, shoulder: 0.05, gamma: 1.0, contrast: 0.5 },
      split: { shadowTint: [0, 0, 0], highlightTint: [0, 0, 0], balance: 0.5 },
      mono: { weights: [0.36, 0.53, 0.11] },
      paper: { toe: 0.035, shoulder: 0.05, dmin: 0.02 },
    },
    flash: { boost: 1.15, rolloff: 0.35 },
  },
  'film-colour': {
    id: 'film-colour',
    name: 'Film colour',
    lut: {
      matrix: [1.04, 0, -0.02, 0, 1, 0, -0.02, 0, 0.96],
      sat: 0.92,
      curve: { toe: 0.03, shoulder: 0.06, gamma: 1.02, contrast: 0.5 },
      split: { shadowTint: [0, 0.02, 0.04], highlightTint: [0.04, 0.02, 0], balance: 0.5 },
      mono: null,
      paper: null,
    },
    flash: { boost: 1.1, rolloff: 0.3 },
  },
};
