// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

/**
 * Original stage studies, IDs 13-24. Aspect-correct geometry stays in short-side
 * units; horizon placement stays in frame fractions. Motion is evaluated from
 * closed E/W/O paths, never accumulated. No frame-random shimmer or grain.
 *
 * The color helpers preserve palette hue while bounding OKLab L to 0.235 over
 * at least 72% of the canvas. Only a narrow top, floor, or side-light region
 * can exceed that value. Linear RGB stays below the 0.80 highlight knee.
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// 13 - Sanctuary Beams. Ceiling light caught by slow, large-scale dust.
const SANCTUARY_BEAMS_SOURCE = glsl`
  vec3 wf13_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float cap = 0.235 + 0.34 * room;
    float gain = min(1.0, cap / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float px = 1.0 / max(outShort, 1.0);
    float guard = mix(20.0, 32.0, u_cameraSafe) * px;
    float n = clamp(floor(view.x / max(0.66 / wfDensity(), guard) + 0.5), 1.0, 12.0);
    float down = 0.54 * view.y - uv.y;
    float beams = 0.0;
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 rnd = hash22(vec2(fi + 3.0, u_seed.x));
      float x = ((fi + 0.5) / n - 0.5) * view.x;
      float angle = 0.01745329252 * u_p.z * sin(u_osc * u_theta + TAU * rnd.x);
      float width = max(guard, u_p.x * (0.065 + 0.075 * down));
      float d = (uv.x - x - tan(angle) * down) / width;
      float cone = exp(-0.5 * d * d) * exp(-down / (0.66 * view.y));
      beams += cone * mix(0.7, 1.0, rnd.y);
    }
    float air = pfbm(uv * vec2(0.9, 1.1), u_theta, u_R, 3, 1.1, u_seed.zw);
    float dust = clamp(0.63 + 0.38 * air, 0.25, 0.95);
    float top = smoothstep(0.76, 0.98, fragNorm.y);
    float center = 1.0 - 0.62 * exp(-dot((fragNorm - 0.5) * vec2(3.5, 4.0),
                                               (fragNorm - 0.5) * vec2(3.5, 4.0)));
    float beamWidth = max(guard, 0.065 * u_p.x);
    float resolve = smoothstep(1.0, 3.5, beamWidth * outShort / max(u_pxScale, 0.001));
    float t = 0.028 + resolve * u_p.y * beams * dust * center * (0.24 + 0.41 * top);
    return (wf13_color(t, top)) * wfLayer;
  }
`;

// 14 - Candlelight Motes. Defocused embers with flat, invisible lifetime joins.
const CANDLELIGHT_MOTES_SOURCE = glsl`
  float wf14_lifetime(float age) {
    if (age <= 0.0 || age >= 1.0) return 0.0;
    // The exponential is flat to all orders at the wrapped endpoints.
    float bump = exp(4.0 - 1.0 / (age * (1.0 - age)));
    return bump * smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.85, 1.0, age));
  }

  vec3 wf14_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float n = clamp(floor(10.0 * view.x * u_p.x * wfDensity()), 3.0, 28.0);
    float glow = 0.0;
    for (int i = 0; i < 28; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 rnd = hash22(vec2(fi + 1.3, u_seed.x + 9.1));
      vec2 rnd2 = hash22(vec2(fi + 19.7, u_seed.z));
      float age = fract(u_wind * u_phase + rnd.y);
      float x = (rnd.x - 0.5) * view.x;
      x += 0.045 * sin(TAU * age + TAU * rnd2.y);
      float y = (-0.60 + 0.94 * age) * view.y;
      float radius = max(mix(0.027, 0.065, rnd2.x) * u_p.y,
                         mix(5.0, 8.0, u_cameraSafe) / max(outShort, 1.0));
      vec2 d = (uv - vec2(x, y)) / radius;
      // A Gaussian lens blur with a broad halo; no hard disc or bright center pixel.
      float bokeh = 0.73 * exp(-dot(d, d)) + 0.27 * exp(-0.22 * dot(d, d));
      float resolve = smoothstep(1.5, 3.5, radius * outShort / max(u_pxScale, 0.001));
      glow += resolve * wf14_lifetime(age) * bokeh * mix(0.38, 0.72, rnd2.y);
    }
    float haze = pfbm(uv * vec2(0.65, 0.8), u_theta, u_R, 3, 1.1, u_seed.zw);
    float floorLight = exp(-pow((fragNorm.y + 0.06) / 0.22, 2.0));
    float room = 1.0 - smoothstep(0.06, 0.23, fragNorm.y);
    return (wf14_color(0.035 + 0.24 * floorLight * (0.65 + haze * 0.3) + u_p.z * glow, room)) * wfLayer;
  }
`;

// 15 - Velvet Dusk. Three broad cloud veils above a quiet, dark stage floor.
const VELVET_DUSK_SOURCE = glsl`
  vec3 wf15_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float floorY = u_p.x;
    float y = fragNorm.y - floorY;
    float cloud = pfbm(uv * vec2(0.32, 1.2), u_theta, u_R, 3, 1.08, u_seed.xy);
    float veil = pfbm(uv * vec2(0.55, 1.7) + vec2(8.1, 2.3), u_theta,
                      u_R * 0.6, 2, 1.1, u_seed.zw);
    float foldedY = y + u_p.z * 0.026 * cloud;
    float low = exp(-pow((foldedY - 0.035) / 0.055, 2.0));
    float middle = exp(-pow((foldedY - 0.12) / 0.11, 2.0));
    float high = exp(-pow((foldedY - 0.31) / 0.22, 2.0));
    float air = clamp(0.65 + 0.26 * cloud + 0.1 * veil, 0.2, 0.95);
    float stage = smoothstep(-0.045, 0.035, y);
    float light = (0.43 * low + 0.24 * middle + 0.09 * high) * air;
    float room = 1.0 - smoothstep(0.10, 0.24, fragNorm.y);
    return (wf15_color(0.025 + stage * u_p.y * light, room)) * wfLayer;
  }
`;

// 16 - Silent Sky. Fixed stars, a deep wash, and one gentle shared sky rhythm.
const NORTH_STAR_SOURCE = glsl`
  vec3 wf16_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float stars = 0.0;
    float n = clamp(floor(u_p.x * view.x * view.y * 9.0 * wfDensity()), 3.0, 32.0);
    // Duration is a static rate guard, never a running clock. Integer O only;
    // very short loops hold the stars steady rather than exceed 0.3 Hz.
    float harmonic = min(u_osc, floor(0.3 * u_loopSec));
    for (int i = 0; i < 32; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 rnd = hash22(vec2(fi + 9.1, u_seed.x + 0.7));
      vec2 point = (vec2(rnd.x, 0.26 + 0.70 * rnd.y) - 0.5) * view;
      // Gentle closed sky drift remains resolvable after H.264 quantization;
      // twinkle stays independently rate-limited, with no flashing on short loops.
      float origin = TAU * rnd.x;
      float drift = u_osc * u_theta + origin;
      point += 0.025 * (vec2(cos(drift), sin(drift)) - vec2(cos(origin), sin(origin)));
      float radius = max(mix(0.0035, 0.0075, rnd.y),
                         mix(2.5, 4.0, u_cameraSafe) / max(outShort, 1.0));
      vec2 d = (uv - point) / radius;
      float core = exp(-0.5 * dot(d, d)) + 0.13 * exp(-0.07 * dot(d, d));
      float twinkle = 0.92 + 0.08 * sin(harmonic * u_theta + TAU * rnd.x);
      float resolve = smoothstep(1.0, 2.5, radius * outShort / max(u_pxScale, 0.001));
      stars += resolve * core * twinkle;
    }
    float air = pfbm(uv * vec2(0.22, 0.48), u_theta, u_R, 2, 1.05, u_seed.zw);
    float hazeDrift = cos(TAU * fragNorm.x - u_osc * u_theta);
    float dusk = exp(-pow((fragNorm.y - 0.12 - 0.045 * hazeDrift) / 0.18, 2.0));
    float room = smoothstep(0.76, 0.98, fragNorm.y);
    return (wf16_color(0.022 + 0.13 * dusk * (0.8 + 0.15 * air) + u_p.y * stars, room)) * wfLayer;
  }
`;

// 17 - Rising Mist. Curl bends a periodic vertical noise cylinder into fog.
const RISING_MIST_SOURCE = glsl`
  vec3 wf17_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float pitch = max(u_p.z, mix(24.0, 36.0, u_cameraSafe) / max(outShort, 1.0));
    float a = TAU * (uv.y / pitch - u_wind * u_phase);
    vec2 cylinder = 0.45 * vec2(cos(a), sin(a));
    vec2 q = vec2(uv.x * 1.1, 0.0) + cylinder;
    vec2 curl = pcurl(q * 0.65, u_theta, u_R * 0.6, u_seed.zw);
    float body = pfbm(q + u_p.y * 0.13 * curl, u_theta, u_R, 3, 1.1, u_seed.xy);
    float veil = pfbm(q * vec2(0.6, 0.8) + vec2(7.0, 3.1), u_theta,
                      u_R * 0.6, 2, 1.1, u_seed.wz);
    float fog = pow(clamp(0.50 + 0.70 * body + 0.14 * veil, 0.0, 1.0), 2.0);
    float lower = exp(-pow((fragNorm.y + 0.025) / 0.17, 2.0));
    float resolve = smoothstep(3.0, 6.0, pitch * outShort / max(u_pxScale, 0.001));
    float room = 1.0 - smoothstep(0.08, 0.24, fragNorm.y);
    return (wf17_color(0.024 + resolve * u_p.x * lower * (0.19 + 0.81 * fog), room)) * wfLayer;
  }
`;

// 18 - Still Waters. Long swells, dark water, and a distant reflected sky.
const STILL_WATERS_SOURCE = glsl`
  vec3 wf18_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float pitch = max(u_p.y, mix(28.0, 42.0, u_cameraSafe) / max(outShort, 1.0));
    float horizon = u_p.z;
    float dy = (fragNorm.y - horizon) * view.y;
    float warp = pfbm(uv * vec2(0.28, 0.6), u_theta, u_R, 2, 1.05, u_seed.xy);
    float a = TAU * (dy / pitch + u_wind * u_phase) + 0.24 * sin(uv.x * 1.4) + 0.15 * warp;
    float swell = 0.5 + 0.5 * cos(a);
    float reflection = exp(-pow(uv.x / (0.28 + 0.15 * view.x), 2.0));
    float lake = 1.0 - smoothstep(-0.015, 0.02, dy);
    float coreWidth = max(0.012 * view.y, 4.0 / max(outShort, 1.0));
    float line = exp(-pow(dy / coreWidth, 2.0));
    float sheen = exp(-pow(dy / (0.08 * view.y), 2.0));
    float resolve = smoothstep(3.0, 6.0, pitch * outShort / max(u_pxScale, 0.001));
    float water = lake * (0.055 + 0.18 * reflection) * swell * swell;
    float t = 0.025 + u_p.x * (0.32 * line + 0.15 * sheen + resolve * water);
    float room = 1.0 - smoothstep(0.08, 0.24, fragNorm.y);
    return (wf18_color(t, room)) * wfLayer;
  }
`;

// 19 - Ribbon Fold. Analytic satin normals and a grazing, directional rim.
const RIBBON_FOLD_SOURCE = glsl`
  vec3 wf19_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float pitch = max(u_p.x, mix(32.0, 48.0, u_cameraSafe) / max(outShort, 1.0));
    vec2 across = vec2(0.86, 0.51);
    vec2 along = vec2(-across.y, across.x);
    float drape = pfbm(uv * vec2(0.42, 0.3), u_theta, u_R, 3, 1.08, u_seed.xy);
    float a = TAU * (dot(uv, across) / pitch + 0.18 * drape);
    float b = dot(uv, along) * 1.3;
    float slope = cos(a) + 0.30 * cos(2.0 * a + 0.45 * sin(b));
    vec3 normal = normalize(vec3(-across * slope * u_p.z, 1.0));
    vec3 light = normalize(vec3(cos(u_p.w), sin(u_p.w), 0.25));
    vec3 halfVector = normalize(light + vec3(0.0, 0.0, 1.0));
    float rim = pow(max(dot(normal, halfVector), 0.0), 14.0);
    float cavity = 0.35 + 0.65 * (0.5 + 0.5 * sin(a));
    float resolve = smoothstep(3.0, 7.0, pitch * outShort / max(u_pxScale, 0.001));
    float edge = smoothstep(0.36, 0.50, abs(fragNorm.x - 0.5));
    float t = 0.035 + resolve * (0.12 * cavity + u_p.y * 0.58 * rim * cavity);
    return (wf19_color(t, edge)) * wfLayer;
  }
`;

// 20 - Cathedral Glass. Organic thickness, seeded air, broad refracted light.
const CATHEDRAL_GLASS_SOURCE = glsl`
  float wf20_height(vec2 q) {
    return pfbm(q, 0.0, 0.0, 3, 1.0, u_seed.xy);
  }

  vec3 wf20_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float scale = max(u_p.z, mix(18.0, 28.0, u_cameraSafe) * 4.0 / max(outShort, 1.0));
    vec2 q = uv / scale;
    float e = max(0.014, u_pxScale / max(outShort * scale, 1.0));
    float h = wf20_height(q);
    vec2 grad = vec2(wf20_height(q + vec2(e, 0.0)) - wf20_height(q - vec2(e, 0.0)),
                     wf20_height(q + vec2(0.0, e)) - wf20_height(q - vec2(0.0, e))) / (2.0 * e);
    // Static glass refracts the evolving light behind it; the wall never boils.
    vec2 lens = uv + u_p.x * 0.10 * grad;
    float air = pfbm(lens * vec2(0.7, 0.5), u_theta, u_R, 3, 1.08, u_seed.zw);
    float x = lens.x + 0.23 * sin(u_osc * u_theta);
    float window = exp(-pow((x - 0.38 * view.x) / 0.27, 2.0));
    window += 0.56 * exp(-pow((x + 0.42 * view.x) / 0.43, 2.0));
    vec3 normal = normalize(vec3(-0.22 * grad, 1.0));
    float spec = pow(max(dot(normal, normalize(vec3(-0.3, 0.5, 1.0))), 0.0), 9.0);
    float seedy = pnoise(q * 1.7 + vec2(3.0, 8.0), 0.0, 0.0, u_seed.wz);
    float resolve = smoothstep(3.0, 6.0, scale * outShort / (4.0 * max(u_pxScale, 0.001)));
    float t = 0.038 + window * (0.30 + 0.12 * air) + resolve * u_p.y * 0.12 * spec * (0.7 + 0.3 * seedy);
    float edge = smoothstep(0.36, 0.50, abs(fragNorm.x - 0.5));
    return (wf20_color(t, edge)) * wfLayer;
  }
`;

// 21 - Glass Block. Continuous pillow lenses meet softly at opaque mortar.
const GLASS_BLOCK_SOURCE = glsl`
  vec3 wf21_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float minPitch = mix(28.0, 40.0, u_cameraSafe);
    float pitchOut = max(max(0.10, u_p.x) * outShort, minPitch);
    vec2 cell = (fragNorm - 0.5) * u_outputRes / pitchOut;
    // Cosine pillow height and its gradient are periodic across every seam.
    vec2 angle = TAU * cell;
    vec2 pillow = 0.5 + 0.5 * cos(angle);
    vec2 slope = -0.5 * sin(angle) * pillow.yx;
    vec2 refractUv = uv + u_p.y * 0.11 * slope;
    float phase = u_osc * u_theta;
    float windowX = 0.48 + 0.20 * sin(phase);
    float light = exp(-pow((refractUv.x - windowX) / 0.35, 2.0));
    light += 0.45 * exp(-pow((refractUv.x + 0.70 + 0.12 * cos(phase)) / 0.52, 2.0));
    float haze = pfbm(refractUv * 0.65, u_theta, u_R, 2, 1.05, u_seed.xy);
    float bevel = pow(0.5 + 0.5 * cos(angle.x + 0.45), 5.0) * pillow.y;
    float edgeDistance = min(pillow.x, pillow.y);
    float mortar = smoothstep(0.001, 0.028, edgeDistance);
    float resolve = smoothstep(4.0, 8.0, pitchOut / max(u_pxScale, 0.001));
    float body = (0.07 + 0.40 * light * (0.7 + 0.15 * haze) + 0.13 * u_p.z * bevel);
    float t = mix(0.05 + 0.24 * light, body * mix(0.28, 1.0, mortar), resolve);
    float edge = smoothstep(0.36, 0.50, abs(fragNorm.x - 0.5));
    return (wf21_color(t, edge)) * wfLayer;
  }
`;

// 22 - Warm Louvers. Angled timber shadows, softly lit through frosted gaps.
const STAINED_VEIL_SOURCE = glsl`
  vec3 wf22_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float pitchOut = max(u_p.x * outShort, mix(28.0, 42.0, u_cameraSafe));
    vec2 across = vec2(cos(u_p.z), sin(u_p.z));
    vec2 op = (fragNorm - 0.5) * u_outputRes;
    float a = TAU * (dot(op, across) / pitchOut - u_wind * u_phase);
    // A low-pass cosine lobe gives timber edges a large penumbra.
    float shaft = pow(0.5 + 0.5 * cos(a), 3.0);
    float wash = pfbm(uv * vec2(0.4, 0.55), u_theta, u_R, 2, 1.05, u_seed.xy);
    float window = exp(-pow((uv.x - 0.38) / 0.85, 2.0));
    float floor = 0.3 + 0.7 * (1.0 - fragNorm.y);
    float resolve = smoothstep(4.0, 9.0, pitchOut / max(u_pxScale, 0.001));
    float light = mix(0.3125, shaft, resolve) * (0.7 + 0.18 * wash);
    float t = 0.035 + u_p.y * (0.47 * light * window * floor + 0.045 * window);
    float edge = smoothstep(0.36, 0.50, abs(fragNorm.x - 0.5));
    return (wf22_color(t, edge)) * wfLayer;
  }
`;

// 23 - Warm Plaster Sweep. Stationary trowel relief under wrapped raking light.
const PARCHMENT_LIGHT_SOURCE = glsl`
  float wf23_height(vec2 q) {
    float broad = pfbm(q * vec2(0.65, 1.1), 0.0, 0.0, 3, 1.0, u_seed.xy);
    float stroke = pnoise(q * vec2(0.45, 2.8) + vec2(2.0, 7.0), 0.0, 0.0, u_seed.zw);
    return 0.78 * broad + 0.22 * stroke;
  }

  vec3 wf23_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    float gain = min(1.0, (0.235 + 0.34 * room) / max(linearToOklab(c).x, 0.00001));
    return min(c * gain * gain * gain, vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float scale = max(u_p.z, mix(16.0, 24.0, u_cameraSafe) * 4.0 / max(outShort, 1.0));
    vec2 q = uv / scale;
    float e = max(0.015, u_pxScale / max(outShort * scale, 1.0));
    float h = wf23_height(q);
    vec2 grad = vec2(wf23_height(q + vec2(e, 0.0)) - wf23_height(q - vec2(e, 0.0)),
                     wf23_height(q + vec2(0.0, e)) - wf23_height(q - vec2(0.0, e))) / (2.0 * e);
    vec3 normal = normalize(vec3(-u_p.y * 0.42 * grad, 1.0));
    float diffuse = max(dot(normal, normalize(vec3(-0.8, 0.45, 0.4))), 0.0);
    float position = fragNorm.x + 0.17 * (fragNorm.y - 0.5);
    // A circular Gaussian crosses either frame edge with identical velocity.
    // No spatial noise is translated through a discontinuous fract coordinate.
    float angle = TAU * (position - u_wind * u_phase - 0.31);
    float sun = exp((cos(angle) - 1.0) / (u_p.x * u_p.x));
    float resolve = smoothstep(3.0, 7.0, scale * outShort / (4.0 * max(u_pxScale, 0.001)));
    float relief = mix(0.66, 0.48 + 0.42 * diffuse + 0.12 * h, resolve);
    float t = 0.045 + 0.63 * sun * relief;
    float edge = smoothstep(0.36, 0.50, abs(fragNorm.x - 0.5));
    return (wf23_color(t, edge)) * wfLayer;
  }
`;

// 24 - Pentecost Glow. Restrained, low charcoal warmth; no flames or sparks.
const EMBER_ASH_SOURCE = glsl`
  vec3 wf24_color(float t, float room) {
    vec3 c = samplePalette(clamp(t, 0.0, 0.80));
    vec3 lab = linearToOklab(c);
    float chroma = length(lab.yz);
    lab.yz *= min(1.0, 0.12 / max(chroma, 0.00001));
    lab.x = min(lab.x, 0.235 + 0.34 * room);
    return clamp(oklabToLinear(lab), vec3(0.0), vec3(0.80));
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float outShort = min(u_outputRes.x, u_outputRes.y);
    float pitch = max(0.42, mix(24.0, 36.0, u_cameraSafe) / max(outShort, 1.0));
    float a = TAU * (uv.y / pitch - u_wind * u_phase);
    vec2 q = vec2(uv.x * 0.75, 0.0) + 0.38 * vec2(cos(a), sin(a));
    float plume = pfbm(q, u_theta, u_R, 3, 1.08, u_seed.xy);
    float air = pfbm(q + vec2(7.0, 1.8), u_theta, u_R * 0.65, 2, 1.08, u_seed.zw);
    float y = fragNorm.y + 0.022 * u_p.y * plume;
    float coal = exp(-pow((y + 0.02) / u_p.x, 2.0));
    float shoulder = exp(-pow((y - 0.025) / (u_p.x * 0.40), 2.0));
    float bank = 0.65 + 0.18 * cos(uv.x * 1.8 + u_seed.z) + 0.15 * air;
    float resolve = smoothstep(3.0, 6.0, pitch * outShort / max(u_pxScale, 0.001));
    float t = 0.024 + u_p.z * (0.48 * coal * bank + 0.20 * shoulder) * mix(0.8, 1.0, resolve);
    float room = 1.0 - smoothstep(0.07, 0.24, fragNorm.y);
    return (wf24_color(t, room)) * wfLayer;
  }
`;

/** Twelve original stage Looks; immutable, append-only IDs 13 through 24. */
export const WAVE_STAGE_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 13,
    slug: 'sanctuary-beams',
    name: 'Sanctuary Beams',
    family: 'haze',
    version: 1,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.085,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.25,
    boilThreshold: 1.6,
    bitrateBoost: 1.2,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('beamWidth', 'Beam width', 0.7, 1.8, 1.15, true),
      param('hazeLight', 'Haze light', 0.35, 1.0, 0.7, true),
      param('sway', 'Beam sway', 0, 3, 2, false, { unit: 'deg' }),
    ],
    fragmentSource: SANCTUARY_BEAMS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stage', 'volumetric', 'overhead', 'lyric-friendly'],
  },
  {
    id: 14,
    slug: 'candlelight-motes',
    name: 'Candlelight Motes',
    family: 'haze',
    version: 1,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.065,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.22,
    boilThreshold: 1.5,
    bitrateBoost: 1.2,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('motes', 'Mote density', 0.3, 1.0, 0.55, true),
      param('defocus', 'Defocus', 0.8, 1.8, 1.2, true),
      param('glow', 'Ember glow', 0.25, 0.8, 0.55, false),
    ],
    fragmentSource: CANDLELIGHT_MOTES_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['christmas', 'eve', 'communion', 'bokeh', 'warm'],
  },
  {
    id: 15,
    slug: 'velvet-dusk',
    name: 'Velvet Dusk',
    family: 'haze',
    version: 1,
    composition: 'horizon',
    channels: ['E'],
    nativeRate: 0.075,
    nativeWinding: 0,
    nativeOsc: 0,
    breatheThreshold: 0.24,
    boilThreshold: 1.6,
    bitrateBoost: 1.25,
    defaultPaletteId: 15,
    defaultFinishId: 0,
    params: [
      param('floorHeight', 'Stage floor', 0.03, 0.16, 0.07, true),
      param('twilight', 'Twilight', 0.5, 1.3, 1.0, true),
      param('cloudVeils', 'Cloud veils', 0.2, 1.0, 0.6, false),
    ],
    fragmentSource: VELVET_DUSK_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['twilight', 'sky', 'ultrawide', 'quiet'],
  },
  {
    id: 16,
    slug: 'north-star',
    name: 'Silent Sky',
    family: 'haze',
    version: 1,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.035,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.12,
    boilThreshold: 1.2,
    bitrateBoost: 1.25,
    defaultPaletteId: 22,
    defaultFinishId: 0,
    params: [
      param('starDensity', 'Star density', 0.25, 1.0, 0.55, true),
      param('starlight', 'Starlight', 0.2, 0.65, 0.45, true),
    ],
    fragmentSource: NORTH_STAR_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['advent', 'christmas', 'night', 'stars', 'quiet'],
  },
  {
    id: 17,
    slug: 'rising-mist',
    name: 'Rising Mist',
    family: 'current',
    version: 1,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.065,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.22,
    boilThreshold: 1.4,
    bitrateBoost: 1.2,
    defaultPaletteId: 22,
    defaultFinishId: 0,
    params: [
      param('mistLight', 'Mist light', 0.35, 0.95, 0.7, true),
      param('curl', 'Curl', 0.1, 0.8, 0.45, true),
      param('plumeScale', 'Plume scale', 0.45, 1.0, 0.7, false),
    ],
    fragmentSource: RISING_MIST_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['fog', 'stage', 'horizon', 'lyric-friendly'],
  },
  {
    id: 18,
    slug: 'still-waters',
    name: 'Still Waters',
    family: 'current',
    version: 1,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.035,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.12,
    boilThreshold: 1.2,
    bitrateBoost: 1.2,
    defaultPaletteId: 19,
    defaultFinishId: 0,
    params: [
      param('reflection', 'Reflection', 0.3, 1.0, 0.75, true),
      param('swellScale', 'Swell scale', 0.06, 0.18, 0.11, true),
      param('horizon', 'Horizon height', 0.12, 0.24, 0.2, false),
    ],
    fragmentSource: STILL_WATERS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['baptism', 'water', 'lake', 'contemplative'],
  },
  {
    id: 19,
    slug: 'ribbon-fold',
    name: 'Ribbon Fold',
    family: 'current',
    version: 1,
    composition: 'field',
    channels: ['E'],
    nativeRate: 0.07,
    nativeWinding: 0,
    nativeOsc: 0,
    breatheThreshold: 0.23,
    boilThreshold: 1.5,
    bitrateBoost: 1.15,
    defaultPaletteId: 20,
    defaultFinishId: 0,
    params: [
      param('foldPitch', 'Fold scale', 0.35, 1.2, 0.7, true),
      param('rimLight', 'Rim light', 0.2, 1.0, 0.7, true),
      param('foldDepth', 'Fold depth', 0.5, 2.0, 1.2, false),
      param('lightAngle', 'Light angle', 0.15, 1.4, 0.6, false, { unit: 'rad' }),
    ],
    fragmentSource: RIBBON_FOLD_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['satin', 'drapery', 'warm', 'quiet'],
  },
  {
    id: 20,
    slug: 'cathedral-glass',
    name: 'Cathedral Glass',
    family: 'pane',
    version: 1,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.045,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.15,
    boilThreshold: 1.3,
    bitrateBoost: 1.15,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('refraction', 'Refraction', 0.2, 1.1, 0.65, true),
      param('glassSheen', 'Glass sheen', 0.1, 0.9, 0.45, true),
      param('hammerScale', 'Hammer scale', 0.25, 0.65, 0.4, false),
    ],
    fragmentSource: CATHEDRAL_GLASS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'architectural', 'antique', 'warm'],
  },
  {
    id: 21,
    slug: 'glass-block',
    name: 'Glass Block',
    family: 'pane',
    version: 1,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.04,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.14,
    boilThreshold: 1.3,
    bitrateBoost: 1.1,
    defaultPaletteId: 24,
    defaultFinishId: 0,
    params: [
      param('blockPitch', 'Block size', 0.10, 0.3, 0.18, true),
      param('lensDepth', 'Lens depth', 0.2, 1.0, 0.65, true),
      param('bevelLight', 'Bevel light', 0.1, 0.8, 0.4, false),
    ],
    fragmentSource: GLASS_BLOCK_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'mid-century', 'architecture', 'columns'],
  },
  {
    id: 22,
    slug: 'stained-veil',
    name: 'Warm Louvers',
    family: 'pane',
    version: 1,
    composition: 'columns',
    channels: ['E', 'W'],
    nativeRate: 0.04,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.14,
    boilThreshold: 1.3,
    bitrateBoost: 1.15,
    defaultPaletteId: 21,
    defaultFinishId: 0,
    params: [
      param('louverPitch', 'Louver spacing', 0.10, 0.32, 0.19, true),
      param('shaftLight', 'Shaft light', 0.3, 1.1, 0.8, true),
      param('angle', 'Louver angle', 0.3, 0.9, 0.55, false, { unit: 'rad' }),
    ],
    fragmentSource: STAINED_VEIL_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['timber', 'frosted', 'architecture', 'warm'],
  },
  {
    id: 23,
    slug: 'parchment-light',
    name: 'Warm Plaster Sweep',
    family: 'material',
    version: 1,
    composition: 'field',
    channels: ['W'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0,
    boilThreshold: 0,
    bitrateBoost: 1.2,
    defaultPaletteId: 23,
    defaultFinishId: 0,
    params: [
      param('sunWidth', 'Sunbeam width', 0.35, 0.85, 0.6, true),
      param('trowelDepth', 'Trowel depth', 0.2, 1.0, 0.65, true),
      param('plasterScale', 'Plaster scale', 0.3, 0.8, 0.5, false),
    ],
    fragmentSource: PARCHMENT_LIGHT_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['plaster', 'handmade', 'sunlight', 'sermon'],
  },
  {
    id: 24,
    slug: 'ember-ash',
    name: 'Pentecost Glow',
    family: 'haze',
    version: 1,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.055,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.18,
    boilThreshold: 1.4,
    bitrateBoost: 1.25,
    defaultPaletteId: 18,
    defaultFinishId: 0,
    params: [
      param('glowHeight', 'Glow height', 0.08, 0.22, 0.14, true),
      param('warmAir', 'Warm air', 0.1, 0.8, 0.4, true),
      param('coalLight', 'Coal light', 0.4, 1.0, 0.8, false),
    ],
    fragmentSource: EMBER_ASH_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['pentecost', 'charcoal', 'warm', 'horizon', 'led-safe'],
  },
] satisfies LookManifest[]);
