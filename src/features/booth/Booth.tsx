import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { CaptureEncoder } from '../../core/camera/burst';
import { CameraOpenError, openCamera, type CameraHandle } from '../../core/camera/camera';
import { createFrameClock, type FrameClock } from '../../core/camera/frameClock';
import { createRollingBuffer, type RollingBuffer } from '../../core/camera/rollingBuffer';
import { perceptionStatus, settings } from '../../app/stores';
import { getPerception, startPreviewTracking } from './perceptionSession';
import { layoutTemplate } from '../../core/strip/templates';
import { PerfHud } from '../../debug/PerfHud';
import { ErrorScreen, type ErrorKind } from '../common/ErrorScreen';
import { BoothHud } from './BoothHud';
import { previewStats, startPreview, type PreviewStatus } from './previewSession';
import { Countdown } from './Countdown';
import { FramingGuide } from './FramingGuide';
import { PerceptionNotices } from './PerceptionNotices';
import { FlashOverlay } from './FlashOverlay';
import {
  disposeShoot,
  releaseCapture,
  retakeIndex,
  shoot,
  startRetake,
  startShoot,
} from './shootSession';

const HUD_REFRESH_MS = 500;

type BoothState =
  | { status: 'opening' }
  | { status: 'live'; video: HTMLVideoElement; clock: FrameClock; buffer: RollingBuffer }
  | { status: 'error'; kind: ErrorKind };

export default function Booth({ onFinished }: { onFinished?: () => void }) {
  const [state, setState] = useState<BoothState>({ status: 'opening' });
  const [attempt, setAttempt] = useState(0);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [glStatus, setGlStatus] = useState<PreviewStatus>('live');
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previousPhase = useRef(shoot.peek().phase);
  const retakeRef = useRef(retakeIndex.peek());
  const { route } = useLocation();
  const phase = shoot.value.phase;

  useEffect(() => {
    if (retakeRef.current === null) disposeShoot();
    return () => {
      retakeIndex.value = null;
    };
  }, []);

  useEffect(() => {
    if (phase === 'done' && previousPhase.current !== 'done') {
      if (onFinished) onFinished();
      else route('/review');
    }
    previousPhase.current = phase;
  }, [phase, route, onFinished]);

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
      const { tier, halation } = previewStats.peek();
      const { trackMs, scoreMs } = getPerception().stats;
      const status = perceptionStatus.peek();
      setExtra({
        track: `${trackMs.toFixed(0)} ms`,
        score: `${scoreMs.toFixed(0)} ms`,
        delegate: status === null ? '-' : status.ok ? status.delegate : 'off',
        tier: String(tier),
        halation,
        buffer: `${(buffer.bytesEstimate / 1e6).toFixed(1)} MB`,
        encode: `${CaptureEncoder.meanEncodeMs().toFixed(0)} ms/frame`,
      });
    }, HUD_REFRESH_MS);
    return () => {
      clearInterval(timer);
    };
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (state.status !== 'live' || canvas === null) return;
    return startPreview(canvas, state.video, state.clock, setGlStatus);
  }, [state]);

  useEffect(() => {
    if (state.status !== 'live') return;
    return startPreviewTracking(state.video, () => {
      const { phase: current } = shoot.peek();
      return current === 'capturing' || current === 'scoring';
    });
  }, [state]);

  const retry = () => {
    setAttempt((n) => n + 1);
  };

  return (
    <div class="booth">
      <div ref={stageRef} class="booth__source" aria-hidden="true" />
      <canvas key={attempt} ref={canvasRef} class="booth__canvas" />
      {glStatus === 'restoring' && (
        <p class="booth__notice" role="status">
          Restoring graphics...
        </p>
      )}
      {glStatus === 'unsupported' && (
        <div class="error-screen" role="alert">
          <p class="error-screen__message">
            This browser can't run Photobooth's film looks (WebGL2 is unavailable). Try current
            Chrome, Edge or Firefox.
          </p>
        </div>
      )}
      {state.status === 'live' && glStatus !== 'unsupported' && (
        <>
          <FramingGuide
            video={state.video}
            mirror={settings.value.mirror}
            slotAspect={layoutTemplate(settings.value.templateId).slots[0]?.aspect ?? 1}
          />
          <PerceptionNotices />
          <PerfHud clock={state.clock} extra={extra} />
          <Countdown />
          <BoothHud
            retaking={retakeRef.current !== null}
            onStart={() => {
              if (retakeRef.current === null) {
                startShoot(layoutTemplate(settings.peek().templateId).slots.length, state);
              } else startRetake(retakeRef.current, state);
            }}
            onBack={() => {
              route('/review');
            }}
          />
        </>
      )}
      <FlashOverlay />
      {state.status === 'error' && <ErrorScreen kind={state.kind} onRetry={retry} />}
    </div>
  );
}
