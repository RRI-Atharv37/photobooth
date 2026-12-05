#version 300 es
precision highp float;

uniform sampler2D uSrc;
uniform float uThreshold;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  outColor = vec4(smoothstep(uThreshold, 1.0, luma) * c, 1.0);
}
