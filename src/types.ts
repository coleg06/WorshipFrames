// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Frozen Engine Contract for @worshipframes/engine v0.1
 *
 * Standard GLSL Uniforms guaranteed in every Look & Finish fragment shader:
 *   uniform vec2  u_resolution;    // render buffer pixel size
 *   uniform vec2  u_outputRes;     // target output canvas pixel size
 *   uniform float u_pxScale;       // u_outputRes.y / u_resolution.y (Loop Contract L10)
 *   uniform float u_phase;         // exact discrete phase k / N in [0, 1)
 *   uniform float u_theta;         // 2.0 * PI * u_phase
 *   uniform float u_loopSec;       // loop duration D in seconds
 *   uniform float u_complexity;   // 0..1; 0.5 balanced
 *   uniform float u_speed;         // user speed multiplier in [0, 2] (0.0 = exact freeze)
 *   uniform float u_R;             // E-channel anchored torus radius = s * rho0 * D / (2*PI)
 *   uniform float u_wind;          // W-channel integer winding count per loop
 *   uniform float u_osc;           // O-channel integer oscillation harmonic per loop
 *   uniform float u_frameIndex;    // integer frame k (0.0 when frozen)
 *   uniform vec4  u_seed;          // deterministic floats in [0, 64) derived from uint32 seed (L9)
 *   uniform vec3  u_pal[4];        // 4 linear-sRGB palette stops: [ground, mid, accent, light]
 *   uniform vec4  u_p;             // mapped float values for up to 4 Look parameters
 *   uniform vec4  u_fp;            // mapped float values for up to 4 Finish parameters
 *   uniform float u_cameraSafe;    // 0.0 = off, 1.0 = camera-safe guards enabled
 *   uniform float u_composition;   // 0.0 = field, 1.0 = horizon, 2.0 = columns
 *
 * Standard GLSL Stdlib functions guaranteed in every Look & Finish shader:
 *   float hash12(vec2 p);
 *   vec2  hash22(vec2 p);
 *   float snoise4(vec4 v);
 *   float pnoise(vec2 p, float theta, float R, vec2 center);
 *   float pfbm(vec2 p, float theta, float R, int octaves, float beta, vec2 seed);
 *   vec2  pcurl(vec2 p, float theta, float R, vec2 seed);
 *   vec3  linearToOklab(vec3 c);
 *   vec3  oklabToLinear(vec3 lab);
 *   vec3  samplePalette(float t);  // smooth Oklab interpolation across u_pal[0..3]
 *   float luma709(vec3 linearRgb);
 *
 * Entry points:
 *   - Every Look fragmentSource defines:   vec3 renderLook(vec2 uv, vec2 fragNorm)
 *     where uv is aspect-corrected centered coordinates: (fragCoord - 0.5*u_resolution) / min(u_resolution.x, u_resolution.y)
 *     and fragNorm is gl_FragCoord.xy / u_resolution in [0, 1]^2.
 *     Must return display-referred linear RGB (palette stops arrive <= 0.80 so highlights above 0.80 roll off softly).
 *   - Every Finish fragmentSource defines: vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv)
 */

export type LookFamily = 'haze' | 'current' | 'pane' | 'material' | 'form';

export type CompositionKind = 'field' | 'horizon' | 'columns';

export type LoopChannel = 'E' | 'W' | 'O' | 'G';

export type LyricZone = 'center' | 'lower-third' | 'whole';

export type FpsLabel = '25' | '29.97' | '30' | '50' | '59.94' | '60';

export interface RationalFps {
  readonly label: FpsLabel;
  readonly num: number;
  readonly den: number;
}

export const RATIONAL_FPS_MAP: Record<FpsLabel, RationalFps> = {
  '25': { label: '25', num: 25, den: 1 },
  '29.97': { label: '29.97', num: 30000, den: 1001 },
  '30': { label: '30', num: 30, den: 1 },
  '50': { label: '50', num: 50, den: 1 },
  '59.94': { label: '59.94', num: 60000, den: 1001 },
  '60': { label: '60', num: 60, den: 1 },
};

