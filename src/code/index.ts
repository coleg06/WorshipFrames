// SPDX-License-Identifier: Apache-2.0
import { RATIONAL_FPS_MAP, type DesignConfig, type FinishManifest, type FpsLabel, type GradeConfig, type HexColor, type LookManifest, type OutputSpec, type PaletteManifest, type RecipeV1 } from '../types.js';
import { assertOutputLimits, createDefaultGrade, computeTotalFrames, computeExactDuration } from '../loop/index.js';

const SAFE_SLUG_RE = /^[a-z0-9._-]{1,64}$/i;
const SAFE_FILENAME_RE = /^[a-z0-9._ -]{1,180}$/i;
const SAFE_SHARECODE_RE = /^WF1-[0-9A-HJKMNP-TV-Z-]{16,256}$/;
function sanitizeReceiptField(value: string, fallback: string): string {
  const cleaned = value.replace(/[\r\n\t\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 180);
  return cleaned || fallback;
}

export interface ManifestLookup {
  looks: readonly LookManifest[];
  finishes: readonly FinishManifest[];
  palettes: readonly PaletteManifest[];
}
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
}
function validateDesign(d: DesignConfig, look: LookManifest, finish: FinishManifest): void {
  if (!d || d.lookId !== look.id || d.finishId !== finish.id || !uint(d.seed, 0xffffffff) || !uint(d.speed)) throw new Error('Invalid design');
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
  const ext = design.speed !== 128 || gradeChanged;
  const flags = (design.paletteId === null ? 1 : 0) | (lpChanged ? 2 : 0) | (fpChanged ? 4 : 0) | (ext ? 8 : 0);
  const bytes = [0x10 | flags, design.lookId >>> 8, design.lookId & 255, design.seed >>> 24, (design.seed >>> 16) & 255, (design.seed >>> 8) & 255, design.seed & 255, design.finishId];
  if (design.paletteId === null) for (const stop of design.customStops!) { const v = parseInt(stop.slice(1), 16); bytes.push(v >>> 16, (v >>> 8) & 255, v & 255); }
  else bytes.push(design.paletteId);
  if (lpChanged) bytes.push(design.lookParams.length, ...design.lookParams);
  if (fpChanged) bytes.push(fp.length, ...fp);
  if (design.speed !== 128) bytes.push(1, 1, design.speed);
  if (gradeChanged) bytes.push(2, 9, ...GRADE_KEYS.map(k => design.grade[k]), ZONES.indexOf(design.grade.lyricZone), Number(design.grade.cameraSafe));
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
    const design: DesignConfig = { lookId, seed, finishId, paletteId, ...(customStops ? { customStops } : {}), lookParams: params(look.params, !!(header & 2)), finishParams: params(finish.params, !!(header & 4)), speed: 128, grade: createDefaultGrade() };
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
      at = end; // Unknown TLVs are intentionally skipped.
    }
    validateDesign(design, look, finish);
    return { ok: true, design };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : 'Invalid Frame Code' }; }
}

