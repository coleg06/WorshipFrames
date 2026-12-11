// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Wave 8A — Bold Arc Forms (IDs 121..130).
 *
 * Busy, multi-tier descendants of Arc (ID 11). Every Look paints four
 * spatially separate layers straight from the palette instead of pushing one
 * scalar through samplePalette():
 *   u_pal[0]  deep ground
 *   u_pal[1]  primary geometric layer (ribs, strands, facets)
 *   u_pal[2]  contrasting accent layer (counter-motion, woven ribbons, cross ribs)
 *   u_pal[3]  luminous filaments, rims and crossing glints (thin, additive)
 *
 * Loop contract: every moving term is either the stdlib torus (u_theta, u_R)
 * or an integer number of pattern periods per winding (u_wind * u_phase), so
 * phase 0 and phase 1 render the same frame and speed 0 is an exact freeze.
 * A soft luminance knee inside the centre lyric band keeps white lyrics at
 * >= 5:1 without hollowing the composition.
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Shared helpers. `kit_` is renamed per Look so sources concatenate safely.
const KIT = glsl`
  // Anti-alias / edge width in short-side units: >= 1.6 render and output pixels,
  // wider in camera-safe mode.
  float kit_edge() {
    float px = 1.0 / max(1.0, min(u_resolution.x, u_resolution.y));
    float opx = 1.0 / max(1.0, min(u_outputRes.x, u_outputRes.y));
    return max(1.6 * px, 1.6 * opx) * (1.0 + 0.8 * step(0.5, u_cameraSafe));
  }
  // Center the pixel filter on the nominal edge so nearby ribbons leave an
  // open gap even at low output resolution.
  float kit_band(float d, float w, float e) {
    return 1.0 - smoothstep(max(0.0, w - 0.5 * e), w + 0.5 * e, abs(d));
  }
  // Dash on a periodic coordinate s in [0, 1): on for s in [0, duty].
  float kit_dash(float s, float duty, float e) {
    float ee = clamp(e, 0.002, duty * 0.45);
    return smoothstep(0.0, ee, s) * (1.0 - smoothstep(duty - ee, duty, s));
  }
  // Deep ground: stop 0 with a faint stop-1 breath, always far below L 0.25.
  vec3 kit_ground(float h) {
    return u_pal[0] * (0.85 + 0.45 * h) + u_pal[1] * (0.006 + 0.012 * h);
  }
  vec3 kit_filament(vec3 c, float mask) {
    // Spill stays faint while the narrow core can still reach the light stop.
    float l = clamp(mask, 0.0, 1.2) * smoothstep(0.04, 0.62, mask);
    return mix(c, u_pal[3], 0.55 * min(l, 1.0)) + u_pal[3] * 0.5 * l;
  }
  // Four-layer composite: occluding primary, occluding accent, additive light.
  vec3 kit_compose(vec3 ground, float m1, float a1, float m2, float a2, float m3) {
    vec3 c = mix(ground, u_pal[1] * (1.12 * a1), pow(clamp(m1, 0.0, 1.0), 1.5));
    c = mix(c, u_pal[2] * (1.12 * a2), pow(clamp(m2, 0.0, 1.0), 1.5));
    return kit_filament(c, m3);
  }
  // Lyric band: hue-preserving soft knee on luminance (C1 at the knee).
  vec3 kit_lyric(vec3 c, vec2 fn) {
    c = max(c, vec3(0.0));
    float band = 1.0 - smoothstep(0.25, 0.35, abs(fn.y - 0.5));
    float y = luma709(c);
    float t0 = 0.05;
    float yk = y <= t0 ? y : t0 + (y - t0) * 0.085 / (0.085 + (y - t0));
    float f = mix(1.0, yk / max(y, 1e-6), band);
    return c * f;
  }
`;

function withKit(prefix: string, body: string): string {
  return (KIT + body).replace(/\bkit_/g, `${prefix}_`);
}

// ---------------------------------------------------------------------------
// 121 · Vault Choir
// ---------------------------------------------------------------------------

