// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Wave 9C — Complex Kinetic Geometry (IDs 171..185).
 *
 * Busy, multi-colour architectural descendants of Arc (ID 11). Every Look
 * paints spatially separate layers straight from the palette instead of
 * pushing one scalar through samplePalette():
 *   u_pal[0]  obsidian ground (the negative space stays far below Oklab L 0.25)
 *   u_pal[1]  primary geometry (ribs, rails, rings)
 *   u_pal[2]  contrasting secondary geometry (counter-motion, ticks, braids)
 *   u_pal[3]  thin crisp highlights: end-caps, sparks, intersections, packets
 *
 * Loop contract: every moving term is constant-velocity and is either the
 * stdlib torus (u_theta, u_R) or an integer number of pattern periods per
 * winding (u_wind * u_phase / u_wind * u_theta). Per-element attributes that
 * ride a moving lattice are hashed modulo the lattice shift so that phase 0
 * and phase 1 render the same frame, and u_wind == 0 is an exact freeze.
 * Complexity adds finer, faster structure rather than more lit area, so the
 * dark ground stays >= 72 % at every aspect, palette and complexity. A soft
 * luminance knee inside the centre lyric band keeps white lyrics >= 5.5:1.
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Shared helpers. `kit_` is renamed per Look so sources concatenate safely.
const KIT = glsl`
  // Anti-alias / edge width in short-side units: >= 1.25 render and output
  // pixels, wider in camera-safe mode.
  float kit_edge() {
    float px = 1.0 / max(1.0, min(u_resolution.x, u_resolution.y));
    float opx = 1.0 / max(1.0, min(u_outputRes.x, u_outputRes.y));
    return max(1.25 * px, 1.25 * opx) * (1.0 + 0.8 * step(0.5, u_cameraSafe));
  }
  // Pixel filter centred on the nominal edge so neighbours leave an open gap.
  float kit_band(float d, float w, float e) {
    return 1.0 - smoothstep(max(0.0, w - 0.5 * e), w + 0.5 * e, abs(d));
  }
  // Dash on a periodic coordinate s in [0, 1): on for s in [0, duty].
  float kit_dash(float s, float duty, float e) {
    float ee = clamp(e, 0.002, duty * 0.45);
    return smoothstep(0.0, ee, s) * (1.0 - smoothstep(duty - ee, duty, s));
  }
  // Travelling packet on a periodic coordinate s in [0, 1): bump centred on 0.
  float kit_pulse(float s, float width) {
    float d = min(s, 1.0 - s);
    return exp(-d * d / (width * width));
  }
  vec2 kit_rot(vec2 p, float a) {
    float c = cos(a), s = sin(a);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  }
  // Ground breath: slow torus noise, 0..1.
  float kit_h(vec2 uv) {
    return clamp(0.5 + 0.9 * pfbm(uv * 0.8 + vec2(2.1, 5.3), u_theta, u_R, 2, 1.2, u_seed.xy), 0.0, 1.0);
  }
  // Obsidian ground: stop 0 with a faint stop-1 breath, far below L 0.25.
  vec3 kit_ground(float h) {
    return u_pal[0] * (0.85 + 0.45 * h) + u_pal[1] * (0.004 + 0.010 * h);
  }
  vec3 kit_filament(vec3 c, float mask) {
    float l = clamp(mask, 0.0, 1.2) * smoothstep(0.04, 0.62, mask);
    return mix(c, u_pal[3], 0.55 * min(l, 1.0)) + u_pal[3] * 0.5 * l;
  }
  // Layer composite: occluding primary, occluding secondary, additive light.
  vec3 kit_compose(vec3 ground, float m1, float a1, float m2, float a2, float m3) {
    vec3 c = mix(ground, u_pal[1] * (1.12 * a1), pow(clamp(m1, 0.0, 1.0), 1.5));
    c = mix(c, u_pal[2] * (1.12 * a2), pow(clamp(m2, 0.0, 1.0), 1.5));
    return kit_filament(c, m3);
  }
  // Lyric band: hue-preserving soft knee on luminance, asymptote 0.125.
  vec3 kit_lyric(vec3 c, vec2 fn) {
    c = max(c, vec3(0.0));
    float band = 1.0 - smoothstep(0.30, 0.40, abs(fn.y - 0.5));
    float y = luma709(c);
    float t0 = 0.05;
    float yk = y <= t0 ? y : t0 + (y - t0) * 0.075 / (0.075 + (y - t0));
    float f = mix(1.0, yk / max(y, 1e-6), band);
    return c * f;
  }
  // Lattice of dials: unit-radius local coordinates, scale (short-side units)
  // and cell id. Cells are as square as the frame allows.
  vec2 kit_dial(vec2 uv, vec2 view, out float sc, out vec2 id) {
    float side = min(view.x, view.y);
    float nc = clamp(floor(view.x / side + 0.5), 1.0, 6.0);
    float nr = clamp(floor(view.y / side + 0.5), 1.0, 4.0);
    vec2 cell = vec2(view.x / nc, view.y / nr);
    vec2 g = (uv + 0.5 * view) / cell;
    id = clamp(floor(g), vec2(0.0), vec2(nc - 1.0, nr - 1.0));
    vec2 c = (id + 0.5) * cell - 0.5 * view;
    sc = 0.5 * min(cell.x, cell.y) * 0.96;
    return (uv - c) / sc;
  }
`;

function withKit(prefix: string, body: string): string {
  return (KIT + body).replace(/\bkit_/g, `${prefix}_`);
}

// ---------------------------------------------------------------------------
// 171 · Concentric Arc Array
// ---------------------------------------------------------------------------

