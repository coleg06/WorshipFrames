// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { floatToQuant } from '../types.js';
import type { LookManifest, ParamSpec, ProvenanceRecord } from '../types.js';

/**
 * Wave 6: tactile art, printmaking, luxury materials and bold graphic looks.
 * IDs 85 through 100 are permanent; array position is never serialized.
 *
 * Every Look shares one stage contract with the modern wave:
 *  - Time enters only through integer Fourier harmonics (u_wind, u_osc) or the
 *    anchored torus radius (u_R). u_phase = 0 and u_phase = 1 are identical.
 *  - u_speed == 0 collapses theta, wind, osc and R to zero, so the frame is an
 *    exact still no matter what the host passes for the loop uniforms.
 *  - A smooth high-order Oklab shoulder keeps the middle of the frame dark
 *    (a per-Look ceiling around L 0.30-0.36) and only lets highlights climb in
 *    the top and bottom bands, and a final luma soft-clip bounds Y below 0.10
 *    so white lyrics always read at 7:1 or better, whatever palette is chosen.
 *  - Fine texture (threads, dots, tiles, streaks) is guarded in OUTPUT pixels
 *    and fades to a flat tone before it can alias or moire.
 */

const BEAM_SHADER_PROVENANCE: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'Apache-2.0',
  origin: 'original',
});

function param(
  key: string,
  label: string,
  min: number,
  max: number,
  defaultValue: number,
  primary: boolean,
  extra: { unit?: string; integer?: boolean } = {},
): ParamSpec {
  return Object.freeze({
    key,
    label,
    min,
    max,
    defaultQuant: floatToQuant(defaultValue, min, max),
    primary,
    ...(extra.unit !== undefined ? { unit: extra.unit } : {}),
    ...(extra.integer !== undefined ? { integer: extra.integer } : {}),
  });
}

/** Strips leading indentation so shader sources read cleanly in compile logs. */
function glsl(strings: TemplateStringsArray): string {
  const raw = strings.raw.join('');
  const lines = raw.replace(/^\n/, '').split('\n');
  const indents = lines.filter((l) => l.trim().length > 0).map((l) => /^ */.exec(l)![0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(cut)).join('\n').trimEnd() + '\n';
}

/**
 * Shared prelude. `center` and `edge` are the Oklab lightness ceilings for the
 * middle of the frame and for the top/bottom bands; `wfX_` becomes `wf<id>_`.
 */
function tactileSource(id: number, center: number, edge: number, source: string): string {
  const prelude = `
float wfX_theta() { return u_speed == 0.0 ? 0.0 : u_theta; }
float wfX_wind() { return u_speed == 0.0 ? 0.0 : u_wind; }
float wfX_osc() { return u_speed == 0.0 ? 0.0 : u_osc; }
float wfX_radius() { return u_speed == 0.0 ? 0.0 : u_R; }
float wfX_px() { return 1.0 / max(u_pxScale * min(u_resolution.x, u_resolution.y), 1.0); }
float wfX_aa() { return wfX_px() * mix(1.0, 1.8, u_cameraSafe); }
vec2 wfX_view() { return u_resolution / min(u_resolution.x, u_resolution.y); }
vec3 wfX_color(vec3 c, vec2 fn) {
  vec3 lab = linearToOklab(max(c, vec3(0.0)));
  float edge = smoothstep(0.35, 0.49, abs(fn.y - 0.5));
  float ceiling = mix(${center.toFixed(3)}, ${edge.toFixed(3)}, edge);
  float inputL = max(lab.x, 0.0);
  float L = inputL / pow(1.0 + pow(inputL / ceiling, 8.0), 0.125);
  lab *= L / max(lab.x, 0.00001);
  c = max(oklabToLinear(lab), vec3(0.0));
  return c / (1.0 + luma709(c) / 0.1);
}
vec3 wfX_ink(float t, float k, vec2 fn) {
  return wfX_color(samplePalette(clamp(t, 0.0, 1.0)) * max(k, 0.0), fn);
}
`;
  return (prelude + source).replace(/wfX_/g, `wf${id}_`);
}

/* ------------------------------------------------------------------ 85 */
const WOVEN_TAPESTRY_SOURCE = tactileSource(85, 0.32, 0.52, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float px = wfX_px();
    float pitch = max(u_p.x / wfDensity(), 7.0 * px * mix(1.0, 1.5, u_cameraSafe));
    vec2 q = uv / pitch + u_seed.xy * 0.5;
    vec2 iq = floor(q);
    vec2 fq = fract(q);
    // Plain weave: warp is over where the cell parity is even, weft otherwise.
    float over = mod(iq.x + iq.y, 2.0);
    float sx = sin(PI * fq.x), sy = sin(PI * fq.y);
    float cx = cos(PI * fq.x), cy = cos(PI * fq.y);
    float h;
    vec2 g;
    if (over < 0.5) {
      h = sx * (0.45 + 0.55 * sy);
      g = vec2(cx * (0.45 + 0.55 * sy), sx * 0.55 * cy);
    } else {
      h = sy * (0.45 + 0.55 * sx);
      g = vec2(0.55 * sy * cx, cy * (0.45 + 0.55 * sx));
    }
    // A raking lamp circles the cloth; the thread relief never moves.
    float a = wfX_wind() * wfX_theta() + 0.9;
    vec2 L = vec2(cos(a), sin(a));
    float resolve = smoothstep(4.0, 9.0, pitch / px);
    float shade = clamp(0.30 + resolve * u_p.y * (0.45 * h + 0.40 * dot(g, L)), 0.03, 1.3);
    float jit = hash12(vec2(over < 0.5 ? iq.x : iq.y + 311.0, over));
    // Dyed diamond bands, the way a tapestry carries its pattern.
    vec2 m = uv / (0.5 * view);
    float d = 0.5 * (abs(m.x) + abs(m.y));
    float bands = mix(1.5, 4.5, u_complexity);
    float band = smoothstep(0.30, 0.70, 0.5 + 0.5 * cos(TAU * d * bands));
    float dye = mix(0.5, band, u_p.z);
    vec2 sc = vec2(0.45 * view.x * cos(a - 0.9), 0.30 * sin(a - 0.9));
    vec2 ds = (uv - sc) / vec2(0.8, 0.55);
    float sweep = exp(-dot(ds, ds));
    float k = (0.10 + 0.18 * jit) * shade * (0.45 + 0.9 * sweep) * (0.7 + 0.6 * dye);
    return wfX_ink(0.40 + 0.38 * dye + 0.05 * jit, k, fn);
  }
`);

/* ------------------------------------------------------------------ 86 */
const WOODBLOCK_WAVES_SOURCE = tactileSource(86, 0.32, 0.54, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float px = wfX_px();
    float cell = max(u_p.x / wfDensity(), 24.0 * px);
    float flow = wfX_wind() * wfX_theta() / TAU;
    // Seigaiha scales: centers 2 apart, rows 1 apart, odd rows offset by 1.
    // The scroll is exactly one center spacing per winding, so it closes.
    vec2 p = uv / cell + vec2(2.0 * flow, 0.0) + u_seed.xy * 0.25;
    float j0 = floor(p.y);
    vec2 cA = vec2(2.0 * floor((p.x - mod(j0, 2.0)) * 0.5 + 0.5) + mod(j0, 2.0), j0);
    float j1 = j0 + 1.0;
    vec2 cB = vec2(2.0 * floor((p.x - mod(j1, 2.0)) * 0.5 + 0.5) + mod(j1, 2.0), j1);
    float dA = length(p - cA);
    bool useA = dA < 1.0;
    vec2 c = useA ? cA : cB;
    float d = useA ? dA : length(p - cB);
    float rowId = c.y;
    float ink = max(u_p.z, 0.004);
    float aa = px / cell * mix(1.1, 1.9, u_cameraSafe);
    float rings = floor(mix(2.0, 4.5, u_complexity) + 0.5);
    float resolve = smoothstep(14.0, 30.0, cell / px);
    // Flowing tonal rings; the keylines stay fixed on the block.
    float fill = 0.5 + 0.5 * cos(TAU * (d * rings - flow));
    float keyPos = abs(fract(d * rings + 0.5) - 0.5) / rings;
    float keyline = (1.0 - smoothstep(ink * 0.5, ink * 0.5 + aa, keyPos)) * resolve * 0.55;
    float outline = smoothstep(1.0 - ink - aa, 1.0 - ink, d);
    float crest = exp(-pow((d - 0.9) / 0.07, 2.0)) * smoothstep(-0.1, 0.6, p.y - c.y);
    float tint = hash12(vec2(rowId, 7.0));
    float hz = 0.40 + 0.60 * exp(-pow((fn.y - 0.60) / 0.32, 2.0));
    float k = (0.025 + 0.17 * u_p.y * fill * (0.65 + 0.35 * tint)) * (1.0 - 0.80 * max(outline, keyline)) * hz;
    k += 0.24 * crest * resolve * hz;
    return wfX_ink(0.42 + 0.30 * fill + 0.22 * crest, k, fn);
  }
`);

