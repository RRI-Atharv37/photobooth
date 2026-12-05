import { BURST_JPEG_QUALITY, SCORE_LONG_EDGE, THUMB_LONG_EDGE } from './captureConstants';
import { fitLongEdge, type EncodeRequest, type EncodeResponse } from './captureShared';

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = async (event: MessageEvent<EncodeRequest>) => {
  const { id, bitmap } = event.data;
  const started = performance.now();
  const { width, height } = bitmap;

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('2d context unavailable in capture worker');
  ctx.drawImage(bitmap, 0, 0);
  const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: BURST_JPEG_QUALITY });

  const size = fitLongEdge(width, height, THUMB_LONG_EDGE);
  const thumb = await createImageBitmap(bitmap, {
    resizeWidth: size.width,
    resizeHeight: size.height,
    resizeQuality: 'medium',
  });
  const scoreSize = fitLongEdge(width, height, SCORE_LONG_EDGE);
  const scoreFrame = await createImageBitmap(bitmap, {
    resizeWidth: scoreSize.width,
    resizeHeight: scoreSize.height,
    resizeQuality: 'medium',
  });
  bitmap.close();

  const response: EncodeResponse = {
    id,
    jpeg,
    thumb,
    scoreFrame,
    width,
    height,
    encodeMs: performance.now() - started,
  };
  self.postMessage(response, [thumb, scoreFrame]);
};
