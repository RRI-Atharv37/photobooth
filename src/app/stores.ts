import { effect, signal } from '@preact/signals';
import { LOOKS } from '../core/look/looks';
import type { LookId } from '../core/look/types';
import { formatDateText } from '../core/strip/dateStamp';
import { FRAME_COLORS } from '../core/strip/frames';
import { layoutTemplate, TEMPLATE_ORDER, type SoloTemplateId } from '../core/strip/templates';
import type { StripDesign } from '../core/strip/types';
import type { PerceptionStatus } from '../core/perception/types';
import { randomSeed } from '../lib/random';

export interface Settings {
  lookId: LookId;
  templateId: SoloTemplateId;
  copies: 1 | 2;
  countdownSec: 3 | 5;
  flash: boolean;
  mirror: boolean;
  autoShutter: boolean;
}

const STORAGE_KEY = 'pb.settings.v2';

const defaultSettings: Settings = {
  lookId: 'original',
  templateId: 'strip-4',
  copies: 2,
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
    typeof v.templateId === 'string' &&
    (TEMPLATE_ORDER as readonly string[]).includes(v.templateId) &&
    (v.copies === 1 || v.copies === 2) &&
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

/** Null until the booth creates the perception worker. */
export const perceptionStatus = signal<PerceptionStatus | null>(null);

export const design = signal<StripDesign | null>(null);
export const shotAt = signal(new Date());

export function createDesign(): StripDesign {
  const { templateId, lookId, mirror, copies } = settings.peek();
  const template = layoutTemplate(templateId);
  const { frameStyle } = LOOKS[lookId];
  const now = new Date();
  shotAt.value = now;
  return {
    template,
    lookId,
    borderColor: FRAME_COLORS[frameStyle],
    frameStyle,
    captions: template.slots.map(() => ''),
    dateStamp: 'footer',
    dateText: formatDateText('footer', now),
    decor: 'none',
    mirror,
    seed: randomSeed(),
    copies: template.copiesOnSheet === 2 ? copies : 1,
  };
}