const VAULT_CHOIR_SOURCE = withKit('vaultChoir', glsl`
  // Vault Choir — Arc's vault ribs multiplied into a choir. Segmented ribs
  // (stop 1) counter-rotate tier by tier; a woven accent ribbon (stop 2)
  // braids over and under each rib; rim filaments and crossing glints
  // (stop 3) burn on the deep ground (stop 0). Ribs slide one segment per
  // winding and ribbons one wave per winding, so the loop closes exactly.
  // u_p.x tiers (3..6)  u_p.y thickness  u_p.z weave  u_p.w glint
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = vaultChoir_edge();
    float thick = u_p.y * mix(1.0, 0.70, busy);
    float weave = u_p.z;
    float glintAmt = u_p.w;
    float tiers = clamp(floor(u_p.x + 2.4 * cx - 1.2 + 0.5), 2.0, 8.0);
    float hz = pfbm(uv * 0.85 + vec2(2.1, 5.3), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float nSys = clamp(floor(view.x / 1.8 + 0.5), 1.0, 3.0);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      if (fs >= nSys) break;
      vec2 rs = hash22(vec2(fs + 4.7, u_seed.z + 0.5));
      vec2 centre = vec2(-0.5 * view.x + (fs + 0.5 + (rs.x - 0.5) * 0.3) * view.x / nSys,
                         -0.5 * view.y - 0.1 - 0.12 * rs.y);
      vec2 d = uv - centre;
      float dist = length(d);
      float ang = atan(d.y, d.x);
      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        if (fi >= tiers) break;
        vec2 rr = hash22(vec2(fi * 1.7 + fs * 9.0 + 3.1, u_seed.w + 0.5));
        float r = 0.36 + 0.215 * fi + 0.04 * (rr.x - 0.5);
        float dir = mod(fi + fs, 2.0) < 0.5 ? 1.0 : -1.0;
        // Rib: k segments, slides one segment per winding.
        float k = max(3.0, floor(TAU * r / 0.85 + 0.5));
        float sa = fract(ang * k / TAU - dir * u_wind * u_phase + rr.y);
        float duty = mix(0.5, 0.72, rr.x);
        float along = vaultChoir_dash(sa, duty, e * k / (TAU * r) * 1.5 + 0.015);
        float rd = dist - r;
        float rib = vaultChoir_band(rd, thick, e) * along;
        float fw = max(0.0022, 0.6 * e);
        float rim = vaultChoir_band(rd - thick - 2.5 * fw, fw, e) * along;
        float halo = exp(-pow(rd / (thick * 4.0 + 0.03), 2.0)) * (0.5 - 0.5 * cos(TAU * sa));
        // Accent ribbon: integer wave number, travels one wave per winding.
        float k3 = k + 2.0;
        float wph = k3 * ang + dir * u_wind * u_theta + rr.y * TAU;
        float amp = thick * (1.4 + 1.6 * weave);
        float ra = r + amp * sin(wph);
        float slope = amp * k3 * cos(wph) / max(dist, 0.05);
        float da = (dist - ra) / sqrt(1.0 + slope * slope);
        float ww = thick * 0.42 + 0.5 * e;
        float accDash = vaultChoir_dash(fract(ang * (k + 1.0) / TAU + dir * u_wind * u_phase + rr.x),
                                        mix(0.5, 0.92, cx), 0.03);
        float acc = vaultChoir_band(da, ww, e) * accDash;
        // Over / under: where the ribbon dives, the rib hides it.
        float under = 1.0 - smoothstep(-0.25, 0.25, cos(wph));
        acc *= 1.0 - rib * under;
        float ribShown = rib * (1.0 - acc);
        // Crossing glints where ribbon and rib centre lines meet.
        float cross = vaultChoir_band(ra - r, thick * 0.55, e) * vaultChoir_band(rd, thick * 1.1, e) * along;
        float strength = mix(0.75, 1.0, rr.y);
        m1 = max(m1, max(ribShown * strength, 0.09 * halo * (0.6 + 0.4 * h)));
        m2 = max(m2, acc);
        m3 += (0.45 + 0.5 * busy) * rim * (0.65 + 0.35 * h) + glintAmt * 0.9 * cross * accDash;
      }
    }
    vec3 col = vaultChoir_compose(vaultChoir_ground(h), m1, 0.8 + 0.25 * h, m2, 1.0, m3);
    return vaultChoir_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 122 · Orbit Braid
// ---------------------------------------------------------------------------

const ORBIT_BRAID_SOURCE = withKit('orbitBraid', glsl`
  // Orbit Braid — three-strand braids on elliptical orbits around sub-frame
  // centres. Strand A (stop 1) and strand B (stop 2) cross over and under each
  // other; strand C is a luminous filament (stop 3) and beads ride the braid.
  // Braids alternate direction; each advances one wave per winding.
  // u_p.x braids (2..5)  u_p.y strand width  u_p.z braid amplitude  u_p.w beads
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = orbitBraid_edge();
    float braids = clamp(floor(u_p.x + 2.0 * cx - 1.0 + 0.5), 1.0, 6.0);
    float sw = u_p.y * mix(0.91, 0.75, busy);
    float ampAmt = u_p.z;
    float beadAmt = u_p.w;
    float hz = pfbm(uv * 0.8 + vec2(7.3, 1.9), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float nSys = clamp(floor(view.x / 2.6 + 0.5), 1.0, 2.0);
    float sx = max(1.0, (view.x / nSys) / 1.4);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int s = 0; s < 2; s++) {
      float fs = float(s);
      if (fs >= nSys) break;
      vec2 centre = vec2(-0.5 * view.x + (fs + 0.5) * view.x / nSys, -0.5 * view.y - 0.14);
      vec2 d = uv - centre;
      vec2 q = d / vec2(sx, 1.0);
      float rho = max(length(q), 1e-4);
      float ang = atan(q.y, q.x);
      float gl = max(length((q / rho) / vec2(sx, 1.0)), 1e-3);
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        if (fi >= braids) break;
        vec2 rr = hash22(vec2(fi * 2.3 + fs * 7.0 + 1.7, u_seed.w + 0.5));
        float r = 0.48 + 0.27 * fi + 0.03 * (rr.x - 0.5);
        float n = floor(7.0 + 3.0 * fi + 4.0 * rr.y);
        float dir = mod(fi + fs, 2.0) < 0.5 ? 1.0 : -1.0;
        float A = (0.035 + 0.05 * ampAmt) * (0.8 + 0.25 * fi);
        float base = n * ang - dir * u_wind * u_theta + rr.x * TAU;
        float wa = base;
        float wb = base + TAU / 3.0;
        float wc = base + 2.0 * TAU / 3.0;
        float ra = r + A * sin(wa);
        float rb = r + A * sin(wb);
        float rc = r + A * sin(wc);
        float ka = A * n * cos(wa) / rho;
        float kb = A * n * cos(wb) / rho;
        float kc = A * n * cos(wc) / rho;
        float da = (rho - ra) / (gl * sqrt(1.0 + ka * ka));
        float db = (rho - rb) / (gl * sqrt(1.0 + kb * kb));
        float dc = (rho - rc) / (gl * sqrt(1.0 + kc * kc));
        float sa = orbitBraid_band(da, sw, e);
        float sb = orbitBraid_band(db, sw * 0.85, e);
        float fw = max(0.0022, 0.6 * e);
        float sc = orbitBraid_band(dc, fw, e) * (0.45 + 0.55 * busy);
        // Over / under from the strands' depth (cosine of their phase).
        float o = smoothstep(-0.2, 0.2, cos(wb) - cos(wa));
        float showA = sa * (1.0 - sb * o);
        float showB = sb * (1.0 - sa * (1.0 - o));
        float cross = sa * sb;
        // Beads ride strand A, two bead slots per wave, one slot per winding.
        float bs = fract(ang * n * 0.5 / TAU - dir * u_wind * u_phase + rr.y) - 0.5;
        float arcD = bs * TAU * rho / (n * 0.5) / gl;
        float bead = exp(-(da * da + arcD * arcD) / pow(sw * 1.3 + e, 2.0)) * step(0.0, cos(wa));
        float lit = 0.8 + 0.2 * h;
        m1 = max(m1, showA * lit);
        m2 = max(m2, showB);
        m3 += sc * (0.75 + 0.25 * h) + 0.75 * cross * (0.4 + 0.6 * beadAmt) + beadAmt * 0.95 * bead;
      }
    }
    vec3 col = orbitBraid_compose(orbitBraid_ground(h), m1, 1.0, m2, 1.0, m3);
    return orbitBraid_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 123 · Prism Fan
// ---------------------------------------------------------------------------

