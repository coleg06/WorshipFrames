// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

/**
 * Sacred light studies, IDs 37-52: volumetric rays, glass, caustics and
 * celestial light. Every Look is original procedural work by Beam Networks.
 *
 * Loop contract. Every animated term is a closed path in the loop phase:
 *   - the phase is read as fract(u_phase), so phase 1.0 is bit-identical to 0.0;
 *   - E motion uses the stdlib anchored torus noise (pnoise/pfbm/pcurl);
 *   - W motion uses whole windings (u_wind * phase, integer multiples of TAU);
 *   - O motion uses whole harmonics (u_osc * theta).
 * At u_speed == 0 the phase, radius, winding and harmonic are all forced to 0,
 * so every frame is the same still. Particle lifetimes use a bump that is flat
 * to all orders at its wrapped endpoints, so the lifetime wrap is invisible.
 *
 * Lyric room. A shared C1 soft-knee OKLab shoulder keeps lightness below 0.239
 * across the middle 70% of the picture height (dark ground by construction),
 * lets sparse highlights rise to at most L 0.40 there, and reserves full light
 * for the top and bottom edges. The knee never hard-clips, so no posterizing.
 * A luminance knee then bounds every pixel to Y < 0.25.
 * All feature widths are clamped to whole output pixels (wider when
 * camera-safe) and at least 1.25 render pixels, so nothing aliases at preview
 * or delivery size.
 */

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/** Per-Look helpers, prefixed with the Look ID so sources concatenate safely. */
function sacredSource(id: number, source: string): string {
  const p = `wf${id}`;
  return `
float ${p}_ph() { return u_speed == 0.0 ? 0.0 : fract(u_phase); }
float ${p}_th() { return TAU * ${p}_ph(); }
float ${p}_wind() { return u_speed == 0.0 ? 0.0 : u_wind; }
float ${p}_osc() { return u_speed == 0.0 ? 0.0 : u_osc; }
float ${p}_rad() { return u_speed == 0.0 ? 0.0 : u_R; }
vec2 ${p}_view() { return u_resolution / min(u_resolution.x, u_resolution.y); }
float ${p}_px() { return 1.0 / max(u_pxScale * min(u_resolution.x, u_resolution.y), 1.0); }
float ${p}_rpx() { return 1.0 / max(min(u_resolution.x, u_resolution.y), 1.0); }
// Smallest safe feature size: whole output pixels (x1.5 camera-safe), >= 1.25 render px.
float ${p}_aa(float outPx) {
  return max(outPx * ${p}_px() * mix(1.0, 1.5, u_cameraSafe), 1.25 * ${p}_rpx());
}
// Lifetime envelope: 0 at both ends, 1 at mid-life, flat to all orders at the wrap.
float ${p}_bump(float age) {
  if (age <= 0.0 || age >= 1.0) return 0.0;
  return exp(4.0 - 1.0 / max(age * (1.0 - age), 0.0001));
}
vec3 ${p}_grade(vec3 c, vec2 fn, float lift) {
  vec3 lab = linearToOklab(max(c, vec3(0.0)));
  float edge = smoothstep(0.35, 0.49, abs(fn.y - 0.5));
  float ceiling = mix(mix(0.239, 0.40, clamp(lift, 0.0, 1.0)), 0.60, edge);
  // C1 soft knee: identity up to 55% of the ceiling, then an exponential
  // approach that never clips, so gradients survive instead of posterizing.
  float knee = 0.55 * ceiling;
  float x = max(lab.x, 0.0);
  float L = x < knee ? x : knee + (ceiling - knee) * (1.0 - exp(-(x - knee) / (ceiling - knee)));
  lab *= L / max(x, 0.00001);
  c = max(oklabToLinear(lab), vec3(0.0));
  return c / (1.0 + luma709(c) / 0.25);
}
vec3 ${p}_tone(float t, vec2 fn, float lift) {
  return ${p}_grade(samplePalette(clamp(t, 0.0, 1.0)), fn, lift);
}
` + source;
}

// 37 - Cathedral God Rays. Volumetric shafts fanning from a high clerestory.
const GOD_RAYS_SOURCE = sacredSource(37, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf37_view();
    float th = wf37_th(), R = wf37_rad(), O = wf37_osc();
    // One clerestory per ~16:9 bay, so ultrawide walls stay lit end to end.
    // Busyness: a second, opposite window per bay fades in above 0.55.
    float nB = clamp(floor(view.x / 1.7 + 0.5), 1.0, 3.0);
    float bayW = view.x / nB;
    float second = smoothstep(0.55, 0.95, u_complexity);
    float light = 0.0, window = 0.0;
    for (int w = 0; w < 6; w++) {
      float fw = float(w);
      float bay = floor(fw * 0.5);
      if (bay >= nB) break;
      float alt = fw - 2.0 * bay;
      float gain = alt < 0.5 ? 1.0 : 0.45 * second;
      if (gain <= 0.0) continue;
      float bc = (bay + 0.5 - 0.5 * nB) * bayW;
      float sx = (alt < 0.5 ? u_p.z : 0.12 - 0.85 * u_p.z) * min(bayW, 1.7778);
      vec2 src = vec2(bc + sx, 0.5 * view.y + 0.30);
      vec2 d = uv - src;
      float dist = length(d);
      float ang = atan(d.x, max(-d.y, 0.001));
      float aim = atan(-0.55 * sx, 1.0);
      float sway = 0.03 * sin(O * th + u_seed.x + 2.1 * fw);
      float a = (ang - aim - sway) / max(u_p.y, 0.05);
      float fan = exp(-1.6 * a * a);
      float s = pfbm(vec2(ang * 9.0, dist * 0.35) + vec2(7.0 * fw, 0.0), th, R, 3, 1.15,
                     u_seed.xy + vec2(11.0 * fw));
      float streak = mix(0.3, 1.0, smoothstep(-0.45, 0.75, s));
      // Mullion shadows: dark angular bars that sharpen with busyness.
      float bars = sin(ang * 14.0 + u_seed.y + 1.3 * fw);
      float mull = 1.0 - mix(0.25, 0.6, u_complexity) * exp(-pow(bars / 0.3, 2.0));
      float fall = exp(-max(dist - 0.3, 0.0) * 0.95);
      light += gain * fan * streak * mull * fall;
      window += gain * exp(-dist * dist * 7.0);
    }
    float haze = 1.0 + u_p.w * 0.35 * pfbm(uv * 1.3 + 3.0, th, R * 0.7, 2, 1.1, u_seed.zw);
    float tone = 0.02 + u_p.x * 0.6 * light * haze + 0.2 * window;
    return wf37_tone(tone, fragNorm, 0.0);
  }
