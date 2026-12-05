import { STRIP_FONTS } from './fonts';
import type { DateStampMode, StripDesign } from './types';

const DIGITAL_ORANGE = '#ff8a1e';
const DIGITAL_INSET = 14;

export function formatDateText(mode: DateStampMode, date: Date): string {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  if (mode === 'digital-orange') return `'${yyyy.slice(2)} ${mm} ${dd}`;
  return `${yyyy}.${mm}.${dd}`;
}

export function drawFooterDate(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  color: string,
): void {
  ctx.save();
  ctx.font = `28px ${STRIP_FONTS.mono}`;
  ctx.letterSpacing = '2px';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

export function drawSlotDates(ctx: CanvasRenderingContext2D, design: StripDesign): void {
  ctx.save();
  ctx.font = `44px ${STRIP_FONTS.digital}`;
  ctx.fillStyle = DIGITAL_ORANGE;
  ctx.shadowColor = DIGITAL_ORANGE;
  ctx.shadowBlur = 6;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  for (const { rect } of design.template.slots) {
    ctx.fillText(design.dateText, rect.x + rect.w - DIGITAL_INSET, rect.y + rect.h - DIGITAL_INSET);
  }
  ctx.restore();
}
