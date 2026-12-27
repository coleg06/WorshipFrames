// SPDX-License-Identifier: Apache-2.0
import { RATIONAL_FPS_MAP, type DesignConfig, type FinishManifest, type FpsLabel, type GradeConfig, type HexColor, type LookManifest, type OutputSpec, type PaletteManifest, type RecipeV1 } from '../types.js';
import { assertOutputLimits, createDefaultGrade, computeTotalFrames, computeExactDuration } from '../loop/index.js';
import { LOOKS } from '../looks/index.js';
import { FINISHES } from '../finishes/index.js';
import { PALETTES } from '../palettes/index.js';
import { assertOverlay, type OverlayConfig } from '../overlays.js';
import { videoColorSpace } from '../export/color.js';
import { ENGINE_VERSION } from '../version.js';

const SAFE_SLUG_RE = /^[a-z0-9._-]{1,64}$/i;
const SAFE_FILENAME_RE = /^[a-z0-9._ -]{1,180}$/i;
const SAFE_SHARECODE_RE = /^WF1-[0-9A-HJKMNP-TV-Z-]{16,256}$/;
const RECIPE_CONTAINERS: readonly string[] = ['png', 'mp4', 'mov'];
function sanitizeReceiptField(value: string, fallback: string): string {
  const cleaned = value.replace(/\p{Bidi_Control}/gu, '').replace(/[\x00-\x1f\x7f\u0085\u2028\u2029]+/g, ' ').trim().slice(0, 180);
  return cleaned || fallback;
}

