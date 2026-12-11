// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Family IV — Material. Surfaces, print and texture: the handmade register.
 * The material barely moves and the light across it moves. Texture is felt,
 * not seen. Everything pixel-scaled follows L10 (sizes in output pixels via
 * u_pxScale / u_outputRes, with 8 px floors, 12 px in camera-safe mode).
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// ---------------------------------------------------------------------------
// 8 · Linen
// ---------------------------------------------------------------------------

const LINEN_SOURCE = glsl`
  // Linen — woven cloth under a slowly travelling soft light. The cloth never moves.
  // u_p.x light path (O-channel amplitude)  u_p.y weave pitch (fraction of short side)
  // u_p.z weave strength  u_p.w light size
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float path = u_p.x;
    float minPitch = mix(8.0, 12.0, step(0.5, u_cameraSafe));
    float pitchOut = max(u_p.y / wfDensity() * min(u_outputRes.x, u_outputRes.y), minPitch);
    float weaveAmt = u_p.z * min(1.8,wfDensity());
    float lightSize = u_p.w;

    // Weave in output pixels (L10). Threads wander slightly (static noise).
    vec2 op = fragNorm * u_outputRes;
    vec2 w = op / pitchOut;
    float wobX = pnoise(vec2(w.y * 0.035, w.x * 0.004), 0.0, 0.0, u_seed.xy);
    float wobY = pnoise(vec2(w.x * 0.035, w.y * 0.004), 0.0, 0.0, u_seed.zw);
    w += 0.18 * vec2(wobX, wobY);
    float sx = sin(3.14159265 * w.x);
    float sy = sin(3.14159265 * w.y);
    // Plain weave: over/under alternates each thread; thread bodies brighter than gaps.
    float over = 0.5 + 0.5 * sx * sy;
    float body = mix(abs(sy), abs(sx), over);
    float weave = body * 2.0 - 1.0;
    // Slubs: per-thread thickness variation.
    float slub = hash12(vec2(floor(w.x), 7.0) + u_seed.xy) + hash12(vec2(11.0, floor(w.y)) + u_seed.zw) - 1.0;
    // Fade texture where the preview cannot resolve it (Loupe shows the truth).
    float pitchRender = pitchOut / max(u_pxScale, 1e-3);
    float resolve = smoothstep(2.2, 4.0, pitchRender) * (1.0 - 0.4 * step(0.5, u_cameraSafe));
    float tex = resolve * weaveAmt * (0.05 * weave + 0.02 * slub);

    // Static drape: soft folds as a height field (the cloth never moves).
    vec2 dq = uv * vec2(0.6, 0.38) + vec2(4.0, 1.0);
    float d0 = pnoise(dq, 0.0, 0.0, u_seed.yx);
    float dX = pnoise(dq + vec2(0.01, 0.0), 0.0, 0.0, u_seed.yx);
    float dY = pnoise(dq + vec2(0.0, 0.01), 0.0, 0.0, u_seed.yx);
    vec2 dg = vec2(dX - d0, dY - d0) / 0.01;
    float drape = clamp(1.0 + 0.16 * dot(dg, vec2(-0.6, 0.45)), 0.72, 1.28);

    // Window light: soft slanted shafts falling across the cloth, travelling on
    // closed O-channel paths. Ultrawide gets more windows, not a wider one.
    float n = clamp(floor(view.x / 1.8 + 0.5), 1.0, 3.0);
    vec2 across = normalize(vec2(0.84, -0.54));
    vec2 along = vec2(-across.y, across.x);
    float light = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      if (fi >= n) break;
      float ph = 6.2831853 * hash12(vec2(fi + 0.5, u_seed.w + 1.0));
      vec2 base = vec2(-0.5 * view.x + (fi + 0.5) * view.x / n, 0.04 * view.y);
      vec2 c = base + path * vec2(0.36 * sin(u_osc * u_theta + ph), 0.1 * cos(u_osc * u_theta + ph));
      vec2 rel = uv - c;
      float a = dot(rel, across) / (lightSize * 0.42);
      float b = dot(rel, along) / (lightSize * 1.5);
      light += exp(-a * a - b * b);
    }

    float t = (0.026 + 0.41 * light) * drape;
    t = clamp(t, 0.0, 1.0);
    vec3 col = samplePalette(t);
    return (col * (1.0 + tex)) * wfLayer;
  }
`;

// ---------------------------------------------------------------------------
// 9 · Riso
// ---------------------------------------------------------------------------