/* ------------------------------------------------------------------ 87 */
const IMPASTO_DRIFT_SOURCE = tactileSource(87, 0.33, 0.54, glsl`
  float wfX_paint(vec2 uv, float th, float R) {
    vec2 p = uv * u_p.x;
    // A static flow field bends every dab; the paint body itself drifts on the torus.
    vec2 flow = vec2(pnoise(p * 0.55 + 4.0, 0.0, 0.0, u_seed.xy), pnoise(p * 0.55 + 11.0, 0.0, 0.0, u_seed.zw));
    vec2 sp = vec2(p.x * 0.70, p.y * 1.45) + 1.9 * flow + vec2(3.1, 7.7);
    float body = pfbm(sp, th, R, 3, 1.1, u_seed.xy);
    // Ridged crowns where loaded brushes lift off the canvas.
    float crown = 1.0 - abs(body * 3.2);
    float bristle = pnoise(vec2(sp.x * 0.9, sp.y * 8.0), 0.0, 0.0, u_seed.zw);
    return 0.9 * body + 0.22 * crown + 0.20 * bristle * smoothstep(0.1, 0.8, u_complexity + 0.25);
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    float th = wfX_theta();
    float R = wfX_radius();
    float e = 1.6 * wfX_px();
    float h = wfX_paint(uv, th, R);
    float hx = wfX_paint(uv + vec2(e, 0.0), th, R);
    float hy = wfX_paint(uv + vec2(0.0, e), th, R);
    vec2 gr = vec2(hx - h, hy - h) / e;
    vec3 n = normalize(vec3(-gr * u_p.y * 0.55, 1.0));
    float a = wfX_wind() * wfX_theta() + 3.9;
    vec3 L = normalize(vec3(0.80 * cos(a), 0.60 * sin(a), 0.42));
    float diffuse = clamp(dot(n, L), 0.0, 1.0);
    vec3 Hv = normalize(L + vec3(0.0, 0.0, 1.0));
    float spec = pow(clamp(dot(n, Hv), 0.0, 1.0), 52.0);
    float pool = pfbm(uv * 0.65 + vec2(9.0, 2.0), th, R, 2, 1.1, u_seed.zw);
    float k = 0.006 + 0.105 * pow(diffuse, 2.0) * (0.45 + 0.55 * smoothstep(-0.5, 0.5, h)) + u_p.z * 0.70 * spec;
    return wfX_ink(0.38 + 0.42 * smoothstep(-0.4, 0.4, pool) + 0.12 * spec, k, fn);
  }
`);

/* ------------------------------------------------------------------ 88 */
const HAMMERED_BRASS_SOURCE = tactileSource(88, 0.42, 0.60, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float px = wfX_px();
    float cell = max(u_p.x / wfDensity(), 16.0 * px * mix(1.0, 1.4, u_cameraSafe));
    vec2 p = uv / cell + u_seed.xy * 0.37;
    vec2 ip = floor(p);
    vec2 fp = fract(p);
    float d1 = 9.0, d2 = 9.0;
    vec2 r1 = vec2(0.0);
    vec2 id1 = vec2(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(ip + g) * 0.76 + 0.12;
        vec2 r = g + o - fp;
        float d = dot(r, r);
        if (d < d1) { d2 = d1; d1 = d; r1 = r; id1 = ip + g; }
        else if (d < d2) { d2 = d; }
      }
    }
    d1 = sqrt(d1);
    d2 = sqrt(d2);
    float resolve = smoothstep(7.0, 16.0, cell / px);
    // Each blow is a shallow spherical dent with its own slight tilt.
    vec2 tilt = (hash22(id1 + 3.1) - 0.5) * 0.7;
    vec2 fine = sin(TAU * (2.0 * r1 + hash22(id1 + 17.0)));
    vec2 slope = r1 * 1.5 + tilt + 0.13 * u_complexity * fine * smoothstep(9.0, 16.0, cell / px);
    vec3 n = normalize(vec3(slope * u_p.y * resolve, 1.0));
    float a = wfX_wind() * wfX_theta() + 0.7;
    vec3 L = normalize(vec3(0.62 * cos(a), 0.48 * sin(a) + 0.12, 0.72));
    vec3 Hv = normalize(L + vec3(0.0, 0.0, 1.0));
    float diffuse = clamp(dot(n, L), 0.0, 1.0);
    // Finer hammer marks concentrate the glints as complexity increases.
    float gloss = mix(45.0, 95.0, hash12(id1 + 5.0)) * mix(0.85, 1.65, u_complexity);
    float spec = pow(clamp(dot(n, Hv), 0.0, 1.0), gloss);
    float seam = 1.0 - smoothstep(0.0, 0.16, d2 - d1);
    float patina = hash12(id1 + 11.0);
    float k = (0.009 + 0.062 * pow(diffuse, 3.0)) * (1.0 - 0.55 * seam * resolve) + u_p.z * 0.70 * spec;
    return wfX_ink(0.50 + 0.18 * patina + 0.14 * spec, k, fn);
  }
