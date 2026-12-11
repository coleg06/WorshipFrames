// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Finishes: one post pass applied over any Look (one active at a time in v1;
 * grain and vignette also live independently in Grade).
 *
 * GLSL contract (see ../types.ts): each `fragmentSource` defines
 *   vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv)
 * where `u_tex` holds the Look's linear output and `fragNorm` is in [0, 1]^2.
 * Finish parameters arrive mapped in `u_fp`. Sources never declare uniforms;
 * the finish-pass prelude must declare `uniform sampler2D u_bloomTex;` (used
 * only by `bloom-halation`, harmless elsewhere). Sampling assumes
 * CLAMP_TO_EDGE + LINEAR on `u_tex` and `u_bloomTex`.
 *
 * Pixel-unit effects (L10) are specified in output pixels: one output pixel
 * is `1.0 / u_pxScale` render pixels.
 */

import { WAVE_EXTRA_FINISHES } from './wave-extra.js';
export { WAVE_EXTRA_FINISHES };
import type { FinishManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from '../looks/shared.js';

// ---------------------------------------------------------------------------
// 0 · None
// ---------------------------------------------------------------------------

const NONE_SOURCE = glsl`
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    return texture(u_tex, fragNorm).rgb;
  }
`;

// ---------------------------------------------------------------------------
// 1 · Reeded Glass
// ---------------------------------------------------------------------------

const REEDED_GLASS_SOURCE = glsl`
  // Reeded Glass — vertical cylindrical flutes over any Look.
  // u_fp.x flute width (fraction of output short side; floor 24 px, 32 px camera-safe)
  // u_fp.y refraction  u_fp.z sheen
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    float minPx = mix(24.0, 32.0, step(0.5, u_cameraSafe));
    float fluteOut = max(u_fp.x * min(u_outputRes.x, u_outputRes.y), minPx);
    float normPerOutPx = 1.0 / (u_pxScale * u_resolution.x);
    float flute = fluteOut * normPerOutPx;
    float k = u_fp.y;

    float xf = (fragNorm.x - 0.5) / flute + 0.5;
    float xl = fract(xf) * 2.0 - 1.0;
    float bend = xl * sqrt(max(1.0 - xl * xl, 0.0));
    vec2 base = vec2(fragNorm.x - k * bend * flute, fragNorm.y);
    // Dispersion <= 1 output px, zero at flute centre and edges.
    float disp = bend * normPerOutPx * min(1.0, k / 2.0);
    vec3 c;
    c.r = texture(u_tex, base - vec2(disp, 0.0)).r;
    c.g = texture(u_tex, base).g;
    c.b = texture(u_tex, base + vec2(disp, 0.0)).b;

    float edgeShade = 1.0 - 0.28 * pow(abs(xl), 7.0);
    float sheenW = mix(0.13, 0.2, step(0.5, u_cameraSafe));
    float sd = (xl + 0.42) / sheenW;
    float sheen = u_fp.z * exp(-sd * sd);
    return c * edgeShade + sheen * (0.012 + 0.6 * c);
  }
`;

// ---------------------------------------------------------------------------
// 2 · Frost
// ---------------------------------------------------------------------------

const FROST_SOURCE = glsl`
  // Frost — rotated-disk blur with a blue-noise-like rotation, plus a gentle etch.
  // u_fp.x radius (fraction of output short side)  u_fp.y etch
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    float radiusOut = u_fp.x * min(u_outputRes.x, u_outputRes.y);
    vec2 radius = vec2(radiusOut / u_pxScale) / u_resolution;
    vec2 px = floor(fragNorm * u_resolution);
    float ign = fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
    float rot = 6.2831853 * ign;
    vec3 acc = vec3(0.0);
    float wsum = 0.0;
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / 12.0);
      float a = fi * 2.39996323 + rot;
      float w = 1.0 - 0.45 * r * r;
      acc += texture(u_tex, fragNorm + r * radius * vec2(cos(a), sin(a))).rgb * w;
      wsum += w;
    }
    vec3 c = acc / wsum;
    float etch = hash12(px * 0.5 + u_seed.xy) - 0.5;
    float etchAmt = u_fp.y * (1.0 - 0.6 * step(0.5, u_cameraSafe));
    return c * (1.0 + 0.04 * etchAmt * etch);
  }
`;

// ---------------------------------------------------------------------------
// 3 · Bloom & Halation
// ---------------------------------------------------------------------------

const BLOOM_HALATION_SOURCE = glsl`
  // Bloom & Halation — adds the renderer's bloom chain (threshold 0.85 linear,
  // dual-Kawase) and a warm, red-shifted halation fringe (<= 15%).
  // u_fp.x bloom strength  u_fp.y halation (<= 0.15)
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 base = texture(u_tex, fragNorm).rgb;
    vec3 bloom = texture(u_bloomTex, fragNorm).rgb;
    // Halation sits wider than bloom: four taps at ~1.2% of the short side.
    float s = 0.012 * min(u_resolution.x, u_resolution.y);
    vec2 o = vec2(s) / u_resolution;
    float hal = 0.25 * (luma709(texture(u_bloomTex, fragNorm + vec2(o.x, 0.0)).rgb)
                      + luma709(texture(u_bloomTex, fragNorm - vec2(o.x, 0.0)).rgb)
                      + luma709(texture(u_bloomTex, fragNorm + vec2(0.0, o.y)).rgb)
                      + luma709(texture(u_bloomTex, fragNorm - vec2(0.0, o.y)).rgb));
    vec3 halTint = vec3(1.0, 0.36, 0.14);
    float halAmt = min(u_fp.y, 0.15);
    return base + bloom * u_fp.x + halTint * hal * halAmt;
  }
`;

// ---------------------------------------------------------------------------
// 4 · Film
// ---------------------------------------------------------------------------

const FILM_SOURCE = glsl`
  // Film — slight toe lift and G-channel grain (<= 4% amplitude), sized in output
  // pixels. Grain is reseeded by u_frameIndex, which is 0.0 when frozen.
  // u_fp.x grain amplitude (<= 0.04)  u_fp.y grain size (output px)  u_fp.z toe lift
  float film_vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 s = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, s.x), mix(c, d, s.x), s.y);
  }

  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 c = texture(u_tex, fragNorm).rgb;
    float toe = u_fp.z;
    // Toe: lifts only the deepest shadows, a little (stage black stays black).
    c += toe * exp(-c / 0.02);

    float grainPx = max(u_fp.y, 1.0);
    vec2 gp = fragNorm * u_outputRes / grainPx;
    vec2 jitter = hash22(vec2(u_frameIndex * 0.6180339 + 0.5, 7.7)) * 61.0;
    float g = film_vnoise(gp + jitter) - 0.5;
    // Where one render pixel covers several grain cells (small previews), the
    // eye averages them: scale amplitude so the preview does not exaggerate.
    float resolve = clamp(grainPx / max(u_pxScale, 1e-3), 0.0, 1.0);
    float amp = min(u_fp.x, 0.04) * resolve;
    return c * (1.0 + 2.0 * amp * g);
  }
`;

// ---------------------------------------------------------------------------
// 5 · Print Screen
// ---------------------------------------------------------------------------

const PRINT_SCREEN_SOURCE = glsl`
  // Print Screen — a riso-style dot screen. Light dots on the dark stage, dot area
  // follows the image, mean brightness is preserved. Pitch >= 8 output px, and
  // >= 12 output px in camera-safe mode.
  // u_fp.x pitch (fraction of output short side)  u_fp.y mix  u_fp.z screen angle (radians)
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    float minPitch = mix(8.0, 12.0, step(0.5, u_cameraSafe));
    float pitchOut = max(u_fp.x * min(u_outputRes.x, u_outputRes.y), minPitch);
    float pitch = pitchOut / max(u_pxScale, 1e-3);
    float ang = u_fp.z;
    mat2 rot = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
    vec2 px = fragNorm * u_resolution;
    vec2 g = (rot * px) / pitch;
    vec2 cell = floor(g) + 0.5;
    vec2 local = g - cell;
    // Cell centre back in render px (inverse rotation = transpose).
    vec2 centrePx = (cell * pitch) * rot;
    vec2 cn = centrePx / u_resolution;
    vec2 q = vec2(0.25 * pitch) / u_resolution;
    vec3 src = 0.25 * (texture(u_tex, cn + vec2(q.x, q.y)).rgb + texture(u_tex, cn + vec2(-q.x, q.y)).rgb
                     + texture(u_tex, cn + vec2(q.x, -q.y)).rgb + texture(u_tex, cn + vec2(-q.x, -q.y)).rgb);
    float v = clamp(sqrt(max(luma709(src), 0.0) / 0.3), 0.0, 1.0);
    float radius = mix(0.2, 0.62, v);
    float aa = (0.75 / pitch) * (1.0 + 0.8 * step(0.5, u_cameraSafe));
    float dotMask = 1.0 - smoothstep(radius - aa, radius + aa, length(local));
    float area = clamp(3.14159265 * radius * radius, 0.12, 1.0);
    vec3 inked = src * dotMask / area;
    return mix(texture(u_tex, fragNorm).rgb, inked, u_fp.y);
  }
`;

/** All Finishes, ordered by immutable ID (0 = None). */
export const FINISHES: readonly FinishManifest[] = Object.freeze([
  {
    id: 0,
    slug: 'none',
    name: 'None',
    version: 1,
    usesBloom: false,
    params: [],
    fragmentSource: NONE_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 1,
    slug: 'reeded-glass',
    name: 'Reeded Glass',
    version: 1,
    usesBloom: false,
    minPitchPx: 24,
    params: [
      param('fluteWidth', 'Flute width', 0.022, 0.1, 0.045, true, { unit: '× short side' }),
      param('refraction', 'Refraction', 0, 2.6, 1.4, true),
      param('sheen', 'Sheen', 0, 0.12, 0.05, false),
    ],
    fragmentSource: REEDED_GLASS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 2,
    slug: 'frost',
    name: 'Frost',
    version: 1,
    usesBloom: false,
    params: [
      param('radius', 'Frost', 0.004, 0.04, 0.016, true, { unit: '× short side' }),
      param('etch', 'Etch', 0, 1, 0.5, false),
    ],
    fragmentSource: FROST_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 3,
    slug: 'bloom-halation',
    name: 'Bloom & Halation',
    version: 1,
    usesBloom: true,
    params: [
      param('bloom', 'Bloom', 0, 0.6, 0.22, true),
      param('halation', 'Halation', 0, 0.15, 0.08, true),
    ],
    fragmentSource: BLOOM_HALATION_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 4,
    slug: 'film',
    name: 'Film',
    version: 1,
    usesBloom: false,
    params: [
      param('grain', 'Grain', 0, 0.04, 0.02, true),
      param('grainSize', 'Grain size', 1, 3, 1.6, false, { unit: 'px' }),
      param('toe', 'Toe lift', 0, 0.008, 0.0015, false),
    ],
    fragmentSource: FILM_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 5,
    slug: 'print-screen',
    name: 'Print Screen',
    version: 1,
    usesBloom: false,
    minPitchPx: 8,
    params: [
      param('pitch', 'Dot pitch', 0.0075, 0.03, 0.012, true, { unit: '× short side' }),
      param('mix', 'Strength', 0, 1, 0.85, true),
      param('angle', 'Screen angle', 0, 1.5707963, 0.3926991, false, { unit: 'rad' }),
    ],
    fragmentSource: PRINT_SCREEN_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
  },
  ...WAVE_EXTRA_FINISHES,
] satisfies FinishManifest[]);

const FINISHES_BY_ID = new Map<number, FinishManifest>(FINISHES.map((f) => [f.id, f]));
const FINISHES_BY_SLUG = new Map<string, FinishManifest>(FINISHES.map((f) => [f.slug, f]));

export function getFinishById(id: number): FinishManifest | undefined {
  return FINISHES_BY_ID.get(id);
}

export function getFinishBySlug(slug: string): FinishManifest | undefined {
  return FINISHES_BY_SLUG.get(slug);
}

/** Camera-safe pitch floor in output px for a Finish (12 px for Print Screen). */
export function finishMinPitchPx(finish: FinishManifest, cameraSafe: boolean): number | undefined {
  if (finish.minPitchPx === undefined) return undefined;
  if (finish.slug === 'print-screen' && cameraSafe) return 12;
  if (finish.slug === 'reeded-glass' && cameraSafe) return 32;
  return finish.minPitchPx;
}
