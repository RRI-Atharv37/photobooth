import { useEffect } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { settings } from '../../app/stores';
import { Button } from '../common/Button';
import { disposePerception } from '../booth/perceptionSession';
import { LookPicker } from './LookPicker';
import { TemplatePicker } from './TemplatePicker';

const COUNTDOWN_CHOICES = [3, 5] as const;

export function Home() {
  const { route } = useLocation();
  useEffect(() => {
    disposePerception();
  }, []);
  return (
    <main class="page">
      <h1>Photobooth</h1>
      <p class="page__pitch">A browser photobooth that never keeps a blinked frame.</p>
      <p class="page__note">
        Your camera stays on your device. Nothing is uploaded unless you choose to share a strip.
      </p>
      <TemplatePicker />
      <LookPicker />
      <div class="home__countdown" role="group" aria-label="Countdown length">
        {COUNTDOWN_CHOICES.map((sec) => (
          <button
            key={sec}
            type="button"
            class="review__look"
            aria-pressed={settings.value.countdownSec === sec}
            onClick={() => {
              settings.value = { ...settings.value, countdownSec: sec };
            }}
          >
            {sec} s countdown
          </button>
        ))}
      </div>
      <button
        type="button"
        class="review__look"
        aria-pressed={settings.value.autoShutter}
        onClick={() => {
          settings.value = { ...settings.value, autoShutter: !settings.value.autoShutter };
        }}
      >
        Auto-shutter: fire when everyone's smiling
      </button>
      <Button
        onClick={() => {
          route('/booth');
        }}
      >
        Start
      </Button>
    </main>
  );
}
