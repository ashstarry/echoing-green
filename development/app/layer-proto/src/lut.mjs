// GLSL for the baked Blender view transform (AgX, Medium High Contrast) stored as a 32^3 table in lut.png.
// lut.png is loaded with flipY = true, so texture v = 0 is the BOTTOM row of the file, which is g = 0 (verified with
// a grey ramp and the whole frame against beauty_static.png: counting g from the top row gives MAE ~140/255).
export const LUT_GLSL = /* glsl */`
uniform sampler2D uLut;
vec3 lutSample(vec3 c) {
  vec3 t = pow(clamp(c / 16.0, 0.0, 1.0), vec3(1.0 / 3.0)) * 31.0;
  float b0 = floor(t.b);
  float fb = t.b - b0;
  float b1 = min(b0 + 1.0, 31.0);
  vec2 uv = vec2((t.r + 0.5) / 1024.0, (t.g + 0.5) / 32.0);
  vec3 a = texture2D(uLut, uv + vec2(b0 / 32.0, 0.0)).rgb;
  vec3 d = texture2D(uLut, uv + vec2(b1 / 32.0, 0.0)).rgb;
  return mix(a, d, fb); // already display-encoded sRGB: written to the screen as is
}
`;
