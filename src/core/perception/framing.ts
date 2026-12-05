import type { CropRect } from '../look/types';
import { unionBox } from './scoring';
import type { FaceObservation } from './types';

const FACE_HEIGHT_TARGETS = [0.34, 0.3, 0.26] as const;
const MIN_CROP_H = 0.45;
const EMPTY_FRAME_CENTRE = { x: 0.5, y: 0.45 };
const CHIN_BIAS = 0.08;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function fitCrop(
  cropH: number,
  cx: number,
  cy: number,
  srcW: number,
  srcH: number,
  slotAspect: number,
): CropRect {
  let h = cropH;
  let w = (h * slotAspect * srcH) / srcW;
  if (w > 1) {
    h /= w;
    w = 1;
  }
  return { x: clamp(cx - w / 2, 0, 1 - w), y: clamp(cy - h / 2, 0, 1 - h), w, h };
}

/** Crop in unmirrored source UV; the renderer mirrors after cropping. */
export function faceAwareCrop(
  faces: FaceObservation[],
  srcW: number,
  srcH: number,
  slotAspect: number,
  targetFaceH?: number,
): CropRect {
  if (faces.length === 0) {
    return fitCrop(1, EMPTY_FRAME_CENTRE.x, EMPTY_FRAME_CENTRE.y, srcW, srcH, slotAspect);
  }
  const union = unionBox(faces);
  const heights = faces.map((f) => f.box.h).sort((a, b) => a - b);
  const mid = Math.floor(heights.length / 2);
  const faceH =
    heights.length % 2 === 1
      ? (heights[mid] ?? 0)
      : ((heights[mid - 1] ?? 0) + (heights[mid] ?? 0)) / 2;
  const target = targetFaceH ?? FACE_HEIGHT_TARGETS[Math.min(faces.length, 3) - 1] ?? 0.26;
  const cropH = clamp(faceH / target, MIN_CROP_H, 1);
  return fitCrop(
    cropH,
    union.x + union.w / 2,
    union.y + union.h / 2 + CHIN_BIAS * cropH,
    srcW,
    srcH,
    slotAspect,
  );
}
