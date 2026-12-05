export type QualityTier = 0 | 1 | 2;

export const TIER_SPECS: Record<
  QualityTier,
  { maxW: number; maxH: number; halationScale: number }
> = {
  0: { maxW: 1280, maxH: 720, halationScale: 0.5 },
  1: { maxW: 960, maxH: 540, halationScale: 0.25 },
  2: { maxW: 640, maxH: 360, halationScale: 0 },
};

const DOWN_WINDOW_MS = 2000;
const DOWN_MEAN_MS = 22;
const UP_WINDOW_MS = 6000;
const UP_MEAN_MS = 12;
const MIN_HOLD_MS = 10000;
// A hidden tab delivers one huge delta; counting it would drop the tier for no reason.
const STALL_MS = 250;

export interface TierController {
  push(deltaMs: number): void;
}

export function createTierController({
  onChange,
}: {
  onChange: (tier: QualityTier) => void;
}): TierController {
  let tier: QualityTier = 0;
  let sinceChange = 0;
  let downSum = 0;
  let downCount = 0;
  let downElapsed = 0;
  let upSum = 0;
  let upCount = 0;
  let upElapsed = 0;

  const change = (next: QualityTier) => {
    tier = next;
    sinceChange = 0;
    downSum = downCount = downElapsed = 0;
    upSum = upCount = upElapsed = 0;
    onChange(next);
  };

  return {
    push(deltaMs) {
      if (deltaMs > STALL_MS) return;
      sinceChange += deltaMs;
      downSum += deltaMs;
      downCount += 1;
      downElapsed += deltaMs;
      upSum += deltaMs;
      upCount += 1;
      upElapsed += deltaMs;

      if (downElapsed >= DOWN_WINDOW_MS) {
        const slow = downSum / downCount > DOWN_MEAN_MS;
        downSum = downCount = downElapsed = 0;
        if (slow && tier < 2 && sinceChange >= MIN_HOLD_MS) {
          change((tier + 1) as QualityTier);
          return;
        }
      }
      if (upElapsed >= UP_WINDOW_MS) {
        const fast = upSum / upCount < UP_MEAN_MS;
        upSum = upCount = upElapsed = 0;
        if (fast && tier > 0 && sinceChange >= MIN_HOLD_MS) change((tier - 1) as QualityTier);
      }
    },
  };
}