export interface ManifestLookup {
  looks: readonly LookManifest[];
  finishes: readonly FinishManifest[];
  palettes: readonly PaletteManifest[];
}
const BUILT_IN_LOOKUP: ManifestLookup = { looks: LOOKS, finishes: FINISHES, palettes: PALETTES };
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const GRADE_KEYS = ['exposure', 'contrast', 'saturation', 'warmth', 'lyricRoom', 'grain', 'vignette'] as const;
const ZONES = ['center', 'lower-third', 'whole'] as const;
const hexValid = (v: unknown): v is HexColor => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const uint = (v: unknown, max = 255): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
export function crc16Ccitt(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff;
  }
  return crc;
}
function base32(bytes: readonly number[]): string {
  let bits = 0, acc = 0, out = '';
  for (const b of bytes) {
    acc = (acc << 8) | b; bits += 8;
    while (bits >= 5) { bits -= 5; out += ALPHABET[(acc >>> bits) & 31]; }
  }
  if (bits) out += ALPHABET[(acc << (5 - bits)) & 31];
  return out;
}
function validateGrade(g: GradeConfig): void {
  if (!g || GRADE_KEYS.some(k => !uint(g[k])) || !ZONES.includes(g.lyricZone) || typeof g.cameraSafe !== 'boolean') throw new Error('Invalid grade');
  if (g.overlay !== undefined) assertOverlay(g.overlay);
  if (g.backgroundColor !== undefined && !hexValid(g.backgroundColor)) throw new Error('Invalid grade backgroundColor');
  if (g.backgroundMix !== undefined && !uint(g.backgroundMix)) throw new Error('Invalid grade backgroundMix');
}
function validateDesign(d: DesignConfig, look: LookManifest, finish: FinishManifest): void {
  if (!d || d.lookId !== look.id || d.finishId !== finish.id || !uint(d.seed, 0xffffffff) || !uint(d.speed) || (d.complexity !== undefined && !uint(d.complexity))) throw new Error('Invalid design');
  if (look.params.length > 4 || finish.params.length > 4 || d.lookParams.length !== look.params.length || d.finishParams.length > finish.params.length || [...d.lookParams, ...d.finishParams].some(q => !uint(q))) throw new Error('Invalid parameters');
  if (d.paletteId === null ? !d.customStops || d.customStops.length !== 4 || !d.customStops.every(hexValid) : !uint(d.paletteId) || d.paletteId === 0) throw new Error('Invalid palette');
  validateGrade(d.grade);
}
/** Binary v1: header, look u16BE, seed u32BE, finish u8, palette, optional param vectors, TLVs, CRC u16BE. */
export function encodeFrameCode(design: DesignConfig, look: LookManifest, finish: FinishManifest): string {
  validateDesign(design, look, finish);
  const fp = finish.params.map((p, i) => design.finishParams[i] ?? p.defaultQuant);
  const lpChanged = look.params.some((p, i) => design.lookParams[i] !== p.defaultQuant);
  const fpChanged = finish.params.some((p, i) => fp[i] !== p.defaultQuant);
  const defaults = createDefaultGrade();
  const gradeChanged = GRADE_KEYS.some(k => design.grade[k] !== defaults[k]) || design.grade.lyricZone !== defaults.lyricZone || design.grade.cameraSafe !== defaults.cameraSafe;
  const complexity = design.complexity ?? 128;
  const bgMix = design.grade.backgroundMix ?? 0;
  const bgColor = (design.grade.backgroundColor ?? '#000000').toUpperCase();
  const hasBgFill = bgMix > 0;
  const overlay = design.grade.overlay;
  const ext = !!overlay || design.speed !== 128 || gradeChanged || complexity !== 128 || hasBgFill;
  const flags = (design.paletteId === null ? 1 : 0) | (lpChanged ? 2 : 0) | (fpChanged ? 4 : 0) | (ext ? 8 : 0);
  const bytes = [0x10 | flags, design.lookId >>> 8, design.lookId & 255, design.seed >>> 24, (design.seed >>> 16) & 255, (design.seed >>> 8) & 255, design.seed & 255, design.finishId];
  if (design.paletteId === null) for (const stop of design.customStops!) { const v = parseInt(stop.slice(1), 16); bytes.push(v >>> 16, (v >>> 8) & 255, v & 255); }
  else bytes.push(design.paletteId);
  if (lpChanged) bytes.push(design.lookParams.length, ...design.lookParams);
  if (fpChanged) bytes.push(fp.length, ...fp);
  if (design.speed !== 128) bytes.push(1, 1, design.speed);
  if (gradeChanged) bytes.push(2, 9, ...GRADE_KEYS.map(k => design.grade[k]), ZONES.indexOf(design.grade.lyricZone), Number(design.grade.cameraSafe));
  if (complexity !== 128) bytes.push(3, 1, complexity);
  if (hasBgFill) {
    const rgb = parseInt(bgColor.slice(1), 16);
    bytes.push(4, 4, rgb >>> 16, (rgb >>> 8) & 255, rgb & 255, bgMix);
  }
  if (overlay) bytes.push(6, 5, overlay.id, overlay.amount, overlay.scale, overlay.edges, overlay.motion);
  const crc = crc16Ccitt(new Uint8Array(bytes)); bytes.push(crc >>> 8, crc & 255);
  return 'WF1-' + base32(bytes).match(/.{1,4}/g)!.join('-');
}
export type DecodeFrameCodeResult = { ok: true; design: DesignConfig } | { ok: false; error: string; badGroupIndex?: number };
export function decodeFrameCode(code: string, lookup: ManifestLookup): DecodeFrameCodeResult {
  try {
    if (typeof code !== 'string' || code.length > 1024) return { ok: false, error: 'Invalid Frame Code length' };
    const clean = code.toUpperCase().replace(/[\s\-\u2010-\u2015]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    if (!clean.startsWith('WF1')) return { ok: false, error: 'Expected a WF1 Frame Code', badGroupIndex: 0 };
    const input = clean.slice(3);
    if (input.length > 256 || input.length < 18) throw new Error('Invalid Frame Code length');
    const bytes: number[] = []; let acc = 0, bits = 0;
    for (let i = 0; i < input.length; i++) {
      const n = ALPHABET.indexOf(input[i]!);
      if (n < 0) return { ok: false, error: 'Invalid code character', badGroupIndex: 1 + Math.floor(i / 4) };
      acc = (acc << 5) | n; bits += 5;
      if (bits >= 8) { bits -= 8; bytes.push((acc >>> bits) & 255); }
    }
    if ((bits && (acc & ((1 << bits) - 1))) || base32(bytes) !== input) throw new Error('Non-canonical padding');
    const data = new Uint8Array(bytes.slice(0, -2));
    if (crc16Ccitt(data) !== ((bytes.at(-2)! << 8) | bytes.at(-1)!)) return { ok: false, error: 'Checksum mismatch. Check the code for a typing error.' };
    let at = 0;
    const read = (): number => { if (at >= data.length) throw new Error('Truncated Frame Code'); return data[at++]!; };
    const header = read(); if (header >>> 4 !== 1) throw new Error('Unsupported Frame Code version');
    const lookId = read() * 256 + read();
    const seed = (read() * 16777216 + read() * 65536 + read() * 256 + read()) >>> 0;
    const finishId = read();
    const look = lookup.looks.find(x => x.id === lookId), finish = lookup.finishes.find(x => x.id === finishId);
    if (!look || !finish) throw new Error('This code uses an unknown Look or Finish. Update the engine.');
    let paletteId: number | null = null; let customStops: DesignConfig['customStops'];
    if (header & 1) customStops = Array.from({ length: 4 }, () => '#' + (read() * 65536 + read() * 256 + read()).toString(16).padStart(6, '0').toUpperCase()) as NonNullable<DesignConfig['customStops']>;
    else { paletteId = read(); if (!lookup.palettes.some(x => x.id === paletteId)) throw new Error('Unknown palette'); }
    const params = (specs: LookManifest['params'], changed: boolean): number[] => {
      if (!changed) return specs.map(p => p.defaultQuant);
      const n = read(); if (n !== specs.length || n > 4) throw new Error('Parameter manifest mismatch');
      return Array.from({ length: n }, read);
    };
    const design: DesignConfig = { lookId, seed, finishId, paletteId, ...(customStops ? { customStops } : {}), lookParams: params(look.params, !!(header & 2)), finishParams: params(finish.params, !!(header & 4)), speed: 128, complexity: 128, grade: createDefaultGrade() };
    const seen = new Set<number>();
    while (at < data.length) {
      if (!(header & 8)) throw new Error('Unexpected extension');
      const tag = read(), length = read(), end = at + length;
      if (end > data.length || seen.has(tag)) throw new Error('Invalid extension'); seen.add(tag);
      if (tag === 1) { if (length !== 1) throw new Error('Invalid motion extension'); design.speed = read(); }
      else if (tag === 2) {
        if (length !== 9) throw new Error('Invalid grade extension');
        for (const k of GRADE_KEYS) design.grade[k] = read();
        const z = read(), camera = read(); if (z > 2 || camera > 1) throw new Error('Invalid grade flags');
        design.grade.lyricZone = ZONES[z]!; design.grade.cameraSafe = !!camera;
      }
      else if (tag === 3) { if (length !== 1) throw new Error('Invalid complexity extension'); design.complexity = read(); }
      else if (tag === 4) {
        if (length !== 4) throw new Error('Invalid background fill extension');
        const bgHex = ('#' + (read() * 65536 + read() * 256 + read()).toString(16).padStart(6, '0').toUpperCase()) as HexColor;
        const mix = read();
        if (mix > 0) { design.grade.backgroundColor = bgHex; design.grade.backgroundMix = mix; }
      }
      else if (tag === 6) {
        if (length !== 5) throw new Error('Invalid overlay extension');
        design.grade.overlay = { id: read() as OverlayConfig['id'], amount: read(), scale: read(), edges: read(), motion: read() };
      }
      at = end; // Unknown TLVs are intentionally skipped.
    }
    validateDesign(design, look, finish);
    return { ok: true, design };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : 'Invalid Frame Code' }; }
}

