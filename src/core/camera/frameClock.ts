export type FrameCallback = (nowMs: number, mediaTimeMs: number) => void;

export interface FrameClock {
  onFrame(cb: FrameCallback): () => void;
  stop(): void;
}

export function createFrameClock(video: HTMLVideoElement): FrameClock {
  const subscribers = new Set<FrameCallback>();
  let stopped = false;
  let cancel: () => void;

  if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
    let handle = 0;
    const tick: VideoFrameRequestCallback = (now, metadata) => {
      if (stopped) return;
      for (const cb of subscribers) cb(now, metadata.mediaTime * 1000);
      handle = video.requestVideoFrameCallback(tick);
    };
    handle = video.requestVideoFrameCallback(tick);
    cancel = () => {
      video.cancelVideoFrameCallback(handle);
    };
  } else {
    // Firefox before rVFC support: rAF fires per display refresh, so dedupe on currentTime.
    let lastTime = -1;
    let handle = 0;
    const tick = (now: number) => {
      if (stopped) return;
      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        for (const cb of subscribers) cb(now, video.currentTime * 1000);
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    cancel = () => {
      cancelAnimationFrame(handle);
    };
  }

  return {
    onFrame(cb) {
      subscribers.add(cb);
      return () => {
        subscribers.delete(cb);
      };
    },
    stop() {
      stopped = true;
      subscribers.clear();
      cancel();
    },
  };
}
