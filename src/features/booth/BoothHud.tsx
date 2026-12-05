import { settings } from '../../app/stores';
import { Button } from '../common/Button';
import { showFramingGuide } from './perceptionSession';
import { cancelRetake, cancelShoot, shoot } from './shootSession';

interface BoothHudProps {
  retaking: boolean;
  onStart: () => void;
  onBack: () => void;
}

const COUNTDOWN_CHOICES = [3, 5] as const;

export function BoothHud({ retaking, onStart, onBack }: BoothHudProps) {
  const { phase } = shoot.value;
  const running = phase === 'countdown' || phase === 'capturing' || phase === 'scoring';

  if (running) {
    return (
      <div class="booth-hud">
        <Button variant="ghost" onClick={retaking ? cancelRetake : cancelShoot}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div class="booth-hud">
      {phase === 'error' && <p class="booth-hud__note">That shoot failed. Try again.</p>}
      <div class="booth-hud__choices" role="group" aria-label="Countdown length">
        {COUNTDOWN_CHOICES.map((sec) => (
          <button
            key={sec}
            type="button"
            class="booth-hud__choice"
            aria-pressed={settings.value.countdownSec === sec}
            onClick={() => {
              settings.value = { ...settings.value, countdownSec: sec };
            }}
          >
            {sec} s
          </button>
        ))}
      </div>
      <button
        type="button"
        class="booth-hud__choice"
        aria-pressed={showFramingGuide.value}
        onClick={() => {
          showFramingGuide.value = !showFramingGuide.value;
        }}
      >
        Guide
      </button>
      <button
        type="button"
        class="booth-hud__choice"
        title="Auto-shutter: fire when everyone's smiling"
        aria-pressed={settings.value.autoShutter}
        onClick={() => {
          settings.value = { ...settings.value, autoShutter: !settings.value.autoShutter };
        }}
      >
        Auto-shutter
      </button>
      <Button onClick={onStart}>{retaking ? 'Retake' : 'Start'}</Button>
      {retaking && (
        <Button variant="ghost" onClick={onBack}>
          Back to review
        </Button>
      )}
    </div>
  );
}
