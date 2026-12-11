// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Family III — Pane. Light seen through architectural glass. The glass is the
 * subject and the light behind it is secondary. Refraction is physically
 * plausible. Pitch guards (L10) are mandatory.
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// ---------------------------------------------------------------------------
// 6 · Reeded
// ---------------------------------------------------------------------------

const REEDED_SOURCE = glsl`
  // Reeded — vertical reeded glass over a slowly moving warm field.
  // u_p.x flute width (fraction of the output short side; floor 24 output px)
  // u_p.y refraction  u_p.z field brightness  u_p.w sheen
  float reeded_pools(vec2 p, vec2 view) {
    float n = clamp(floor(view.x / 0.9 + 0.5), 1.0, 7.0);
    float acc = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 rnd = hash22(vec2(fi + 4.21, u_seed.y + 0.5));
      float x = -0.5 * view.x + (fi + 0.5 + (rnd.x - 0.5) * 0.6) * view.x / n;
      x += 0.05 * sin(u_osc * u_theta + 6.2831853 * rnd.y);
      float y = -0.22 * view.y + (rnd.y - 0.5) * 0.3;
      vec2 d = (p - vec2(x, y)) / vec2(0.34, 0.5);
      acc += mix(0.6, 1.0, rnd.x) * exp(-dot(d, d));
    }
    return acc;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float uvPerOutPx = 1.0 / (u_pxScale * min(u_resolution.x, u_resolution.y));
    float minPx = mix(24.0, 32.0, step(0.5, u_cameraSafe));
    float fluteOutPx = max(u_p.x / wfDensity() * min(u_outputRes.x, u_outputRes.y), minPx);
    float flute = fluteOutPx * uvPerOutPx;
    float k = u_p.y;
    float bright = u_p.z;
    float sheenAmt = u_p.w;

    // Flute-local coordinate in [-1, 1]. Flutes are centred on the frame.
    float xf = uv.x / flute + 0.5;
    float xl = fract(xf) * 2.0 - 1.0;
    // Cylindrical lens: offset k * x * sqrt(1 - x^2); zero at both flute edges,
    // so the refracted field is continuous across seams.
    float bend = xl * sqrt(max(1.0 - xl * xl, 0.0));
    float sx = uv.x - k * bend * flute;
    // Per-flute dispersion <= 1 output px.
    float disp = bend * uvPerOutPx * min(1.0, k / 2.0);

    float hz = pfbm(vec2(sx, uv.y) * vec2(0.7, 0.9), u_theta, u_R, 2, 1.15, u_seed.xy);
    float h = clamp(0.5 + 0.65 * hz, 0.0, 1.0);
    vec3 pool = vec3(reeded_pools(vec2(sx - disp, uv.y), view),
                     reeded_pools(vec2(sx, uv.y), view),
                     reeded_pools(vec2(sx + disp, uv.y), view));
    vec3 lit = pool * (0.45 + 0.55 * h);
    lit = lit * (1.25 - 0.25 * min(lit, vec3(1.0)));
    vec3 t = clamp(lit * 0.54 * bright + 0.04 * h, 0.0, 1.0);
    t = t * (1.0 - 0.16 * t);
    vec3 col = vec3(samplePalette(t.r).r, samplePalette(t.g).g, samplePalette(t.b).b);

    // Glass: darker toward each flute edge (grazing angle), soft seam, faint sheen.
    // Each flute reads as a cylinder: brighter body, soft dark seam (>= 1.5 render px).
    float fluteRender = flute * min(u_resolution.x, u_resolution.y);
    float seamW = max(3.0 / fluteRender, 0.04) * (1.0 + 0.5 * step(0.5, u_cameraSafe));
    float body = sqrt(max(1.0 - xl * xl, 0.0));
    float edgeShade = (0.74 + 0.26 * body) * mix(0.5, 1.0, smoothstep(0.0, seamW * 2.0, 1.0 - abs(xl)));
    float sheenW = mix(0.13, 0.2, step(0.5, u_cameraSafe));
    float sd = (xl + 0.42) / sheenW;
    float sheen = sheenAmt * exp(-sd * sd);
    vec3 lightStop = samplePalette(0.9);
    col = col * edgeShade + sheen * lightStop * (0.025 + 0.35 * t.g);
    return (col) * wfLayer;
  }
`;

// ---------------------------------------------------------------------------
// 7 · Frosted
// ---------------------------------------------------------------------------

