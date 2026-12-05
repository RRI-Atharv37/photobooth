uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}

float hash(vec2 p, float seed) {
  uint h = pcg(uint(int(p.x)) + pcg(uint(int(p.y)) + pcg(uint(seed))));
  return float(h >> 8u) / 16777216.0;
}

float valueNoise2(vec2 gp, float seed) {
  float fine = hash(gp, seed);
  vec2 q = gp * 0.5;
  vec2 i = floor(q);
  vec2 f = q - i;
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i, seed + 7.0);
  float b = hash(i + vec2(1.0, 0.0), seed + 7.0);
  float c = hash(i + vec2(0.0, 1.0), seed + 7.0);
  float d = hash(i + vec2(1.0, 1.0), seed + 7.0);
  float coarse = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  return 0.65 * fine + 0.35 * coarse;
}
