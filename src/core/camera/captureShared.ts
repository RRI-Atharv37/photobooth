export interface EncodeRequest {
  id: number;
  bitmap: ImageBitmap;
}

export interface EncodeResponse {
  id: number;
  jpeg: Blob;
  thumb: ImageBitmap;
  scoreFrame: ImageBitmap;
  width: number;
  height: number;
  encodeMs: number;
}

export function fitLongEdge(width: number, height: number, longEdge: number) {
  const scale = longEdge / Math.max(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