`);

// 38 - Rose Window. Tracery rose at the head of the nave; glass breathes with cloud light.
const ROSE_WINDOW_SOURCE = sacredSource(38, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf38_view();
    float th = wf38_th(), R = wf38_rad(), O = wf38_osc();
    float Rw = u_p.y;
    vec2 C = vec2(0.0, 0.5 * view.y - 0.10);
    vec2 p = uv - C;
    float r = length(p) / Rw;
    float a = atan(p.y, p.x);
    // Busyness sets the tracery order (always even, so the atan seam is a lead line).
    float N = 2.0 * floor(mix(4.0, 8.0, u_complexity) + 0.5);
    float lead = wf38_aa(1.5) / Rw + 0.007;
    float zone = r < 0.16 ? 0.0 : (r < 0.56 ? 1.0 : 2.0);
    float seg = zone < 1.5 ? N : 2.0 * N;
    float s = a * seg / TAU;
    float v = 2.0 * (fract(s) - 0.5);
    float cell = mod(floor(s), seg);
    float r0 = zone < 1.5 ? 0.16 : 0.56;
    float r1 = zone < 1.5 ? 0.56 : 1.0;
    float u = clamp((r - r0) / (r1 - r0), 0.0, 1.0);
    float halfArc = 3.14159265 / seg * r;
    float dl;
    if (zone < 0.5) {
      dl = 0.16 - r;
    } else {
      // Petals: rounded at the hub end, drawn to a point at the rim.
      float prof = zone < 1.5 ? sqrt(max(sin(3.14159265 * u), 0.0))
                              : pow(max(sin(3.14159265 * min(u * 1.12, 1.0)), 0.0), 0.7) * (1.0 - 0.3 * u);
      dl = min((0.86 * prof - abs(v)) * halfArc, min(u, 1.0 - u) * (r1 - r0));
    }
    float glassMask = smoothstep(0.5 * lead, 1.5 * lead, dl);
    // Busier tracery splits each outer lancet into two lights.
    float split = smoothstep(0.35, 0.8, u_complexity) * step(1.5, zone);
    glassMask *= 1.0 - split * (1.0 - smoothstep(0.5 * lead, 1.5 * lead, abs(v) * halfArc));
    float inside = 1.0 - smoothstep(1.0, 1.0 + lead, r);
    float h = hash12(vec2(cell + 17.0 * zone, u_seed.x));
    float cloud = pfbm(p * 2.4, th, R, 3, 1.1, u_seed.zw);
    float shimmer = 0.85 + 0.15 * sin(O * th + TAU * h);
    float glow = (0.55 + 0.45 * smoothstep(-0.45, 0.55, cloud)) * shimmer;
    float eye = exp(-r * r * 40.0);
    vec3 glass = samplePalette(zone < 0.5 ? 0.95 : mix(0.4, 1.0, h)) * glow * u_p.x * (0.55 + 0.45 * u + 0.8 * eye);
    vec3 stone = samplePalette(0.03) * (0.92 + 0.08 * pfbm(uv * 3.0, 0.0, 0.0, 2, 1.0, u_seed.yx));
    float rimLit = exp(-pow((r - 1.0) * 7.0, 2.0)) + 0.6 * exp(-pow((r - 0.56) * 14.0, 2.0));
    vec3 tracery = samplePalette(0.0) * 1.1 + samplePalette(0.6) * 0.08 * rimLit;
    vec3 col = mix(stone, mix(tracery, glass, glassMask), inside);
    // Coloured spill: light carried down into the nave haze below the rose.
    float below = max(-p.y, 0.0);
    float spillAng = atan(p.x, max(-p.y, 0.001));
    float spillTone = 0.5 + 0.5 * cos(0.5 * N * spillAng + u_seed.z);
    float spill = (1.0 - inside) * u_p.z * exp(-below * 2.2) * exp(-spillAng * spillAng * 3.0);
    col += samplePalette(mix(0.5, 0.95, spillTone)) * spill * 0.12 * (0.75 + 0.25 * cloud);
    return wf38_grade(col, fragNorm, 0.0);
  }
`);

// 39 - Font Caustics. Water-light rippling across a stone floor, echoed on the vault.
const FONT_CAUSTICS_SOURCE = sacredSource(39, glsl`
  // A noise zero-crossing drawn as a line; widened (and dimmed) to stay >= 1.2 px.
  float wf39_line(float n, float sharp) {
    float w = max(sharp, 1.2 * fwidth(n));
    return exp(-pow(n / w, 2.0)) * (sharp / w);
  }
  float wf39_caustic(vec2 q, float th, float R, float sharp, vec2 seed) {
    vec2 w = pcurl(q * 0.45, th, R * 0.6, seed) * 0.07;
    float n1 = pnoise((q + w) * 1.6, th, R, seed.yx + 3.0);
    float n2 = pnoise((q - w) * 2.3 + 5.3, th, R * 1.3, seed + 9.0);
    float l1 = wf39_line(n1, sharp);
    float l2 = wf39_line(n2, 0.85 * sharp);
    return l1 + mix(0.2, 0.8, u_complexity) * l2 + 0.8 * l1 * l2;
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float th = wf39_th(), R = wf39_rad();
    float y = fragNorm.y;
    float scale = u_p.y * wfDensity();
    // Floor plane in perspective, fading out before the vanishing line.
    float depth = 0.32 / max(0.46 - y, 0.02);
    float floorMask = 1.0 - smoothstep(0.30, 0.44, y);
    float fade = exp(-max(depth - 0.7, 0.0) * 0.85);
    vec2 fp = vec2(uv.x * depth, depth) * scale;
    float floorC = floorMask * fade * wf39_caustic(fp, th, R, 0.045, u_seed.xy);
    // Vault: the same water, softer and dimmer, thrown up onto the ceiling.
    float cdepth = 0.30 / max(y - 0.54, 0.02);
    float ceilMask = smoothstep(0.62, 0.8, y);
    float cfade = exp(-max(cdepth - 0.6, 0.0) * 0.9);
    vec2 cp = vec2(uv.x * cdepth, cdepth) * scale * 0.7 + vec2(3.1, 9.7);
    float ceilC = ceilMask * cfade * wf39_caustic(cp, th, R * 0.8, 0.09, u_seed.zw);
    float water = floorMask * fade * (0.6 + 0.4 * pfbm(fp * 0.5, th, R * 0.5, 2, 1.1, u_seed.wz));
    vec3 col = samplePalette(0.03);
    col += samplePalette(0.4) * 0.08 * water;
    col += samplePalette(0.92) * u_p.x * 0.42 * floorC;
    col += samplePalette(0.75) * u_p.z * 0.16 * ceilC;
    return wf39_grade(col, fragNorm, 0.0);
  }
`);

// 40 - Spotlight Motes. Gold dust that only shows where the cones of light catch it.
const SPOTLIGHT_MOTES_SOURCE = sacredSource(40, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf40_view();
    float th = wf40_th(), R = wf40_rad(), W = wf40_wind(), ph = wf40_ph();
    float nC = clamp(floor(view.x * mix(1.2, 2.4, u_complexity) + 0.5), 1.0, 8.0);
    float top = 0.5 * view.y + 0.12;
    float down = max(top - uv.y, 0.0);
    float cones = 0.0;
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi >= nC) break;
      float cx = ((fi + 0.5) / nC - 0.5) * view.x * 0.92;
      float tilt = (hash12(vec2(fi, u_seed.x)) - 0.5) * 0.5;
      float width = 0.035 + 0.16 * down;
      float x = (uv.x - cx - tilt * down) / width;
      cones += exp(-x * x) * exp(-down * 0.6);
    }
    float hz = 0.72 + 0.28 * pfbm(uv * vec2(1.5, 0.8), th, R, 3, 1.1, u_seed.zw);
    float nM = clamp(floor(mix(14.0, 56.0, u_complexity) * nC / 3.0), 6.0, 64.0);
    float motes = 0.0;
    for (int j = 0; j < 64; j++) {
      float fj = float(j);
      if (fj >= nM) break;
      vec2 h1 = hash22(vec2(fj + 3.7, u_seed.y));
      vec2 h2 = hash22(vec2(fj + 41.3, u_seed.z));
      float age = fract(W * ph + h1.y);
      float life = wf40_bump(age);
      if (life <= 0.0) continue;
      float ci = min(floor(h1.x * nC), nC - 1.0);
      float cx = ((ci + 0.5) / nC - 0.5) * view.x * 0.92;
      float tilt = (hash12(vec2(ci, u_seed.x)) - 0.5) * 0.5;
      float md = mix(0.18, 1.0, h2.x) * view.y + 0.22 * (age - 0.5);
      float width = 0.035 + 0.16 * md;
      float lateral = (h2.y - 0.5) * 1.4 * width + 0.02 * sin(TAU * 2.0 * age + TAU * h1.x);
      vec2 pos = vec2(cx + tilt * md + lateral, top - md);
      float rad = max(0.0045 * u_p.z * mix(0.7, 1.4, h2.y), wf40_aa(2.5));
      vec2 dd = (uv - pos) / rad;
      float q = dot(dd, dd);
      float lit = exp(-pow(lateral / width, 2.0)) * exp(-md * 0.6);
      motes += (exp(-q) + 0.22 * exp(-0.15 * q)) * life * lit;
    }
    float tone = 0.02 + u_p.x * 0.5 * mix(1.0, 0.7, u_complexity) * cones * hz + u_p.y * 0.9 * motes;
    return wf40_tone(tone, fragNorm, clamp(motes, 0.0, 1.0));
  }
