// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Worship Frames palettes and color math.
 *
 * Palettes are four sRGB stops ordered [ground, mid, accent, light]. Stops are
 * display-referred targets: the renderer receives them as linear sRGB in
 * `u_pal[4]` and keeps identity below the 0.80 tone-mapping knee, so a church's
 * hex code comes out as that hex code.
 *
 * The curated palette data is dedicated to the public
 * domain under CC0-1.0. The code in this file is Apache-2.0.
 *
 * Pure functions only: no DOM, no storage, no network. Safe for both the engine
 * and the Studio UI.
 */

import type { HexColor, PaletteManifest, ProvenanceRecord } from '../types.js';

import { WAVE_SEASONAL_PALETTES } from './wave-seasonal.js';
import { WAVE_MOOD_PALETTES } from './wave-moods.js';
import { WAVE_VIBRANT_PALETTES } from './wave-vibrant.js';
import { WAVE_HIGH_CONTRAST_PALETTES } from './wave-high-contrast.js';
import { WAVE_MULTIHUE_PALETTES } from './wave-multihue.js';
import { WAVE_STAGE_VIBRANT_PALETTES } from './wave-stage-vibrant-palettes.js';
import { WAVE_PALETTES_96 } from './wave-palettes-96.js';
import { WAVE_PALETTES_100 } from './wave-palettes-100.js';
import { LIGHTING_PALETTES } from './lighting.js';
import { WAVE_FULLCOLOR_MESH_PALETTES } from './wave-fullcolor-mesh.js';

export {
  WAVE_SEASONAL_PALETTES, WAVE_MOOD_PALETTES, WAVE_VIBRANT_PALETTES, WAVE_HIGH_CONTRAST_PALETTES,
  WAVE_MULTIHUE_PALETTES, WAVE_STAGE_VIBRANT_PALETTES, WAVE_PALETTES_96, WAVE_PALETTES_100,
  WAVE_FULLCOLOR_MESH_PALETTES, LIGHTING_PALETTES,
};

const PALETTE_PROVENANCE: ProvenanceRecord = {
  author: 'Beam Networks',
  license: 'CC0-1.0',
  origin: 'original',
};