const FROSTED_SOURCE = glsl`
  // Frosted — large soft colour shapes moving behind acid-etched glass.
  // u_p.x frost (blur radius, short-side units)  u_p.y shape size
  // u_p.z brightness  u_p.w etch
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float radius = u_p.x;
    float size = u_p.y;
    float bright = u_p.z;
    float etch = u_p.w;

    // Shapes: ultrawide gets more shapes at the same size.
    float n = clamp(floor(view.x * 1.5 * wfDensity() + 0.5), 1.0, 10.0);
    vec2 centre[10];
    vec2 radii[10];
    vec2 axis[10];
    vec3 tint[10];
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      vec2 rnd = hash22(vec2(fi + 2.71, u_seed.z + 0.5));
      vec2 rnd2 = hash22(vec2(fi + 9.13, u_seed.w + 0.5));
      vec2 c = vec2(-0.5 * view.x + (fi + 0.5 + (rnd.x - 0.5) * 0.7) * view.x / n,
                    (rnd.y - 0.5) * 0.5 * view.y);
      // W-channel orbit (integer winding, alternating direction) closes exactly.
      float dir = (mod(fi, 2.0) < 0.5) ? 1.0 : -1.0;
      float ang = 6.2831853 * (dir * u_wind * u_phase + rnd2.x);
      c += mix(0.07, 0.13, rnd2.y) * vec2(cos(ang), sin(ang) * 0.8);
      // O-channel breathing of each shape's size.
      float s = size * mix(0.75, 1.2, rnd.x) * (1.0 + 0.06 * sin(u_osc * u_theta + 6.2831853 * rnd2.y));
      centre[i] = c;
      // Long soft panels of colour at a slant, not round bokeh.
      radii[i] = s * vec2(1.55, 0.8);
      float tilt = (rnd2.x - 0.5) * 1.6;
      axis[i] = vec2(cos(tilt), sin(tilt));
      float tone = mix(0.45, 0.92, fract(rnd.x * 3.7 + rnd2.y));
      tint[i] = (fi < n) ? samplePalette(tone) * bright * mix(0.55, 1.0, rnd2.x) : vec3(0.0);
    }

    // Blue-noise-like rotation per pixel (interleaved gradient noise). Static in
    // time, so it never flickers; anchored to render pixels.
    vec2 px = floor(fragNorm * u_resolution);
    float ign = fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
    float rot = 6.2831853 * ign;

    // 12-tap rotated Vogel disk: the etched glass scatters what is behind it.
    vec3 acc = vec3(0.0);
    float wsum = 0.0;
    for (int k = 0; k < 12; k++) {
      float fk = float(k);
      float r = sqrt((fk + 0.5) / 12.0);
      float a = fk * 2.39996323 + rot;
      vec2 p = uv + r * radius * vec2(cos(a), sin(a));
      vec3 tap = vec3(0.0);
      for (int i = 0; i < 10; i++) {
        vec2 rel = p - centre[i];
        vec2 d = vec2(dot(rel, axis[i]), dot(rel, vec2(-axis[i].y, axis[i].x))) / radii[i];
        float shape = 1.0 - smoothstep(-0.85, 0.45, length(d) - 1.0);
        tap += tint[i] * shape;
      }
      float w = 1.0 - 0.45 * r * r;
      acc += tap * w;
      wsum += w;
    }
    vec3 col = u_pal[0] + 0.58 * acc / wsum;

    // Faint acid-etch texture (static), softened in camera-safe mode.
    float grain = hash12(px + u_seed.xy) - 0.5;
    col *= 1.0 + etch * 0.05 * grain * (1.0 - 0.6 * step(0.5, u_cameraSafe));
    return (col) * wfLayer;
  }
`;

export const PANE_LOOKS: readonly LookManifest[] = [
  {
    id: 6,
    slug: 'reeded',
    name: 'Reeded',
    family: 'pane',
    version: 2,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.14,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.3,
    boilThreshold: 2.0,
    bitrateBoost: 1.15,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('fluteWidth', 'Flute width', 0.022, 0.1, 0.06, true, { unit: '× short side' }),
      param('refraction', 'Refraction', 0, 2.2, 0.9, true),
      param('brightness', 'Light behind', 0.5, 1.3, 1.0, false),
      param('sheen', 'Glass sheen', 0, 0.2, 0.08, false),
    ],
    fragmentSource: REEDED_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'architectural', 'warm', 'ultrawide'],
  },
  {
    id: 7,
    slug: 'frosted',
    name: 'Frosted',
    family: 'pane',
    version: 2,
    composition: 'field',
    channels: ['W', 'O'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 1,
    breatheThreshold: 0,
    boilThreshold: 99,
    bitrateBoost: 1.2,
    defaultPaletteId: 3,
    defaultFinishId: 0,
    params: [
      param('frost', 'Frost', 0.04, 0.16, 0.1, true),
      param('shapeSize', 'Shape size', 0.16, 0.4, 0.26, true),
      param('brightness', 'Brightness', 0.12, 0.5, 0.23, false),
      param('etch', 'Etch', 0, 1, 0.5, false),
    ],
    fragmentSource: FROSTED_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'soft', 'lyric-friendly', 'any'],
  },
];