`);

// 41 - Celestial Nebula. Warped gas clouds and filaments across a deep starfield.
const CELESTIAL_NEBULA_SOURCE = sacredSource(41, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float th = wf41_th(), R = wf41_rad();
    vec2 q = uv * 0.85;
    vec2 w = vec2(pfbm(q, th, R * 0.8, 3, 1.1, u_seed.xy),
                  pfbm(q + vec2(5.2, 1.3), th, R * 0.8, 3, 1.1, u_seed.zw));
    float n = pfbm(q + u_p.z * 0.55 * w, th, R, 4, 1.15, u_seed.yz);
    float dens = smoothstep(-0.1, 0.65, n);
    float ridge = pfbm(q * 1.9 + 0.8 * w, th, R * 1.1, 3, 1.1, u_seed.wx);
    float fil = pow(max(0.0, 1.0 - abs(ridge) * 3.2), 3.0) * dens;
    float frame = 0.45 + 0.55 * smoothstep(0.08, 0.45, abs(fragNorm.y - 0.5));
    vec3 col = samplePalette(0.025);
    col += samplePalette(mix(0.36, 0.72, smoothstep(-0.4, 0.4, w.x))) * dens * frame * u_p.x * 0.3;
    col += samplePalette(0.95) * fil * frame * u_p.x * 0.30 * mix(0.4, 1.0, u_complexity);
    // Stars: one candidate per cell, held well inside the cell so no neighbour lookups.
    float cellS = 0.045 / sqrt(wfDensity());
    vec2 g = uv / cellS + u_seed.xy;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 h = hash22(id + vec2(u_seed.w, 3.0));
    vec2 off = (hash22(id + vec2(7.7, u_seed.z)) - 0.5) * 0.5;
    float present = step(1.0 - mix(0.05, 0.5, u_p.y), h.x);
    float rad = min(max(mix(0.035, 0.07, h.y), wf41_aa(1.6) / cellS), 0.09);
    vec2 d = (f - off) / rad;
    float tw = 0.8 + 0.2 * pnoise(id * 0.37, th, R * 2.0, u_seed.zw);
    float star = present * exp(-dot(d, d)) * mix(0.35, 1.0, h.y * h.y) * tw;
    col += samplePalette(0.97) * star * 0.9;
    return wf41_grade(col, fragNorm, star);
  }
`);

// 42 - Eclipse Corona. Pearl streamers, a chromosphere rim and a travelling diamond bead.
const ECLIPSE_CORONA_SOURCE = sacredSource(42, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf42_view();
    float th = wf42_th(), R = wf42_rad(), W = wf42_wind();
    vec2 C = vec2(0.0, 0.5 * view.y - 0.30);
    float rd = u_p.z;
    vec2 p = uv - C;
    float r = length(p);
    vec2 dir = p / max(r, 0.0001);
    float out_ = max(r - rd, 0.0);
    float s1 = pnoise(dir * 2.2 * wfDensity(), th, R, u_seed.xy);
    float s2 = pnoise(dir * 5.5 * wfDensity() + 3.0, th, R * 1.3, u_seed.zw);
    float streak = max(0.55 + 0.45 * s1 + 0.3 * u_complexity * s2, 0.0);
    float reach = u_p.y * (0.06 + 0.16 * smoothstep(-0.5, 0.8, s1 + 0.4 * s2));
    float corona = exp(-out_ / max(reach, 0.01)) * streak;
    float inner = exp(-out_ / 0.025);
    float rimW = wf42_aa(2.5);
    float rim = exp(-pow((r - rd) / rimW, 2.0));
    float disc = smoothstep(rd + rimW, rd - rimW, r);
    float ba = W * th + TAU * u_seed.x / 64.0;
    vec2 bp = C + rd * vec2(cos(ba), sin(ba));
    vec2 bd = uv - bp;
    float bw = max(0.011, wf42_aa(3.0));
    float bead = exp(-dot(bd, bd) / (bw * bw));
    float flareW = wf42_aa(1.5);
    float flare = exp(-pow(bd.y / flareW, 2.0)) * exp(-abs(bd.x) * 16.0)
                + exp(-pow(bd.x / flareW, 2.0)) * exp(-abs(bd.y) * 22.0);
    flare *= 0.35 * smoothstep(0.3, 1.0, u_complexity);
    float earthshine = 0.02 * (0.7 + 0.3 * pfbm(p * 9.0, 0.0, 0.0, 2, 1.0, u_seed.wz));
    vec3 col = samplePalette(0.02) * (0.8 + 0.2 * fragNorm.y);
    col += samplePalette(mix(0.62, 0.9, s1 * 0.5 + 0.5)) * u_p.x * (0.4 * corona + 0.25 * inner) * (1.0 - disc);
    col += samplePalette(0.98) * (0.85 * rim * u_p.x + 0.9 * bead + flare);
    col = mix(col, samplePalette(0.05) * (0.5 + earthshine * 20.0) + samplePalette(0.98) * rim * 0.6, disc);
    return wf42_grade(col, fragNorm, clamp(rim + bead, 0.0, 1.0));
  }
`);

// 43 - Incense Ribbons. Thin smoke lifting and twisting from hidden censers.
const INCENSE_RIBBONS_SOURCE = sacredSource(43, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf43_view();
    float th = wf43_th(), R = wf43_rad(), W = wf43_wind();
    float n = clamp(floor(view.x * mix(1.1, 3.0, u_complexity) + 0.5), 1.0, 9.0);
    float hgt = fragNorm.y;
    float y = uv.y;
    float smoke = 0.0;
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 h = hash22(vec2(fi + 2.3, u_seed.x));
      vec2 h2 = hash22(vec2(fi + 9.1, u_seed.y));
      float x0 = ((fi + 0.5) / n - 0.5) * view.x * 0.9 + (h.x - 0.5) * 0.12;
      float k1 = 0.9 + 0.5 * h.y, k2 = 2.1 + 0.8 * h2.y;
      float a1 = TAU * y * k1 - W * th + TAU * h2.x;
      float a2 = TAU * y * k2 - 2.0 * W * th + TAU * h.y;
      float amp = u_p.y * (0.015 + 0.15 * hgt);
      float xc = x0 + amp * (sin(a1) + 0.45 * sin(a2))
               + 0.06 * hgt * pnoise(vec2(fi * 3.1, y * 1.2), th, R, u_seed.zw);
      float slope = amp * TAU * (k1 * cos(a1) + 0.45 * k2 * cos(a2));
      float d = (uv.x - xc) / sqrt(1.0 + slope * slope);
      float twist = 0.55 + 0.45 * cos(TAU * y * (3.0 + h.x) - 3.0 * W * th + TAU * h2.y);
      float w = max(u_p.z * (0.006 + 0.05 * hgt) * mix(0.45, 1.0, twist), wf43_aa(2.0));
      float body = exp(-pow(d / w, 2.0)) * sqrt(0.012 / (0.006 + 0.05 * hgt));
      float rise = smoothstep(0.0, 0.12, hgt) * (1.0 - smoothstep(0.55, 1.0, hgt));
      smoke += body * rise * mix(0.6, 1.0, twist);
    }
    float censer = exp(-hgt / 0.09) * (0.8 + 0.2 * pfbm(vec2(uv.x * 2.0, 0.0), th, R, 2, 1.1, u_seed.xw));
    float tone = 0.02 + u_p.x * 0.55 * smoke + 0.28 * censer;
    return wf43_tone(tone, fragNorm, 0.0);
  }
`);