const CONCENTRIC_ARC_ARRAY_SOURCE = withKit('concentricArcArray', glsl`
  // Concentric Arc Array — Arc multiplied into tiers of sweeping segments.
  // Even tiers (stop 1) and odd tiers (stop 2) counter-rotate on obsidian;
  // every segment carries a glowing stop-3 end-cap. Segments slide whole
  // segments per winding so the loop closes exactly.
  // u_p.x tiers  u_p.y thickness  u_p.z cap glow  u_p.w segment length
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float tiers = clamp(floor(u_p.x + 3.0 * cx - 1.5 + 0.5), 2.0, 11.0);
    float thick = u_p.y * mix(1.0, 0.8, cx);
    float capAmt = u_p.z;
    float duty = mix(0.34, 0.74, u_p.w);
    float nSys = clamp(floor(view.x / 1.1 + 0.5), 1.0, 4.0);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int s = 0; s < 4; s++) {
      float fs = float(s);
      if (fs >= nSys) break;
      vec2 centre = vec2(-0.5 * view.x + (fs + 0.5) * view.x / nSys, -0.5 * view.y - 0.05);
      vec2 d = uv - centre;
      float dist = length(d);
      float ang = atan(d.y, d.x);
      for (int i = 0; i < 11; i++) {
        float fi = float(i);
        if (fi >= tiers) break;
        vec2 rr = hash22(vec2(fi * 1.9 + fs * 7.3 + 2.1, u_seed.z + 0.5));
        float r = 0.20 + 0.115 * fi;
        float dir = mod(fi + fs, 2.0) < 0.5 ? 1.0 : -1.0;
        float k = max(5.0, floor(TAU * r / 0.52 + 0.5));
        float sa = fract(ang * k / TAU - dir * (1.0 + mod(fi, 3.0)) * u_wind * u_phase + rr.y);
        float rd = dist - r;
        float segLen = TAU * r / k;
        float along = kit_dash(sa, duty, e / segLen * 1.4 + 0.01);
        float body = kit_band(rd, thick, e) * along;
        float cs = thick * 1.3 + 0.5 * e;
        float lead = (sa - duty) * segLen;
        float tail = (sa < 0.5 ? sa : sa - 1.0) * segLen;
        float capL = exp(-(lead * lead + rd * rd) / (cs * cs));
        float capT = exp(-(tail * tail + rd * rd) / (cs * cs));
        float par = mod(fi + fs, 2.0);
        m1 = max(m1, body * (1.0 - par));
        m2 = max(m2, body * par);
        m3 += capAmt * (capL + 0.5 * capT) * (0.7 + 0.3 * h);
      }
    }
    vec3 col = kit_compose(kit_ground(h), m1, 0.85 + 0.25 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 172 · Helix Ring Loom
// ---------------------------------------------------------------------------

const HELIX_RING_LOOM_SOURCE = withKit('helixRingLoom', glsl`
  // Helix Ring Loom — chains of elliptical rings braided over and under:
  // each ring passes over its right neighbour above the row centre line and
  // under it below. Rows alternate direction and tint (stop 1 / stop 2), a
  // dark gap outlines every strand, and a stop-3 light packet orbits each
  // ring. The long axis of the frame carries the chain.
  // u_p.x rows  u_p.y strand width  u_p.z ring pitch  u_p.w spark
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    bool wideAxis = view.x >= view.y;
    vec2 w = wideAxis ? uv : vec2(uv.y, -uv.x);
    vec2 vw = wideAxis ? view : view.yx;
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float rows = clamp(floor(u_p.x + 2.0 * cx - 1.0 + 0.5), 1.0, 5.0);
    float lw = u_p.y * mix(1.0, 0.8, cx);
    float ss = min(vw.y, 1.0);
    float pitch = u_p.z * ss * mix(1.0, 0.8, cx);
    float sparkAmt = u_p.w;
    float rowGap = min(vw.y * 0.92 / rows, 0.46);
    float bb = 0.62 * rowGap;
    float aa = 1.18 * pitch;
    vec3 ground = kit_ground(h);
    vec3 col = ground;
    for (int j = 0; j < 5; j++) {
      float fj = float(j);
      if (fj >= rows) break;
      float yj = (fj - 0.5 * (rows - 1.0)) * rowGap;
      float dirj = mod(fj, 2.0) < 0.5 ? 1.0 : -1.0;
      float q = w.x / pitch + dirj * 2.0 * u_wind * u_phase + 0.37 * fj;
      float c0 = floor(q + 0.5);
      bool upper = (w.y - yj) >= 0.0;
      for (int t = 0; t < 3; t++) {
        float n = upper ? c0 - 1.0 + float(t) : c0 + 1.0 - float(t);
        vec2 pr = vec2((q - n) * pitch, w.y - yj);
        vec2 ab = vec2(aa, bb);
        float g = length(pr / ab);
        float grad = length(pr / (ab * ab)) / max(g, 1e-4);
        float dd = (g - 1.0) / max(grad, 1e-4);
        float par = mod(n + fj, 2.0);
        float ring = kit_band(dd, lw, e);
        float gap = kit_band(dd, lw + 1.6 * e + 0.004, e);
        float tt = atan(pr.y / bb, pr.x / aa);
        float pos = fract(tt / TAU - dirj * u_wind * u_phase + 0.37 * par + 0.19 * fj);
        float pk = kit_pulse(pos, 0.05) * sparkAmt;
        vec3 rc = (par < 0.5 ? u_pal[1] : u_pal[2]) * (0.95 + 0.2 * h);
        float hi = kit_band(dd, lw * 0.3, e);
        rc = mix(rc, u_pal[3], clamp(0.55 * hi + pk, 0.0, 1.0));
        col = mix(col, ground, gap);
        col = mix(col, rc, ring);
      }
    }
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 173 · Stage Truss Grid
// ---------------------------------------------------------------------------

const STAGE_TRUSS_GRID_SOURCE = withKit('stageTrussGrid', glsl`
  // Stage Truss Grid — a ceiling and floor of X-braced truss in one-point
  // perspective. Rails (stop 1), cross chords (stop 2) and two diagonal
  // brace families recede to a dark horizon while multi-hue light packets
  // (stops 2 -> 3) ride the rails toward the viewer. Lines fade by their own
  // screen-space spacing, so the horizon never smears.
  // u_p.x bay size  u_p.y rail width  u_p.z braces  u_p.w packets
  float kit_ln(float f, float lw, float e, out float fade) {
    float gr = length(vec2(dFdx(f), dFdy(f)));
    float dn = abs(fract(f + 0.5) - 0.5);
    float sd = dn / max(gr, 1e-5) / min(u_resolution.x, u_resolution.y);
    fade = 1.0 - smoothstep(0.06, 0.16, gr);
    return kit_band(sd, lw, e);
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float lw = u_p.y * mix(1.0, 0.8, cx);
    float brace = u_p.z;
    float packets = u_p.w;
    float c = u_p.x * mix(1.0, 0.78, cx) * clamp(view.x * 0.9, 0.5, 1.0);
    float nh = 0.5 * view.y;
    float H = 0.30 * view.y;
    float ay = abs(uv.y);
    float z = H / max(ay, 0.006);
    float X = uv.x * z;
    float wp = u_wind * u_phase;
    float fx = X / c;
    float fz = z / c + 2.0 * wp;
    float fdA = fx + fz;
    float fdB = fx - fz;
    float fx1, fz1, fa1, fb1;
    float lx = kit_ln(fx, lw, e, fx1);
    float lz = kit_ln(fz, lw, e, fz1);
    float la = kit_ln(fdA, lw * 0.8, e, fa1);
    float lb = kit_ln(fdB, lw * 0.8, e, fb1);
    float centerFade = smoothstep(0.02, 0.07, ay) * (1.0 - smoothstep(0.55, 0.9, ay / nh));
    float depth = 0.55 + 0.45 * smoothstep(0.0, 0.5, ay);
    float railM = lx * fx1 * centerFade;
    float crossM = lz * fz1 * centerFade;
    float diagA = la * fa1 * centerFade * brace;
    float diagB = lb * fb1 * centerFade * brace;
    // Light packets: rails carry them toward the viewer, cross chords carry
    // them sideways. Rails are stationary (any hash); chords move, so their
    // attribute is hashed modulo the 2-cell shift.
    float nRail = floor(fx + 0.5);
    float hr = hash12(vec2(nRail + 0.5, u_seed.z));
    float pr = kit_pulse(fract(z / (c * 5.0) + hr + wp), 0.11);
    float nCh = mod(floor(fz + 0.5), 2.0);
    float hc = hash12(vec2(nCh + 21.5, u_seed.w));
    float dirc = nCh < 0.5 ? 1.0 : -1.0;
    float pc = kit_pulse(fract(X / (c * 6.0) + hc + dirc * wp), 0.11);
    vec3 pcol = mix(u_pal[2], u_pal[3], hr);
    vec3 ccol = mix(u_pal[3], u_pal[2], hc);
    float m1 = max(railM, diagA);
    float m2 = max(crossM, diagB);
    vec3 col = kit_compose(kit_ground(h), m1, depth * (0.85 + 0.2 * h), m2, depth, 0.0);
    col += pcol * railM * pr * packets * 1.5 + ccol * crossM * pc * packets * 1.3;
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 174 · Orbital Compass
// ---------------------------------------------------------------------------

const ORBITAL_COMPASS_SOURCE = withKit('orbitalCompass', glsl`
  // Orbital Compass — a lattice of precision dials. Each dial stacks counter-
  // rotating degree-tick rings (stop 1 minor, stop 2 major), broken degree
  // arcs with stop-3 end-caps, a thin marker ring with a needle, and an
  // axis crosshair. Ticks slide six ticks per winding so majors realign.
  // u_p.x rings  u_p.y line width  u_p.z crosshair  u_p.w marker glow
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float sc;
    vec2 id;
    vec2 q = kit_dial(uv, view, sc, id);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge() / sc;
    float w = u_p.y / sc;
    float h = kit_h(uv);
    vec2 rh = hash22(id + vec2(3.7, u_seed.z + 0.5));
    float dirC = rh.x < 0.5 ? 1.0 : -1.0;
    float r = length(q);
    float ang = atan(q.y, q.x);
    float rings = clamp(floor(u_p.x + 2.0 * cx - 1.0 + 0.5), 2.0, 6.0);
    float tickN = 6.0 * floor(mix(7.0, 10.0, cx) + 0.5);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      if (fi >= rings) break;
      float R = 0.95 - 0.17 * fi;
      float dir = (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) * dirC;
      float rd = r - R;
      float typ = mod(fi, 3.0);
      if (typ < 0.5) {
        float N = max(12.0, 6.0 * floor(tickN * R / 6.0 + 0.5));
        float s = ang * N / TAU - dir * 6.0 * u_wind * u_phase;
        float arcLen = TAU * R / N;
        float dt = (fract(s + 0.5) - 0.5) * arcLen;
        float major = step(mod(floor(s + 0.5), 6.0), 0.5);
        float tl = mix(0.05, 0.10, major);
        float inRad = smoothstep(-tl - e, -tl, rd) * (1.0 - smoothstep(0.0, e, rd));
        float tk = kit_band(dt, w * 0.9, e) * inRad;
        m1 = max(m1, tk * (1.0 - major));
        m2 = max(m2, tk * major);
        m1 = max(m1, kit_band(rd, w, e));
      } else if (typ < 1.5) {
        float K = 8.0 + 4.0 * floor(2.0 * cx);
        float sa = fract(ang * K / TAU - dir * u_wind * u_phase + rh.y);
        float duty = 0.56;
        float arcL = TAU * R / K;
        float along = kit_dash(sa, duty, e / arcL * 1.4 + 0.01);
        float body = kit_band(rd, w * 1.8, e) * along;
        float par = mod(fi, 2.0);
        m2 = max(m2, body * par);
        m1 = max(m1, body * (1.0 - par));
        float lead = (sa - duty) * arcL;
        m3 += 0.9 * u_p.w * exp(-(lead * lead + rd * rd) / (0.05 * 0.05));
      } else {
        m1 = max(m1, kit_band(rd, w * 0.8, e) * 0.85);
        float ma = TAU * fract(dir * u_wind * u_phase + rh.x + 0.31 * fi);
        vec2 mdir = vec2(cos(ma), sin(ma));
        float dm = length(q - R * mdir);
        m3 += u_p.w * (1.0 * exp(-dm * dm / (0.04 * 0.04)));
        float nd = abs(q.x * mdir.y - q.y * mdir.x);
        float al = dot(q, mdir);
        float need = kit_band(nd, w * 0.6, e) * smoothstep(0.1 - e, 0.1, al) * (1.0 - smoothstep(R - e, R, al));
        m2 = max(m2, need * 0.85);
      }
    }
    // Axis crosshair with a clear hub, and diagonal ticks when busy.
    float ax = min(abs(q.x), abs(q.y));
    float axR = smoothstep(0.13 - e, 0.13, r) * (1.0 - smoothstep(0.97, 0.97 + e, r));
    m1 = max(m1, kit_band(ax, w * 0.7, e) * axR * u_p.z);
    float dg = min(abs(q.x - q.y), abs(q.x + q.y)) * 0.70710678;
    float dgR = smoothstep(0.2 - e, 0.2, r) * (1.0 - smoothstep(0.62, 0.62 + e, r));
    m2 = max(m2, kit_band(dg, w * 0.6, e) * dgR * smoothstep(0.2, 0.7, cx) * u_p.z);
    m2 = max(m2, kit_band(r - 0.085, w, e));
    m3 += exp(-r * r / (0.03 * 0.03)) * (0.6 + 0.8 * u_p.w);
    vec3 col = kit_compose(kit_ground(h), m1, 0.85 + 0.25 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 175 · Tessellated Prism
// ---------------------------------------------------------------------------

const TESSELLATED_PRISM_SOURCE = withKit('tessellatedPrism', glsl`
  // Tessellated Prism — a triangular lattice of three line families
  // (stops 1, 2, 3) whose offsets drift against each other, so triangles
  // breathe into hexagons and back. Edge segments light and fade in their
  // own cycle and sparks flare where two lit families cross. Line indices
  // are hashed modulo the 3-line shift per winding.
  // u_p.x facet size  u_p.y edge width  u_p.z density  u_p.w sparks
  float kit_fam(vec2 p, vec2 n, float k, float f, float hgt, float cell, float lw, float e, float dens, float wp) {
    float nn = floor(f + 0.5);
    float dl = abs(f - nn) * hgt;
    float t = dot(p, vec2(-n.y, n.x)) / cell + 0.5 * mod(nn, 2.0);
    float seg = floor(t);
    float ta = fract(t);
    float idm = mod(nn, 3.0);
    float hv = hash12(vec2(idm + 3.0 * k + 0.5, seg + 0.5));
    float on = step(hv, dens);
    float c = fract(hv * 6.1 + wp);
    float life = smoothstep(0.0, 0.14, c) * (1.0 - smoothstep(0.52, 0.72, c));
    return kit_band(dl, lw, e) * on * life * kit_dash(ta, 0.88, 0.07);
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float cell = u_p.x * mix(1.12, 0.74, cx);
    float hgt = cell * 0.8660254;
    float lw = u_p.y * mix(1.0, 0.85, cx);
    float dens = mix(0.5, 0.9, u_p.z);
    float wp = u_wind * u_phase;
    vec2 n0 = vec2(0.0, 1.0);
    vec2 n1 = vec2(0.8660254, -0.5);
    vec2 n2 = vec2(-0.8660254, -0.5);
    float f0 = dot(uv, n0) / hgt - 3.0 * wp;
    float f1 = dot(uv, n1) / hgt + 3.0 * wp;
    float f2 = dot(uv, n2) / hgt - 3.0 * wp;
    float mA = kit_fam(uv, n0, 0.0, f0, hgt, cell, lw, e, dens, wp);
    float mB = kit_fam(uv, n1, 1.0, f1, hgt, cell, lw, e, dens, wp);
    float mC = kit_fam(uv, n2, 2.0, f2, hgt, cell, lw * 0.75, e, dens, wp);
    float spark = u_p.w * (mA * mB + mB * mC + mA * mC);
    float m3 = 0.55 * mC + 1.4 * spark + 0.18 * (mA + mB);
    // Lit facets: faces are the cells between line indices, hashed modulo 3.
    float fa = mod(floor(f0), 3.0), fb = mod(floor(f1), 3.0), fc = mod(floor(f2), 3.0);
    float hf = hash12(vec2(fa + 3.0 * fb + 0.5, fc + 9.5 + u_seed.y));
    float fcyc = fract(hf * 9.0 + wp);
    float flife = smoothstep(0.0, 0.2, fcyc) * (1.0 - smoothstep(0.45, 0.7, fcyc));
    float facet = step(hf, 0.20 + 0.10 * cx) * flife * 0.34;
    float m1 = max(mA, hf < 0.10 ? facet : 0.0);
    float m2 = max(mB, hf >= 0.10 ? facet : 0.0);
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 176 · Radial Wave Spokes
// ---------------------------------------------------------------------------

const RADIAL_WAVE_SPOKES_SOURCE = withKit('radialWaveSpokes', glsl`
  // Radial Wave Spokes — a burst of curved spokes in two nested rings. A
  // travelling harmonic (integer lobes around the circle) bends every spoke,
  // even spokes (stop 1) stream outward and odd spokes (stop 2) stream
  // inward in dashes, and each spoke ends in a stop-3 tip spark.
  // u_p.x spokes  u_p.y spoke width  u_p.z sway  u_p.w tip spark
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float sc;
    vec2 id;
    vec2 q = kit_dial(uv, view, sc, id);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge() / sc;
    float w = u_p.y / sc;
    float h = kit_h(uv);
    vec2 rh = hash22(id + vec2(8.3, u_seed.z + 0.5));
    float dirC = rh.x < 0.5 ? 1.0 : -1.0;
    float r = length(q);
    float ang = atan(q.y, q.x);
    float nOut = clamp(2.0 * floor((u_p.x + 8.0 * cx - 4.0) * 0.5 + 0.5), 8.0, 40.0);
    float nIn = max(6.0, 2.0 * floor(nOut * 0.25 + 0.5));
    float kr = 4.0 + 2.0 * cx;
    float arg = kr * r - dirC * u_wind * u_theta + 3.0 * ang;
    float amp = u_p.z;
    float a = ang - amp * sin(arg);
    float sl = r * amp * kr * cos(arg);
    float norm = 1.0 / sqrt(1.0 + sl * sl);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int t = 0; t < 2; t++) {
      float N = t == 0 ? nIn : nOut;
      float r0 = t == 0 ? 0.17 : 0.50;
      float r1 = t == 0 ? 0.60 : 0.96;
      float s = a * N / TAU;
      float da = (fract(s + 0.5) - 0.5) * TAU * r / N * norm;
      float par = mod(floor(s + 0.5), 2.0);
      float flow = (par < 0.5 ? 1.0 : -1.0) * dirC;
      float kd = 1.6 + 0.5 * float(t);
      float sr = fract(r * kd - flow * u_wind * u_phase + 0.3 * float(t));
      float dsh = kit_dash(sr, 0.80, e * kd * 1.3 + 0.04);
      float radM = smoothstep(r0 - e, r0, r) * (1.0 - smoothstep(r1, r1 + e, r));
      float line = kit_band(da, w, e) * radM * dsh;
      m1 = max(m1, line * (1.0 - par));
      m2 = max(m2, line * par);
      float tip = exp(-((r - r1) * (r - r1) + da * da) / (0.045 * 0.045));
      m3 += u_p.w * tip * 0.9;
    }
    m2 = max(m2, kit_band(r - 0.12, w, e));
    m3 += exp(-r * r / (0.04 * 0.04)) * 0.8;
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 177 · Counter-Spin Wedges
// ---------------------------------------------------------------------------

const COUNTER_SPIN_WEDGES_SOURCE = withKit('counterSpinWedges', glsl`
  // Counter-Spin Wedges — nested annular tiers of segmented wedges rotating
  // in opposite directions. Wedge outlines alternate stops 1 and 2, every
  // third wedge carries a lit fan fill, wedge corners flare in stop 3, and
  // static guide spokes spark where they cross each tier's arcs. Wedges
  // slide three segments per winding (types repeat every three wedges).
  // u_p.x tiers  u_p.y tier depth  u_p.z line width  u_p.w glint
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float sc;
    vec2 id;
    vec2 q = kit_dial(uv, view, sc, id);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge() / sc;
    float w = u_p.z / sc;
    float wdt = u_p.y;
    float h = kit_h(uv);
    vec2 rh = hash22(id + vec2(5.9, u_seed.z + 0.5));
    float dirC = rh.x < 0.5 ? 1.0 : -1.0;
    float r = length(q);
    float ang = atan(q.y, q.x);
    float tiers = clamp(floor(u_p.x + 0.5), 2.0, 6.0);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    float hairA = 0.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      if (fi >= tiers) break;
      float ri = 0.17 + 0.16 * fi;
      float dir = (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) * dirC;
      float K = 3.0 * (2.0 + fi + floor(2.0 * cx));
      float s = ang * K / TAU - dir * 3.0 * u_wind * u_phase;
      float sf = fract(s);
      float idx = floor(s);
      float duty = mix(0.60, 0.50, cx);
      float L = TAU * (ri + 0.5 * wdt) / K;
      float tt = r - ri - 0.5 * wdt;
      float edgeD = abs(abs(tt) - 0.5 * wdt);
      float inW = smoothstep(-e / L, 0.0, sf) * (1.0 - smoothstep(duty, duty + e / L, sf));
      float inAnn = 1.0 - smoothstep(0.5 * wdt, 0.5 * wdt + e, abs(tt));
      float typ = mod(idx, 3.0);
      float outerD = abs(tt - 0.5 * wdt);
      float innerD = abs(tt + 0.5 * wdt);
      float arcD = typ < 0.5 ? outerD : (typ < 1.5 ? edgeD : innerD);
      float arcEdge = kit_band(arcD, w, e) * inW;
      float dB = min(min(sf, 1.0 - sf), abs(sf - duty)) * L;
      float radEdge = kit_band(dB, w, e) * inAnn;
      float outline = max(arcEdge, radEdge);
      float par = mod(fi, 2.0);
      float ramp = smoothstep(0.30, 1.0, sf / duty);
      float fill = inW * inAnn * ramp * step(typ, 0.5) * (1.0 - 0.45 * cx);
      float toA = mix(par, 1.0 - par, step(1.5, typ));
      m1 = max(m1, max(outline * (1.0 - toA), fill * 0.42 * (1.0 - par)));
      m2 = max(m2, max(outline * toA, fill * 0.42 * par));
      float corner = exp(-(edgeD * edgeD + dB * dB) / (0.04 * 0.04)) * inAnn;
      m3 += u_p.w * 0.9 * corner;
      float hs = fract(ang * 12.0 / TAU + 0.5) - 0.5;
      float hd = hs * TAU * r / 12.0;
      hairA = max(hairA, kit_band(hd, w * 0.8, e));
      m3 += u_p.w * 1.3 * kit_band(hd, w * 1.2, e) * kit_band(edgeD, w * 1.3, e);
    }
    float hairR = smoothstep(0.12 - e, 0.12, r) * (1.0 - smoothstep(0.96, 0.96 + e, r));
    m1 = max(m1, hairA * hairR * 0.55 * smoothstep(0.1, 0.6, cx + 0.2));
    m2 = max(m2, kit_band(r - 0.10, w, e));
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 178 · Iso Cube Cascade
// ---------------------------------------------------------------------------

const ISO_CUBE_CASCADE_SOURCE = withKit('isoCubeCascade', glsl`
  // Iso Cube Cascade — isometric wireframe cubes on three parallax lattices
  // cascading down-left along an isometric axis. Each cube draws a hexagonal
  // silhouette, three bright front edges (swapping stops 1 / 2 per cube),
  // dashed hidden edges and a pulsing stop-3 apex. Cube attributes are
  // hashed modulo the 4-row shift per winding.
  // u_p.x cube size  u_p.y edge width  u_p.z density  u_p.w apex glow
  void kit_cube(vec2 p, float s, float w, float e, out float outl, out float front, out float back, out float apex) {
    vec2 pp = vec2(p.y, p.x);
    float r = 0.8660254 * s;
    vec2 k = vec2(-0.8660254, 0.5);
    vec2 qq = abs(pp);
    qq -= 2.0 * min(dot(k, qq), 0.0) * k;
    qq -= vec2(clamp(qq.x, -0.57735027 * r, 0.57735027 * r), r);
    float sd = length(qq) * sign(qq.y);
    outl = kit_band(sd, w, e);
    float rr = length(p);
    float a = atan(p.y, p.x);
    float t1 = mod(a - 0.5235988 + 1.0471976, 2.0943951) - 1.0471976;
    float t2 = mod(a - 1.5707963 + 1.0471976, 2.0943951) - 1.0471976;
    float d1 = length(vec2(max(rr * cos(t1) - s, 0.0), rr * sin(abs(t1))));
    float d2 = length(vec2(max(rr * cos(t2) - s, 0.0), rr * sin(abs(t2))));
    front = kit_band(d1, w, e);
    float dsh = smoothstep(0.35, 0.5, fract(rr / (0.26 * s))) ;
    back = kit_band(d2, w * 0.8, e) * (1.0 - dsh) * 0.7;
    vec2 ap = p - vec2(0.0, s);
    apex = exp(-dot(ap, ap) / (3.2 * w * 3.2 * w + e * e));
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float size = u_p.x * mix(1.0, 0.82, cx);
    float w = u_p.y * mix(1.0, 0.85, cx);
    float occ = mix(0.16, 0.44, u_p.z) * mix(0.85, 1.1, cx);
    float wp = u_wind * u_phase;
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int L = 0; L < 3; L++) {
      float fL = float(L);
      float sL = size * (L == 0 ? 1.0 : (L == 1 ? 0.62 : 0.40));
      float Px = 3.5 * sL;
      float Py = 2.75 * sL;
      vec2 B = vec2(0.5 * Px, Py);
      vec2 pw = uv + 4.0 * wp * B + vec2(0.31 * fL, 0.17 * fL);
      float jj = pw.y / Py;
      float ii = (pw.x - 0.5 * Px * jj) / Px;
      float i0 = floor(ii);
      float j0 = floor(jj);
      float alpha = L == 0 ? 1.0 : (L == 1 ? 0.85 : 0.7);
      for (int dj = -1; dj <= 1; dj++) {
        for (int di = -1; di <= 1; di++) {
          float ci = i0 + float(di);
          float cj = j0 + float(dj);
          vec2 cc = vec2(ci * Px + cj * 0.5 * Px, cj * Py);
          vec2 hh = hash22(vec2(ci + 31.0 * fL + 0.5, mod(cj, 4.0) + 7.5));
          if (hh.x > occ) continue;
          float outl, front, back, apex;
          kit_cube(pw - cc, sL, w, e, outl, front, back, apex);
          float cyc = fract(hh.y * 5.0 + wp);
          float glow = 0.35 + 0.65 * smoothstep(0.0, 0.25, cyc) * (1.0 - smoothstep(0.45, 0.8, cyc));
          bool swap = hh.y < 0.5;
          float a1 = swap ? outl : front;
          float a2 = swap ? front : outl;
          a1 = max(a1, swap ? back : 0.0);
          a2 = max(a2, swap ? 0.0 : back);
          m1 = max(m1, a1 * alpha * (0.7 + 0.3 * glow));
          m2 = max(m2, a2 * alpha * (0.7 + 0.3 * glow));
          m3 += u_p.w * apex * glow * alpha;
        }
      }
    }
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 179 · Pendulum Arcs
// ---------------------------------------------------------------------------

const PENDULUM_ARCS_SOURCE = withKit('pendulumArcs', glsl`
  // Pendulum Arcs — a bank of pendulums swinging at integer harmonics per
  // winding with a phase fan. Each bob leaves a tapered light trail along its
  // arc (stops 1 / 2 alternating), carries a stop-3 core, and a thin stop-3
  // curve threads the bobs together; dashed strings hang from the top rail.
  // u_p.x pendulums  u_p.y arc width  u_p.z trail  u_p.w thread
  float kit_seg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    return length(pa - ba * t);
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float nBase = clamp(floor(u_p.x + 4.0 * cx - 2.0 + 0.5), 4.0, 16.0);
    float nP = clamp(floor(nBase * min(1.0, view.x / 1.7) + 0.5), 3.0, 16.0);
    float thick = u_p.y * mix(1.0, 0.8, cx);
    float tau = mix(0.35, 1.1, u_p.z);
    float thread = u_p.w;
    float top = 0.5 * view.y + 0.02;
    float Lm = 0.95 * min(view.y, 1.15);
    float spacing = view.x * 0.94 / nP;
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    vec2 prevBob = vec2(0.0);
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      if (fi >= nP) break;
      float m = 1.0 + mod(fi, 4.0);
      float L = Lm * (1.0 - 0.07 * (m - 1.0));
      vec2 piv = vec2(-0.5 * view.x * 0.94 + (fi + 0.5) * spacing, top);
      float arg = m * u_theta + fi * 2.4 + 1.6;
      float phi = 0.62 * sin(arg);
      float sg = cos(arg) >= 0.0 ? 1.0 : -1.0;
      vec2 bob = piv + L * vec2(sin(phi), -cos(phi));
      vec2 d = uv - piv;
      float rho = length(d);
      float pa = atan(d.x, -d.y);
      float rd = rho - L;
      float dl = (phi - pa) * sg;
      float tr = dl >= 0.0 ? exp(-dl / (tau * 0.9)) : 0.0;
      float wTr = thick * (0.3 + 1.0 * tr);
      float inFront = smoothstep(-0.02, 0.0, dl) * step(abs(pa), 1.1);
      float trail = kit_band(rd, wTr, e) * pow(tr, 0.45) * inFront;
      float db = length(uv - bob);
      float bobM = exp(-db * db / (thick * thick * 9.0 + e * e));
      float core = exp(-db * db / (thick * thick * 1.2 + 0.25 * e * e));
      float perp = rho * sin(pa - phi);
      float strM = kit_band(perp, 0.5 * thick, e) * step(abs(pa - phi), 1.2) * (1.0 - smoothstep(L - e, L, rho)) * smoothstep(0.03, 0.06, rho);
      float strD = kit_dash(fract(rho / 0.11), 0.22, 0.05);
      float par = mod(fi, 2.0);
      m1 = max(m1, max(trail * (1.0 - par), bobM * 0.9 * (1.0 - par)));
      m2 = max(m2, max(trail * par, bobM * 0.9 * par));
      m2 = max(m2, strM * strD * 0.5);
      m3 += core * 1.1;
      if (i > 0) m3 += thread * 0.8 * kit_band(kit_seg(uv, prevBob, bob), 0.35 * thick, e);
      prevBob = bob;
    }
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 180 · Hex Grid Pulse
// ---------------------------------------------------------------------------

const HEX_GRID_PULSE_SOURCE = withKit('hexGridPulse', glsl`
  // Hex Grid Pulse — a dark obsidian honeycomb whose cells are lit by two
  // sweeping geometric pulses: a linear sweep and expanding rings. Each cell
  // keeps its own hue (stops 1 / 2 / 3), lights its outline and a small core
  // hex while a pulse passes, and rests as a barely visible lattice.
  // u_p.x cell size  u_p.y edge width  u_p.z pulse width  u_p.w core
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float cs = u_p.x * mix(1.12, 0.78, cx);
    float lw = u_p.y;
    float wp = u_wind * u_phase;
    vec2 p = uv / cs;
    vec2 rr = vec2(1.0, 1.7320508);
    vec2 hr = rr * 0.5;
    vec2 a = mod(p, rr) - hr;
    vec2 b = mod(p - hr, rr) - hr;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    vec2 cid = p - gv;
    float hd = max(dot(abs(gv), vec2(0.5, 0.8660254)), abs(gv.x));
    float edgeD = (0.5 - hd) * cs;
    vec2 hh = hash22(cid + vec2(11.3, u_seed.w + 0.5));
    vec2 cw = cid * cs;
    // Pulse 1: linear sweep. Pulse 2: rings around the nearest tile origin.
    float a0 = 0.52 + 0.9 * floor(u_seed.x * 0.0625);
    float w1 = dot(cw, vec2(cos(a0), sin(a0))) / 1.35 - wp;
    float tile = 1.5 * min(view.x, 2.0);
    vec2 o = vec2(floor(cw.x / tile + 0.5) * tile, 0.0);
    float w2 = length(cw - o) / 0.95 - wp;
    float pw = mix(0.04, 0.10, u_p.z) * mix(1.0, 0.85, cx);
    float lit1 = kit_pulse(fract(w1), pw);
    float lit2 = kit_pulse(fract(w2), pw * 0.9);
    float lit = max(lit1, lit2);
    vec3 hue = hh.x < 0.42 ? u_pal[1] : (hh.x < 0.80 ? u_pal[2] : u_pal[3]);
    float edge = kit_band(edgeD, lw, e);
    float coreM = 1.0 - smoothstep(0.17, 0.17 + 1.6 * e / cs + 0.03, hd);
    vec3 col = kit_ground(h);
    col += u_pal[1] * 0.02 * kit_band(edgeD, lw * 0.8, e);
    col = mix(col, hue * (0.9 + 0.25 * h) * 1.1, edge * lit);
    col = mix(col, u_pal[3], clamp(coreM * lit * u_p.w * (1.2 - 0.6 * hh.y), 0.0, 1.0));
    col += u_pal[3] * 0.35 * edge * lit * lit * step(0.8, hh.x);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 181 · Gyroscope Rings
// ---------------------------------------------------------------------------

const GYROSCOPE_RINGS_SOURCE = withKit('gyroscopeRings', glsl`
  // Gyroscope Rings — nested gimbal rings projected in 3D. Each ring tilts
  // about its own in-plane axis at a constant rate while the axes precess,
  // so every ring sweeps through ellipse widths. Front halves burn in the
  // ring tint (stops 1 / 2), back halves recede, stop-3 beads orbit and axis
  // pivots glint.
  // u_p.x rings  u_p.y ring width  u_p.z beads  u_p.w pivots
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float sc;
    vec2 id;
    vec2 q = kit_dial(uv, view, sc, id);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge() / sc;
    float w = u_p.y / sc;
    float h = kit_h(uv);
    vec2 rh = hash22(id + vec2(2.9, u_seed.z + 0.5));
    float dirC = rh.x < 0.5 ? 1.0 : -1.0;
    float rings = clamp(floor(u_p.x + 2.0 * cx - 1.0 + 0.5), 2.0, 7.0);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      if (fi >= rings) break;
      vec2 rr = hash22(vec2(fi * 1.7 + 0.5, u_seed.w + rh.y * 9.0));
      float R = 0.95 - 0.125 * fi;
      float dir = (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) * dirC;
      float mT = 1.0 + mod(fi, 2.0);
      float alpha = rr.x * TAU + dir * u_wind * u_theta;
      float beta = rr.y * TAU + dir * mT * u_wind * u_theta;
      float cb = cos(beta);
      float bs = abs(cb) < 0.05 ? (cb < 0.0 ? -0.05 : 0.05) : cb;
      vec2 pr = kit_rot(q, -alpha);
      vec2 ab = vec2(R, abs(bs) * R);
      float g = length(pr / ab);
      float grad = length(pr / (ab * ab)) / max(g, 1e-4);
      float dd = (g - 1.0) / max(grad, 1e-4);
      float tt = atan(pr.y / (bs * R), pr.x / R);
      float depth = sin(beta) * sin(tt);
      float front = smoothstep(-0.35, 0.35, depth);
      float wRing = w * (1.25 - 0.1 * fi);
      float back = 1.0 - front;
      float dsh = kit_dash(fract(tt * 14.0 / TAU), 0.5, 0.15);
      float ring = kit_band(dd, wRing, e) * (front + back * dsh * 0.8);
      float par = mod(fi, 2.0);
      m1 = max(m1, ring * (1.0 - par));
      m2 = max(m2, ring * par);
      float tb = TAU * fract(dir * u_wind * u_phase + rr.x + 0.21 * fi);
      float dtp = (fract((tt - tb) / TAU + 0.5) - 0.5) * TAU * R;
      float bead = exp(-(dtp * dtp + dd * dd) / (0.05 * 0.05)) * mix(0.35, 1.0, front);
      m3 += u_p.z * bead;
      float dn = min(length(pr - vec2(R, 0.0)), length(pr + vec2(R, 0.0)));
      m3 += u_p.w * 0.9 * exp(-dn * dn / (0.04 * 0.04));
    }
    m3 += exp(-dot(q, q) / (0.035 * 0.035)) * 0.7;
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 182 · Ribbon Interlace
// ---------------------------------------------------------------------------

const RIBBON_INTERLACE_SOURCE = withKit('ribbonInterlace', glsl`
  // Ribbon Interlace — braids of three sinusoidal ribbons. Depth is the
  // cosine of each ribbon's phase, so the nearer ribbon always crosses over;
  // a dark gap outlines every ribbon and a crisp stop-3 line traces its
  // edges. Braids alternate direction and tint. Complexity tightens the
  // weave.
  // u_p.x braids  u_p.y ribbon width  u_p.z amplitude  u_p.w edge light
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    bool wideAxis = view.x >= view.y;
    vec2 w = wideAxis ? uv : vec2(uv.y, -uv.x);
    vec2 vw = wideAxis ? view : view.yx;
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float G = clamp(floor(u_p.x + 0.5), 1.0, 3.0);
    float hw = u_p.y;
    float gapG = vw.y * 0.84 / G;
    float A = u_p.z * min(gapG, 0.5);
    float lam = mix(1.15, 0.66, cx) * clamp(vw.y, 0.6, 1.0);
    float kx = TAU / lam;
    vec3 ground = kit_ground(h);
    vec3 col = ground;
    for (int g = 0; g < 3; g++) {
      float fg = float(g);
      if (fg >= G) break;
      float Yg = (fg - 0.5 * (G - 1.0)) * gapG;
      float dirg = mod(fg, 2.0) < 0.5 ? 1.0 : -1.0;
      float dd[3];
      float zz[3];
      float yy = w.y - Yg;
      if (abs(yy) < A + hw + 0.06) {
        for (int s = 0; s < 3; s++) {
          float arg = kx * w.x - dirg * u_wind * u_theta + float(s) * TAU / 3.0 + 0.9 * fg;
          float sl = A * kx * cos(arg);
          dd[s] = (yy - A * sin(arg)) / sqrt(1.0 + sl * sl);
          zz[s] = cos(arg);
        }
        for (int rk = 0; rk < 3; rk++) {
          for (int s = 0; s < 3; s++) {
            float rank = (zz[s] > zz[(s + 1) % 3] ? 1.0 : 0.0) + (zz[s] > zz[(s + 2) % 3] ? 1.0 : 0.0);
            if (abs(rank - float(rk)) > 0.5) continue;
            float d = dd[s];
            float gapM = kit_band(d, hw + 1.4 * e + 0.003, e);
            float body = kit_band(d, hw, e);
            float edgeL = kit_band(abs(d) - hw * 0.86, 0.35 * hw + 0.2 * e, e) * body;
            float par = mod(float(s) + fg, 2.0);
            vec3 rc = (par < 0.5 ? u_pal[1] : u_pal[2]) * (0.55 + 0.45 * (1.0 - abs(d) / max(hw, 1e-4))) * (0.85 + 0.2 * zz[s]);
            col = mix(col, ground, gapM);
            col = mix(col, rc, body);
            col = mix(col, u_pal[3], clamp(edgeL * u_p.w, 0.0, 1.0));
          }
        }
      }
    }
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 183 · Prism Corridor
// ---------------------------------------------------------------------------

const PRISM_CORRIDOR_SOURCE = withKit('prismCorridor', glsl`
  // Prism Corridor — a vanishing-point tunnel of octagonal frames streaming
  // toward the viewer. Frames alternate stops 1 / 2, every sixth frame is a
  // stop-3 pulse, and eight corner rails (stop 2) carry packets that meet
  // the pulse frames. Frames advance six positions per winding; far frames
  // dissolve into the dark vanishing point, near ones into the wings.
  // u_p.x frame spacing  u_p.y line width  u_p.z rails  u_p.w pulse
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge();
    float h = kit_h(uv);
    float nSys = clamp(floor(view.x / 1.9 + 0.5), 1.0, 3.0);
    float cellW = view.x / nSys;
    float sIdx = clamp(floor((uv.x + 0.5 * view.x) / cellW), 0.0, nSys - 1.0);
    vec2 p = uv - vec2(-0.5 * view.x + (sIdx + 0.5) * cellW, 0.0);
    float edgeFade = nSys > 1.5 ? 1.0 - smoothstep(0.36 * cellW, 0.5 * cellW, abs(p.x)) : 1.0;
    float lw = u_p.y;
    float qr = mix(u_p.x + 0.07, u_p.x - 0.03, cx);
    float lq = log(qr);
    float z0 = 0.35;
    float A0 = 0.30;
    float shiftS = 6.0 * u_wind * u_phase;
    float kInt = floor(shiftS + 1e-4);
    float fr = shiftS - kInt;
    float m = max(max(abs(p.x), abs(p.y)), 0.70710678 * (abs(p.x) + abs(p.y)));
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int k = 0; k < 12; k++) {
      float fk = float(k);
      float kk = fk - fr;
      float a = A0 / (z0 * exp(lq * kk));
      float lab = fk + kInt;
      float far = smoothstep(0.075, 0.17, a);
      float near = 1.0 - smoothstep(0.62, 0.98, a);
      float wk = lw * mix(0.55, 1.0, clamp(a / 0.5, 0.0, 1.0));
      float fm = kit_band(m - a, wk, e) * far * near * edgeFade;
      float par = mod(lab, 2.0);
      float pul = step(mod(lab, 6.0), 0.5);
      m1 = max(m1, fm * (1.0 - par) * (1.0 - pul));
      m2 = max(m2, fm * par * (1.0 - pul));
      m3 += u_p.w * 1.1 * fm * pul;
    }
    // Corner rails: the octagon's eight vertex rays.
    float r = length(p);
    float ang = atan(p.y, p.x);
    float t = mod(ang - 0.3926991 + 0.3926991, 0.7853982) - 0.3926991;
    float perp = r * sin(abs(t));
    float rr = max(r, 1e-3);
    float u = log(A0 / (z0 * 0.9238795 * rr)) / lq;
    float railR = smoothstep(0.10, 0.2, r) * (1.0 - smoothstep(0.75, 0.95, r)) * edgeFade;
    float rail = kit_band(perp, lw * 0.6, e) * railR * u_p.z;
    float pk = kit_pulse(fract((u + shiftS) / 6.0), 0.045) + 0.5 * kit_pulse(fract((u + shiftS) / 6.0 + 0.5), 0.045);
    m2 = max(m2, rail * 0.8);
    m3 += rail * pk * u_p.w * 1.2;
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 184 · Harmonic Spiro Grid
// ---------------------------------------------------------------------------

const HARMONIC_SPIRO_GRID_SOURCE = withKit('harmonicSpiroGrid', glsl`
  // Harmonic Spiro Grid — a lattice of hypotrochoid medallions. Each cell
  // layers up to three curves (stops 1, 2, 3 from outer to inner); the inner
  // gear phase advances one full cycle per winding, so lobes rotate around
  // the medallion and the curve breathes between cusps and loops. A stop-3
  // bead rides the outer curve.
  // u_p.x curves  u_p.y line width  u_p.z lobes  u_p.w loop depth
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float sc;
    vec2 id;
    vec2 q = kit_dial(uv, view, sc, id);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge() / sc;
    float w = u_p.y / sc;
    float h = kit_h(uv);
    vec2 rh = hash22(id + vec2(6.1, u_seed.z + 0.5));
    float dirC = rh.x < 0.5 ? 1.0 : -1.0;
    float r = length(q);
    float curves = clamp(floor(u_p.x + 2.0 * cx - 1.0 + 0.5), 1.0, 3.0);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    if (r < 1.12) {
      for (int c = 0; c < 3; c++) {
        float fc = float(c);
        if (fc >= curves) break;
        float nl = clamp(floor(u_p.z) + floor(rh.y * 2.99) + fc + floor(2.0 * cx), 3.0, 9.0);
        float d = mix(0.55, 1.35, u_p.w) / nl;
        float scale = (0.93 - 0.3 * fc) / (1.0 + d);
        float psi = (c == 1 ? -dirC : dirC) * u_wind * u_theta + 1.7 * fc;
        float dmin = 1e3;
        vec2 prev = vec2(0.0);
        for (int j = 0; j <= 64; j++) {
          float t = TAU * float(j) / 64.0;
          vec2 P = scale * vec2(cos(t) + d * cos(nl * t + psi), sin(t) - d * sin(nl * t + psi));
          if (j > 0) {
            vec2 pa = q - prev, ba = P - prev;
            float tt = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
            dmin = min(dmin, length(pa - ba * tt));
          }
          prev = P;
        }
        float line = kit_band(dmin, w * (c == 2 ? 0.75 : 1.0), e);
        if (c == 0) m1 = max(m1, line);
        else if (c == 1) m2 = max(m2, line);
        else m3 += 0.8 * line;
        if (c == 0) {
          float tb = TAU * fract(dirC * u_wind * u_phase + rh.x);
          vec2 Pb = scale * vec2(cos(tb) + d * cos(nl * tb + psi), sin(tb) - d * sin(nl * tb + psi));
          vec2 dq = q - Pb;
          m3 += 1.1 * exp(-dot(dq, dq) / (0.04 * 0.04));
        }
      }
    }
    m2 = max(m2, 0.8 * kit_band(r - 0.985, w * 0.8, e) * smoothstep(0.1, 0.5, cx));
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 185 · Cathedral Astrolabe
// ---------------------------------------------------------------------------

const CATHEDRAL_ASTROLABE_SOURCE = withKit('cathedralAstrolabe', glsl`
  // Cathedral Astrolabe — an ornate celestial dial per cell: a graduated
  // limb (stop 1 ticks, stop 2 majors), a counter-rotating rete ring with
  // star spikes and stop-3 star tips, an offset ecliptic of dashes, the
  // fixed plate's meridian and almucantar arcs (stop 1) with stop-3 pulses
  // travelling along the meridians, and a rotating alidade with diamond
  // ends. Detail thins out gracefully when the dial is small.
  // u_p.x ornament  u_p.y line width  u_p.z meridian glow  u_p.w star tips
  float kit_circ(vec2 q, vec2 c, float R, float w, float e) {
    return kit_band(length(q - c) - R, w, e);
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float sc;
    vec2 id;
    vec2 q = kit_dial(uv, view, sc, id);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float e = kit_edge() / sc;
    float w = u_p.y / sc;
    float h = kit_h(uv);
    vec2 rh = hash22(id + vec2(4.4, u_seed.z + 0.5));
    float dirC = rh.x < 0.5 ? 1.0 : -1.0;
    float r = length(q);
    float ang = atan(q.y, q.x);
    float detail = smoothstep(0.26, 0.40, sc);
    float orn = u_p.x + 0.6 * cx;
    float wp = u_wind * u_phase;
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    // Limb: double rim and graduated ticks (six ticks per winding).
    m2 = max(m2, kit_band(r - 0.965, w * 1.1, e));
    float N = 6.0 * floor(mix(8.0, 11.0, cx) + 0.5);
    float s = ang * N / TAU - dirC * 6.0 * wp;
    float arcLen = TAU * 0.9 / N;
    float dt = (fract(s + 0.5) - 0.5) * arcLen;
    float major = step(mod(floor(s + 0.5), 6.0), 0.5);
    float tl = mix(0.04, 0.085, major);
    float inRad = smoothstep(0.93 - tl - e, 0.93 - tl, r) * (1.0 - smoothstep(0.93, 0.93 + e, r));
    float tk = kit_band(dt, w * 0.9, e) * inRad;
    m1 = max(m1, tk * (1.0 - major));
    m2 = max(m2, tk * major);
    // Rete: counter-rotating ring with star spikes.
    float rr = 0.76;
    m2 = max(m2, 0.85 * kit_band(r - rr, w, e) * smoothstep(0.0, 0.3, orn - 1.5 + 1.0));
    float Ns = 7.0;
    float sa = fract(ang * Ns / TAU + dirC * wp + rh.y);
    float dperp = (sa - 0.5) * TAU * r / Ns;
    float spike = kit_band(dperp, w * 0.8, e) * smoothstep(rr - e, rr, r) * (1.0 - smoothstep(0.86, 0.86 + e, r));
    m2 = max(m2, spike * detail);
    float tip = exp(-((r - 0.88) * (r - 0.88) + dperp * dperp) / (0.04 * 0.04));
    m3 += u_p.w * tip;
    // Ecliptic: offset dashed circle riding the rete.
    float ea = -dirC * u_theta * u_wind;
    vec2 ce = 0.10 * vec2(cos(ea), sin(ea));
    vec2 qe = q - ce;
    float re = length(qe);
    float ae = atan(qe.y, qe.x);
    float Ke = 10.0 + 4.0 * floor(2.0 * cx);
    float se = fract(ae * Ke / TAU - dirC * wp + 0.2);
    float ecl = kit_band(re - 0.58, w * 1.3, e) * kit_dash(se, 0.55, e * 3.0 + 0.02);
    m1 = max(m1, ecl);
    float leadE = (se - 0.55) * TAU * 0.58 / Ke;
    m3 += 0.8 * u_p.w * exp(-(leadE * leadE + (re - 0.58) * (re - 0.58)) / (0.04 * 0.04));
    // Plate: fixed meridians and almucantars clipped inside the ecliptic.
    float clip = 1.0 - smoothstep(0.52, 0.52 + e, r);
    float mer = 0.0;
    float merPulse = 0.0;
    for (int j = 0; j < 2; j++) {
      float cxm = j == 0 ? 0.55 : 1.4;
      float Rm = sqrt(cxm * cxm + 0.2025);
      for (int sgn = 0; sgn < 2; sgn++) {
        float sx = sgn == 0 ? 1.0 : -1.0;
        vec2 cm = vec2(sx * cxm, 0.0);
        float dm = length(q - cm) - Rm;
        float mm = kit_band(dm, w * 0.9, e) * clip;
        mer = max(mer, mm);
        float am = atan(q.y, (q.x - cm.x) * sx * -1.0);
        merPulse = max(merPulse, mm * kit_pulse(fract(am / TAU * 3.0 - dirC * wp * float(j + 1) + 0.37 * float(j)), 0.12));
      }
    }
    m1 = max(m1, mer * (0.25 + 0.75 * detail) * smoothstep(-0.2, 0.4, orn - 1.0));
    m3 += u_p.z * 1.2 * merPulse;
    float alm = max(kit_circ(q, vec2(0.0, 0.16), 0.36, w * 0.9, e), kit_circ(q, vec2(0.0, -0.1), 0.50, w * 0.9, e)) * clip;
    m1 = max(m1, alm * detail * smoothstep(0.2, 0.6, orn - 1.0));
    // Alidade: rotating rule with diamond ends and a hub.
    float aa = dirC * u_wind * u_theta + rh.x * TAU;
    vec2 ad = vec2(cos(aa), sin(aa));
    float ap = abs(q.x * ad.y - q.y * ad.x);
    float al = dot(q, ad);
    float rule = kit_band(ap, w * 0.7, e) * (1.0 - smoothstep(0.72 - e, 0.72, abs(al))) * smoothstep(0.1 - e, 0.1, abs(al));
    m2 = max(m2, rule * 0.9);
    float dia = abs(abs(al) - 0.72) + abs(ap) * 1.6;
    m3 += 1.1 * (1.0 - smoothstep(0.03, 0.03 + e, dia));
    m3 += exp(-r * r / (0.032 * 0.032)) * 0.8;
    vec3 col = kit_compose(kit_ground(h), m1, 0.9 + 0.2 * h, m2, 0.95, m3);
    return kit_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// Manifests
// ---------------------------------------------------------------------------

const MOTION = {
  version: 1,
  channels: ['W', 'E'],
  nativeRate: 0.1,
  nativeWinding: 1,
  nativeOsc: 0,
  breatheThreshold: 0.25,
  boilThreshold: 1.8,
  bitrateBoost: 1.2,
  defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
} as const;

export const WAVE_COMPLEX_GEOMETRY_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    ...MOTION,
    id: 171,
    slug: 'concentric-arc-array',
    name: 'Concentric Arc Array',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 58,
    params: [
      param('tiers', 'Tiers', 3, 9, 6, true, { integer: true }),
      param('thickness', 'Thickness', 0.005, 0.018, 0.012, true),
      param('capGlow', 'Cap glow', 0, 1, 0.7, false),
      param('segLength', 'Segment length', 0, 1, 0.5, false),
    ],
    fragmentSource: CONCENTRIC_ARC_ARRAY_SOURCE,
    tags: ['geometry', 'arc', 'architectural', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 172,
    slug: 'helix-ring-loom',
    name: 'Helix Ring Loom',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 48,
    params: [
      param('rows', 'Rows', 1, 5, 3, true, { integer: true }),
      param('strand', 'Strand width', 0.004, 0.014, 0.0062, true),
      param('pitch', 'Ring pitch', 0.2, 0.5, 0.36, false),
      param('spark', 'Spark', 0, 1, 0.7, false),
    ],
    fragmentSource: HELIX_RING_LOOM_SOURCE,
    tags: ['geometry', 'rings', 'interlace', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 173,
    slug: 'stage-truss-grid',
    name: 'Stage Truss Grid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 60,
    params: [
      param('bay', 'Bay size', 0.45, 1.1, 0.75, true),
      param('railWidth', 'Rail width', 0.003, 0.010, 0.0048, true),
      param('braces', 'Braces', 0, 1, 0.8, false),
      param('packets', 'Light packets', 0, 1, 0.8, false),
    ],
    fragmentSource: STAGE_TRUSS_GRID_SOURCE,
    tags: ['geometry', 'architectural', 'truss', 'perspective', 'stage', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 174,
    slug: 'orbital-compass',
    name: 'Orbital Compass',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 46,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('lineWidth', 'Line width', 0.003, 0.010, 0.0055, true),
      param('crosshair', 'Crosshair', 0, 1, 0.7, false),
      param('markers', 'Markers', 0, 1, 0.7, false),
    ],
    fragmentSource: ORBITAL_COMPASS_SOURCE,
    tags: ['geometry', 'precision', 'dial', 'compass', 'multicolor', 'kinetic', 'bold'],
  },
  {
    ...MOTION,
    id: 175,
    slug: 'tessellated-prism',
    name: 'Tessellated Prism',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 45,
    params: [
      param('facetSize', 'Facet size', 0.2, 0.5, 0.3, true),
      param('edgeWidth', 'Edge width', 0.003, 0.010, 0.0065, true),
      param('density', 'Density', 0, 1, 0.7, false),
      param('sparks', 'Sparks', 0, 1, 0.7, false),
    ],
    fragmentSource: TESSELLATED_PRISM_SOURCE,
    tags: ['geometry', 'lattice', 'prism', 'triangles', 'bold', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 176,
    slug: 'radial-wave-spokes',
    name: 'Radial Wave Spokes',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 42,
    params: [
      param('spokes', 'Spokes', 12, 28, 18, true, { integer: true }),
      param('spokeWidth', 'Spoke width', 0.003, 0.010, 0.0065, true),
      param('sway', 'Sway', 0.04, 0.30, 0.12, false),
      param('tips', 'Tip spark', 0, 1, 0.7, false),
    ],
    fragmentSource: RADIAL_WAVE_SPOKES_SOURCE,
    tags: ['geometry', 'radial', 'burst', 'harmonic', 'bold', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 177,
    slug: 'counter-spin-wedges',
    name: 'Counter-Spin Wedges',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 40,
    params: [
      param('tiers', 'Tiers', 3, 6, 3, true, { integer: true }),
      param('tierDepth', 'Tier depth', 0.05, 0.12, 0.09, true),
      param('lineWidth', 'Line width', 0.003, 0.009, 0.0045, false),
      param('glint', 'Glint', 0, 1, 0.7, false),
    ],
    fragmentSource: COUNTER_SPIN_WEDGES_SOURCE,
    tags: ['geometry', 'wedges', 'rotation', 'bold', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 178,
    slug: 'iso-cube-cascade',
    name: 'Iso Cube Cascade',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 37,
    params: [
      param('cubeSize', 'Cube size', 0.09, 0.22, 0.14, true),
      param('edgeWidth', 'Edge width', 0.003, 0.009, 0.0045, true),
      param('density', 'Density', 0, 1, 0.55, false),
      param('apex', 'Apex glow', 0, 1, 0.7, false),
    ],
    fragmentSource: ISO_CUBE_CASCADE_SOURCE,
    tags: ['geometry', 'isometric', 'cubes', 'wireframe', 'parallax', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 179,
    slug: 'pendulum-arcs',
    name: 'Pendulum Arcs',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 54,
    params: [
      param('pendulums', 'Pendulums', 6, 14, 10, true, { integer: true }),
      param('arcWidth', 'Arc width', 0.004, 0.016, 0.0095, true),
      param('trail', 'Trail', 0, 1, 0.6, false),
      param('thread', 'Thread', 0, 1, 0.6, false),
    ],
    fragmentSource: PENDULUM_ARCS_SOURCE,
    tags: ['geometry', 'pendulum', 'harmonic', 'arcs', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 180,
    slug: 'hex-grid-pulse',
    name: 'Hex Grid Pulse',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 53,
    params: [
      param('cellSize', 'Cell size', 0.12, 0.30, 0.2, true),
      param('edgeWidth', 'Edge width', 0.002, 0.008, 0.0038, true),
      param('pulseWidth', 'Pulse width', 0, 1, 0.45, false),
      param('core', 'Core glow', 0, 1, 0.7, false),
    ],
    fragmentSource: HEX_GRID_PULSE_SOURCE,
    tags: ['geometry', 'hexagon', 'honeycomb', 'pulse', 'obsidian', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 181,
    slug: 'gyroscope-rings',
    name: 'Gyroscope Rings',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 43,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('ringWidth', 'Ring width', 0.003, 0.010, 0.0065, true),
      param('beads', 'Beads', 0, 1, 0.7, false),
      param('pivots', 'Pivots', 0, 1, 0.6, false),
    ],
    fragmentSource: GYROSCOPE_RINGS_SOURCE,
    tags: ['geometry', 'gyroscope', 'rings', '3d', 'orbit', 'multicolor', 'kinetic', 'bold'],
  },
  {
    ...MOTION,
    id: 182,
    slug: 'ribbon-interlace',
    name: 'Ribbon Interlace',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 41,
    params: [
      param('braids', 'Braids', 1, 3, 2, true, { integer: true }),
      param('ribbonWidth', 'Ribbon width', 0.006, 0.016, 0.01, true),
      param('amplitude', 'Amplitude', 0.15, 0.45, 0.3, false),
      param('edgeLight', 'Edge light', 0, 1, 0.8, false),
    ],
    fragmentSource: RIBBON_INTERLACE_SOURCE,
    tags: ['geometry', 'ribbons', 'braid', 'interlace', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 183,
    slug: 'prism-corridor',
    name: 'Prism Corridor',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 49,
    params: [
      param('spacing', 'Frame spacing', 1.2, 1.5, 1.34, true),
      param('lineWidth', 'Line width', 0.003, 0.012, 0.0068, true),
      param('rails', 'Rails', 0, 1, 0.8, false),
      param('pulse', 'Pulse', 0, 1, 0.8, false),
    ],
    fragmentSource: PRISM_CORRIDOR_SOURCE,
    tags: ['geometry', 'tunnel', 'perspective', 'octagon', 'architectural', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 184,
    slug: 'harmonic-spiro-grid',
    name: 'Harmonic Spiro Grid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 38,
    params: [
      param('curves', 'Curves', 1, 3, 3, true, { integer: true }),
      param('lineWidth', 'Line width', 0.003, 0.011, 0.0068, true),
      param('lobes', 'Lobes', 3, 7, 4, false, { integer: true }),
      param('loopDepth', 'Loop depth', 0, 1, 0.5, false),
    ],
    fragmentSource: HARMONIC_SPIRO_GRID_SOURCE,
    tags: ['geometry', 'spirograph', 'hypotrochoid', 'harmonic', 'bold', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 185,
    slug: 'cathedral-astrolabe',
    name: 'Cathedral Astrolabe',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 44,
    params: [
      param('ornament', 'Ornament', 1, 3, 2, true),
      param('lineWidth', 'Line width', 0.003, 0.009, 0.0045, true),
      param('meridianGlow', 'Meridian glow', 0, 1, 0.7, false),
      param('starTips', 'Star tips', 0, 1, 0.7, false),
    ],
    fragmentSource: CATHEDRAL_ASTROLABE_SOURCE,
    tags: ['geometry', 'astrolabe', 'celestial', 'ornate', 'sacred', 'multicolor', 'kinetic'],
  },
] satisfies LookManifest[]);
