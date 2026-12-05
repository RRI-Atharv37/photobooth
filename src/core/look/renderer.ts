import { createGl, type GlCaps } from '../../lib/gl/context';
import { createProgram, uniformLocations } from '../../lib/gl/program';
import {
  createRenderTarget,
  disposeRenderTarget,
  type RenderTarget,
} from '../../lib/gl/framebuffer';
import { createLut3D, createTexture2D, uploadSource } from '../../lib/gl/texture';
import { disposeFullscreen, drawFullscreen } from '../../lib/gl/fullscreen';
import lookFrag from './shaders/look.frag.glsl?raw';
import brightFrag from './shaders/bright.frag.glsl?raw';
import blurFrag from './shaders/blur.frag.glsl?raw';
import compositeFrag from './shaders/composite.frag.glsl?raw';
import noiseSrc from './shaders/noise.glsl?raw';
import vertSrc from './shaders/fullscreen.vert.glsl?raw';
import { buildLutData } from './lut';
import { TIER_SPECS } from './tiers';
import type { CropRect, LookId, LookSpec, RenderParams } from './types';

const LUT_SIZE = 33;
const SOFT_SCALE = 0.25;
const SOFT_SIGMA_PX = 6;
const WIDE_BLUR_SIGMA_PX = 8;
const GRAIN_SEED_PERIOD = 1024;

const LOOK_UNIFORMS = ['uSrc', 'uLut', 'uCrop', 'uMirror', 'uExposure', 'uFlash'] as const;
const BRIGHT_UNIFORMS = ['uSrc', 'uThreshold'] as const;
const BLUR_UNIFORMS = ['uSrc', 'uDir', 'uTexel', 'uSigma'] as const;
const COMPOSITE_UNIFORMS = [
  'uT0',
  'uHal',
  'uSoftTex',
  'uHalOn',
  'uHalStrength',
  'uHalTint',
  'uSoft',
  'uAspect',
  'uVigAmount',
  'uVigInner',
  'uGrainAmount',
  'uGrainSize',
  'uSeed',
  'uMonoGrain',
] as const;

// GLSL has no includes, and #version has to be the first line of the assembled source.
const COMPOSITE_SOURCE = `#version 300 es\nprecision highp float;\nprecision highp int;\n${noiseSrc}\n${compositeFrag}`;

type TargetKey = 't0' | 'hal' | 'halTmp' | 'soft' | 'softTmp';
type TargetKind = 'rgba8' | 'rgba16f';

const lutCache = new Map<LookId, Uint8Array>();

export function coverCrop(srcW: number, srcH: number, outW: number, outH: number): CropRect {
  const srcAspect = srcW / srcH;
  const outAspect = outW / outH;
  if (srcAspect > outAspect) {
    const w = outAspect / srcAspect;
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }
  const h = srcAspect / outAspect;
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}

export class LookRenderer {
  private readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  private readonly gl: WebGL2RenderingContext;
  private readonly caps: GlCaps;
  private readonly lookProgram: WebGLProgram;
  private readonly brightProgram: WebGLProgram;
  private readonly blurProgram: WebGLProgram;
  private readonly compositeProgram: WebGLProgram;
  private readonly lookLoc: Record<(typeof LOOK_UNIFORMS)[number], WebGLUniformLocation | null>;
  private readonly brightLoc: Record<(typeof BRIGHT_UNIFORMS)[number], WebGLUniformLocation | null>;
  private readonly blurLoc: Record<(typeof BLUR_UNIFORMS)[number], WebGLUniformLocation | null>;
  private readonly compositeLoc: Record<
    (typeof COMPOSITE_UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  private readonly srcTex: WebGLTexture;
  private readonly targets = new Map<TargetKey, RenderTarget & { kind: TargetKind }>();
  private lutTex: WebGLTexture | null = null;
  private look: LookSpec | null = null;
  private frameCounter = 0;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
    this.canvas = canvas;
    const { gl, caps } = createGl(canvas);
    this.gl = gl;
    this.caps = caps;
    this.lookProgram = createProgram(gl, vertSrc, lookFrag, 'look');
    this.brightProgram = createProgram(gl, vertSrc, brightFrag, 'bright');
    this.blurProgram = createProgram(gl, vertSrc, blurFrag, 'blur');
    this.compositeProgram = createProgram(gl, vertSrc, COMPOSITE_SOURCE, 'composite');
    this.lookLoc = uniformLocations(gl, this.lookProgram, LOOK_UNIFORMS);
    this.brightLoc = uniformLocations(gl, this.brightProgram, BRIGHT_UNIFORMS);
    this.blurLoc = uniformLocations(gl, this.blurProgram, BLUR_UNIFORMS);
    this.compositeLoc = uniformLocations(gl, this.compositeProgram, COMPOSITE_UNIFORMS);
    this.srcTex = createTexture2D(gl, 1, 1, {
      internal: gl.RGBA8,
      format: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      filter: gl.LINEAR,
    });
  }

