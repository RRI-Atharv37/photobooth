import { useEffect, useState } from 'preact/hooks';
import type { FrameClock } from '../core/camera/frameClock';
import { debugEnabled } from './log';

interface PerfHudProps {
  clock: FrameClock;
  extra?: Record<string, string>;
}

const WINDOW_MS = 500;

export function PerfHud({ clock, extra }: PerfHudProps) {
  const [visible, setVisible] = useState(true);
  const [fps, setFps] = useState(0);
  const [frameMs, setFrameMs] = useState(0);

  useEffect(() => {
    if (!debugEnabled) return;
    let cameraFrames = 0;
    let rafFrames = 0;
    let windowStart = performance.now();
    let rafId = 0;
    const offFrame = clock.onFrame(() => {
      cameraFrames += 1;
    });
    const loop = (now: number) => {
      rafFrames += 1;
      const elapsed = now - windowStart;
      if (elapsed >= WINDOW_MS) {
        setFps((cameraFrames * 1000) / elapsed);
        setFrameMs(elapsed / rafFrames);
        cameraFrames = 0;
        rafFrames = 0;
        windowStart = now;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      offFrame();
      cancelAnimationFrame(rafId);
    };
  }, [clock]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '`') setVisible((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!debugEnabled || !visible) return null;
  const lines = [`fps ${fps.toFixed(1)}`, `raf ${frameMs.toFixed(1)} ms`];
  for (const [key, value] of Object.entries(extra ?? {})) lines.push(`${key} ${value}`);
  return <div class="perf-hud">{lines.join('\n')}</div>;
}
