import { useEffect, useState } from 'preact/hooks';
import { settings } from '../../app/stores';
import { LOOK_ORDER, LOOKS } from '../../core/look/looks';
import type { LookId } from '../../core/look/types';
import { checkRenderDeterminism } from '../../debug/determinism';
import { debugEnabled } from '../../debug/log';
import { renderLookSamples } from './lookSamples';

export function LookPicker() {
  const [samples, setSamples] = useState<Map<LookId, string>>(new Map());
  const { lookId } = settings.value;

  useEffect(() => {
    let cancelled = false;
    let urls: string[] = [];
    if (debugEnabled) void checkRenderDeterminism();
    void renderLookSamples().then((map) => {
      urls = [...map.values()];
      if (cancelled) {
        for (const url of urls) URL.revokeObjectURL(url);
        return;
      }
      setSamples(map);
    });
    return () => {
      cancelled = true;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);

  return (
    <div class="look-picker" role="group" aria-label="Look">
      {LOOK_ORDER.map((id) => {
        const url = samples.get(id);
        return (
          <button
            key={id}
            type="button"
            class="look-picker__card"
            aria-pressed={lookId === id}
            onClick={() => {
              settings.value = { ...settings.value, lookId: id };
            }}
          >
            {url ? (
              <img class="look-picker__thumb" src={url} alt="" width={240} height={180} />
            ) : (
              <span class="look-picker__thumb" />
            )}
            <span class="look-picker__name">{LOOKS[id].name}</span>
          </button>
        );
      })}
    </div>
  );
}
