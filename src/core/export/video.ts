import {
  BufferTarget,
  CanvasSource,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
  type VideoCodec,
} from 'mediabunny';
import { evenSize, scaledSize, yieldToEventLoop, type AnimationSource } from './frameSource';

export type VideoFormat = 'mp4' | 'webm';

export interface VideoPlan {
  codec: VideoCodec;
  width: number;
  height: number;
  bitrate: number;
}

const CODECS: Record<VideoFormat, VideoCodec[]> = { mp4: ['avc'], webm: ['vp9', 'vp8'] };
const FALLBACK_SCALE = 0.75;
// 6 Mbps at 600x1800, scaled by pixel area.
const BITRATE_PER_PIXEL = 6_000_000 / (600 * 1800);
const KEY_FRAME_SECONDS = 1;

export async function planVideo(
  format: VideoFormat,
  source: AnimationSource,
): Promise<VideoPlan | null> {
  for (const scale of [1, FALLBACK_SCALE]) {
    const { w, h } = scaledSize(source, scale);
    const size = evenSize(w, h);
    const bitrate = Math.round(size.w * size.h * BITRATE_PER_PIXEL);
    const codec = await getFirstEncodableVideoCodec(CODECS[format], {
      width: size.w,
      height: size.h,
      quality: new Quality({ bitrate }),
    });
    if (codec) return { codec, width: size.w, height: size.h, bitrate };
  }
  return null;
}

export async function encodeVideo(
  format: VideoFormat,
  plan: VideoPlan,
  source: AnimationSource,
  fps: number,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const scratch = document.createElement('canvas');
  scratch.width = plan.width;
  scratch.height = plan.height;
  const ctx = scratch.getContext('2d');
  if (!ctx) throw new Error('2D canvas is unavailable');

  const target = new BufferTarget();
  const output = new Output({
    format: format === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
    target,
  });
  const videoSource = new CanvasSource(scratch, {
    codec: plan.codec,
    quality: new Quality({ bitrate: plan.bitrate }),
    keyFrameInterval: KEY_FRAME_SECONDS,
  });
  output.addVideoTrack(videoSource, { frameRate: fps });

  try {
    await output.start();
    let index = 0;
    for await (const frame of source.frames()) {
      signal.throwIfAborted();
      ctx.drawImage(frame, 0, 0, plan.width, plan.height);
      await videoSource.add(index / fps, 1 / fps);
      index++;
      onProgress(index / source.count);
      await yieldToEventLoop();
    }
    signal.throwIfAborted();
    await output.finalize();
  } catch (error) {
    if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel();
    throw error;
  }
  if (!target.buffer) throw new Error('Video encoder produced no data');
  return new Blob([target.buffer], { type: format === 'mp4' ? 'video/mp4' : 'video/webm' });
}
