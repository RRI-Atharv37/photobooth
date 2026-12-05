let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

export function beep(final: boolean): void {
  if (ctx === null) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = final ? 1320 : 880;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.015);
  gain.gain.linearRampToValueAtTime(0, now + 0.09);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

export function shutter(): void {
  if (ctx === null) return;
  const now = ctx.currentTime;

  const noiseLength = Math.round(ctx.sampleRate * 0.04);
  const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseLength; i++) samples[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2500;
  band.Q.value = 0.8;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.35, now);
  noiseGain.gain.linearRampToValueAtTime(0, now + 0.04);
  noise.connect(band).connect(noiseGain).connect(ctx.destination);
  noise.start(now);

  const click = ctx.createOscillator();
  const clickGain = ctx.createGain();
  click.frequency.value = 180;
  clickGain.gain.setValueAtTime(0.35, now);
  clickGain.gain.linearRampToValueAtTime(0, now + 0.025);
  click.connect(clickGain).connect(ctx.destination);
  click.start(now);
  click.stop(now + 0.025);
}
