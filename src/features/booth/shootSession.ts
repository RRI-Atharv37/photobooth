import { signal } from '@preact/signals';
import { createDesign, design, settings } from '../../app/stores';
import { captureBurst, CaptureEncoder, type BurstFrame } from '../../core/camera/burst';
import { CLIP_AFTER_MS, CLIP_BEFORE_MS } from '../../core/camera/captureConstants';
import { fireFlash } from '../../core/camera/flash';
import type { FrameClock } from '../../core/camera/frameClock';
import type { ClipFrame, RollingBuffer } from '../../core/camera/rollingBuffer';
import { beep, shutter, unlockAudio } from '../../core/camera/sounds';
import { createAutoShutter } from '../../core/perception/autoShutter';
import { bestIndex, centreWeightedScores } from '../../core/perception/scoring';
import type { BurstScore, FaceObservation } from '../../core/perception/types';
import { getPerception, liveFaces } from './perceptionSession';

interface RawCapture {
  burst: BurstFrame[];
  clip: ClipFrame[];
}

export interface SlotCapture extends RawCapture {
  selectedIndex: number;
  bestIndex: number;
  scores: BurstScore[];
  faces: FaceObservation[][];
}

export type ShootPhase = 'idle' | 'countdown' | 'capturing' | 'scoring' | 'done' | 'error';

export interface ShootState {
  phase: ShootPhase;
  slotIndex: number;
  slotsTotal: number;
  countdownLeft: number;
  slots: SlotCapture[];
}

export interface CaptureSource {
  video: HTMLVideoElement;
  clock: FrameClock;
  buffer: RollingBuffer;
}

const AUTO_MIN_ELAPSED_MS = 1000;
const AUTO_TICK_MS = 50;
const AUTO_BADGE_MS = 1000;

export const autoBadge = signal(false);

const idleState: ShootState = {
  phase: 'idle',
  slotIndex: 0,
  slotsTotal: 0,
  countdownLeft: 0,
  slots: [],
};

export const shoot = signal<ShootState>(idleState);

/** Set by Review when it sends the user back to the booth for a single slot. */
export const retakeIndex = signal<number | null>(null);

/** Set before moving between Review and Result, which share one finished shoot. */
export const keepShoot = signal(false);

let runId = 0;

function closeSlots(slots: RawCapture[]): void {
  for (const slot of slots) {
    for (const frame of slot.burst) {
      frame.thumb.close();
      frame.scoreFrame?.close();
    }
    for (const frame of slot.clip) frame.bitmap.close();
  }
}

