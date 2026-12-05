import { effect, signal } from '@preact/signals';
import { LOOKS } from '../core/look/looks';
import type { LookId } from '../core/look/types';

export interface Settings {
  lookId: LookId;
  templateId: 'strip-4';
  countdownSec: 3 | 5;
  flash: boolean;
  mirror: boolean;
  autoShutter: boolean;
}

const STORAGE_KEY = 'pb.settings.v2';

const defaultSettings: Settings = {
  lookId: 'original',
  templateId: 'strip-4',
  countdownSec: 3,
  flash: true,
  mirror: true,
  autoShutter: false,
};

function isSettings(value: unknown): value is Settings {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<Record<keyof Settings, unknown>>;
  return (
    typeof v.lookId === 'string' &&
    v.lookId in LOOKS &&
    v.templateId === 'strip-4' &&
    (v.countdownSec === 3 || v.countdownSec === 5) &&
    typeof v.flash === 'boolean' &&
    typeof v.mirror === 'boolean' &&
    typeof v.autoShutter === 'boolean'
  );
}

function loadSettings(): Settings {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return defaultSettings;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return defaultSettings;
  }
  return isSettings(parsed) ? parsed : defaultSettings;
}

export const settings = signal<Settings>(loadSettings());

effect(() => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings.value));
});
