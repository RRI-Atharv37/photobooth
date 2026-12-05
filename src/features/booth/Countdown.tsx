import { autoBadge, shoot } from './shootSession';

export function Countdown() {
  const { phase, slotIndex, slotsTotal, countdownLeft } = shoot.value;
  if (phase === 'idle' || phase === 'done' || phase === 'error') return null;
  return (
    <div class="countdown" aria-live="polite">
      {autoBadge.value && <p class="countdown__auto">Auto</p>}
      <p class="countdown__shot">
        Shot {slotIndex + 1} of {slotsTotal}
      </p>
      {phase === 'countdown' && countdownLeft > 0 && (
        <p class="countdown__number">{countdownLeft}</p>
      )}
    </div>
  );
}
