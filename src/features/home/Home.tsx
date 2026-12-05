import { useLocation } from 'preact-iso';
import { Button } from '../common/Button';

export function Home() {
  const { route } = useLocation();
  return (
    <main class="page">
      <h1>Photobooth</h1>
      <p class="page__pitch">A browser photobooth that never keeps a blinked frame.</p>
      <p class="page__note">
        Your camera stays on your device. Nothing is uploaded unless you choose to share a strip.
      </p>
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
