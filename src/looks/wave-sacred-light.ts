// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

/**
 * Sacred light studies, IDs 37-52: volumetric rays, glass, caustics and
 * celestial light. The candlelit nave includes a locally relit still.
 */

import { stillLife } from './still-life.js';
import { HOUSE_AIR } from './house-lights.js';
import { CLOISTER_GARDEN, LANCET_SHADOWS } from './west-wall.js';
import { SPOTLIGHT_MOTES } from './follow-spot.js';
import { CLERESTORY } from './clerestory.js';
import { BAPTISM } from './font.js';
import { ALTAR_BRASS } from './brass.js';
import { KIRK } from './kirk.js';
import { CLOUD_SHADOWS, SUNBREAK } from './cloudbreak.js';
import { SHOCK_FRONT, SHOCK_LIGHT } from './veil.js';
import { THURIBLE, THURIBLE_AIR } from './incense.js';
import { RAIN_SQUALL, RAINBOW } from './moorbow.js';
import { NIGHT_NAVE } from './architecture.js';
import { GLASS, STUDIO_LIGHT } from './glass.js';
import { ORBITAL_AIR } from './orbital-optics.js';
import { ECLIPSE } from './totality.js';
import { JUNIPER_TRACKS, JUNIPER_AIR } from './outcrop.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';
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

// 47 - Halo Rings.
const HALO_RINGS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float t=TAU*drift(),aa=0.67*opticalPixel();
    vec2 q=turn(0.16*sin(t+u_seed.x))*(p-vec2(0.0,0.067)+0.034*m);
    vec3 blue=gel(u_pal[1]),violet=gel(u_pal[2]),white=gel(u_pal[3]);
    float fog=stream(p*vec2(3.22,5.36)+u_seed.xy,vec2(0.91,0.25),drift()+0.22);
    vec3 c=u_pal[0]+blue*0.012*exp2(2.86*fog),shine=vec3(0);
    for(int i=0;i<6;i++){
      float k=float(i);
      float scale=0.16+0.11*k;
      float squash=u_p.y*(0.91+0.14*sin(t+1.26*k));
      vec2 v=q-vec2(0.034*cos(t+0.52*k),0.059*k-0.176);
      vec2 e=v/vec2(scale,scale*squash);
      // Correct ellipse distance along the projected normal. This keeps
      // the rim thickness constant on the tight curves at either end.
      float r=max(0.0001,length(e));
      float d=(r-1.0)*scale*r/max(r,length(e/vec2(1,squash)));
      float facing=clamp(0.5+0.5*dot(e/r,orbit(t+1.81*k)+vec2(0,1)),0.0,1.0);
      float flare=pow(facing,5.0);
      float glint=flare*flare*flare;
      float width=0.00162*u_p.z;
      float edge=bell(d/(width+aa))*width/(width+aa);
      vec3 lamp=mix(blue,violet,k*0.2);
      c+=lamp*(0.18+0.82*flare)*u_p.x*(edge+0.27*exp(-abs(d)*48.4));
      c+=white*0.27*exp(-abs(d)*121.1)*flare*u_p.x;
      shine+=mix(lamp,white,0.38+0.47*flare)*(0.083+1.93*glint)*edge*u_p.x;
    }
    c+=stars(p+0.036*m,15.91,1.38,t,u_complexity*0.61,0.36,white);
    float spread=smoothstep(0.53,1.61,u_resolution.x/u_resolution.y);
    return 0.72*exposeLight(c,fn)+shine*(0.56+0.44*spread);
  }
