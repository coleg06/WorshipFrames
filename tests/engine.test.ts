// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { firstMaterialRevision } from '../src/code/material-history.js';
import { describe, expect, it, vi } from 'vitest';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
// Use the Studio entry here so codec and catalog tests don't also keep
// every JPEG in the worker heap. Browser smoke renders the embedded entry.
import {
  ENGINE_VERSION, MOTION_STUDIES, SEASONAL_SCENES, LIGHTING_PALETTES, evaluatePaletteWarnings, getLookById, WAVE_SACRED_LIGHT_LOOKS, WAVE_ARCHITECTURAL_KINETIC_LOOKS,
  WAVE_ELEMENTS_NATURE_LOOKS, WAVE_TACTILE_GRAPHIC_LOOKS, WAVE_GRADIENTS_GLITTER_MOUNTAINS_LOOKS,
  BT709, checkedVideoConfig, rgbaToI420, videoColorSpace, I420FrameUnsupported, I420Readback, exportFastMp4, exportMp4WithWorker, exportRenderedMp4,
  WAVE_BOLD_ARC_A_LOOKS, WAVE_BOLD_ARC_B_LOOKS, WAVE_HIGH_CONTRAST_PALETTES, WAVE_MULTIHUE_PALETTES,
  WAVE_STAINED_GLASS_LOOKS, WAVE_VIBRANT_GRADIENTS_LOOKS, WAVE_COMPLEX_GEOMETRY_LOOKS,
  WAVE_NATURE_FESTIVE_LOOKS, WAVE_MODERN_STAGE_LOOKS, WAVE_SEASONAL_KINETIC_LOOKS, WAVE_STAGE_PRISM_LOOKS,
  WAVE_SIGNATURE_280_LOOKS, WAVE_MILESTONE_300_LOOKS, WAVE_STAGE_VIBRANT_PALETTES, WAVE_PALETTES_96, WAVE_PALETTES_100,
  WAVE_FULLCOLOR_MESH_PALETTES, WAVE_BLURRY_MESH_GRADIENTS, WAVE_NEON_OPTICAL_GLASS,
  WAVE_NEON_FLUID_SILK, WAVE_NEON_MODERN_STAGE, CURATED_LOOKS,
} from '../src/deferred.js';
import type { FinishManifest, LookManifest, OutputSpec, PaletteManifest } from '../src/types.js';
import { CURATED_PRESETS } from '../src/recipes/presets.js';
import { LOOKS } from '../src/looks/index.js';
import { glsl } from '../src/looks/shared.js';
import { FINISHES } from '../src/finishes/index.js';
import { PALETTES, getPaletteById, hexToOklch, resolvePaletteStops } from '../src/palettes/index.js';
import { RATIONAL_FPS_MAP } from '../src/types.js';
import { avcCodecString } from '../src/export/h264.js';
import { BT709_CHROMA_DIVISORS, BT709_LUMA, rgbaToBt709I420 } from '../src/export/color.js';
import { exportStillPng, matchesVideoProbe, probeH264 } from '../src/export/index.js';
import { renderTestCardToCanvas } from '../src/renderer/test-card.js';
import { computeTotalFrames, computeExactDuration, frameTimestampUs, seedToVec4, createDefaultDesign, computeLoopMetrics } from '../src/loop/index.js';
import { OVERLAYS, defaultOverlay } from '../src/overlays.js';
import { buildRecipeV1, parseRecipeV1 as parseRecipeWithLookup, canonicalRecipeJson, buildRightsReceiptText, crc16Ccitt, encodeFrameCode, decodeFrameCode } from '../src/code/index.js';
const provenance={author:'Beam Networks',license:'Apache-2.0',origin:'original'} as const;
const look:LookManifest={id:1,slug:'test',name:'Test',family:'haze',version:1,composition:'field',channels:['E','W','O'],nativeRate:0.2,nativeWinding:1,nativeOsc:1,breatheThreshold:0.5,boilThreshold:4,bitrateBoost:1.2,defaultPaletteId:1,defaultFinishId:0,params:[{key:'scale',label:'Scale',min:0,max:1,defaultQuant:128,primary:true}],fragmentSource:'vec3 renderLook(vec2 uv,vec2 fragNorm){return samplePalette(0.5);}',provenance,tags:[]};
const finish:FinishManifest={id:0,slug:'none',name:'None',version:1,usesBloom:false,params:[{key:'strength',label:'Strength',min:0,max:1,defaultQuant:100,primary:true}],fragmentSource:'vec3 applyFinish(sampler2D tex,vec2 fragNorm,vec2 uv){return texture(tex,fragNorm).rgb;}',provenance};
const palette:PaletteManifest={id:1,slug:'test',name:'Test',stops:['#001122','#334455','#667788','#99AABB'],seasonalTags:[],provenance};
const lookup={looks:[look],finishes:[finish],palettes:[palette]};
const parseRecipeV1 = (input: unknown) => parseRecipeWithLookup(input, lookup);
function design(){const d=createDefaultDesign(look);d.finishParams=[100];return d;}
const output:OutputSpec={width:1920,height:1080,loopSeconds:20,fps:RATIONAL_FPS_MAP['30'],bitrate:16_000_000,format:'mp4'};
describe('canvas output limits', () => {
  const oversized = { ...output, width: 16384, height: 16384 };

  it('rejects oversized test cards before touching the canvas', () => {
    const canvas = new Proxy({} as HTMLCanvasElement, {
      get() { throw new Error('Test card accessed the canvas before validation'); },
      set() { throw new Error('Test card resized the canvas before validation'); },
    });
    expect(() => renderTestCardToCanvas(canvas, oversized)).toThrow(/pixel count.*exceeds maximum/);
  });

  it('rejects oversized H.264 trials before touching the canvas or rendering', async () => {
    const result = await probeH264(oversized, {
      get canvas(): HTMLCanvasElement { throw new Error('Trial accessed the canvas before validation'); },
      render() { throw new Error('Trial rendered before validation'); },
    });
    expect(result).toEqual({ ok: false, reason: expect.stringMatching(/pixel count.*exceeds maximum/), tried: [] });
  });
});
describe('portable H.264 levels',()=>{
  it.each([
    [1920,1080,30,16_000_000,'28'],[1920,1080,60,24_000_000,'2a'],[1920,1080,30,26_000_000,'29'],
    [3840,1080,30,35_000_000,'32'],[3840,2160,30,45_000_000,'33'],[3840,2160,60,60_000_000,'34'],
    [5760,1080,30,40_000_000,'33'],[5760,1080,60,50_000_000,'34'],[1080,1920,30,16_000_000,'28'],
  ])('%ix%i %ifps %ibps -> L%s',(w,h,fps,br,level)=>expect(avcCodecString(w,h,fps,1,br)).toBe('avc1.6400'+level));
  it('uses the High profile bitrate allowance only for High',()=>{expect(avcCodecString(1920,1080,30,1,25_000_000)).toBe('avc1.640028');expect(avcCodecString(1920,1080,30,1,25_000_001)).toBe('avc1.640029');expect(avcCodecString(1920,1080,30,1,25_000_000,'4d')).toBe('avc1.4d0029');});
  it('rejects >8688px, malformed sizes and excessive rates',()=>{expect(avcCodecString(8704,1080,30,1,40_000_000)).toBeNull();expect(avcCodecString(1920,1080,300,1,40_000_000)).toBeNull();for(const bad of [NaN,Infinity,0,-1,1.1])expect(avcCodecString(bad,1080,30,1,16_000_000)).toBeNull();});
});
describe('Loop Contract',()=>{
  it('keeps shared shader sections in order and preserves raw GLSL text', () => {
    const prelude = glsl`float reach() { return 1.0; }`;
    const body = glsl`float wave() { return reach(); }`;
    const shader = glsl`${prelude}${body}// a\b`;
    expect(shader).toBe(prelude + body + '// a\\b\n');
  });

  it.each(Object.values(RATIONAL_FPS_MAP))('uses discrete frames for $label',fps=>{
    const frames=computeTotalFrames(20,fps);expect(frames).toBe(20*Math.round(fps.num/fps.den));expect(computeExactDuration(frames,fps)).toBe(frames*fps.den/fps.num);
    for(const k of [0,1,2,599,180000,1_000_000])expect(frameTimestampUs(k,fps)).toBe(Math.round(k*1e6*fps.den/fps.num));
  });
  it('has no accumulated NTSC drift',()=>{for(const label of ['29.97','59.94'] as const){const fps=RATIONAL_FPS_MAP[label];let sum=0;for(let k=0;k<100000;k++)sum+=frameTimestampUs(k+1,fps)-frameTimestampUs(k,fps);expect(sum).toBe(frameTimestampUs(100000,fps));}expect(computeExactDuration(600,RATIONAL_FPS_MAP['29.97'])).toBe(20.02);});
  it('derives deterministic bounded float32 seed vectors', () => {
    for (let seed = 0; seed < 10_000; seed++) {
      const vector = seedToVec4(seed);
      assert.deepEqual(vector, seedToVec4(seed), `Seed ${seed} must be deterministic`);
      for (const value of vector) {
        assert.ok(value >= 0 && value < 64 && Math.fround(value) === value, `Seed ${seed} produced ${value}`);
      }
    }
    expect(seedToVec4(0)).not.toEqual(seedToVec4(1));
    expect(seedToVec4(-1)).toEqual(seedToVec4(0xffffffff));
  });
  it('maps the full speed range smoothly from freeze to exactly four times nominal', () => {
    const metrics = Array.from({ length: 256 }, (_, speed) => computeLoopMetrics(look, speed, 20, output.fps));
    expect([0, 64, 128, 255].map(speed => metrics[speed]!.speedMul)).toEqual([0, 0.5, 1, 4]);
    expect([metrics[255]!.winding, metrics[255]!.oscHarmonic]).toEqual([4, 4]);
    expect(metrics[129]!.speedMul - metrics[128]!.speedMul).toBeCloseTo(1 / 128, 3);
    for (let speed = 1; speed < metrics.length; speed++) {
      const { speedMul, winding, oscHarmonic } = metrics[speed]!;
      expect(speedMul).toBeGreaterThan(metrics[speed - 1]!.speedMul);
      expect(Number.isInteger(winding) && Number.isInteger(oscHarmonic)).toBe(true);
    }
  });
  it('computes radius, integer winding, snap, hints and exact freeze',()=>{
    const m=computeLoopMetrics(look,128,20,RATIONAL_FPS_MAP['29.97']);expect(m.torusRadius).toBeCloseTo(0.2*20.02/(2*Math.PI));expect(m.winding).toBe(1);expect(m.oscHarmonic).toBe(1);expect(m.snappedSpeedMul).toBeCloseTo(20/20.02);
    const frozen=computeLoopMetrics(look,0,20,output.fps);expect([frozen.torusRadius,frozen.winding,frozen.oscHarmonic]).toEqual([0,0,0]);expect(frozen.hint).toBe('none');
    expect(computeLoopMetrics(look,1,10,output.fps).hint).toBe('breathe');expect(computeLoopMetrics(look,255,120,output.fps).hint).toBe('boil');
  });
});
describe('Frame Code and canonical recipes',()=>{
  it.each(FINISHES)('round-trips every shipping Look with the $slug finish', finish => {
    const registry={looks:LOOKS,finishes:FINISHES,palettes:PALETTES};
    for(const look of LOOKS){
      const d=createDefaultDesign(look);d.finishId=finish.id;d.finishParams=finish.params.map(p=>p.defaultQuant);
      const code=encodeFrameCode(d,look,finish);expect(decodeFrameCode(code,registry)).toEqual({ok:true,design:d});
      const changed={...d,lookParams:d.lookParams.map(q=>(q+17)%256),finishParams:d.finishParams.map(q=>(q+31)%256)};
      expect(decodeFrameCode(encodeFrameCode(changed,look,finish),registry)).toEqual({ok:true,design:changed});
    }
  });
  it('resolves and round-trips all 128 palette IDs, including dark-ground and full-color jewel waves', () => {
    const registry = { looks: LOOKS, finishes: FINISHES, palettes: PALETTES };
    const look = LOOKS[0]!, finish = FINISHES.find(f => f.id === look.defaultFinishId)!;
    const d = createDefaultDesign(look);
    d.finishParams = finish.params.map(p => p.defaultQuant);
    expect(PALETTES.length).toBe(128);
    expect(WAVE_FULLCOLOR_MESH_PALETTES.length).toBe(12);
    for (const palette of PALETTES) {
      d.paletteId = palette.id;
      expect(getPaletteById(palette.id)).toBe(palette);
      expect(resolvePaletteStops(palette.id)).toEqual(palette.stops);
      if (palette.id >= 37 && palette.id <= 100) expect(hexToOklch(palette.stops[0]).l).toBeLessThanOrEqual(0.14);
      if (palette.id >= 101) expect(hexToOklch(palette.stops[0]).l).toBeLessThanOrEqual(0.32);
      expect(decodeFrameCode(encodeFrameCode(d, look, finish), registry)).toEqual({ ok: true, design: d });
      expect(parseRecipeWithLookup(canonicalRecipeJson(buildRecipeV1({ design: d, output, look, finish, palette }))).design.palette.id).toBe(palette.id);
    }
  });
  it('checks CRC-16/CCITT-FALSE known vector',()=>expect(crc16Ccitt(new TextEncoder().encode('123456789'))).toBe(0x29b1));
  it('round-trips quantized default designs',()=>{const d=design(),code=encodeFrameCode(d,look,finish);expect(code).toMatch(/^WF1-(?:[0-9A-HJKMNP-TV-Z]{4}-)*[0-9A-HJKMNP-TV-Z]{1,4}$/);expect(decodeFrameCode(code,lookup)).toEqual({ok:true,design:d});});
  it('round-trips custom palette, params, motion and every grade field',()=>{
    const d=design();d.paletteId=null;d.customStops=['#123456','#ABCDEF','#010203','#FFEEDD'];d.lookParams=[255];d.finishParams=[0];d.seed=0xffffffff;d.speed=37;
    d.grade={exposure:244,contrast:22,saturation:33,warmth:11,lyricRoom:255,grain:90,vignette:40,lyricZone:'lower-third',cameraSafe:true};
    const code=encodeFrameCode(d,look,finish),decoded=decodeFrameCode(code,lookup);expect(decoded).toEqual({ok:true,design:d});if(decoded.ok)expect(encodeFrameCode(decoded.design,look,finish)).toBe(code);
  });
  it('tolerates lowercase, whitespace, O/0 and I/L/1',()=>{for(let seed=0;seed<30;seed++){const d=design();d.seed=seed;const c=encodeFrameCode(d,look,finish).toLowerCase().replace(/0/g,'O').replace(/1/g,'l');expect(decodeFrameCode(c.replace(/-/g,'  '),lookup)).toEqual({ok:true,design:d});}});
  it('detects every single-symbol corruption including padding',()=>{const code=encodeFrameCode(design(),look,finish),alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';for(let i=4;i<code.length;i++){if(code[i]==='-')continue;for(const replacement of alphabet){if(code[i]===replacement)continue;expect(decodeFrameCode(code.slice(0,i)+replacement+code.slice(i+1),lookup).ok).toBe(false);}}});
  it('rejects malformed characters, unsupported versions and unknown presets',()=>{expect(decodeFrameCode('WF1-!!!!-!!!!-!!!!-!!!!-!!!!',lookup)).toMatchObject({ok:false,badGroupIndex:1});expect(decodeFrameCode(encodeFrameCode(design(),look,finish),{...lookup,looks:[]}).ok).toBe(false);});
  it('round-trips randomized design states without losing quantization',()=>{let s=123456;const next=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s;};for(let i=0;i<200;i++){const d=design();d.seed=next();d.speed=next()&255;d.lookParams=[next()&255];d.finishParams=[next()&255];d.grade.lyricRoom=next()&255;d.grade.lyricZone=['whole','center','lower-third'][next()%3] as any;expect(decodeFrameCode(encodeFrameCode(d,look,finish),lookup)).toEqual({ok:true,design:d});}});
  it('canonicalizes grade fields independently of JSON property order',()=>{
    const d=design(),code=encodeFrameCode(d,look,finish);
    d.grade=Object.fromEntries(Object.entries(d.grade).reverse()) as typeof d.grade;
    expect(encodeFrameCode(d,look,finish)).toBe(code);
  });
  it('keeps screen settings out of Frame Code',()=>{const recipe=buildRecipeV1({design:design(),output,look,finish,palette});const different=buildRecipeV1({design:design(),output:{...output,width:5760,fps:RATIONAL_FPS_MAP['59.94'],loopSeconds:60},look,finish,palette});expect(recipe.shareCode).toBe(different.shareCode);});
  it('round-trips RecipeV1 and rejects broken metadata',()=>{const recipe=buildRecipeV1({design:design(),output,look,finish,palette,createdAt:'2026-12-10T23:41:07Z',engineCommit:'abcdef1'});expect(parseRecipeV1(canonicalRecipeJson(recipe))).toEqual(recipe);expect(()=>parseRecipeV1({...recipe,recipeVersion:2})).toThrow();expect(()=>parseRecipeV1({...recipe,output:{...recipe.output,exactDurationSec:22}})).toThrow();expect(canonicalRecipeJson(recipe)).toBe(canonicalRecipeJson(JSON.parse(JSON.stringify(recipe))));});
  it('preserves older recipe revisions only when the Frame Code and controls still agree', () => {
    const recipe = buildRecipeV1({ design: design(), output, look, finish, palette });
    const newer = { ...lookup, looks: [{ ...look, version: 3 }], finishes: [{ ...finish, version: 2 }] };
    expect(parseRecipeWithLookup(canonicalRecipeJson(recipe), newer)).toEqual(recipe);
    for (const change of [
      { params: { scale: 129 } },
      { look: { ...recipe.design.look, slug: 'other' } },
      { finish: { ...recipe.design.finish, params: { strength: 101 } } },
      { look: { ...recipe.design.look, version: 4 } },
      { finish: { ...recipe.design.finish, version: 3 } },
    ]) {
      const edited = { ...recipe, design: { ...recipe.design, ...change } };
      expect(() => parseRecipeWithLookup(edited, newer)).toThrow(/share code does not match/);
    }
  });
  it('validates a recipe share code against the decoded design and manifest defaults', () => {
    const recipe = buildRecipeV1({ design: design(), output, look, finish, palette });
    const { shareCode, ...withoutCode } = recipe;
    expect(parseRecipeV1(withoutCode)).toEqual(withoutCode);
    const d = recipe.design;
    for (const tampered of [
      { ...d, seed: 42 },
      { ...d, look: { ...d.look, version: 2 } },
      { ...d, finish: { ...d.finish, params: { strength: 101 } } },
      { ...d, params: { scale: 129 } },
      { ...d, palette: { ...d.palette, stops: ['#000000', ...d.palette.stops.slice(1)] } },
      { ...d, motion: { ...d.motion, speed: 255 } },
      { ...d, motion: { ...d.motion, complexity: 0 } },
      { ...d, grade: { ...d.grade, cameraSafe: true } },
    ]) expect(() => parseRecipeV1({ ...recipe, design: tampered })).toThrow(/share code does not match/);
    const wrongCode = encodeFrameCode({ ...design(), seed: 42 }, look, finish);
    expect(() => parseRecipeV1({ ...recipe, shareCode: wrongCode })).toThrow(/share code does not match/);
    const last = shareCode.endsWith('0') ? '4' : '0';
    expect(() => parseRecipeV1({ ...recipe, shareCode: shareCode.slice(0, -1) + last })).toThrow(/Invalid recipe share code/);
    const custom = buildRecipeV1({ design: { ...design(), paletteId: null, customStops: ['#005a00', '#112233', '#abcdaa', '#ffffff'] }, output, look, finish, palette });
    expect(parseRecipeV1(canonicalRecipeJson(custom))).toEqual(custom);
  });
  it('restores the chosen PNG frame and keeps the design code independent of timing', async () => {
    const inputs = { design: design(), output: { ...output, format: 'png' as const }, look, finish, palette };
    const first = buildRecipeV1(inputs);
    expect(first.output).not.toHaveProperty('frameIndex');
    expect(buildRecipeV1({ ...inputs, frameIndex: 0 }).output).toEqual(first.output);
    for (const frameIndex of [1, 173, 599]) {
      const fps = RATIONAL_FPS_MAP[frameIndex === 173 ? '29.97' : '30'];
      const still = buildRecipeV1({ ...inputs, output: { ...inputs.output, fps }, frameIndex });
      expect(parseRecipeV1(canonicalRecipeJson(still)).output.frameIndex).toBe(frameIndex);
      expect(still.shareCode).toBe(first.shareCode);
      expect(await buildRightsReceiptText(still, 'still.png')).toContain(`PNG · frame ${frameIndex}`);
    }
  });

  it('canonicalizes frame zero and frozen PNG metadata without changing the source file', async () => {
    const inputs = { design: design(), output: { ...output, format: 'png' as const }, look, finish, palette };
    const first = buildRecipeV1(inputs);
    const explicit = { ...first, output: { ...first.output, frameIndex: 0 } };
    expect(parseRecipeV1(explicit)).toEqual(first);
    expect(explicit.output.frameIndex).toBe(0);
    expect(await buildRightsReceiptText(explicit, 'first.png')).not.toContain('PNG · frame');
    const frozen = buildRecipeV1({ ...inputs, design: { ...design(), speed: 0 }, frameIndex: 173 });
    expect(frozen.output).not.toHaveProperty('frameIndex');
    expect(parseRecipeV1({ ...frozen, output: { ...frozen.output, frameIndex: 173 } })).toEqual(frozen);
  });

  it('rejects malformed or misplaced PNG frame metadata', async () => {
    const inputs = { design: design(), output: { ...output, format: 'png' as const }, look, finish, palette };
    const first = buildRecipeV1(inputs);
    for (const frameIndex of [-1, 600, 0.5, '1', null, NaN, Infinity]) {
      expect(() => buildRecipeV1({ ...inputs, frameIndex: frameIndex as number })).toThrow(/frame index/);
      expect(() => parseRecipeV1({ ...first, output: { ...first.output, frameIndex } })).toThrow(/frame index/);
    }
    for (const container of ['mp4', 'mov'] as const) {
      expect(() => buildRecipeV1({ ...inputs, output: { ...output, format: container }, frameIndex: 0 })).toThrow(/PNG/);
      expect(() => parseRecipeV1({ ...first, output: { ...first.output, container, frameIndex: 1 } })).toThrow(/PNG/);
    }
    const scene = { design: design(), outputWidth: 1920, outputHeight: 1080, loopSeconds: 20, fps: output.fps };
    await expect(exportStillPng({ scene, output: inputs.output, frameIndex: 1.5 })).rejects.toThrow(/frame index/);
  });

  it('records the first material revision of every photographic Look', () => {
    const photographic = LOOKS.filter(l => l.material);
    expect(firstMaterialRevision.size).toBe(photographic.length);
    for (const l of photographic) {
      const first = firstMaterialRevision.get(l.id) ?? 0;
      expect(Number.isInteger(first) && first > 0 && first <= l.version, l.slug).toBe(true);
    }
  });
  it.each([
    [1, 3], [46, 3], [73, 3], [74, 3], [110, 4], [119, 5], [190, 5], [221, 3],
    [276, 3], [288, 3], [296, 3], [298, 3], [324, 3], [325, 6], [329, 5], [376, 2], [387, 1],
  ])(
    'keeps source disclosures for Look %i through every relight', async (id, first) => {
      const look = getLookById(id)!;
      const design = createDefaultDesign(look);
      const finish = FINISHES.find(f => f.id === design.finishId)!;
      const palette = getPaletteById(look.defaultPaletteId)!;
      const recipe = buildRecipeV1({ design, output, look, finish, palette });
      const receipt = (version: number, slug = look.slug) => buildRightsReceiptText({
        ...recipe, design: { ...recipe.design, look: { ...recipe.design.look, version, slug } },
      }, 'render.mp4');
      for (let version = first; version <= look.version; version++) {
        expect(await receipt(version)).toContain('AI-assisted');
      }
      expect(await receipt(first - 1)).not.toContain('AI-assisted');
      expect(await receipt(look.version + 1)).not.toContain('AI-assisted');
      expect(await receipt(first, 'unrelated')).not.toContain('AI-assisted');
    },
  );
  it('hashes exactly the downloaded recipe bytes and states persistent output rights',async()=>{const recipe=buildRecipeV1({design:design(),output,look,finish,palette,createdAt:'2026-12-10T23:41:07Z'}),json=canonicalRecipeJson(recipe);const text=await buildRightsReceiptText(recipe,'test.mp4',json);const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))),b=>b.toString(16).padStart(2,'0')).join('');for(const expected of ['WORSHIP FRAMES RIGHTS RECEIPT','Apache-2.0','CC0-1.0','worshipframes-output-grant-1.0','locally in your browser. Nothing was uploaded.','No credit required.','Worship Frames Output Grant v1.0','non-exclusive, no-charge, royalty-free, irrevocable license','sublicense, and distribute your rendered output','Future revisions never narrow rights already granted.',`sha256:${digest}`,'600 frames','test.recipe.json'])expect(text).toContain(expected);});
  it('strips Unicode line breaks, bidi controls, and ASCII controls from receipt fields', async () => {
    const controls = '\u0000\u000a\u000d\u001f\u007f\u0085\u2028\u2029\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069';
    const recipe = buildRecipeV1({ design: design(), output, look, finish, palette,
      codec: 'avc\u202e1', engineCommit: `build${controls}123` });
    const text = await buildRightsReceiptText(recipe, `export${controls}file.mp4`, undefined, `On device${controls}only.`);
    expect(text).toContain('\nFile         export file.mp4\n');
    expect(text).toContain('On device only.\n');
    expect(text).toContain(' · avc1 · MP4\n');
    expect(text).toContain('(build 123)');
    expect(text).not.toMatch(/[\x00-\x09\x0b-\x1f\x7f\u0085\u2028\u2029\p{Bidi_Control}]/u);
  });

  it.each(['prores', 'hap'])('builds and parses MOV recipes for %s', async codec => {
    const recipe = buildRecipeV1({ design: design(), output: { ...output, format: 'mov' }, look, finish, palette, codec });
    expect(recipe.output.container).toBe('mov');
    expect(parseRecipeV1(canonicalRecipeJson(recipe))).toEqual(recipe);
    expect(await buildRightsReceiptText(recipe, 'export.mov')).toContain(` · ${codec} · MOV\n`);
  });
});
// Minimal synthetic AVC payload: these tests validate mux container atoms, not bitstream decode.
function muxSynthetic(fps:typeof output.fps,n:number){
  const target=new ArrayBufferTarget(),muxer=new Muxer({target,video:{codec:'avc',width:1920,height:1080,frameRate:fps.num},fastStart:'in-memory',firstTimestampBehavior:'strict'});
  for(let k=0;k<n;k++)muxer.addVideoChunkRaw(new Uint8Array([0,0,0,1,0x65]),k===0?'key':'delta',k*1e6*fps.den/fps.num,1e6*fps.den/fps.num,k===0?{decoderConfig:{codec:'avc1.640028',description:new Uint8Array([1,100,0,40,255,225,0,0]),colorSpace:{primaries:'bt709',transfer:'bt709',matrix:'bt709',fullRange:false}}}:undefined);
  muxer.finalize();return new Uint8Array(target.buffer);
}
function findAtom(bytes:Uint8Array,type:string){for(let i=4;i<bytes.length-4;i++)if(String.fromCharCode(...bytes.slice(i,i+4))===type)return i-4;throw new Error(`Missing ${type}`);}
describe('installed mp4-muxer exact timing and colr',()=>{
  it.each(Object.values(RATIONAL_FPS_MAP))('writes constant sample duration for $label',fps=>{
    const n=computeTotalFrames(20,fps),bytes=muxSynthetic(fps,n),view=new DataView(bytes.buffer);const mdhd=findAtom(bytes,'mdhd'),stts=findAtom(bytes,'stts');
    expect(view.getUint32(mdhd+20)).toBe(fps.num);expect(view.getUint32(mdhd+24)).toBe(n*fps.den);
    expect(view.getUint32(stts+12)).toBe(1);expect(view.getUint32(stts+16)).toBe(n);expect(view.getUint32(stts+20)).toBe(fps.den);
    const colr=findAtom(bytes,'colr');expect(String.fromCharCode(...bytes.slice(colr+8,colr+12))).toBe('nclx');expect([view.getUint16(colr+12),view.getUint16(colr+14),view.getUint16(colr+16),view.getUint8(colr+18)]).toEqual([1,1,1,0]);expect(findAtom(bytes,'moov')).toBeLessThan(findAtom(bytes,'mdat'));
  });
});