`);

/* ------------------------------------------------------------------ 89 */
const GOLD_KINTSUGI_SOURCE = tactileSource(89, 0.50, 0.66, glsl`
  vec4 wfX_shards(vec2 p) {
    vec2 ip = floor(p);
    vec2 fp = p - ip;
    float d1 = 9.0, d2 = 9.0;
    vec2 best = vec2(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 r = g + hash22(ip + g) * 0.82 + 0.09 - fp;
        float d = dot(r, r);
        if (d < d1) { d2 = d1; d1 = d; best = ip + g; }
        else if (d < d2) { d2 = d; }
      }
    }
    return vec4(sqrt(d1), sqrt(d2), best);
  }
  float wfX_seam(float edge, float wr, float aa) {
    float gr = max(length(vec2(dFdx(edge), dFdy(edge))), 0.00001);
    float dist = edge / gr;
    float resolve = 1.0 - smoothstep(0.9, 2.4, gr);
    return (1.0 - smoothstep(wr * 0.5, wr * 0.5 + aa, dist)) * resolve;
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    float th = wfX_theta();
    float R = wfX_radius();
    vec2 p = uv * u_p.x * 2.4 + vec2(2.3, 5.1);
    // Fracture lines wander: the noise that bends them drifts on the loop torus.
    vec2 bend = vec2(pfbm(p * 0.45 + 9.0, th, R, 2, 1.1, u_seed.zw),
                     pfbm(p * 0.45 + 19.0, th, R, 2, 1.1, u_seed.xy));
    vec2 pw = p + 0.55 * bend;
    vec4 sh = wfX_shards(pw);
    float wr = max(u_p.y, mix(2.5, 4.0, u_cameraSafe)) / max(u_pxScale, 0.001);
    float aa = mix(0.9, 1.4, u_cameraSafe);
    float seam = wfX_seam(sh.y - sh.x, wr * 0.68, aa);
    // Smaller repairs appear with complexity.
    vec4 sh2 = wfX_shards(pw * 2.3 + 7.0);
    float seam2 = wfX_seam(sh2.y - sh2.x, wr * 0.32, aa) * smoothstep(0.25, 0.9, u_complexity);
    float gold = max(seam, 0.41 * seam2);
    float halo = exp(-(sh.y - sh.x) / 0.10) * 0.5;
    float hs = hash12(sh.zw + 3.0);
    // Each shard of obsidian takes the lamp in turn.
    float facet = pow(0.5 + 0.5 * sin(wfX_osc() * wfX_theta() + TAU * hs), 5.0);
    float shimmer = 0.5 + 0.5 * sin(wfX_osc() * wfX_theta() + 4.0 * bend.x + 3.0 * uv.x);
    float streak = exp(-pow((uv.y * 0.8 - uv.x * 0.4 + 0.12 * bend.y) / 0.22, 2.0));
    vec3 c = samplePalette(0.12 + 0.10 * hs) * (0.016 + 0.030 * streak + 0.035 * hs * hs + 0.055 * facet * hs);
    c += samplePalette(0.82 + 0.12 * shimmer) * (0.30 + 0.20 * shimmer) * pow(gold, 3.0) * u_p.z;
    c += samplePalette(0.55) * 0.035 * halo * u_p.z * (1.0 - gold);
    return wfX_color(c, fn);
  }
`);

/* ------------------------------------------------------------------ 90 */
const CHIAROSCURO_SPOTS_SOURCE = tactileSource(90, 0.44, 0.62, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float a = wfX_wind() * wfX_theta();
    float floorY = -0.34 * view.y;
    float energy = 0.0;
    float poolSum = 0.0;
    float haze = pnoise(vec2(uv.x * 2.0, uv.y * 0.8) + 3.0, 0.0, 0.0, u_seed.xy);
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      float wgt = i < 2 ? 1.0 : (i == 2 ? smoothstep(0.1, 0.5, u_complexity) : smoothstep(0.5, 0.95, u_complexity));
      vec2 apex = vec2((0.16 + 0.225 * f - 0.5) * view.x, 0.62 * view.y);
      float swing = u_p.y * 0.42 * sin(a + 1.9 * f + u_seed.z);
      vec2 d = uv - apex;
      float ang = atan(d.x, max(-d.y, 0.02));
      float beta = u_p.x * (0.8 + 0.15 * f);
      float core = exp(-pow(abs(ang - swing) / (0.88 * beta), 3.0));
      float fall = exp(-length(d) * 0.75);
      float hit = apex.x + tan(clamp(swing, -1.2, 1.2)) * (apex.y - floorY);
      vec2 pd = (uv - vec2(hit, floorY)) / vec2(beta * (apex.y - floorY) * 1.4 + 0.04, 0.05 + 0.03 * f);
      energy += wgt * core * fall * (0.8 + 0.2 * haze);
      poolSum += wgt * exp(-dot(pd, pd));
    }
    float k = 0.006 + 0.46 * pow(energy, 2.2) + u_p.z * 0.42 * pow(poolSum, 1.7);
    return wfX_ink(0.52 + 0.34 * min(energy + poolSum, 1.0), k, fn);
  }
`);