export interface RecipeOptions {
  design: DesignConfig; output: OutputSpec; look: LookManifest; finish: FinishManifest; palette: PaletteManifest;
  codec?: string; engineVersion?: string; engineCommit?: string; createdAt?: string;
}
export function buildRecipeV1(o: RecipeOptions): RecipeV1 {
  const { design: d, output: out, look, finish, palette } = o;
  validateDesign(d, look, finish);
  if (d.paletteId !== null && d.paletteId !== palette.id) throw new Error('Recipe palette does not match the design');
  if (!SAFE_SLUG_RE.test(look.slug) || !SAFE_SLUG_RE.test(finish.slug) || (d.paletteId !== null && !SAFE_SLUG_RE.test(palette.slug))) throw new Error('Invalid manifest slug');
  if (!['png', 'mp4'].includes(out.format)) throw new Error('Invalid recipe output');
  assertOutputLimits({ width: out.width, height: out.height, fps: out.fps, loopSeconds: out.loopSeconds, bitrate: out.bitrate });
  const expectedFps = RATIONAL_FPS_MAP[out.fps.label];
  if (!expectedFps || expectedFps.num !== out.fps.num || expectedFps.den !== out.fps.den) throw new Error('Frame rate label does not match rational num/den');
  const frames = computeTotalFrames(out.loopSeconds, out.fps);
  return { kind: 'worshipframes.recipe', recipeVersion: 1,
    engine: { name: '@worshipframes/engine', version: o.engineVersion ?? '0.1.0', commit: o.engineCommit ?? 'unknown' },
    design: { look: { id: look.id, slug: look.slug, version: look.version }, seed: d.seed,
      palette: { id: d.paletteId, slug: d.paletteId === null ? null : palette.slug, stops: [...(d.paletteId === null ? d.customStops! : palette.stops)] },
      params: Object.fromEntries(look.params.map((p, i) => [p.key, d.lookParams[i]!])),
      finish: { id: finish.id, slug: finish.slug, version: finish.version, params: Object.fromEntries(finish.params.map((p, i) => [p.key, d.finishParams[i] ?? p.defaultQuant])) },
      motion: { speed: d.speed }, grade: { ...d.grade } },
    output: { width: out.width, height: out.height, fps: { ...out.fps }, frames, exactDurationSec: computeExactDuration(frames, out.fps), codec: o.codec ?? (out.format === 'png' ? 'png' : 'unknown'), bitrate: out.bitrate, container: out.format },
    shareCode: encodeFrameCode(d, look, finish), createdAt: o.createdAt ?? new Date().toISOString(),
    rights: { engine: 'Apache-2.0', presets: 'CC0-1.0', outputs: 'worshipframes-output-grant-1.0' } };
}
/** Stable key order, no platform-dependent whitespace: these exact UTF-8 bytes are hashed in the receipt. */
export function canonicalRecipeJson(recipe: RecipeV1): string {
  const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, value]) => [k, stable(value)])) : v;
  return JSON.stringify(stable(recipe));
}
export function parseRecipeV1(input: string | unknown): RecipeV1 {
  const r = (typeof input === 'string' ? JSON.parse(input) : input) as RecipeV1;
  if (!r || r.kind !== 'worshipframes.recipe' || r.recipeVersion !== 1 || r.engine?.name !== '@worshipframes/engine' || typeof r.engine.version !== 'string' || typeof r.engine.commit !== 'string') throw new Error('Unsupported recipe');
  const d = r.design, out = r.output;
  if (!d || !uint(d.look?.id, 65535) || d.look.id === 0 || typeof d.look.slug !== 'string' || !SAFE_SLUG_RE.test(d.look.slug) || !uint(d.look.version, 65535) || !uint(d.seed, 0xffffffff) || !uint(d.finish?.id) || typeof d.finish.slug !== 'string' || !SAFE_SLUG_RE.test(d.finish.slug) || !uint(d.finish.version, 65535) || !uint(d.motion?.speed) || !d.palette || !(d.palette.id === null || (uint(d.palette.id) && d.palette.id > 0)) || (d.palette.slug !== null && (typeof d.palette.slug !== 'string' || !SAFE_SLUG_RE.test(d.palette.slug))) || !Array.isArray(d.palette.stops) || d.palette.stops.length !== 4 || !d.palette.stops.every(hexValid)) throw new Error('Invalid recipe design');
  validateGrade(d.grade);
  for (const p of [d.params, d.finish.params]) if (!p || typeof p !== 'object' || Array.isArray(p) || Object.values(p).some(v => !uint(v)) || Object.keys(p).length > 4) throw new Error('Invalid recipe parameters');
  if (!out || !out.fps || !['25','29.97','30','50','59.94','60'].includes(out.fps.label) || !['png', 'mp4'].includes(out.container) || typeof out.codec !== 'string' || out.codec.length > 64 || /[\r\n]/.test(out.codec)) throw new Error('Invalid recipe output');
  const expectedFps = RATIONAL_FPS_MAP[out.fps.label as FpsLabel];
  if (!expectedFps || expectedFps.num !== out.fps.num || expectedFps.den !== out.fps.den) throw new Error('Invalid recipe frame rate');
  assertOutputLimits({ width: out.width, height: out.height, frames: out.frames, bitrate: out.bitrate });
  if (Math.abs(out.exactDurationSec - computeExactDuration(out.frames, out.fps)) > 1e-9) throw new Error('Invalid recipe output duration');
  if (typeof r.shareCode !== 'string' || !SAFE_SHARECODE_RE.test(r.shareCode) || typeof r.createdAt !== 'string' || !Number.isFinite(Date.parse(r.createdAt)) || r.rights?.engine !== 'Apache-2.0' || r.rights?.presets !== 'CC0-1.0' || r.rights?.outputs !== 'worshipframes-output-grant-1.0') throw new Error('Invalid recipe metadata');
  return JSON.parse(JSON.stringify(r)) as RecipeV1;
}
export async function buildRightsReceiptText(
  recipe: RecipeV1,
  filename: string,
  recipeJson = canonicalRecipeJson(recipe),
  renderedNote = 'locally in your browser. Nothing was uploaded.',
): Promise<string> {
  const bytes = new TextEncoder().encode(recipeJson);
  const hash = [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
  const { design: d, output: o } = recipe;
  const safeFile = SAFE_FILENAME_RE.test(filename) ? filename : sanitizeReceiptField(filename, 'worshipframes_export');
  const safeLook = sanitizeReceiptField(d.look.slug, 'unknown');
  const safePal = sanitizeReceiptField(d.palette.slug ?? 'custom', 'custom');
  const safeCode = sanitizeReceiptField(recipe.shareCode, '');
  const safeCodec = sanitizeReceiptField(o.codec, 'unknown');
  return `WORSHIP FRAMES RIGHTS RECEIPT                                      receipt v1
-------------------------------------------------------------------------------
File         ${safeFile}
Rendered     ${sanitizeReceiptField(recipe.createdAt, '')}, ${sanitizeReceiptField(renderedNote, 'locally on your device.')}
Design       ${safeLook} (v${d.look.version}) · palette ${safePal} · seed ${d.seed}
Share code   ${safeCode}
Recipe       sha256:${hash}  (${safeFile.replace(/\.[^.]+$/, '')}.recipe.json)
Output       ${o.width} x ${o.height} · ${o.fps.num}/${o.fps.den} fps · ${o.frames} frames (${o.exactDurationSec.toFixed(3)} s) · ${safeCodec} · ${o.container.toUpperCase()}
Engine       ${sanitizeReceiptField(recipe.engine.name, '@worshipframes/engine')} ${sanitizeReceiptField(recipe.engine.version, '0.1.0')} (${sanitizeReceiptField(recipe.engine.commit, 'unknown')}) · Apache-2.0

YOUR RIGHTS — worshipframes-output-grant-1.0
- Use, copy, edit, livestream, post, archive and distribute this file, in church or
  commercial work, on any number of campuses, rooms or computers. No credit required.
- Beam Networks' look parameter sets, presets and palettes are dedicated to the public
  domain under CC0-1.0. Where that is not legally effective, you have a perpetual,
  worldwide, royalty-free, irrevocable licence to them.
- These rights do not depend on an account, on this website staying online, or on
  any future change to our terms.
- Anything you added from elsewhere (logos, photos, fonts) keeps its own rights.
- Engine source code is licensed under Apache-2.0; trademarks are reserved.

Full text: https://worshipframes.com/license/output-v1
`;
}