const PRISM_FAN_SOURCE = withKit('prismFan', glsl`
  // Prism Fan — faceted fans of light thrown up from the lower edge. Wedges
  // rotate two wedges per winding while facet rings travel outward four rings
  // per winding; facet tone depends only on (ring mod 4, wedge mod 2), so the
  // loop closes exactly. Stop 1 and stop 2 facets interleave; stop 3 fires
  // along the wedge edges and where the edges of two fans cross.
  // u_p.x wedges per quarter (4..10)  u_p.y facet depth  u_p.z spread  u_p.w edge fire
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = prismFan_edge();
    float k = 4.0 * clamp(floor(u_p.x * mix(0.8, 1.25, cx) + 0.5), 3.0, 14.0);
    float ringSp = u_p.y / mix(0.85, 1.2, cx);
    float spread = u_p.z;
    float fire = u_p.w;
    float hz = pfbm(uv * 0.9 + vec2(3.7, 8.1), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float nSrc = clamp(floor(view.x / 1.8 + 0.5) + 1.0, 2.0, 4.0);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    float edgeA = 0.0, edgeB = 0.0;
    float lead = 0.006 + 0.5 * e;
    for (int s = 0; s < 4; s++) {
      float fs = float(s);
      if (fs >= nSrc) break;
      float xf = fs / (nSrc - 1.0);
      vec2 src = vec2(-0.5 * view.x + xf * view.x, -0.5 * view.y - 0.06);
      // Corners lean inward; inner sources lean alternately.
      float a0 = mix(0.3, 0.7, xf) * PI + (fs > 0.5 && fs < nSrc - 1.5 ? (mod(fs, 2.0) - 0.5) * 0.35 : 0.0);
      vec2 d = uv - src;
      float dist = max(length(d), 1e-4);
      float ang = atan(d.y, d.x);
      float dA = mod(ang - a0 + PI, TAU) - PI;
      float win = exp(-pow(dA / ((0.26 + 0.5 * spread) * (0.6 + 0.4 * min(view.x / view.y, 1.0))), 2.0));
      float reach = exp(-dist / (0.75 * min(view.y, 1.0) + 0.45)) * smoothstep(0.08, 0.3, dist);
      float dir = mod(fs, 2.0) < 0.5 ? 1.0 : -1.0;
      float wc = ang * k / TAU - dir * 2.0 * u_wind * u_phase + fs * 0.37;
      float wi = floor(wc);
      float wf = fract(wc);
      float rc = dist / ringSp - 4.0 * u_wind * u_phase;
      float ri = floor(rc);
      float rf = fract(rc);
      float wedgeW = TAU * dist / k;
      float dW = min(wf, 1.0 - wf) * wedgeW;
      float dR = min(rf, 1.0 - rf) * ringSp;
      float cell = smoothstep(lead, lead + e, min(dW, dR));
      float tIdx = mod(ri, 4.0);
      float wp = mod(wi, 2.0);
      // Two of the eight (ring, wedge) classes are lit glass: stop 1 and stop 2.
      float lit = ((tIdx < 0.5 && wp < 0.5) || (abs(tIdx - 2.0) < 0.5 && wp > 0.5)) ? 1.0 : 0.0;
      // Facets are either clearly lit or dark: a firm beam edge, no grey middle.
      float w = smoothstep(0.09, 0.42, win * reach);
      float facet = cell * w * lit * (0.7 + 0.25 * h + 0.35 * rf);
      m1 = max(m1, facet * (1.0 - wp));
      m2 = max(m2, facet * wp);
      float fw = max(0.0022, 0.6 * e);
      float ray = (1.0 - smoothstep(fw, fw + e, dW)) * w * lit;
      float arc = (1.0 - smoothstep(fw, fw + e, dR)) * w * (1.0 - lit) * busy;
      m3 += fire * 1.0 * ray + 0.16 * arc;
      if (dir > 0.0) edgeA = max(edgeA, ray); else edgeB = max(edgeB, ray);
    }
    m3 += 2.0 * edgeA * edgeB;
    vec3 col = prismFan_compose(prismFan_ground(h), m1, 1.25, m2, 1.2, m3);
    return prismFan_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 124 · Spirograph Halo
// ---------------------------------------------------------------------------

const SPIROGRAPH_HALO_SOURCE = withKit('spiroHalo', glsl`
  // Spirograph Halo — rising half-rosettes of petal ribbons. Each ribbon is a
  // polar rose r = R + A sin(n*theta + phi) with integer n, and phi advances
  // one full turn per winding, so the petals roll forever and close exactly.
  // Ribbons alternate stop 1 / stop 2 with soft over-under depth; petal tips
  // and crossings flare in stop 3.
  // u_p.x ribbons (3..6)  u_p.y ribbon width  u_p.z petal depth  u_p.w filament
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = spiroHalo_edge();
    float ribbons = clamp(floor(u_p.x + 3.0 * cx - 1.0 + 0.5), 2.0, 8.0);
    float rw = u_p.y;
    float depth = u_p.z;
    float filAmt = u_p.w;
    float hz = pfbm(uv * 0.75 + vec2(5.5, 2.4), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float nSys = clamp(floor(view.x / 1.9 + 0.5), 1.0, 3.0);
    vec3 csum = vec3(0.0);
    float wsum = 0.0, cover = 0.0, m3 = 0.0;
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      if (fs >= nSys) break;
      vec2 rs = hash22(vec2(fs + 2.9, u_seed.z + 0.5));
      vec2 centre = vec2(-0.5 * view.x + (fs + 0.5 + 0.2 * (rs.x - 0.5)) * view.x / nSys,
                         -0.5 * view.y - 0.04);
      vec2 d = uv - centre;
      float rho = max(length(d), 1e-4);
      float ang = atan(d.y, d.x);
      float prevMask = 0.0;
      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        if (fi >= ribbons) break;
        vec2 rr = hash22(vec2(fi * 3.1 + fs * 5.0 + 0.9, u_seed.w + 0.5));
        float R = 0.34 + 0.19 * fi;
        float n = floor(4.0 + 2.0 * fi + 3.0 * rr.x);
        float dir = mod(fi + fs, 2.0) < 0.5 ? 1.0 : -1.0;
        float A = R * (0.08 + 0.16 * depth) * (0.85 + 0.3 * rr.y);
        float ph = n * ang + dir * u_wind * u_theta + rr.y * TAU;
        float rt = R + A * sin(ph);
        float slope = A * n * cos(ph) / rho;
        float dd = (rho - rt) / sqrt(1.0 + slope * slope);
        float m = spiroHalo_band(dd, rw, e);
        float z = cos(ph) + 0.15 * fi;
        float wgt = m * exp(3.0 * z);
        float even = mod(fi, 2.0) < 0.5 ? 1.0 : 0.0;
        vec3 c = even > 0.5 ? u_pal[1] * (0.95 + 0.2 * h) : u_pal[2] * 1.1;
        csum += c * wgt;
        wsum += wgt;
        cover = max(cover, m);
        float fw = max(0.0022, 0.6 * e);
        float core = spiroHalo_band(dd, fw, e) * (0.5 + 0.5 * busy) * filAmt * 1.5;
        float tip = spiroHalo_band(dd, rw * 1.2, e) * smoothstep(0.82, 0.99, sin(ph));
        m3 += 0.6 * core + 0.55 * tip;
        m3 += 0.9 * m * prevMask;
        prevMask = max(prevMask * 0.6, m);
      }
    }
    vec3 ribbonCol = csum / max(wsum, 1e-6);
    vec3 col = mix(spiroHalo_ground(h), ribbonCol, clamp(cover, 0.0, 1.0));
    return spiroHalo_lyric(spiroHalo_filament(col, m3), fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 125 · Harmonic Bands
// ---------------------------------------------------------------------------

const HARMONIC_BANDS_SOURCE = withKit('harmonicBands', glsl`
  // Harmonic Bands — two families of twisting harmonic ribbons sweep across
  // the frame and cross at an angle. Family A is stop 1, family B is stop 2;
  // they trade over and under along their length. Crest filaments and crossing
  // sparks are stop 3. Each harmonic advances an integer number of cycles per
  // winding, so the loop closes exactly.
  // u_p.x bands per family (2..5)  u_p.y amplitude  u_p.z twist  u_p.w crest
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = harmonicBands_edge();
    float nb = clamp(floor(u_p.x + 2.0 * cx - 1.0 + 0.5), 1.0, 6.0);
    float amp = u_p.y;
    float twist = u_p.z;
    float crest = u_p.w;
    float hz = pfbm(uv * 0.7 + vec2(1.1, 9.4), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    float lineA = 0.0, lineB = 0.0;
    float zA = -9.0;
    float baseW = 0.0215 - 0.0065 * cx;
    float fw = max(0.0022, 0.6 * e);
    for (int fam = 0; fam < 2; fam++) {
      float ff = float(fam);
      float tilt = (ff < 0.5 ? 0.16 : -0.34) + 0.1 * (hash12(vec2(ff, u_seed.z)) - 0.5);
      vec2 cs = vec2(cos(tilt), sin(tilt));
      vec2 p = vec2(dot(uv, cs), dot(uv, vec2(-cs.y, cs.x)));
      float span = max(view.y, 0.6 * view.x * abs(sin(tilt)) + view.y * abs(cos(tilt)));
      float dir = ff < 0.5 ? 1.0 : -1.0;
      for (int j = 0; j < 6; j++) {
        float fj = float(j);
        if (fj >= nb) break;
        vec2 rr = hash22(vec2(fj * 1.9 + ff * 13.0 + 0.4, u_seed.w + 0.5));
        float v0 = ((fj + 0.5) / nb - 0.5) * span * 0.86 + 0.05 * (rr.x - 0.5);
        float f1 = 1.6 + 1.6 * rr.x;
        float f2 = 2.7 * f1 + 0.6;
        float ph1 = dir * u_wind * u_theta + rr.y * TAU;
        float ph2 = -2.0 * dir * u_wind * u_theta + rr.x * TAU;
        float A1 = amp * (0.7 + 0.5 * rr.y);
        float A2 = amp * 0.32 * (0.3 + 0.7 * cx);
        float yc = v0 + A1 * sin(f1 * p.x + ph1) + A2 * sin(f2 * p.x + ph2);
        float dy = A1 * f1 * cos(f1 * p.x + ph1) + A2 * f2 * cos(f2 * p.x + ph2);
        float dd = (p.y - yc) / sqrt(1.0 + dy * dy);
        // Twist: the ribbon narrows to an edge and turns over.
        float tw = cos(1.3 * f1 * p.x + ph1 + rr.x * 3.0);
        float wdt = baseW * (0.35 + 0.65 * mix(1.0, abs(tw), twist)) * (0.9 + 0.2 * rr.y) * mix(1.0, 0.82, busy);
        float m = harmonicBands_band(dd, wdt, e);
        float lit = (0.62 + 0.38 * abs(tw)) * (0.7 + 0.3 * h);
        float z = sin(f1 * p.x * 0.5 + ph1 + fj);
        float line = harmonicBands_band(dd, fw, e);
        float crestLine = line * smoothstep(0.55, 0.95, abs(tw)) * (0.3 + 0.7 * busy);
        float edge = harmonicBands_band(abs(dd) - wdt - 2.0 * fw, fw, e) * (1.0 - abs(tw)) * twist;
        if (ff < 0.5) {
          m1 = max(m1, m * lit);
          if (m > 0.01) zA = max(zA, z);
          lineA = max(lineA, line);
        } else {
          // Family B dives under A where A is on top.
          float under = smoothstep(-0.2, 0.2, zA - z);
          m2 = max(m2, m * lit * (1.0 - m1 * under));
          lineB = max(lineB, line);
        }
        m3 += crest * 0.7 * crestLine + 0.6 * edge;
      }
    }
    m3 += 1.6 * lineA * lineB;
    vec3 col = harmonicBands_compose(harmonicBands_ground(h), m1, 1.0, m2, 1.0, m3);
    return harmonicBands_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 126 · Rosette Glass
// ---------------------------------------------------------------------------

const ROSETTE_GLASS_SOURCE = withKit('rosetteGlass', glsl`
  // Rosette Glass — a half rose window rising from the lower edge. Rings of
  // leaded glass cells counter-rotate two cells per winding; cells alternate
  // stop 1 / stop 2 glass, lit by a slow sun pattern sampled at each cell's
  // centre, so light catches cells as they turn through it. Tracery rims and
  // lit-cell glints are stop 3; the lead and unlit glass sit on stop 0.
  // u_p.x petals (6..12)  u_p.y lead width  u_p.z sunlight  u_p.w tracery
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = rosetteGlass_edge();
    float petals = clamp(floor(u_p.x + 0.5), 4.0, 16.0);
    float lead = u_p.y + 0.5 * e;
    float sun = u_p.z;
    float tracery = u_p.w;
    float rw = 0.15 / mix(0.8, 1.35, cx);
    float hz = pfbm(uv * 0.6 + vec2(4.4, 6.6), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float nSys = clamp(floor(view.x / 2.0 + 0.5), 1.0, 3.0);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      if (fs >= nSys) break;
      vec2 centre = vec2(-0.5 * view.x + (fs + 0.5) * view.x / nSys, -0.5 * view.y - 0.08);
      vec2 d = uv - centre;
      float dist = max(length(d), 1e-4);
      float ang = atan(d.y, d.x);
      float rc = dist / rw;
      float ri = floor(rc);
      float rf = fract(rc);
      if (ri < 1.0 || ri > 12.0) continue;
      float k = petals * (1.0 + floor(ri / 2.0));
      float dir = mod(ri + fs, 2.0) < 0.5 ? 1.0 : -1.0;
      float shift = dir * 2.0 * u_wind * u_phase;
      float ac = ang * k / TAU - shift + 0.5 * mod(ri, 2.0);
      float si = floor(ac);
      float af = fract(ac);
      float dW = min(af, 1.0 - af) * TAU * dist / k;
      float dR = min(rf, 1.0 - rf) * rw;
      float cell = smoothstep(lead, lead + e, min(dW, dR));
      // Sun sampled at the cell centre (screen space), so cells light as they pass.
      float angC = (si + 0.5 + shift - 0.5 * mod(ri, 2.0)) * TAU / k;
      vec2 cc = centre + (ri + 0.5) * rw * vec2(cos(angC), sin(angC));
      float sh = pfbm(cc * 0.9 + vec2(9.1, 3.3), u_theta, 0.35 * u_R, 2, 1.2, u_seed.zw);
      float litC = smoothstep(0.12, 0.52, sh + 0.12 * (sun - 0.5));
      float parity = mod(si, 2.0);
      float glass = cell * (0.015 + (0.65 + 0.4 * sun) * litC) * (0.8 + 0.2 * h);
      float fade = 1.0 - smoothstep(9.0, 13.0, rc);
      glass *= fade;
      m1 = max(m1, glass * (1.0 - parity));
      m2 = max(m2, glass * parity);
      float fw = max(0.0022, 0.6 * e);
      // Tracery: rim at each ring's inner boundary, brighter where cells are lit.
      float rim = rosetteGlass_band(rf * rw - lead * 0.5, fw, e) * fade;
      float gl = exp(-pow((min(dW, dR) - lead) / (lead * 0.8 + 0.004), 2.0)) * litC * cell;
      m3 += tracery * (0.35 + 0.55 * busy) * rim * (0.4 + 0.6 * litC) + 0.5 * gl * fade;
    }
    vec3 col = rosetteGlass_compose(rosetteGlass_ground(h), m1, 1.0, m2, 1.0, m3);
    return rosetteGlass_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 127 · Kinetic Rings
// ---------------------------------------------------------------------------

const KINETIC_RINGS_SOURCE = withKit('kineticRings', glsl`
  // Kinetic Rings — gear-like ring arcs swing in from centres beyond the side
  // edges. Each ring is a stop-1 track carrying stop-2 dash carriages that run
  // one carriage per winding, while stop-3 tick marks counter-rotate five ticks
  // per winding (one major-tick rhythm). Where tracks from opposite sides cross, the crossing flares.
  // u_p.x rings (3..6)  u_p.y dash weight  u_p.z tick density  u_p.w spark
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = kineticRings_edge();
    float rings = clamp(floor(u_p.x + 2.0 * cx - 1.0 + 0.5), 2.0, 8.0);
    float dashW = u_p.y * mix(0.95, 0.57, busy);
    float tickD = u_p.z;
    float spark = u_p.w;
    float hz = pfbm(uv * 0.8 + vec2(6.2, 0.7), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float nSys = view.x > 2.6 ? 3.0 : 2.0;
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    float trackL = 0.0, trackR = 0.0;
    float fw = max(0.0022, 0.6 * e);
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      if (fs >= nSys) break;
      vec2 rs = hash22(vec2(fs + 8.1, u_seed.z + 0.5));
      vec2 centre = fs < 0.5 ? vec2(-0.5 * view.x - 0.12, -0.18 * view.y + 0.1 * (rs.y - 0.5))
                  : (fs < 1.5 ? vec2(0.5 * view.x + 0.12, 0.16 * view.y + 0.1 * (rs.y - 0.5))
                              : vec2(0.25 * view.x * (rs.x - 0.5), 0.5 * view.y + 0.15));
      vec2 d = uv - centre;
      float dist = max(length(d), 1e-4);
      float ang = atan(d.y, d.x);
      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        if (fi >= rings) break;
        vec2 rr = hash22(vec2(fi * 1.3 + fs * 6.0 + 2.2, u_seed.w + 0.5));
        float r = 0.3 + 0.175 * fi + 0.03 * (rr.x - 0.5);
        float dir = mod(fi + fs, 2.0) < 0.5 ? 1.0 : -1.0;
        float rd = dist - r;
        float track = kineticRings_band(rd, 0.005 + 0.14 * e, e) * mix(1.0, 0.72, busy);
        // Dash carriages.
        float kd = max(3.0, floor(TAU * r / 0.55 + 0.5));
        float sd = fract(ang * kd / TAU - dir * u_wind * u_phase + rr.y);
        float dash = kineticRings_band(rd, dashW, e) *
                     kineticRings_dash(sd, mix(0.28, 0.42, rr.x), e * kd / (TAU * r) + 0.01);
        // Counter-rotating ticks outside the track.
        float kt = max(6.0, floor(TAU * r * (14.0 + 22.0 * tickD) * mix(0.75, 1.1, cx) + 0.5));
        float st = fract(ang * kt / TAU + 5.0 * dir * u_wind * u_phase + rr.x) - 0.5;
        float tickArc = abs(st) * TAU * dist / kt;
        float major = mod(floor(ang * kt / TAU + 5.0 * dir * u_wind * u_phase + rr.x + 0.5), 5.0) < 0.5 ? 1.0 : 0.0;
        float tickLen = 0.014 + 0.015 * major;
        float tick = (1.0 - smoothstep(fw * 1.4, fw * 1.4 + e, tickArc)) *
                     kineticRings_band(rd - dashW - 0.012 - tickLen * 0.5, tickLen * 0.5, e);
        float secondary = kineticRings_band(rd + dashW + 0.02, 0.0025, e) * busy * busy * 0.38;
        m1 = max(m1, max(track, secondary) * (0.75 + 0.25 * h));
        m2 = max(m2, dash);
        m3 += (0.44 - 0.06 * busy) * tick * (0.7 + 0.3 * major);
        if (fs < 0.5) trackL = max(trackL, max(track, dash)); else trackR = max(trackR, max(track, dash));
      }
    }
    m3 += spark * 1.4 * trackL * trackR;
    vec3 col = kineticRings_compose(kineticRings_ground(h), m1, 1.05, m2, 1.0, m3);
    return kineticRings_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 128 · Light Ribs
// ---------------------------------------------------------------------------

const LIGHT_RIBS_SOURCE = withKit('lightRibs', glsl`
  // Light Ribs — a ribbed gothic vault. Nested pointed arches (stop 1) spring
  // from the lower edge bay after bay; diagonal cross ribs (stop 2) drift one
  // bay per winding through them; pulses of light (stop 3) run up every rib an
  // integer number of pulses per winding, flaring where ribs intersect.
  // u_p.x bay width  u_p.y rib width  u_p.z nested ribs (1..4)  u_p.w pulse
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = lightRibs_edge();
    float B = u_p.x;
    float rw = u_p.y * mix(1.0, 0.62, busy);
    float nest = clamp(floor(u_p.z + 2.0 * cx - 1.0 + 0.5), 1.0, 5.0);
    float pulse = u_p.w;
    float hz = pfbm(uv * 0.8 + vec2(8.8, 4.2), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float ys = -0.5 * view.y - 0.02;
    float w = 0.5 * B;
    float R = B * (1.3 + 1.2 * max(view.y - 1.0, 0.0));
    float fw = max(0.0022, 0.6 * e);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    float ribAll = 0.0, crossAll = 0.0;
    float bay = floor(uv.x / B);
    for (int j = -1; j <= 1; j++) {
      float xc = (bay + float(j) + 0.5) * B;
      for (int side = 0; side < 2; side++) {
        float sg = side == 0 ? 1.0 : -1.0;
        // Left half (sg=+1) uses the circle centred toward the right springer.
        vec2 c = vec2(xc + sg * (R - w), ys);
        vec2 d = uv - c;
        float dist = length(d);
        float halfMask = sg > 0.0 ? step(uv.x, xc) : step(xc, uv.x);
        halfMask *= step(ys, uv.y);
        // Arc parameter from springer (0) to apex (1).
        float a = atan(d.y, sg * -d.x);
        float aApex = atan(sqrt(max(R * R - (R - w) * (R - w), 0.0)), R - w);
        for (int n = 0; n < 5; n++) {
          float fn = float(n);
          if (fn >= nest) break;
          float Rn = R - fn * (rw * 2.0 + 0.045);
          float rib = lightRibs_band(dist - Rn, rw * (1.0 - 0.15 * fn), e) * halfMask;
          float t = clamp(a / max(aApex, 1e-3), 0.0, 1.0);
          float g = fract(t * 2.0 - u_wind * u_phase + 0.31 * fn + 0.5 * float(side)) - 0.5;
          float glow = exp(-g * g / 0.007) * rib;
          float lit = (0.55 + 0.45 * h) * (0.6 + 0.4 * t);
          m1 = max(m1, rib * lit * (1.0 - 0.18 * fn));
          ribAll = max(ribAll, rib);
          float rim = lightRibs_band(dist - Rn - rw - 2.0 * fw, fw, e) * halfMask * (0.45 + 0.55 * busy);
          m3 += pulse * 1.1 * glow + 0.27 * rim * (0.5 + 0.5 * h);
        }
      }
    }
    // Diagonal cross ribs: circles about drifting springers, upper half only.
    float drift = u_wind * u_phase * B;
    float bx = floor((uv.x - drift) / B);
    float Rc = B * (1.1 + 0.3 * cx);
    for (int j = -2; j <= 2; j++) {
      float sx = (bx + float(j)) * B + drift;
      vec2 d = uv - vec2(sx, ys);
      float dist = length(d);
      float cr = lightRibs_band(dist - Rc, rw * 0.6, e) * step(ys, uv.y);
      float cr2 = lightRibs_band(dist - Rc * 0.62, rw * 0.35, e) * step(ys, uv.y) * (0.55 * busy);
      crossAll = max(crossAll, max(cr, cr2));
    }
    m2 = crossAll * (0.75 + 0.25 * h) * (1.0 - 0.6 * ribAll);
    m3 += 1.5 * ribAll * crossAll * (0.5 + 0.5 * pulse);
    vec3 col = lightRibs_compose(lightRibs_ground(h), m1, 1.1, m2, 1.0, m3);
    return lightRibs_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 129 · Wave Arches
// ---------------------------------------------------------------------------

const WAVE_ARCHES_SOURCE = withKit('waveArches', glsl`
  // Wave Arches — concentric arches ripple outward from sources below the
  // frame in a three-beat rhythm: a stop-1 arch, a stop-2 arch, then a stop-3
  // filament. Arches advance three beats per winding (the rhythm repeats every
  // three), and an angular wave rolls one cycle per winding, so the loop
  // closes exactly. A second, offset source interferes; crossings spark.
  // u_p.x spacing  u_p.y wave depth  u_p.z interference  u_p.w filament
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = waveArches_edge();
    float S = u_p.x / mix(0.85, 1.1, cx);
    float depth = u_p.y;
    float inter = u_p.z;
    float filAmt = u_p.w;
    float hz = pfbm(uv * 0.7 + vec2(2.6, 7.2), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    float nSys = clamp(floor(view.x / 2.2 + 0.5), 1.0, 3.0);
    float fw = max(0.0022, 0.6 * e);
    float m1 = 0.0, m2 = 0.0, m3 = 0.0;
    float filA = 0.0, filB = 0.0;
    for (int s = 0; s < 6; s++) {
      float fs = float(s);
      float sys = floor(fs * 0.5);
      if (sys >= nSys) break;
      float second = mod(fs, 2.0);
      vec2 rs = hash22(vec2(fs + 1.3, u_seed.z + 0.5));
      float baseX = -0.5 * view.x + (sys + 0.5) * view.x / nSys;
      vec2 src = second < 0.5 ? vec2(baseX, -0.5 * view.y - 0.12)
                              : vec2(baseX + (rs.x > 0.5 ? 1.0 : -1.0) * 0.42 * view.x / nSys,
                                     -0.5 * view.y - 0.35);
      float gain = second < 0.5 ? 1.0 : 0.8 * inter;
      vec2 d = uv - src;
      float dist = max(length(d), 1e-4);
      float ang = atan(d.y, d.x);
      float dir = second < 0.5 ? 1.0 : -1.0;
      float m = floor(5.0 + 3.0 * rs.y);
      float wav = depth * S * 0.6 * sin(m * ang - dir * u_wind * u_theta + rs.x * TAU)
                + depth * S * 0.25 * busy * sin((2.0 * m + 1.0) * ang + 2.0 * dir * u_wind * u_theta);
      float rho = dist + wav;
      float rc = rho / S - 3.0 * u_wind * u_phase;
      float ri = floor(rc);
      float rf = fract(rc) - 0.5;
      float cls = mod(ri, 3.0);
      float dd = rf * S;
      float reach = exp(-dist / (0.72 * view.y + 0.36)) * smoothstep(0.05, 0.25, dist);
      float bw1 = S * mix(0.086, 0.066, cx);
      float b1 = waveArches_band(dd, bw1, e) * step(cls, 0.5);
      float b2 = waveArches_band(dd, S * mix(0.063, 0.050, cx), e) * step(0.5, cls) * step(cls, 1.5);
      float f3 = waveArches_band(dd, fw, e) * step(1.5, cls);
      float g = gain * reach;
      float bandGain = second < 0.5 ? g : 0.22 * g;
      m1 = max(m1, b1 * bandGain * (0.7 + 0.3 * h));
      m2 = max(m2, b2 * bandGain);
      m3 += filAmt * 1.0 * f3 * g;
      float edgeLine = waveArches_band(abs(dd) - bw1 - 2.0 * fw, fw, e) * step(cls, 0.5) * busy;
      m3 += 0.3 * edgeLine * g;
      if (second < 0.5) filA = max(filA, max(b1, b2) * reach);
      else filB = max(filB, max(b1, b2) * reach * inter);
    }
    m3 += 1.2 * filA * filB;
    vec3 col = waveArches_compose(waveArches_ground(h), m1, 1.25, m2, 1.2, m3);
    return waveArches_lyric(col, fragNorm);
  }
`);

// ---------------------------------------------------------------------------
// 130 · Vesica Lattice
// ---------------------------------------------------------------------------

const VESICA_LATTICE_SOURCE = withKit('vesicaLattice', glsl`
  // Vesica Lattice — an interlaced lattice of overlapping circles. The lattice
  // is three-coloured: family 0 draws in stop 1, family 1 in stop 2, family 2
  // as stop-3 hairlines, and every node where outlines meet flares. The lattice
  // drifts three cells per winding (preserving the colouring) while each family
  // breathes a third of a cycle apart, so the loop closes exactly.
  // u_p.x cell size  u_p.y line width  u_p.z breathing  u_p.w node fire
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float cx = clamp(u_complexity, 0.0, 1.0);
    float busy = smoothstep(0.3, 1.0, cx);
    float e = vesicaLattice_edge();
    float sCell = u_p.x / mix(0.85, 1.10, cx);
    float lw = u_p.y * (1.1 - 0.3 * cx) + 0.3 * e;
    float breathe = u_p.z;
    float fire = u_p.w;
    float hz = pfbm(uv * 0.65 + vec2(3.9, 5.1), u_theta, u_R, 3, 1.2, u_seed.xy);
    float h = clamp(0.5 + 0.9 * hz, 0.0, 1.0);

    vec2 p = uv - vec2(3.0 * sCell * u_wind * u_phase, 0.0) + u_seed.zw * 0.01;
    float hy = sCell * 0.8660254;
    float jf = floor(p.y / hy);
    float iF = floor((p.x - jf * sCell * 0.5) / sCell);
    float fw = max(0.0022, 0.6 * e);
    float o0 = 0.0, o1 = 0.0, o2 = 0.0, cnt = 0.0, glow = 0.0;
    for (int dj = -2; dj <= 2; dj++) {
      for (int di = -2; di <= 2; di++) {
        float j = jf + float(dj);
        float i = iF + float(di);
        vec2 c = vec2((i + 0.5 * j) * sCell, j * hy);
        float cls = mod(i - j, 3.0);
        float R = sCell * (1.0 + 0.06 * breathe * sin(u_wind * u_theta + cls * TAU / 3.0));
        float dd = length(p - c) - R;
        float wl = cls < 1.5 ? lw * 0.66 : fw * mix(0.56, 0.42, busy);
        float o = vesicaLattice_band(dd, wl, e);
        cnt += vesicaLattice_band(dd, wl + 0.004, e);
        glow = max(glow, exp(-pow(dd / (lw * 5.0 + 0.01), 2.0)) * step(cls, 1.5));
        if (cls < 0.5) o0 = max(o0, o); else if (cls < 1.5) o1 = max(o1, o); else o2 = max(o2, o);
      }
    }
    // Light wash so the lattice reads as lit architecture, not wallpaper.
    float wash = 0.35 + 0.65 * smoothstep(0.15, 0.85, h);
    float node = smoothstep(1.55, 2.65, cnt);
    float m1 = max(o0 * (0.8 + 0.2 * h), 0.07 * glow * busy) * wash;
    float m2 = o1 * wash * (1.0 - 0.5 * o0) * mix(1.0, 0.62, busy);
    float m3 = (0.35 + 0.25 * busy) * o2 * wash + fire * 1.1 * node * (0.4 + 0.6 * wash);
    vec3 col = vesicaLattice_compose(vesicaLattice_ground(h), m1, 1.05, m2, 1.0, m3);
    return vesicaLattice_lyric(col, fragNorm);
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

export const WAVE_BOLD_ARC_A_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    ...MOTION,
    id: 121,
    slug: 'vault-choir',
    name: 'Vault Choir',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 63,
    params: [
      param('tiers', 'Tiers', 3, 6, 4, true, { integer: true }),
      param('thickness', 'Thickness', 0.012, 0.04, 0.024, true),
      param('weave', 'Weave', 0, 1, 0.5, false),
      param('glint', 'Glint', 0, 1, 0.7, false),
    ],
    fragmentSource: VAULT_CHOIR_SOURCE,
    tags: ['geometry', 'architectural', 'bold', 'multicolor', 'arc', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 122,
    slug: 'orbit-braid',
    name: 'Orbit Braid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 61,
    params: [
      param('braids', 'Braids', 2, 5, 3, true, { integer: true }),
      param('strandWidth', 'Strand width', 0.006, 0.024, 0.014, true),
      param('amplitude', 'Braid amplitude', 0, 1, 0.5, false),
      param('beads', 'Beads', 0, 1, 0.6, false),
    ],
    fragmentSource: ORBIT_BRAID_SOURCE,
    tags: ['geometry', 'orbital', 'braid', 'bold', 'multicolor', 'arc'],
  },
  {
    ...MOTION,
    id: 123,
    slug: 'prism-fan',
    name: 'Prism Fan',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 66,
    params: [
      param('wedges', 'Wedges', 4, 10, 6, true, { integer: true }),
      param('facetDepth', 'Facet depth', 0.08, 0.22, 0.13, true),
      param('spread', 'Spread', 0, 1, 0.45, false),
      param('edgeFire', 'Edge fire', 0, 1, 0.6, false),
    ],
    fragmentSource: PRISM_FAN_SOURCE,
    tags: ['geometry', 'prism', 'faceted', 'bold', 'multicolor', 'rays'],
  },
  {
    ...MOTION,
    id: 124,
    slug: 'spirograph-halo',
    name: 'Spirograph Halo',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 71,
    params: [
      param('ribbons', 'Ribbons', 3, 6, 4, true, { integer: true }),
      param('ribbonWidth', 'Ribbon width', 0.006, 0.024, 0.013, true),
      param('petalDepth', 'Petal depth', 0, 1, 0.55, false),
      param('filament', 'Filament', 0, 1, 0.6, false),
    ],
    fragmentSource: SPIROGRAPH_HALO_SOURCE,
    tags: ['geometry', 'spirograph', 'rosette', 'bold', 'multicolor', 'halo'],
  },
  {
    ...MOTION,
    id: 125,
    slug: 'harmonic-bands',
    name: 'Harmonic Bands',
    family: 'current',
    composition: 'field',
    defaultPaletteId: 68,
    params: [
      param('bands', 'Bands', 2, 5, 3, true, { integer: true }),
      param('amplitude', 'Amplitude', 0.03, 0.16, 0.08, true),
      param('twist', 'Twist', 0, 1, 0.6, false),
      param('crest', 'Crest', 0, 1, 0.6, false),
    ],
    fragmentSource: HARMONIC_BANDS_SOURCE,
    tags: ['ribbons', 'harmonic', 'bold', 'multicolor', 'sweeping', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 126,
    slug: 'rosette-glass',
    name: 'Rosette Glass',
    family: 'pane',
    composition: 'field',
    defaultPaletteId: 69,
    params: [
      param('petals', 'Petals', 6, 12, 8, true, { integer: true }),
      param('leadWidth', 'Lead width', 0.004, 0.016, 0.008, true),
      param('sunlight', 'Sunlight', 0, 1, 0.5, false),
      param('tracery', 'Tracery', 0, 1, 0.6, false),
    ],
    fragmentSource: ROSETTE_GLASS_SOURCE,
    tags: ['stained-glass', 'rosette', 'rose-window', 'bold', 'multicolor', 'pane'],
  },
  {
    ...MOTION,
    id: 127,
    slug: 'kinetic-rings',
    name: 'Kinetic Rings',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 72,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('dashWeight', 'Dash weight', 0.008, 0.026, 0.012, true),
      param('tickDensity', 'Tick density', 0, 1, 0.5, false),
      param('spark', 'Spark', 0, 1, 0.7, false),
    ],
    fragmentSource: KINETIC_RINGS_SOURCE,
    tags: ['geometry', 'kinetic', 'rings', 'bold', 'multicolor', 'arc'],
  },
  {
    ...MOTION,
    id: 128,
    slug: 'light-ribs',
    name: 'Light Ribs',
    family: 'form',
    composition: 'columns',
    defaultPaletteId: 64,
    params: [
      param('bayWidth', 'Bay width', 0.45, 1.0, 0.7, true),
      param('ribWidth', 'Rib width', 0.006, 0.02, 0.011, true),
      param('nested', 'Nested ribs', 1, 4, 2, false, { integer: true }),
      param('pulse', 'Pulse', 0, 1, 0.7, false),
    ],
    fragmentSource: LIGHT_RIBS_SOURCE,
    tags: ['geometry', 'architectural', 'gothic', 'vault', 'bold', 'multicolor'],
  },
  {
    ...MOTION,
    id: 129,
    slug: 'wave-arches',
    name: 'Wave Arches',
    family: 'current',
    composition: 'field',
    defaultPaletteId: 62,
    params: [
      param('spacing', 'Spacing', 0.1, 0.24, 0.17, true),
      param('waveDepth', 'Wave depth', 0, 1, 0.5, true),
      param('interference', 'Interference', 0, 1, 0.55, false),
      param('filament', 'Filament', 0, 1, 0.7, false),
    ],
    fragmentSource: WAVE_ARCHES_SOURCE,
    tags: ['arches', 'ripples', 'interference', 'bold', 'multicolor', 'arc'],
  },
  {
    ...MOTION,
    id: 130,
    slug: 'vesica-lattice',
    name: 'Vesica Lattice',
    family: 'pane',
    composition: 'field',
    defaultPaletteId: 70,
    params: [
      param('cellSize', 'Cell size', 0.3, 0.6, 0.42, true),
      param('lineWidth', 'Line width', 0.003, 0.012, 0.007, true),
      param('breathing', 'Breathing', 0, 1, 0.5, false),
      param('nodeFire', 'Node fire', 0, 1, 0.7, false),
    ],
    fragmentSource: VESICA_LATTICE_SOURCE,
    tags: ['lattice', 'sacred-geometry', 'interlace', 'bold', 'multicolor', 'pane'],
  },
] satisfies LookManifest[]);
