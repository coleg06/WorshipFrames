// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Family V — Form. Quiet geometry: architecture, arcs, planes. Few elements,
 * large, slow and soft-edged. Geometry suggests architecture, never a logo or
 * an icon. No full rings, no tunnels.
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// ---------------------------------------------------------------------------
// 11 · Arc
// ---------------------------------------------------------------------------

const ARC_SOURCE = glsl`
  // Arc — thick partial arcs (vault ribs) around centres below the frame,
  // rotating slowly. Each ring is k-fold symmetric and turns 2*pi/k per winding,
  // so every ring closes exactly while sweeping about the same arc length.
  // u_p.x arc count (3..5)  u_p.y thickness  u_p.z haze  u_p.w glow
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float rings = clamp(floor(u_p.x * wfDensity() + 0.5),1.0,5.0);
    float thick = u_p.y;
    float hazeAmt = u_p.z;
    float glowAmt = u_p.w;
    // Edges stay soft: >= 1.5% of a 16:9 width; softer in camera-safe mode.
    float edgeSoft = max(0.027, thick * 0.6) * (1.0 + 0.5 * step(0.5, u_cameraSafe));

    float hz = pfbm(uv * 0.9 + vec2(1.3, 7.7), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    // Ultrawide gets more vault systems at the same scale.
    float nSys = clamp(floor(view.x / 1.9 + 0.5), 1.0, 3.0);
    float light = 0.0;
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      if (fs >= nSys) break;
      vec2 rs = hash22(vec2(fs + 3.3, u_seed.z + 0.5));
      vec2 centre = vec2(-0.5 * view.x + (fs + 0.5 + (rs.x - 0.5) * 0.4) * view.x / nSys,
                         -0.5 * view.y - 0.06 - 0.16 * rs.y);
      vec2 d = uv - centre;
      float dist = length(d);
      float ang = atan(d.y, d.x);
      // Light window: arcs bloom where the "lit" part of the vault is and fade elsewhere.
      vec2 win = (uv - vec2(centre.x + (rs.y - 0.5) * 0.4, -0.05 * view.y)) / vec2(0.95, 0.8);
      float window = exp(-dot(win, win));
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        if (fi >= rings) break;
        vec2 rr = hash22(vec2(fi + 7.1 + fs * 5.0, u_seed.w + 0.5));
        float r = 0.42 + 0.3 * fi + 0.07 * (rr.x - 0.5);
        float k = max(2.0, floor(6.2831853 * r / 1.5 + 0.5));
        float dir = (mod(fi + fs, 2.0) < 0.5) ? 1.0 : -1.0;
        float spin = 6.2831853 * dir * u_wind * u_phase / k;
        // Position within one segment period, in [0, 1).
        float sa = fract((ang - spin) * k / 6.2831853 + rr.y);
        float duty = mix(0.42, 0.62, rr.x);
        float period = 6.2831853 * r / k;
        float e = max(min(edgeSoft * 1.6 / period, duty * 0.45), duty * 0.24);
        float along = smoothstep(0.0, e, sa) * (1.0 - smoothstep(duty - e, duty, sa));
        float rd = (dist - r) / (thick + edgeSoft * 0.5);
        float core = exp(-rd * rd);
        float rh = (dist - r) / (thick * 4.0 + 0.08);
        float halo = exp(-rh * rh);
        float strength = mix(0.7, 1.0, rr.y);
        light += strength * along * window * (core + 0.28 * glowAmt * halo);
      }
    }

    float t = 0.02 + 0.05 * hazeAmt * h + 0.92 * light * (0.75 + 0.25 * h);
    t = clamp(t, 0.0, 1.0);
    t = t * (1.0 - 0.15 * t);
    return (samplePalette(t)) * wfLayer;
  }
`;

// ---------------------------------------------------------------------------
// 12 · Nave
// ---------------------------------------------------------------------------

