import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { settings } from '../../app/stores';
import { CaptureEncoder } from '../../core/camera/burst';
import { CameraOpenError, openCamera, type CameraHandle } from '../../core/camera/camera';
import { createFrameClock, type FrameClock } from '../../core/camera/frameClock';
import { createRollingBuffer, type RollingBuffer } from '../../core/camera/rollingBuffer';
import { PerfHud } from '../../debug/PerfHud';
import { ErrorScreen, type ErrorKind } from '../common/ErrorScreen';
import { BoothHud } from './BoothHud';
import { Countdown } from './Countdown';
import { FlashOverlay } from './FlashOverlay';
import { disposeShoot, releaseCapture, shoot, startShoot } from './shootSession';

const SLOTS_PER_STRIP = 4;
const HUD_REFRESH_MS = 500;

type BoothState =
  | { status: 'opening' }
  | { status: 'live'; video: HTMLVideoElement; clock: FrameClock; buffer: RollingBuffer }
  | { status: 'error'; kind: ErrorKind };

export default function Booth() {
  const [state, setState] = useState<BoothState>({ status: 'opening' });
  const [attempt, setAttempt] = useState(0);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const stageRef = useRef<HTMLDivElement>(null);
  const previousPhase = useRef(shoot.peek().phase);
  const { route } = useLocation();
  const phase = shoot.value.phase;

  useEffect(() => {
    disposeShoot();
  }, []);

  useEffect(() => {
    if (phase === 'done' && previousPhase.current !== 'done') route('/review');
    previousPhase.current = phase;
  }, [phase, route]);

  useEffect(() => {
    const stage = stageRef.current;
    if (stage === null) return;
    const session: {
      handle?: CameraHandle;
      clock?: FrameClock;
      buffer?: RollingBuffer;
      cancelled: boolean;
    } = { cancelled: false };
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
        const clock = createFrameClock(handle.video);
        const buffer = createRollingBuffer(handle.video, clock);
        buffer.start();
        session.clock = clock;
        session.buffer = buffer;
        setState({ status: 'live', video: handle.video, clock, buffer });
      },
      (err: unknown) => {
        if (session.cancelled) return;
        setState({ status: 'error', kind: err instanceof CameraOpenError ? err.kind : 'unknown' });
      },
    );

    return () => {
      session.cancelled = true;
      releaseCapture();
      session.buffer?.stop();
      session.clock?.stop();
      session.handle?.video.remove();
      session.handle?.stop();
    };
  }, [attempt]);

  useEffect(() => {
    if (state.status !== 'live') return;
    const { buffer } = state;
    const timer = setInterval(() => {
      setExtra({
        buffer: `${(buffer.bytesEstimate / 1e6).toFixed(1)} MB`,
        encode: `${CaptureEncoder.meanEncodeMs().toFixed(0)} ms/frame`,
      });
    }, HUD_REFRESH_MS);
    return () => {
      clearInterval(timer);
    };
  }, [state]);

  const retry = () => {
    setAttempt((n) => n + 1);
  };

  return (
    <div class="booth">
      <div
        ref={stageRef}
        class={settings.value.mirror ? 'booth__stage booth__stage--mirror' : 'booth__stage'}
      />
      {state.status === 'live' && (
        <>
          <PerfHud clock={state.clock} extra={extra} />
          <Countdown />
          <BoothHud
            onStart={() => {
              startShoot(SLOTS_PER_STRIP, state);
            }}
          />
        </>
      )}
      <FlashOverlay />
      {state.status === 'error' && <ErrorScreen kind={state.kind} onRetry={retry} />}
    </div>
  );
}