/* ------------------------------------------------------------------ 91 */
const TOPO_RIDGE_LIGHT_SOURCE = tactileSource(91, 0.33, 0.54, glsl`
  float wfX_terrain(vec2 uv, float th, float R) {
    return pfbm(uv * u_p.x + vec2(1.7, 4.2), th, R, 3, 1.1, u_seed.xy);
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    float th = wfX_theta();
    float R = wfX_radius();
    float e = 1.5 * wfX_px();
    float h = wfX_terrain(uv, th, R);
    float hx = wfX_terrain(uv + vec2(e, 0.0), th, R);
    float hy = wfX_terrain(uv + vec2(0.0, e), th, R);
    vec2 gr = vec2(hx - h, hy - h) / e;
    float levels = u_p.y;
    float field = (h + 0.5) * levels;
    float fl = floor(field);
    float s = field - fl;
    float gradF = max(length(vec2(dFdx(field), dFdy(field))), 0.00001);
    float distPx = min(s, 1.0 - s) / gradF;
    float wr = max(u_p.z, mix(2.5, 4.0, u_cameraSafe)) / max(u_pxScale, 0.001);
    float line = 1.0 - smoothstep(0.5 * wr, 0.5 * wr + mix(0.9, 1.4, u_cameraSafe), distPx);
    float resolve = 1.0 - smoothstep(0.20, 0.50, gradF);
    float elev = clamp((fl + 0.5) / levels, 0.0, 1.0);
    float isIndex = 1.0 - step(0.5, abs(mod(fl, 4.0)));
    // A low sun circles the terrain and rakes the ridges.
    float a = wfX_wind() * wfX_theta() + 2.2;
    vec3 L = normalize(vec3(0.70 * cos(a), 0.70 * sin(a), 0.55));
    vec3 n = normalize(vec3(-gr * u_p.w * 0.55, 1.0));
    float hill = clamp(dot(n, L), 0.0, 1.0);
    float k = 0.008 + 0.10 * pow(hill, 4.0) * (0.35 + 0.65 * elev);
    vec3 c = samplePalette(0.28 + 0.50 * elev) * k;
    float ridgeLight = 0.10 + 0.90 * hill * hill;
    c += samplePalette(0.88) * pow(line * resolve, 3.0) * (0.066 + 0.22 * isIndex) * ridgeLight;
    return wfX_color(c, fn);
  }
`);

/* ------------------------------------------------------------------ 92 */
const SILK_PLEAT_DRAPE_SOURCE = tactileSource(92, 0.32, 0.54, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float px = wfX_px();
    float osc = wfX_osc();
    float th = wfX_theta();
    float pitch = max(u_p.x / wfDensity(), 36.0 * px * mix(1.0, 1.4, u_cameraSafe));
    vec2 dir = vec2(0.5, 0.866);
    vec2 along = vec2(-0.866, 0.5);
    float s = dot(uv, dir);
    float t = dot(uv, along);
    // The cloth sags between its pinch points; pleats travel one step per harmonic.
    float sag = u_p.y * (0.09 * sin(TAU * t * 0.55 + u_seed.y) + 0.04 * sin(TAU * t * 1.3 + u_seed.x));
    float a = TAU * (s + sag) / pitch - osc * th;
    float skew = 1.1 + 0.8 * sin(TAU * t * 0.4);
    float fine = 0.25 * smoothstep(0.2, 1.0, u_complexity);
    float h1 = sin(a) + 0.38 * sin(2.0 * a + skew) + fine * sin(3.0 * a + 2.0 * skew);
    float slope = (cos(a) + 0.76 * cos(2.0 * a + skew) + fine * 3.0 * cos(3.0 * a + 2.0 * skew)) / (1.76 + fine * 3.0);
    // Satin: a narrow highlight lives where the pleat slope faces the swinging lamp.
    float ls = 0.55 * sin(osc * th + u_seed.z);
    float sheen = exp(-pow((slope - ls) / 0.075, 2.0)) + 0.23 * exp(-pow((slope + 0.7 * ls) / 0.10, 2.0));
    float window = 0.35 + 0.65 * exp(-pow((uv.x + 0.25 * view.x * sin(th * 0.0 + 0.6)) / (0.8 * view.x + 0.4), 2.0));
    float resolve = smoothstep(5.0, 12.0, pitch / px);
    float diff = 0.5 + 0.5 * h1 / 1.4;
    float k = 0.009 + 0.030 * diff * (0.5 + 0.5 * window) + u_p.z * 0.50 * sheen * window * resolve;
    return wfX_ink(0.44 + 0.34 * min(sheen, 1.0) * resolve + 0.1 * diff, k, fn);
  }
`);

/* ------------------------------------------------------------------ 93 */
const FROSTED_TERRAZZO_SOURCE = tactileSource(93, 0.40, 0.58, glsl`
  vec4 wfX_chips(vec2 p, float sd, float aaCells) {
    vec2 ip = floor(p);
    vec2 fp = p - ip;
    vec4 best = vec4(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 id = ip + g;
        vec2 h1 = hash22(id + sd);
        vec2 h2 = hash22(id + sd + 41.3);
        float present = step(0.24, h1.x);
        vec2 r = fp - (g + 0.2 + 0.6 * h2);
        float ang = h2.x * TAU;
        float cs = cos(ang), sn = sin(ang);
        vec2 rr = vec2(cs * r.x + sn * r.y, -sn * r.x + cs * r.y);
        rr.y *= mix(1.0, 1.7, h1.y);
        float phi = atan(rr.y, rr.x + 0.000001);
        float rad = (0.13 + 0.20 * h1.y) * (1.0 + 0.10 * cos(5.0 * phi + h2.y * TAU) + 0.07 * cos(3.0 * phi + h1.x * TAU));
        float cover = present * (1.0 - smoothstep(rad - aaCells, rad + aaCells, length(rr)));
        if (cover > best.x) best = vec4(cover, h1.y, h2.y, hash12(id + sd + 9.0));
      }
    }
    return best;
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    float px = wfX_px();
    float cell = max(u_p.x / wfDensity(), 28.0 * px * mix(1.0, 1.4, u_cameraSafe));
    float aa = px / cell * mix(1.1, 1.9, u_cameraSafe);
    vec4 big = wfX_chips(uv / cell + u_seed.xy * 0.31, 7.0, aa);
    float cell2 = cell * 0.42;
    vec4 small = wfX_chips(uv / cell2 + 17.0 + u_seed.zw * 0.29, 23.0, px / cell2 * mix(1.1, 1.9, u_cameraSafe));
    small.x *= smoothstep(0.05, 0.75, u_complexity) * smoothstep(8.0, 14.0, cell2 / px);
    vec4 chip = big.x > small.x * 0.999 ? big : small;
    float cover = max(big.x, small.x);
    // Frost: a soft cement body with a faint mottle.
    float mottle = 0.5 + 0.5 * pnoise(uv * 2.4, 0.0, 0.0, u_seed.xy);
    float gloss = 0.5 + 0.5 * sin(wfX_osc() * wfX_theta() + TAU * chip.z);
    float sparkle = pow(gloss, 8.0) * chip.w;
    float k = mix(0.030 + 0.075 * u_p.z * mottle, 0.075 + 0.20 * chip.w + 0.50 * sparkle * u_p.y, cover);
    float t = mix(0.22, 0.38 + 0.50 * chip.y + 0.1 * sparkle, cover);
    return wfX_ink(t, k, fn);
  }
