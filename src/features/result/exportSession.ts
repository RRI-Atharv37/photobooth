import { shotAt } from '../../app/stores';
import {
  animationFormats,
  encodeAnimation,
  type AnimationFormat,
} from '../../core/export/animation';
import { detectExportCaps, type ExportCaps } from '../../core/export/caps';
import { createAnimationSource } from '../../core/export/frameSource';
import { downloadBlob, exportFilename } from '../../core/export/still';
import type { StripDesign } from '../../core/strip/types';
import type { SlotCapture } from '../booth/shootSession';
import type { StripSession } from '../review/stripSession';

export interface ExportOptions {
  caps: ExportCaps;
  formats: AnimationFormat[];
}

function sourceFor(
  session: StripSession,
  design: StripDesign,
  slots: SlotCapture[],
  boomerang: boolean,
) {
  return createAnimationSource(
    design,
    session.clipContents(design, slots),
    session.renderer,
    boomerang,
  );
}

export async function loadExportOptions(
  session: StripSession,
  design: StripDesign,
  slots: SlotCapture[],
): Promise<ExportOptions> {
  const caps = await detectExportCaps(sourceFor(session, design, slots, true));
  return { caps, formats: animationFormats(caps) };
}

export interface ExportResult {
  bytes: number;
  ms: number;
}

export async function exportAnimation(
  session: StripSession,
  design: StripDesign,
  slots: SlotCapture[],
  options: ExportOptions,
  format: AnimationFormat,
  boomerang: boolean,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<ExportResult> {
  const started = performance.now();
  const source = sourceFor(session, design, slots, boomerang);
  const blob = await encodeAnimation(source, format, options.caps, onProgress, signal);
  const ext = blob.type === 'video/mp4' ? 'mp4' : blob.type === 'video/webm' ? 'webm' : format;
  downloadBlob(blob, exportFilename(shotAt.peek(), 'live', ext));
  return { bytes: blob.size, ms: performance.now() - started };
}
