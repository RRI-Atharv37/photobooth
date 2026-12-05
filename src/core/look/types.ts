export type LookId = 'original' | 'classic-bw' | 'film-colour';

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

export interface LookSpec {
  id: LookId;
  name: string;
  lut: LutRecipe;
  flash: FlashCurveParams;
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
}
