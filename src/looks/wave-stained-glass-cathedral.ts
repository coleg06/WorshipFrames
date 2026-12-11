// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Wave 9A: Cathedral stained glass and sacred light, IDs 141-155.
 *
 * Jewel-coloured light streaming through leaded glass, tracery, rose windows
 * and vaulted panes. Every Look is original procedural work by Beam Networks.
 *
 * Colour roles. The palette is painted by role, never through one flat ramp:
 *   u_pal[0]  deep stone, lead and night ground (pinned to Oklab L <= 0.12);
 *   u_pal[1]  first jewel glass and its light;
 *   u_pal[2]  second jewel glass and its light;
 *   u_pal[3]  sunbeam cores, bevel glints and dust sparkle.
 * Each stop keeps its own Oklab hue while its lightness is set per feature,
 * so the four colours stay distinct in every palette.
 *
 * Loop contract. Motion reads only engine loop uniforms:
 *   - O motion: u_osc * u_theta (whole harmonics);
 *   - W motion: u_wind * u_theta (whole windings, symmetric patterns turn by
 *     whole symmetry steps);
 *   - E motion: stdlib anchored-torus noise (pnoise / pfbm) at radius u_R.
 * At speed 0 the renderer pins the phase, winding, harmonic and radius to 0,
 * so the frame is an exact still. Phase 1 is the same frame as phase 0.
 *
 * Lyric room. A shared C1 soft-knee Oklab shoulder caps lightness at 0.50 in
 * the middle of the picture (0.80 at the top and bottom edges) without hard
 * clipping. Glass bodies sit at deep jewel lightness; only light cores, bevels
 * and motes rise above that. Lead and feature widths never fall below whole
 * output pixels (wider when camera-safe) or 1.25 render pixels.
 */

import type { LookFamily, LookManifest, LoopChannel, ParamSpec } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/** Shared stained-glass kit. `P_` becomes a per-Look `sg<ID>_` prefix. */
const GLASS_KIT = glsl`
  float P_o() { return u_osc * u_theta; }
  float P_w() { return u_wind * u_theta; }
  vec2 P_view() { return u_resolution / min(u_resolution.x, u_resolution.y); }
  float P_rpx() { return 1.0 / max(min(u_resolution.x, u_resolution.y), 1.0); }
  // Smallest safe feature: whole output pixels (x1.5 camera-safe), >= 1.25 render px.
  float P_aa(float outPx) {
    float unit = 1.0 / max(u_pxScale * min(u_resolution.x, u_resolution.y), 1.0);
    return max(outPx * unit * mix(1.0, 1.5, u_cameraSafe), 1.25 * P_rpx());
  }
  float P_angle(vec2 p) { return abs(p.x) + abs(p.y) < 1e-6 ? 0.0 : atan(p.y, p.x); }
  float P_fbm(vec2 p, int octaves, vec2 seed) { return pfbm(p, u_theta, u_R, octaves, 1.1, seed); }
  float P_noise(vec2 p, vec2 seed) { return pnoise(p, u_theta, u_R, seed); }
  vec3 P_lab(int i) { return linearToOklab(max(u_pal[i], vec3(0.0))); }
  // Re-light a stop to Oklab lightness L, keeping its hue. Chroma follows the
  // lightness change with a gentle exponent so deep glass stays saturated.
  vec3 P_at(vec3 lab, float L, float sat) {
    float k = min(pow(clamp(L / max(lab.x, 0.02), 0.0, 8.0), 0.6), 1.5);
    return max(oklabToLinear(vec3(max(L, 0.0), lab.yz * (k * sat))), vec3(0.0));
  }
  // h = 0: first jewel (u_pal[1]); h = 1: second jewel (u_pal[2]). When the two
  // stops share nearly one hue, each is turned a little away from the other
  // (to at least ~52 degrees apart) so the glass always reads as two jewels.
  // Neutral stops (Silver, monochrome) are left exactly as they are.
  vec3 P_jewel(float h, float L) {
    vec3 a = P_lab(1), b = P_lab(2);
    float ca = length(a.yz), cb = length(b.yz);
    if (ca > 0.025 && cb > 0.025) {
      float ha = atan(a.z, a.y), hb = atan(b.z, b.y);
      float dh = hb - ha;
      dh -= TAU * floor((dh + PI) / TAU);
      float push = 0.5 * max(0.9 - abs(dh), 0.0);
      float sg = dh >= 0.0 ? 1.0 : -1.0;
      ha -= sg * push; hb += sg * push;
      a.yz = ca * vec2(cos(ha), sin(ha));
      b.yz = cb * vec2(cos(hb), sin(hb));
    }
    return P_at(mix(a, b, clamp(h, 0.0, 1.0)), L, 1.0);
  }
  vec3 P_sun(float L) { return P_at(P_lab(3), L, 1.0); }
  vec3 P_stone(float L) { return P_at(P_lab(0), min(L, 0.12), 0.8); }
  // Mostly one jewel or the other, with a little per-pane variation.
  float P_pick(float h) { return step(0.5, h) * 0.86 + 0.14 * fract(h * 7.31); }
  // 1 on a line of half-width w (distance d), antialiased by one output pixel.
  float P_edge(float d, float w) { float a = P_aa(1.0); return 1.0 - smoothstep(w, w + a, d); }
  float P_lw(float outPx) { return 0.5 * P_aa(outPx); }
  // Volumetric shaft: x = body, y = signed across in [-1, 1], z = distance along.
  vec3 P_shaft(vec2 p, vec2 src, vec2 dir, float w0, float spread) {
    vec2 d = p - src;
    float along = dot(d, dir);
    float across = dot(d, vec2(-dir.y, dir.x));
    float w = w0 + spread * max(along, 0.0);
    float s = across / w;
    float body = (1.0 - smoothstep(0.45, 1.0, abs(s))) * smoothstep(-0.02, 0.05, along);
    return vec3(body, clamp(s, -1.0, 1.0), along);
  }
  // Specular dust: one mote per occupied cell on a closed orbit, twinkling once per loop.
  float P_motes(vec2 p, float cell, float density, float seed) {
    vec2 g = p / cell, id = floor(g), f = fract(g) - 0.5;
    float h = hash12(id + vec2(seed, 3.0 * seed + 1.0));
    if (h > density) return 0.0;
    float h2 = hash12(id + vec2(11.0, seed)), h3 = hash12(id + vec2(seed, 29.0));
    float a = P_o() + TAU * h2;
    vec2 c = 0.2 * vec2(cos(a), sin(a)) + 0.16 * (vec2(h3, fract(h3 * 7.13)) - 0.5);
    float r = max(P_aa(1.4), 0.0035) / cell;
    vec2 e = f - c;
    float tw = 0.55 + 0.45 * cos(P_o() + TAU * h3);
    return tw * exp(-dot(e, e) / (r * r));
  }
  // Voronoi glass cells: x = distance to the nearest lead, y = cell hash, zw = cell site.
  vec4 P_voro(vec2 p, float jitter, float seed) {
    vec2 n = floor(p), f = fract(p);
    vec2 mg = vec2(0.0), mr = vec2(0.0);
    float md = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + 0.5 + jitter * (hash22(n + g + seed) - 0.5) - f;
      float d = dot(r, r);
      if (d < md) { md = d; mr = r; mg = g; }
    }
    md = 8.0;
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
      vec2 g = mg + vec2(float(i), float(j));
      vec2 r = g + 0.5 + jitter * (hash22(n + g + seed) - 0.5) - f;
      vec2 dr = r - mr;
      if (dot(dr, dr) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(dr)));
    }
    return vec4(md, hash12(n + mg + seed + 0.5), p + mr);
  }
  // Pointed (Gothic) arch of half-width w, springing at height ys, arc radius rho >= w.
  float P_arch(vec2 p, float w, float ys, float rho) {
    if (p.y < ys) return abs(p.x) - w;
    float c = rho - w;
    return max(length(p - vec2(c, ys)), length(p - vec2(-c, ys))) - rho;
  }
  // Lyric-room shoulder: C1 soft knee on Oklab L, 0.50 mid-frame, 0.80 at the edges.
  vec3 P_out(vec3 c, vec2 fn) {
    vec3 lab = linearToOklab(max(c, vec3(0.0)));
    float edge = smoothstep(0.30, 0.46, abs(fn.y - 0.5));
    float ceil0 = mix(0.50, 0.80, edge);
    float knee = 0.62 * ceil0;
    float x = max(lab.x, 0.0);
    float L = x < knee ? x : knee + (ceil0 - knee) * (1.0 - exp(-(x - knee) / (ceil0 - knee)));
    lab *= L / max(x, 0.00001);
    return max(oklabToLinear(lab), vec3(0.0));
  }
`;

