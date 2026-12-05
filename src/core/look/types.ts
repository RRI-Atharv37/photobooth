import type { QualityTier } from './tiers';

export type LookId = 'original' | 'classic-bw' | 'film-colour' | 'y2k' | 'four-cut';

export type FrameStyleId = 'booth-white' | 'cream' | 'black' | 'white-rounded';

export interface LutRecipe {
  matrix: [number, number, number, number, number, number, number, number, number];
  sat: number;
  curve: { toe: number; shoulder: number; gamma: number; contrast: number };
  split: {
    shadowTint: [number, number, number];
    highlightTint: [number, number, number];
    balance: number;
  };
  mono: { weights: [number, number, number] } | null;
  paper: { toe: number; shoulder: number; dmin: number } | null;
}

export interface FlashCurveParams {
  boost: number;
  rolloff: number;
}

export interface GrainParams {
  amount: number;
  size: number;
}

export interface HalationParams {
  threshold: number;
  radius: number;
  strength: number;
  tint: [number, number, number];
}

export interface VignetteParams {
  amount: number;
  inner: number;
}

export interface LookSpec {
  id: LookId;
  name: string;
  lut: LutRecipe;
  flash: FlashCurveParams;
  grain: GrainParams;
  halation: HalationParams | null;
  vignette: VignetteParams;
  softFocus: number;
  frameStyle: FrameStyleId;
  monoGrain: boolean;
}

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderParams {
  crop: CropRect;
  mirror: boolean;
  exposureGain: number;
  outW: number;
  outH: number;
  grainSeed: number;
  quality: 'final' | QualityTier;
}