export interface ProvenanceRecord {
  readonly author: string;
  readonly license: 'Apache-2.0' | 'CC0-1.0';
  readonly origin: 'original' | string;
  readonly notes?: string;
}

export interface ParamSpec {
  readonly key: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  /** Default quantized uint8 value in 0..255 */
  readonly defaultQuant: number;
  /** At most 2 params per Look should be primary: true */
  readonly primary: boolean;
  readonly unit?: string;
  readonly integer?: boolean;
}

export interface LookManifest {
  /** Immutable append-only uint16 ID (1..65535) */
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly family: LookFamily;
  readonly version: number;
  readonly composition: CompositionKind;
  readonly channels: readonly LoopChannel[];
  /** Native evolution rate rho0 in feature units per second */
  readonly nativeRate: number;
  /** Native winding w0 per reference 20s loop (0 if Look has no W channel) */
  readonly nativeWinding: number;
  /** Native oscillation harmonic m0 per reference 20s loop (0 if Look has no O channel) */
  readonly nativeOsc: number;
  /** Below this R, show the L6 breathing hint */
  readonly breatheThreshold: number;
  /** Above this R, show the L6 boiling hint */
  readonly boilThreshold: number;
  /** Bitrate multiplier for gradient-heavy Looks (e.g. 1.2 for Haze) */
  readonly bitrateBoost: number;
  readonly defaultPaletteId: number;
  readonly defaultFinishId: number;
  /** Optional quantized lens settings authored for the light levels of this Look. */
  readonly defaultFinishParams?: readonly number[];
  readonly params: readonly ParamSpec[];
  /**
   * Optional pass at half resolution by default, with the same renderLook
   * signature and time as the final pass. The final shader can sample
   * u_lightField to refract or integrate this field. No history.
   * Use wfPackRadiance / wfUnpackRadiance for HDR light fields so highlights
   * survive RGBA8 fallback. Read and write normalized vector fields directly.
   */
  readonly lightSource?: string;
  /** Optional bundled, top-down sRGB plate. u_material samples linear light.
   * This key belongs to the trusted manifest, never to a design or recipe. */
  readonly material?: string;
  /** For data that varies only across the screen, use one texel per column
   * for each row of data instead of a half-resolution image. The profile
   * shader may use uniform float u_frameAspect for the final frame aspect. */
  readonly lightProfileRows?: number;
  readonly fragmentSource: string;
  readonly provenance: ProvenanceRecord;
  readonly tags: readonly string[];
  /** Advisory catalog label only; rendering is never gated. */
  readonly tier?: 'free' | 'supporter';
  /** Advisory curation flag: true marks visually verified showcase Looks. */
  readonly featured?: boolean;
  /** Advisory curation flag: true hides legacy Looks from default Studio browse while preserving Frame Code decoding. */
  readonly archived?: boolean;
}

export interface FinishManifest {
  /** Immutable append-only uint8 ID (0 = None, 1..255) */
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly version: number;
  readonly usesBloom: boolean;
  /** Horizontal glare keeps the highlight's height. Width is param 2 in short-side units. */
  readonly bloomShape?: 'radial' | 'horizontal';
  readonly minPitchPx?: number;
  readonly params: readonly ParamSpec[];
  readonly fragmentSource: string;
  readonly provenance: ProvenanceRecord;
}

export type HexColor = `#${string}`;

export interface PaletteManifest {
  /** Immutable uint8 ID (1..255) */
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  /** [ground, mid, accent, light] sRGB hex stops */
  readonly stops: readonly [HexColor, HexColor, HexColor, HexColor];
  readonly seasonalTags: readonly string[];
  readonly tags?: readonly string[];
  /** Advisory catalog label only; rendering is never gated. */
  readonly tier?: 'free' | 'supporter';
  readonly provenance: ProvenanceRecord;
}

