import { eyesOpen, smileScore } from './scoring';
import type { FaceObservation } from './types';

const WINDOW_MS = 400;
// Preview results arrive at 10 Hz, so a full window holds 4 to 5 samples.
const MIN_SPAN_MS = 300;
const EYES_OPEN_MIN = 0.8;
const SMILE_MIN = 0.45;
const MAX_MOTION_PER_100MS = 0.01;

interface Sample {
  t: number;
  centres: { x: number; y: number }[];
  everyoneOpen: boolean;
  smile: number;
}

function toSample(faces: FaceObservation[], t: number): Sample {
  const centres = faces
    .map(({ box }) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 }))
    .sort((a, b) => a.x - b.x);
  return {
    t,
    centres,
    everyoneOpen: faces.every((face) => eyesOpen(face) > EYES_OPEN_MIN),
    smile: faces.reduce((sum, face) => sum + smileScore(face), 0) / faces.length,
  };
}

function motionPer100Ms(a: Sample, b: Sample): number {
  const dt = Math.max(1, b.t - a.t);
  let worst = 0;
  b.centres.forEach((centre, i) => {
    const prev = a.centres[i];
    if (prev) worst = Math.max(worst, Math.hypot(centre.x - prev.x, centre.y - prev.y));
  });
  return (worst / dt) * 100;
}

export function createAutoShutter(): { push(faces: FaceObservation[], t: number): boolean } {
  let samples: Sample[] = [];
  return {
    /** Returns true once the last 400 ms show everyone with open eyes, smiling and still. */
    push(faces, t) {
      if (faces.length === 0) {
        samples = [];
        return false;
      }
      const sample = toSample(faces, t);
      const last = samples[samples.length - 1];
      if (last && last.centres.length !== sample.centres.length) samples = [];
      samples.push(sample);
      samples = samples.filter((s) => t - s.t <= WINDOW_MS);
      const first = samples[0];
      if (!first || t - first.t < MIN_SPAN_MS) return false;
      return samples.every(
        (s, i) =>
          s.everyoneOpen &&
          s.smile > SMILE_MIN &&
          (i === 0 || motionPer100Ms(samples[i - 1] ?? s, s) < MAX_MOTION_PER_100MS),
      );
    },
  };
}
