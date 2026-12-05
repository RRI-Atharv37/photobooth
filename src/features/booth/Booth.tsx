import { useEffect, useRef, useState } from 'preact/hooks';
import { settings } from '../../app/stores';
import { CameraOpenError, openCamera, type CameraHandle } from '../../core/camera/camera';
import { createFrameClock, type FrameClock } from '../../core/camera/frameClock';
import { PerfHud } from '../../debug/PerfHud';
import { ErrorScreen, type ErrorKind } from '../common/ErrorScreen';

type BoothState =
  | { status: 'opening' }
  | { status: 'live'; clock: FrameClock }
  | { status: 'error'; kind: ErrorKind };

export default function Booth() {
  const [state, setState] = useState<BoothState>({ status: 'opening' });
  const [attempt, setAttempt] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (stage === null) return;
    const session: { handle?: CameraHandle; clock?: FrameClock; cancelled: boolean } = {
      cancelled: false,
    };
    setState({ status: 'opening' });

    openCamera().then(
      (handle) => {
        if (session.cancelled) {
          handle.stop();
          return;
        }
        session.handle = handle;
        stage.append(handle.video);
        const stream = handle.video.srcObject;
        if (stream instanceof MediaStream) {
          const [track] = stream.getVideoTracks();
          if (track) {
            track.onended = () => {
              setState({ status: 'error', kind: 'disconnected' });
            };
          }
        }
        session.clock = createFrameClock(handle.video);
        setState({ status: 'live', clock: session.clock });
      },
      (err: unknown) => {
        if (session.cancelled) return;
        setState({ status: 'error', kind: err instanceof CameraOpenError ? err.kind : 'unknown' });
      },
    );

    return () => {
      session.cancelled = true;
      session.clock?.stop();
      session.handle?.video.remove();
      session.handle?.stop();
    };
  }, [attempt]);

  const retry = () => {
    setAttempt((n) => n + 1);
  };

  return (
    <div class="booth">
      <div
        ref={stageRef}
        class={settings.value.mirror ? 'booth__stage booth__stage--mirror' : 'booth__stage'}
      />
      {state.status === 'live' && <PerfHud clock={state.clock} />}
      {state.status === 'error' && <ErrorScreen kind={state.kind} onRetry={retry} />}
    </div>
  );
}