export interface GradeConfig {
  /** Independent of the optical finish. Omit for clean frames. */
  overlay?: import('./overlays.js').OverlayConfig;
  /** 0..255 (128 = 0 EV neutral; maps to -1.5..+1.5 EV) */
  exposure: number;
  /** 0..255 (128 = 1.0x neutral) */
  contrast: number;
  /** 0..255 (128 = 1.0x neutral) */
  saturation: number;
  /** 0..255 (128 = neutral; cool..warm) */
  warmth: number;
  /** 0..255 (0 = off, 255 = full Lyric room attenuation to Y <= 0.18) */
  lyricRoom: number;
  lyricZone: LyricZone;
  /** 0..255 (film grain strength; capped <= 4% amplitude in shader) */
  grain: number;
  /** 0..255 (edge vignette strength) */
  vignette: number;
  /** Camera/LED-wall safe low-pass + highlight cap + pitch guard */
  cameraSafe: boolean;
  /** Optional hex color used to tint/fill dark/black background regions (e.g. '#14104A') */
  backgroundColor?: HexColor;
  /** Optional 0..255 background fill blend strength (0 or omitted = off; 255 = full) */
  backgroundMix?: number;
}

/**
 * Quantized design state — travels in Frame Code (Crockford Base32) and Recipe JSON.
 * Screen resolution/fps/duration stay in OutputSpec ("the design travels; the screen stays home").
 */
export interface DesignConfig {
  lookId: number;
  /** uint32 deterministic seed */
  seed: number;
  /** Curated palette ID, or null when using customStops */
  paletteId: number | null;
  customStops?: [HexColor, HexColor, HexColor, HexColor];
  /** Up to 4 quantized uint8 values (0..255) */
  lookParams: number[];
  finishId: number;
  /** Up to 4 quantized uint8 values (0..255) */
  finishParams: number[];
  /** uint8: 0 = Freeze, 128 = 1.00x, 255 = ~2.00x */
  speed: number;
  /** Quantized busyness 0..255; omitted means balanced (128). */
  complexity?: number;
  grade: GradeConfig;
}

/** Both AVC profiles use limited-range BT.709 primaries and matrix coefficients. */
export type VideoTransfer = 'bt709' | 'srgb';

export interface OutputSpec {
  width: number;
  height: number;
  fps: RationalFps;
  /** Nominal loop seconds (e.g. 10, 15, 20, 30, 60) */
  loopSeconds: number;
  /** Target video bitrate in bits per second */
  bitrate: number;
  format: 'mp4' | 'png';
  /** MP4 transfer curve. Defaults to BT.709. PNG always uses sRGB. */
  videoTransfer?: VideoTransfer;
  /** Optional LED cabinet pixel pitch for test card grid */
  cabinetWidth?: number;
  cabinetHeight?: number;
}

export interface SceneConfig {
  design: DesignConfig;
  loopSeconds: number;
  fps: RationalFps;
  outputWidth: number;
  outputHeight: number;
}

export interface LoopMetrics {
  readonly totalFrames: number;
  readonly exactDurationSec: number;
  readonly speedMul: number;
  readonly torusRadius: number;
  readonly winding: number;
  readonly snappedSpeedMul: number | null;
  readonly oscHarmonic: number;
  readonly hint: 'none' | 'breathe' | 'boil';
}

export interface ContrastReading {
  /** 95th-percentile linear luminance inside the active lyric region */
  readonly p95Luma: number;
  /** Mean linear luminance across the whole frame */
  readonly meanLuma: number;
  /** Heuristic WCAG contrast ratio against white (#FFFFFF) lyrics */
  readonly contrastRatio: number;
  readonly rating: 'comfortable' | 'marginal' | 'hard';
}