function assertRecipeFrame(container: string, frames: number, frameIndex: unknown): void {
  if (frameIndex === undefined) return;
  if (container !== 'png') throw new Error('A frame index is only valid on a PNG recipe');
  if (!uint(frameIndex, frames - 1)) throw new Error('Invalid PNG frame index');
}

export interface RecipeOptions {
  /** Zero-based frame captured by a PNG, within the source loop. */
  frameIndex?: number;
  design: DesignConfig;
  output: Omit<OutputSpec, 'format'> & { format: RecipeV1['output']['container'] };
  look: LookManifest; finish: FinishManifest; palette: PaletteManifest;
  codec?: string; engineVersion?: string; engineCommit?: string; createdAt?: string;
}
export function buildRecipeV1(o: RecipeOptions): RecipeV1 & { readonly shareCode: string } {
  const { design: d, output: out, look, finish, palette } = o;
  validateDesign(d, look, finish);
  if (d.paletteId !== null && d.paletteId !== palette.id) throw new Error('Recipe palette does not match the design');
  if (!SAFE_SLUG_RE.test(look.slug) || !SAFE_SLUG_RE.test(finish.slug) || (d.paletteId !== null && !SAFE_SLUG_RE.test(palette.slug))) throw new Error('Invalid manifest slug');
  if (out.format === 'mp4') videoColorSpace(out.videoTransfer);
  if (!RECIPE_CONTAINERS.includes(out.format)) throw new Error('Invalid recipe output');
  assertOutputLimits({ width: out.width, height: out.height, fps: out.fps, loopSeconds: out.loopSeconds, bitrate: out.bitrate });
  const expectedFps = RATIONAL_FPS_MAP[out.fps.label];
  if (!expectedFps || expectedFps.num !== out.fps.num || expectedFps.den !== out.fps.den) throw new Error('Frame rate label does not match rational num/den');
  const frames = computeTotalFrames(out.loopSeconds, out.fps);
  assertRecipeFrame(out.format, frames, o.frameIndex);
  return { kind: 'worshipframes.recipe', recipeVersion: 1,
    engine: { name: '@worshipframes/engine', version: o.engineVersion ?? ENGINE_VERSION, commit: o.engineCommit ?? 'unknown' },
    design: { look: { id: look.id, slug: look.slug, version: look.version }, seed: d.seed,
      palette: { id: d.paletteId, slug: d.paletteId === null ? null : palette.slug, stops: [...(d.paletteId === null ? d.customStops! : palette.stops)] },
      params: Object.fromEntries(look.params.map((p, i) => [p.key, d.lookParams[i]!])),
      finish: { id: finish.id, slug: finish.slug, version: finish.version, params: Object.fromEntries(finish.params.map((p, i) => [p.key, d.finishParams[i] ?? p.defaultQuant])) },
      motion: { speed: d.speed, complexity: d.complexity ?? 128 }, grade: structuredClone(d.grade) },
    output: { width: out.width, height: out.height, fps: { ...out.fps }, frames, exactDurationSec: computeExactDuration(frames, out.fps), codec: o.codec ?? (out.format === 'png' ? 'png' : 'unknown'), bitrate: out.bitrate, container: out.format,
      ...(o.frameIndex && d.speed !== 0 ? { frameIndex: o.frameIndex } : {}),
      ...(out.format === 'mp4' && out.videoTransfer ? { videoTransfer: out.videoTransfer } : {}) },
    shareCode: encodeFrameCode(d, look, finish), createdAt: o.createdAt ?? new Date().toISOString(),
    rights: { engine: 'Apache-2.0', presets: 'CC0-1.0', outputs: 'worshipframes-output-grant-1.0' } };
}
/** Stable key order, no platform-dependent whitespace: these exact UTF-8 bytes are hashed in the receipt. */
export function canonicalRecipeJson(recipe: RecipeV1): string {
  const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, value]) => [k, stable(value)])) : v;
  return JSON.stringify(stable(recipe));
}
/** Use the matching catalog when parsing a recipe made with custom manifests. */
export function parseRecipeV1(input: unknown, lookup: ManifestLookup = BUILT_IN_LOOKUP): RecipeV1 {
  const r = (typeof input === 'string' ? JSON.parse(input) : input) as RecipeV1;
  if (!r || r.kind !== 'worshipframes.recipe' || r.recipeVersion !== 1 || r.engine?.name !== '@worshipframes/engine' || typeof r.engine.version !== 'string' || typeof r.engine.commit !== 'string') throw new Error('Unsupported recipe');
  const d = r.design, out = r.output;
  if (!d || !uint(d.look?.id, 65535) || d.look.id === 0 || typeof d.look.slug !== 'string' || !SAFE_SLUG_RE.test(d.look.slug) || !uint(d.look.version, 65535) || d.look.version === 0 || !uint(d.seed, 0xffffffff) || !uint(d.finish?.id) || typeof d.finish.slug !== 'string' || !SAFE_SLUG_RE.test(d.finish.slug) || !uint(d.finish.version, 65535) || d.finish.version === 0 || !uint(d.motion?.speed) || !d.palette || !(d.palette.id === null || (uint(d.palette.id) && d.palette.id > 0)) || (d.palette.slug !== null && (typeof d.palette.slug !== 'string' || !SAFE_SLUG_RE.test(d.palette.slug))) || !Array.isArray(d.palette.stops) || d.palette.stops.length !== 4 || !d.palette.stops.every(hexValid)) throw new Error('Invalid recipe design');
  if (d.motion.complexity !== undefined && !uint(d.motion.complexity)) throw new Error('Invalid recipe motion complexity: expected integer 0..255');
  validateGrade(d.grade);
  for (const p of [d.params, d.finish.params]) if (!p || typeof p !== 'object' || Array.isArray(p) || Object.values(p).some(v => !uint(v)) || Object.keys(p).length > 4) throw new Error('Invalid recipe parameters');
  if (!out || !out.fps || !['25','29.97','30','50','59.94','60'].includes(out.fps.label) || !RECIPE_CONTAINERS.includes(out.container) || typeof out.codec !== 'string' || out.codec.length > 64 || /[\r\n]/.test(out.codec)) throw new Error('Invalid recipe output');
  if (out.videoTransfer !== undefined) {
    if (out.container !== 'mp4') throw new Error('Video transfer is only valid on an MP4 recipe');
    videoColorSpace(out.videoTransfer);
  }
  const expectedFps = RATIONAL_FPS_MAP[out.fps.label as FpsLabel];
  if (!expectedFps || expectedFps.num !== out.fps.num || expectedFps.den !== out.fps.den) throw new Error('Invalid recipe frame rate');
  if (!Number.isSafeInteger(out.frames) || !Number.isFinite(out.bitrate) || typeof out.bitrate !== 'number') throw new Error('Invalid recipe output frames or bitrate');
  assertOutputLimits({ width: out.width, height: out.height, fps: out.fps, frames: out.frames, bitrate: out.bitrate });
  assertRecipeFrame(out.container, out.frames, out.frameIndex);
  if (typeof out.exactDurationSec !== 'number' || !Number.isFinite(out.exactDurationSec) || out.exactDurationSec <= 0) throw new Error('Invalid recipe output duration: expected finite positive exactDurationSec');
  if (Math.abs(out.exactDurationSec - computeExactDuration(out.frames, out.fps)) > 1e-9) throw new Error('Invalid recipe output duration');
  if (typeof r.createdAt !== 'string' || !Number.isFinite(Date.parse(r.createdAt)) || r.rights?.engine !== 'Apache-2.0' || r.rights?.presets !== 'CC0-1.0' || r.rights?.outputs !== 'worshipframes-output-grant-1.0') throw new Error('Invalid recipe metadata');
  if (r.shareCode !== undefined) {
    if (typeof r.shareCode !== 'string' || !SAFE_SHARECODE_RE.test(r.shareCode)) throw new Error('Invalid recipe share code');
    assertRecipeShareCode(r.shareCode, d, lookup);
  }
  const output = { ...out };
  if (output.frameIndex === 0 || d.motion.speed === 0) delete output.frameIndex;
  return JSON.parse(JSON.stringify({ ...r, output, design: { ...d, motion: { ...d.motion, complexity: d.motion.complexity ?? 128 } } })) as RecipeV1;
}

