// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import type { FinishManifest, LookManifest, OutputSpec, PaletteManifest } from '../src/types.js';
import { LOOKS } from '../src/looks/index.js';
import { FINISHES } from '../src/finishes/index.js';
import { PALETTES } from '../src/palettes/index.js';
import { RATIONAL_FPS_MAP } from '../src/types.js';
import { avcCodecString } from '../src/export/h264.js';
import { rgbaToBt709I420 } from '../src/export/color.js';
import { computeTotalFrames, computeExactDuration, frameTimestampUs, seedToVec4, createDefaultDesign, computeLoopMetrics } from '../src/loop/index.js';
import { buildRecipeV1, parseRecipeV1, canonicalRecipeJson, buildRightsReceiptText, crc16Ccitt, encodeFrameCode, decodeFrameCode } from '../src/code/index.js';
const provenance={author:'Beam Networks',license:'Apache-2.0',origin:'original'} as const;
const look:LookManifest={id:1,slug:'test',name:'Test',family:'haze',version:1,composition:'field',channels:['E','W','O'],nativeRate:0.2,nativeWinding:1,nativeOsc:1,breatheThreshold:0.5,boilThreshold:4,bitrateBoost:1.2,defaultPaletteId:1,defaultFinishId:0,params:[{key:'scale',label:'Scale',min:0,max:1,defaultQuant:128,primary:true}],fragmentSource:'vec3 renderLook(vec2 uv,vec2 fragNorm){return samplePalette(0.5);}',provenance,tags:[]};
const finish:FinishManifest={id:0,slug:'none',name:'None',version:1,usesBloom:false,params:[{key:'strength',label:'Strength',min:0,max:1,defaultQuant:100,primary:true}],fragmentSource:'vec3 applyFinish(sampler2D tex,vec2 fragNorm,vec2 uv){return texture(tex,fragNorm).rgb;}',provenance};
const palette:PaletteManifest={id:1,slug:'test',name:'Test',stops:['#001122','#334455','#667788','#99AABB'],seasonalTags:[],provenance};
const lookup={looks:[look],finishes:[finish],palettes:[palette]};
function design(){const d=createDefaultDesign(look);d.finishParams=[100];return d;}
const output:OutputSpec={width:1920,height:1080,loopSeconds:20,fps:RATIONAL_FPS_MAP['30'],bitrate:16_000_000,format:'mp4'};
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
  it.each(Object.values(RATIONAL_FPS_MAP))('uses discrete frames for $label',fps=>{
    const frames=computeTotalFrames(20,fps);expect(frames).toBe(20*Math.round(fps.num/fps.den));expect(computeExactDuration(frames,fps)).toBe(frames*fps.den/fps.num);
    for(const k of [0,1,2,599,180000,1_000_000])expect(frameTimestampUs(k,fps)).toBe(Math.round(k*1e6*fps.den/fps.num));
  });
  it('has no accumulated NTSC drift',()=>{for(const label of ['29.97','59.94'] as const){const fps=RATIONAL_FPS_MAP[label];let sum=0;for(let k=0;k<100000;k++)sum+=frameTimestampUs(k+1,fps)-frameTimestampUs(k,fps);expect(sum).toBe(frameTimestampUs(100000,fps));}expect(computeExactDuration(600,RATIONAL_FPS_MAP['29.97'])).toBe(20.02);});
  it('derives deterministic bounded float32 seed vectors',()=>{for(let s=0;s<10000;s++){const v=seedToVec4(s);expect(v).toEqual(seedToVec4(s));for(const n of v){expect(n).toBeGreaterThanOrEqual(0);expect(n).toBeLessThan(64);expect(Math.fround(n)).toBe(n);}}expect(seedToVec4(0)).not.toEqual(seedToVec4(1));expect(seedToVec4(-1)).toEqual(seedToVec4(0xffffffff));});
  it('computes radius, integer winding, snap, hints and exact freeze',()=>{
    const m=computeLoopMetrics(look,128,20,RATIONAL_FPS_MAP['29.97']);expect(m.torusRadius).toBeCloseTo(0.2*20.02/(2*Math.PI));expect(m.winding).toBe(1);expect(m.oscHarmonic).toBe(1);expect(m.snappedSpeedMul).toBeCloseTo(20/20.02);
    const frozen=computeLoopMetrics(look,0,20,output.fps);expect([frozen.torusRadius,frozen.winding,frozen.oscHarmonic]).toEqual([0,0,0]);expect(frozen.hint).toBe('none');
    expect(computeLoopMetrics(look,1,10,output.fps).hint).toBe('breathe');expect(computeLoopMetrics(look,255,120,output.fps).hint).toBe('boil');
  });
});
describe('Frame Code and canonical recipes',()=>{
  it('round-trips every shipping Look with every Finish',()=>{
    const registry={looks:LOOKS,finishes:FINISHES,palettes:PALETTES};
    for(const look of LOOKS)for(const finish of FINISHES){
      const d=createDefaultDesign(look);d.finishId=finish.id;d.finishParams=finish.params.map(p=>p.defaultQuant);
      const code=encodeFrameCode(d,look,finish);expect(decodeFrameCode(code,registry)).toEqual({ok:true,design:d});
      const changed={...d,lookParams:d.lookParams.map(q=>(q+17)%256),finishParams:d.finishParams.map(q=>(q+31)%256)};
      expect(decodeFrameCode(encodeFrameCode(changed,look,finish),registry)).toEqual({ok:true,design:changed});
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
  it('hashes exactly the downloaded recipe bytes and states persistent output rights',async()=>{const recipe=buildRecipeV1({design:design(),output,look,finish,palette,createdAt:'2026-12-10T23:41:07Z'}),json=canonicalRecipeJson(recipe);const text=await buildRightsReceiptText(recipe,'test.mp4',json);const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))),b=>b.toString(16).padStart(2,'0')).join('');for(const expected of ['WORSHIP FRAMES RIGHTS RECEIPT','Apache-2.0','CC0-1.0','worshipframes-output-grant-1.0','locally in your browser. Nothing was uploaded.','No credit required.',`sha256:${digest}`,'600 frames','test.recipe.json'])expect(text).toContain(expected);});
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
  it('rejects odd or incomplete rasters',()=>{expect(()=>rgbaToBt709I420(new Uint8Array(12),3,1)).toThrow();expect(()=>rgbaToBt709I420(new Uint8Array(12),2,2)).toThrow();});
});
