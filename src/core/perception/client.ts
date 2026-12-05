import type {
  FromWorker,
  PerceptionClient,
  PerceptionStats,
  PerceptionStatus,
  ScoredBurst,
  TrackResult,
  WorkerRequest,
} from './types';

interface Pending {
  kind: WorkerRequest['kind'];
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

const EMPTY_TRACK: TrackResult = { faces: [], faceLuma: null };

export function createPerceptionClient(): PerceptionClient {
  const worker = new Worker(new URL('./perception.worker.ts', import.meta.url), {
    type: 'module',
  });
  const pending = new Map<number, Pending>();
  const stats: PerceptionStats = { trackMs: 0, scoreMs: 0 };
  let nextId = 0;
  let lastTrack = EMPTY_TRACK;
  let trackInFlight = false;
  let disposed = false;

  function failAll(error: Error): void {
    for (const entry of pending.values()) {
      if (entry.kind === 'track') entry.resolve(EMPTY_TRACK);
      else entry.reject(error);
    }
    pending.clear();
  }

  worker.onmessage = (event: MessageEvent<FromWorker>) => {
    const response = event.data;
    const entry = pending.get(response.id);
    pending.delete(response.id);
    if (!entry) return;
    if (response.ok) entry.resolve(response.result);
    else entry.reject(new Error(response.error));
  };
  worker.onerror = () => {
    failAll(new Error('Perception worker failed'));
  };

  function call<T>(request: WorkerRequest, transfer: Transferable[]): Promise<T> {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { kind: request.kind, resolve: resolve as (v: unknown) => void, reject });
      worker.postMessage({ ...request, id }, transfer);
    });
  }

  const ready: Promise<PerceptionStatus> = call<{ delegate: 'GPU' | 'CPU' }>(
    {
      kind: 'init',
      wasmBase: `${import.meta.env.BASE_URL}mediapipe/wasm`,
      faceModel: `${import.meta.env.BASE_URL}models/face_landmarker.task`,
    },
    [],
  ).then(
    ({ delegate }): PerceptionStatus => ({ ok: true, delegate }),
    (): PerceptionStatus => ({ ok: false }),
  );

  return {
    ready,
    stats,
    async trackPreview(frame, t) {
      if (disposed || trackInFlight) {
        frame.close();
        return lastTrack;
      }
      trackInFlight = true;
      const started = performance.now();
      try {
        lastTrack = await call<TrackResult>({ kind: 'track', frame, t }, [frame]);
        stats.trackMs = performance.now() - started;
        return lastTrack;
      } finally {
        trackInFlight = false;
      }
    },
    async scoreBurst(frames) {
      if (disposed) {
        for (const frame of frames) frame.close();
        throw new Error('Perception client disposed');
      }
      const started = performance.now();
      const result = await call<ScoredBurst>({ kind: 'score', frames }, frames);
      stats.scoreMs = performance.now() - started;
      return result;
    },
    dispose() {
      disposed = true;
      worker.terminate();
      failAll(new Error('Perception client disposed'));
    },
  };
}