// 44 - Altar Brass Bokeh. Out-of-focus brass and candle glints through a rounded hex iris.
const ALTAR_BOKEH_SOURCE = sacredSource(44, glsl`
  float wf44_iris(vec2 p) {
    vec2 a = abs(p);
    return mix(max(a.x * 0.8660254 + a.y * 0.5, a.y), length(p), 0.3);
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf44_view();
    float th = wf44_th(), R = wf44_rad(), O = wf44_osc();
    float n = clamp(floor(mix(7.0, 30.0, u_complexity) * (0.4 + 0.6 * view.x / 1.7778) + 0.5), 4.0, 40.0);
    vec3 col = samplePalette(0.025) * (0.75 + 0.25 * (1.0 - fragNorm.y));
    for (int i = 0; i < 40; i++) {
      float fi = float(i);
      if (fi >= n) break;
      vec2 h1 = hash22(vec2(fi + 1.9, u_seed.x));
      vec2 h2 = hash22(vec2(fi + 23.4, u_seed.y));
      vec2 h3 = hash22(vec2(fi + 57.1, u_seed.z));
      float yN = h1.y < 0.7 ? mix(0.03, 0.26, h2.x) : mix(0.84, 0.99, h2.x);
      vec2 pos = vec2((h1.x - 0.5) * view.x * 1.05, (yN - 0.5) * view.y);
      float drift = O * th + TAU * h3.x;
      pos += 0.012 * vec2(cos(drift), sin(drift));
      float rad = u_p.y * mix(0.5, 1.6, h2.y * h2.y);
      float soft = max(rad * 0.1, wf44_aa(2.0));
      float hd = wf44_iris(uv - pos);
      float body = 1.0 - smoothstep(rad - soft, rad + soft, hd);
      if (body <= 0.0) continue;
      // Brighter onion-ring rim and a faint lens-dust interior.
      float rim = smoothstep(rad - 5.0 * soft, rad - soft, hd);
      float dust = 0.88 + 0.12 * pnoise((uv - pos) / rad * 3.0, 0.0, 0.0, h1 * 40.0);
      float tw = 0.78 + 0.22 * sin(O * th + TAU * h3.y);
      float e = body * (0.22 + 0.78 * rim * rim) * dust * tw * mix(0.35, 1.0, h3.x);
      col += samplePalette(mix(0.62, 1.0, h3.x)) * e * u_p.x * 0.32;
    }
    // Brass rail: a broken soft gleam rather than a drawn line.
    float gleamY = (fragNorm.y - 0.29) * view.y;
    float spark = smoothstep(0.25, 0.85, 0.5 + 0.5 * pnoise(vec2(uv.x * 4.0, 0.5), th, R, u_seed.zw));
    float gleam = exp(-pow(gleamY / max(0.008, wf44_aa(2.0)), 2.0)) * (0.25 + 0.75 * spark);
    col += samplePalette(0.85) * gleam * u_p.z * 0.1;
    return wf44_grade(col, fragNorm, 0.0);
  }
`);

// 45 - Prism Sunbeam. A dusty sunbeam split into spectral arcs above the room.
const PRISM_SUNBEAM_SOURCE = sacredSource(45, glsl`
  vec3 wf45_spectrum(float t) {
    float h = mix(5.2, 0.45, t);
    return max(oklabToLinear(vec3(0.66, 0.12 * cos(h), 0.12 * sin(h))), vec3(0.0));
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf45_view();
    float th = wf45_th(), R = wf45_rad(), O = wf45_osc();
    vec3 col = samplePalette(0.025);
    // Sunbeam from the upper-left corner.
    vec2 src = vec2(-0.5 * view.x - 0.05, 0.5 * view.y + 0.08);
    vec2 dir = normalize(vec2(1.0, -0.42 - 0.04 * sin(O * th)));
    vec2 rel = uv - src;
    float along = dot(rel, dir);
    float across = dot(rel, vec2(-dir.y, dir.x));
    float bw = 0.05 + 0.10 * max(along, 0.0);
    float motes = 0.72 + 0.28 * pfbm(uv * 2.0, th, R, 3, 1.1, u_seed.xy);
    float beam = exp(-pow(across / bw, 2.0)) * exp(-max(along, 0.0) * 0.55) * smoothstep(-0.05, 0.1, along);
    col += samplePalette(0.9) * beam * motes * u_p.y * 0.32;
    // Dust glitter inside the beam: one candidate per cell, density follows busyness.
    float cellS = 0.04;
    vec2 g = uv / cellS + u_seed.zw;
    vec2 gid = floor(g);
    vec2 gh = hash22(gid + vec2(u_seed.y, 2.0));
    vec2 gd = (fract(g) - 0.5 - (hash22(gid + 6.3) - 0.5) * 0.5) / min(max(0.05, wf45_aa(1.5) / cellS), 0.09);
    float tw = 0.6 + 0.4 * pnoise(gid * 0.41, th, R * 2.0, u_seed.xy);
    float glitter = step(1.0 - mix(0.0, 0.45, u_complexity), gh.x) * exp(-dot(gd, gd)) * tw * beam;
    col += samplePalette(0.98) * glitter * u_p.y * 0.7;
    // Spectral arcs.
    vec2 C = vec2(0.22 * view.x, -0.5 * view.y - 0.62);
    float Rarc = view.y + 0.42 + 0.012 * sin(O * th + 1.3);
    vec2 rc = uv - C;
    float r = length(rc);
    float s = (r - Rarc) / u_p.z;
    float band = smoothstep(-0.25, 0.1, s) * (1.0 - smoothstep(0.9, 1.25, s));
    vec2 ad = rc / max(r, 0.0001);
    float sh = 0.7 + 0.3 * pnoise(ad * 6.0 * wfDensity(), th, R * 1.2, u_seed.zw);
    float lift = 0.45 + 0.55 * smoothstep(0.2, 0.85, fragNorm.y);
    vec3 tint = samplePalette(0.85);
    vec3 spec = mix(wf45_spectrum(clamp(s, 0.0, 1.0)), tint, 0.3);
    col += spec * band * sh * lift * u_p.x * 0.42;
    // Supernumerary bands inside the main arc on busier settings.
    float sup = exp(-pow((s + 0.45) / 0.12, 2.0)) + 0.6 * exp(-pow((s + 0.85) / 0.1, 2.0));
    col += mix(wf45_spectrum(0.15), tint, 0.4) * sup * sh * lift * u_p.x * 0.22 * smoothstep(0.35, 0.95, u_complexity);
    return wf45_grade(col, fragNorm, 0.0);
  }
`);

