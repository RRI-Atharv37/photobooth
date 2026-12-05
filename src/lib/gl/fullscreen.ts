const vaos = new WeakMap<WebGL2RenderingContext, WebGLVertexArrayObject>();

// The vertex shader derives positions from gl_VertexID, but WebGL2 still needs a VAO bound.
export function drawFullscreen(gl: WebGL2RenderingContext): void {
  let vao = vaos.get(gl);
  if (!vao) {
    vao = gl.createVertexArray();
    vaos.set(gl, vao);
  }
  gl.bindVertexArray(vao);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

export function disposeFullscreen(gl: WebGL2RenderingContext): void {
  const vao = vaos.get(gl);
  if (vao) gl.deleteVertexArray(vao);
  vaos.delete(gl);
}