function glassSource(id: number, body: string): string {
  return (GLASS_KIT + body).replace(/\bP_/g, `sg${id}_`);
}

// 141 - Lancet Sunbeams. Tall lancets throw striped jewel shafts through dust.
const LANCET_SUNBEAMS = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    float n = clamp(floor(view.x / mix(0.62, 0.34, u_complexity) + 0.5), 2.0, 14.0);
    float pitch = view.x / n;
    float hw = min(0.046, 0.2 * pitch);
    float top = 0.5 * view.y - 0.05;
    float wh = min(0.40, 0.40 * view.y);
    float yb = top - wh;
    float spring = top - 1.732 * hw;
    vec3 col = P_stone(0.065 + 0.02 * P_fbm(uv * vec2(3.0, 8.0), 2, u_seed.zw));
    vec3 beams = vec3(0.0);
    float lit = 0.0;
    for (int i = 0; i < 14; i++) {
      float fi = float(i);
      if (fi >= n) break;
      float cx = (fi + 0.5) * pitch - 0.5 * view.x;
      float a = u_p.y + 0.07 * sin(o + 2.4 * fi + u_seed.x);
      vec3 sh = P_shaft(uv, vec2(cx, yb + 0.3 * wh), vec2(sin(a), -cos(a)), 0.95 * hw, 0.19);
      if (sh.x <= 0.0) continue;
      float hb = hash12(vec2(fi, step(0.0, sh.y)) + floor(u_seed.xy));
      float striate = 0.75 + 0.25 * cos(14.0 * sh.z - o + TAU * hb);
      float k = sh.x * exp(-0.75 * max(sh.z, 0.0)) * striate;
      beams += P_jewel(mod(fi + step(0.0, sh.y), 2.0) * 0.86 + 0.14 * hb, 0.31) * k;
      beams += P_sun(0.34) * (k * 0.45 * exp(-sh.y * sh.y * 9.0));
      lit += k;
    }
    float haze = max(1.0 + u_p.w * 1.5 * P_fbm(uv * 2.2, 2, u_seed.xy), 0.1);
    col += beams * u_p.x * haze;
    float m = P_motes(uv, 0.09, 0.2 + 0.7 * u_p.z, 3.0);
    col += P_sun(0.85) * (m * min(lit * u_p.x * haze, 1.0) * 1.4);
    // The lancets themselves: leaded panes, centre mullion when busy.
    float fi = clamp(floor((uv.x + 0.5 * view.x) / pitch), 0.0, n - 1.0);
    vec2 q = vec2(uv.x - ((fi + 0.5) * pitch - 0.5 * view.x), uv.y);
    float dWin = max(P_arch(q, hw, spring, 2.0 * hw), yb - q.y);
    float inside = 1.0 - smoothstep(-P_aa(1.0), 0.0, dWin);
    float rows = floor(mix(3.0, 7.0, u_complexity));
    float rf = (q.y - yb) / wh * rows;
    float hp = hash12(vec2(2.0 * fi + step(0.0, q.x), floor(rf)) + floor(u_seed.zw));
    float lw = P_lw(1.0) + 0.002;
    float dl = min(min(fract(rf), 1.0 - fract(rf)) * wh / rows, abs(q.x) + step(u_complexity, 0.45));
    float lead = max(P_edge(dl, lw), P_edge(abs(dWin), 1.6 * lw));
    float glow = 0.82 + 0.18 * cos(o + TAU * hp + 7.0 * q.y);
    vec3 glass = P_jewel(P_pick(hp), (0.34 + 0.10 * hp) * glow * mix(0.85, 1.1, u_p.x - 0.5));
    glass += P_sun(0.5) * (0.6 * smoothstep(0.75, 1.0, hp) * glow);
    col = mix(col, mix(glass, P_stone(0.02), lead), inside);
    return P_out(col, fn);
  }
`;

// 142 - Rose Caustics. A rose window throws rippling two-jewel caustics below.
const ROSE_CAUSTICS = glsl`
  float P_cline(float n, float w) {
    float ww = max(w, 1.2 * fwidth(n));
    return exp(-(n * n) / (ww * ww)) * (w / ww);
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    float Rw = u_p.y * min(0.30, 0.27 * view.y);
    vec2 C = vec2(0.0, 0.5 * view.y - Rw - 0.04);
    vec2 p = uv - C;
    float r = length(p) / Rw;
    float a = P_angle(p);
    vec3 col = P_stone(0.06 + 0.015 * P_fbm(uv * 4.0, 2, u_seed.zw));
    // Caustic floor: two drifting light nets, one per jewel, crossings in sunlight.
    float below = smoothstep(C.y - 0.6 * Rw, C.y - 1.6 * Rw, uv.y);
    vec2 q = vec2(uv.x, (uv.y - C.y) * 1.5) * u_p.z;
    vec2 drift = 0.35 * vec2(cos(o), sin(o));
    vec2 warp = 0.12 * vec2(P_noise(q * 0.9 + 9.0, u_seed.yx), P_noise(q * 0.9 + 3.0, u_seed.wz));
    float n1 = P_noise(q * 2.6 + warp + drift, u_seed.xy);
    float n2 = P_noise(q * 3.3 - warp - drift.yx + 4.1, u_seed.zw + 7.0);
    float w = mix(0.034, 0.024, u_complexity);
    float c1 = P_cline(n1, w), c2 = P_cline(n2, 0.9 * w) * mix(0.55, 1.0, u_complexity);
    float pool = below * exp(-pow(uv.x / (0.5 * view.x + 0.2), 2.0) * 1.2);
    col += (P_jewel(0.0, 0.50) * c1 + P_jewel(1.0, 0.50) * c2) * pool * u_p.x;
    col += P_sun(0.85) * (c1 * c2 * pool * u_p.x * 2.0);
    col += mix(P_jewel(0.0, 0.15), P_jewel(1.0, 0.15), 0.5 + 0.5 * cos(2.0 * a + o)) * pool * 0.5 * u_p.w;
    // Rose window: hub, petals and outer lights, leaded.
    float N = 2.0 * floor(mix(5.0, 9.0, u_complexity) + 0.5);
    float zone = r < 0.24 ? 0.0 : (r < 0.62 ? 1.0 : 2.0);
    float seg = zone < 1.5 ? N : 2.0 * N;
    float s = (a + PI) * seg / TAU;
    float cell = mod(floor(s), seg);
    float lw = P_lw(1.0) + 0.0025;
    float dRad = (0.5 - abs(fract(s) - 0.5)) * TAU / seg * r * Rw;
    float dRing = min(min(abs(r - 0.24), abs(r - 0.62)), abs(r - 1.0)) * Rw;
    float lead = P_edge(zone < 0.5 ? dRing : min(dRad, dRing), lw);
    float inside = 1.0 - smoothstep(1.0, 1.0 + P_aa(1.0) / Rw, r);
    float parity = mod(cell + zone, 2.0);
    float hc = hash12(vec2(cell, zone) + floor(u_seed.xy));
    float shimmer = 0.78 + 0.22 * cos(o + 2.0 * a + 3.0 * r);
    vec3 glass = zone < 0.5 ? P_sun(0.62) * shimmer
                            : P_jewel(abs(parity - 0.12 * hc), (0.30 + 0.06 * hc) * shimmer);
    col = mix(col, mix(glass, P_stone(0.025), lead), inside);
    return P_out(col, fn);
  }
