import { LOOKS } from '../look/looks';
import type { LookRenderer } from '../look/renderer';
import { drawFooterDate, drawSlotDates } from './dateStamp';
import { drawDecor } from './decor';
import { inkFor } from './frames';
import { ensureStripFonts, STRIP_FONTS } from './fonts';
import { UNDER_SLOT_BAND } from './templates';
import type { Rect, SlotContent, StripDesign } from './types';

const ROUNDED_RADIUS = 18;
const UNDER_CAPTION_SIZE = 34;
const FOOTER_CAPTION_SIZE = 40;
const NO_FOOTER_DATE_INSET = 30;

function fitFont(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number): void {
  ctx.font = `${String(size)}px ${STRIP_FONTS.hand}`;
  const width = ctx.measureText(text).width;
  if (width > maxW) ctx.font = `${String(Math.floor((size * maxW) / width))}px ${STRIP_FONTS.hand}`;
}

function drawSlot(
  ctx: CanvasRenderingContext2D,
  design: StripDesign,
  bitmap: ImageBitmap,
  rect: Rect,
): void {
  ctx.save();
  if (design.frameStyle === 'white-rounded') {
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, ROUNDED_RADIUS);
    ctx.clip();
  }
  ctx.drawImage(bitmap, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
  if (design.frameStyle === 'booth-white') {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
  }
}

function drawCaptionsAndDate(
  ctx: CanvasRenderingContext2D,
  design: StripDesign,
  ink: string,
): void {
  const { template } = design;
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (template.captionMode === 'under-slot') {
    template.slots.forEach(({ rect }, i) => {
      const caption = design.captions[i];
      if (!caption) return;
      fitFont(ctx, caption, rect.w, UNDER_CAPTION_SIZE);
      ctx.fillText(caption, rect.x + rect.w / 2, rect.y + rect.h + UNDER_SLOT_BAND / 2);
    });
  }

  const { footer } = template;
  const footerDate = design.dateStamp === 'footer';
  const joined = design.captions.filter((c) => c !== '').join(' · ');
  const cx = template.widthPx / 2;

  if (footer && template.captionMode === 'footer' && joined !== '') {
    fitFont(ctx, joined, footer.w - 72, FOOTER_CAPTION_SIZE);
    ctx.fillText(joined, cx, footer.y + footer.h * (footerDate ? 0.36 : 0.5));
  }
  if (footerDate) {
    const dateY = footer
      ? footer.y + footer.h * (joined !== '' && template.captionMode === 'footer' ? 0.74 : 0.5)
      : template.heightPx - NO_FOOTER_DATE_INSET;
    drawFooterDate(ctx, design.dateText, cx, dateY, ink);
  }
}

interface OverLayer {
  key: string;
  canvas: HTMLCanvasElement;
}

let overLayer: OverLayer | null = null;

function overlayKey(design: StripDesign): string {
  const { template } = design;
  return JSON.stringify([
    template.id,
    template.widthPx,
    template.heightPx,
    design.borderColor,
    design.captions,
    design.dateStamp,
    design.dateText,
    design.decor,
    design.seed,
    design.copies,
  ]);
}

function overlayFor(design: StripDesign): HTMLCanvasElement {
  const key = overlayKey(design);
  if (overLayer?.key === key) return overLayer.canvas;
  const { template } = design;
  const canvas = overLayer?.canvas ?? document.createElement('canvas');
  canvas.width = template.widthPx;
  canvas.height = template.heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is unavailable');
  const ink = inkFor(design.borderColor);
  drawCaptionsAndDate(ctx, design, ink);
  if (design.dateStamp === 'digital-orange') drawSlotDates(ctx, design);
  drawDecor(ctx, design, ink);
  overLayer = { key, canvas };
  return canvas;
}

/** Index into a clip of length n for animation frame k: forward, then back without repeating the ends. */
export function boomerangIndex(k: number, n: number): number {
  return k < n ? k : 2 * n - 2 - k;
}

/**
 * Renders one strip. A numeric frameIndex draws each slot from its clip (boomerang order);
 * 'still' draws the chosen burst frame. The static text and decor layer is cached between calls.
 */
export async function renderStrip(
  design: StripDesign,
  slots: SlotContent[],
  renderer: LookRenderer,
  frameIndex: number | 'still' = 'still',
  target?: HTMLCanvasElement,
): Promise<HTMLCanvasElement> {
  const { template } = design;
  const canvas = target ?? document.createElement('canvas');
  canvas.width = template.widthPx;
  canvas.height = template.heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is unavailable');

  await ensureStripFonts(`${design.captions.join('')}${design.dateText} 0123456789.'·`);
  renderer.setLook(LOOKS[design.lookId]);

  ctx.fillStyle = design.borderColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const [i, spec] of template.slots.entries()) {
    const content = slots[i];
    if (!content) continue;
    const { rect } = spec;
    const source =
      frameIndex === 'still'
        ? content.source
        : (content.clip[boomerangIndex(frameIndex, content.clip.length)] ?? content.source);
    const bitmap = await renderer.renderToBitmap(source, {
      ...content.params,
      outW: rect.w,
      outH: rect.h,
      quality: 'final',
      grainSeed: design.seed + i * 1009 + (frameIndex === 'still' ? 0 : frameIndex * 9173),
    });
    try {
      drawSlot(ctx, design, bitmap, rect);
    } finally {
      bitmap.close();
    }
  }

  ctx.drawImage(overlayFor(design), 0, 0);
  return canvas;
}