describe('explicit BT.709 limited-range I420 conversion',()=>{
  it.each([
    [[0,0,0],[16,128,128]],[[255,255,255],[235,128,128]],
    [[255,0,0],[63,102,240]],[[0,255,0],[173,42,26]],[[0,0,255],[32,240,118]],
  ])('maps RGB %j to limited Y/Cb/Cr %j',(rgb,expected)=>{
    const input=new Uint8Array([...rgb,255,...rgb,255,...rgb,255,...rgb,255]);
    const bytes=rgbaToBt709I420(input,2,2);expect([...bytes.slice(0,4)]).toEqual(Array(4).fill(expected[0]));expect([...bytes.slice(4)]).toEqual(expected.slice(1));
  });
  it('averages chroma over 2x2 and flips bottom-up GL rows',()=>{
    const input=new Uint8Array([255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255]);
    expect([...rgbaToBt709I420(input,2,2)]).toEqual([63,173,32,235,128,128]);
    expect([...rgbaToBt709I420(input,2,2,true)]).toEqual([32,235,63,173,128,128]);
  });
  it('converts transfer functions rather than relabelling sRGB values',()=>{
    const input=new Uint8Array(Array(4).fill([128,128,128,255]).flat());
    const gray=rgbaToBt709I420(input,2,2)[0]!;
    expect(gray).toBe(115);expect(gray).not.toBe(Math.round(16+219*128/255));
  });
  it('uses the selected transfer for both luma and subsampled chroma', () => {
    const pixels = new Uint8Array(Array(4).fill([128,128,128,255]).flat());
    const planes = new Uint8Array(6);
    expect(rgbaToI420(pixels,2,2,'srgb',false,planes)).toBe(planes);
    expect([...planes]).toEqual([126,126,126,126,128,128]);
    expect(rgbaToI420(pixels,2,2)).toEqual(rgbaToBt709I420(pixels,2,2));
    pixels.set([32,200,63,255,140,49,243,255]);
    const screen = rgbaToI420(pixels,2,2,'srgb');
    expect(screen.slice(4)).not.toEqual(rgbaToBt709I420(pixels,2,2).slice(4));
    expect([...rgbaToI420(pixels,2,2,'srgb',true)]).toEqual([126,126,screen[0],screen[1],screen[4],screen[5]]);
    expect(() => rgbaToI420(pixels,2,2,'rec2020' as never)).toThrow(/transfer/);
  });

  it('accepts only confirmed sRGB transfer, primaries, matrix and limited range', () => {
    const colorSpace = videoColorSpace('srgb');
    expect(colorSpace).toEqual({ ...BT709, transfer: 'iec61966-2-1' });
    expect(Object.isFrozen(colorSpace)).toBe(true);
    const c = {codec:'avc1.640028',colorSpace};
    expect(checkedVideoConfig(c,'srgb')).toEqual(c);
    expect(() => checkedVideoConfig(c)).toThrow(/BT.709 transfer/);
    for (const changed of [{transfer:'bt709'}, {matrix:'smpte170m'}, {primaries:'bt2020'}, {fullRange:true}, {transfer:null}] as const) {
      expect(() => checkedVideoConfig({...c,colorSpace:{...colorSpace,...changed}},'srgb')).toThrow(/confirm sRGB/);
    }
    expect(() => checkedVideoConfig({codec:c.codec},'srgb')).toThrow(/confirm sRGB/);
    expect(checkedVideoConfig({codec:c.codec}).colorSpace).toEqual(BT709);
  });

  // Sequence headers from our Chrome exports, plus no-VUI and full-range fixtures.
  const avc = {
    video: Buffer.from('01640c1fffe1001367640c1fac18d00a00b74d40404041e1108d4001000468ce3c80fdf8f800','hex'),
    screen: Buffer.from('01640c1fffe1001367640c1fac18d00a00b74d40434041e1108d4001000468ce3c80fdf8f800','hex'),
    baseline: Buffer.from('0142c028ffe100136742c0288c680780227e59a80868083c2211a801000468ce3c80','hex'),
    unspecified: Buffer.from('0164000affe100186764000aacd9497e5c0440000003004000000c83c489658001000668ebe3cb22c0fdf8f800','hex'),
    full: Buffer.from('0164000affe1001c6764000aacd9497e5c05b810100a000003000200000300641e244b2c01000668ebe3cb22c0fdf8f800','hex'),
  };

  it('checks every AVC sequence header independently of the browser color dictionary', () => {
    const screen = {codec:'avc1.64001f',colorSpace:videoColorSpace('srgb')};
    const video = {codec:screen.codec,colorSpace:BT709};
    const both = Buffer.concat([avc.screen.subarray(0,5), Buffer.from([0xe2]),
      avc.screen.subarray(6,27), avc.video.subarray(6)]);
    for (const description of [avc.screen, avc.baseline, new Uint8Array(avc.screen).buffer]) {
      expect(checkedVideoConfig({...screen,description}, 'srgb').description).toBe(description);
      expect(() => checkedVideoConfig({...video,description})).toThrow(/BT.709/);
    }
    for (const description of [avc.video, avc.unspecified]) {
      expect(checkedVideoConfig({...video,description}).description).toBe(description);
      expect(() => checkedVideoConfig({...screen,description}, 'srgb')).toThrow(/confirm sRGB/);
    }
    for (const description of [both, avc.full, avc.screen.subarray(0,12), new Uint8Array([1,2,3])]) {
      expect(() => checkedVideoConfig({...screen,description}, 'srgb')).toThrow(/AVC/);
      expect(() => checkedVideoConfig({...video,description})).toThrow(/AVC/);
    }
  });

  it('rejects an empty or missing codec before inheriting decoder metadata', () => {
    for (const config of [{}, {codec:''}]) {
      expect(() => checkedVideoConfig(config as VideoDecoderConfig)).toThrow(/codec/);
    }
  });

  it('inherits verified headers on dimension changes, never across codecs or a new SPS', () => {
    const config = {codec:'avc1.64001f', colorSpace:videoColorSpace('srgb'), description:avc.screen};
    const verified = checkedVideoConfig(config,'srgb');
    const partial = {codec:config.codec, codedWidth:1280};
    expect(checkedVideoConfig(partial,'srgb',verified)).toEqual({...config, ...partial});
    expect(() => checkedVideoConfig({...partial,codec:'avc1.42001f'},'srgb',verified)).toThrow(/confirm sRGB/);
    expect(() => checkedVideoConfig({...partial,description:avc.video},'srgb',verified)).toThrow(/confirm sRGB/);
    expect(() => checkedVideoConfig({...partial,colorSpace:BT709},'srgb',verified)).toThrow(/confirm sRGB/);
    expect(() => checkedVideoConfig({...config,description:avc.video},'srgb',verified)).toThrow(/confirm sRGB/);
  });

  it.each([true,false])('tries the next encoder on a conflicting SPS (software matches = %s)', async supported => {
    const trial = {...output, width:16, height:16, videoTransfer:'srgb' as const};
    const canvas = {width:16, height:16, getContext:()=>({ getImageData:()=>({data:new Uint8ClampedArray(16*16*4)}) })};
    vi.stubGlobal('VideoFrame', class { close() {} });
    vi.stubGlobal('VideoEncoder', class {
      static async isConfigSupported(config: VideoEncoderConfig) { return {supported:true,config}; }
      state = 'configured';
      config!: VideoEncoderConfig;
      constructor(readonly events: VideoEncoderInit) {}
      configure(c: VideoEncoderConfig) { this.config=c; }
      encode() {
        const description = supported && this.config.hardwareAcceleration === 'prefer-software' ? avc.screen : avc.video;
        this.events.output({type:'key'} as EncodedVideoChunk, {decoderConfig: {
          codec:this.config.codec, description, colorSpace:videoColorSpace('srgb'),
        }});
      }
      async flush() {}
      close() { this.state='closed'; }
    });
    try {
      const result = await probeH264(trial, {canvas: canvas as unknown as HTMLCanvasElement, render() {}});
      expect(result.ok).toBe(supported);
      expect(result.tried).toHaveLength(supported ? 1 : 4);
      expect(result.tried[0]?.reason).toMatch(/AVC header did not confirm sRGB/);
      if (result.ok) expect(result.path).toBe('sw');
      else expect(result.reason).toMatch(/Try BT.709/);
    } finally { vi.unstubAllGlobals(); }
  });

  it('rejects an invalid profile before allocating an export canvas', async () => {
    await expect(exportFastMp4({
      scene:{design:design(),outputWidth:output.width,outputHeight:output.height,loopSeconds:20,fps:output.fps},
      output:{...output,videoTransfer:'invalid' as never},
    })).rejects.toThrow(/Unsupported video transfer/);
  });

  it('does not reuse a hardware trial for a different transfer', () => {
    const probe = {ok:true, codec:'avc1.640028', path:'hw', estimatedBytes:1, estimatedSeconds:1, tried:[], msPerFrame:1,
      config:{codec:'avc1.640028',width:output.width,height:output.height,framerate:30,bitrate:output.bitrate}} as const;
    expect(matchesVideoProbe(probe,output)).toBe(true);
    expect(matchesVideoProbe(probe,{...output,videoTransfer:'srgb'})).toBe(false);
    expect(matchesVideoProbe({...probe,videoTransfer:'srgb'},{...output,videoTransfer:'srgb'})).toBe(true);
    expect(matchesVideoProbe({...probe,videoTransfer:'srgb'},output)).toBe(false);
  });

  it('keeps the transfer in MP4 recipes while preserving plain codes and older files',async()=>{
    const inputs = {design:design(),output,look,finish,palette};
    const legacy = buildRecipeV1(inputs);
    const screen = buildRecipeV1({...inputs,output:{...output,videoTransfer:'srgb'}});
    const still = buildRecipeV1({...inputs,output:{...output,videoTransfer:'srgb',format:'png'}});
    const video = buildRecipeV1({...inputs,output:{...output,videoTransfer:'bt709'}});
    expect(parseRecipeV1(canonicalRecipeJson(video)).output.videoTransfer).toBe('bt709');
    expect(screen.shareCode).toBe(legacy.shareCode);
    expect(parseRecipeV1(canonicalRecipeJson(screen)).output.videoTransfer).toBe('srgb');
    expect(await buildRightsReceiptText(screen,'test.mp4')).toContain('sRGB transfer');
    expect(legacy.output).not.toHaveProperty('videoTransfer');
    expect(still.output).not.toHaveProperty('videoTransfer');
    for (const videoTransfer of [null,'p3',1]) {
      expect(()=>parseRecipeV1({...screen,output:{...screen.output,videoTransfer}})).toThrow(/transfer/);
    }
    expect(()=>parseRecipeV1({...screen,output:{...screen.output,container:'png'}})).toThrow(/transfer/);
  });

  it('rejects odd or incomplete rasters',()=>{expect(()=>rgbaToBt709I420(new Uint8Array(12),3,1)).toThrow();expect(()=>rgbaToBt709I420(new Uint8Array(12),2,2)).toThrow();});
});