`;

// 143 - Clerestory Shafts. Parallel diagonal beams alternate jewel one and two.
const CLERESTORY_SHAFTS = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    float ang = u_p.y;
    vec2 dir = vec2(sin(ang), -cos(ang));
    vec2 nrm = vec2(-dir.y, dir.x);
    float pitch = mix(0.42, 0.24, u_complexity);
    float top = 0.5 * view.y;
    float u = dot(uv - vec2(0.0, top), nrm) / pitch;
    float idx = floor(u + 0.5);
    float s = u - idx;
    float along = (top - uv.y) / cos(ang);
    float bw = 0.5 * u_p.z;
    float body = 1.0 - smoothstep(bw * 0.55, bw, abs(s));
    float breathe = 0.7 + 0.3 * cos(o - 1.3 * idx);
    float haze = max(1.0 + 0.7 * P_fbm(vec2(dot(uv, nrm) * 3.0, dot(uv, dir) * 0.8), 3, u_seed.xy), 0.1);
    float fall = exp(-0.55 * along);
    float parity = mod(idx, 2.0);
    vec3 col = P_stone(0.06 + 0.015 * P_fbm(uv * 5.0, 2, u_seed.zw));
    float k = body * breathe * haze * fall * u_p.x;
    col += P_jewel(parity, 0.27) * k;
    col += P_sun(0.45) * (k * 0.35 * exp(-pow(s / (0.18 * bw + 0.01), 2.0)));
    // Clerestory windows: round-headed openings where each beam enters.
    float yw = top - 0.085;
    float uw = dot(vec2(uv.x, yw) - vec2(0.0, top), nrm) / pitch;
    float wi = floor(uw + 0.5);
    vec2 wq = vec2((uw - wi) * pitch / max(nrm.x, 0.2), uv.y - yw);
    float hw = 0.5 * bw * pitch / max(nrm.x, 0.2);
    float dWin = wq.y < 0.0 ? max(abs(wq.x) - hw, -wq.y - 0.06) : length(wq) - hw;
    float win = 1.0 - smoothstep(-P_aa(1.0), 0.0, dWin);
    float lw = P_lw(1.0) + 0.0015;
    float lead = max(P_edge(abs(dWin), lw), P_edge(abs(wq.x), lw) * step(0.5, u_complexity));
    vec3 glass = P_jewel(mod(wi, 2.0), 0.42 * (0.8 + 0.2 * cos(o - 1.3 * wi)));
    col = mix(col, mix(glass, P_stone(0.02), lead), win);
    // Golden dust glints adrift in the beams.
    float m = P_motes(uv, 0.08, 0.25 + 0.5 * u_complexity, 5.0);
    col += P_sun(0.85) * (m * min(k * 3.0, 1.0) * u_p.w * 1.5);
    return P_out(col, fn);
  }
`;

// 144 - Tiffany Ribbon Glass. Leaded art-nouveau ribbons with a travelling opalescent glow.
const TIFFANY_RIBBONS = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    // Quiet background quarries of smoky glass.
    vec4 vb = P_voro(uv * 2.4 + u_seed.xy, 0.8, 3.0);
    float bl = P_lw(1.0) * 2.4;
    vec3 col = mix(P_stone(0.03), P_jewel(P_pick(vb.y), 0.10 + 0.03 * vb.y), smoothstep(bl, bl + 0.02, vb.x));
    float n = floor(mix(3.0, 6.0, u_complexity) + 0.5);
    for (int k = 0; k < 6; k++) {
      float fk = float(k);
      if (fk >= n) break;
      float hk = hash12(vec2(fk, 5.0 + floor(u_p.w * 7.99)) + floor(u_seed.zw));
      float freq = (1.6 + 1.6 * hk) * u_p.y;
      float ph = TAU * hk + u_seed.x;
      float base = ((fk + 0.5) / n - 0.5) * view.y * 0.86;
      float amp = 0.11 + 0.06 * hk;
      float yc = base + amp * sin(freq * uv.x + ph) + 0.4 * amp * sin(2.3 * freq * uv.x + 1.7 * ph);
      float slope = amp * freq * cos(freq * uv.x + ph) + 0.92 * amp * freq * cos(2.3 * freq * uv.x + 1.7 * ph);
      float d = (uv.y - yc) / sqrt(1.0 + slope * slope);
      float hwk = (0.045 + 0.02 * sin(1.3 * freq * uv.x + 2.0 * ph)) * u_p.z * mix(1.0, 0.72, u_complexity);
      if (abs(d) > hwk + 0.02) continue;
      float t = d / hwk;
      float inside = 1.0 - smoothstep(1.0 - P_aa(1.0) / hwk, 1.0, abs(t));
      float lw = P_lw(1.0) + 0.002;
      float seg = (uv.x + 0.6 * d) * (2.2 + 2.0 * u_complexity) + hk * 3.0;
      float lead = max(P_edge(abs(abs(d) - hwk), lw), P_edge(min(fract(seg), 1.0 - fract(seg)) * 0.4, lw));
      float jewel = mod(fk, 2.0);
      float opal = 0.5 + 0.5 * P_fbm(vec2(uv.x * 3.0, t) + fk * 5.0, 2, u_seed.xy);
      float sweep = pow(0.5 + 0.5 * cos(3.6 * uv.x - o + TAU * hk), 5.0);
      float L = (0.14 + 0.06 * (1.0 - t * t) + 0.05 * opal) * mix(0.8, 1.2, u_p.x) + 0.30 * sweep * u_p.x * (1.0 - 0.5 * t * t);
      vec3 glass = P_jewel(abs(jewel - 0.25 * t * t), L);
      glass += P_sun(0.6) * (sweep * opal * 0.35 * u_p.x * (1.0 - t * t));
      col = mix(col, mix(glass, P_stone(0.02), lead), inside);
    }
    return P_out(col, fn);
  }
`;

// 145 - Transept Glow. Vaulted bays; windows breathe between cool and warm jewel light.
const TRANSEPT_GLOW = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    float nb = max(1.0, floor(view.x / mix(1.0, 0.62, u_complexity) + 0.5));
    float bayW = view.x / nb;
    float bi = clamp(floor((uv.x + 0.5 * view.x) / bayW), 0.0, nb - 1.0);
    float xl = uv.x - ((bi + 0.5) * bayW - 0.5 * view.x);
    float hb = 0.5 * bayW;
    float floorY = -0.5 * view.y + 0.14 * view.y;
    // Harmonic light: a cool/warm wave and its second harmonic, phased per bay.
    float hBay = TAU * hash12(vec2(bi, 3.0) + floor(u_seed.zw));
    float w1 = cos(o - 4.2 * uv.x - 2.0 * uv.y + hBay);
    float w2 = cos(2.0 * o - 5.3 * uv.x + 1.0 + hBay);
    float warm = clamp(0.5 + 0.38 * w1 + 0.12 * w2, 0.0, 1.0);
    float breath = 0.78 + 0.22 * cos(o - 3.4 * uv.y + hBay);
    vec3 col = P_stone(0.055 + 0.02 * P_fbm(uv * 4.0, 2, u_seed.zw));
    // Floor pools of coloured light under each window.
    vec2 fp = vec2(xl / (0.75 * hb), (uv.y - floorY) / 0.06);
    float pool = exp(-dot(fp, fp)) * u_p.x;
    col += P_jewel(warm, 0.38) * pool * breath * 0.9;
    // Window: a tall pointed light with a leaded pane grid.
    float ww = min(0.36 * hb, 0.19) * u_p.y;
    float wy0 = -0.20 * view.y, wTop = 0.31 * view.y;
    float spring = wTop - 1.6 * ww * 1.2;
    vec2 q = vec2(xl, uv.y);
    // Light falling from the window to its pool, carrying the same harmonic colour.
    vec3 sh = P_shaft(q, vec2(0.0, wy0 + 0.06), vec2(0.0, -1.0), 0.9 * ww, 0.35);
    float shaftK = sh.x * smoothstep(floorY - 0.06, floorY + 0.05, uv.y) * (0.75 + 0.25 * cos(9.0 * sh.z - o + hBay));
    col += P_jewel(warm, 0.30) * (shaftK * breath * 0.55 * u_p.x);
    float dWin = max(P_arch(q, ww, spring, 1.6 * ww), wy0 - q.y);
    float win = 1.0 - smoothstep(-P_aa(1.0), 0.0, dWin);
    float cols = floor(mix(2.0, 4.0, u_complexity));
    vec2 g = vec2((q.x + ww) / (2.0 * ww) * cols, (q.y - wy0) / (0.09 + 0.03 * (1.0 - u_complexity)));
    vec2 gf = min(fract(g), 1.0 - fract(g)) * vec2(2.0 * ww / cols, 0.09);
    float lw = P_lw(1.0) + 0.002;
    float lead = max(P_edge(min(gf.x, gf.y), lw), P_edge(abs(dWin), 1.6 * lw));
    float hp = hash12(floor(g) + vec2(bi * 13.0, 0.0) + floor(u_seed.xy));
    float h = clamp(mix(warm, 1.0 - warm, 0.3 * hp), 0.0, 1.0);
    vec3 glass = P_jewel(h, (0.38 + 0.10 * hp) * breath * mix(0.8, 1.2, u_p.x - 0.4));
    glass += P_sun(0.6) * (0.6 * smoothstep(0.8, 1.0, hp) * breath);
    col = mix(col, mix(glass, P_stone(0.02), lead), win);
    // Vault ribs: transverse arch and crossing diagonals, rim-lit by the glass.
    float top = 0.5 * view.y;
    float vy = top - 0.75 * hb * u_p.z;
    float arch = abs(length(vec2(xl, max(uv.y - vy, 0.0) * 1.4)) - hb * 0.98);
    float diagA = abs((top - uv.y) - (hb - abs(xl)) * 0.75 * u_p.z) / 1.25;
    float rib = min(arch, uv.y > vy ? diagA : 1.0);
    float ribW = 0.008 + P_lw(1.5);
    col = mix(col, P_stone(0.09), P_edge(rib, ribW) * step(vy - 0.02, uv.y));
    col += P_jewel(warm, 0.34) * (P_edge(abs(rib - ribW * 1.6), P_lw(1.0)) * step(vy, uv.y) * 0.6 * u_p.w);
    // Piers between bays.
    float pier = P_edge(abs(abs(xl) - hb), 0.025);
    col = mix(col, P_stone(0.035), pier);
    return P_out(col, fn);
  }
`;

