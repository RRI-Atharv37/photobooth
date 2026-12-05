export interface FaceBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Box and landmarks are normalised 0..1 in unmirrored source coordinates. */
export interface FaceObservation {
  box: FaceBox;
  landmarks: Float32Array;
  blinkL: number;
  blinkR: number;
  smileL: number;
  smileR: number;
}

export interface BurstScore {
  index: number;
  score: number;
  faces: number;
  eyesMin: number;
  smile: number;
  sharpness: number;
  framing: number;
  exposure: number;
  reason: string;
}

export interface TrackResult {
  faces: FaceObservation[];
  faceLuma: number | null;
}

export interface ScoredBurst {
  scores: BurstScore[];
  faces: FaceObservation[][];
}

export type PerceptionStatus = { ok: true; delegate: 'GPU' | 'CPU' } | { ok: false };

export interface PerceptionStats {
  trackMs: number;
  scoreMs: number;
}

export interface PerceptionClient {
  ready: Promise<PerceptionStatus>;
  stats: PerceptionStats;
  trackPreview(frame: ImageBitmap, t: number): Promise<TrackResult>;
  scoreBurst(frames: ImageBitmap[]): Promise<ScoredBurst>;
  dispose(): void;
}

export type WorkerRequest =
  | { kind: 'init'; wasmBase: string; faceModel: string }
  | { kind: 'track'; frame: ImageBitmap; t: number }
  | { kind: 'score'; frames: ImageBitmap[] };

export type ToWorker = WorkerRequest & { id: number };

export type FromWorker =
  { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string };
