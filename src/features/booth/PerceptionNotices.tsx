import { perceptionStatus } from '../../app/stores';
import { lightHint } from './perceptionSession';

export function PerceptionNotices() {
  const status = perceptionStatus.value;
  return (
    <div class="perception-notices" aria-live="polite">
      {status?.ok === false && (
        <p class="perception-notices__chip">
          Smart frame picking is unavailable on this device — you can still choose frames yourself.
        </p>
      )}
      {lightHint.value && (
        <p class="perception-notices__chip">
          It's a bit dark — face a window or lamp. The flash will help too.
        </p>
      )}
    </div>
  );
}