const RISO_SOURCE = glsl`
  // Riso — two-ink risograph overprint on a dark stock: two large soft shapes,
  // misregistered, with ink grain anchored to the paper.
  // u_p.x shape scale  u_p.y misregistration (output px, 2..4)
  // u_p.z living grain (G-channel)  u_p.w ink coverage
  float riso_vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 s = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, s.x), mix(c, d, s.x), s.y);
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float scale = u_p.x;
    float misPx = u_p.y;
    float living = u_p.z;
    float coverage = u_p.w;
    float uvPerOutPx = 1.0 / (u_pxScale * min(u_resolution.x, u_resolution.y));

    // W-channel drift: each ink travels a small anchored circle, opposite ways.
    float ang = 6.2831853 * u_wind * u_phase;
    vec2 dA = 0.1 * vec2(cos(ang) - 1.0, sin(ang));
    vec2 dB = 0.1 * vec2(cos(ang) - 1.0, -sin(ang));
    vec2 mis = misPx * uvPerOutPx * vec2(1.0, -0.6);
    float soft = 0.03 + 0.02 * step(0.5, u_cameraSafe);

    // Composed, not left to chance: one pair of shapes per ~1.7 short sides of
    // width, each an organic blob (SDF circle deformed by slow E-channel noise).
    float n = clamp(floor(view.x / 1.7 + 0.5), 1.0, 4.0);
    float grow = mix(0.7, 1.2, coverage) * scale;
    float sdA = 1e3;
    float sdB = 1e3;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 rnd = hash22(vec2(fi + 5.5, u_seed.x + 0.25));
      float cx = -0.5 * view.x + (fi + 0.5) * view.x / n;
      // The pair straddles the lyric band: one ink low-left, one high-right.
      vec2 ca = vec2(cx - 0.24 + 0.16 * (rnd.x - 0.5), -0.24 * view.y + 0.1 * (rnd.y - 0.5));
      vec2 cb = vec2(cx + 0.26 - 0.16 * (rnd.y - 0.5), 0.2 * view.y - 0.1 * (rnd.x - 0.5));
      vec2 pa = uv + dA;
      vec2 pb = uv + dB + mis;
      float wa = pfbm(pa * 1.1 + vec2(fi * 3.7, 0.0), u_theta, u_R, 2, 1.1, u_seed.xy);
      float wb = pfbm(pb * 1.1 + vec2(fi * 3.7, 5.0), u_theta, u_R, 2, 1.1, u_seed.zw);
      vec2 ea = (pa - ca) / vec2(1.25, 0.9);
      vec2 eb = (pb - cb) / vec2(1.0, 1.15);
      sdA = min(sdA, length(ea) - 0.3 * grow + 0.16 * wa);
      sdB = min(sdB, length(eb) - 0.27 * grow + 0.16 * wb);
    }
    float cA = 1.0 - smoothstep(-soft, soft, sdA);
    float cB = 1.0 - smoothstep(-soft, soft, sdB);

    // Ink grain in output px (>= 8 px; 12 px camera-safe), anchored to the paper.
    float grainPx = mix(8.0, 12.0, step(0.5, u_cameraSafe));
    vec2 gp = fragNorm * u_outputRes / grainPx;
    float g = riso_vnoise(gp + u_seed.zw);
    // Optional G-channel "living grain": reseeded by frame index, frozen at speed 0.
    vec2 jitter = hash22(vec2(u_frameIndex * 0.6180339, 3.3)) * 61.0;
    float g2 = riso_vnoise(gp + jitter);
    g = mix(g, g2, living);
    float resolve = smoothstep(2.0, 4.0, grainPx / max(u_pxScale, 1e-3));
    float densA = 1.0 - resolve * 0.22 * g;
    float densB = 1.0 - resolve * 0.22 * (1.0 - g);
    cA *= densA;
    cB *= densB;

    vec3 paper = u_pal[0];
    vec3 inkA = samplePalette(0.62) * 0.5;
    vec3 inkB = samplePalette(0.86) * 0.29;
    // Overprint: where both inks land, the mix reads darker and denser, as in riso.
    vec3 both = sqrt(inkA * inkB) * 0.78;
    vec3 col = paper * (1.0 - cA) * (1.0 - cB)
             + inkA * cA * (1.0 - cB)
             + inkB * cB * (1.0 - cA)
             + both * cA * cB;
    return (col) * wfLayer;
  }
`;

// ---------------------------------------------------------------------------
// 10 · Plaster
// ---------------------------------------------------------------------------