`);

/* ------------------------------------------------------------------ 94 */
const HALFTONE_SWEEP_SOURCE = tactileSource(94, 0.42, 0.60, glsl`
  vec2 wfX_dots(vec2 uv, float ang, float pitch, float px, vec2 view, float amount, float phase) {
    float ca = cos(ang), sa = sin(ang);
    mat2 Rm = mat2(ca, -sa, sa, ca);
    vec2 q = (Rm * uv) / pitch;
    vec2 cellId = floor(q);
    vec2 fq = fract(q) - 0.5;
    vec2 cuv = ((cellId + 0.5) * pitch) * Rm;
    float w = 0.5 + 0.5 * cos(TAU * u_p.y * dot(cuv, vec2(0.94, 0.34)) - phase);
    float room = 0.25 + 0.75 * smoothstep(0.14, 0.40, abs(cuv.y / view.y));
    float field = pow(w, 3.0) * room * amount;
    float r = min(0.44, 0.5 * sqrt(clamp(field * u_p.z * 1.6, 0.0, 1.0)));
    float aa = px / pitch * 1.1 * mix(1.0, 1.6, u_cameraSafe);
    float cov = (1.0 - smoothstep(r - aa, r + aa, length(fq))) * smoothstep(0.5 * aa, 2.0 * aa, r);
    return vec2(cov, field);
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float px = wfX_px();
    float pitch = max(u_p.x / wfDensity(), 9.0 * px * mix(1.0, 1.4, u_cameraSafe));
    float phase = wfX_wind() * wfX_theta();
    vec2 a = wfX_dots(uv, 0.7853981634, pitch, px, view, 1.0, phase);
    // A second, slightly rotated plate registers off the first with complexity.
    float w2 = smoothstep(0.35, 0.95, u_complexity);
    vec2 b = wfX_dots(uv + vec2(0.4 * pitch, 0.1 * pitch), 0.7853981634 + 0.26, pitch * 1.25, px, view, 0.8, phase + 0.8);
    vec3 c = samplePalette(0.10) * 0.02;
    c += samplePalette(0.55 + 0.35 * a.y) * pow(a.x, 2.3) * 0.30;
    c += samplePalette(0.80) * pow(b.x, 2.3) * w2 * 0.20;
    return wfX_color(c, fn);
  }
`);

/* ------------------------------------------------------------------ 95 */
const MARBLED_INK_SOURCE = tactileSource(95, 0.33, 0.54, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float th = wfX_theta();
    float R = wfX_radius();
    vec2 p = uv * u_p.x + vec2(3.3, 1.1);
    vec2 q = vec2(pfbm(p + vec2(0.0, 2.7), th, R, 2, 1.1, u_seed.xy),
                  pfbm(p + vec2(5.2, 1.3), th, R, 2, 1.1, u_seed.zw));
    float f = pfbm(p + u_p.y * 2.2 * q, th, R, 3, 1.1, u_seed.yz);
    float bands = 3.0 + 8.0 * u_complexity;
    float w = f * bands * 1.6 + 8.0;
    float gw = max(length(vec2(dFdx(w), dFdy(w))), 0.0001);
    float tri = abs(fract(w) - 0.5) * 2.0;
    float soft = max(0.04 + 0.40 * u_p.z, 1.6 * gw * mix(1.0, 1.6, u_cameraSafe));
    float inkMask = smoothstep(0.5 - soft, 0.5 + soft, tri) * pow(tri, 6.0);
    float resolve = 1.0 - smoothstep(0.25, 0.5, gw);
    inkMask = mix(0.08, inkMask, resolve);
    float idx = floor(w + 0.5);
    float tint = hash12(vec2(idx, 5.0));
    vec3 c = samplePalette(0.22) * 0.015;
    c += samplePalette(0.36 + 0.52 * tint) * (0.008 + 0.30 * inkMask);
    return wfX_color(c, fn);
  }
`);

/* ------------------------------------------------------------------ 96 */
const TITANIUM_HORIZON_SOURCE = tactileSource(96, 0.33, 0.56, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float px = wfX_px();
    float a = wfX_wind() * wfX_theta();
    float hy = (u_p.y - 0.5) * view.y;
    float dy = uv.y - hy;
    float soft = max(0.003, 1.5 * wfX_aa());
    float below = 1.0 - smoothstep(-soft, soft, dy);
    // Brushed grain: dense in y, long in x, capped to 1 output pixel in 3.
    float fy = min(u_p.x * wfDensity(), 0.33 / px);
    float streak = pnoise(vec2(uv.x * 0.7, uv.y * fy), 0.0, 0.0, u_seed.xy);
    float fy2 = fy * 2.3;
    streak += 0.5 * pnoise(vec2(uv.x * 1.3, uv.y * fy2), 0.0, 0.0, u_seed.zw) * step(fy2, 0.38 / px) * smoothstep(0.15, 0.8, u_complexity);
    float grain = 0.5 + 0.5 * clamp(streak * 1.2, -1.0, 1.0);
    // Offset the closed orbits so the cut lands away from the fastest sweep.
    float sweep = a + 0.98;
    float gx1 = 0.42 * view.x * sin(sweep);
    float gx2 = -0.30 * view.x * sin(sweep);
    float gx3 = 0.15 * view.x * sin(2.0 * sweep + 0.1);
    float beam = exp(-pow((uv.x - gx1) / 0.30, 2.0)) + 0.5 * exp(-pow((uv.x - gx2) / 0.22, 2.0))
               + 0.8 * smoothstep(0.1, 0.9, u_complexity) * exp(-pow((uv.x - gx3) / 0.16, 2.0));
    float glint = 1.0 - exp(-1.5 * beam);
    float plate = 0.012 + 0.035 * exp(dy / 0.34);
    float lowerK = plate * (0.70 + 0.55 * grain) + u_p.z * 0.40 * beam * (0.35 + 0.80 * grain) * exp(dy / 0.44);
    float rim = exp(-pow(dy / (2.5 * soft + 0.004), 2.0)) * (0.30 + 0.70 * glint) * 0.60;
    float upper = 0.008 + 0.033 * exp(-max(dy, 0.0) / 0.25);
    upper *= 0.85 + 0.15 * sin(uv.x * 9.0 + u_seed.x);
    float k = mix(upper, lowerK, below) + rim;
    return wfX_ink(0.40 + 0.22 * grain + 0.20 * glint * below, k, fn);
  }
