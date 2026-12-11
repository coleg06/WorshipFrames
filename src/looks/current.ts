// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Family II — Current. Slow fluid motion: fabric, deep water, smoke. Large
 * folds that move like heavy material, not liquid splashes. Light comes from
 * one direction and gives sheen, not glitter. Flow uses direct periodic domain
 * warps evaluated per frame (never integrated advection).
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// ---------------------------------------------------------------------------
// 4 · Silk
// ---------------------------------------------------------------------------

const SILK_SOURCE = glsl`
  // Silk — a large folded sheet catching a soft sheen.
  // u_p.x fold scale  u_p.y sheen  u_p.z fold depth  u_p.w light angle (radians)
  float silk_height(vec2 q) {
    return pfbm(q, u_theta, u_R, 3, 1.1, u_seed.xy);
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float scale = u_p.x;
    float sheenAmt = u_p.y;
    float depth = u_p.z;
    float lightAng = u_p.w;

    // Folds run on a diagonal and are long along their axis (feature >= 1/3 short side).
    float a = 0.62;
    mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
    vec2 q = (rot * uv) * vec2(0.3, 0.85) / scale;
    // Gentle bend so folds drape instead of running dead straight.
    vec2 bend = vec2(pnoise(q * 0.55 + vec2(3.1, 0.7), u_theta, u_R * 0.7, u_seed.zw),
                     pnoise(q * 0.55 + vec2(8.4, 5.2), u_theta, u_R * 0.7, u_seed.wz));
    q += 0.45 * bend;

    float e = 0.012;
    float h0 = silk_height(q);
    float hx = silk_height(q + vec2(e, 0.0));
    float hy = silk_height(q + vec2(0.0, e));
    vec2 grad = vec2(hx - h0, hy - h0) / e;
    vec3 n = normalize(vec3(-grad * depth, 1.0));

    vec3 L = normalize(vec3(cos(lightAng), sin(lightAng), 0.75));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float diffuse = max(dot(n, L), 0.0);
    // Broad sheen lobe: long highlights along the folds, never glitter.
    float nh = max(dot(n, H), 0.0);
    float sheen = pow(nh, 14.0);
    // Valleys hold shadow.
    float cavity = smoothstep(-0.55, 0.45, h0);

    float t = 0.04 + 0.2 * diffuse * cavity + 0.7 * sheenAmt * sheen * cavity;
    t = clamp(t, 0.0, 1.0);
    t = t * (1.0 - 0.16 * t);
    return (samplePalette(t)) * wfLayer;
  }
`;

// ---------------------------------------------------------------------------
// 5 · Undertow
// ---------------------------------------------------------------------------

const UNDERTOW_SOURCE = glsl`
  // Undertow — deep water seen from above. Dark, layered, slow. No caustics.
  // u_p.x depth (darker when higher)  u_p.y swirl (warp amplitude <= 1.5)
  // u_p.z feature scale
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float depth = u_p.x;
    float swirl = u_p.y;
    float scale = u_p.z;
    vec2 p = uv * 1.05 / scale;

    // Two-level periodic domain warp: q = F(p), r = F(p + swirl q).
    vec2 q = vec2(pfbm(p, u_theta, u_R, 3, 1.15, u_seed.xy),
                  pfbm(p + vec2(5.2, 1.3), u_theta, u_R, 3, 1.15, u_seed.zw));
    vec2 r = vec2(pfbm(p + swirl * q + vec2(1.7, 9.2), u_theta, u_R * 1.1, 3, 1.15, u_seed.yx),
                  pfbm(p + swirl * q + vec2(8.3, 2.8), u_theta, u_R * 1.1, 3, 1.15, u_seed.wz));
    float f = pfbm(p + swirl * r, u_theta, u_R * 1.2, 3, 1.15, u_seed.xw);

    float lr = length(r);
    float body = clamp(0.5 + 0.85 * f, 0.0, 1.0);
    // Light reaching down through the water: broad, soft, never a web.
    float lightDepth = mix(0.78, 0.46, depth);
    float crest = smoothstep(0.55, 0.95, body);
    float t = 0.035 + lightDepth * body * body * (0.5 + 0.7 * lr) + 0.22 * crest * lr + 0.04 * clamp(q.x + 0.5, 0.0, 1.0);
    t = clamp(t, 0.0, 1.0);
    t = t * (1.0 - 0.15 * t);
    return (samplePalette(t)) * wfLayer;
  }
`;

export const CURRENT_LOOKS: readonly LookManifest[] = [
  {
    id: 4,
    slug: 'silk',
    name: 'Silk',
    family: 'current',
    version: 1,
    composition: 'field',
    channels: ['E'],
    nativeRate: 0.13,
    nativeWinding: 0,
    nativeOsc: 0,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.15,
    defaultPaletteId: 11,
    defaultFinishId: 0,
    params: [
      param('foldScale', 'Fold scale', 0.6, 1.6, 1.0, true),
      param('sheen', 'Sheen', 0, 1, 0.6, true),
      param('depth', 'Fold depth', 0.2, 0.9, 0.5, false),
      param('lightAngle', 'Light angle', 0.6, 2.6, 1.9, false, { unit: 'rad' }),
    ],
    fragmentSource: SILK_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['fabric', 'warm', 'sheen', 'quiet'],
  },
  {
    id: 5,
    slug: 'undertow',
    name: 'Undertow',
    family: 'current',
    version: 1,
    composition: 'field',
    channels: ['E'],
    nativeRate: 0.12,
    nativeWinding: 0,
    nativeOsc: 0,
    breatheThreshold: 0.3,
    boilThreshold: 1.8,
    bitrateBoost: 1.15,
    defaultPaletteId: 9,
    defaultFinishId: 0,
    params: [
      param('depth', 'Depth', 0, 1, 0.5, true),
      param('swirl', 'Swirl', 0.4, 1.5, 1.0, true),
      param('scale', 'Scale', 0.7, 1.5, 1.0, false),
    ],
    fragmentSource: UNDERTOW_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['water', 'baptism', 'deep', 'cool'],
  },
];
