// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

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
  look(191, 'milky-way-ribbon', 'Milky Way Ribbon', 'haze', 'field', 53,
    ['cosmic', 'nebula', 'stars'], [
      param('band', 'Galactic width', 0.045, 0.20, 0.106, true),
      param('dust', 'Dust lanes', 0.15, 1, 0.72, true),
      param('tilt', 'Ribbon tilt', -0.55, 0.55, 0.23, false),
      param('stars', 'Starfield', 0.15, 1, 0.67, false),
    ], STARS + LIGHT_RESPONSE + glsl`
      vec3 renderLook(vec2 uv,vec2 fn){
        vec2 p=framePoint(fn);
        float t=TAU*drift();
        vec2 m=orbit(t);
        vec2 v=turn(-u_p.z)*(p+0.046*m);
        v.y+=0.085*cos(3.46*v.x+u_seed.w+0.34*sin(t))+0.11;
        vec2 q=v*vec2(2.6,5.11)+u_seed.xy;
        float cloud=billow(q+0.21*m);
        float threads=billow(q*vec2(2.71,5.3)+0.72*cloud-0.38*m);
        float dust=billow(3.6*q-vec2(0.48*threads,0.31*cloud)+u_seed.xy);
        float y=v.y+0.079*cloud+0.021*threads;
        float band=bell(y/u_p.x);
        // Taper the absorption through the disc. The dust well above
        // the rim should dissolve into night without a cut-out edge.
        float lane=smoothstep(-0.25,0.38,dust+0.47*threads+0.12*cloud);
        float eclipse=exp(-2.8*u_p.y*lane*(0.24+0.76*bell((y+0.03)/u_p.x)));
        vec3 night=gel(u_pal[1]),rose=gel(u_pal[2]),day=gel(u_pal[3]);
        float ridges=exp2(2.31*cloud+0.82*threads+0.45*dust);
        float arm=bell((y+0.43*u_p.x+0.022*dust)/(u_p.x*0.66));
        vec3 c=night*(0.013+0.037*exp2(cloud*2.31)*bell(v.y*2.4));
        c+=mix(rose,day,0.33*arm)*0.193*band*ridges;
        c+=day*0.084*arm*exp2(1.83*threads);
        c=exposeLight(c*eclipse,fn);
        // Resolve bright cores after metering the broad nebula. This
        // keeps tiny parallax stars from flattening into grey discs.
        vec3 ice=mix(night,day,0.78);
        float driftDust=0.67+0.33*eclipse;
        c+=stars(p+0.007*m,104.1,11.73,t,0.87,0.22,ice)*band*driftDust*u_p.w;
        c+=stars(p+0.024*m,45.61,5.16,t,0.12+0.54*u_complexity,0.42,day)*u_p.w;
        c+=stars(p+0.045*m,19.21,2.2,t,0.29,1.06,ice)*u_p.w;
        vec2 star=p-vec2(0.27*u_resolution.x/u_resolution.y,0.216)+0.059*m;
        c+=day*starburst(star,0.183,-0.28)*u_p.w;
        return u_pal[0]+c;
      }
    `, 2),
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
  look(195, 'crescent-halo-mist', 'Crescent Halo Mist', 'haze', 'field', 55,
    ['cosmic', 'moonlight', 'cirrus'], [
      param('size', 'Moon radius', 0.05, 0.17, 0.10, true),
      param('halo', 'Halo radius', 0.17, 0.45, 0.29, true),
      param('crescent', 'Crescent width', 0.14, 0.76, 0.38, false),
      param('mist', 'Cirrus mist', 0.15, 1, 0.62, false),
    ], STARS + LIGHT_RESPONSE + glsl`
      vec3 renderLook(vec2 uv,vec2 fn){
        vec2 p=framePoint(fn);
        float t=TAU*drift();
        vec2 m=orbit(t);
        vec2 q=p-vec2(0.238*u_resolution.x/u_resolution.y,0.119)+0.014*m;
        float aa=opticalPixel();
        float r=length(q);
        float lit=1.0-smoothstep(u_p.x-aa,u_p.x+aa,r);
        vec2 shade=q-vec2(0.86,0.45)*u_p.x*u_p.z;
        float shadow=1.0-smoothstep(u_p.x-aa,u_p.x+aa,length(shade));
        vec3 sky=gel(u_pal[1]),mist=gel(u_pal[2]),moon=gel(u_pal[3]);
        float light=exp(-2.94*abs(r-u_p.x)/u_p.y);
        vec2 st=p*vec2(2.11,6.1)+u_seed.yw;
        float cloud=stream(st+0.47*brush(st*0.76),vec2(1.83,0.12),drift()+0.31);
        float band=bell((p.y+0.18+0.14*cloud)*4.71);
        vec3 c=sky*(0.023+0.046*band)*exp2(2.72*cloud);
        c+=stars(p+0.016*m,23.8,1.61,t,0.19+0.67*u_complexity,1.24,moon);
        c+=mist*light*0.106;
        c=mix(c,sky*(0.037+0.041*light),lit);
        c+=mist*band*exp2(2.19*cloud)*u_p.w*0.22;
        c+=moon*0.064*light;
        c=exposeLight(c,fn);
        c+=moon*lit*(1.0-shadow)*(0.64+0.124*billow(q*21.74+u_seed.xz));
        return u_pal[0]+c;
      }
    `, 2),
  ...WAVE_REBUILD_CHRISTMAS_LOOKS.filter(look => look.id >= 196 && look.id <= 200),
]);
