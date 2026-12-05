import { mixHex } from '../../lib/color';
import { mulberry32 } from '../../lib/random';
import type { StripDesign, TemplateSpec } from './types';

const DECOR_SALT = 0x9e3779b9;
const STAR_COLOR = '#e0a526';
const HEART_COLOR = '#e0536f';
const TAPE_COLOR = '#efe3b0';
const SPROCKET = { w: 12, h: 20, x: 12, step: 40, edge: 30 };

function starPath(): Path2D {
  const path = new Path2D();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? 1 : 0.42;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

function heartPath(): Path2D {
  return new Path2D('M0 0.9 C-1.3 -0.1 -0.7 -1 0 -0.4 C0.7 -1 1.3 -0.1 0 0.9 Z');
}

function markAnchors(template: TemplateSpec): { x: number; y: number }[] {
  const { slots, footer, widthPx, heightPx } = template;
  const anchors: { x: number; y: number }[] = [];
  const first = slots[0];
  if (first) anchors.push({ x: first.rect.x, y: first.rect.y });
  const second = slots[1];
  const third = slots[2];
  if (second && third) {
    anchors.push({
      x: second.rect.x + second.rect.w,
      y: (second.rect.y + second.rect.h + third.rect.y) / 2,
    });
  }
  const cornerY = footer ? footer.y + footer.h / 2 : heightPx - 30;
  anchors.push({ x: 44, y: cornerY }, { x: widthPx - 44, y: cornerY });
  return anchors;
}

function drawMarks(ctx: CanvasRenderingContext2D, design: StripDesign, rand: () => number): void {
  const stars = design.decor === 'stars';
  const path = stars ? starPath() : heartPath();
  ctx.fillStyle = mixHex(design.borderColor, stars ? STAR_COLOR : HEART_COLOR, 0.85);
  for (const anchor of markAnchors(design.template)) {
    const size = 24 + rand() * 12;
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate((rand() - 0.5) * 0.7);
    ctx.scale(size, size);
    ctx.fill(path);
    ctx.restore();
  }
}

function drawTape(ctx: CanvasRenderingContext2D, design: StripDesign, rand: () => number): void {
  const { slots } = design.template;
  const first = slots[0];
  const last = slots[slots.length - 1];
  if (!first || !last) return;
  const pieces = [
    { x: first.rect.x + 24, y: first.rect.y + 4, angle: -0.6 },
    { x: last.rect.x + last.rect.w - 24, y: last.rect.y + 4, angle: 0.6 },
  ];
  ctx.fillStyle = mixHex(design.borderColor, TAPE_COLOR, 0.75);
  ctx.globalAlpha = 0.7;
  for (const piece of pieces) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle + (rand() - 0.5) * 0.2);
    ctx.fillRect(-70, -22, 140, 44);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawSprockets(ctx: CanvasRenderingContext2D, design: StripDesign, ink: string): void {
  const { widthPx, heightPx } = design.template;
  ctx.fillStyle = mixHex(design.borderColor, ink, 0.2);
  for (let y = SPROCKET.edge; y + SPROCKET.h < heightPx - SPROCKET.edge; y += SPROCKET.step) {
    for (const x of [SPROCKET.x, widthPx - SPROCKET.x - SPROCKET.w]) {
      ctx.beginPath();
      ctx.roundRect(x, y, SPROCKET.w, SPROCKET.h, 4);
      ctx.fill();
    }
  }
}

export function drawDecor(ctx: CanvasRenderingContext2D, design: StripDesign, ink: string): void {
  if (design.decor === 'none') return;
  const rand = mulberry32(design.seed ^ DECOR_SALT);
  ctx.save();
  if (design.decor === 'sprockets') {
    if (design.template.copiesOnSheet === 2) drawSprockets(ctx, design, ink);
  } else if (design.decor === 'tape') drawTape(ctx, design, rand);
  else drawMarks(ctx, design, rand);
  ctx.restore();
}
