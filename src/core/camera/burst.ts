import { debugLog } from '../../debug/log';
import { BURST_INTERVAL_MS, BURST_SIZE, BURST_START_DELAY_MS } from './captureConstants';
import type { EncodeRequest, EncodeResponse } from './captureShared';
import type { FrameClock } from './frameClock';

export interface BurstFrame {
  index: number;
  t: number;
  jpeg: Blob;
  thumb: ImageBitmap;
  /** Transferred to perception for scoring, then null. */
  scoreFrame: ImageBitmap | null;
  width: number;
  height: number;
}

type EncodeResult = Omit<EncodeResponse, 'id' | 'encodeMs'>;

let worker: Worker | null = null;
let nextId = 0;
let encodedCount = 0;
let encodedMs = 0;
const pending = new Map<number, (result: EncodeResult) => void>();

export const CaptureEncoder = {
  encode(bitmap: ImageBitmap): Promise<EncodeResult> {
    worker ??= createWorker();
    const id = nextId++;
    const request: EncodeRequest = { id, bitmap };
    return new Promise((resolve) => {
      pending.set(id, resolve);
      worker?.postMessage(request, [bitmap]);
    });
  },
  dispose(): void {
    worker?.terminate();
    worker = null;
    pending.clear();
  },
  meanEncodeMs(): number {
    return encodedCount === 0 ? 0 : encodedMs / encodedCount;
  },
};

function createWorker(): Worker {
  const created = new Worker(new URL('./capture.worker.ts', import.meta.url), { type: 'module' });
  created.onmessage = (event: MessageEvent<EncodeResponse>) => {
    const { id, encodeMs, ...result } = event.data;
    encodedCount += 1;
    encodedMs += encodeMs;
    pending.get(id)?.(result);
    pending.delete(id);
  };
  return created;
}

export function captureBurst(
  video: HTMLVideoElement,
  clock: FrameClock,
  shutterT: number,
): Promise<BurstFrame[]> {
  return new Promise((resolve) => {
    const encoded: Promise<BurstFrame>[] = [];
    const times: number[] = [];
    let nextT = shutterT + BURST_START_DELAY_MS;

    const off = clock.onFrame((_now, mediaT) => {
      if (mediaT < nextT || encoded.length >= BURST_SIZE) return;
      const index = encoded.length;
      nextT += BURST_INTERVAL_MS;
      times.push(mediaT);
      encoded.push(
        createImageBitmap(video)
          .then((bitmap) => CaptureEncoder.encode(bitmap))
          .then((result) => ({ index, t: mediaT, ...result })),
      );
      if (encoded.length === BURST_SIZE) {
        off();
        debugLog(
          'burst t deltas',
          times.slice(1).map((t, i) => Math.round(t - (times[i] ?? t))),
        );
        void Promise.all(encoded).then(resolve);
      }
    });
  });
}