// 46 - Aurora Veil. Folded light curtains over a sleeping gothic skyline.
const AURORA_VEIL_SOURCE = sacredSource(46, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf46_view();
    float th = wf46_th(), R = wf46_rad(), W = wf46_wind();
    float top = 0.5 * view.y;
    vec3 col = samplePalette(0.015) * (0.75 + 0.25 * fragNorm.y);
    // A few fixed stars behind the veil.
    float cellS = 0.06;
    vec2 g = uv / cellS + u_seed.zw;
    vec2 sid = floor(g);
    vec2 sh = hash22(sid + vec2(u_seed.x, 5.0));
    vec2 sd = (fract(g) - 0.5 - (hash22(sid + 9.1) - 0.5) * 0.5) / min(max(0.05, wf46_aa(1.4) / cellS), 0.09);
    col += samplePalette(0.95) * step(0.8, sh.x) * exp(-dot(sd, sd)) * mix(0.2, 0.6, sh.y) * smoothstep(0.35, 0.7, fragNorm.y);
    float nCur = floor(mix(1.0, 3.0, u_complexity) + 0.5);
    float pitch = max(0.05 / wfDensity(), wf46_aa(8.0));
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      if (fk >= nCur) break;
      float wave = 0.09 * pfbm(vec2(uv.x * 0.55 + 7.0 * fk, 0.3 * fk), th, R, 3, 1.1, u_seed.xy + 5.0 * fk)
                 + 0.03 * sin(TAU * uv.x / (0.9 + 0.3 * fk) - W * th + fk);
      float baseY = top - u_p.y - 0.05 * fk + wave;
      float hgt = uv.y - baseY;
      float lower = exp(-pow(min(hgt, 0.0) / 0.02, 2.0));
      float upper = exp(-max(hgt, 0.0) / (0.09 + 0.04 * fk));
      float fold = 0.35 + 0.65 * smoothstep(-0.35, 0.45, pfbm(vec2(uv.x * 1.4 + 3.0 * fk, 1.7 * fk), th, R * 1.2, 2, 1.1, u_seed.zw + fk));
      float sx = uv.x + 0.6 * wave;
      float stripe = 0.5 + 0.5 * sin(TAU * sx / pitch - W * th + 2.0 * fk);
      float grain = 0.5 + 0.5 * pnoise(vec2(sx * 9.0 * wfDensity(), hgt * 0.6), th, R * 1.5, u_seed.zw + fk);
      float rays = 0.2 + 0.8 * smoothstep(0.25, 0.85, 0.4 * stripe + 0.6 * grain);
      float edgeLine = exp(-pow(hgt / 0.016, 2.0));
      float hue = mix(0.82, 0.42, smoothstep(0.0, 0.25, hgt));
      col += samplePalette(hue) * (lower * upper * rays + 0.6 * edgeLine) * fold * u_p.x * 0.4 * (1.0 - 0.3 * fk);
    }
    // Sleeping skyline: towers and spires, anti-aliased in both axes.
    float yb = uv.y + 0.5 * view.y;
    float cw = 0.34;
    float aa = wf46_aa(1.5);
    float cx = uv.x / cw + u_seed.w;
    float cid = floor(cx);
    float f = fract(cx) - 0.5;
    vec2 hh = hash22(vec2(cid, u_seed.w + 3.0));
    float base = 0.07 + 0.03 * hh.x;
    float tw = mix(0.12, 0.24, hh.y);
    float towerTop = base + 0.05 + 0.09 * hh.x;
    float spireH = step(0.45, hh.y) * 0.10;
    float xin = 1.0 - smoothstep(tw - aa / cw, tw + aa / cw, abs(f));
    float roof = towerTop + spireH * max(1.0 - abs(f) / tw, 0.0);
    float slope = spireH / (tw * cw);
    float towerMask = xin * smoothstep(roof + aa * sqrt(1.0 + slope * slope), roof - aa, yb);
    float groundMask = smoothstep(base + aa, base - aa, yb);
    float sil = max(towerMask, groundMask) * u_p.z;
    col += samplePalette(0.55) * exp(-max(yb - base, 0.0) / 0.1) * 0.035;
    float win = xin * step(0.45, hh.y) * smoothstep(0.3, 0.8, u_complexity)
              * exp(-pow(f / (0.22 * tw), 2.0)) * exp(-pow((yb - base - 0.035) / 0.014, 2.0));
    col = mix(col, samplePalette(0.0) * 0.35 + samplePalette(0.9) * 0.12 * win, sil);
    return wf46_grade(col, fragNorm, 0.0);
  }
`);

// 47 - Halo Rings. Thin luminous halos rising out of a crown of light.
const HALO_RINGS_SOURCE = sacredSource(47, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf47_view();
    float th = wf47_th(), R = wf47_rad(), W = wf47_wind(), ph = wf47_ph();
    vec2 C = vec2(0.0, 0.5 * view.y - 0.26);
    vec2 p = uv - C;
    float tilt = u_p.y;
    vec2 e = vec2(p.x, p.y / tilt);
    float re = length(e);
    float grad = length(vec2(p.x, p.y / (tilt * tilt))) / max(re, 0.0001);
    float a = atan(e.y, e.x);
    float n = floor(mix(3.0, 8.0, u_complexity) + 0.5);
    float maxR = 0.6 * max(view.x, view.y);
    float rings = 0.0;
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi >= n) break;
      float life = fract(W * ph + fi / n);
      float env = wf47_bump(life);
      if (env <= 0.0) continue;
      float rad = mix(0.06, maxR, pow(life, 1.3));
      float w = max(u_p.z * 0.004 * (1.0 + 2.0 * life), wf47_aa(2.0));
      float d = (re - rad) / max(grad, 0.0001);
      float ring = exp(-pow(d / w, 2.0)) * sqrt(0.004 / w);
      float beads = 1.0 + 0.8 * smoothstep(0.5, 1.0, u_complexity) * pow(0.5 + 0.5 * cos(6.0 * a + W * th + fi), 4.0);
      rings += ring * env * beads * (1.0 - 0.5 * life);
    }
    float crown = exp(-pow(re / 0.12, 2.0)) * (0.85 + 0.15 * cos(W * th));
    float haze = 0.6 + 0.4 * pfbm(uv * 1.2, th, R, 2, 1.1, u_seed.zw);
    float halo = exp(-re * re * 3.0) * 0.25 * haze;
    float tone = 0.02 + u_p.x * (0.7 * rings + 0.4 * crown + halo);
    return wf47_tone(tone, fragNorm, clamp(0.5 * rings, 0.0, 1.0));
  }
`);

// 48 - Lancet Shadows. Sun through tall pointed lancets, laid across the stone.
const LANCET_SHADOWS_SOURCE = sacredSource(48, glsl`
  // Equilateral pointed arch over a straight-sided light, in half-width units.
  float wf48_lancet(vec2 q) {
    const float spring = 3.6;
    float d = q.y < spring ? abs(q.x) - 1.0
      : max(length(vec2(q.x + 1.0, q.y - spring)) - 2.0, length(vec2(q.x - 1.0, q.y - spring)) - 2.0);
    return max(d, -q.y);
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf48_view();
    float th = wf48_th(), R = wf48_rad(), O = wf48_osc();
    float hw = u_p.y;
    float spacing = max(0.26, 3.4 * hw) * mix(1.25, 0.85, u_complexity);
    float n = clamp(floor(view.x * 0.92 / spacing + 0.5), 1.0, 11.0);
    float sill = -0.5 * view.y + 0.05;
    float skew = u_p.z + 0.05 * sin(O * th);
    float aa = wf48_aa(2.0);
    float tracery = smoothstep(0.15, 0.6, u_complexity);
    float lightSum = 0.0, shaft = 0.0;
    for (int i = 0; i < 11; i++) {
      float fi = float(i);
      if (fi >= n) break;
      float xi = ((fi + 0.5) / n - 0.5) * view.x * 0.92;
      float yy = uv.y - sill;
      vec2 q = vec2((uv.x - xi - skew * yy) / hw, yy / (1.05 * hw));
      float d = wf48_lancet(q) * hw;
      // Penumbra widens with distance from the sill.
      float soft = max(aa, 0.003 + 0.004 * max(q.y, 0.0));
      float lit = 1.0 - smoothstep(-soft, soft, d);
      float sq = soft / hw;
      float mull = 1.0 - tracery * (1.0 - smoothstep(0.07, 0.07 + sq, abs(q.x))) * (1.0 - smoothstep(3.6, 3.6 + sq, q.y));
      float foil = 1.0 - tracery * (1.0 - smoothstep(0.08, 0.08 + sq, abs(length(vec2(q.x, q.y - 4.45)) - 0.42)));
      lightSum += lit * mull * foil;
      // The volumetric beam that carries the light down from the unseen window.
      float apex = 3.6 + 1.732;
      float beamX = 1.0 - smoothstep(0.5, 1.5, abs(q.x));
      shaft += beamX * smoothstep(apex - 1.5, apex + 1.0, q.y) * exp(-max(q.y - apex, 0.0) * 0.16);
    }
    float dust = 0.78 + 0.22 * pfbm(uv * vec2(2.0, 1.2), th, R, 3, 1.1, u_seed.xy);
    float stone = pfbm(uv * 4.0, 0.0, 0.0, 2, 1.0, u_seed.zw);
    vec3 col = samplePalette(0.03 + 0.012 * stone);
    col += samplePalette(0.88) * lightSum * dust * u_p.x * 0.3;
    col += samplePalette(0.72) * shaft * dust * u_p.x * 0.05;
    return wf48_grade(col, fragNorm, 0.0);
  }
`);

