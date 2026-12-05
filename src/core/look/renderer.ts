import { createGl } from '../../lib/gl/context';
import { createProgram, uniformLocations } from '../../lib/gl/program';
import { createLut3D, createTexture2D, uploadSource } from '../../lib/gl/texture';
import { disposeFullscreen, drawFullscreen } from '../../lib/gl/fullscreen';
import fragSrc from './shaders/look.frag.glsl?raw';
import vertSrc from './shaders/fullscreen.vert.glsl?raw';
import { buildLutData } from './lut';
import type { CropRect, LookId, LookSpec, RenderParams } from './types';

const LUT_SIZE = 33;
const UNIFORMS = ['uSrc', 'uLut', 'uCrop', 'uMirror', 'uExposure', 'uFlash'] as const;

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
  private readonly program: WebGLProgram;
  private readonly loc: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private readonly srcTex: WebGLTexture;
  private lutTex: WebGLTexture | null = null;
  private look: LookSpec | null = null;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
    this.canvas = canvas;
    const { gl } = createGl(canvas);
    this.gl = gl;
    this.program = createProgram(gl, vertSrc, fragSrc, 'look');
    this.loc = uniformLocations(gl, this.program, UNIFORMS);
    this.srcTex = createTexture2D(gl, 1, 1, {
      internal: gl.RGBA8,
      format: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      filter: gl.LINEAR,
    });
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
    if (this.canvas.width !== params.outW || this.canvas.height !== params.outH) {
      this.canvas.width = params.outW;
      this.canvas.height = params.outH;
    }
    gl.viewport(0, 0, params.outW, params.outH);
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    uploadSource(gl, this.srcTex, src);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, lutTex);
    gl.uniform1i(this.loc.uSrc, 0);
    gl.uniform1i(this.loc.uLut, 1);
    const { crop } = params;
    gl.uniform4f(this.loc.uCrop, crop.x, crop.y, crop.w, crop.h);
    gl.uniform1i(this.loc.uMirror, params.mirror ? 1 : 0);
    gl.uniform1f(this.loc.uExposure, params.exposureGain);
    gl.uniform2f(this.loc.uFlash, look.flash.boost, look.flash.rolloff);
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
    if (this.lutTex) gl.deleteTexture(this.lutTex);
    gl.deleteTexture(this.srcTex);
    gl.deleteProgram(this.program);
    disposeFullscreen(gl);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
