// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { stillLife } from './still-life.js';
import { GALAXY, CRESCENT } from './night-watch.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';
import { WAVE_REBUILD_CHRISTMAS_LOOKS } from './wave-rebuild-christmas.js';
import { WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS } from './wave-rebuild-nature-mountains.js';
import { NEBULA } from './skies.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

function look(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number, tags: string[],
  params: LookManifest['params'], scene: string, version: number,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, params, tags, version,
    channels: ['W'], nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0, boilThreshold: 1, bitrateBoost: 1.15, defaultFinishId: 0,
    provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    fragmentSource: scene,
  };
}

export const WAVE_NATURE_FESTIVE_LOOKS: readonly LookManifest[] = Object.freeze([
  ...WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS.filter(look => look.id >= 186 && look.id <= 190),
  stillLife(look(191, 'milky-way-ribbon', 'Milky Way Ribbon', 'haze', 'field', 53,
    ['cosmic', 'nebula', 'stars'], [
      param('band', 'Galactic width', 0.045, 0.20, 0.106, true),
      param('dust', 'Dust lanes', 0.15, 1, 0.72, true),
      param('tilt', 'Ribbon tilt', -0.55, 0.55, 0.23, false),
      param('stars', 'Starfield', 0.15, 1, 0.67, false),
    ], GALAXY, 2), 'galaxy', 'landscape'),
  look(192, 'solar-flare-crown', 'Solar Flare Crown', 'form', 'field', 40,
    ['cosmic', 'eclipse', 'corona'], [
      param('radius', 'Disc radius', 0.11, 0.32, 0.23, true),
      param('loops', 'Prominence height', 0.12, 0.60, 0.39, true),
      param('corona', 'Corona reach', 0.025, 0.13, 0.076, false),
      param('rim', 'Limb glow', 0.2, 1, 0.70, false),
    ], STARS + LIGHT_RESPONSE + glsl`
      vec3 renderLook(vec2 uv,vec2 fn){
        vec2 p=framePoint(fn);
        float t=TAU*drift();
        vec2 m=orbit(t);
        vec2 q=p-vec2(-0.22*u_resolution.x/u_resolution.y,-0.269)+0.028*m;
        float aa=opticalPixel();
        float r=length(q);
        vec2 axis=q/max(0.001,r);
        float d=r-u_p.x;
        vec3 oxide=gel(u_pal[1]),gold=gel(u_pal[2]),hot=gel(u_pal[3]);
        vec2 uvw=3.41*axis+u_seed.xy;
        float f=billow(uvw+0.42*m);
        float plume=billow(4.31*uvw+0.64*f+1.18*m+2.71*d);
        float flux=exp2(2.42*f+1.16*plume);
        vec3 c=oxide*(0.011+0.047*bell(d*4.81));
        c+=stars(p+0.016*m,19.41,2.95,t,0.341+0.48*u_complexity,0.86,hot);
        c+=gold*0.257*exp(-abs(d)/u_p.z)*flux;
        for(int i=0;i<5;i++){
          float k=float(i);
          vec2 local=turn(1.27*k+0.18*cos(t+k)+u_seed.w)*q;
          float radius=(0.137+0.059*cos(t+1.73*k))*u_p.y;
          vec2 arc=local-vec2(0,u_p.x+0.38*radius);
          float edge=length(arc)-radius*(1.0+0.23*plume);
          float flame=bell(edge/(aa+0.0024))+0.25*bell(edge*56.61);
          c+=mix(gold,hot,0.22)*flame*0.47;
        }
        float lava=stream(8.4*q+u_seed.wx,vec2(0.68,1.62),drift()+0.176);
        vec3 sphere=oxide*(0.035+0.049*exp2(2.76*lava))*bell(d*7.81);
        c=mix(c,sphere,1.0-smoothstep(-aa,aa,d));
        c+=hot*exp(-abs(d)*46.2)*u_p.w*(0.28+0.36*flux);
        c=exposeLight(c,fn);
        float rim=bell(d/(0.00261+aa))*u_p.w*0.41;
        return u_pal[0]+c+hot*rim*(1.0-0.57*smoothstep(0.56,0.89,luma709(gold)));
      }
    `, 2),
  look(193, 'nebula-cloud-drift', 'Nebula Cloud Drift', 'haze', 'field', 25,
    ['cosmic', 'nebula', 'clouds'], [
      param('scale', 'Cloud scale', 1.4, 4.4, 2.6, true),
      param('light', 'Internal light', 0.25, 1, 0.75, true),
      param('cavities', 'Dust cavities', 0.1, 1, 0.58, false),
      param('depth', 'Layer spacing', 0.14, 0.80, 0.46, false),
    ], NEBULA, 3),
  look(194, 'shooting-star-arcs', 'Shooting Star Arcs', 'current', 'field', 51,
    ['cosmic', 'meteors', 'constellation'], [
      param('trail', 'Tail length', 0.20, 0.85, 0.58, true),
      param('arc', 'Arc height', 0.045, 0.24, 0.13, true),
      param('glints', 'Constellation glints', 0.12, 1, 0.62, false),
      param('heads', 'Meteor nuclei', 0.25, 1, 0.78, false),
    ], STARS + LIGHT_RESPONSE + glsl`
      vec3 renderLook(vec2 uv,vec2 fn){
        vec2 p=framePoint(fn);
        float t=TAU*drift();
        vec2 m=orbit(t);
        float aa=opticalPixel();
        vec3 night=gel(u_pal[1]),mist=gel(u_pal[2]),hot=gel(u_pal[3]);
        float cloud=billow(turn(0.47)*p*vec2(2.79,6.41)+u_seed.xy+0.41*m);
        vec3 c=night*(0.015+0.033*exp2(2.26*cloud));
        c+=mist*0.128*bell((p.y-0.64*p.x+0.221+0.16*cloud)*5.39);
        c+=stars(p+0.017*m,33.73,14.7,t,0.31+0.61*u_complexity,0.96,hot)*u_p.z;
        c+=stars(p+0.038*m,14.61,8.43,t,0.54,1.41,hot)*u_p.z;
        for(int i=0;i<9;i++){
          float k=float(i);
          vec2 h=hash22(vec2(k,u_seed.z));
          float age=fract(drift()+h.y+k/9.0);
          float x=fn.x-1.23+1.84*age;
          float y=0.17+0.71*h.x-u_p.y*(1.5-fn.x)*(1.5-fn.x);
          vec2 head=vec2(x*u_resolution.x/u_resolution.y,fn.y-y);
          float arc=bell(head.y/(0.00106+aa))*0.0021/(0.0021+aa);
          float trail=smoothstep(-aa,aa,x)*exp(-abs(x)*3.93/u_p.x);
          float core=starburst(head,0.042+0.067*h.y,0.18);
          float activeAge=smoothstep(0.0,0.16,age)*(1.0-smoothstep(0.74,0.91,age));
          float visible=smoothstep(k-1.0,k,2.76+5.24*u_complexity);
          c+=visible*activeAge*(hot*(0.68*arc*trail+core*u_p.w)
              +mist*0.107*trail*bell(head.y*116.8));
        }
        return u_pal[0]+exposeLight(c,fn);
      }
    `, 2),
  stillLife(look(195, 'crescent-halo-mist', 'Crescent Halo Mist', 'haze', 'field', 55,
    ['cosmic', 'moonlight', 'cirrus'], [
      param('size', 'Moon radius', 0.05, 0.17, 0.10, true),
      param('halo', 'Halo radius', 0.17, 0.45, 0.29, true),
      param('crescent', 'Crescent width', 0.14, 0.76, 0.38, false),
      param('mist', 'Cirrus mist', 0.15, 1, 0.62, false),
    ], CRESCENT, 2), 'vesper', 'landscape'),
  ...WAVE_REBUILD_CHRISTMAS_LOOKS.filter(look => look.id >= 196 && look.id <= 200),
]);