// 146 - Faceted Medallion. Jewelled octagons turn slowly; bevels catch a circling light.
const FACETED_MEDALLION = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float o = P_o();
    float per = mix(1.0, 1.9, u_complexity) * u_p.y;
    vec2 g = uv * per + 0.5;
    vec2 cell = floor(g);
    vec2 p = (fract(g) - 0.5) / per;
    float S = 1.0 / per;
    float N = u_complexity > 0.5 ? 16.0 : 8.0;
    float rot = P_w() * 2.0 / N * (mod(cell.x + cell.y, 2.0) < 0.5 ? 1.0 : -1.0);
    float a = P_angle(p) + rot;
    float r = length(p);
    // Octagon distance.
    float sec = TAU / 8.0;
    float oa = mod(a + 0.5 * sec, sec) - 0.5 * sec;
    float rOct = r * cos(oa);
    float Ro = 0.43 * S, Ri = 0.27 * S, Rc = 0.09 * S;
    vec3 col = P_stone(0.05 + 0.015 * P_fbm(uv * 5.0, 2, u_seed.zw));
    // Lozenges between medallions.
    vec2 c4 = abs(abs(p) - 0.5 * S);
    float loz = c4.x + c4.y - 0.12 * S;
    col = mix(col, P_jewel(0.5, 0.12), (1.0 - smoothstep(-P_aa(1.0), 0.0, loz)) * 0.8);
    float inside = 1.0 - smoothstep(Ro - P_aa(1.0), Ro, rOct);
    float wseg = TAU / N;
    float fa = a + (r < Ri ? 0.5 * wseg : 0.0);
    float k = floor(fa / wseg);
    float local = fa - (k + 0.5) * wseg;
    float jewel = mod(k, 2.0);
    float lw = P_lw(1.0) + 0.0022;
    float dSeg = (0.5 * wseg - abs(local)) * r;
    float dRing = min(abs(rOct - Ro), min(abs(r - Ri), abs(r - Rc)));
    float lead = P_edge(min(r < Rc ? 1.0 : dSeg, dRing), lw);
    // Bevel: each facet is tilted toward its own angle; light circles once per loop.
    float facetAng = (k + 0.5) * wseg - rot;
    float lightAng = P_w() + u_seed.x + TAU * hash12(cell + 0.5);
    float facing = max(cos(facetAng - lightAng), 0.0);
    float bevelZone = 1.0 - smoothstep(0.0, mix(0.018, 0.03, u_p.z) * S * 2.0, min(dSeg, dRing));
    float glint = pow(facing, 6.0) * bevelZone * u_p.x;
    float L = (0.20 + 0.06 * (r / Ro)) * (0.85 + 0.3 * facing) * u_p.x;
    vec3 glass = r < Rc ? P_sun(0.55 + 0.1 * facing) : P_jewel(r < Ri ? 1.0 - jewel : jewel, L);
    glass += P_sun(0.75) * glint;
    col = mix(col, mix(glass, P_stone(0.02), lead), inside);
    float halo = exp(-pow((rOct - Ro) / (0.05 * S), 2.0)) * (1.0 - inside) * u_p.w;
    col += P_jewel(0.5 + 0.5 * cos(2.0 * P_angle(p) + P_w()), 0.18) * halo;
    return P_out(col, fn);
  }
`;

// 147 - Abbey Window Drift. Diamond panes in arched lights; clouds pass the sun.
const ABBEY_WINDOW_DRIFT = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    float nl = max(2.0, floor(view.x / mix(0.62, 0.42, u_complexity) + 0.5));
    float pitch = view.x / nl;
    float li = clamp(floor((uv.x + 0.5 * view.x) / pitch), 0.0, nl - 1.0);
    vec2 q = vec2(uv.x - ((li + 0.5) * pitch - 0.5 * view.x), uv.y);
    float hw = 0.36 * pitch;
    float top = 0.5 * view.y - 0.05, bot = -0.5 * view.y + 0.08;
    float spring = top - 1.5 * hw * 1.1;
    float dWin = max(P_arch(q, hw, spring, 1.5 * hw), bot - q.y);
    float win = 1.0 - smoothstep(-P_aa(1.0), 0.0, dWin);
    // Sky behind the glass: a sun drifting on a slow loop, veiled by clouds.
    vec2 sun = vec2(0.0, 0.12 * view.y) + 0.17 * vec2(cos(o + u_seed.x), sin(o + u_seed.x));
    float sunG = exp(-length(uv - sun) * 2.6 / u_p.y);
    vec2 drift = 0.45 * vec2(cos(o), sin(o));
    float cloud = smoothstep(-0.2, 0.4, P_fbm(uv * 1.4 + drift, 4, u_seed.xy));
    float back = (0.16 + 0.84 * sunG) * (1.0 - 0.75 * cloud * u_p.z);
    // Diamond quarries, two jewel washes and a clear border.
    float dsz = mix(0.11, 0.07, u_complexity);
    vec2 d = vec2(q.x / 0.62 + q.y, q.x / 0.62 - q.y) / dsz;
    vec2 df = min(fract(d), 1.0 - fract(d)) * dsz * 0.53;
    float hq = hash12(floor(d) + vec2(li * 17.0, 0.0) + floor(u_seed.zw));
    float border = smoothstep(-0.045, -0.04, dWin);
    float lw = P_lw(1.0) + 0.0018;
    float lead = max(P_edge(min(df.x, df.y), lw) * (1.0 - border), P_edge(abs(dWin + 0.04), lw));
    lead = max(lead, P_edge(abs(dWin), 1.6 * lw));
    float wash = 0.5 + 0.5 * cos(5.0 * q.y + 3.0 * uv.x - o + TAU * hq);
    float h = border > 0.5 ? 1.0 - step(0.5, hash12(vec2(li, 9.0))) : clamp(mix(P_pick(hq), wash, 0.3), 0.0, 1.0);
    vec3 glass = P_jewel(h, 0.09 + 0.42 * back * u_p.x + 0.05 * hq);
    glass += P_sun(0.75) * (pow(sunG, 2.5) * (1.0 - 0.8 * cloud) * u_p.x * 0.9);
    vec3 col = P_stone(0.05 + 0.02 * P_fbm(uv * 5.0, 2, u_seed.zw));
    col = mix(col, mix(glass, P_stone(0.02), lead), win);
    // Thin light spilling onto the mullions.
    col += P_jewel(wash, 0.12) * (P_edge(abs(dWin), 0.02) * (1.0 - win) * back * u_p.w);
    return P_out(col, fn);
  }
`;