function assertRecipeShareCode(code: string, d: RecipeV1['design'], lookup: ManifestLookup): void {
  const decoded = decodeFrameCode(code, lookup);
  if (!decoded.ok) throw new Error(`Invalid recipe share code: ${decoded.error}`);
  const config = decoded.design;
  const look = lookup.looks.find(item => item.id === config.lookId)!;
  const finish = lookup.finishes.find(item => item.id === config.finishId)!;
  const palette = lookup.palettes.find(item => item.id === config.paletteId);
  const stops = config.customStops ?? palette!.stops;
  const paramsMatch = (recipe: Record<string, number>, specs: LookManifest['params'], values: readonly number[]) =>
    Object.keys(recipe).length === specs.length && specs.every(({ key }, i) => Object.hasOwn(recipe, key) && recipe[key] === values[i]);

  // WF1 records controls and stable IDs. A recipe also records the renderer
  // revisions that produced the original output. Keep that history intact
  // when all the controls still agree, and reject unknown future revisions.
  if (d.look.id !== look.id || d.look.slug !== look.slug || d.look.version > look.version ||
      d.finish.id !== finish.id || d.finish.slug !== finish.slug || d.finish.version > finish.version ||
      d.seed !== config.seed || d.palette.id !== config.paletteId || d.palette.slug !== (palette?.slug ?? null) ||
      !stops.every((stop, i) => stop.toUpperCase() === d.palette.stops[i]!.toUpperCase()) ||
      !paramsMatch(d.params, look.params, config.lookParams) || !paramsMatch(d.finish.params, finish.params, config.finishParams) ||
      d.motion.speed !== config.speed || (d.motion.complexity ?? 128) !== config.complexity ||
      GRADE_KEYS.some(key => d.grade[key] !== config.grade[key]) || d.grade.lyricZone !== config.grade.lyricZone ||
      d.grade.cameraSafe !== config.grade.cameraSafe ||
      (['id', 'amount', 'scale', 'edges', 'motion'] as const).some(k => d.grade.overlay?.[k] !== config.grade.overlay?.[k]) ||
      (d.grade.backgroundMix ?? 0) !== (config.grade.backgroundMix ?? 0) ||
      ((d.grade.backgroundMix ?? 0) > 0 && (d.grade.backgroundColor ?? '#000000').toUpperCase() !== (config.grade.backgroundColor ?? '#000000').toUpperCase())) {
    throw new Error('Recipe share code does not match the design');
  }
}