// 49 - Starlight Trails. Long-exposure star arcs wheeling around a hidden pole.
const STAR_TRAILS_SOURCE = sacredSource(49, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf49_view();
    float th = wf49_th(), R = wf49_rad(), W = wf49_wind(), ph = wf49_ph();
    vec2 P = vec2(u_p.z * view.x, 0.5 * view.y + 0.12);
    vec2 rel = uv - P;
    float pr = length(rel);
    float pa = atan(rel.y, rel.x);
    float span = u_p.y;
    // Analytic sky: concentric rings of angular cells, one candidate star per cell.
    // A cell is never narrower than the trail span, so only nearby cells can reach a pixel.
    float dr = mix(0.024, 0.009, u_complexity);
    float rw = max(wf49_aa(1.6), 0.0016);
    float mMax = max(floor(TAU / span), 1.0);
    float kc = floor(pr / dr);
    float keep = mix(0.4, 0.75, u_complexity);
    vec3 acc = vec3(0.0);
    float energy = 0.0;
    for (int dk = -1; dk <= 1; dk++) {
      float k = kc + float(dk);
      if (k < 3.0) continue;
      float m = clamp(floor(k * dr * 9.0), 1.0, mMax);
      float cellA = TAU / m;
      float jc = floor((pa + PI) / cellA);
      for (int dj = -1; dj <= 1; dj++) {
        float ju = jc + float(dj);
        float j = mod(ju, m);
        vec2 h1 = hash22(vec2(k * 61.0 + j, u_seed.y));
        if (h1.x > keep) continue;
        vec2 h2 = hash22(vec2(k * 17.0 + j, u_seed.z + 5.0));
        float rr = (k + 0.5 + 0.5 * (h2.x - 0.5)) * dr;
        float radial = pr - rr;
        float age = fract(W * ph + h1.y);
        float env = wf49_bump(age);
        if (env <= 0.0) continue;
        float base = (ju + 0.15 + 0.7 * h2.y) * cellA - PI;
        float len = max(span * age, 0.001);
        float head = base - len;
        float d = pa - head;
        float xs = exp(-pow(radial / rw, 2.0));
        float inT = smoothstep(-1.5 * rw / rr, 0.0, d) * (1.0 - smoothstep(0.6 * len, len, d));
        float along = exp(-max(d, 0.0) / (0.5 * len));
        vec2 hp = P + rr * vec2(cos(head), sin(head));
        vec2 hd = (uv - hp) / (2.2 * rw);
        float headGlow = exp(-dot(hd, hd));
        float b = mix(0.2, 1.0, pow(fract(h1.y * 7.31 + h2.x), 2.0)) * env;
        float e = (xs * inT * mix(0.25, 1.0, along) + 0.8 * headGlow) * b;
        acc += samplePalette(mix(0.62, 1.0, fract(h2.y * 5.7))) * e;
        energy += e;
      }
    }
    float yb = uv.y + 0.5 * view.y;
    float hill = 0.06 + 0.025 * sin(uv.x * 2.1 + u_seed.x) + 0.012 * sin(uv.x * 5.3 + u_seed.y);
    float aa = wf49_aa(1.5);
    float ground = smoothstep(hill + aa, hill - aa, yb);
    float skyGlow = exp(-max(yb - hill, 0.0) / 0.15) * (0.85 + 0.15 * pfbm(vec2(uv.x * 1.5, 0.0), th, R, 2, 1.1, u_seed.zw));
    vec3 col = samplePalette(0.02) + samplePalette(0.5) * skyGlow * 0.07 + acc * u_p.x * 0.75;
    col = mix(col, samplePalette(0.0) * 0.4, ground);
    return wf49_grade(col, fragNorm, clamp(energy, 0.0, 1.0));
  }
`);

// 50 - Candlelit Nave. Twin rows of candles receding under ribbed vaults.
const CANDLELIT_NAVE_SOURCE = sacredSource(50, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float th = wf50_th(), R = wf50_rad(), O = wf50_osc();
    vec2 V = vec2(0.0, -0.04);
    const float f = 0.9;
    const float camH = 0.75;
    float nZ = floor(mix(4.0, 10.0, u_complexity) + 0.5);
    float lamps = smoothstep(0.4, 0.85, u_complexity);
    float aa = wf50_aa(1.5);
    float glow = 0.0, ribs = 0.0, flames = 0.0;
    for (int k = 0; k < 10; k++) {
      float fk = float(k);
      if (fk >= nZ) break;
      float z = 1.3 * pow(1.38, fk);
      float depthFade = exp(-z * 0.07);
      float floorY = V.y - f * camH / z;
      for (int sIdx = 0; sIdx < 3; sIdx++) {
        // Two candle rows, plus a hanging sanctuary lamp row on busier settings.
        float side = float(sIdx) - 1.0;
        float isLamp = sIdx == 1 ? 1.0 : 0.0;
        float gain = isLamp > 0.5 ? lamps * 0.8 : 1.0;
        if (gain <= 0.0) continue;
        vec2 h = hash22(vec2(fk + 4.0 * side, u_seed.x));
        vec2 s = V + f * vec2(side * 0.75, isLamp > 0.5 ? 0.42 : -camH + 0.22) / z;
        float sz = 0.11 / z;
        float flick = 1.0 + u_p.y * (0.07 * sin(O * th + TAU * h.x) + 0.04 * sin(2.0 * O * th + TAU * h.y)
                    + 0.05 * pnoise(vec2(fk, side), th, R, u_seed.zw));
        vec2 fd = (uv - s - vec2(0.0, 0.35 * sz)) / vec2(max(0.16 * sz, aa), max(0.45 * sz, aa));
        float flame = exp(-dot(fd, fd));
        float halo = exp(-length((uv - s) * vec2(1.0, 1.25)) / (1.6 * sz));
        vec2 pd = (uv - vec2(s.x, floorY)) / vec2(2.4 * sz, 0.5 * sz);
        float pool = exp(-dot(pd, pd)) * (1.0 - isLamp);
        vec2 rd = (uv - vec2(s.x, 2.0 * floorY - s.y)) / vec2(max(0.35 * sz, aa), 2.2 * sz);
        float refl = 0.35 * exp(-dot(rd, rd)) * (1.0 - isLamp);
        glow += (0.55 * halo + mix(0.15, 0.6, u_complexity) * pool + refl) * flick * depthFade * gain;
        flames += flame * flick * depthFade * gain;
      }
      // Vault rib: an upper semicircle in perspective, lit from the candles below.
      vec2 rc = V + vec2(0.0, f * 0.6 / z);
      float rr = f * 0.9 / z;
      vec2 rp = uv - rc;
      float rw = max(0.008 / z, aa);
      float rib = exp(-pow((length(rp) - rr) / rw, 2.0)) * smoothstep(-rw, rw, rp.y);
      float pier = exp(-pow((abs(rp.x) - rr) / (1.6 * rw), 2.0)) * step(rp.y, 0.0) * step(floorY, uv.y);
      ribs += (rib + 0.7 * pier) * depthFade / (0.5 + 0.5 * z);
    }
    float air = 0.8 + 0.2 * pfbm(uv * vec2(1.0, 1.6), th, R, 2, 1.1, u_seed.xy);
    float tone = 0.02 + u_p.x * (0.45 * glow * air + 1.0 * flames) + u_p.z * 0.26 * ribs * (0.6 + 0.4 * air);
    return wf50_tone(tone, fragNorm, clamp(flames, 0.0, 1.0));
  }
`);

