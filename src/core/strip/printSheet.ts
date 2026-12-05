import type { StripDesign } from './types';

const PORTRAIT = { w: 1200, h: 1800 };
const LANDSCAPE = { w: 1800, h: 1200 };

export function renderPrintSheet(strip: HTMLCanvasElement, design: StripDesign): HTMLCanvasElement {
  const { template } = design;
  const size = template.widthPx > template.heightPx ? LANDSCAPE : PORTRAIT;
  const sheet = document.createElement('canvas');
  sheet.width = size.w;
  sheet.height = size.h;
  const ctx = sheet.getContext('2d');
  if (!ctx) throw new Error('2D canvas is unavailable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size.w, size.h);

  if (template.copiesOnSheet === 2 && design.copies === 2) {
    ctx.drawImage(strip, 0, 0);
    ctx.drawImage(strip, size.w / 2, 0);
    ctx.strokeStyle = '#bbbbbb';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(size.w / 2, 0);
    ctx.lineTo(size.w / 2, size.h);
    ctx.stroke();
  } else {
    ctx.drawImage(strip, (size.w - strip.width) / 2, (size.h - strip.height) / 2);
  }
  return sheet;
}