export const OUTPUT_GRANT_V1 = `Worship Frames Output Grant v1.0
worshipframes-output-grant-1.0 · Effective 10 December 2026 · Published by Beam Networks

You may use, copy, edit, livestream, post, archive, and distribute any video or
still you export from Worship Frames, in church, nonprofit, personal, or
commercial work, across any number of campuses, rooms, or computers.
No credit required. These rights never depend on an account, a subscription,
or worshipframes.com staying online.

Beam Networks' authored looks, presets, and palettes are dedicated to the
public domain under CC0-1.0. Where a waiver is not legally effective, you
hold a perpetual, worldwide, royalty-free, irrevocable license to them.

To the extent Beam Networks holds any copyright or related rights in the visual
output produced by Worship Frames from Beam Networks-authored Looks, Finishes,
Palettes, or Test Cards, Beam Networks waives all such rights worldwide under
Creative Commons Zero 1.0 Universal (CC0-1.0). To the extent any waiver is not
effective under applicable law, Beam Networks grants you a perpetual, worldwide,
non-exclusive, no-charge, royalty-free, irrevocable license to reproduce, prepare
derivative works of, publicly display, publicly perform, broadcast, livestream,
sublicense, and distribute your rendered output in any medium, for church,
nonprofit, personal, or commercial use, without attribution.

This grant applies strictly to material supplied by Beam Networks. Third-party
material you add (fonts, copyrighted song lyrics, logos, photographs) keeps its
own license and terms. Future revisions never narrow rights already granted.
Engine source code is licensed under Apache-2.0. Trademarks are reserved.
https://worshipframes.com/license/output-v1`;

