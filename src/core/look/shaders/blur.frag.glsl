#version 300 es
precision highp float;

uniform sampler2D uSrc;
uniform vec2 uDir;
uniform vec2 uTexel;
uniform float uSigma;

in vec2 vUv;
out vec4 outColor;

// Taps sit half a sigma apart so nine bilinear fetches cover about two sigma each side.
void main() {
  float step = max(uSigma * 0.5, 1.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = -4; i <= 4; i++) {
    float d = float(i) * step;
    float w = exp(-0.5 * d * d / (uSigma * uSigma));
    sum += w * texture(uSrc, vUv + uDir * uTexel * d).rgb;
    total += w;
  }
  outColor = vec4(sum / total, 1.0);
}