describe('accelerated MP4 exports', () => {
  const oddOutput = { ...output, width: 257, height: 180 };
  const scene = { design: createDefaultDesign(LOOKS[0]!), loopSeconds: output.loopSeconds,
    fps: output.fps, outputWidth: output.width, outputHeight: output.height };

  it('exports the readback and encoders with the limited-range BT.709 constants', () => {
    for (const api of [I420Readback, I420FrameUnsupported, exportFastMp4, exportRenderedMp4, exportMp4WithWorker]) {
      expect(api).toBeTypeOf('function');
    }
    expect(BT709).toEqual({ primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false });
    expect(Object.isFrozen(BT709)).toBe(true);
    expect(BT709_LUMA).toEqual([0.2126, 0.7152, 0.0722]);
    expect(BT709_CHROMA_DIVISORS).toEqual([1.8556, 1.5748]);
  });

  it.each([[0, 6], [258, 3], [257, 6], [258, 6.5]])('rejects %ix%i I420 before allocation', (width, height) => {
    const gl = new Proxy({} as WebGL2RenderingContext, {
      get() { throw new Error('Invalid dimensions reached WebGL allocation'); },
    });
    expect(() => new I420Readback(gl, width, height)).toThrow(/positive even dimensions/);
  });

  it('rejects odd dimensions for both accelerated entry points', async () => {
    await expect(exportFastMp4({ scene, output: oddOutput })).rejects.toThrow(/even dimensions/);
    const renderer = { get canvas(): OffscreenCanvas { throw new Error('Invalid dimensions reached canvas'); },
      render() {}, gl: {} as WebGL2RenderingContext, contextLost: false };
    await expect(exportRenderedMp4(renderer, { fps: output.fps, totalFrames: 2, config: {
      codec: 'avc1.64001e', width: oddOutput.width, height: oddOutput.height, bitrate: output.bitrate,
      framerate: 30, avc: { format: 'avc' },
    } })).rejects.toThrow(/even-sized AVC/);
  });

  it('falls back to the window and terminates an unsupported worker', async () => {
    const worker = { terminate: vi.fn(), postMessage: vi.fn(), onmessage: null as Worker['onmessage'] };
    const createWorker = vi.fn(() => {
      queueMicrotask(() => {
        Reflect.apply(worker.onmessage!, worker, [{ data: { type: 'ready', supported: false } }]);
      });
      return worker as unknown as Worker;
    });
    vi.stubGlobal('Worker', function Worker() {});
    try {
      await expect(exportMp4WithWorker({ scene, output: oddOutput }, createWorker)).rejects.toThrow(/even dimensions/);
      expect(createWorker).toHaveBeenCalledOnce();
      expect(worker.postMessage).not.toHaveBeenCalled();
      expect(worker.terminate).toHaveBeenCalledOnce();
    } finally { vi.unstubAllGlobals(); }
  });

  it('falls back when worker construction throws and honors pre-aborted jobs', async () => {
    const createWorker = vi.fn(() => { throw new Error('Worker blocked'); });
    vi.stubGlobal('Worker', function Worker() {});
    try {
      await expect(exportMp4WithWorker({ scene, output: oddOutput }, createWorker)).rejects.toThrow(/even dimensions/);
      expect(createWorker).toHaveBeenCalledOnce();
      const signal = AbortSignal.abort();
      await expect(exportMp4WithWorker({ scene, output, signal }, createWorker)).rejects.toBe(signal.reason);
      expect(createWorker).toHaveBeenCalledOnce();
    } finally { vi.unstubAllGlobals(); }
  });
});