// 148 - Chancel Prism Arch. Receding pointed arches with prismatic, dispersed rims.
const CHANCEL_PRISM_ARCH = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    vec2 V = vec2(0.0, -0.10 * view.y);
    float n = floor(mix(3.0, 5.0, u_complexity) + 0.5);
    float W0 = min(0.44 * view.x, 0.50 * view.y);
    vec3 col = P_stone(0.03);
    float inner = -1.0;
    float rimLW = P_lw(1.0) + 0.001;
    for (int k = 0; k < 6; k++) {
      float fk = float(k);
      if (fk >= n) break;
      float s = pow(0.76, fk);
      vec2 p = (uv - V) / s + V;
      float d = P_arch(p, W0, 0.06 * view.y, W0 * u_p.z) * s;
      if (d > 0.0) break;
      inner = fk;
      // Stone order of this arch, a moulding that darkens into its reveal.
      float e = -d;
      float shade = 0.045 + 0.025 * exp(-e / 0.03) + 0.01 * P_fbm(p * 6.0, 2, u_seed.zw);
      col = P_stone(shade);
      // Dispersed rim: jewel one, sunlight, jewel two, spread like a prism.
      float sArc = p.y + abs(p.x);
      float travel = 0.5 + 0.5 * cos(o - 4.0 * sArc - 1.7 * fk);
      float disp = 2.2 * rimLW + P_aa(1.0) + 0.012 * u_p.y * (0.5 + 0.5 * travel);
      float amp = (0.1 + 0.9 * pow(travel, 4.0)) * u_p.x * pow(0.85, fk);
      col += P_jewel(0.0, 0.46) * (P_edge(abs(e - disp), rimLW) * amp);
      col += P_sun(0.66) * (P_edge(abs(e - 2.0 * disp), rimLW) * amp * travel);
      col += P_jewel(1.0, 0.46) * (P_edge(abs(e - 3.0 * disp), rimLW) * amp);
    }
    // Chancel glow beyond the innermost arch.
    vec2 gq = (uv - V) * vec2(1.0, 0.7);
    float glow = exp(-dot(gq, gq) * 14.0) * u_p.w * step(n - 1.0, inner);
    col += (P_jewel(0.5 + 0.5 * cos(o + 3.0 * uv.x), 0.18) + P_sun(0.12)) * glow * 0.55;
    return P_out(col, fn);
  }
`;

// 149 - Leadlight Mosaic. Irregular cells light up in slow travelling waves.
const LEADLIGHT_MOSAIC = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float o = P_o();
    float sc = mix(4.2, 7.5, u_complexity) / u_p.y;
    vec4 v = P_voro(uv * sc + u_seed.xy, 0.9, 7.0);
    vec2 site = (v.zw - u_seed.xy) / sc;
    float lw = (P_lw(1.0) + 0.0025) * sc;
    float lead = P_edge(v.x, lw);
    vec2 dirA = vec2(0.8, 0.6), dirB = vec2(-0.5, 0.87);
    // Two harmonic waves cross the window; each cell keeps its own small lag.
    float wave = 0.5 + 0.5 * cos(o - 6.5 * dot(site, dirA) + 2.2 * v.y);
    float wave2 = 0.5 + 0.5 * cos(o + 5.0 * dot(site, dirB) + TAU * fract(v.y * 5.3));
    float lit = pow(wave, 10.0) * u_p.x;
    float jewel = P_pick(v.y);
    float bevel = 1.0 - smoothstep(lw, lw + 0.12, v.x);
    float L = 0.07 + 0.05 * fract(v.y * 13.1) + 0.27 * lit + 0.04 * wave2;
    vec3 glass = P_jewel(mix(jewel, 1.0 - jewel, 0.25 * wave2), L);
    glass += P_sun(0.7) * (pow(wave * wave2, 8.0) * u_p.z * 1.2);
    glass += P_sun(0.5) * (bevel * lit * 0.3 * u_p.w);
    vec3 col = mix(glass, P_stone(0.02), lead);
    return P_out(col, fn);
  }
`;

// 150 - Nave Dust Shafts. Dark nave, pillars, colored shafts from both walls, specular dust.
const NAVE_DUST_SHAFTS = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    vec2 VP = vec2(0.0, 0.04 * view.y);
    float m = floor(mix(3.0, 6.0, u_complexity) + 0.5);
    vec3 col = P_stone(0.04 + 0.012 * P_fbm(uv * 3.0, 2, u_seed.zw));
    vec3 light = vec3(0.0);
    float lit = 0.0;
    for (int j = 0; j < 12; j++) {
      float fj = float(j);
      if (fj >= 2.0 * m) break;
      float side = mod(fj, 2.0) < 0.5 ? -1.0 : 1.0;
      float depth = 1.0 + 0.55 * floor(fj * 0.5);
      float wallX = min(0.55 * view.x, 0.5 * view.x * 0.5 + 0.45);
      vec2 src = VP + (vec2(side * wallX, 0.46 * view.y) - VP) / depth;
      vec2 dst = VP + (vec2(-side * 0.4 * wallX * u_p.y, -0.5 * view.y) - VP) / depth;
      vec2 dir = normalize(dst - src);
      vec3 sh = P_shaft(uv, src, dir, 0.03 / depth, 0.10 / depth);
      if (sh.x <= 0.0) continue;
      float len = length(dst - src);
      float fade = smoothstep(len * 1.05, len * 0.7, sh.z);
      float breathe = 0.7 + 0.3 * cos(o - 2.3 * fj + u_seed.y);
      float k = sh.x * fade * breathe * (0.8 + 0.2 * cos(10.0 * sh.z - o)) / sqrt(depth);
      light += P_jewel(side < 0.0 ? 0.0 : 1.0, 0.27) * k;
      light += P_sun(0.3) * (k * 0.35 * exp(-sh.y * sh.y * 8.0));
      lit += k;
    }
    float haze = max(1.0 + 0.6 * P_fbm(uv * 2.5, 3, u_seed.xy), 0.1);
    col += light * u_p.x * haze;
    float dust = P_motes(uv, 0.075, 0.3 + 0.6 * u_p.z, 9.0);
    col += P_sun(0.9) * (dust * min(lit * u_p.x * 1.5, 1.0) * 1.3);
    // Pillars in perspective, silhouetted against the light.
    float naveX = 0.8 * min(0.55 * view.x, 0.5 * view.x * 0.5 + 0.45);
    for (int j = 0; j < 6; j++) {
      float fj = float(j);
      if (fj >= m) break;
      float depth = 1.25 + 0.55 * fj;
      float px = naveX / depth;
      float pw = 0.05 / depth * u_p.w;
      float d = abs(abs(uv.x - VP.x) - px) - pw;
      float topY = VP.y + (0.5 * view.y + 0.1 - VP.y) / depth;
      float botY = VP.y + (-0.5 * view.y - VP.y) / depth;
      float pil = (1.0 - smoothstep(-P_aa(1.0), 0.0, d)) * step(botY, uv.y) * step(uv.y, topY);
      col = mix(col, P_stone(0.02 + 0.01 * fj), pil);
    }
    return P_out(col, fn);
  }