// 51 - Radiant Sunburst. A sun on the sea line throwing slow wheeling rays.
const SUNBURST_SOURCE = sacredSource(51, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf51_view();
    float th = wf51_th(), R = wf51_rad(), W = wf51_wind();
    float hy = (u_p.z - 0.5) * view.y;
    vec2 S = vec2(0.0, hy - 0.02);
    vec2 p = uv - S;
    float r = length(p);
    vec2 dir = p / max(r, 0.0001);
    float a = atan(p.x, p.y);
    float N = floor(u_p.y + 0.5);
    // Edge softness tracks the angular pixel footprint; whole-turn phase per winding.
    float k = clamp(1.5 * N * wf51_aa(1.5) / max(r, 0.001), 0.05, 1.0);
    float rays = smoothstep(-k, k, cos(N * a - W * th) - 0.4);
    float rays2 = smoothstep(-k, k, cos(2.0 * N * a + W * th + 1.0) - 0.55);
    float busy = smoothstep(0.35, 1.0, u_complexity);
    rays = max(rays, 0.6 * busy * rays2);
    rays = mix(0.3, rays, smoothstep(0.03, 0.15, r));
    float shimmer = 1.0 + mix(0.12, 0.45, u_complexity) * pnoise(dir * 2.5 * wfDensity() + vec2(r * 0.6), th, R, u_seed.xy);
    float reach = exp(-r / mix(0.38, 0.62, u_complexity));
    float above = smoothstep(hy - 0.005, hy + 0.02, uv.y);
    vec3 col = samplePalette(0.02);
    col += samplePalette(0.8) * rays * shimmer * reach * above * u_p.x * 0.32;
    col += samplePalette(0.7) * exp(-r * 4.0) * 0.3 * above;
    // Thin cloud bands, lit from below, more of them on busier settings.
    float cl = pfbm(vec2(uv.x * 0.8, uv.y * 5.0), th, R * 0.8, 3, 1.1, u_seed.zw);
    float cloud = smoothstep(mix(0.5, 0.2, u_complexity), 0.65, cl) * exp(-max(uv.y - hy, 0.0) / 0.2) * above;
    col = mix(col, samplePalette(0.05) + samplePalette(0.85) * 0.2 * exp(-r * 3.0), cloud * 0.55);
    // Sun disc on the line.
    float aa = wf51_aa(1.5);
    float disc = smoothstep(0.065 + aa, 0.065 - aa, r) * above;
    col += samplePalette(0.98) * disc * 0.9;
    // Sea: a glitter path under the sun, rippled by closed noise.
    float below = 1.0 - above;
    float dy = max(hy - uv.y, 0.0);
    float pathW = 0.04 + 0.35 * dy;
    float ripple = 0.5 + 0.5 * pnoise(vec2(uv.x * 6.0, 0.4 / max(dy + 0.03, 0.03)), th, R * 1.4, u_seed.yx);
    float path = exp(-pow(uv.x / pathW, 2.0)) * exp(-dy * 5.0) * smoothstep(0.35, 0.9, ripple);
    float line = exp(-pow((uv.y - hy) / max(0.01, aa), 2.0));
    col = mix(col, samplePalette(0.015) + samplePalette(0.9) * path * u_p.x * 0.5, below);
    col += samplePalette(0.85) * line * 0.15;
    return wf51_grade(col, fragNorm, 0.0);
  }
`);

// 52 - Diamond Shimmer. A faceted crystal wall catching slow glints.
const DIAMOND_SHIMMER_SOURCE = sacredSource(52, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float th = wf52_th(), R = wf52_rad(), O = wf52_osc();
    float cs = u_p.y / pow(wfDensity(), 0.6);
    vec2 q = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678) * uv / cs + u_seed.xy;
    vec2 id = floor(q);
    vec2 f = fract(q);
    float tri = step(f.x, f.y);
    vec2 ctr = tri > 0.5 ? vec2(0.3333, 0.6667) : vec2(0.6667, 0.3333);
    float dEdge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float dDiag = abs(f.x - f.y) * 0.70710678;
    float de = min(dEdge, dDiag) * cs;
    float lw = wf52_aa(1.2);
    float edge = exp(-pow(de / lw, 2.0));
    vec2 h = hash22(id * 1.7 + vec2(13.1 * tri, u_seed.z));
    // Each facet is a tilted plane: a gentle gradient gives the wall its relief.
    vec2 tiltDir = normalize(hash22(id + vec2(4.2 * tri, 8.8)) - 0.5 + 0.0001);
    float relief = 0.5 + 0.5 * clamp(dot(f - ctr, tiltDir) * 2.2, -1.0, 1.0);
    float harm = 1.0 + floor(h.y * 2.0);
    float g = 0.5 + 0.5 * cos(harm * O * th + TAU * fract(h.x * 3.1));
    float chosen = step(mix(0.8, 0.45, u_complexity), fract(h.y * 7.3));
    float glint = pow(g, mix(16.0, 9.0, u_complexity)) * chosen;
    // A four-point sparkle at the centre of a glinting facet.
    vec2 c = (f - ctr) * cs;
    float sw = max(wf52_aa(1.2), 0.0015);
    float star = (exp(-pow(c.x / sw, 2.0) - abs(c.y) * 60.0) + exp(-pow(c.y / sw, 2.0) - abs(c.x) * 60.0)) * glint * smoothstep(0.3, 0.9, u_complexity);
    // Refracted light: soft dispersive patches drifting on the torus.
    float caust = smoothstep(0.25, 0.75, pfbm(uv * 2.2, th, R, 3, 1.1, u_seed.wz));
    float frame = 0.35 + 0.65 * smoothstep(0.15, 0.45, abs(fragNorm.y - 0.5));
    vec3 col = samplePalette(0.03 + 0.035 * relief + 0.02 * h.x);
    col += samplePalette(0.5) * edge * (0.05 + 0.25 * glint) * (0.6 + 0.4 * frame);
    col += samplePalette(mix(0.78, 1.0, h.x)) * glint * (0.35 + 0.65 * relief) * frame * u_p.x * 0.4;
    col += samplePalette(0.97) * star * frame * 0.6;
    col += samplePalette(mix(0.55, 0.9, caust)) * caust * frame * u_p.z * 0.08;
    return wf52_grade(col, fragNorm, clamp((glint + star) * frame, 0.0, 1.0) * 0.6);
  }
`);