// First revision using the current disclosed material for Looks that
// have since been relit. Earlier procedural renders keep their receipts.
const firstMaterialRevision = new Map<number, number>([
  [12, 3], [33, 3], [50, 3], [74, 3], [110, 4], [199, 4], [211, 3],
  [215, 4], [221, 3], [223, 4], [292, 3], [298, 3],
]);

export async function buildRightsReceiptText(
  recipe: RecipeV1,
  filename: string,
  recipeJson = canonicalRecipeJson(recipe),
  renderedNote = 'locally in your browser. Nothing was uploaded.',
  mode: 'look' | 'test-card' = 'look',
): Promise<string> {
  const bytes = new TextEncoder().encode(recipeJson);
  const hash = [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
  const { design: d, output: o } = recipe;
  const safeFile = SAFE_FILENAME_RE.test(filename) ? filename : sanitizeReceiptField(filename, 'worshipframes_export');
  const safeLook = sanitizeReceiptField(d.look.slug, 'unknown');
  const safePal = sanitizeReceiptField(d.palette.slug ?? 'custom', 'custom');
  const safeCode = sanitizeReceiptField(recipe.shareCode ?? '', '');
  const safeCodec = sanitizeReceiptField(o.codec, 'unknown');
  const safeContainer = sanitizeReceiptField(o.container, 'unknown').toUpperCase();
  // Only describe a known built-in source, never caller-supplied text.
  const first = firstMaterialRevision.get(d.look.id);
  const source = LOOKS.find(l => l.id === d.look.id && l.slug === d.look.slug &&
    Number.isInteger(d.look.version) && d.look.version >= (first ?? l.version) && d.look.version <= l.version);
  const material = mode === 'look' && source?.material ? `Material     ${source.provenance.notes}\n` : '';
  const stillFrame = o.container === 'png' && d.motion.speed !== 0 && uint(o.frameIndex, o.frames - 1) && o.frameIndex > 0 ? ` · frame ${o.frameIndex}` : '';
  return `WORSHIP FRAMES RIGHTS RECEIPT                                      receipt v1
-------------------------------------------------------------------------------
File         ${safeFile}
Rendered     ${sanitizeReceiptField(recipe.createdAt, '')}, ${sanitizeReceiptField(renderedNote, 'locally on your device.')}
Design       ${safeLook} (v${d.look.version}) · palette ${safePal} · seed ${d.seed}
${material}Share code   ${safeCode}
Recipe       sha256:${hash}  (${safeFile.replace(/\.[^.]+$/, '')}.recipe.json)
Output       ${o.width} x ${o.height} · ${o.fps.num}/${o.fps.den} fps · ${o.frames} frames (${o.exactDurationSec.toFixed(3)} s) · ${safeCodec} · ${safeContainer}${stillFrame}${o.videoTransfer === 'srgb' ? ' · sRGB transfer' : ''}
Engine       ${sanitizeReceiptField(recipe.engine.name, '@worshipframes/engine')} ${sanitizeReceiptField(recipe.engine.version, ENGINE_VERSION)} (${sanitizeReceiptField(recipe.engine.commit, 'unknown')}) · Apache-2.0

${OUTPUT_GRANT_V1}
`;
}
