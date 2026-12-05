import type { BurstScore, FaceBox, FaceObservation } from './types';
import type { RegionStats } from './sharpness';

export interface FrameMeasure {
  faces: FaceObservation[];
  stats: RegionStats;
}

export const CENTRE_BOX: FaceBox = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };

const IDEAL_CENTRE = { x: 0.5, y: 0.42 };
const EDGE_MARGIN = 0.01;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function unionBox(faces: FaceObservation[]): FaceBox {
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  for (const { box } of faces) {
    x0 = Math.min(x0, box.x);
    y0 = Math.min(y0, box.y);
    x1 = Math.max(x1, box.x + box.w);
    y1 = Math.max(y1, box.y + box.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function eyesOpen(face: FaceObservation): number {
  return 1 - smoothstep(0.3, 0.55, Math.max(face.blinkL, face.blinkR));
}

export function smileScore(face: FaceObservation): number {
  return clamp((face.smileL + face.smileR) / 2 / 0.6, 0, 1);
}

function framingScore(faces: FaceObservation[]): number {
  const union = unionBox(faces);
  const dist = Math.hypot(
    union.x + union.w / 2 - IDEAL_CENTRE.x,
    union.y + union.h / 2 - IDEAL_CENTRE.y,
  );
  const touchesEdge = faces.some(
    ({ box }) =>
      box.x <= EDGE_MARGIN ||
      box.y <= EDGE_MARGIN ||
      box.x + box.w >= 1 - EDGE_MARGIN ||
      box.y + box.h >= 1 - EDGE_MARGIN,
  );
  return (1 - clamp(dist / 0.35, 0, 1)) * (touchesEdge ? 0.5 : 1);
}

function exposureScore({ meanL, clipFrac }: RegionStats): number {
  return (
    (1 - smoothstep(0.18, 0.38, Math.abs(meanL - 0.52))) * (1 - smoothstep(0.02, 0.1, clipFrac))
  );
}

function normaliseSharpness(
  frames: FrameMeasure[],
  only: (frame: FrameMeasure) => boolean,
): number[] {
  const peak = Math.max(0, ...frames.filter(only).map((f) => f.stats.sharpRaw));
  return frames.map((f) => (peak > 0 && only(f) ? f.stats.sharpRaw / peak : 0));
}

function scoreWithoutFaces(frames: FrameMeasure[]): BurstScore[] {
  const sharp = normaliseSharpness(frames, () => true);
  const mid = (frames.length - 1) / 2;
  return frames.map((frame, index) => {
    const sharpness = sharp[index] ?? 0;
    const exposure = exposureScore(frame.stats);
    const centre = 1 - Math.abs(index - mid) / mid;
    return {
      index,
      score: 0.6 * sharpness + 0.3 * exposure + 0.1 * centre,
      faces: 0,
      eyesMin: 0,
      smile: 0,
      sharpness,
      framing: 0,
      exposure,
      reason: `no face · sharp ${sharpness.toFixed(2)} · exp ${exposure.toFixed(2)}`,
    };
  });
}

export function scoreBurstFrames(frames: FrameMeasure[]): BurstScore[] {
  const maxFaces = Math.max(0, ...frames.map((f) => f.faces.length));
  if (maxFaces === 0) return scoreWithoutFaces(frames);

  const sharp = normaliseSharpness(frames, (f) => f.faces.length > 0);
  return frames.map(({ faces, stats }, index) => {
    if (faces.length === 0) {
      return {
        index,
        score: 0,
        faces: 0,
        eyesMin: 0,
        smile: 0,
        sharpness: 0,
        framing: 0,
        exposure: 0,
        reason: 'no face in this frame',
      };
    }
    const eyesMin = Math.min(...faces.map(eyesOpen));
    const smile = faces.reduce((sum, f) => sum + smileScore(f), 0) / faces.length;
    const sharpness = sharp[index] ?? 0;
    const framing = framingScore(faces);
    const exposure = exposureScore(stats);
    let score = 0.4 * eyesMin + 0.2 * smile + 0.2 * sharpness + 0.1 * framing + 0.1 * exposure;
    if (eyesMin < 0.3) score *= 0.3;
    if (faces.length < maxFaces) score *= 0.5;
    return {
      index,
      score,
      faces: faces.length,
      eyesMin,
      smile,
      sharpness,
      framing,
      exposure,
      reason: `eyes ${eyesMin.toFixed(2)} · smile ${smile.toFixed(2)} · sharp ${sharpness.toFixed(2)} · frame ${framing.toFixed(2)} · exp ${exposure.toFixed(2)}`,
    };
  });
}

/** Ties go to the lower index. */
export function bestIndex(scores: BurstScore[]): number {
  let best = 0;
  let bestScore = -Infinity;
  for (const entry of scores) {
    if (entry.score > bestScore) {
      best = entry.index;
      bestScore = entry.score;
    }
  }
  return best;
}

/** Used when face perception is unavailable: the frame nearest the middle of the burst wins. */
export function centreWeightedScores(count: number): BurstScore[] {
  const mid = (count - 1) / 2;
  return Array.from({ length: count }, (_, index) => {
    const centre = 1 - Math.abs(index - mid) / mid;
    return {
      index,
      score: centre,
      faces: 0,
      eyesMin: 0,
      smile: 0,
      sharpness: 0,
      framing: 0,
      exposure: 0,
      reason: 'not analysed',
    };
  });
}
