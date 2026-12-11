// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Family I — Haze. Light moving through atmosphere: the stage haze every church
 * already runs. Values sit very low with one soft luminous event. Motion is
 * E-channel evolution of the haze density (plus, where noted, a slow O-channel).
 * Never sparkles, never hard-edged rays.
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// ---------------------------------------------------------------------------
// 1 · Lantern
// ---------------------------------------------------------------------------

const LANTERN_SOURCE = glsl`
  // Lantern — warm pools of light low in frame, diffusing through slow haze.
  // u_p.x warmth of air  u_p.y pool height (fraction of frame height from centre)
  // u_p.z haze density   u_p.w pool spread (short-side units)
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float warmth = u_p.x;
    float poolY = u_p.y * view.y;
    float density = u_p.z;
    float spread = u_p.w;

    // E-channel haze: large slow body plus a finer veil (L5 octaves, beta 1.2).
    // Haze rises: features are taller than they are wide.
    float body = pfbm(uv * vec2(1.25, 0.62), u_theta, u_R, 3, 1.2, u_seed.xy);
    float veil = pfbm(uv * vec2(2.2, 1.1) + vec2(7.3, 3.1), u_theta, u_R * 1.1, 2, 1.1, u_seed.zw);
    float h = clamp(0.5 + 0.62 * body + 0.12 * veil, 0.0, 1.0);

    // Pools: ultrawide gets more pools at the same size, never wider ones.
    float n = clamp(floor(view.x / 0.95 + 0.5), 1.0, 6.0);
    float pool = 0.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 rnd = hash22(vec2(fi + 1.37, u_seed.x + 0.5));
      float x = -0.5 * view.x + (fi + 0.5 + (rnd.x - 0.5) * 0.55) * view.x / n;
      // O-channel sway: integer harmonic, amplitude ~2.5% of a 16:9 width.
      x += 0.045 * sin(u_osc * u_theta + 6.2831853 * rnd.y);
      float y = poolY + (rnd.y - 0.5) * 0.09;
      vec2 d = uv - vec2(x, y);
      // Light rises: the plume above a pool is taller than the falloff below it.
      float sy = spread * mix(0.75, 1.4, smoothstep(-0.25, 0.25, d.y));
      float sx = spread * 0.85;
      float e = (d.x * d.x) / (sx * sx) + (d.y * d.y) / (sy * sy);
      float strength = (n < 1.5) ? 1.0 : mix(0.62, 1.0, rnd.x);
      pool += strength * exp(-e);
    }

    // Spec: I = sum(pool) * (0.55 + 0.45 * haze). Air carries the light.
    float lit = pool * (0.62 + 0.5 * h);
    // Deeper falloff: pools glow, the room stays dark.
    lit = lit * lit * (1.5 - 0.5 * min(lit, 1.0));
    float ambient = density * 0.05 * h * h;
    float reach = mix(0.66, 0.9, warmth);
    float t = clamp(lit * reach + ambient, 0.0, 1.0);
    // Soft shoulder in palette space keeps the pool core below the light stop.
    t = t * (1.0 - 0.18 * t);
    return (samplePalette(t)) * wfLayer;
  }
`;

// ---------------------------------------------------------------------------
// 2 · Vesper Veil
// ---------------------------------------------------------------------------

const VESPER_VEIL_SOURCE = glsl`
  // Vesper Veil — horizontal veils of dusk light layered through haze.
  // u_p.x veil height (fraction of frame height from centre)  u_p.y softness
  // u_p.z undulation  u_p.w glow
  float vesper_veil_band(float y, float c, float w) {
    float d = (y - c) / w;
    return exp(-d * d);
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float horizon = u_p.x * view.y;
    float soft = u_p.y;
    float undulate = u_p.z;
    float glow = u_p.w;

    // Low-frequency anisotropic warp: bands undulate but the map y -> y' stays
    // monotonic (|d/dy| << 1), so veils never cross.
    float w1 = pfbm(vec2(uv.x * 0.6, uv.y * 2.2), u_theta, u_R, 3, 1.15, u_seed.xy);
    float y = uv.y - horizon + 0.075 * undulate * w1;

    // Haze density carried along each veil.
    float hz = pfbm(vec2(uv.x * 0.85, y * 2.6) + vec2(11.0, 4.0), u_theta, u_R * 1.1, 3, 1.2, u_seed.zw);
    float h = clamp(0.55 + 0.9 * hz, 0.0, 1.0);

    float v = 0.0;
    // Each veil's brightness travels along x with the haze, so no band is a ruled line.
    float drift = pfbm(vec2(uv.x * 0.35, 1.9), u_theta, u_R * 0.9, 2, 1.1, u_seed.wz);
    v += 1.00 * vesper_veil_band(y, 0.00, 0.045 * soft);
    v += 0.62 * vesper_veil_band(y, 0.11, 0.065 * soft) * (0.8 + 0.4 * drift);
    v += 0.40 * vesper_veil_band(y, 0.25, 0.090 * soft) * (0.8 - 0.4 * drift);
    v += 0.24 * vesper_veil_band(y, 0.43, 0.120 * soft);
    v += 0.13 * vesper_veil_band(y, 0.66, 0.160 * soft);
    v *= 0.3 + 0.7 * h;

    // Dusk sky: a broad glow above the horizon that dies quickly below it.
    float sky = exp(-(y / 0.55) * (y / 0.55)) * smoothstep(-0.16, 0.04, y);
    v += glow * 0.3 * sky * (0.6 + 0.4 * h);

    float t = clamp(v * 0.6, 0.0, 1.0);
    t = t * (1.0 - 0.15 * t);
    return (samplePalette(t)) * wfLayer;
  }
`;

