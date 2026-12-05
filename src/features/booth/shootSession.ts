import { signal } from '@preact/signals';
import { settings } from '../../app/stores';
import { captureBurst, CaptureEncoder, type BurstFrame } from '../../core/camera/burst';
import { CLIP_AFTER_MS, CLIP_BEFORE_MS } from '../../core/camera/captureConstants';
import { fireFlash } from '../../core/camera/flash';
import type { FrameClock } from '../../core/camera/frameClock';
import type { ClipFrame, RollingBuffer } from '../../core/camera/rollingBuffer';
import { beep, shutter, unlockAudio } from '../../core/camera/sounds';

export interface SlotCapture {
  burst: BurstFrame[];
  selectedIndex: number;
  clip: ClipFrame[];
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

const idleState: ShootState = {
  phase: 'idle',
  slotIndex: 0,
  slotsTotal: 0,
  countdownLeft: 0,
  slots: [],
};

// Sprint 06 replaces this with the scored pick.
const PLACEHOLDER_SELECTED_INDEX = 3;

export const shoot = signal<ShootState>(idleState);

let runId = 0;

function closeSlots(slots: SlotCapture[]): void {
  for (const slot of slots) {
    for (const frame of slot.burst) frame.thumb.close();
    for (const frame of slot.clip) frame.bitmap.close();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runShoot(slotsTotal: number, source: CaptureSource, id: number): Promise<void> {
  let latestMediaT = 0;
  const offClock = source.clock.onFrame((_now, mediaT) => {
    latestMediaT = mediaT;
  });
  const slots: SlotCapture[] = [];

  try {
    for (let slotIndex = 0; slotIndex < slotsTotal; slotIndex++) {
      const countdownSec = settings.peek().countdownSec;
      for (let left = countdownSec; left >= 1; left--) {
        shoot.value = { ...shoot.value, phase: 'countdown', slotIndex, countdownLeft: left };
        beep(false);
        await sleep(1000);
        if (id !== runId) return;
      }
      shoot.value = { ...shoot.value, phase: 'countdown', slotIndex, countdownLeft: 0 };
      beep(true);

      const shutterT = latestMediaT;
      shoot.value = { ...shoot.value, phase: 'capturing' };
      shutter();
      fireFlash(settings.peek().flash);
      const [burst, clip] = await Promise.all([
        captureBurst(source.video, source.clock, shutterT),
        source.buffer.window(shutterT - CLIP_BEFORE_MS, shutterT + CLIP_AFTER_MS),
      ]);
      const slot: SlotCapture = { burst, selectedIndex: PLACEHOLDER_SELECTED_INDEX, clip };
      if (id !== runId) {
        closeSlots([slot]);
        return;
      }

      shoot.value = { ...shoot.value, phase: 'scoring' };
      slots.push(slot);
      shoot.value = { ...shoot.value, slots: [...slots] };
    }
    shoot.value = { ...shoot.value, phase: 'done', countdownLeft: 0 };
  } catch (err) {
    if (id === runId) {
      closeSlots(slots);
      shoot.value = { ...idleState, phase: 'error' };
    }
    throw err;
  } finally {
    offClock();
  }
}

export function startShoot(slotsTotal: number, source: CaptureSource): void {
  closeSlots(shoot.peek().slots);
  runId += 1;
  unlockAudio();
  shoot.value = { ...idleState, phase: 'countdown', slotsTotal, countdownLeft: 0 };
  void runShoot(slotsTotal, source, runId);
}

export function cancelShoot(): void {
  runId += 1;
  closeSlots(shoot.peek().slots);
  shoot.value = idleState;
}

export function disposeShoot(): void {
  cancelShoot();
  CaptureEncoder.dispose();
}

/** Leaving the booth keeps a finished shoot for the review screen; anything else is discarded. */
export function releaseCapture(): void {
  if (shoot.peek().phase === 'done') CaptureEncoder.dispose();
  else disposeShoot();
}
