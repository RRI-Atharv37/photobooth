import { effect, signal } from '@preact/signals';

export interface Settings {
  lookId: 'classic-bw';
  templateId: 'strip-4';
  countdownSec: 3 | 5;
  flash: boolean;
  mirror: boolean;
  autoShutter: boolean;
}

const STORAGE_KEY = 'pb.settings.v1';

const defaultSettings: Settings = {
  lookId: 'classic-bw',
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
    v.lookId === 'classic-bw' &&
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
