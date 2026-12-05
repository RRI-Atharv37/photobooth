import type { ExportCaps } from './caps';
import { ANIMATION_FPS, type AnimationSource } from './frameSource';
import { encodeGif } from './gif';
import { recordVideo } from './recorder';
import { encodeVideo, planVideo } from './video';
import { encodeWebp } from './webp';

export type AnimationFormat = 'mp4' | 'webm' | 'gif' | 'webp';

export function animationFormats(caps: ExportCaps): AnimationFormat[] {
  const formats: AnimationFormat[] = [];
  if (caps.mp4 || caps.recorderMime?.startsWith('video/mp4')) formats.push('mp4');
  if (caps.webm || caps.recorderMime?.startsWith('video/webm')) formats.push('webm');
  formats.push('gif');
  if (caps.webp) formats.push('webp');
  return formats;
}

/** The recorder path is real time, so the panel can warn about it. */
export function usesRecorder(format: AnimationFormat, caps: ExportCaps): boolean {
  return (format === 'mp4' && !caps.mp4) || (format === 'webm' && !caps.webm);
}

export async function encodeAnimation(
  source: AnimationSource,
  format: AnimationFormat,
  caps: ExportCaps,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  if (format === 'gif') return encodeGif(source, ANIMATION_FPS, onProgress, signal);
  if (format === 'webp') return encodeWebp(source, ANIMATION_FPS, onProgress, signal);
  if (usesRecorder(format, caps)) {
    if (!caps.recorderMime) throw new Error('No video recorder available');
    return recordVideo(caps.recorderMime, source, ANIMATION_FPS, onProgress, signal);
  }
  const plan = await planVideo(format, source);
  if (!plan) throw new Error('Video encoding is unavailable');
  return encodeVideo(format, plan, source, ANIMATION_FPS, onProgress, signal);
}