`);

/* ------------------------------------------------------------------ 97 */
const THEATRE_VELVET_SOURCE = tactileSource(97, 0.32, 0.54, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float px = wfX_px();
    float osc = wfX_osc();
    float th = wfX_theta();
    float R = wfX_radius();
    float pitch = max(u_p.x / wfDensity(), 60.0 * px * mix(1.0, 1.4, u_cameraSafe));
    float billow = pfbm(vec2(uv.x * 0.6, uv.y * 0.35) + 3.0, th, R, 2, 1.1, u_seed.xy);
    float x = uv.x + u_p.y * 0.10 * billow + 0.03 * u_p.y * sin(uv.y * 2.1 + osc * th);
    // Folds gather toward the top, as if tied back at the rail.
    float a = TAU * x / pitch * (1.0 + 0.35 * (0.5 - fn.y)) + u_seed.x * 0.1;
    float sl = (cos(a) + 0.9 * cos(2.0 * a + 0.9)) / 1.9;
    float h = (sin(a) + 0.45 * sin(2.0 * a + 0.9)) / 1.45;
    // Offset the lamp sweep so the cut falls away from its fastest motion.
    float lx = 0.55 * sin(osc * th + u_seed.z + 0.65);
    vec3 n = normalize(vec3(sl * 1.1, 0.0, 1.0));
    vec3 L = normalize(vec3(lx, 0.3, 0.7));
    float diffuse = clamp(dot(n, L), 0.0, 1.0);
    // Velvet nap: grazing slopes catch a soft rim, biased toward the lamp.
    float rim = pow(clamp(abs(sl), 0.0, 1.0), 3.0) * (0.50 + 0.50 * clamp(sl * lx * 2.0 + 0.4, 0.0, 1.0));
    float fold = 0.5 + 0.5 * h;
    float pool = exp(-pow((fn.y - 0.02) / 0.18, 2.0));
    float window = 0.45 + 0.55 * exp(-pow(uv.x / (0.9 * view.x + 0.3), 2.0));
    float k = (0.030 + 0.24 * pow(diffuse, 1.3) * (0.35 + 0.65 * fold) + u_p.z * 0.34 * rim) * window + 0.07 * pool;
    // Valance: a scalloped swag across the top with a bright trim.
    float swag = 0.5 + 0.5 * cos(TAU * uv.x / (3.0 * pitch));
    float edgeY = 0.5 * view.y - 0.06 - 0.09 * swag;
    float soft = max(0.006, wfX_aa());
    float val = smoothstep(edgeY - soft, edgeY + soft, uv.y);
    float trim = exp(-pow((uv.y - edgeY) / (0.010 + soft), 2.0));
    k = mix(k, 0.035 + 0.05 * (0.5 + 0.5 * cos(TAU * uv.x / pitch)), val) + 0.22 * trim * u_p.z;
    return wfX_ink(0.26 + 0.34 * rim + 0.20 * pool + 0.22 * trim, k, fn);
  }
`);

/* ------------------------------------------------------------------ 98 */
const MOSAIC_TESSERAE_SOURCE = tactileSource(98, 0.40, 0.58, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float px = wfX_px();
    float tile = max(u_p.x / wfDensity(), 9.0 * px * mix(1.0, 1.5, u_cameraSafe));
    vec2 q = uv / tile;
    vec2 iq = floor(q);
    vec2 fq = fract(q) - 0.5;
    vec2 h = hash22(iq + 13.0);
    float h2 = hash12(iq + 71.0);
    // Hand-set tesserae: each tile twists and drifts a little in its bed of grout.
    float ang = (h.x - 0.5) * 0.30 * u_p.y;
    mat2 Rt = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    vec2 r = Rt * (fq - (h - 0.5) * 0.10 * u_p.y);
    vec2 dq = abs(r) - 0.38;
    float sdf = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - 0.06;
    float aa = px / tile * 1.2 * mix(1.0, 1.6, u_cameraSafe);
    float cover = 1.0 - smoothstep(-aa, aa, sdf);
    vec2 cuv = (iq + 0.5) * tile;
    // Rosette motif; every tile takes one flat color from its center.
    float rr = length(cuv);
    float ang0 = atan(cuv.y, cuv.x + 0.00001);
    float pat = 0.5 + 0.5 * cos(TAU * rr * mix(1.2, 2.6, u_complexity) + 3.0 * cos(8.0 * ang0));
    float gold = step(0.82 - 0.20 * u_complexity, h2);
    float glint = gold * pow(0.5 + 0.5 * sin(wfX_osc() * wfX_theta() + TAU * h.y), 6.0);
    float glow = 0.35 + 0.65 * exp(-dot(cuv, cuv) / (0.55 * view.x * view.y + 0.2));
    float hi = clamp(dot(r / max(length(r), 0.0001), vec2(-0.6, 0.8)), 0.0, 1.0) * smoothstep(-0.12, 0.0, sdf);
    float ground = 0.010 + 0.033 * glow * pow(pat, 3.0) * (0.6 + 0.4 * h.y);
    float k = 0.005 + cover * (ground + 0.34 * glint * u_p.z + 0.042 * hi);
    return wfX_ink(0.30 + 0.45 * pat + 0.20 * gold, k, fn);
  }
