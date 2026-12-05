import { signal } from '@preact/signals';
import { perceptionStatus } from '../../app/stores';
import { createPerceptionClient } from '../../core/perception/client';
import type { FaceObservation, PerceptionClient } from '../../core/perception/types';

const TRACK_INTERVAL_MS = 100;
const TRACK_WIDTH = 640;
const DARK_LUMA = 0.25;
const DARK_HOLD_MS = 1000;
const BRIGHT_HOLD_MS = 2000;

export const liveFaces = signal<FaceObservation[]>([]);
export const lightHint = signal(false);
export const showFramingGuide = signal(true);

let client: PerceptionClient | null = null;

export function getPerception(): PerceptionClient {
  if (client === null) {
    const created = createPerceptionClient();
    client = created;
    void created.ready.then((status) => {
      if (client === created) perceptionStatus.value = status;
    });
  }
  return client;
}

export function disposePerception(): void {
  client?.dispose();
  client = null;
  perceptionStatus.value = null;
  liveFaces.value = [];
  lightHint.value = false;
}

/** Tracks faces in the preview at 10 Hz; `skip` lets the caller pause it during the burst. */
export function startPreviewTracking(video: HTMLVideoElement, skip: () => boolean): () => void {
  const perception = getPerception();
  let stopped = false;
  let enabled = false;
  let busy = false;
  let darkSince: number | null = null;
  let brightSince: number | null = null;

  void perception.ready.then((status) => {
    enabled = status.ok;
  });

  const updateLightHint = (luma: number | null, now: number) => {
    if (luma === null) return;
    if (luma < DARK_LUMA) {
      brightSince = null;
      darkSince ??= now;
      if (now - darkSince >= DARK_HOLD_MS) lightHint.value = true;
    } else {
      darkSince = null;
      brightSince ??= now;
      if (now - brightSince >= BRIGHT_HOLD_MS) lightHint.value = false;
    }
  };

  const timer = setInterval(() => {
    if (!enabled || busy || skip() || video.videoWidth === 0) return;
    busy = true;
    const height = Math.round((TRACK_WIDTH * video.videoHeight) / video.videoWidth);
    void createImageBitmap(video, { resizeWidth: TRACK_WIDTH, resizeHeight: height })
      .then((bitmap) => perception.trackPreview(bitmap, performance.now()))
      .then((result) => {
        if (stopped) return;
        liveFaces.value = result.faces;
        updateLightHint(result.faceLuma, performance.now());
      })
      .finally(() => {
        busy = false;
      });
  }, TRACK_INTERVAL_MS);

  return () => {
    stopped = true;
    clearInterval(timer);
    liveFaces.value = [];
    lightHint.value = false;
  };
}
