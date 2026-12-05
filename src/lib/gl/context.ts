export interface GlCaps {
  halfFloatRT: boolean;
  floatRT: boolean;
  maxTextureSize: number;
}

const CONTEXT_ATTRIBUTES: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  premultipliedAlpha: false,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
};

export class WebGl2Unavailable extends Error {}

export function createGl(canvas: HTMLCanvasElement | OffscreenCanvas): {
  gl: WebGL2RenderingContext;
  caps: GlCaps;
} {
  const gl =
    canvas instanceof HTMLCanvasElement
      ? canvas.getContext('webgl2', CONTEXT_ATTRIBUTES)
      : canvas.getContext('webgl2', CONTEXT_ATTRIBUTES);
  if (!gl) throw new WebGl2Unavailable('WebGL2 is unavailable');
  return {
    gl,
    caps: {
      halfFloatRT: gl.getExtension('EXT_color_buffer_half_float') !== null,
      floatRT: gl.getExtension('EXT_color_buffer_float') !== null,
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    },
  };
}