export interface ProbeAttempt {
  readonly codec: string;
  readonly hardwareAcceleration: 'prefer-hardware' | 'prefer-software';
  readonly reason: string;
}

export type ProbeResult =
  | {
      readonly ok: true;
      readonly codec: string;
      readonly config: VideoEncoderConfig;
      readonly videoTransfer?: VideoTransfer;
      readonly path: 'hw' | 'sw';
      readonly msPerFrame: number;
      readonly estimatedSeconds: number;
      readonly estimatedBytes: number;
      readonly tried: readonly ProbeAttempt[];
    }
  | {
      readonly ok: false;
      readonly reason: string;
      readonly tried: readonly ProbeAttempt[];
    };

export interface ExportProgress {
  readonly frame: number;
  readonly totalFrames: number;
  readonly percent: number;
  readonly fps: number;
  readonly etaSeconds: number;
  readonly tabHidden: boolean;
}

export interface ExportResult {
  readonly blob: Blob | null;
  readonly streamedToDisk: boolean;
  readonly byteLength: number;
  readonly filename: string;
  readonly mimeType: string;
  readonly codec: string;
  readonly path: 'hw' | 'sw' | 'still';
  readonly totalFrames: number;
  readonly exactDurationSec: number;
  readonly recipe: RecipeV1 & { readonly shareCode: string };
  readonly recipeJson: string;
  readonly rightsReceiptText: string;
  readonly shareCode: string;
}

export interface RecipeV1 {
  readonly kind: 'worshipframes.recipe';
  readonly recipeVersion: 1;
  readonly engine: {
    readonly name: '@worshipframes/engine';
    readonly version: string;
    readonly commit: string;
  };
  readonly design: {
    readonly look: { readonly id: number; readonly slug: string; readonly version: number };
    readonly seed: number;
    readonly palette: {
      readonly id: number | null;
      readonly slug: string | null;
      readonly stops: readonly [HexColor, HexColor, HexColor, HexColor];
    };
    readonly params: Record<string, number>;
    readonly finish: {
      readonly id: number;
      readonly slug: string;
      readonly version: number;
      readonly params: Record<string, number>;
    };
    readonly motion: { readonly speed: number; readonly complexity?: number };
    readonly grade: GradeConfig;
  };
  readonly output: {
    readonly width: number;
    readonly height: number;
    readonly fps: { readonly num: number; readonly den: number; readonly label: FpsLabel };
    readonly frames: number;
    readonly exactDurationSec: number;
    readonly codec: string;
    readonly bitrate: number;
    readonly container: 'mp4' | 'png' | 'mov';
    /** Zero-based position of a PNG in its source loop. Omitted for frame zero. */
    readonly frameIndex?: number;
    readonly videoTransfer?: VideoTransfer;
  };
  readonly shareCode?: string;
  readonly createdAt: string;
  readonly rights: {
    readonly engine: 'Apache-2.0';
    readonly presets: 'CC0-1.0';
    readonly outputs: 'worshipframes-output-grant-1.0';
  };
}

export interface DiagnosticsSnapshot {
  readonly timestamp: string;
  readonly engineVersion: string;
  readonly userAgent: string;
  readonly webgl2: boolean;
  readonly gpuRenderer: string;
  readonly maxTextureSize: number;
  readonly maxRenderbufferSize: number;
  readonly supportsFloatFbo: boolean;
  readonly supportsWebCodecs: boolean;
  readonly output: OutputSpec;
  readonly probe: ProbeResult | null;
  readonly lastError: string | null;
}

export function quantToFloat(q: number, min: number, max: number, integer = false): number {
  const clamped = Math.max(0, Math.min(255, Math.round(q)));
  const v = min + (clamped / 255) * (max - min);
  return integer ? Math.round(v) : v;
}

export function floatToQuant(v: number, min: number, max: number): number {
  if (max <= min) return 0;
  const norm = Math.max(0, Math.min(1, (v - min) / (max - min)));
  return Math.round(norm * 255);
}
