import type { AnimationSource } from './frameSource';
import { recorderMimeType } from './recorder';
import { planVideo } from './video';

export interface ExportCaps {
  mp4: boolean;
  webm: boolean;
  gif: boolean;
  webp: boolean;
  recorderMime: string | null;
}

const hasVideoEncoder = typeof VideoEncoder !== 'undefined';

export async function detectExportCaps(source: AnimationSource): Promise<ExportCaps> {
  const [mp4, webm] = hasVideoEncoder
    ? await Promise.all([planVideo('mp4', source), planVideo('webm', source)])
    : [null, null];
  return {
    mp4: mp4 !== null,
    webm: webm !== null,
    gif: true,
    webp: true,
    recorderMime: recorderMimeType(),
  };
}