`);

/* ------------------------------------------------------------------ 99 */
const MARBLE_RELIEF_SOURCE = tactileSource(99, 0.34, 0.56, glsl`
  float wfX_height(vec2 uv, vec2 view) {
    float hs = 0.0;
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      float wgt = i < 2 ? 1.0 : smoothstep(0.05 + 0.35 * (f - 2.0), 0.45 + 0.35 * (f - 2.0), u_complexity);
      vec2 c = vec2(0.30 * cos(2.4 * f + 1.0) * view.x, 0.28 * sin(1.9 * f + 0.5) * view.y);
      vec2 d = (uv - c) / (0.28 + 0.06 * f);
      hs += wgt * (0.9 - 0.15 * f) * exp(-dot(d, d));
    }
    // Drapery ripples ride the bumps instead of ignoring them.
    float rip = 0.060 * u_p.z * sin(TAU * (dot(uv, vec2(0.8, 0.6)) * 2.2 * wfDensity() + 1.4 * hs));
    return hs * 0.30 + rip;
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float e = 1.2 * wfX_px();
    float h = wfX_height(uv, view);
    float hx = wfX_height(uv + vec2(e, 0.0), view);
    float hy = wfX_height(uv + vec2(0.0, e), view);
    vec2 gr = vec2(hx - h, hy - h) / e;
    vec3 n = normalize(vec3(-gr * u_p.x, 1.0));
    float a = wfX_wind() * wfX_theta() + 0.6;
    vec3 L = normalize(vec3(0.85 * cos(a), 0.55 * sin(a), 0.38));
    float diffuse = clamp(dot(n, L), 0.0, 1.0);
    float vn = pnoise(uv * 2.2, 0.0, 0.0, u_seed.xy);
    float vein = exp(-pow(abs(vn) / 0.035, 2.0));
    float lit = pow(diffuse, 11.5);
    float k = 0.008 + 0.34 * lit + 0.18 * u_p.y * vein * (0.18 + 0.82 * lit);
    return wfX_ink(0.50 + 0.30 * diffuse + 0.10 * vein, k, fn);
  }
`);

/* ----------------------------------------------------------------- 100 */
const EDITORIAL_DUOTONE_SOURCE = tactileSource(100, 0.42, 0.60, glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 view = wfX_view();
    float br = sin(wfX_osc() * wfX_theta() + u_seed.x);
    vec2 sc = vec2(0.22 * view.x, -0.12 + 0.03 * br);
    float r0 = u_p.x * (1.0 + 0.04 * br);
    float aa = wfX_aa();
    float sun = 1.0 - smoothstep(r0 - aa, r0 + aa, length(uv - sc));
    // Retro cut-outs: bands widen toward the bottom of the disc.
    float sy = (uv.y - (sc.y - r0)) / (2.0 * r0);
    float nStripe = mix(5.0, 11.0, u_complexity);
    float gap = clamp((0.55 - sy) / 0.55, 0.0, 1.0) * 0.5;
    float bandAA = aa / (2.0 * r0) * nStripe;
    float cut = smoothstep(gap - bandAA, gap + bandAA, fract(sy * nStripe));
    float plate = sun * mix(1.0, cut, step(sy, 0.55));
    // The second plate registers a hair off the first.
    float sun2 = 1.0 - smoothstep(r0 - aa, r0 + aa, length(uv - sc - vec2(0.014, -0.010)));
    float misreg = clamp(sun2 - sun, 0.0, 1.0);
    // Diagonal wash whose boundary breathes with the loop.
    vec2 wd = normalize(vec2(0.55, 0.83));
    float wd1 = dot(uv, wd) + 0.06 * br;
    float wash = smoothstep(-0.25, 0.35, wd1);
    float cx = smoothstep(0.1, 0.9, u_complexity);
    // Complexity cuts the wash into bold printed bands and rings the disc with echo lines.
    float bandsW = smoothstep(0.30, 0.70, 0.5 + 0.5 * cos(TAU * wd1 * mix(1.0, 5.0, u_complexity)));
    wash *= mix(1.0, 0.35 + 0.65 * bandsW, cx);
    float echo = exp(-pow((length(uv - sc) - r0 * 1.35) / (0.012 + aa), 2.0)) + 0.6 * exp(-pow((length(uv - sc) - r0 * 1.7) / (0.012 + aa), 2.0));
    // Static riso grain on the output-pixel lattice.
    float gr = hash12(floor(fn * u_outputRes / 2.0) + u_seed.xy);
    float grain = 1.0 + (gr - 0.5) * 0.7 * smoothstep(0.1, 0.9, u_complexity + 0.2) * u_p.z;
    vec3 c = samplePalette(0.38) * (0.010 + 0.09 * u_p.y * wash) * grain;
    c += samplePalette(0.62) * 0.30 * plate * grain;
    c += samplePalette(0.90) * 0.16 * misreg;
    c += samplePalette(0.72) * 0.20 * pow(echo, 1.8) * cx;
    return wfX_color(c, fn);
  }
`);

