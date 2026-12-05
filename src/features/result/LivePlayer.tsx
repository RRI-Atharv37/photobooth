import { useEffect, useRef, useState } from 'preact/hooks';
import type { StripDesign } from '../../core/strip/types';
import type { SlotCapture } from '../booth/shootSession';
import type { StripSession } from '../review/stripSession';
import { startLivePlayer } from './liveLoop';

interface LivePlayerProps {
  design: StripDesign;
  slots: SlotCapture[];
  session: StripSession;
}

export function LivePlayer({ design, slots, session }: LivePlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [preparing, setPreparing] = useState(false);
  const { template } = design;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = startLivePlayer(
      canvas,
      design,
      session.clipContents(design, slots),
      session.renderer,
      setPreparing,
    );
    return handle.dispose;
  }, [design, slots, session]);

  return (
    <div
      class="live-player"
      style={`--strip-w:${String(template.widthPx)};--strip-h:${String(template.heightPx)}`}
    >
      <canvas
        ref={canvasRef}
        class="live-player__canvas"
        width={template.widthPx}
        height={template.heightPx}
        role="img"
        aria-label="Your strip, playing as a short loop"
      />
      {preparing && (
        <p class="live-player__status" role="status">
          Preparing live strip...
        </p>
      )}
    </div>
  );
}
