import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarkerResult,
} from '@mediapipe/tasks-vision';
import { CENTRE_BOX, scoreBurstFrames, unionBox, type FrameMeasure } from './scoring';
import { measureRegion } from './sharpness';
import type { FaceObservation, FromWorker, ScoredBurst, ToWorker, TrackResult } from './types';

declare const self: DedicatedWorkerGlobalScope;

interface LandmarkerPair {
  video: FaceLandmarker;
  image: FaceLandmarker;
  delegate: 'GPU' | 'CPU';
}

const MAX_FACES = 4;

// Vite serves classic workers with ES imports in dev, which cannot run, so this is a module worker.
// Module workers throw from importScripts, which the tasks-vision wasm loader calls. A synchronous
// fetch plus global eval gives the loader the same effect.
self.importScripts = (...urls: (string | URL)[]) => {
  for (const url of urls) {
    const request = new XMLHttpRequest();
    request.open('GET', url.toString(), false);
    request.send();
    if (request.status !== 200) throw new Error(`Could not load ${url.toString()}`);
    (0, eval)(request.responseText);
  }
};

let pair: LandmarkerPair | null = null;
let lastTimestamp = 0;
let queue: Promise<void> = Promise.resolve();

async function createPair(
  fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
  faceModel: string,
  delegate: 'GPU' | 'CPU',
): Promise<LandmarkerPair> {
  const options = {
    baseOptions: { modelAssetPath: faceModel, delegate },
    numFaces: MAX_FACES,
    outputFaceBlendshapes: true,
  };
  const video = await FaceLandmarker.createFromOptions(fileset, {
    ...options,
    runningMode: 'VIDEO',
  });
  try {
    const image = await FaceLandmarker.createFromOptions(fileset, {
      ...options,
      runningMode: 'IMAGE',
    });
    return { video, image, delegate };
  } catch (err) {
    video.close();
    throw err;
  }
}

async function init(wasmBase: string, faceModel: string): Promise<{ delegate: 'GPU' | 'CPU' }> {
  const fileset = await FilesetResolver.forVisionTasks(wasmBase);
  try {
    pair = await createPair(fileset, faceModel, 'GPU');
  } catch {
    pair = await createPair(fileset, faceModel, 'CPU');
  }
  return { delegate: pair.delegate };
}

function observe(result: FaceLandmarkerResult): FaceObservation[] {
  return result.faceLandmarks.map((points, i) => {
    const landmarks = new Float32Array(points.length * 2);
    let x0 = 1;
    let y0 = 1;
    let x1 = 0;
    let y1 = 0;
    points.forEach((p, k) => {
      landmarks[k * 2] = p.x;
      landmarks[k * 2 + 1] = p.y;
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    });
    const categories = result.faceBlendshapes[i]?.categories ?? [];
    const blend = (name: string) => categories.find((c) => c.categoryName === name)?.score ?? 0;
    return {
      box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
      landmarks,
      blinkL: blend('eyeBlinkLeft'),
      blinkR: blend('eyeBlinkRight'),
      smileL: blend('mouthSmileLeft'),
      smileR: blend('mouthSmileRight'),
    };
  });
}

function requirePair(): LandmarkerPair {
  if (pair === null) throw new Error('Perception worker is not initialised');
  return pair;
}

function track(frame: ImageBitmap, t: number): TrackResult {
  // detectForVideo rejects timestamps that do not strictly increase.
  lastTimestamp = Math.max(t, lastTimestamp + 1);
  const faces = observe(requirePair().video.detectForVideo(frame, lastTimestamp));
  const faceLuma = faces.length > 0 ? measureRegion(frame, unionBox(faces)).meanL : null;
  return { faces, faceLuma };
}

function scoreBurst(frames: ImageBitmap[]): ScoredBurst {
  const landmarker = requirePair().image;
  const measured: FrameMeasure[] = frames.map((frame) => {
    const faces = observe(landmarker.detect(frame));
    return { faces, stats: measureRegion(frame, faces.length > 0 ? unionBox(faces) : CENTRE_BOX) };
  });
  return { scores: scoreBurstFrames(measured), faces: measured.map((m) => m.faces) };
}

async function handle(message: ToWorker): Promise<unknown> {
  switch (message.kind) {
    case 'init':
      return init(message.wasmBase, message.faceModel);
    case 'track':
      try {
        return track(message.frame, message.t);
      } finally {
        message.frame.close();
      }
    case 'score':
      try {
        return scoreBurst(message.frames);
      } finally {
        for (const frame of message.frames) frame.close();
      }
  }
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  // Serial: a track or score request must not start before init has finished.
  queue = queue.then(async () => {
    let response: FromWorker;
    try {
      response = { id: message.id, ok: true, result: await handle(message) };
    } catch (err) {
      response = {
        id: message.id,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
    self.postMessage(response);
  });
};