const NAVE_SOURCE = glsl`
  // Nave — tall soft columns with light sweeping across them.
  // Column rhythm is fixed in short-side units, so ultrawide gets more columns,
  // not wider ones. The sweep is a W-channel Gaussian wrap (exact closure).
  // u_p.x column spacing  u_p.y sweep width  u_p.z haze  u_p.w back light
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float spacing = u_p.x / wfDensity();
    float sweepW = u_p.y;
    float hazeAmt = u_p.z;
    float backAmt = u_p.w;

    // Columns: centred so the middle of the frame is a gap (lyrics sit there).
    float xs = uv.x / spacing;
    float cellX = fract(xs) - 0.5;
    float colFrac = 0.44;
    float u = cellX / colFrac;
    float edge = 0.1 * (1.0 + 0.6 * step(0.5, u_cameraSafe));
    float inCol = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, abs(u));
    float uc = clamp(u, -0.999, 0.999);
    vec3 n = vec3(uc, 0.0, sqrt(1.0 - uc * uc));

    float hz = pfbm(uv * vec2(1.1, 0.55) + vec2(5.0, 2.0), u_theta, u_R, 3, 1.15, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    // W-channel sweep, one light per ~2 short sides of width; images summed.
    // Spacing keeps the next light entering as the last one leaves.
    float nL = max(1.0, floor(view.x / 1.6 + 0.5));
    float P = (view.x + 1.2 * sweepW) / nL;
    float lx0 = -0.5 * view.x - 0.6 * sweepW + fract(u_wind * u_phase + u_seed.y / 64.0) * P;
    float lam = 0.0;
    float spec = 0.0;
    float back = 0.0;
    for (int k = -1; k < 7; k++) {
      float fk = float(k);
      if (fk > nL + 1.0) break;
      float lx = lx0 + fk * P;
      float dx = (uv.x - lx) / sweepW;
      float g = exp(-dx * dx);
      vec3 L = normalize(vec3(lx - uv.x, 0.25, 0.5));
      lam += g * max(dot(n, L), 0.0);
      vec3 Rf = reflect(-L, n);
      spec += g * pow(max(Rf.z, 0.0), 10.0);
      back += g;
    }

    // Light falls from above: a gentle vertical gradient.
    float yN = uv.y / view.y;
    float vert = 0.62 + 0.38 * smoothstep(-0.55, 0.5, yN);
    // Columns keep a faint ambient body so the architecture reads between sweeps.
    float ambient = 0.07 * (0.6 + 0.4 * sqrt(max(1.0 - uc * uc, 0.0)));
    float colT = (ambient + 0.5 * lam + 0.14 * spec) * vert * (0.82 + 0.18 * h);
    float backT = 0.022 + backAmt * 0.16 * back * (0.4 + 0.6 * h) * (0.5 + 0.5 * vert) + 0.03 * hazeAmt * h;
    float t = mix(backT, colT, inCol);
    t = clamp(t, 0.0, 1.0);
    t = t * (1.0 - 0.15 * t);
    return (samplePalette(t)) * wfLayer;
  }
`;

export const FORM_LOOKS: readonly LookManifest[] = [
  {
    id: 11,
    slug: 'arc',
    name: 'Arc',
    family: 'form',
    version: 1,
    composition: 'field',
    channels: ['W', 'E'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 2,
    defaultFinishId: 0,
    params: [
      param('arcCount', 'Arc count', 3, 5, 4, true, { integer: true }),
      param('thickness', 'Thickness', 0.02, 0.08, 0.04, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('glow', 'Glow', 0, 1, 0.5, false),
    ],
    fragmentSource: ARC_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['geometry', 'architectural', 'christmas', 'ultrawide'],
  },
  {
    id: 12,
    slug: 'nave',
    name: 'Nave',
    family: 'form',
    version: 1,
    composition: 'columns',
    channels: ['W', 'E'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('spacing', 'Column spacing', 0.3, 0.8, 0.5, true),
      param('sweepWidth', 'Sweep width', 0.25, 1.0, 0.5, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('backLight', 'Back light', 0, 1, 0.5, false),
    ],
    fragmentSource: NAVE_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['architectural', 'columns', 'ultrawide', 'warm'],
  },
];