`;

// 52 - Diamond Shimmer. A faceted crystal wall catching slow glints.
const DIAMOND_SHIMMER_SOURCE = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn),m=reach()*orbit(t);
    vec2 q=turn(0.78)*(p+0.048*m);
    vec2 g=q/(u_p.y*(1.56-0.61*u_complexity));
    vec2 cell=floor(g);
    vec2 rand=hash22(cell+u_seed.xy);
    vec2 f=fract(g)-0.5;
    float axis=step(abs(f.y),abs(f.x));
    float edge=max(abs(f.x),abs(f.y));
    vec2 slope=mix(vec2(0,sign(f.y)),vec2(sign(f.x),0),axis);
    vec2 ray=0.183*(rand-0.5)+0.24*slope*(0.56+0.44*sin(t+rand.y*TAU));
    vec3 light=splitRay(p+ray,slope*0.091*u_p.z);
    float key=0.43+0.41*cos(t+6.21*rand.y+dot(slope,vec2(1.62,0.37)));
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),rand.x);
    vec3 c=u_pal[0]+light*(0.21+0.66*key)+tint*(0.021+0.104*key);
    float rim=bell((edge-0.49)/(0.011+0.27/(u_p.y*u_resolution.y)));
    float glint=pow(0.5+0.5*cos(6.28*rand.x+t),19.0);
    c+=gel(u_pal[3])*(rim*0.113+spot(f*6.1)*glint*0.86)*key*u_p.x;
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

/** IDs 37..52 are permanent; array position is never serialized. */
export const WAVE_SACRED_LIGHT_LOOKS: readonly LookManifest[] = Object.freeze([
  stillLife({
    id: 37, slug: 'clerestory-god-rays', name: 'Clerestory Rays', family: 'haze',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.05, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.2,
    defaultPaletteId: 13, defaultFinishId: 0,
    params: [
      param('rayLight', 'Ray light', 0.3, 1.0, 0.7, true),
      param('fan', 'Fan width', 0.35, 1.1, 0.75, true, { unit: 'rad' }),
      param('source', 'Window position', -0.45, 0.45, -0.2, false),
      param('haze', 'Haze', 0, 1, 0.5, false),
    ],
    lightSource: HOUSE_AIR, fragmentSource: CLERESTORY, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['volumetric', 'god-rays', 'cathedral', 'worship'],
  }, 'highstone', 'architecture'),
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
  stillLife({
    id: 39, slug: 'font-caustics', name: 'Font Caustics', family: 'current',
    version: 2, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.06, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.18, boilThreshold: 1.5, bitrateBoost: 1.25,
    defaultPaletteId: 19, defaultFinishId: 0,
    params: [
      param('causticLight', 'Caustic light', 0.3, 1.0, 0.7, true),
      param('ripple', 'Ripple scale', 0.6, 2.0, 1.1, true),
      param('vault', 'Vault reflection', 0, 1, 0.5, false),
    ],
    fragmentSource: BAPTISM, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['baptism', 'water', 'caustics', 'cathedral'],
  }, 'baptism'),
  stillLife({
    id: 40, slug: 'spotlight-motes', name: 'Spotlight Motes', family: 'haze',
    version: 2, composition: 'columns', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.2,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('coneLight', 'Cone light', 0.2, 0.9, 0.55, true),
      param('moteGlow', 'Mote glow', 0.2, 1.0, 0.7, true),
      param('moteSize', 'Mote size', 0.6, 1.6, 1.0, false),
    ],
    lightSource: HOUSE_AIR, fragmentSource: SPOTLIGHT_MOTES, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['dust', 'spotlight', 'stage', 'gold'],
  }, 'galleria', 'stage'),
  stillLife({
    id: 41, slug: 'celestial-nebula', name: 'Celestial Nebula', family: 'haze',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.035, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.11, boilThreshold: 1.2, bitrateBoost: 1.25,
    defaultPaletteId: 46, defaultFinishId: 0,
    params: [
      param('cloudLight', 'Cloud light', 0.2, 1.0, 0.65, true),
      param('stars', 'Star density', 0, 1, 0.5, true),
      param('warp', 'Cloud warp', 0.2, 1.2, 0.7, false),
    ],
    lightSource: SHOCK_LIGHT, fragmentSource: SHOCK_FRONT, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['cosmos', 'creation', 'night', 'stars', 'space'],
  }, 'veil', 'celestial'),
  stillLife({
    id: 42, slug: 'eclipse-corona', name: 'Eclipse Corona', family: 'form',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('coronaLight', 'Corona light', 0.3, 1.0, 0.75, true),
      param('reach', 'Streamer reach', 0.4, 1.4, 0.9, true),
      param('discSize', 'Disc size', 0.08, 0.2, 0.13, false),
    ],
    lightSource: ORBITAL_AIR, fragmentSource: ECLIPSE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['celestial', 'eclipse', 'halo', 'good-friday', 'sun', 'moon'],
  }, 'totality', 'celestial'),
  stillLife({
    id: 43, slug: 'incense-ribbons', name: 'Incense Ribbons', family: 'current',
    version: 2, composition: 'columns', channels: ['E', 'W'],
    nativeRate: 0.05, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.15,
    defaultPaletteId: 33, defaultFinishId: 0,
    params: [
      param('smokeLight', 'Smoke light', 0.3, 1.0, 0.7, true),
      param('sway', 'Sway', 0.2, 1.2, 0.7, true),
      param('ribbonWidth', 'Ribbon width', 0.5, 1.6, 1.0, false),
    ],
    lightSource: THURIBLE_AIR, fragmentSource: THURIBLE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['incense', 'prayer', 'smoke', 'liturgy', 'thurible', 'censer', 'church'],
  }, 'thurible', 'worship'),
  stillLife({
    id: 44, slug: 'altar-brass-bokeh', name: 'Altar Brass Bokeh', family: 'material',
    version: 2, composition: 'horizon', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 44, defaultFinishId: 0,
    params: [
      param('brassGlow', 'Brass glow', 0.3, 1.0, 0.7, true),
      param('discSize', 'Disc size', 0.04, 0.12, 0.07, true),
      param('railGleam', 'Rail gleam', 0, 1, 0.5, false),
    ],
    fragmentSource: ALTAR_BRASS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['bokeh', 'brass', 'altar', 'christmas'],
  }, 'altarbrass'),
  stillLife({
    id: 45, slug: 'prism-sunbeam', name: 'Prism Sunbeam', family: 'pane',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.04, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 48, defaultFinishId: 0,
    params: [
      param('arcLight', 'Arc light', 0.3, 1.0, 0.7, true),
      param('beamLight', 'Sunbeam', 0, 1, 0.55, true),
      param('arcWidth', 'Arc width', 0.06, 0.2, 0.11, false),
    ],
    lightSource: RAIN_SQUALL, fragmentSource: RAINBOW, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['prism', 'rainbow', 'covenant', 'sunlight', 'rain', 'clouds', 'hills'],
  }, 'moorbow', 'landscape'),
  stillLife({
    id: 46, slug: 'sanctuary-aurora', name: 'Sanctuary Aurora', family: 'haze',
    version: 2, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.05, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.2,
    defaultPaletteId: 47, defaultFinishId: 0,
    params: [
      param('auroraLight', 'Aurora light', 0.3, 1.0, 0.7, true),
      param('curtainDrop', 'Curtain drop', 0.08, 0.35, 0.17, true),
      param('skyline', 'Skyline', 0, 1, 0.7, false),
    ],
    ...KIRK, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['aurora', 'night', 'skyline', 'wonder', 'church', 'snow'],
  }, 'kirk', 'landscape'),
  {
    id: 47, slug: 'halo-rings', name: 'Halo Rings', family: 'form',
    version: 2, composition: 'field', channels: ['E', 'W'],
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
  stillLife({
    id: 48, slug: 'lancet-shadows', name: 'Lancet Shadows', family: 'form',
    version: 2, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 23, defaultFinishId: 0,
    params: [
      param('sunLight', 'Sunlight', 0.3, 1.0, 0.7, true),
      param('lancetWidth', 'Lancet width', 0.06, 0.18, 0.11, true),
      param('skew', 'Sun angle', -0.6, 0.6, 0.25, false),
    ],
    lightSource: CLOISTER_GARDEN, fragmentSource: LANCET_SHADOWS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['gothic', 'architecture', 'sunlight', 'lent'],
  }, 'limestone', 'architecture'),
  stillLife({
    id: 49, slug: 'starlight-trails', name: 'Starlight Trails', family: 'haze',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('trailLight', 'Trail light', 0.3, 1.0, 0.7, true),
      param('trailLength', 'Trail length', 0.2, 1.0, 0.55, true, { unit: 'rad' }),
      param('pole', 'Pole position', -0.5, 0.5, 0.3, false),
    ],
    lightSource: JUNIPER_AIR, fragmentSource: JUNIPER_TRACKS, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stars', 'night', 'advent', 'long-exposure', 'juniper', 'star-trails'],
  }, 'outcrop', 'landscape'),
  stillLife({
    id: 50, slug: 'candlelit-nave', name: 'Candlelit Nave', family: 'haze',
    version: 2, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.15,
    defaultPaletteId: 1, defaultFinishId: 0,
    params: [
      param('candleGlow', 'Candle glow', 0.3, 1.0, 0.7, true),
      param('flicker', 'Flicker', 0, 1, 0.5, true),
      param('vaultLight', 'Vault light', 0, 1, 0.5, false),
    ],
    fragmentSource: NIGHT_NAVE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['candles', 'christmas-eve', 'nave', 'vigil'],
  }, 'chapel', 'architecture', 4),
  stillLife({
    id: 51, slug: 'sunburst-horizon', name: 'Sunburst Horizon', family: 'form',
    version: 2, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 40, defaultFinishId: 0,
    params: [
      param('rayLight', 'Ray light', 0.3, 1.0, 0.7, true),
      param('rayCount', 'Ray count', 8, 24, 14, true, { integer: true }),
      param('horizon', 'Horizon height', 0.08, 0.2, 0.13, false),
    ],
    lightSource: CLOUD_SHADOWS, fragmentSource: SUNBREAK, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['sunrise', 'easter', 'sea', 'radiant', 'clouds', 'ocean'],
  }, 'cloudbreak', 'landscape'),
  {
    id: 52, slug: 'diamond-shimmer', name: 'Diamond Shimmer', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.2,
    defaultPaletteId: 22, defaultFinishId: 0,
    params: [
      param('glint', 'Glint', 0.3, 1.0, 0.7, true),
      param('facetSize', 'Facet size', 0.06, 0.18, 0.11, true),
      param('caustic', 'Caustic web', 0, 1, 0.5, false),
    ],
    lightSource: STUDIO_LIGHT, fragmentSource: DIAMOND_SHIMMER_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['crystal', 'facets', 'sparkle', 'glory'],
  },
] satisfies LookManifest[]);