`;

// 151 - Gothic Tracery Sweep. Quatrefoil and trefoil tracery backlit by shifting glass light.
const GOTHIC_TRACERY_SWEEP = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float o = P_o();
    float per = mix(1.9, 3.2, u_complexity) / u_p.y;
    vec2 g = uv * per + 0.5;
    vec2 cell = floor(g);
    float S = 1.0 / per;
    vec2 q = (fract(g) - 0.5) * S;
    float alt = mod(cell.x + cell.y, 2.0);
    float r = length(q);
    // Foils: quatrefoils and trefoils alternate, each cusped inside a roundel.
    float lobes = alt < 0.5 ? 4.0 : 3.0;
    float a = P_angle(q) - (alt < 0.5 ? 0.25 * PI : 0.5 * PI);
    float la = mod(a + PI / lobes, TAU / lobes) - PI / lobes;
    vec2 lq = r * vec2(cos(la), sin(la));
    float off = alt < 0.5 ? 0.165 * S : 0.17 * S;
    float lr = alt < 0.5 ? 0.135 * S : 0.15 * S;
    float dLobe = length(lq - vec2(off, 0.0)) - lr;
    float dEye = r - 0.06 * S;
    float bar = 0.016 * S + P_lw(1.0);
    float ringR = 0.43 * S;
    float dRing = abs(r - ringR) - 0.028 * S;
    // Glass: inside the foils (jewel light) and the spandrels outside the roundel.
    float aa = P_aa(1.0);
    float foil = 1.0 - smoothstep(-bar - aa, -bar, min(dLobe, dEye));
    float spandrel = smoothstep(0.0, aa, dRing) * step(ringR, r);
    vec2 sq = abs(q) - 0.5 * S;
    float tileBar = min(abs(sq.x), abs(sq.y));
    spandrel *= smoothstep(bar, bar + aa, tileBar);
    // Shifting multi-colour light behind the glass, phased per opening.
    float hc = hash12(cell + floor(u_seed.xy));
    float w1 = 0.5 + 0.5 * cos(o - 4.0 * dot(uv, vec2(0.86, 0.5)) + 1.5 * hc);
    float w2 = 0.5 + 0.5 * cos(o + 3.3 * dot(uv, vec2(-0.3, 0.95)) + 1.3 + TAU * hc);
    float h = clamp(mix(w1, P_pick(hc), 0.35), 0.0, 1.0);
    float centre = exp(-pow(max(dLobe + lr, 0.0) / lr, 2.0));
    float Lf = (0.20 + 0.08 * centre + 0.16 * pow(w2, 3.0)) * u_p.x;
    vec3 foilGlass = P_jewel(h, Lf);
    foilGlass += P_sun(0.7) * (pow(w1 * w2, 4.0) * u_p.z * centre);
    foilGlass = mix(foilGlass, P_sun(0.55 + 0.1 * w2), (1.0 - smoothstep(-aa, 0.0, dEye)) * 0.8);
    vec3 spanGlass = P_jewel(1.0 - h, (0.12 + 0.08 * w2) * u_p.x);
    vec3 col = P_stone(0.045 + 0.02 * P_fbm(uv * 6.0, 2, u_seed.zw));
    // Rim light on the stone edges nearest the glass.
    float rim = P_edge(abs(min(dLobe, dEye) + bar), P_lw(1.0)) * (1.0 - foil);
    col += P_jewel(h, 0.3) * (rim * (0.3 + 0.7 * w2) * u_p.w);
    col = mix(col, spanGlass, spandrel);
    col = mix(col, foilGlass, foil);
    return P_out(col, fn);
  }
`;

// 152 - Amber Apse Rays. A curved colonnade; radial sun-rays stream through multi-stop glass.
const AMBER_APSE_RAYS = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    vec2 F = vec2(0.0, 0.5 * view.y + 0.12);
    float floorY = -0.5 * view.y + 0.12 * view.y;
    float topY = 0.5 * view.y - 0.04;
    float m = floor(mix(5.0, 9.0, u_complexity) + 0.5);
    float Wx = 0.5 * view.x * 0.94;
    // Multi-stop apse glass, filling the bays.
    float vt = clamp((uv.y - floorY) / (topY - floorY), 0.0, 1.0);
    vec3 stop3 = vt < 0.5 ? mix(P_jewel(0.0, 0.13), P_jewel(1.0, 0.17), smoothstep(0.0, 0.5, vt))
                          : mix(P_jewel(1.0, 0.17), P_sun(0.24), smoothstep(0.5, 1.0, vt));
    float glassBand = step(floorY + 0.12 * view.y, uv.y) * step(uv.y, topY - 0.02);
    vec3 col = P_stone(0.045);
    float pane = (0.75 + 0.25 * cos(o - 7.0 * uv.x + 2.0 * uv.y)) * u_p.z;
    col = mix(col, stop3 * pane, glassBand);
    // Radial rays turning one ray-step per loop.
    vec2 d = uv - F;
    float ang = atan(d.x, max(-d.y, 0.001));
    float Nr = floor(mix(9.0, 15.0, u_complexity) + 0.5) * 2.0;
    float ray = pow(0.5 + 0.5 * cos(Nr * ang - P_w() + u_seed.x), mix(8.0, 4.0, u_p.y));
    float fan = exp(-1.6 * ang * ang) * exp(-0.35 * length(d));
    float t = clamp(0.5 + ang * 0.9, 0.0, 1.0);
    vec3 rayCol = t < 0.5 ? mix(P_jewel(0.0, 0.34), P_sun(0.42), t * 2.0) : mix(P_sun(0.42), P_jewel(1.0, 0.34), t * 2.0 - 1.0);
    float haze = max(1.0 + 0.5 * P_fbm(uv * 2.0, 2, u_seed.xy), 0.2);
    col += rayCol * (ray * fan * haze * u_p.x);
    // Columns around the curve, foreshortened toward the sides.
    for (int j = 0; j < 9; j++) {
      float fj = float(j);
      if (fj >= m) break;
      float phi = ((fj + 0.5) / m - 0.5) * PI;
      float x = sin(phi) * Wx;
      float w = 0.028 * (0.35 + 0.65 * cos(phi)) * u_p.w + P_aa(1.0);
      float dc = abs(uv.x - x) - w;
      float colMask = (1.0 - smoothstep(-P_aa(1.0), 0.0, dc)) * step(floorY, uv.y);
      col = mix(col, P_stone(0.025 + 0.03 * smoothstep(w, -w, uv.x - x - 0.4 * w)), colMask);
      // Round arch heads between neighbouring columns.
    }
    float bayW = 2.0 * Wx / m;
    float ai = floor((uv.x + Wx) / bayW);
    float ax = uv.x - (-Wx + (ai + 0.5) * bayW);
    float archY = topY - 0.5 * bayW * 0.9;
    float ad = abs(length(vec2(ax, max(uv.y - archY, 0.0))) - 0.5 * bayW) - 0.012;
    col = mix(col, P_stone(0.03), (1.0 - smoothstep(-P_aa(1.0), 0.0, ad)) * step(archY, uv.y));
    col = mix(col, P_stone(0.02), step(topY, uv.y) * step(uv.y, topY + 0.04));
    // Floor catching the rays.
    float fl = smoothstep(floorY + 0.01, floorY - 0.01, uv.y);
    col = mix(col, P_stone(0.03) + rayCol * (ray * 0.25 * u_p.x * exp(-2.0 * abs(uv.x) / view.x)), fl);
    return P_out(col, fn);
  }
`;

// 153 - Diamond Quarry Glass. Leaded diamond quarries, shifting jewel washes, bevel glints.
const DIAMOND_QUARRY_GLASS = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float o = P_o();
    float dsz = mix(0.19, 0.11, u_complexity) * u_p.y;
    vec2 d = vec2(uv.x / 0.7 + uv.y, uv.x / 0.7 - uv.y) / dsz;
    vec2 id = floor(d);
    vec2 f = fract(d) - 0.5;
    vec2 ef = (0.5 - abs(f)) * dsz * 0.58;
    float lw = P_lw(1.0) + 0.0022;
    float lead = P_edge(min(ef.x, ef.y), lw);
    float hq = hash12(id + floor(u_seed.xy));
    // Two soft jewel washes drifting across the window in opposite loops.
    vec2 dr = 0.5 * vec2(cos(o), sin(o));
    float wa = smoothstep(-0.15, 0.5, P_fbm(uv * 1.6 + dr, 3, u_seed.xy));
    float wb = smoothstep(-0.15, 0.5, P_fbm(uv * 1.6 - dr.yx + 3.7, 3, u_seed.zw));
    float sum = wa + wb + 0.001;
    float h = clamp(wb / sum + 0.15 * (hq - 0.5), 0.0, 1.0);
    float L = (0.09 + 0.05 * hq + 0.25 * max(wa, wb)) * u_p.x;
    vec3 glass = P_jewel(h, L);
    // Bevel glints: the bevelled border faces its nearest edge; the light circles.
    vec2 nrmD = vec2(sign(f.x), sign(f.y));
    vec2 en = abs(f.x) > abs(f.y) ? vec2(nrmD.x, 0.0) : vec2(0.0, nrmD.y);
    vec2 en2 = normalize(vec2(en.x + en.y, en.x - en.y));
    float la = o + u_seed.x + 2.5 * hq;
    vec2 Ld = vec2(cos(la), sin(la));
    float bz = 1.0 - smoothstep(lw, lw + P_aa(1.0) + 0.007 * u_p.z, min(ef.x, ef.y));
    glass += P_sun(0.8) * (pow(max(dot(en2, Ld), 0.0), 24.0) * bz * u_p.x * step(0.45, hq));
    // Twinkles where cames cross.
    vec2 cr = abs(f) - 0.5;
    float tw = pow(0.5 + 0.5 * cos(o + TAU * hq), 12.0) * u_p.w;
    float star = exp(-dot(cr, cr) * dsz * dsz / (P_aa(2.0) * P_aa(2.0)));
    vec3 col = mix(glass, P_stone(0.025), lead);
    col += P_sun(0.85) * (tw * star);
    return P_out(col, fn);
  }
`;