/** IDs 37..52 are permanent; array position is never serialized. */
export const WAVE_SACRED_LIGHT_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 37, slug: 'clerestory-god-rays', name: 'Clerestory Rays', family: 'haze',
    version: 1, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.05, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.2,
    defaultPaletteId: 13, defaultFinishId: 0,
    params: [
      param('rayLight', 'Ray light', 0.3, 1.0, 0.7, true),
      param('fan', 'Fan width', 0.35, 1.1, 0.75, true, { unit: 'rad' }),
      param('source', 'Window position', -0.45, 0.45, -0.2, false),
      param('haze', 'Haze', 0, 1, 0.5, false),
    ],
    fragmentSource: GOD_RAYS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['volumetric', 'god-rays', 'cathedral', 'worship'],
  },
  {
    id: 38, slug: 'rose-window', name: 'Rose Window', family: 'pane',
    version: 1, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.045, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.14, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 3, defaultFinishId: 0,
    params: [
      param('glassLight', 'Glass light', 0.3, 1.0, 0.75, true),
      param('roseSize', 'Rose size', 0.25, 0.5, 0.36, true),
      param('spill', 'Colour spill', 0, 1, 0.5, false),
    ],
    fragmentSource: ROSE_WINDOW_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stained-glass', 'gothic', 'rose', 'cathedral'],
  },
  {
    id: 39, slug: 'font-caustics', name: 'Font Caustics', family: 'current',
    version: 1, composition: 'horizon', channels: ['E'],
    nativeRate: 0.06, nativeWinding: 0, nativeOsc: 0,
    breatheThreshold: 0.18, boilThreshold: 1.5, bitrateBoost: 1.25,
    defaultPaletteId: 19, defaultFinishId: 0,
    params: [
      param('causticLight', 'Caustic light', 0.3, 1.0, 0.7, true),
      param('ripple', 'Ripple scale', 0.6, 2.0, 1.1, true),
      param('vault', 'Vault reflection', 0, 1, 0.5, false),
    ],
    fragmentSource: FONT_CAUSTICS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['baptism', 'water', 'caustics', 'cathedral'],
  },
  {
    id: 40, slug: 'spotlight-motes', name: 'Spotlight Motes', family: 'haze',
    version: 1, composition: 'columns', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.2,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('coneLight', 'Cone light', 0.2, 0.9, 0.55, true),
      param('moteGlow', 'Mote glow', 0.2, 1.0, 0.7, true),
      param('moteSize', 'Mote size', 0.6, 1.6, 1.0, false),
    ],
    fragmentSource: SPOTLIGHT_MOTES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['dust', 'spotlight', 'stage', 'gold'],
  },
  {
    id: 41, slug: 'celestial-nebula', name: 'Celestial Nebula', family: 'haze',
    version: 1, composition: 'field', channels: ['E'],
    nativeRate: 0.035, nativeWinding: 0, nativeOsc: 0,
    breatheThreshold: 0.11, boilThreshold: 1.2, bitrateBoost: 1.25,
    defaultPaletteId: 46, defaultFinishId: 0,
    params: [
      param('cloudLight', 'Cloud light', 0.2, 1.0, 0.65, true),
      param('stars', 'Star density', 0, 1, 0.5, true),
      param('warp', 'Cloud warp', 0.2, 1.2, 0.7, false),
    ],
    fragmentSource: CELESTIAL_NEBULA_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['cosmos', 'creation', 'night', 'stars'],
  },
  {
    id: 42, slug: 'eclipse-corona', name: 'Eclipse Corona', family: 'form',
    version: 1, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('coronaLight', 'Corona light', 0.3, 1.0, 0.75, true),
      param('reach', 'Streamer reach', 0.4, 1.4, 0.9, true),
      param('discSize', 'Disc size', 0.08, 0.2, 0.13, false),
    ],
    fragmentSource: ECLIPSE_CORONA_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['celestial', 'eclipse', 'halo', 'good-friday'],
  },
  {
    id: 43, slug: 'incense-ribbons', name: 'Incense Ribbons', family: 'current',
    version: 1, composition: 'columns', channels: ['E', 'W'],
    nativeRate: 0.05, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.15,
    defaultPaletteId: 33, defaultFinishId: 0,
    params: [
      param('smokeLight', 'Smoke light', 0.3, 1.0, 0.7, true),
      param('sway', 'Sway', 0.2, 1.2, 0.7, true),
      param('ribbonWidth', 'Ribbon width', 0.5, 1.6, 1.0, false),
    ],
    fragmentSource: INCENSE_RIBBONS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['incense', 'prayer', 'smoke', 'liturgy'],
  },
  {
    id: 44, slug: 'altar-brass-bokeh', name: 'Altar Brass Bokeh', family: 'material',
    version: 1, composition: 'horizon', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 44, defaultFinishId: 0,
    params: [
      param('brassGlow', 'Brass glow', 0.3, 1.0, 0.7, true),
      param('discSize', 'Disc size', 0.04, 0.12, 0.07, true),
      param('railGleam', 'Rail gleam', 0, 1, 0.5, false),
    ],
    fragmentSource: ALTAR_BOKEH_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['bokeh', 'brass', 'altar', 'christmas'],
  },
  {
    id: 45, slug: 'prism-sunbeam', name: 'Prism Sunbeam', family: 'pane',
    version: 1, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.04, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 48, defaultFinishId: 0,
    params: [
      param('arcLight', 'Arc light', 0.3, 1.0, 0.7, true),
      param('beamLight', 'Sunbeam', 0, 1, 0.55, true),
      param('arcWidth', 'Arc width', 0.06, 0.2, 0.11, false),
    ],
    fragmentSource: PRISM_SUNBEAM_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['prism', 'rainbow', 'covenant', 'sunlight'],
  },
  {
    id: 46, slug: 'sanctuary-aurora', name: 'Sanctuary Aurora', family: 'haze',
    version: 1, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.05, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.2,
    defaultPaletteId: 47, defaultFinishId: 0,
    params: [
      param('auroraLight', 'Aurora light', 0.3, 1.0, 0.7, true),
      param('curtainDrop', 'Curtain drop', 0.08, 0.35, 0.17, true),
      param('skyline', 'Skyline', 0, 1, 0.7, false),
    ],
    fragmentSource: AURORA_VEIL_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['aurora', 'night', 'skyline', 'wonder'],
  },
  {
    id: 47, slug: 'halo-rings', name: 'Halo Rings', family: 'form',
    version: 1, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 24, defaultFinishId: 0,
    params: [
      param('haloLight', 'Halo light', 0.3, 1.0, 0.7, true),
      param('tilt', 'Ring tilt', 0.2, 1.0, 0.38, true),
      param('ringWidth', 'Ring width', 0.5, 2.0, 1.0, false),
    ],
    fragmentSource: HALO_RINGS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['halo', 'glory', 'geometric', 'easter'],
  },
  {
    id: 48, slug: 'lancet-shadows', name: 'Lancet Shadows', family: 'form',
    version: 1, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 23, defaultFinishId: 0,
    params: [
      param('sunLight', 'Sunlight', 0.3, 1.0, 0.7, true),
      param('lancetWidth', 'Lancet width', 0.06, 0.18, 0.11, true),
      param('skew', 'Sun angle', -0.6, 0.6, 0.25, false),
    ],
    fragmentSource: LANCET_SHADOWS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['gothic', 'architecture', 'sunlight', 'lent'],
  },
  {
    id: 49, slug: 'starlight-trails', name: 'Starlight Trails', family: 'haze',
    version: 1, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('trailLight', 'Trail light', 0.3, 1.0, 0.7, true),
      param('trailLength', 'Trail length', 0.2, 1.0, 0.55, true, { unit: 'rad' }),
      param('pole', 'Pole position', -0.5, 0.5, 0.3, false),
    ],
    fragmentSource: STAR_TRAILS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stars', 'night', 'advent', 'long-exposure'],
  },
  {
    id: 50, slug: 'candlelit-nave', name: 'Candlelit Nave', family: 'haze',
    version: 1, composition: 'horizon', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.15,
    defaultPaletteId: 1, defaultFinishId: 0,
    params: [
      param('candleGlow', 'Candle glow', 0.3, 1.0, 0.7, true),
      param('flicker', 'Flicker', 0, 1, 0.5, true),
      param('vaultLight', 'Vault light', 0, 1, 0.5, false),
    ],
    fragmentSource: CANDLELIT_NAVE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['candles', 'christmas-eve', 'nave', 'vigil'],
  },
  {
    id: 51, slug: 'sunburst-horizon', name: 'Sunburst Horizon', family: 'form',
    version: 1, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 40, defaultFinishId: 0,
    params: [
      param('rayLight', 'Ray light', 0.3, 1.0, 0.7, true),
      param('rayCount', 'Ray count', 8, 24, 14, true, { integer: true }),
      param('horizon', 'Horizon height', 0.08, 0.2, 0.13, false),
    ],
    fragmentSource: SUNBURST_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['sunrise', 'easter', 'sea', 'radiant'],
  },
  {
    id: 52, slug: 'diamond-shimmer', name: 'Diamond Shimmer', family: 'material',
    version: 1, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.2,
    defaultPaletteId: 22, defaultFinishId: 0,
    params: [
      param('glint', 'Glint', 0.3, 1.0, 0.7, true),
      param('facetSize', 'Facet size', 0.06, 0.18, 0.11, true),
      param('caustic', 'Caustic web', 0, 1, 0.5, false),
    ],
    fragmentSource: DIAMOND_SHIMMER_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['crystal', 'facets', 'sparkle', 'glory'],
  },
] satisfies LookManifest[]);
