uniform sampler2D uT0;
uniform sampler2D uHal;
uniform sampler2D uSoftTex;
uniform bool uHalOn;
uniform float uHalStrength;
uniform vec3 uHalTint;
uniform float uSoft;
uniform float uAspect;
uniform float uVigAmount;
uniform float uVigInner;
uniform float uGrainAmount;
uniform float uGrainSize;
uniform float uSeed;
uniform bool uMonoGrain;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec3 c = texture(uT0, vUv).rgb;
  if (uHalOn) c += uHalStrength * texture(uHal, vUv).rgb * uHalTint;
  if (uSoft > 0.0) c = mix(c, max(c, texture(uSoftTex, vUv).rgb), uSoft);
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float v = 1.0 - uVigAmount * smoothstep(uVigInner, 1.2, length(p) * 1.414);
  c *= v;
  float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float amp = uGrainAmount * (0.35 + 0.65 * (1.0 - abs(2.0 * L - 1.0)));
  vec2 gp = floor(gl_FragCoord.xy / uGrainSize);
  float n = valueNoise2(gp, uSeed) - 0.5;
  vec3 nc = uMonoGrain
    ? vec3(n)
    : mix(vec3(n), vec3(hash(gp, uSeed + 1.0), hash(gp, uSeed + 2.0), hash(gp, uSeed + 3.0)) - 0.5, 0.4);
  c += nc * amp;
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