describe('catalog and portable complexity', () => {
  it('preserves export headroom when auroras leave gradient search', () => {
    for (const [id, boost] of [[288, 1.2], [324, 1.25]] as const) {
      const sky = getLookById(id)!;
      expect(sky.tags).toContain('aurora');
      expect(sky.tags).not.toContain('gradient');
      expect(sky.bitrateBoost).toBe(boost);
    }
  });
  it('ships stable complete IDs, visually curated showcase looks, and advisory catalog tiers without rendering gates', () => {
    expect(ENGINE_VERSION).toBe('0.23.0');
    expect(LOOKS.map(l => l.id)).toEqual([
      ...Array.from({ length: 336 }, (_, i) => i + 1),
      ...Array.from({ length: 24 }, (_, i) => i + 371),
    ]);
    expect(getLookById(337)).toBeUndefined();
    for (const look of LOOKS) expect(getLookById(look.id)).toBe(look);
    expect(CURATED_LOOKS.length).toBe(360);
    expect(LOOKS.filter(look => look.archived)).toEqual([]);
    expect(CURATED_LOOKS.every(l => !l.archived)).toBe(true);
    expect(CURATED_LOOKS.filter(l => l.featured).length).toBe(106);
    expect(PALETTES.map(p => p.id)).toEqual(Array.from({length:128},(_,i)=>i+1));
    expect(FINISHES.map(f => f.id)).toEqual(Array.from({length:10},(_,i)=>i));
    expect(new Set([...LOOKS, ...PALETTES].map(item => item.slug)).size).toBe(LOOKS.length + PALETTES.length);
    expect(new Set(FINISHES.map(finish => finish.slug)).size).toBe(FINISHES.length);
    for (const l of LOOKS) expect(l.tier).toBe(l.id <= 12 ? 'free' : 'supporter');
    for (const p of PALETTES) { expect(p.tags?.length).toBeGreaterThan(0); expect(p.tier).toBe(p.id <= 12 ? 'free' : 'supporter'); }
  });
  it('starts new optical studies with editable lens settings and restores them exactly from WF1', () => {
    const finished = LOOKS.filter(l => l.defaultFinishId !== 0);
    expect(finished.map(l => l.id)).toEqual([373,375,377,378,379,383]);
    for (const look of finished) {
      const design = createDefaultDesign(look);
      const finish = FINISHES.find(f => f.id === design.finishId)!;
      expect(design.finishParams).toHaveLength(finish.params.length);
      const code = encodeFrameCode(design, look, finish);
      expect(decodeFrameCode(code, { looks: LOOKS, palettes: PALETTES, finishes: FINISHES }))
        .toEqual({ ok: true, design });
      design.finishParams[0] = 0;
      expect(createDefaultDesign(look).finishParams[0]).toBeGreaterThan(0);
    }
  });
  it('pins Look, Finish and preset revisions and the existing Arena controls', () => {
    const v1 = new Set([371,372,374,387,388,389,390,391,392,393,394]);
    const v3 = new Set([
      2,9,13,15,16,17,20,24,25,35,36,37,39,40,41,42,43,44,45,47,48,49,51,52,56,57,58,60,61,63,64,
      65,66,67,70,76,80,82,84,85,86,88,90,93,94,96,98,99,109,113,126,134,135,136,138,139,152,153,
      154,155,156,157,158,161,162,163,165,166,167,169,172,173,174,176,177,178,179,180,181,182,184,
      185,192,194,201,202,203,204,205,206,209,210,212,214,216,217,219,220,228,229,230,232,233,234,
      235,236,240,241,242,243,244,245,246,247,248,249,250,252,254,255,256,259,260,261,262,264,266,
      267,268,269,270,271,274,275,281,283,284,285,286,287,289,290,291,293,294,304,311,314,316,319,
      321,323,328,330,331,376,377,380,382,
    ]);
    const v4 = new Set([
      1,3,4,5,8,11,12,14,18,19,21,22,23,26,27,28,29,30,31,32,33,34,38,46,53,54,55,59,62,68,69,71,
      72,74,75,77,78,79,81,83,87,91,92,95,97,100,101,102,104,105,106,108,111,112,114,115,116,121,
      122,123,124,125,127,128,129,130,131,132,133,137,140,141,142,143,144,145,146,147,148,149,150,
      151,159,160,164,168,170,171,175,183,191,193,195,196,197,198,200,207,208,213,218,222,224,225,
      226,227,231,238,239,251,253,257,258,263,265,272,273,277,278,279,280,282,288,292,295,297,298,
      299,300,307,308,309,313,315,317,318,320,322,324,332,333,335,
    ]);
    const v5 = new Set([
      6,7,10,50,73,103,107,120,187,199,211,215,221,223,237,276,296,301,302,303,305,306,310,312,
      327,329,334,336,
    ]);
    const v6 = new Set([117,118,186,188,189,326]);
    const v7 = new Set([110,119,190,325]);
    for (const { id, version } of LOOKS) {
      expect(version, String(id)).toBe(
        v7.has(id) ? 7 : v6.has(id) ? 6 : v5.has(id) ? 5 : v4.has(id) ? 4 : v3.has(id) ? 3 : v1.has(id) ? 1 : 2,
      );
    }
    expect(FINISHES.map(f => f.version)).toEqual([1,1,1,2,1,1,3,2,1,1]);
    expect(getLookById(329)!.params.map(p => p.key)).toEqual(['sweep','beamWidth','hazeDensity','washGlow']);
    const third = [
      2,3,9,10,13,15,16,17,24,25,35,36,38,45,109,111,114,126,134,136,139,141,142,144,148,151,156,
      157,173,182,185,196,197,198,200,201,217,224,241,253,261,300,314,316,
    ];
    const fourth = [
      1,4,5,7,8,11,18,19,23,26,27,28,29,30,31,33,101,102,108,121,124,128,129,130,131,132,137,159,
      164,168,171,175,207,215,223,238,257,273,292,307,308,309,313,322,332,389,390,391,392,393,394,
    ];
    const fifth = [
      12,34,103,117,118,186,188,189,211,221,276,301,302,303,305,310,318,327,329,387,388,
    ];
    const sixth = [119,190];
    for (const p of CURATED_PRESETS.slice(0, 116)) {
      expect(p.revision, p.recipeId).toBe(
        sixth.includes(p.lookId) ? 6 : fifth.includes(p.lookId) ? 5
          : fourth.includes(p.lookId) ? 4 : third.includes(p.lookId) ? 3 : 2,
      );
    }
  });

  it('preserves WF1 bytes for all 3,360 legacy combinations and all 116 original Sunday designs', () => {
    // Snapshots of the 0.6.4 package. Round trips alone would miss a change to both encoder and decoder.
    const fingerprint = (values: string[]) => createHash('sha256').update(values.join('\n')).digest('hex');
    // Since 0.14 new designs start with the lighting palette selected
    // for each revised scene. Existing WF1 codes store their palette.
    const oldPalette = new Map([
      [19,20], [26,25], [27,28], [31,30], [53,37], [54,26], [55,36], [59,43],
      [68,45], [87,27], [91,28], [95,37], [100,45], [173,60], [183,49], [201,58],
      [202,48], [204,58], [208,48], [217,58], [218,48], [220,34],
    ]);
    const designs = LOOKS.slice(0, 336).flatMap(look => FINISHES.map(finish =>
      encodeFrameCode({
        ...createDefaultDesign(look), paletteId: oldPalette.get(look.id) ?? look.defaultPaletteId,
        finishId: finish.id, finishParams: finish.params.map(p => p.defaultQuant),
      }, look, finish)));
    expect(fingerprint(designs)).toBe('785f23efe224214844dea1bcbb23685b809bdfdde011bd205612419de2dc5b44');
    // Two lyric grades and a lens finish changed in 0.11. Copper Stage
    // Flare gained a lighter grade in 0.14. Keep the old links exact.
    const earlier = new Map([
      ['copper-stage-flare', 'WF1-300C-KET0-WS6G-0KR1-05W0-42C0-G208-1G00-0000-20R1-J2ZC-A'],
      ['living-water-at-night', 'WF1-380B-SET0-WS6G-0NR4-GYG7-MVG1-05C0-42C0-G208-1G00-0000-20R1-E3D6-Y'],
      ['the-tide-at-prayer', 'WF1-300E-XET0-WS6G-0NR1-0500-42C0-G208-1G00-0000-20R1-A2AP-T'],
      ['songs-in-the-night', 'WF1-300B-ZET0-WS6G-CX81-05C0-42CB-G208-1100-0000-20R1-JRJG-6'],
    ]);
    for (const [id, code] of earlier) {
      const current = CURATED_PRESETS.find(p => p.recipeId === id)!;
      const old = decodeFrameCode(code, { looks: LOOKS, palettes: PALETTES, finishes: FINISHES });
      assert(old.ok, id);
      expect(old.design.lookId).toBe(current.lookId);
      expect(old.design).not.toEqual(current.design);
      expect(encodeFrameCode(old.design, getLookById(current.lookId)!, FINISHES[old.design.finishId]!)).toBe(code);
    }
    // Before 0.15 these presets used different Looks. Preserve the
    // original bytes and check both ends of each change of subject.
    const scenes = new Map<string, [number, number, string]>([
      ['bethlehem-night', [14, 387, 'WF1-3000-XET0-WS6G-C381-05G0-42C0-G208-1G00-0000-32AM']],
      ['empty-tomb', [32, 388, 'WF1-3002-1ET0-WS6G-C181-05G0-42C0-G208-1G00-0000-3C5A']],
      ['cross-and-silence', [10, 389, 'WF1-3000-NET0-WS6G-G481-0500-42C0-G208-1G00-0000-20R1-63YS-6']],
      ['at-the-table', [8, 390, 'WF1-3000-HET0-WS6G-J501-0500-42C0-G208-1G00-0000-20R1-80SR-P']],
      ['word-and-light', [25, 391, 'WF1-3001-KET0-WS6G-0701-0500-42C0-G208-1G00-0000-20R1-83XS-A']],
      ['quiet-ashes', [24, 392, 'WF1-3001-HET0-WS6G-01R1-0500-42C0-G208-1G00-0000-20R1-62RY-6']],
      ['garden-prayer', [18, 393, 'WF1-3001-5ET0-WS6G-0401-0500-42C0-G208-1G00-0000-20R1-805P-2']],
      ['wilderness-word', [23, 394, 'WF1-3001-FET0-WS6G-05R1-0500-42C0-G208-1G00-0000-20R1-808B-P']],
    ]);
    for (const [id, [from, to, code]] of scenes) {
      const current = CURATED_PRESETS.find(p => p.recipeId === id)!;
      const old = decodeFrameCode(code, { looks: LOOKS, palettes: PALETTES, finishes: FINISHES });
      assert(old.ok, id);
      expect(old.design.lookId).toBe(from);
      expect(current.lookId).toBe(to);
      expect(encodeFrameCode(old.design, getLookById(from)!, FINISHES[old.design.finishId]!)).toBe(code);
    }
    const presets = CURATED_PRESETS.slice(0, 116);
    const current = presets.map(p => scenes.get(p.recipeId)?.[2]
      ?? encodeFrameCode(p.design, getLookById(p.lookId)!, FINISHES[p.finishId]!));
    const previous = presets.map((p, i) => p.recipeId + '=' +
      (p.recipeId === 'copper-stage-flare' ? earlier.get(p.recipeId) : current[i]));
    expect(fingerprint(previous))
      .toBe('932b9e9f8bb26b08a4d484d703f0b497a2fcfe5e348d7f7c21b9ecf834ba5ab3');
    const recipes = presets.map((p, i) => p.recipeId + '=' + (earlier.get(p.recipeId) ?? current[i]));
    expect(fingerprint(recipes)).toBe('485bbbde47033d6e0ce794d16bfd92dcd09f4ee1337e48693b5e8a08cfb1fe8a');
  });
  it('keeps the first edition of the motion studies editable independently of their new presets', () => {
    // Actual Frame Codes from 0.9.0. These all used the Look's stock composition.
    const original = [
      ['signals-in-the-dark', 'WF1-300Q-NET0-WS6G-6YR2-168R-1040-CG00-0001-0C0S-TCJP'],
      ['folds-of-grace', 'WF1-300R-3ET0-WS6G-0Y81-0580-42C0-GP08-12G0-0000-20R1-DRFW-6'],
      ['new-creation', 'WF1-300Q-ZET0-WS6G-CZR1-05J0-42C9-G208-0ZG0-0000-20R1-GATY-P'],
      ['river-of-life', 'WF1-300Q-7ET0-WS6G-6W81-05J0-42CK-G208-0ZG0-0000-3ZPS'],
      ['into-the-grove', 'WF1-300Q-XET0-WS6G-EZG1-0560-42CA-G208-1100-0000-20R1-HR77-A'],
      ['morning-by-morning', 'WF1-300R-1ET0-WS6G-0YG1-0540-42C0-GY08-11G0-0000-20R1-ESHM-0'],
      ['rings-of-light', 'WF1-300Q-QET0-WS6G-6WG1-064G-42C0-G1VR-14G0-0000-20R1-HXRA-P'],
      ['quiet-promises', 'WF1-300Q-VET0-WS6G-0Z81-0580-42C0-G208-0VH4-0000-20R1-DRRQ-J'],
      ['through-the-glass', 'WF1-300Q-BET0-WS6G-0Y01-05C0-42CJ-G208-0TG0-0000-20R1-MCKS-A'],
      ['under-one-sky', 'WF1-300Q-FET0-WS6G-6Y81-05C0-42CA-G208-0SG0-0000-20R1-KR8H-6'],
      ['electric-praise', 'WF1-300R-5ET0-WS6G-1001-05Z0-42C0-G25R-15R0-0000-20R1-G8AZ-M'],
      ['golden-thread', 'WF1-300Q-DET0-WS6G-0X01-05CG-42CH-G208-0V00-0000-20R1-D0YD-E'],
      ['on-the-third-day', 'WF1-300Q-HET0-WS6G-0WR1-05E0-42C7-G208-0Q00-0000-20R1-H92A-2'],
      ['living-colour', 'WF1-300Q-9ET0-WS6G-0WG1-05J0-42C0-GT08-0T00-0000-20R1-MSGS-W'],
      ['peace-be-still', 'WF1-300Q-SET0-WS6G-0Z01-0580-42C0-G208-PXR0-0000-20R1-H6TB-8'],
      ['here-in-this-place', 'WF1-300Q-KET0-WS6G-6WG1-05H0-42C8-G208-0ZR0-0000-20R1-JP80-6'],
    ] as const;
    const catalog = { looks: LOOKS, finishes: FINISHES, palettes: PALETTES };
    const palettes = new Set<number>();
    for (const [id, code] of original) {
      const current = CURATED_PRESETS.find(p => p.recipeId === id)!;
      palettes.add(current.paletteId);
      const motion = getLookById(current.lookId)!;
      const old = decodeFrameCode(code, catalog);
      assert(old.ok, id);
      expect(old.design.lookId).toBe(current.lookId);
      expect(old.design.lookParams).toEqual(createDefaultDesign(motion).lookParams);
      expect(encodeFrameCode(old.design, motion, FINISHES[old.design.finishId]!)).toBe(code);
      expect(current.revision, id).toBe(
        [376, 377, 380, 382, 383].includes(current.lookId) ? 4
          : [72, 191, 225, 239, 263, 373, 375, 378, 379, 381, 384, 385, 386].includes(current.lookId) ? 3 : 2,
      );
      expect(current.design.lookParams, id).not.toEqual(old.design.lookParams);
    }
    expect(palettes).toEqual(new Set(LIGHTING_PALETTES.map(p => p.id)));
  });
  it('exports the catalog waves from the package entry point', () => {
    const waves = [WAVE_SACRED_LIGHT_LOOKS, WAVE_ARCHITECTURAL_KINETIC_LOOKS, WAVE_ELEMENTS_NATURE_LOOKS,
      WAVE_TACTILE_GRAPHIC_LOOKS, WAVE_GRADIENTS_GLITTER_MOUNTAINS_LOOKS, WAVE_BOLD_ARC_A_LOOKS, WAVE_BOLD_ARC_B_LOOKS,
      WAVE_STAINED_GLASS_LOOKS, WAVE_VIBRANT_GRADIENTS_LOOKS, WAVE_COMPLEX_GEOMETRY_LOOKS, WAVE_NATURE_FESTIVE_LOOKS,
      WAVE_MODERN_STAGE_LOOKS, WAVE_SEASONAL_KINETIC_LOOKS, WAVE_STAGE_PRISM_LOOKS, WAVE_SIGNATURE_280_LOOKS,
      WAVE_MILESTONE_300_LOOKS, WAVE_BLURRY_MESH_GRADIENTS, WAVE_NEON_OPTICAL_GLASS, WAVE_NEON_FLUID_SILK,
      WAVE_NEON_MODERN_STAGE, MOTION_STUDIES, SEASONAL_SCENES];
    expect(waves.map(wave => wave.length)).toEqual([16, 16, 16, 16, 20, 10, 10, 15, 15, 15, 15, 20, 20, 20, 20, 20, 12, 8, 8, 8, 16, 8]);
    expect(waves.flat().map(look => look.id)).toEqual(LOOKS.slice(36).map(look => look.id));
    expect(WAVE_HIGH_CONTRAST_PALETTES.map(palette => palette.id)).toEqual(PALETTES.slice(48, 60).map(palette => palette.id));
    expect(WAVE_MULTIHUE_PALETTES.map(palette => palette.id)).toEqual(PALETTES.slice(60, 72).map(palette => palette.id));
    const paletteWaves = [WAVE_STAGE_VIBRANT_PALETTES, WAVE_PALETTES_96, WAVE_PALETTES_100, WAVE_FULLCOLOR_MESH_PALETTES, LIGHTING_PALETTES];
    expect(paletteWaves.map(wave => wave.length)).toEqual([12, 12, 4, 12, 16]);
    expect(paletteWaves.flat().map(palette => palette.id)).toEqual(PALETTES.slice(72).map(palette => palette.id));
    for (const palette of PALETTES.slice(72)) {
      expect(palette.provenance.license).toBe('CC0-1.0');
      if (palette.id <= 112) expect(palette.tags).toEqual(expect.arrayContaining(['vibrant', 'multicolor']));
      else expect(palette.tags!.length).toBeGreaterThanOrEqual(3);
    }
  });
  it('ships 140 distinct authored Sunday recipes with all references and share codes valid', () => {
    expect(CURATED_PRESETS).toHaveLength(140);
    expect(new Set(CURATED_PRESETS.map(p=>p.recipeId)).size).toBe(140);
    expect(new Set(CURATED_PRESETS.map(p=>p.category)).size).toBe(7);
    expect(CURATED_PRESETS.slice(36, 48).map(p => p.paletteId).sort((a, b) => a - b)).toEqual(PALETTES.slice(48, 60).map(p => p.id));
    const arcPresets = CURATED_PRESETS.slice(48, 60);
    expect(arcPresets.map(p => p.paletteId).sort((a, b) => a - b)).toEqual(PALETTES.slice(60, 72).map(p => p.id));
    expect(new Set(arcPresets.map(p => p.lookId)).size).toBe(12);
    expect(arcPresets.every(p => p.lookId >= 121 && p.lookId <= 140)).toBe(true);
    const releasePresets = CURATED_PRESETS.slice(60, 116);
    expect(new Set(releasePresets.map(preset => preset.lookId)).size).toBe(56);
    expect(releasePresets.every(preset => preset.lookId >= 141)).toBe(true);
    expect(releasePresets.map(preset => preset.paletteId)).toEqual(expect.arrayContaining(PALETTES.slice(72, 112).map(palette => palette.id)));
    expect(releasePresets.find(preset => preset.recipeId === 'tricentennial-crown')).toMatchObject({
      title: 'Tricentennial Crown', lookId: 300, paletteId: 100,
    });
    expect(LOOKS[299]!.name).toBe('Tricentennial Crown');
    expect(PALETTES[99]!.name).toBe('Centennial Prism');
    expect(PALETTES[111]!.name).toBe('Sanctuary Prism Full');
    const studies = CURATED_PRESETS.slice(116);
    expect(new Set(studies.map(p => p.lookId)).size).toBe(24);
    expect(studies.map(p => p.lookId)).toEqual(expect.arrayContaining(MOTION_STUDIES.map(l => l.id)));
    expect(new Set(studies.map(p => p.paletteId))).toEqual(new Set(LIGHTING_PALETTES.map(p => p.id)));
    for (const palette of LIGHTING_PALETTES) {
      expect(evaluatePaletteWarnings(palette.stops), palette.name).toEqual([]);
    }
    expect(studies.map(p => p.revision)).toEqual([
      3,3,1,2,3,3,3,2,3,3,4,2,4,3,3,3,3,3,3,2,4,2,4,4,
    ]);
    expect(studies.every(p => p.design.grade.cameraSafe)).toBe(true);
    for (const p of CURATED_PRESETS) {
      expect(getLookById(p.lookId)?.archived).toBe(false);
      const l=LOOKS.find(l=>l.id===p.lookId)!, f=FINISHES.find(f=>f.id===p.finishId)!;
      expect(l.version).toBe(p.lookVersion); expect(f.version).toBe(p.finishVersion);
      expect(PALETTES.some(v=>v.id===p.paletteId)).toBe(true);
      const decoded=decodeFrameCode(encodeFrameCode(structuredClone(p.design),l,f),{looks:LOOKS,finishes:FINISHES,palettes:PALETTES});
      expect(decoded).toEqual({ok:true,design:p.design});
    }
  });
  it('decodes a pre-v0.2 default Lantern code unchanged', () => {
    const result=decodeFrameCode('WF1-2000-3ET0-WS6G-009P-4M',{looks:LOOKS,finishes:FINISHES,palettes:PALETTES});
    expect(result).toEqual({ok:true,design:createDefaultDesign(LOOKS[0]!)});
    expect(encodeFrameCode(createDefaultDesign(LOOKS[0]!),LOOKS[0]!,FINISHES[0]!)).toBe('WF1-2000-3ET0-WS6G-009P-4M');
  });
  it('keeps baseline bytes unchanged when complexity is omitted and round-trips all 256 exact values', () => {
    const d=design(), legacy={...d}; delete legacy.complexity;
    const baseline=encodeFrameCode(d,look,finish);
    expect(encodeFrameCode(legacy,look,finish)).toBe(baseline);
    expect(decodeFrameCode(baseline,lookup)).toEqual({ok:true,design:d});
    for(let complexity=0;complexity<256;complexity++) {
      const state={...d,complexity};
      expect(decodeFrameCode(encodeFrameCode(state,look,finish),lookup)).toEqual({ok:true,design:state});
    }
    for(const complexity of [-1,256,NaN,Infinity,1.5]) expect(()=>encodeFrameCode({...d,complexity},look,finish)).toThrow(/design/);
  });
  it('preserves complexity in RecipeV1 and defaults omitted legacy motion complexity without mutating input', () => {
    for(const complexity of [0,128,255]) {
      const recipe=buildRecipeV1({design:{...design(),complexity},output,look,finish,palette});
      expect(parseRecipeV1(canonicalRecipeJson(recipe)).design.motion.complexity).toBe(complexity);
    }
    const recipe=buildRecipeV1({design:design(),output,look,finish,palette});
    const legacy={...recipe,design:{...recipe.design,motion:{speed:128}}};
    expect(parseRecipeV1(legacy).design.motion.complexity).toBe(128);
    expect(legacy.design.motion).toEqual({speed:128});
  });
  it.each([undefined,NaN,Infinity,-Infinity,null,'20',0,-1])('rejects malformed exactDurationSec %s', exactDurationSec => {
    const recipe=buildRecipeV1({design:design(),output,look,finish,palette});
    expect(()=>parseRecipeV1({...recipe,output:{...recipe.output,exactDurationSec}})).toThrow(/duration/);
  });
  it('rejects missing and invalid numeric output and design fields', () => {
    const recipe=buildRecipeV1({design:design(),output,look,finish,palette});
    for(const field of ['width','height','frames','bitrate']) for(const value of [undefined,NaN,Infinity,-1,'10',null]) {
      expect(()=>parseRecipeV1({...recipe,output:{...recipe.output,[field]:value}})).toThrow();
    }
    for(const complexity of [NaN,Infinity,-1,256,0.1,null,'128']) {
      expect(()=>parseRecipeV1({...recipe,design:{...recipe.design,motion:{speed:128,complexity}}})).toThrow(/complexity/);
    }
  });
  it('persists independent overlays with an optical finish and verifies them in recipes', () => {
    for (const { id } of OVERLAYS) {
      const d = design();
      d.grade.overlay = { ...defaultOverlay(id), amount: 0, scale: 255, edges: 42, motion: 199 };
      d.grade.backgroundMix = 100;
      d.grade.backgroundColor = '#031410';
      const code = encodeFrameCode(d, look, finish);
      expect(decodeFrameCode(code, lookup)).toEqual({ ok: true, design: d });
      const recipe = buildRecipeV1({ design: d, output, look, finish, palette });
      expect(parseRecipeV1(canonicalRecipeJson(recipe)).design.grade).toEqual(d.grade);
      recipe.design.grade.overlay!.scale = 27;
      expect(d.grade.overlay.scale).toBe(255);
      expect(() => parseRecipeV1(recipe)).toThrow(/share code does not match/);
      for (const invalid of [{ id: 0 }, { id: 7 }, { motion: -1 }, { scale: 256 }, { edges: 1.5 }, { amount: NaN }]) {
        Object.assign(d.grade.overlay, defaultOverlay(id), invalid);
        expect(() => encodeFrameCode(d, look, finish)).toThrow(/overlay/);
      }
    }
  });
  it('round-trips optional background fill color and mix via Frame Code TLV 4 without altering baseline codes', () => {
    const base = design();
    const baselineCode = encodeFrameCode(base, look, finish);
    const zeroMix = design();
    zeroMix.grade.backgroundColor = '#1B1045';
    zeroMix.grade.backgroundMix = 0;
    expect(encodeFrameCode(zeroMix, look, finish)).toBe(baselineCode);

    const tinted = design();
    tinted.grade.backgroundColor = '#1B1045';
    tinted.grade.backgroundMix = 192;
    const tintedCode = encodeFrameCode(tinted, look, finish);
    expect(tintedCode).not.toBe(baselineCode);
    expect(decodeFrameCode(tintedCode, lookup)).toEqual({ ok: true, design: tinted });

    const recipe = buildRecipeV1({ design: tinted, output, look, finish, palette });
    expect(parseRecipeV1(canonicalRecipeJson(recipe)).design.grade.backgroundColor).toBe('#1B1045');
    expect(parseRecipeV1(canonicalRecipeJson(recipe)).design.grade.backgroundMix).toBe(192);
    expect(() => parseRecipeV1({ ...recipe, design: { ...recipe.design, grade: { ...recipe.design.grade, backgroundColor: '#112233' } } })).toThrow(/share code does not match/);
    expect(() => encodeFrameCode({ ...tinted, grade: { ...tinted.grade, backgroundColor: 'not-hex' as any } }, look, finish)).toThrow(/backgroundColor/);
    expect(() => encodeFrameCode({ ...tinted, grade: { ...tinted.grade, backgroundMix: 256 } }, look, finish)).toThrow(/backgroundMix/);
  });
});