/** IDs 85..100 are permanent; array position is never serialized. */
export const WAVE_TACTILE_GRAPHIC_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 85, slug: 'woven-tapestry', name: 'Woven Tapestry', family: 'material',
    version: 1, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 21, defaultFinishId: 0,
    params: [
      param('thread', 'Thread width', 0.012, 0.045, 0.024, true),
      param('relief', 'Weave relief', 0, 1, 0.65, true),
      param('motif', 'Dyed motif', 0, 1, 0.6, false),
    ],
    fragmentSource: WOVEN_TAPESTRY_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['tapestry', 'textile', 'woven', 'tactile'],
  },
  {
    id: 86, slug: 'woodblock-waves', name: 'Woodblock Waves', family: 'current',
    version: 1, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 30, defaultFinishId: 0,
    params: [
      param('scale', 'Wave scale', 0.10, 0.34, 0.20, true),
      param('swell', 'Tidal swell', 0, 1, 0.65, true),
      param('keyline', 'Ink keyline', 0.015, 0.09, 0.04, false),
    ],
    fragmentSource: WOODBLOCK_WAVES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['woodblock', 'printmaking', 'waves', 'water'],
  },
  {
    id: 87, slug: 'impasto-drift', name: 'Impasto Light', family: 'material',
    version: 1, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 27, defaultFinishId: 0,
    params: [
      param('scale', 'Stroke scale', 0.6, 2.4, 1.2, true),
      param('thickness', 'Paint thickness', 0.2, 1.4, 0.8, true),
      param('gloss', 'Wet gloss', 0, 1, 0.45, false),
    ],
    fragmentSource: IMPASTO_DRIFT_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['oil-paint', 'impasto', 'painterly', 'warm'],
  },
  {
    id: 88, slug: 'hammered-brass', name: 'Hammered Brass', family: 'material',
    version: 1, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('dimple', 'Hammer size', 0.06, 0.22, 0.11, true),
      param('depth', 'Dent depth', 0.2, 1.4, 0.8, true),
      param('sheen', 'Antique sheen', 0, 1, 0.55, false),
    ],
    fragmentSource: HAMMERED_BRASS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['brass', 'metal', 'hammered', 'antique'],
  },
  {
    id: 89, slug: 'gold-kintsugi', name: 'Gold Kintsugi', family: 'material',
    version: 1, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.02, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.06, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('scale', 'Fracture scale', 0.7, 2.2, 1.3, true),
      param('veinWidth', 'Gold vein width', 2.5, 8, 4, true, { unit: 'px' }),
      param('gold', 'Gold fill', 0.3, 1, 0.8, false),
    ],
    fragmentSource: GOLD_KINTSUGI_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['kintsugi', 'obsidian', 'gold', 'luxury'],
  },
  {
    id: 90, slug: 'chiaroscuro-spots', name: 'Chiaroscuro Spots', family: 'form',
    version: 1, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 40, defaultFinishId: 0,
    params: [
      param('beam', 'Beam width', 0.05, 0.22, 0.10, true),
      param('sweep', 'Sweep travel', 0.1, 1, 0.55, true),
      param('pool', 'Floor pool', 0, 1, 0.55, false),
    ],
    fragmentSource: CHIAROSCURO_SPOTS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['theatrical', 'spotlight', 'chiaroscuro', 'drama'],
  },
  {
    id: 91, slug: 'topo-ridge-light', name: 'Topographic Ridge Light', family: 'material',
    version: 1, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.035, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 28, defaultFinishId: 0,
    params: [
      param('scale', 'Terrain scale', 0.6, 2.0, 1.1, true),
      param('levels', 'Elevation steps', 6, 16, 10, true),
      param('ridgeWidth', 'Ridge light width', 2.5, 8, 3.5, false, { unit: 'px' }),
      param('relief', 'Hillshade relief', 0, 1.6, 0.9, false),
    ],
    fragmentSource: TOPO_RIDGE_LIGHT_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['topographic', 'terrain', 'map', 'hillshade'],
  },
  {
    id: 92, slug: 'silk-pleat-drape', name: 'Silk Pleat Drape', family: 'material',
    version: 1, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 31, defaultFinishId: 0,
    params: [
      param('pleat', 'Pleat width', 0.10, 0.40, 0.22, true),
      param('sag', 'Cloth sag', 0, 1, 0.6, true),
      param('sheen', 'Satin sheen', 0, 1, 0.6, false),
    ],
    fragmentSource: SILK_PLEAT_DRAPE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['silk', 'satin', 'drape', 'soft'],
  },
  {
    id: 93, slug: 'frosted-terrazzo', name: 'Frosted Terrazzo', family: 'pane',
    version: 1, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 23, defaultFinishId: 0,
    params: [
      param('chip', 'Chip scale', 0.12, 0.45, 0.24, true),
      param('shimmer', 'Frost shimmer', 0, 1, 0.55, true),
      param('mottle', 'Matrix mottle', 0, 1, 0.4, false),
    ],
    fragmentSource: FROSTED_TERRAZZO_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['terrazzo', 'stone', 'frosted', 'modern'],
  },
  {
    id: 94, slug: 'halftone-sweep', name: 'Halftone Praise Sweep', family: 'form',
    version: 1, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 43, defaultFinishId: 0,
    params: [
      param('dot', 'Dot pitch', 0.02, 0.07, 0.036, true),
      param('bands', 'Sweep bands', 0.4, 2.4, 1.0, true),
      param('ink', 'Ink load', 0.4, 1, 0.8, false),
    ],
    fragmentSource: HALFTONE_SWEEP_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['halftone', 'print', 'praise', 'graphic'],
  },
  {
    id: 95, slug: 'marbled-ink', name: 'Marbled Ink', family: 'haze',
    version: 1, composition: 'field', channels: ['E'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 0,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.25,
    defaultPaletteId: 37, defaultFinishId: 0,
    params: [
      param('scale', 'Marble scale', 0.5, 1.8, 0.9, true),
      param('swirl', 'Ink swirl', 0.2, 1.4, 0.8, true),
      param('diffusion', 'Ink diffusion', 0, 1, 0.3, false),
    ],
    fragmentSource: MARBLED_INK_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['marbling', 'ink', 'ebru', 'printmaking'],
  },
  {
    id: 96, slug: 'titanium-horizon', name: 'Titanium Horizon', family: 'material',
    version: 1, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('brush', 'Brush density', 40, 130, 80, true),
      param('horizon', 'Horizon height', 0.3, 0.6, 0.45, true),
      param('glint', 'Glint strength', 0, 1, 0.6, false),
    ],
    fragmentSource: TITANIUM_HORIZON_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['titanium', 'metal', 'brushed', 'horizon'],
  },
  {
    id: 97, slug: 'theatre-velvet', name: 'Theatre Velvet', family: 'current',
    version: 1, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 29, defaultFinishId: 0,
    params: [
      param('fold', 'Fold width', 0.18, 0.60, 0.34, true),
      param('billow', 'Billow', 0.1, 0.9, 0.45, true),
      param('nap', 'Velvet nap', 0.2, 1, 0.7, false),
    ],
    fragmentSource: THEATRE_VELVET_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['velvet', 'curtain', 'theatre', 'luxury'],
  },
  {
    id: 98, slug: 'mosaic-tesserae', name: 'Mosaic Tesserae', family: 'pane',
    version: 1, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 44, defaultFinishId: 0,
    params: [
      param('tile', 'Tile size', 0.03, 0.10, 0.055, true),
      param('hand', 'Hand-set irregularity', 0, 1, 0.6, true),
      param('glint', 'Gold glint', 0, 1, 0.55, false),
    ],
    fragmentSource: MOSAIC_TESSERAE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['mosaic', 'tesserae', 'byzantine', 'gold'],
  },
  {
    id: 99, slug: 'marble-relief', name: 'Marble Relief', family: 'form',
    version: 1, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 36, defaultFinishId: 0,
    params: [
      param('relief', 'Relief depth', 0.4, 2.2, 1.2, true),
      param('vein', 'Marble veining', 0, 1, 0.5, true),
      param('drape', 'Drapery ripple', 0, 1, 0.5, false),
    ],
    fragmentSource: MARBLE_RELIEF_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['marble', 'sculpture', 'relief', 'raking-light'],
  },
  {
    id: 100, slug: 'editorial-duotone', name: 'Editorial Duotone', family: 'form',
    version: 1, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 45, defaultFinishId: 0,
    params: [
      param('sun', 'Disc size', 0.16, 0.46, 0.30, true),
      param('wash', 'Wash strength', 0, 1, 0.7, true),
      param('grain', 'Riso grain', 0, 1, 0.5, false),
    ],
    fragmentSource: EDITORIAL_DUOTONE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['duotone', 'editorial', 'poster', 'graphic'],
  },
] satisfies LookManifest[]);
