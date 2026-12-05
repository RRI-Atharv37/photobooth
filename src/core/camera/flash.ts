import { signal } from '@preact/signals';

export interface FlashState {
  key: number;
  enabled: boolean;
}

export const flashSignal = signal<FlashState | null>(null);

export function fireFlash(enabled: boolean): void {
  flashSignal.value = { key: performance.now(), enabled };
}
