export type GifWorkerIn =
  | { type: 'frame'; buffer: ArrayBuffer }
  | { type: 'finish'; width: number; height: number; delayMs: number };

export type GifWorkerOut =
  { type: 'progress'; done: number } | { type: 'done'; bytes: Uint8Array<ArrayBuffer> };
