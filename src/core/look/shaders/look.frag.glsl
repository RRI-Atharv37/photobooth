#version 300 es
precision highp float;
precision highp sampler3D;

uniform sampler2D uSrc;
uniform sampler3D uLut;
uniform vec4 uCrop;
uniform bool uMirror;
uniform float uExposure;
uniform vec2 uFlash;

in vec2 vUv;
out vec4 outColor;

vec3 srgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

vec3 linearToSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

void main() {
  vec2 uv = vUv;
  if (uMirror) uv.x = 1.0 - uv.x;
  vec2 s = uCrop.xy + uv * uCrop.zw;
  vec3 c = texture(uSrc, vec2(s.x, 1.0 - s.y)).rgb;
  vec3 lin = srgbToLinear(c) * uExposure * uFlash.x;
  lin = lin / (1.0 + lin * uFlash.y);
  c = clamp(linearToSrgb(lin), 0.0, 1.0);
  c = texture(uLut, c * (32.0 / 33.0) + 0.5 / 33.0).rgb;
  outColor = vec4(c, 1.0);
}