const PLASTER_SOURCE = glsl`
  // Plaster — a limewash sanctuary wall raked by moving light. The quietest Look.
  // u_p.x light angle (0 grazing .. 1 frontal)  u_p.y mottle
  // u_p.z light width  u_p.w surface relief
  float plaster_relief(vec2 p, float fine) {
    float h = 0.7 * pnoise(p * vec2(4.5, 6.0), 0.0, 0.0, u_seed.xy);
    h += 0.3 * fine * pnoise(p * vec2(11.0, 13.0), 0.0, 0.0, u_seed.zw);
    return h;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float rake = u_p.x;
    float mottle = u_p.y;
    float width = u_p.z;
    float relief = u_p.w * wfDensity();

    // Mottled limewash albedo, about +-5% (static).
    float m = 0.6 * pnoise(uv * 1.4, 0.0, 0.0, u_seed.yx) + 0.4 * pnoise(uv * 3.3, 0.0, 0.0, u_seed.wz);
    float albedo = 1.0 + 0.14 * mottle * m;

    // Micro-normal from static relief; the finer octave drops in camera-safe mode.
    float fine = 1.0 - step(0.5, u_cameraSafe);
    float e = 0.004;
    float h0 = plaster_relief(uv, fine);
    float hx = plaster_relief(uv + vec2(e, 0.0), fine);
    float hy = plaster_relief(uv + vec2(0.0, e), fine);
    vec3 n = normalize(vec3(-(hx - h0) / e * 0.03 * relief, -(hy - h0) / e * 0.03 * relief, 1.0));

    // Raking light on a W-channel wrap: one light per ~2 short sides of width,
    // each image of the wrap summed so the seam is smooth (closes exactly).
    float nL = max(1.0, floor(view.x / 2.0 + 0.5));
    float P = (view.x + 1.3) / nL;
    // A constant-speed closed light orbit has no truncated wrap images or
    // one-dimensional turning-point speed change at the cut.
    float orbit = 0.22 * min(P, view.y);
    float angle = TAU * u_wind * u_phase + 0.7;
    float lx0 = -0.5 * view.x - 0.65 + 0.5 * P + orbit * cos(angle);
    float elev = mix(0.1, 0.75, rake);
    float lightY = 0.18 * view.y + orbit * sin(angle);
    float illum = 0.0;
    for (int k = -1; k < 5; k++) {
      float fk = float(k);
      if (fk > nL) break;
      float lx = lx0 + fk * P;
      float dx = (uv.x - lx) / width;
      float dy = (uv.y - lightY) / 1.25;
      float g = exp(-dx * dx - dy * dy);
      vec3 L = normalize(vec3(lx - uv.x, lightY - uv.y + 0.2, elev));
      float lam = max(dot(n, L), 0.0);
      // Flat-wall reference so relief reads as texture, not as overall dimming.
      float lam0 = max(L.z, 0.05);
      illum += g * (0.55 + 0.45 * lam / max(lam0, 0.35));
    }

    float t = (0.028 + 0.25 * illum) * albedo;
    t = clamp(t, 0.0, 1.0);
    t = t * (1.0 - 0.15 * t);
    return (samplePalette(t)) * wfLayer;
  }
`;

export const MATERIAL_LOOKS: readonly LookManifest[] = [
  {
    id: 8,
    slug: 'linen',
    name: 'Linen',
    family: 'material',
    version: 1,
    composition: 'field',
    channels: ['O'],
    nativeRate: 0,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0,
    boilThreshold: 99,
    bitrateBoost: 1.15,
    defaultPaletteId: 10,
    defaultFinishId: 0,
    params: [
      param('lightPath', 'Light path', 0, 1, 0.6, true),
      param('weave', 'Weave', 0.006, 0.02, 0.009, true, { unit: '× short side' }),
      param('weaveStrength', 'Weave strength', 0, 1, 0.8, false),
      param('lightSize', 'Light size', 0.35, 0.9, 0.52, false),
    ],
    fragmentSource: LINEN_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['texture', 'quiet', 'handmade', 'any'],
  },
  {
    id: 9,
    slug: 'riso',
    name: 'Riso',
    family: 'material',
    version: 1,
    composition: 'field',
    channels: ['E', 'W', 'G'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.6,
    bitrateBoost: 1.15,
    defaultPaletteId: 11,
    defaultFinishId: 0,
    params: [
      param('shapeScale', 'Shape scale', 0.6, 1.6, 1.0, true),
      param('misregister', 'Misregister', 2, 4, 3, true, { unit: 'px' }),
      param('livingGrain', 'Living grain', 0, 1, 0, false),
      param('coverage', 'Ink coverage', 0, 1, 0.28, false),
    ],
    fragmentSource: RISO_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['print', 'handmade', 'two-ink', 'youth'],
  },
  {
    id: 10,
    slug: 'plaster',
    name: 'Plaster',
    family: 'material',
    version: 2,
    composition: 'field',
    channels: ['W'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0,
    boilThreshold: 99,
    bitrateBoost: 1.1,
    defaultPaletteId: 7,
    defaultFinishId: 0,
    params: [
      param('lightAngle', 'Light angle', 0, 1, 0.25, true),
      param('mottle', 'Mottle', 0, 1, 0.5, true),
      param('lightWidth', 'Light width', 0.3, 0.9, 0.46, false),
      param('relief', 'Relief', 0, 1, 0.6, false),
    ],
    fragmentSource: PLASTER_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['quiet', 'prayer', 'communion', 'sermon', 'lent'],
  },
];