// ---------------------------------------------------------------------------
// 3 · Dawn Line
// ---------------------------------------------------------------------------

const DAWN_LINE_SOURCE = glsl`
  // Dawn Line — a thin, soft luminous horizon with haze rising above it.
  // u_p.x horizon height (fraction of frame height from centre)  u_p.y glow
  // u_p.z haze  u_p.w breath (O-channel amplitude, <= 8%)
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float hy = u_p.x * view.y;
    float glow = u_p.y;
    float hazeAmt = u_p.z;
    float breathAmt = u_p.w;
    float y = uv.y - hy;

    // Brightness varies along the line (E): never a laser rule.
    float along = pfbm(vec2(uv.x * 0.42, 2.7), u_theta, u_R * 0.8, 2, 1.1, u_seed.zw);
    // A broad brighter region somewhere along the horizon (not a sun disc).
    float hx = (hash12(vec2(u_seed.y, 3.7)) - 0.5) * 0.7 * view.x;
    float dx = (uv.x - hx) / (0.75 + 0.25 * view.x);
    float region = 0.62 + 0.38 * exp(-dx * dx);
    // O-channel breathing: integer harmonic, amplitude <= 8%.
    float breath = 1.0 + breathAmt * sin(u_osc * u_theta + 6.2831853 * fract(u_seed.w * 0.0731));
    float lineI = (0.78 + 0.22 * along) * region * breath;

    // Core thickness >= 2% of height at 1080 (FWHM ~ 0.033 short side).
    float c = y / 0.014;
    float core = exp(-c * c);
    // Wide glow, taller above the line than below it.
    float gs = mix(0.045, 0.10 + 0.12 * glow, smoothstep(-0.03, 0.03, y));
    float g = y / gs;
    float wide = exp(-g * g);
    float s = y / (0.32 + 0.4 * glow);
    float sky = exp(-s * s) * smoothstep(-0.05, 0.03, y);

    // Haze above the line, masked by (1 - y) and lit by the line's glow.
    float hz = pfbm(uv * vec2(0.9, 1.7) + vec2(2.0, 9.0), u_theta, u_R, 3, 1.2, u_seed.xy);
    float hazeMask = smoothstep(-0.02, 0.12, y) * exp(-max(y, 0.0) * 1.6);
    float haze = hazeAmt * hazeMask * clamp(0.35 + 0.9 * hz, 0.0, 1.0) * (0.45 + 0.55 * wide + 0.6 * sky);

    float t = 0.8 * core * lineI + 0.42 * wide * lineI + 0.22 * glow * sky * region + 0.2 * haze;
    t = clamp(t, 0.0, 1.0);
    return (samplePalette(t * 0.82)) * wfLayer;
  }
`;

export const HAZE_LOOKS: readonly LookManifest[] = [
  {
    id: 1,
    slug: 'lantern',
    name: 'Lantern',
    family: 'haze',
    version: 1,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.16,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.35,
    boilThreshold: 2.0,
    bitrateBoost: 1.2,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('warmth', 'Warmth of air', 0, 1, 0.55, true),
      param('poolHeight', 'Pool height', -0.5, -0.1, -0.34, true),
      param('density', 'Haze density', 0, 1, 0.5, false),
      param('spread', 'Pool spread', 0.3, 0.6, 0.4, false),
    ],
    fragmentSource: LANTERN_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['warm', 'christmas', 'quiet', 'light-pools', 'lyric-friendly'],
  },
  {
    id: 2,
    slug: 'vesper-veil',
    name: 'Vesper Veil',
    family: 'haze',
    version: 1,
    composition: 'horizon',
    channels: ['E'],
    nativeRate: 0.14,
    nativeWinding: 0,
    nativeOsc: 0,
    breatheThreshold: 0.35,
    boilThreshold: 2.0,
    bitrateBoost: 1.2,
    defaultPaletteId: 3,
    defaultFinishId: 0,
    params: [
      param('veilHeight', 'Veil height', -0.38, 0.12, -0.16, true),
      param('softness', 'Softness', 0.6, 2.0, 1.0, true),
      param('undulation', 'Undulation', 0, 1, 0.6, false),
      param('glow', 'Sky glow', 0, 1, 0.5, false),
    ],
    fragmentSource: VESPER_VEIL_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['evening', 'horizon', 'ultrawide', 'dusk'],
  },
  {
    id: 3,
    slug: 'dawn-line',
    name: 'Dawn Line',
    family: 'haze',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'O'],
    nativeRate: 0.12,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.2,
    defaultPaletteId: 5,
    defaultFinishId: 0,
    params: [
      param('horizon', 'Horizon height', -0.38, 0.1, -0.2, true),
      param('glow', 'Glow', 0.2, 1, 0.55, true),
      param('haze', 'Haze', 0, 1, 0.6, false),
      param('breath', 'Breath', 0, 0.08, 0.05, false),
    ],
    fragmentSource: DAWN_LINE_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['easter', 'morning', 'horizon', 'ultrawide'],
  },
];