  get halationFormat(): '16f' | '8' {
    return this.halationKind() === 'rgba16f' ? '16f' : '8';
  }

  setLook(look: LookSpec): void {
    let data = lutCache.get(look.id);
    if (!data) {
      data = buildLutData(look.lut, LUT_SIZE);
      lutCache.set(look.id, data);
    }
    const previous = this.lutTex;
    this.lutTex = createLut3D(this.gl, LUT_SIZE, data);
    if (previous) this.gl.deleteTexture(previous);
    this.look = look;
  }

  render(src: TexImageSource, params: RenderParams): void {
    const { gl, look, lutTex } = this;
    if (!look || !lutTex) throw new Error('LookRenderer.render called before setLook');
    const { outW, outH } = params;
    if (this.canvas.width !== outW || this.canvas.height !== outH) {
      this.canvas.width = outW;
      this.canvas.height = outH;
    }
    const { quality } = params;
    const final = quality === 'final';
    const halScale = quality === 'final' ? 0.5 : TIER_SPECS[quality].halationScale;
    const { halation } = look;
    const halOn = halation !== null && halScale > 0;
    const softOn = look.softFocus > 0;

    const t0 = this.target('t0', outW, outH, 'rgba8');
    gl.bindFramebuffer(gl.FRAMEBUFFER, t0.fb);
    gl.viewport(0, 0, outW, outH);
    gl.useProgram(this.lookProgram);
    gl.activeTexture(gl.TEXTURE0);
    uploadSource(gl, this.srcTex, src);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, lutTex);
    gl.uniform1i(this.lookLoc.uSrc, 0);
    gl.uniform1i(this.lookLoc.uLut, 1);
    const { crop } = params;
    gl.uniform4f(this.lookLoc.uCrop, crop.x, crop.y, crop.w, crop.h);
    gl.uniform1i(this.lookLoc.uMirror, params.mirror ? 1 : 0);
    gl.uniform1f(this.lookLoc.uExposure, params.exposureGain);
    gl.uniform2f(this.lookLoc.uFlash, look.flash.boost, look.flash.rolloff);
    drawFullscreen(gl);

    let hal = t0;
    if (halOn) {
      const kind = this.halationKind();
      const w = Math.max(1, Math.round(outW * halScale));
      const h = Math.max(1, Math.round(outH * halScale));
      hal = this.target('hal', w, h, kind);
      const halTmp = this.target('halTmp', w, h, kind);
      this.brightPass(t0, hal, halation.threshold);
      const sigma = halation.radius * outH * halScale;
      const rounds = sigma > WIDE_BLUR_SIGMA_PX ? 2 : 1;
      for (let i = 0; i < rounds; i++) {
        this.blurPass(hal, halTmp, [1, 0], sigma);
        this.blurPass(halTmp, hal, [0, 1], sigma);
      }
    } else {
      this.releaseTargets('hal', 'halTmp');
    }

    let soft = t0;
    if (softOn) {
      const w = Math.max(1, Math.round(outW * SOFT_SCALE));
      const h = Math.max(1, Math.round(outH * SOFT_SCALE));
      soft = this.target('soft', w, h, 'rgba8');
      const softTmp = this.target('softTmp', w, h, 'rgba8');
      this.blurPass(t0, softTmp, [1, 0], SOFT_SIGMA_PX);
      this.blurPass(softTmp, soft, [0, 1], SOFT_SIGMA_PX);
    } else {
      this.releaseTargets('soft', 'softTmp');
    }