// 154 - Sanctuary Oculus. Overhead oculus; concentric jewel beams ripple out through a coffered dome.
const SANCTUARY_OCULUS = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = P_view();
    float o = P_o();
    vec2 C = vec2(0.0, 0.14 * view.y);
    vec2 p = uv - C;
    float r = length(p);
    float a = P_angle(p);
    float r0 = 0.075 * u_p.y, r1 = 0.15 * u_p.y;
    float lr = log(max(r, 0.001) / r1);
    vec3 col = P_stone(0.04 + 0.015 * P_fbm(uv * 4.0, 2, u_seed.zw));
    // Coffers: radial ribs and log-spaced rings.
    float M = floor(mix(12.0, 24.0, u_complexity) * 0.5 + 0.5) * 2.0;
    float ringStep = mix(0.42, 0.28, u_complexity);
    float rs = lr / ringStep;
    float dRib = (0.5 - abs(fract(a * M / TAU) - 0.5)) * TAU / M * r;
    float dRing = (0.5 - abs(fract(rs) - 0.5)) * ringStep * r;
    float coffer = min(dRib, dRing);
    float ribW = 0.006 + P_lw(1.0);
    col = mix(col, P_stone(0.085), P_edge(coffer, ribW) * step(r1, r));
    // Concentric jewel beams travelling outward.
    float wave = pow(0.5 + 0.5 * cos(TAU * lr / ringStep * 0.5 - o), 6.0);
    float hue = step(0.0, cos(4.0 * a + u_seed.x)) * 0.8 + 0.1 + 0.1 * cos(2.0 * a);
    float fall = exp(-1.4 * max(r - r1, 0.0));
    col += P_jewel(hue, 0.36) * (wave * fall * u_p.x * step(r1, r) * (0.6 + 0.4 * P_edge(coffer, ribW * 2.5)));
    // Radial spokes turning one spoke per loop.
    float spoke = pow(0.5 + 0.5 * cos(M * 0.5 * a - P_w()), 14.0) * fall;
    col += P_jewel(1.0 - hue, 0.3) * (spoke * u_p.z * step(r1, r) * 0.8);
    col += P_sun(0.3) * (spoke * wave * u_p.z * step(r1, r));
    // Oculus: a jewel ring around a sunlit eye.
    float seg = 16.0;
    float sk = floor((a + PI) * seg / TAU);
    float lw = P_lw(1.0) + 0.002;
    float dS = (0.5 - abs(fract((a + PI) * seg / TAU) - 0.5)) * TAU / seg * r;
    float ringGlass = step(r0, r) * step(r, r1);
    float leadO = P_edge(min(min(abs(r - r0), abs(r - r1)), r > r0 ? dS : 1.0), lw);
    vec3 ringCol = P_jewel(mod(sk, 2.0), 0.34 * (0.8 + 0.2 * cos(o + a * 2.0)));
    col = mix(col, ringCol, ringGlass);
    col = mix(col, P_sun(0.62 + 0.04 * cos(o)), 1.0 - smoothstep(r0 - P_aa(1.0), r0, r));
    col = mix(col, P_stone(0.02), leadO * step(r, r1 + lw * 2.0));
    float m = P_motes(uv, 0.085, 0.35 * u_p.w, 13.0);
    col += P_sun(0.8) * (m * (0.25 + wave) * fall);
    return P_out(col, fn);
  }
`;

// 155 - Cathedral Kaleidoscope. 8-fold stained-glass mandala with counter-rotating rings.
const CATHEDRAL_KALEIDOSCOPE = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float o = P_o();
    float r = length(uv);
    float ringW = mix(0.11, 0.075, u_complexity) * u_p.y;
    float ri = floor(r / ringW);
    float u = fract(r / ringW);
    float dir = mod(ri, 2.0) < 0.5 ? 1.0 : -1.0;
    float rot = dir * P_w() * TAU / 8.0 / TAU;
    float seg = TAU / 8.0;
    float a = P_angle(uv) + rot + 0.5 * seg;
    float la = abs(mod(a, seg) - 0.5 * seg);
    float v = la * r;
    float type = mod(ri, 3.0);
    float lw = P_lw(1.0) + 0.002;
    float dShape;
    if (type < 0.5) dShape = abs((u - 0.5) * ringW) + v * 0.75 - 0.32 * ringW;
    else if (type < 1.5) dShape = length(vec2((u - 0.5) * ringW, v - 0.25 * seg * r)) - 0.3 * ringW;
    else dShape = (u - 0.15) * ringW * 0.6 + v - 0.42 * seg * r;
    float dRing = min(u, 1.0 - u) * ringW;
    float dWedge = (0.5 * seg - la) * r;
    float lead = P_edge(min(min(dRing, dWedge), abs(dShape)), lw);
    float inShape = 1.0 - smoothstep(-P_aa(1.0), 0.0, dShape);
    float jewel = mod(ri, 2.0);
    float sweep = pow(0.5 + 0.5 * cos(o - 8.0 * r + 2.0 * la), 4.0);
    float L = (0.15 + 0.05 * u) * u_p.x + 0.16 * sweep * u_p.x * inShape;
    vec3 ground = P_jewel(1.0 - jewel, 0.11 + 0.03 * u);
    vec3 shape = P_jewel(jewel, L);
    vec3 col = mix(ground, shape, inShape);
    float spark = pow(max(cos(8.0 * (P_angle(uv) + rot) - o), 0.0), 10.0) * sweep * inShape;
    col += P_sun(0.75) * (spark * u_p.z * 1.5);
    float eye = 1.0 - smoothstep(0.6 * ringW - P_aa(1.0), 0.6 * ringW, r);
    col = mix(col, P_sun(0.55 + 0.05 * cos(o)), eye * 0.9);
    col = mix(col, P_stone(0.02), lead);
    col *= 1.0 - u_p.w * smoothstep(0.35, 1.1, r) * 0.6;
    return P_out(col, fn);
  }
`;

interface WaveSpec {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly family: LookFamily;
  readonly channels: readonly LoopChannel[];
  readonly nativeRate: number;
  readonly nativeWinding: number;
  readonly nativeOsc: number;
  readonly defaultPaletteId: number;
  readonly params: readonly ParamSpec[];
  readonly source: string;
  readonly tags: readonly string[];
}

function glassLook(spec: WaveSpec): LookManifest {
  return Object.freeze({
    id: spec.id,
    slug: spec.slug,
    name: spec.name,
    family: spec.family,
    version: 1,
    composition: 'field',
    channels: spec.channels,
    nativeRate: spec.nativeRate,
    nativeWinding: spec.nativeWinding,
    nativeOsc: spec.nativeOsc,
    breatheThreshold: 0.15,
    boilThreshold: 2.2,
    bitrateBoost: 1.15,
    defaultPaletteId: spec.defaultPaletteId,
    defaultFinishId: 0,
    tier: 'supporter',
    params: spec.params,
    fragmentSource: glassSource(spec.id, spec.source),
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stained-glass', 'cathedral', 'multicolor', 'sacred-light', ...spec.tags],
  });
}

