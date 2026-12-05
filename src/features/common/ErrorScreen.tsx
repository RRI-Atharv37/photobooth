import { useLocation } from 'preact-iso';
import type { CameraError } from '../../core/camera/camera';
import { Button } from './Button';

export type ErrorKind = CameraError | 'disconnected';

const MESSAGES: Record<ErrorKind, string> = {
  denied:
    "Camera access is blocked. Allow it in the address bar's site settings, then press Try again.",
  'not-found': 'No camera found.',
  'in-use': 'Your camera is being used by another app. Close it and try again.',
  insecure: 'The camera needs a secure (https) page.',
  unknown: 'Something went wrong starting the camera.',
  disconnected: 'Camera disconnected — reconnect and press Try again.',
};

interface ErrorScreenProps {
  kind: ErrorKind;
  onRetry: () => void;
}

export function ErrorScreen({ kind, onRetry }: ErrorScreenProps) {
  const { route } = useLocation();
  return (
    <div class="error-screen" role="alert">
      <p class="error-screen__message">{MESSAGES[kind]}</p>
      <div class="error-screen__actions">
        <Button onClick={onRetry}>Try again</Button>
        <Button
          variant="ghost"
          onClick={() => {
            route('/');
          }}
        >
          Back home
        </Button>
      </div>
    </div>
  );
}
