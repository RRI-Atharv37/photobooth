export function drawTestCard(w: number, h: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for the look test card');
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(0, 0, w, h);

  const skin = ctx.createLinearGradient(0, 0, w, 0);
  skin.addColorStop(0, '#f6d9c4');
  skin.addColorStop(0.5, '#d9a47f');
  skin.addColorStop(1, '#8a5a3c');
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, w, h * 0.3);

  const grey = ctx.createLinearGradient(0, 0, w, 0);
  grey.addColorStop(0, '#000');
  grey.addColorStop(1, '#fff');
  ctx.fillStyle = grey;
  ctx.fillRect(0, h * 0.3, w, h * 0.2);

  const patches = ['#d02020', '#e08a20', '#e0d020', '#30a030', '#2090c0', '#3040c0', '#a030b0'];
  const pw = w / patches.length;
  patches.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.fillRect(i * pw, h * 0.5, pw, h * 0.3);
  });

  ctx.fillStyle = '#202020';
  ctx.fillRect(0, h * 0.8, w, h * 0.2);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.9, h * 0.06, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}