export const WAVE_STAINED_GLASS_LOOKS: readonly LookManifest[] = Object.freeze([
  glassLook({
    id: 141, slug: 'lancet-sunbeams', name: 'Lancet Sunbeams', family: 'haze',
    channels: ['E', 'O'], nativeRate: 0.12, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 58,
    params: [
      param('light', 'Light', 0.5, 1.5, 1.0, true),
      param('lean', 'Beam lean', -0.7, 0.7, 0.38, true, { unit: 'rad' }),
      param('dust', 'Dust motes', 0, 1, 0.5, false),
      param('haze', 'Haze depth', 0, 1, 0.5, false),
    ],
    source: LANCET_SUNBEAMS, tags: ['lancet', 'god-rays', 'dust'],
  }),
  glassLook({
    id: 142, slug: 'rose-caustics', name: 'Rose Caustics', family: 'pane',
    channels: ['E', 'O'], nativeRate: 0.15, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 46,
    params: [
      param('light', 'Caustic light', 0.5, 1.5, 1.0, true),
      param('rose', 'Rose size', 0.75, 1.2, 1.0, true),
      param('scale', 'Caustic scale', 0.7, 1.6, 1.0, false),
      param('shimmer', 'Floor glow', 0, 1, 0.5, false),
    ],
    source: ROSE_CAUSTICS, tags: ['rose-window', 'caustics'],
  }),
  glassLook({
    id: 143, slug: 'clerestory-shafts', name: 'Clerestory Shafts', family: 'haze',
    channels: ['E', 'O'], nativeRate: 0.12, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 53,
    params: [
      param('light', 'Beam light', 0.5, 1.5, 1.0, true),
      param('angle', 'Beam angle', 0.2, 0.9, 0.55, true, { unit: 'rad' }),
      param('width', 'Beam width', 0.35, 0.8, 0.55, false),
      param('dust', 'Golden dust', 0, 1, 0.6, false),
    ],
    source: CLERESTORY_SHAFTS, tags: ['clerestory', 'beams', 'dust'],
  }),
  glassLook({
    id: 144, slug: 'tiffany-ribbon-glass', name: 'Tiffany Ribbon Glass', family: 'form',
    channels: ['E', 'O'], nativeRate: 0.1, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 41,
    params: [
      param('glow', 'Opal glow', 0.5, 1.5, 1.0, true),
      param('curl', 'Ribbon curl', 0.6, 1.6, 1.0, true),
      param('width', 'Ribbon width', 0.7, 1.4, 1.0, false),
      param('seed', 'Ribbon set', 0, 1, 0, false),
    ],
    source: TIFFANY_RIBBONS, tags: ['art-nouveau', 'ribbon', 'opalescent'],
  }),
  glassLook({
    id: 145, slug: 'transept-glow', name: 'Transept Glow', family: 'pane',
    channels: ['E', 'O'], nativeRate: 0.1, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 48,
    params: [
      param('light', 'Window light', 0.5, 1.5, 1.0, true),
      param('window', 'Window width', 0.7, 1.25, 1.0, true),
      param('vault', 'Vault depth', 0.6, 1.3, 1.0, false),
      param('rim', 'Rib rim light', 0, 1, 0.5, false),
    ],
    source: TRANSEPT_GLOW, tags: ['transept', 'vault', 'warm-cool'],
  }),
  glassLook({
    id: 146, slug: 'faceted-medallion', name: 'Faceted Medallion', family: 'form',
    channels: ['E', 'W'], nativeRate: 0.08, nativeWinding: 1, nativeOsc: 0, defaultPaletteId: 56,
    params: [
      param('light', 'Jewel light', 0.6, 1.4, 1.0, true),
      param('size', 'Medallion size', 0.75, 1.3, 1.0, true),
      param('bevel', 'Bevel width', 0, 1, 0.5, false),
      param('halo', 'Halo', 0, 1, 0.5, false),
    ],
    source: FACETED_MEDALLION, tags: ['medallion', 'facets', 'bevel'],
  }),
  glassLook({
    id: 147, slug: 'abbey-window-drift', name: 'Abbey Window Drift', family: 'pane',
    channels: ['E', 'O'], nativeRate: 0.12, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 37,
    params: [
      param('light', 'Sunlight', 0.5, 1.5, 1.0, true),
      param('sun', 'Sun size', 0.6, 1.5, 1.0, true),
      param('clouds', 'Cloud cover', 0, 1, 0.55, false),
      param('spill', 'Mullion spill', 0, 1, 0.5, false),
    ],
    source: ABBEY_WINDOW_DRIFT, tags: ['abbey', 'diamond-panes', 'clouds'],
  }),
  glassLook({
    id: 148, slug: 'chancel-prism-arch', name: 'Chancel Prism Arch', family: 'form',
    channels: ['E', 'O'], nativeRate: 0.08, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 42,
    params: [
      param('light', 'Rim light', 0.5, 1.5, 1.0, true),
      param('spread', 'Prism spread', 0, 1, 0.5, true),
      param('point', 'Arch point', 1.1, 2.2, 1.6, false),
      param('glow', 'Chancel glow', 0, 1, 0.5, false),
    ],
    source: CHANCEL_PRISM_ARCH, tags: ['arch', 'prism', 'tracery'],
  }),
  glassLook({
    id: 149, slug: 'leadlight-mosaic', name: 'Leadlight Mosaic', family: 'pane',
    channels: ['O'], nativeRate: 0, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 43,
    params: [
      param('light', 'Wave light', 0.5, 1.5, 1.0, true),
      param('cells', 'Cell size', 0.75, 1.35, 1.0, true),
      param('sparkle', 'Sparkle', 0, 1, 0.5, false),
      param('bevel', 'Bevel glow', 0, 1, 0.5, false),
    ],
    source: LEADLIGHT_MOSAIC, tags: ['mosaic', 'voronoi', 'leadlight'],
  }),
  glassLook({
    id: 150, slug: 'nave-dust-shafts', name: 'Nave Dust Shafts', family: 'haze',
    channels: ['E', 'O'], nativeRate: 0.12, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 40,
    params: [
      param('light', 'Shaft light', 0.5, 1.5, 1.0, true),
      param('reach', 'Shaft reach', 0.4, 1.4, 1.0, true),
      param('dust', 'Dust density', 0, 1, 0.5, false),
      param('pillars', 'Pillar weight', 0.6, 1.6, 1.0, false),
    ],
    source: NAVE_DUST_SHAFTS, tags: ['nave', 'shafts', 'dust'],
  }),
  glassLook({
    id: 151, slug: 'gothic-tracery-sweep', name: 'Gothic Tracery Sweep', family: 'pane',
    channels: ['E', 'O'], nativeRate: 0.08, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 39,
    params: [
      param('light', 'Glass light', 0.5, 1.5, 1.0, true),
      param('scale', 'Tracery scale', 0.7, 1.3, 1.0, true),
      param('sparkle', 'Sparkle', 0, 1, 0.5, false),
      param('rim', 'Stone rim light', 0, 1, 0.5, false),
    ],
    source: GOTHIC_TRACERY_SWEEP, tags: ['tracery', 'quatrefoil', 'trefoil'],
  }),
  glassLook({
    id: 152, slug: 'amber-apse-rays', name: 'Amber Apse Rays', family: 'haze',
    channels: ['E', 'W', 'O'], nativeRate: 0.08, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 54,
    params: [
      param('light', 'Ray light', 0.5, 1.5, 1.0, true),
      param('softness', 'Ray softness', 0, 1, 0.5, true),
      param('glass', 'Apse glass', 0.5, 1.3, 1.0, false),
      param('columns', 'Column weight', 0.6, 1.5, 1.0, false),
    ],
    source: AMBER_APSE_RAYS, tags: ['apse', 'colonnade', 'sun-rays'],
  }),
  glassLook({
    id: 153, slug: 'diamond-quarry-glass', name: 'Diamond Quarry Glass', family: 'pane',
    channels: ['E', 'O'], nativeRate: 0.1, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 55,
    params: [
      param('light', 'Wash light', 0.5, 1.5, 1.0, true),
      param('size', 'Quarry size', 0.75, 1.35, 1.0, true),
      param('bevel', 'Bevel width', 0.3, 1.5, 1.0, false),
      param('twinkle', 'Crossing twinkle', 0, 1, 0.5, false),
    ],
    source: DIAMOND_QUARRY_GLASS, tags: ['diamond-quarry', 'bevel', 'leaded'],
  }),
  glassLook({
    id: 154, slug: 'sanctuary-oculus', name: 'Sanctuary Oculus', family: 'haze',
    channels: ['E', 'W', 'O'], nativeRate: 0.08, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 38,
    params: [
      param('light', 'Beam light', 0.5, 1.5, 1.0, true),
      param('size', 'Oculus size', 0.7, 1.4, 1.0, true),
      param('spokes', 'Spoke light', 0, 1, 0.5, false),
      param('motes', 'Motes', 0, 1, 0.5, false),
    ],
    source: SANCTUARY_OCULUS, tags: ['oculus', 'dome', 'concentric'],
  }),
  glassLook({
    id: 155, slug: 'cathedral-kaleidoscope', name: 'Cathedral Kaleidoscope', family: 'form',
    channels: ['W', 'O'], nativeRate: 0, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 48,
    params: [
      param('light', 'Glass light', 0.5, 1.5, 1.0, true),
      param('rings', 'Ring width', 0.75, 1.35, 1.0, true),
      param('sparkle', 'Sparkle', 0, 1, 0.5, false),
      param('vignette', 'Outer fade', 0, 1, 0.4, false),
    ],
    source: CATHEDRAL_KALEIDOSCOPE, tags: ['kaleidoscope', 'mandala', 'symmetry'],
  }),
]);
