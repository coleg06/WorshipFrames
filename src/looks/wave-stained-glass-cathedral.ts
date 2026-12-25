// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { TRACERY } from './tracery.js';
import { WAVE_REBUILD_STAINED_GLASS_LOOKS } from './wave-rebuild-stained-glass.js';

const AMBER_APSE_RAYS = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),m=sgWind();
    float t=sgTime();
    float pitch=0.248/u_p.w;
    float x=p.x+0.041*m.x;
    float bay=floor(x/pitch+0.5);
    vec2 q=vec2(x-pitch*bay,p.y-0.18+0.129*p.x*p.x);
    float arch=sgArch(q,0.327*pitch,0.62);
    float window=max(arch,-0.27-q.y);
    float aa=opticalPixel();
    float fog=stream(p*vec2(3.1,5.4)+u_seed.yw,vec2(1.82,0.29),drift()+0.23);
    float stone=0.68+0.36*brush(13.1*p+u_seed.xy)+0.12*grainField(p,294.0);
    vec3 c=sgAir(p)+gel(u_pal[1])*stone*(0.035+0.13*bell((window-0.021)*68.1));
    vec3 pane=sgDiamonds(p,14.6+6.41*u_complexity,7.18*bay,0.0016);
    float sun=0.32+0.39*cos(t+u_seed.y);
    float light=bell((p.x-sun)*2.12);
    c+=pane*u_p.z*(0.43+1.21*light)*(1.0-smoothstep(-aa,aa,window));
    float r=0.24-p.y;
    for(int i=-5;i<=5;i++){
      float k=float(i);
      float beam=0.55*sun-pitch*k*0.67;
      float v=x-pitch*k-beam*r;
      float width=0.043+max(r,0.0)*(0.041+0.096*u_p.y);
      float shape=0.46*bell(v/width)+0.39*bell(v/(width*0.31));
      float energy=bell((pitch*k-sun)*2.5);
      c+=mix(sgTint(k+0.37),gel(u_pal[3]),0.38)*shape*energy*0.26*
         smoothstep(-0.02,0.12,r)*exp2(fog*1.94);
    }
    c+=sgDust(p,0.37+0.38*light);
    return u_pal[0]+exposeLight(c*u_p.x,fn);
  }
`;

const DIAMOND_QUARRY_GLASS = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=sgTime();
    vec2 p=framePoint(fn);
    vec2 q=p+sgWind()*0.056;
    float pitch=u_p.y*(0.241-0.13*u_complexity);
    vec2 grid=turn(PI*0.25)*vec2(q.x,0.78*q.y)/pitch;
    vec2 id=floor(grid);
    vec2 d=fract(grid)-0.5;
    vec2 h=hash22(id+u_seed.zy);
    float nearEdge=0.5-max(abs(d.x),abs(d.y));
    vec2 corner=abs(d)-0.5;
    float jewel=length(corner)-0.169;
    float stripe=nearEdge-0.091;
    float seam=min(nearEdge,min(abs(jewel),abs(stripe)));
    float toggle=mod(id.x+id.y,2.0);
    float tile=1.84*toggle+0.42*h.x+2.78*step(stripe,0.0);
    if(jewel<0.0){tile=2.97+4.81*h.y;seam=abs(jewel);}
    vec3 c=sgGlass(q,seam*pitch,u_p.z*0.0025,tile,0.56);
    float shine=bell((p.x+p.y*0.33+0.53*cos(t+u_seed.x))*4.21);
    float bead=bell((length(corner)-0.057)*14.6);
    c+=gel(u_pal[3])*bead*(0.11+1.08*u_p.w*shine);
    c+=sgAir(p)*0.83;
    return u_pal[0]+exposeLight(c*u_p.x*diffuseKey(fn),fn);
  }
`;

const SANCTUARY_OCULUS = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=sgTime();
    vec2 ray=p-vec2(0.13*u_resolution.x/u_resolution.y,0.288)+sgWind()*0.046;
    vec2 dome=vec2(ray.x,1.77*ray.y);
    float radius=0.237*u_p.y;
    float d=length(dome)-radius;
    float aa=opticalPixel();
    vec2 axis=ray/max(0.001,length(ray));
    float n=14.0+2.0*floor(u_complexity*8.0);
    float angle=atan(dome.y,dome.x+0.00001);
    float rib=abs(sin(0.5*n*angle))*2.0*length(dome)/n;
    float ring=abs(fract(6.43*d)-0.5)*0.15552;
    float bevel=bell((min(ring,rib)-0.006)/(0.003+aa));
    vec3 ink=gel(u_pal[1]),blue=gel(u_pal[2]),sun=gel(u_pal[3]);
    vec3 c=sgAir(p)+ink*(0.028+0.092*bevel)*exp(-max(0.0,d)*1.61);
    vec3 glass=sgRose(dome,radius,12.0,0.77,0.53);
    c+=glass+blue*0.129*bell(d*12.1);
    c+=sun*0.23*bell((d-0.012)*127.7);
    float cloud=stream(p*vec2(2.6,4.29)+u_seed.wx,vec2(1.28,0.26),drift()+0.13);
    float shine=brush(7.1*axis+u_seed.xy+0.61*orbit(t));
    float shaft=exp2(3.71*shine+1.51*cloud)*smoothstep(0.0,0.25,-ray.y);
    shaft*=exp(-length(ray)*1.76)*(0.18+u_p.z);
    c+=mix(blue,sun,0.36)*0.24*shaft;
    c+=sgDust(p,0.36+1.91*u_p.w);
    return u_pal[0]+exposeLight(c*u_p.x,fn);
  }
