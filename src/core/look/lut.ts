import { linearToSrgb, srgbToLinear } from '../../lib/color';
import type { LutRecipe } from './types';

const LUMA = [0.2126, 0.7152, 0.0722] as const;

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

function smoothstep(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

function paperCurve(x: number, toe: number, shoulder: number): number {
  const v = clamp01(x);
  return v < 0.5
    ? 0.5 * Math.pow(2 * v, 1 + toe * 6)
    : 1 - 0.5 * Math.pow(2 * (1 - v), 1 + shoulder * 6);
}

export function buildLutData(recipe: LutRecipe, size = 33): Uint8Array {
  const data = new Uint8Array(size * size * size * 4);
  const { matrix: m, sat, curve, split, mono, paper } = recipe;
  const shadowWeight = 2 * (1 - split.balance);
  const highlightWeight = 2 * split.balance;
  const lin: [number, number, number] = [0, 0, 0];
  const out: [number, number, number] = [0, 0, 0];

  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const lr = srgbToLinear(r / (size - 1));
        const lg = srgbToLinear(g / (size - 1));
        const lb = srgbToLinear(b / (size - 1));
        lin[0] = m[0] * lr + m[1] * lg + m[2] * lb;
        lin[1] = m[3] * lr + m[4] * lg + m[5] * lb;
        lin[2] = m[6] * lr + m[7] * lg + m[8] * lb;

        if (mono) {
          const w = mono.weights;
          const y = w[0] * lin[0] + w[1] * lin[1] + w[2] * lin[2];
          lin[0] = y;
          lin[1] = y;
          lin[2] = y;
        }

        const luma = LUMA[0] * lin[0] + LUMA[1] * lin[1] + LUMA[2] * lin[2];
        for (let c = 0; c < 3; c++) lin[c] = luma + ((lin[c] ?? 0) - luma) * sat;

        let lumaDisplay = 0;
        for (let c = 0; c < 3; c++) {
          const s = linearToSrgb(clamp01(lin[c] ?? 0));
          out[c] = s;
          lumaDisplay += (LUMA[c] ?? 0) * s;
        }

        const t = smoothstep(lumaDisplay);
        for (let c = 0; c < 3; c++) {
          let y = Math.pow(out[c] ?? 0, curve.gamma);
          y = y + (smoothstep(y) - y) * curve.contrast;
          y = curve.toe + (1 - curve.toe - curve.shoulder) * y;
          y +=
            (split.shadowTint[c] ?? 0) * (1 - t) * shadowWeight +
            (split.highlightTint[c] ?? 0) * t * highlightWeight;
          if (paper) {
            y = paper.dmin + (1 - paper.dmin) * y;
            y = paperCurve(y, paper.toe, paper.shoulder);
          }
          out[c] = y;
        }

        const i = (r + g * size + b * size * size) * 4;
        data[i] = Math.round(clamp01(out[0]) * 255);
        data[i + 1] = Math.round(clamp01(out[1]) * 255);
        data[i + 2] = Math.round(clamp01(out[2]) * 255);
        data[i + 3] = 255;
      }
    }
  }
  return data;
}