    this.frameCounter += 1;
    const seed = final ? params.grainSeed : this.frameCounter % GRAIN_SEED_PERIOD;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, outW, outH);
    gl.useProgram(this.compositeProgram);
    const loc = this.compositeLoc;
    this.bindTexture(0, t0.tex);
    this.bindTexture(1, hal.tex);
    this.bindTexture(2, soft.tex);
    gl.uniform1i(loc.uT0, 0);
    gl.uniform1i(loc.uHal, 1);
    gl.uniform1i(loc.uSoftTex, 2);
    gl.uniform1i(loc.uHalOn, halOn ? 1 : 0);
    gl.uniform1f(loc.uHalStrength, halation?.strength ?? 0);
    const tint = halation?.tint ?? [0, 0, 0];
    gl.uniform3f(loc.uHalTint, tint[0], tint[1], tint[2]);
    gl.uniform1f(loc.uSoft, look.softFocus);
    gl.uniform1f(loc.uAspect, outW / outH);
    gl.uniform1f(loc.uVigAmount, look.vignette.amount);
    gl.uniform1f(loc.uVigInner, look.vignette.inner);
    gl.uniform1f(loc.uGrainAmount, look.grain.amount);
    gl.uniform1f(loc.uGrainSize, look.grain.size);
    gl.uniform1f(loc.uSeed, seed);
    gl.uniform1i(loc.uMonoGrain, look.monoGrain ? 1 : 0);
    drawFullscreen(gl);
  }

  renderToBitmap(src: TexImageSource, params: RenderParams): Promise<ImageBitmap> {
    this.render(src, params);
    return createImageBitmap(this.canvas);
  }

  dispose(): void {
    const { gl } = this;
    // After a context loss every handle is already invalid, and calling loseContext again would warn.
    if (gl.isContextLost()) return;
    for (const rt of this.targets.values()) disposeRenderTarget(gl, rt);
    this.targets.clear();
    if (this.lutTex) gl.deleteTexture(this.lutTex);
    gl.deleteTexture(this.srcTex);
    gl.deleteProgram(this.lookProgram);
    gl.deleteProgram(this.brightProgram);
    gl.deleteProgram(this.blurProgram);
    gl.deleteProgram(this.compositeProgram);
    disposeFullscreen(gl);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private halationKind(): TargetKind {
    return this.caps.halfFloatRT || this.caps.floatRT ? 'rgba16f' : 'rgba8';
  }

  private bindTexture(unit: number, tex: WebGLTexture): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
  }

  private target(key: TargetKey, w: number, h: number, kind: TargetKind): RenderTarget {
    const existing = this.targets.get(key);
    if (existing?.w === w && existing.h === h && existing.kind === kind) return existing;
    if (existing) disposeRenderTarget(this.gl, existing);
    const created = { ...createRenderTarget(this.gl, w, h, kind), kind };
    this.targets.set(key, created);
    return created;
  }

  private releaseTargets(...keys: TargetKey[]): void {
    for (const key of keys) {
      const rt = this.targets.get(key);
      if (!rt) continue;
      disposeRenderTarget(this.gl, rt);
      this.targets.delete(key);
    }
  }

  private brightPass(from: RenderTarget, to: RenderTarget, threshold: number): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
    gl.viewport(0, 0, to.w, to.h);
    gl.useProgram(this.brightProgram);
    this.bindTexture(0, from.tex);
    gl.uniform1i(this.brightLoc.uSrc, 0);
    gl.uniform1f(this.brightLoc.uThreshold, threshold);
    drawFullscreen(gl);
  }

  private blurPass(
    from: RenderTarget,
    to: RenderTarget,
    dir: [number, number],
    sigmaPx: number,
  ): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
    gl.viewport(0, 0, to.w, to.h);
    gl.useProgram(this.blurProgram);
    this.bindTexture(0, from.tex);
    gl.uniform1i(this.blurLoc.uSrc, 0);
    gl.uniform2f(this.blurLoc.uDir, dir[0], dir[1]);
    gl.uniform2f(this.blurLoc.uTexel, 1 / to.w, 1 / to.h);
    gl.uniform1f(this.blurLoc.uSigma, Math.max(sigmaPx, 0.5));
    drawFullscreen(gl);
  }
}