async function scoreSlot(raw: RawCapture): Promise<SlotCapture> {
  const perception = getPerception();
  const status = await perception.ready;
  const frames = raw.burst.flatMap((f) => (f.scoreFrame ? [f.scoreFrame] : []));
  for (const frame of raw.burst) frame.scoreFrame = null;

  let scores = centreWeightedScores(raw.burst.length);
  let faces: FaceObservation[][] = raw.burst.map(() => []);
  if (status.ok) {
    try {
      ({ scores, faces } = await perception.scoreBurst(frames));
    } catch {
      // A worker failure mid-session degrades to centre-weighted picking instead of losing the shoot.
    }
  } else {
    for (const frame of frames) frame.close();
  }
  const best = bestIndex(scores);
  return { ...raw, selectedIndex: best, bestIndex: best, scores, faces };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function trackMediaTime(clock: FrameClock): { now: () => number; stop: () => void } {
  let latest = 0;
  const stop = clock.onFrame((_now, mediaT) => {
    latest = mediaT;
  });
  return { now: () => latest, stop };
}

/** Counts down to zero, or ends early when auto-shutter sees everyone smiling. False if cancelled. */
async function runCountdown(slotIndex: number, id: number): Promise<boolean> {
  const countdownSec = settings.peek().countdownSec;
  const auto = settings.peek().autoShutter ? createAutoShutter() : null;
  const started = performance.now();
  const outcome = { fired: false };
  const hasFired = () => outcome.fired;
  let skipFirst = true;
  const stopFaces = auto
    ? liveFaces.subscribe((faces) => {
        // subscribe replays the current value, which predates this countdown.
        if (skipFirst) {
          skipFirst = false;
          return;
        }
        const now = performance.now();
        if (auto.push(faces, now) && now - started >= AUTO_MIN_ELAPSED_MS) outcome.fired = true;
      })
    : null;
  try {
    for (let left = countdownSec; left >= 1 && !hasFired(); left--) {
      shoot.value = { ...shoot.value, phase: 'countdown', slotIndex, countdownLeft: left };
      beep(false);
      const tickEnd = started + (countdownSec - left + 1) * 1000;
      while (!hasFired() && performance.now() < tickEnd) {
        await sleep(Math.min(AUTO_TICK_MS, Math.max(1, tickEnd - performance.now())));
        if (id !== runId) return false;
      }
    }
  } finally {
    stopFaces?.();
  }
  if (outcome.fired) {
    autoBadge.value = true;
    setTimeout(() => {
      autoBadge.value = false;
    }, AUTO_BADGE_MS);
  }
  shoot.value = { ...shoot.value, phase: 'countdown', slotIndex, countdownLeft: 0 };
  beep(true);
  return true;
}

async function captureSlot(
  slotIndex: number,
  source: CaptureSource,
  id: number,
  mediaTime: () => number,
): Promise<RawCapture | null> {
  const completed = await runCountdown(slotIndex, id);
  if (!completed) return null;
  const shutterT = mediaTime();
  shoot.value = { ...shoot.value, phase: 'capturing' };
  shutter();
  fireFlash(settings.peek().flash);
  const [burst, clip] = await Promise.all([
    captureBurst(source.video, source.clock, shutterT),
    source.buffer.window(shutterT - CLIP_BEFORE_MS, shutterT + CLIP_AFTER_MS),
  ]);
  const raw = { burst, clip };
  if (id !== runId) {
    closeSlots([raw]);
    return null;
  }
  return raw;
}

async function runShoot(slotsTotal: number, source: CaptureSource, id: number): Promise<void> {
  const time = trackMediaTime(source.clock);
  const results: (SlotCapture | undefined)[] = [];
  const scoring: Promise<void>[] = [];

  try {
    for (let slotIndex = 0; slotIndex < slotsTotal; slotIndex++) {
      const raw = await captureSlot(slotIndex, source, id, time.now);
      if (!raw) return;
      // Scoring overlaps the next countdown; the index is fixed at shutter time.
      scoring.push(
        scoreSlot(raw).then((slot) => {
          if (id === runId) results[slotIndex] = slot;
          else closeSlots([slot]);
        }),
      );
    }
    shoot.value = { ...shoot.value, phase: 'scoring' };
    await Promise.all(scoring);
    if (id !== runId) return;
    design.value = createDesign();
    shoot.value = {
      ...shoot.value,
      phase: 'done',
      countdownLeft: 0,
      slots: results.filter((slot) => slot !== undefined),
    };
  } catch (err) {
    if (id === runId) {
      runId += 1;
      shoot.value = { ...idleState, phase: 'error' };
    }
    throw err;
  } finally {
    time.stop();
    if (id !== runId) closeSlots(results.filter((slot) => slot !== undefined));
  }
}

async function runRetake(index: number, source: CaptureSource, id: number): Promise<void> {
  const time = trackMediaTime(source.clock);
  try {
    const raw = await captureSlot(index, source, id, time.now);
    if (!raw) return;
    shoot.value = { ...shoot.value, phase: 'scoring' };
    const slot = await scoreSlot(raw);
    if (id !== runId) {
      closeSlots([slot]);
      return;
    }
    const current = shoot.peek();
    const previous = current.slots[index];
    if (previous) closeSlots([previous]);
    shoot.value = {
      ...current,
      phase: 'done',
      countdownLeft: 0,
      slots: current.slots.map((existing, i) => (i === index ? slot : existing)),
    };
  } catch (err) {
    if (id === runId) {
      closeSlots(shoot.peek().slots);
      design.value = null;
      shoot.value = { ...idleState, phase: 'error' };
    }
    throw err;
  } finally {
    time.stop();
  }
}

export function startShoot(slotsTotal: number, source: CaptureSource): void {
  closeSlots(shoot.peek().slots);
  design.value = null;
  runId += 1;
  unlockAudio();
  shoot.value = { ...idleState, phase: 'countdown', slotsTotal, countdownLeft: 0 };
  void runShoot(slotsTotal, source, runId);
}

export function startRetake(index: number, source: CaptureSource): void {
  runId += 1;
  unlockAudio();
  shoot.value = { ...shoot.peek(), phase: 'countdown', slotIndex: index, countdownLeft: 0 };
  void runRetake(index, source, runId);
}

export function cancelRetake(): void {
  runId += 1;
  shoot.value = { ...shoot.peek(), phase: 'done', countdownLeft: 0 };
}

export function cancelShoot(): void {
  runId += 1;
  closeSlots(shoot.peek().slots);
  design.value = null;
  shoot.value = idleState;
}

export function disposeShoot(): void {
  cancelShoot();
  CaptureEncoder.dispose();
}

/** Called when Review or Result unmounts; the shoot survives a retake and a hop between the two screens. */
export function releaseShoot(): void {
  const keep = keepShoot.peek();
  keepShoot.value = false;
  if (!keep && retakeIndex.peek() === null) disposeShoot();
}

/** Leaving the booth keeps a finished shoot for the review screen; anything else is discarded. */
export function releaseCapture(): void {
  if (shoot.peek().phase === 'done') CaptureEncoder.dispose();
  else disposeShoot();
}