/** Curated stage palettes. IDs are immutable and append-only. */
export const PALETTES: readonly PaletteManifest[] = Object.freeze(([
  {
    id: 1,
    slug: 'candlelight',
    name: 'Candlelight',
    stops: ['#0D0907', '#3A1E0E', '#A8571F', '#F2C27B'],
    seasonalTags: ['christmas-eve', 'evening'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 2,
    slug: 'watchnight',
    name: 'Watchnight',
    stops: ['#070912', '#141B33', '#6B5A3A', '#E6C88A'],
    seasonalTags: ['christmas', 'new-years-eve'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 3,
    slug: 'vespers',
    name: 'Vespers',
    stops: ['#0B0E1A', '#1E2A4A', '#7A5A78', '#E8B98A'],
    seasonalTags: ['evening', 'any'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 4,
    slug: 'advent',
    name: 'Advent',
    stops: ['#0A0B16', '#1F2147', '#4E3F78', '#BFB3DA'],
    seasonalTags: ['advent'],
    provenance: { ...PALETTE_PROVENANCE, notes: 'Violet kept muted on purpose.' },
  },
  {
    id: 5,
    slug: 'first-light',
    name: 'First Light',
    stops: ['#0E0D14', '#3B3550', '#D98E6B', '#F7E3C4'],
    seasonalTags: ['easter', 'morning'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 6,
    slug: 'pentecost',
    name: 'Pentecost',
    stops: ['#120605', '#4A0F0A', '#B8321C', '#F4A15D'],
    seasonalTags: ['pentecost'],
    provenance: { ...PALETTE_PROVENANCE, notes: 'Chroma capped for LED walls.' },
  },
  {
    id: 7,
    slug: 'ash',
    name: 'Ash',
    stops: ['#0C0C0E', '#2A2A30', '#6E6A72', '#C9C4BE'],
    seasonalTags: ['lent', 'good-friday', 'memorial'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 8,
    slug: 'eucalyptus',
    name: 'Eucalyptus',
    stops: ['#07100D', '#16322B', '#4F7F6A', '#CFE0C8'],
    seasonalTags: ['ordinary-time'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 9,
    slug: 'slate',
    name: 'Slate',
    stops: ['#070B10', '#18283A', '#4C7391', '#D5E3EE'],
    seasonalTags: ['baptism', 'any'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 10,
    slug: 'sage-and-bone',
    name: 'Sage & Bone',
    stops: ['#0B0D0A', '#2C3328', '#8A9A7C', '#ECE6DA'],
    seasonalTags: ['any', 'quiet'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 11,
    slug: 'terracotta',
    name: 'Terracotta',
    stops: ['#100908', '#3D1D17', '#B5654F', '#F0C2A8'],
    seasonalTags: ['harvest', 'any'],
    provenance: PALETTE_PROVENANCE,
  },
  {
    id: 12,
    slug: 'silver',
    name: 'Silver',
    stops: ['#08090A', '#24272B', '#7C838C', '#E6E9EC'],
    seasonalTags: ['any', 'brand-neutral'],
    provenance: PALETTE_PROVENANCE,
  },
  ...WAVE_SEASONAL_PALETTES, ...WAVE_MOOD_PALETTES, ...WAVE_VIBRANT_PALETTES, ...WAVE_HIGH_CONTRAST_PALETTES,
  ...WAVE_MULTIHUE_PALETTES, ...WAVE_STAGE_VIBRANT_PALETTES, ...WAVE_PALETTES_96, ...WAVE_PALETTES_100,
  ...WAVE_FULLCOLOR_MESH_PALETTES,
  ...LIGHTING_PALETTES,
] satisfies PaletteManifest[]).map((palette): PaletteManifest => ({ ...palette, tags: [...(palette.tags ?? palette.seasonalTags)], tier: palette.id <= 12 ? 'free' : 'supporter' })));

/** Seasonal tags in display order, for the palette filter chips. */
export const PALETTE_SEASONAL_TAGS: readonly string[] = Object.freeze([
  'advent',
  'christmas-eve',
  'christmas',
  'new-years-eve',
  'lent',
  'good-friday',
  'easter',
  'pentecost',
  'ordinary-time',
  'harvest',
  'baptism',
  'memorial',
  'morning',
  'evening',
  'quiet',
  'brand-neutral',
  'high-contrast',
  'any',
]);

const PALETTES_BY_ID = new Map<number, PaletteManifest>(PALETTES.map((p) => [p.id, p]));
const PALETTES_BY_SLUG = new Map<string, PaletteManifest>(PALETTES.map((p) => [p.slug, p]));

export function getPaletteById(id: number): PaletteManifest | undefined {
  return PALETTES_BY_ID.get(id);
}

export function getPaletteBySlug(slug: string): PaletteManifest | undefined {
  return PALETTES_BY_SLUG.get(slug);
}

// ---------------------------------------------------------------------------
// Color math
// ---------------------------------------------------------------------------

export type Rgb = [number, number, number];

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** OKLab L above which a ground stop is flagged as too bright (builder). */
export const CHURCH_GROUND_MAX_L = 0.2;
/** OKLab L above which a ground stop is flagged as too bright (evaluator). */
export const GROUND_WARN_L = 0.22;
/** OKLCH chroma above which a red or blue is likely to clip on LED walls. */
export const LED_CHROMA_WARN = 0.17;

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** True for `#RGB` or `#RRGGBB` (the leading `#` is optional). */
export function isHexColor(value: string): boolean {
  return HEX_RE.test(value.trim());
}

/** Normalizes `abc`, `#abc`, `#AABBCC` to uppercase `#AABBCC`. Throws on invalid input. */
export function normalizeHex(value: string): HexColor {
  const m = HEX_RE.exec(value.trim());
  if (!m || m[1] === undefined) throw new Error(`Not a hex color: "${value}"`);
  let body = m[1];
  if (body.length === 3) {
    body = body
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  return `#${body.toUpperCase()}`;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/** sRGB hex to linear-light sRGB in [0, 1] per channel. */
export function hexToLinearRgb(hex: string): Rgb {
  const h = normalizeHex(hex);
  const n = parseInt(h.slice(1), 16);
  return [
    srgbToLinear(((n >> 16) & 255) / 255),
    srgbToLinear(((n >> 8) & 255) / 255),
    srgbToLinear((n & 255) / 255),
  ];
}

/** Linear-light sRGB to uppercase `#RRGGBB`. Channels are clipped to [0, 1]. */
export function linearRgbToHex(rgb: Rgb): HexColor {
  const to8 = (v: number): string =>
    Math.round(clamp01(linearToSrgb(clamp01(v))) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to8(rgb[0])}${to8(rgb[1])}${to8(rgb[2])}`.toUpperCase() as HexColor;
}

/** Linear sRGB to OKLab (Björn Ottosson's published matrices). */
export function linearRgbToOklab(rgb: Rgb): Rgb {
  const [r, g, b] = rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab to linear sRGB (may fall outside [0, 1] for out-of-gamut colors). */
export function oklabToLinearRgb(lab: Rgb): Rgb {
  const [L, a, b] = lab;
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** OKLab lightness L of a hex color (0 = black, 1 = white). */
export function hexLightness(hex: string): number {
  return linearRgbToOklab(hexToLinearRgb(hex))[0];
}

/** Hex to OKLCH. Hue is in degrees [0, 360); achromatic colors report h = 0. */
export function hexToOklch(hex: string): Oklch {
  const [l, a, b] = linearRgbToOklab(hexToLinearRgb(hex));
  const c = Math.hypot(a, b);
  let h = c < 1e-6 ? 0 : (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l, c, h };
}

function oklchToLinear(o: Oklch): Rgb {
  const hr = (o.h * Math.PI) / 180;
  return oklabToLinearRgb([o.l, o.c * Math.cos(hr), o.c * Math.sin(hr)]);
}

function inGamut(rgb: Rgb, eps = 1e-6): boolean {
  return rgb.every((v) => v >= -eps && v <= 1 + eps);
}

/**
 * OKLCH to hex. Out-of-gamut colors are mapped into sRGB by reducing chroma at
 * constant L and h (binary search), which keeps the lightness the user chose.
 */
export function oklchToHex(oklch: Oklch): { hex: HexColor; gamutMapped: boolean } {
  const l = clamp01(oklch.l);
  const h = ((oklch.h % 360) + 360) % 360;
  const c = Math.max(0, oklch.c);
  const direct = oklchToLinear({ l, c, h });
  if (inGamut(direct)) return { hex: linearRgbToHex(direct), gamutMapped: false };
  let lo = 0;
  let hi = c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinear({ l, c: mid, h }))) lo = mid;
    else hi = mid;
  }
  return { hex: linearRgbToHex(oklchToLinear({ l, c: lo, h })), gamutMapped: true };
}

/** WCAG relative luminance of a hex color (linear Rec.709 / sRGB weights). */
export function hexLuminance(hex: string): number {
  const [r, g, b] = hexToLinearRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Interpolates two hex colors in OKLab. `t` in [0, 1]. */
export function mixOklab(a: string, b: string, t: number): HexColor {
  const la = linearRgbToOklab(hexToLinearRgb(a));
  const lb = linearRgbToOklab(hexToLinearRgb(b));
  const k = clamp01(t);
  const lab: Rgb = [la[0] + (lb[0] - la[0]) * k, la[1] + (lb[1] - la[1]) * k, la[2] + (lb[2] - la[2]) * k];
  return linearRgbToHex(oklabToLinearRgb(lab));
}

/**
 * CPU mirror of the shader's `samplePalette(t)`: smooth OKLab interpolation
 * across the four stops placed at t = 0, 1/3, 2/3, 1. Used for palette-aware
 * thumbnails (index-map recoloring) and swatch gradients in the Studio.
 */
export function samplePaletteHex(stops: readonly [HexColor, HexColor, HexColor, HexColor], t: number): HexColor {
  const x = clamp01(t) * 3;
  const i = Math.min(2, Math.floor(x));
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  return mixOklab(stops[i] as HexColor, stops[i + 1] as HexColor, s);
}

function isLedRiskHue(h: number): 'red' | 'blue' | null {
  // OKLCH hue: pure sRGB red ≈ 29°, pure blue ≈ 264°.
  if (h >= 350 || h < 45) return 'red';
  if (h >= 225 && h < 300) return 'blue';
  return null;
}

/**
 * Stage checks shown inline in the palette editor. Warnings only: the editor
 * never auto-fixes a church's colors.
 */
export function evaluatePaletteWarnings(stops: readonly [HexColor, HexColor, HexColor, HexColor]): string[] {
  const warnings: string[] = [];
  const lch = stops.map((s) => hexToOklch(s));
  const ground = lch[0];
  if (ground && ground.l > GROUND_WARN_L) {
    warnings.push(`Ground is bright (L ${ground.l.toFixed(2)}): lyrics will struggle. Aim for L 0.20 or lower.`);
  }
  for (let i = 1; i < lch.length; i++) {
    const prev = lch[i - 1];
    const cur = lch[i];
    if (prev && cur && cur.l + 0.02 < prev.l) {
      warnings.push(`Stops are out of order: stop ${i + 1} is darker than stop ${i}. Looks read stops dark to light.`);
      break;
    }
  }
  const flagged = new Set<string>();
  lch.forEach((c, i) => {
    const hue = isLedRiskHue(c.h);
    if (hue && c.c > LED_CHROMA_WARN && !flagged.has(hue)) {
      flagged.add(hue);
      warnings.push(
        `High chroma ${hue} (stop ${i + 1}, C ${c.c.toFixed(2)}): may clip or bloom on LED walls. Try a little less chroma.`,
      );
    }
  });
  const light = lch[3];
  if (ground && light && light.l - ground.l < 0.35) {
    warnings.push('Little range between ground and light: Looks will read flat. Try a lighter fourth stop.');
  }
  return warnings;
}

/**
 * Builds a four-stop palette from pasted church brand colors (up to 5 used).
 * Colors are sorted by OKLab lightness; the darkest becomes the ground. If the
 * ground is brighter than L 0.20, a darkened ground (same hue, lower L and C)
 * is generated and the original keeps its place as a color stop.
 * Fewer than four colors are padded with OKLab-interpolated stops.
 */
export function buildPaletteFromChurchColors(hexList: string[]): {
  stops: [HexColor, HexColor, HexColor, HexColor];
  warnings: string[];
} {
  const warnings: string[] = [];
  const valid: HexColor[] = [];
  for (const raw of hexList) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (!isHexColor(trimmed)) {
      warnings.push(`Ignored "${trimmed}": not a hex color.`);
      continue;
    }
    const hex = normalizeHex(trimmed);
    if (!valid.includes(hex)) valid.push(hex);
  }
  if (valid.length > 5) {
    warnings.push(`Used the first 5 of ${valid.length} colors.`);
    valid.length = 5;
  }
  if (valid.length === 0) {
    const fallback = PALETTES[11]!.stops;
    warnings.push('No valid colors pasted: showing Silver.');
    return { stops: [fallback[0], fallback[1], fallback[2], fallback[3]], warnings };
  }

  let sorted = [...valid].sort((a, b) => hexLightness(a) - hexLightness(b));

  // Ground: the darkest pasted color, or a darkened derivative when it is too bright.
  const darkest = hexToOklch(sorted[0]!);
  if (darkest.l > CHURCH_GROUND_MAX_L) {
    const ground = oklchToHex({ l: 0.14, c: Math.min(darkest.c, 0.03), h: darkest.h }).hex;
    warnings.push(
      `Darkest color is bright (L ${darkest.l.toFixed(2)}): added a darker ground (${ground}) so lyrics stay readable.`,
    );
    sorted = [ground, ...sorted];
  }

  // Reduce to exactly four stops.
  let stops: HexColor[];
  if (sorted.length >= 4) {
    if (sorted.length >= 5) {
      // Keep ground and lightest, then the two middle colors that are farthest apart in L.
      const mids = sorted.slice(1, -1);
      let best: [HexColor, HexColor] = [mids[0]!, mids[mids.length - 1]!];
      let bestGap = -1;
      for (let i = 0; i < mids.length; i++) {
        for (let j = i + 1; j < mids.length; j++) {
          const gap = hexLightness(mids[j]!) - hexLightness(mids[i]!);
          if (gap > bestGap) {
            bestGap = gap;
            best = [mids[i]!, mids[j]!];
          }
        }
      }
      stops = [sorted[0]!, best[0], best[1], sorted[sorted.length - 1]!];
      warnings.push('Five colors given: used the ground, the lightest and the two most distinct in between.');
    } else {
      stops = sorted.slice(0, 4);
    }
  } else if (sorted.length === 3) {
    // Ground, mid, light → insert an accent between mid and light.
    stops = [sorted[0]!, sorted[1]!, mixOklab(sorted[1]!, sorted[2]!, 0.5), sorted[2]!];
  } else if (sorted.length === 2) {
    const g = sorted[0]!;
    const top = sorted[1]!;
    stops = [g, mixOklab(g, top, 0.3), mixOklab(g, top, 0.65), top];
  } else {
    // A single color: ground from it, plus a quiet ramp to a lighter tint of the same hue.
    const only = hexToOklch(sorted[0]!);
    const g = sorted[0]!;
    const light = oklchToHex({ l: Math.max(0.86, only.l), c: Math.min(only.c, 0.06), h: only.h }).hex;
    const accent = oklchToHex({ l: Math.max(0.55, Math.min(0.7, only.l + 0.3)), c: Math.min(only.c, 0.12), h: only.h }).hex;
    stops = [g, mixOklab(g, accent, 0.35), accent, light];
    warnings.push('One color given: built a tonal palette around it.');
  }

  // A pasted light stop that is not light leaves Looks flat; lift it softly with a note.
  const top = hexToOklch(stops[3]!);
  if (top.l < 0.6) {
    warnings.push(`Lightest color is dark (L ${top.l.toFixed(2)}): highlights will be dim.`);
  }

  const result: [HexColor, HexColor, HexColor, HexColor] = [stops[0]!, stops[1]!, stops[2]!, stops[3]!];
  for (const w of evaluatePaletteWarnings(result)) {
    if (!warnings.includes(w)) warnings.push(w);
  }
  return { stops: result, warnings };
}

/** Resolves a design's stops: curated palette by ID, or custom stops. */
export function resolvePaletteStops(
  paletteId: number | null,
  customStops?: readonly [HexColor, HexColor, HexColor, HexColor],
): readonly [HexColor, HexColor, HexColor, HexColor] {
  if (paletteId !== null) {
    const p = getPaletteById(paletteId);
    if (p) return p.stops;
  }
  if (customStops) return customStops;
  return PALETTES[0]!.stops;
}

/** Flattens four hex stops to 12 linear floats for `gl.uniform3fv(u_pal, …)`. */
export function paletteToLinearUniform(stops: readonly [HexColor, HexColor, HexColor, HexColor]): Float32Array {
  const out = new Float32Array(12);
  stops.forEach((s, i) => out.set(hexToLinearRgb(s), i * 3));
  return out;
}