`;

const CATHEDRAL_KALEIDOSCOPE = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=sgTime();
    float size=u_p.y*(0.47-0.18*u_complexity);
    float r=length(p);
    float band=floor(r/size);
    float f=fract(r/size);
    float orientation=mod(band,2.0)*2.0-1.0;
    float petals=8.0+8.0*band;
    float unit=TAU/petals;
    float a=atan(p.y,p.x+0.000001)+0.214*orientation*sin(t+0.76*band+u_seed.w);
    float id=floor(a/unit+0.5);
    float alpha=a-id*unit;
    vec2 cell=vec2(sin(alpha)*r/size,cos(alpha)*r/size-band-0.5);
    float petal=length(cell*vec2(1.73,1.0))-0.296;
    float inset=abs(cell.x)+0.39*abs(cell.y)-0.124;
    float frame=min(min(f,1.0-f),(0.5*unit-abs(alpha))*r/size);
    float seam=min(frame,min(abs(petal),abs(inset)));
    float tile=2.81*band+2.26*mod(id,2.0)+1.71*step(petal,0.0)+1.28*step(inset,0.0);
    vec3 c=sgGlass(p,seam*size,0.0031,tile,0.59);
    float key=bell((cell.y-0.16*cos(t+band))*10.4);
    c+=gel(u_pal[3])*key*0.31*u_p.z*bell((petal+0.051)*25.11);
    c*=1.0-u_p.w*smoothstep(0.17,0.83,r)*0.76;
    return u_pal[0]+exposeLight(c*u_p.x*diffuseKey(fn),fn);
  }
`;

type WaveSpec = Pick<LookManifest, 'id' | 'slug' | 'name' | 'family' | 'channels'
  | 'nativeRate' | 'nativeWinding' | 'nativeOsc' | 'defaultPaletteId' | 'params'> & {
  readonly source: string;
  readonly tags: readonly string[];
};

function glassLook(spec: WaveSpec): LookManifest {
  return Object.freeze({
    id: spec.id,
    slug: spec.slug,
    name: spec.name,
    family: spec.family,
    version: 2,
    composition: 'field',
    channels: spec.channels,
    nativeRate: spec.nativeRate,
    nativeWinding: spec.nativeWinding,
    nativeOsc: spec.nativeOsc,
    breatheThreshold: 0.15,
    boilThreshold: 2.2,
    bitrateBoost: 1.15,
    defaultPaletteId: spec.defaultPaletteId,
    defaultFinishId: 0,
    tier: 'supporter',
    params: spec.params,
    fragmentSource: spec.source,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stained-glass', 'cathedral', 'multicolor', 'sacred-light', ...spec.tags],
  });
}

export const WAVE_STAINED_GLASS_LOOKS: readonly LookManifest[] = Object.freeze([
  ...WAVE_REBUILD_STAINED_GLASS_LOOKS.filter(look => look.id >= 141 && look.id <= 151),
  glassLook({
    id: 152, slug: 'amber-apse-rays', name: 'Amber Apse Rays', family: 'haze',
    channels: ['E', 'W', 'O'], nativeRate: 0.08, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 54,
    params: [
      param('light', 'Ray light', 0.5, 1.5, 1.0, true),
      param('softness', 'Ray softness', 0, 1, 0.5, true),
      param('glass', 'Apse glass', 0.5, 1.3, 1.0, false),
      param('columns', 'Column weight', 0.6, 1.5, 1.0, false),
    ],
    source: AMBER_APSE_RAYS, tags: ['apse', 'colonnade', 'sun-rays'],
  }),
  glassLook({
    id: 153, slug: 'diamond-quarry-glass', name: 'Diamond Quarry Glass', family: 'pane',
    channels: ['E', 'O'], nativeRate: 0.1, nativeWinding: 0, nativeOsc: 1, defaultPaletteId: 55,
    params: [
      param('light', 'Wash light', 0.5, 1.5, 1.0, true),
      param('size', 'Quarry size', 0.75, 1.35, 1.0, true),
      param('bevel', 'Bevel width', 0.3, 1.5, 1.0, false),
      param('twinkle', 'Crossing twinkle', 0, 1, 0.5, false),
    ],
    source: DIAMOND_QUARRY_GLASS, tags: ['diamond-quarry', 'bevel', 'leaded'],
  }),
  glassLook({
    id: 154, slug: 'sanctuary-oculus', name: 'Sanctuary Oculus', family: 'haze',
    channels: ['E', 'W', 'O'], nativeRate: 0.08, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 38,
    params: [
      param('light', 'Beam light', 0.5, 1.5, 1.0, true),
      param('size', 'Oculus size', 0.7, 1.4, 1.0, true),
      param('spokes', 'Spoke light', 0, 1, 0.5, false),
      param('motes', 'Motes', 0, 1, 0.5, false),
    ],
    source: SANCTUARY_OCULUS, tags: ['oculus', 'dome', 'concentric'],
  }),
  glassLook({
    id: 155, slug: 'cathedral-kaleidoscope', name: 'Cathedral Kaleidoscope', family: 'form',
    channels: ['W', 'O'], nativeRate: 0, nativeWinding: 1, nativeOsc: 1, defaultPaletteId: 48,
    params: [
      param('light', 'Glass light', 0.5, 1.5, 1.0, true),
      param('rings', 'Ring width', 0.75, 1.35, 1.0, true),
      param('sparkle', 'Sparkle', 0, 1, 0.5, false),
      param('vignette', 'Outer fade', 0, 1, 0.4, false),
    ],
    source: CATHEDRAL_KALEIDOSCOPE, tags: ['kaleidoscope', 'mandala', 'symmetry'],
  }),
]);
