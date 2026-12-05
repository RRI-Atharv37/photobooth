export interface CameraHandle {
  video: HTMLVideoElement;
  width: number;
  height: number;
  stop(): void;
}

export type CameraError = 'denied' | 'not-found' | 'in-use' | 'insecure' | 'unknown';

export class CameraOpenError extends Error {
  constructor(readonly kind: CameraError) {
    super(kind);
  }
}

const constraints: MediaStreamConstraints = {
  video: {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
    facingMode: 'user',
  },
  audio: false,
};

function classifyError(err: unknown): CameraError {
  if (!(err instanceof DOMException)) return 'unknown';
  switch (err.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'not-found';
    case 'NotReadableError':
    case 'AbortError':
      return 'in-use';
    default:
      return 'unknown';
  }
}

function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

export async function openCamera(): Promise<CameraHandle> {
  if (!window.isSecureContext) throw new CameraOpenError('insecure');

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    throw new CameraOpenError(classifyError(err));
  }

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = stream;

  try {
    if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
      await new Promise<void>((resolve) => {
        video.addEventListener(
          'loadedmetadata',
          () => {
            resolve();
          },
          { once: true },
        );
      });
    }
    await video.play();
  } catch (err) {
    stopStream(stream);
    throw new CameraOpenError(classifyError(err));
  }

  return {
    video,
    width: video.videoWidth,
    height: video.videoHeight,
    stop() {
      stopStream(stream);
      video.srcObject = null;
    },
  };
}
