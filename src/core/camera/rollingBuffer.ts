import { BUFFER_SPAN_MS, CLIP_FPS, CLIP_LONG_EDGE } from './captureConstants';
import { fitLongEdge } from './captureShared';
import type { FrameClock } from './frameClock';

export interface ClipFrame {
  t: number;
  bitmap: ImageBitmap;
}

export interface RollingBuffer {
  start(): void;
  stop(): void;
  window(fromT: number, toT: number): Promise<ClipFrame[]>;
  readonly bytesEstimate: number;
}

const WINDOW_WAIT_TIMEOUT_MS = 1500;
// Slack so a 66.7 ms cadence is not skipped when the camera delivers 33.3 ms steps with jitter.
const PUSH_SLACK_MS = 2;

interface Waiter {
  toT: number;
  resolve: () => void;
}

export function createRollingBuffer(video: HTMLVideoElement, clock: FrameClock): RollingBuffer {
  let frames: ClipFrame[] = [];
  let waiters: Waiter[] = [];
  let unsubscribe: (() => void) | null = null;
  let running = false;
  let lastPushT = -Infinity;
  let frameBytes = 0;

  const latestT = () => frames[frames.length - 1]?.t ?? -Infinity;

  const evict = () => {
    const cutoff = latestT() - BUFFER_SPAN_MS;
    const keep: ClipFrame[] = [];
    for (const frame of frames) {
      if (frame.t < cutoff) frame.bitmap.close();
      else keep.push(frame);
    }
    frames = keep;
  };

  const settleWaiters = () => {
    const latest = latestT();
    waiters = waiters.filter((waiter) => {
      if (latest < waiter.toT) return true;
      waiter.resolve();
      return false;
    });
  };

  const grab = (mediaT: number) => {
    const size = fitLongEdge(video.videoWidth, video.videoHeight, CLIP_LONG_EDGE);
    void createImageBitmap(video, {
      resizeWidth: size.width,
      resizeHeight: size.height,
      resizeQuality: 'medium',
    }).then((bitmap) => {
      if (!running) {
        bitmap.close();
        return;
      }
      frameBytes = bitmap.width * bitmap.height * 4;
      frames.push({ t: mediaT, bitmap });
      evict();
      settleWaiters();
    });
  };

  return {
    start() {
      if (running) return;
      running = true;
      unsubscribe = clock.onFrame((_now, mediaT) => {
        if (mediaT - lastPushT < 1000 / CLIP_FPS - PUSH_SLACK_MS) return;
        lastPushT = mediaT;
        grab(mediaT);
      });
    },
    stop() {
      running = false;
      unsubscribe?.();
      unsubscribe = null;
      for (const frame of frames) frame.bitmap.close();
      frames = [];
      lastPushT = -Infinity;
      for (const waiter of waiters) waiter.resolve();
      waiters = [];
    },
    async window(fromT, toT) {
      if (latestT() < toT) {
        await new Promise<void>((resolve) => {
          const waiter: Waiter = { toT, resolve };
          waiters.push(waiter);
          setTimeout(() => {
            waiters = waiters.filter((w) => w !== waiter);
            resolve();
          }, WINDOW_WAIT_TIMEOUT_MS);
        });
      }
      const picked = frames.filter((frame) => frame.t >= fromT && frame.t <= toT);
      return Promise.all(
        picked.map(async (frame) => ({
          t: frame.t,
          bitmap: await createImageBitmap(frame.bitmap),
        })),
      );
    },
    get bytesEstimate() {
      return frames.length * frameBytes;
    },
  };
}
