// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// The scene functions paint three separate masks for the mid, accent and light.
// All lengths except normalized horizon heights are measured in short-side units.
const SCENE_TOOLS = glsl`
  const float nf_turn = 6.28318530718;

  float nf_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x),
               mix(hash12(i+vec2(0,1)), hash12(i+1.0), f.x), f.y);
  }
  float nf_cloud(vec2 p) {
    return 0.57*nf_noise(p) + 0.29*nf_noise(p*2.09+11.0) + 0.14*nf_noise(p*4.17-6.0);
  }
  float nf_triangle(float x) { return 1.0-abs(2.0*fract(x)-1.0); }
  float nf_line(float distanceToLine, float halfWidth) {
    float aa = max(0.0005, 0.60*fwidth(distanceToLine)) * (1.0+0.5*u_cameraSafe);
    return 1.0-smoothstep(max(0.0,halfWidth-aa), halfWidth+aa, abs(distanceToLine));
  }
  float nf_haze(float d) { return exp(-d*d); }

  // One point per cell, inset on every side so no neighboring-cell search is needed.
  vec2 nf_point(vec2 grid, vec2 cell) {
    return fract(grid) - (0.26+0.48*hash22(cell+u_seed.xy));
  }
  float nf_star(vec2 p, float size) {
    float r = length(p);
    float core = nf_haze(r/size);
    vec2 q = abs(p)/size;
    float blades = exp(-3.2*min(q.x,q.y)-0.75*max(q.x,q.y));
    return core + blades*(1.0-smoothstep(0.16,0.25,r));
  }
  float nf_stars(vec2 uv, float pitch, float t, float density) {
    vec2 grid = uv*pitch;
    vec2 cell = floor(grid);
    vec2 h = hash22(cell+u_seed.zw);
    return smoothstep(1.0-density,1.04-density,h.x)
         * nf_star(nf_point(grid,cell),0.043+0.039*h.y)
         * (0.65+0.35*sin(t+h.y*nf_turn));
  }
`;

const COMPOSITE = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    // fract also closes an explicitly supplied phase of 1 exactly.
    float t = nf_turn*fract(u_phase*u_wind);
    float c = clamp(u_complexity,0.0,1.0);
    vec3 masks = max(nf_scene(uv,fn,t,c),vec3(0.0));
    vec3 mid = u_pal[1]/max(0.18,max(u_pal[1].r,max(u_pal[1].g,u_pal[1].b)));
    vec3 accent = u_pal[2]/max(0.28,max(u_pal[2].r,max(u_pal[2].g,u_pal[2].b)));
    vec2 drift = vec2(cos(t+0.65),sin(t+0.65))*0.40;
    float air = nf_cloud(uv*(2.5+c)+u_seed.xy+drift);
    vec3 ground = 0.65*u_pal[0] + mid*(0.0015+(0.003+0.004*c)*air);
    vec3 rgb = ground + mid*masks.x + accent*masks.y + u_pal[3]*masks.z;
    // Preserve hue as bright overlaps approach the white-lyric luminance budget.
    float y = luma709(rgb);
    float excess = max(0.0,y-0.085);
    return rgb*((min(y,0.085)+excess/(1.0+excess*10.0))/max(y,0.000001));
  }
`;

function look(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number, tags: string[],
  params: LookManifest['params'], scene: string,
): LookManifest {
  const prefix = slug.replace(/-/g, '_') + '_';
  return {
    id, slug, name, family, composition, defaultPaletteId, params, tags, version: 1,
    channels: ['W'], nativeRate: 0, nativeWinding: 4, nativeOsc: 0,
    breatheThreshold: 0, boilThreshold: 1, bitrateBoost: 1.15, defaultFinishId: 0,
    provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    fragmentSource: (SCENE_TOOLS + scene + COMPOSITE).replace(/\bnf_/g, prefix),
  };
}

export const WAVE_NATURE_FESTIVE_LOOKS: readonly LookManifest[] = Object.freeze([
  look(186, 'alpine-lake-mirror', 'Alpine Lake Mirror', 'form', 'horizon', 51,
    ['nature', 'mountains', 'water'], [
      param('relief', 'Peak height', 0.10, 0.36, 0.22, true),
      param('reflection', 'Reflection', 0.2, 1, 0.72, true),
      param('ripple', 'Surface ripple', 0.1, 1, 0.55, false),
      param('mist', 'Shore mist', 0.15, 1, 0.62, false),
    ], glsl`
      float nf_peak(float x) {
        return 0.51*nf_triangle(x*1.37)+0.32*nf_triangle(x*2.7+0.31)
             +0.17*nf_triangle(x*6.2+0.8);
      }
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        float y = fn.y-0.43;
        float water = 1.0-smoothstep(-0.005,0.005,y);
        float wave = sin(y*145.0+3.1*sin(5.0*uv.x-t)+t);
        float x = uv.x+u_seed.z + water*u_p.z*(-min(y,0.0))*0.17*wave;
        float h = abs(y) + water*u_p.z*0.005*wave;
        vec3 m = vec3(0);
        for (int i=0; i<3; ++i) {
          float layer = float(i);
          float ridge = (0.03+u_p.x*nf_peak(x*(1.0+0.5*layer)+layer))*(1.0-0.29*layer);
          float face = 1.0-smoothstep(ridge-0.003,ridge+0.003,h);
          float snow = nf_line(h-ridge,0.002+0.002*c)*(0.25+0.75*nf_triangle(x*9.0+layer));
          m = mix(m,vec3(0.055-0.018*layer,0.007,0),face);
          m += vec3(0,0.065,0.14)*snow;
        }
        m *= mix(1.0,u_p.y*(0.78+0.22*wave),water);
        float fog = nf_cloud(vec2(uv.x*6.0+h*3.0, h*35.0)+u_seed.xy+vec2(cos(t),sin(t))*0.40);
        m.y += u_p.w*0.10*exp(-h*(31.0-9.0*c))*fog;
        return m;
      }
    `),
  look(187, 'moonlit-canyon-mist', 'Moonlit Canyon Mist', 'haze', 'horizon', 58,
    ['nature', 'canyon', 'moonlight'], [
      param('depth', 'Canyon depth', 0.12, 0.36, 0.25, true),
      param('mist', 'Mist banks', 0.2, 1, 0.65, true),
      param('terraces', 'Terrace spacing', 6, 15, 10, false),
      param('rim', 'Moonlit rim', 0.1, 1, 0.55, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        float y = fn.y-0.55;
        vec3 m = vec3(0);
        for (int i=0;i<4;++i) {
          float l = float(i);
          float x = uv.x + l*0.41;
          float cliff = nf_cloud(vec2(x*(2.1+c),l+u_seed.x));
          float stepY = cliff*u_p.z;
          float terrace = (floor(stepY)+smoothstep(0.37,0.67,fract(stepY)))/u_p.z;
          float h = 0.16-l*0.105 + u_p.x*(terrace-0.6)
                    -0.14*nf_haze((uv.x+0.15*sin(l))/0.30);
          float d = y-h;
          m = mix(vec3(0.038/(1.0+l),0,0),m,smoothstep(-0.004,0.004,d));
          float bank = nf_cloud(vec2(5.0*x,18.0*y)+u_seed.xy+vec2(cos(t+l),sin(t+l))*0.65);
          m.y += u_p.y*(0.04+0.045*c)*nf_haze((d-0.021)/0.025)*bank;
          m.z += 0.095*u_p.w*nf_line(d,0.003)*(0.30+0.70*cliff);
        }
        return m;
      }
    `),
  look(188, 'ocean-bioluminescence', 'Ocean Bioluminescence', 'current', 'horizon', 43,
    ['nature', 'ocean', 'bioluminescence'], [
      param('swell', 'Swell height', 0.015, 0.085, 0.052, true),
      param('plankton', 'Plankton glow', 0.25, 1, 0.72, true),
      param('length', 'Wave spacing', 3.0, 8.0, 5.4, false),
      param('foam', 'Sea foam', 0.05, 1, 0.46, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec3 m = vec3(0);
        for (int i=0;i<8;++i) {
          float l = float(i), depth = (l+1.0)/8.0;
          float a = uv.x*u_p.z*(2.3-depth)+u_seed.z+l*1.9;
          float wave = sin(a+t+0.55*sin(0.47*a-t))+0.34*sin(2.3*a-t+l);
          float d = fn.y-(0.62-0.59*depth*depth+depth*u_p.x*wave);
          float crest = nf_line(d,0.0007+depth*0.003);
          float colony = nf_cloud(vec2(uv.x*(15.0+15.0*c),l)+vec2(cos(t),sin(t))*0.45);
          m *= smoothstep(-0.018,0.0,d);
          m.x += (0.015+0.035*depth)*nf_haze((d+0.014)/0.023);
          m.y += u_p.y*(0.07+0.34*smoothstep(0.32,0.74,colony))*crest;
          m.z += 0.78*u_p.w*smoothstep(0.52-0.08*c,0.71,colony)*crest;
        }
        return m;
      }
    `),
  look(189, 'waterfall-silk-veil', 'Waterfall Silk Veil', 'current', 'columns', 55,
    ['nature', 'water', 'waterfall'], [
      param('veil', 'Veil width', 0.08, 0.30, 0.15, true),
      param('silk', 'Silk strands', 0.3, 1, 0.78, true),
      param('plume', 'Mist plume', 0.1, 1, 0.65, false),
      param('glints', 'Catchlights', 0.15, 1, 0.6, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        float y = fn.y-0.17;
        float x = uv.x+0.16+0.04*sin(y*4.0+u_seed.z)+0.015*sin(t+6.0*y);
        float width = u_p.x*(1.22-0.35*fn.y);
        float veil = nf_haze(1.55*x/width)*smoothstep(-0.02,0.10,y);
        float strand = x*(175.0+85.0*c)+sin(7.0*y+t+18.0*x)+0.5*sin(11.0*y-t);
        float fold = pow(0.5+0.5*cos(strand),4.0);
        float bead = pow(0.5+0.5*sin(y*36.0+2.0*t+strand*0.22),8.0);
        float plume = nf_cloud(vec2(uv.x*12.0,y*22.0)+u_seed.xy+vec2(cos(t),sin(t))*0.7);
        return vec3(veil*0.052,veil*u_p.y*(0.04+0.28*fold),
                    u_p.w*veil*fold*bead*0.55+u_p.z*plume*nf_haze(y/0.052)*nf_haze(x/(width*1.65))*0.14);
      }
    `),
  look(190, 'northern-pines-aurora', 'Northern Pines Aurora', 'haze', 'horizon', 60,
    ['nature', 'evergreen', 'aurora'], [
      param('curtain', 'Curtain height', 0.055, 0.29, 0.13, true),
      param('ridge', 'Forest height', 0.12, 0.42, 0.27, true),
      param('folds', 'Aurora folds', 5, 15, 9, false),
      param('light', 'Polar light', 0.25, 1, 0.72, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        float x = uv.x;
        vec3 m = vec3(0);
        for (int i=0;i<2;++i) {
          float l = float(i);
          float a = x*(2.7+0.6*l)+l*2.0+0.37*sin(t+x*2.0+l)+u_seed.x;
          float y = fn.y-0.55-0.15*sin(a)-0.07*sin(2.2*a+cos(t+l));
          float pleat = 0.48+0.52*pow(0.5+0.5*cos(a*u_p.z+sin(x*20.0-t)),2.0);
          float sheet = exp(-max(0.0,y)/u_p.x*2.1)*smoothstep(-0.024,0.008,y)*pleat;
          m += mix(vec3(0.21,0.008,0),vec3(0.012,0.17,0),l)*sheet*u_p.w;
          m.z += 0.075*nf_haze(y/0.013)*pleat;
        }
        for (int j=0;j<2;++j) {
          float l = float(j), cell = x*(23.0+9.0*c-7.0*l);
          float crown = 0.055+0.072*hash12(vec2(floor(cell),l)+u_seed.xy);
          float dx = abs(fract(cell)-0.5);
          // Three overlapping whorls give the spruce a stepped outline.
          float upper = (1.0-1.9*dx)* (1.0-smoothstep(0.18,0.21,dx));
          float middle = (0.76-1.36*dx)*(1.0-smoothstep(0.29,0.32,dx));
          float lower = max(0.0,0.54-1.18*dx);
          float skyline = u_p.y-0.095*l+0.045*sin(x*4.1+l*3.5)+crown*max(upper,max(middle,lower));
          m.x += 0.010*nf_haze((fn.y-skyline)/0.033);
          m = mix(vec3(0.008-0.007*l,0.001,0),m,smoothstep(skyline-0.003,skyline+0.003,fn.y));
        }
        return m;
      }
    `),
  look(191, 'milky-way-ribbon', 'Milky Way Ribbon', 'haze', 'field', 53,
    ['cosmic', 'nebula', 'stars'], [
      param('band', 'Galactic width', 0.045, 0.20, 0.106, true),
      param('dust', 'Dust lanes', 0.15, 1, 0.72, true),
      param('tilt', 'Ribbon tilt', -0.55, 0.55, 0.23, false),
      param('stars', 'Starfield', 0.15, 1, 0.67, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        float s = uv.x;
        float bend = 0.095*cos(2.6*s)+u_p.z*s+0.026*sin(5.3*s+t);
        float d = uv.y-bend;
        vec2 dustUV = vec2(s*4.1,d*11.0)+u_seed.xy;
        vec2 wind = vec2(cos(t),sin(t))*0.40;
        float cloud = nf_cloud(dustUV+wind);
        float lane = nf_haze((d+0.018*sin(s*12.0+t))/(u_p.x*0.20));
        float mid = nf_haze((d+0.28*u_p.x)/u_p.x)*pow(cloud,2.1)*(1.0-0.9*u_p.y*lane);
        float accent = nf_haze((d-0.54*u_p.x)/(u_p.x*0.60))*pow(nf_cloud(dustUV*1.26-wind+19.0),2.4);
        float stars = nf_stars(uv,12.0+8.0*c,t,0.29+0.28*c)
                    + nf_stars(uv+0.37,28.0,t,0.54)*nf_haze(d/u_p.x)*0.68;
        return vec3(mid*0.42,accent*0.54,u_p.w*stars*0.72);
      }
    `),
  look(192, 'solar-flare-crown', 'Solar Flare Crown', 'form', 'field', 40,
    ['cosmic', 'eclipse', 'corona'], [
      param('radius', 'Disc radius', 0.11, 0.32, 0.23, true),
      param('loops', 'Prominence height', 0.12, 0.60, 0.39, true),
      param('corona', 'Corona reach', 0.025, 0.13, 0.076, false),
      param('rim', 'Limb glow', 0.2, 1, 0.70, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec2 q = uv-vec2(0.19,0.07);
        float r = length(q), d = r-u_p.x;
        float a = atan(q.y,q.x+1e-9);
        float rays = 0.38+0.62*pow(0.5+0.5*cos(15.0*a+2.5*sin(3.0*a+t)+u_seed.z),3.0);
        float corona = rays*exp(-max(0.0,d)/u_p.z)*smoothstep(-0.004,0.004,d);
        float arcs = 0.0;
        // Each ellipse is centred on the limb. Its interior half is occulted by the disc.
        for (int i=0;i<9;++i) {
          float l = float(i);
          vec2 footpoints = hash22(vec2(l,11.0)+u_seed.xy);
          float angle = nf_turn*(l+0.58*footpoints.x)/9.0+0.09*sin(t+2.4*l)+u_seed.x;
          vec2 axis = vec2(cos(angle),sin(angle));
          vec2 local = vec2(dot(q,axis)-u_p.x, dot(q,vec2(-axis.y,axis.x)));
          local.y += local.x*(0.38*sin(l*2.3)+0.17*sin(t+l));
          vec2 axes = u_p.x*vec2(u_p.y*(0.62+0.60*footpoints.y+0.25*sin(t+l)),0.09+0.16*footpoints.x);
          float dist = (length(local/axes)-1.0)*min(axes.x,axes.y);
          arcs += nf_line(dist,0.0025+0.0015*c)*(0.40+0.60*smoothstep(-0.1,0.7,cos(l*1.7)+c));
        }
        arcs *= smoothstep(-0.001,0.007,d);
        return vec3(0.18*corona,0.31*arcs+0.10*corona,0.39*u_p.w*nf_line(d,0.004));
      }
    `),
  look(193, 'nebula-cloud-drift', 'Nebula Cloud Drift', 'haze', 'field', 58,
    ['cosmic', 'nebula', 'clouds'], [
      param('scale', 'Cloud scale', 1.4, 4.4, 2.6, true),
      param('light', 'Internal light', 0.25, 1, 0.75, true),
      param('cavities', 'Dust cavities', 0.1, 1, 0.58, false),
      param('depth', 'Layer spacing', 0.14, 0.80, 0.46, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec2 q = uv*u_p.x+u_seed.xy;
        vec3 m = vec3(0);
        for (int i=0;i<3;++i) {
          float l = float(i);
          vec2 drift = vec2(cos(t+l),sin(t+l))*(0.29+0.18*l);
          vec2 p = q*(1.0+l*u_p.w)+drift+l*5.8;
          float warp = nf_cloud(p*0.86);
          float gas = nf_cloud(p*(1.35+0.45*c)+vec2(1.8*warp,-warp));
          float ridge = pow(max(0.0,1.0-abs(gas-0.49)*4.6),3.2);
          float lane = uv.y-0.17*sin(2.3*uv.x+1.7*l)-0.17*(l-1.0);
          float mass = nf_haze(lane/(0.13+0.06*u_p.w))*smoothstep(0.27,0.73,warp);
          m *= 1.0-0.48*u_p.z*mass;
          m += mix(vec3(0.185,0.004,0),vec3(0.012,0.16,0),l*0.5)*mass*(0.05+ridge)*u_p.y;
          m.z += 0.20*mass*pow(ridge,4.0)*smoothstep(0.50,0.78,warp)*u_p.y;
        }
        return m;
      }
    `),
  look(194, 'shooting-star-arcs', 'Shooting Star Arcs', 'current', 'field', 51,
    ['cosmic', 'meteors', 'constellation'], [
      param('trail', 'Tail length', 0.20, 0.85, 0.58, true),
      param('arc', 'Arc height', 0.045, 0.24, 0.13, true),
      param('glints', 'Constellation glints', 0.12, 1, 0.62, false),
      param('heads', 'Meteor nuclei', 0.25, 1, 0.78, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec3 m = vec3(0);
        for (int i=0;i<6;++i) {
          float l = float(i);
          // Repeat the sky lanes across wide walls. The entire tail fades before wrapping.
          float x = fract(uv.x*0.66+0.51)-0.5;
          float age = fract(t/nf_turn+l/6.0+0.07);
          float head = mix(-0.5,0.5,age);
          float ahead = head-x;
          float life = smoothstep(0.0,0.12,age)*(1.0-smoothstep(0.86,1.0,age));
          float path = 0.42+(l+0.5)*0.087 + 0.085*sin(l*3.4+u_seed.z)
                     +u_p.y*(0.32-3.0*x*x)+0.13*x;
          float d = fn.y-path;
          float tail = exp(-max(0.0,ahead)*9.0/u_p.x)*smoothstep(-0.008,0.008,ahead);
          float strength = life*(0.52+0.48*smoothstep(l/6.0-0.3,l/6.0+0.3,c));
          m.xy += vec2(0.22,0.32)*strength*tail*nf_line(d,0.003);
          m.z += u_p.w*strength*nf_haze(length(vec2(ahead*1.52,d))/0.010);
        }
        m.z += 0.36*u_p.z*nf_stars(uv+0.006*vec2(cos(t),sin(t)),9.0+6.0*c,t,0.44);
        return m;
      }
    `),
  look(195, 'crescent-halo-mist', 'Crescent Halo Mist', 'haze', 'field', 55,
    ['cosmic', 'moonlight', 'cirrus'], [
      param('size', 'Moon radius', 0.05, 0.17, 0.10, true),
      param('halo', 'Halo radius', 0.17, 0.45, 0.29, true),
      param('crescent', 'Crescent width', 0.14, 0.76, 0.38, false),
      param('mist', 'Cirrus mist', 0.15, 1, 0.62, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec2 q = uv-vec2(0.20,0.13);
        float r = length(q);
        float disc = 1.0-smoothstep(u_p.x-0.003,u_p.x+0.003,r);
        float eclipse = length(q-u_p.x*u_p.z*vec2(0.91,0.42));
        float crescent = disc*smoothstep(u_p.x-0.004,u_p.x+0.004,eclipse);
        vec2 cloudUV = vec2(3.0*q.x,14.0*q.y+3.4*q.x)+u_seed.xy;
        vec2 drift = vec2(0.65*cos(t),0.49*sin(t));
        float cirrus = nf_cloud(cloudUV+drift);
        float wisp = smoothstep(0.35,0.79,cirrus);
        float ring = nf_haze((r-u_p.y)/(0.011+0.017*wisp));
        float mist = nf_haze((q.y+0.24*q.x+0.08*sin(4.0*q.x+t))/0.19)*wisp;
        return vec3(u_p.w*(0.035+0.035*c)*mist,ring*(0.026+0.12*wisp)+0.026*nf_haze(r/(u_p.x*1.7)),
                    0.74*crescent*(1.0-0.54*u_p.w*wisp)+0.04*ring*wisp);
      }
    `),
  look(196, 'golden-tinsel-cascade', 'Golden Tinsel Cascade', 'material', 'columns', 49,
    ['christmas', 'glitter', 'festive'], [
      param('strands', 'Strand spacing', 2.6, 7, 4.3, true),
      param('twist', 'Ribbon twist', 0.10, 0.36, 0.23, true),
      param('width', 'Tinsel width', 0.024, 0.10, 0.055, false),
      param('stars', 'Specular stars', 0.2, 1, 0.76, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        float col = uv.x*(u_p.x+1.3*c);
        float seed = hash12(vec2(floor(col),u_seed.z));
        float a = uv.y*(13.0+6.0*seed)+t+nf_turn*seed;
        float x = fract(col)-0.5-u_p.y*sin(a);
        float facing = abs(cos(a));
        float width = u_p.z*(0.28+0.72*facing);
        float face = nf_line(x,width);
        float foil = pow(0.5+0.5*sin(2.0*a+1.2*sin(3.0*a)),5.0);
        float v = uv.y*(5.0+c)+t/nf_turn+seed;
        vec2 p = vec2(x,fract(v)-0.5);
        float star = nf_star(p,0.04+0.018*c);
        return vec3(0.11*face,0.38*face*foil,
                    face*facing*0.07+u_p.w*star*(0.28+0.72*foil));
      }
    `),
  look(197, 'velvet-snow-flurry', 'Velvet Snow Flurry', 'material', 'field', 51,
    ['christmas', 'snow', 'festive'], [
      param('flurry', 'Flurry density', 0.25, 0.95, 0.65, true),
      param('crystal', 'Crystal size', 0.08, 0.22, 0.15, true),
      param('sway', 'Wind sway', 0.02, 0.20, 0.095, false),
      param('velvet', 'Soft snow glow', 0.1, 1, 0.67, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec3 m = vec3(0);
        for (int i=0;i<3;++i) {
          float l = float(i);
          vec2 g = uv*(15.0-4.8*l+2.7*c)+7.4*l;
          g.y += (3.0+l)*t/nf_turn;
          g.x += u_p.z*sin(uv.y*4.0+t+l)*2.0;
          vec2 cell = floor(g);
          cell.y = mod(cell.y,3.0+l);
          vec2 p = nf_point(g,cell+17.0*l);
          float selectFlake = smoothstep(1.0-u_p.x,1.05-u_p.x,hash12(cell+u_seed.yz));
          float r = length(p), size = u_p.y*(0.60+0.20*l);
          float angle = atan(p.y,p.x+1e-9)+0.35*sin(t+l);
          // Six crystal arms with smaller branches halfway along each arm.
          float sector = abs(fract(angle/(nf_turn/6.0)+0.5)-0.5)*nf_turn/6.0;
          vec2 arm = r*vec2(cos(sector),sin(sector))/size;
          float branches = min(arm.y,abs(arm.y-0.62*(arm.x-0.42)));
          float ice = (1.0-smoothstep(0.025,0.19,branches))*(1.0-smoothstep(0.87,1.0,r/size));
          float soft = nf_haze(r/(size*0.90));
          m += selectFlake*vec3(u_p.w*0.13*soft,0.068*soft,(0.088*soft+0.42*ice)*(0.35+0.25*l));
        }
        return m;
      }
    `),
  look(198, 'champagne-sparkle-curtain', 'Champagne Sparkle Curtain', 'current', 'columns', 44,
    ['glitter', 'sparkle', 'festive'], [
      param('streams', 'Bubble streams', 2.6, 8.1, 5.8, true),
      param('bokeh', 'Stage bokeh', 0.1, 1, 0.63, true),
      param('bubble', 'Bubble size', 0.06, 0.21, 0.13, false),
      param('sparkle', 'Fizz sparkle', 0.2, 1, 0.72, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec2 bg = uv*3.2+0.08*vec2(cos(t),sin(t));
        vec2 p = nf_point(bg,floor(bg));
        float bokeh = (1.0-smoothstep(0.09,0.23,length(p)))*hash12(floor(bg)+u_seed.xy);
        vec3 m = vec3(0.060,0.020,0)*u_p.y*bokeh;
        for (int i=0;i<2;++i) {
          float l = float(i);
          float column = uv.x*(u_p.x+c*1.7)+l*0.43;
          float seed = hash12(vec2(floor(column),l)+u_seed.xy);
          float rise = uv.y*(6.2+3.0*l)-t/nf_turn*(2.0+l)+seed*3.0;
          vec2 bubble = vec2(fract(column)-0.5-0.14*sin(uv.y*6.0+t+seed*nf_turn),
                             fract(rise)-0.5);
          vec2 key = vec2(floor(column),mod(floor(rise),2.0+l));
          float r = length(bubble), size = u_p.z*(0.55+0.42*hash12(key+u_seed.yz));
          float ring = nf_line(r-size,0.017);
          float bead = nf_star(bubble-size*vec2(-0.42,0.53),0.032);
          m += vec3(0.09*nf_haze(r/size),0.18*ring,u_p.w*0.65*bead)*(0.55+0.45*seed);
        }
        return m;
      }
    `),
  look(199, 'festive-ornament-bokeh', 'Festive Ornament Bokeh', 'material', 'field', 48,
    ['christmas', 'glitter', 'festive'], [
      param('orbs', 'Ornament scale', 2.1, 5.7, 3.2, true),
      param('focus', 'Lens focus', 0.12, 0.88, 0.65, true),
      param('facets', 'Diamond glints', 0.12, 1, 0.76, false),
      param('sway', 'Ornament sway', 0.02, 0.18, 0.10, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        vec3 m = vec3(0);
        for (int i=0;i<2;++i) {
          float l = float(i);
          vec2 grid = uv*(u_p.x*(1.0+0.45*l)+0.8*c)+vec2(3.3*l,1.7*l);
          grid += u_p.w*vec2(sin(t+uv.y*2.6+l),0.54*cos(t+uv.x*2.0+l));
          vec2 cell = floor(grid);
          vec2 p = nf_point(grid,cell);
          vec2 h = hash22(cell+u_seed.zw+4.3*l);
          float r = length(p);
          float size = 0.08+0.115*h.x;
          float blur = 0.014+(1.0-u_p.y)*0.075+0.018*l;
          float disc = 1.0-smoothstep(size-blur,size+blur,r);
          float rim = nf_haze((r-size)/(0.015+0.42*blur));
          vec3 dye = mix(vec3(0.31,0.005,0),vec3(0.005,0.27,0),smoothstep(0.32,0.68,h.y));
          vec2 diamond = (p-vec2(-0.38,0.44)*size)/size;
          float star = max(0.0,1.0-abs(diamond.x)*5.0-abs(diamond.y)*1.8)
                     + max(0.0,1.0-abs(diamond.y)*5.0-abs(diamond.x)*1.8);
          m += dye*(0.38*disc+0.63*rim)*(1.0-0.42*l);
          m.z += u_p.z*star*(0.26+0.19*sin(t+nf_turn*h.x));
        }
        return m;
      }
    `),
  look(200, 'resurrection-dawn-burst', 'Resurrection Dawn Burst', 'form', 'horizon', 58,
    ['easter', 'dawn', 'celebration'], [
      param('sun', 'Sunrise position', -0.36, 0.36, 0.14, true),
      param('fan', 'Ray spread', 0.16, 0.72, 0.37, true),
      param('hill', 'Stone hill height', 0.18, 0.44, 0.31, false),
      param('shimmer', 'Golden shimmer', 0.2, 1, 0.72, false),
    ], glsl`
      vec3 nf_scene(vec2 uv, vec2 fn, float t, float c) {
        float x = uv.x-u_p.x;
        float silhouette = u_p.z+0.042*cos(4.0*x)+0.022*nf_triangle(x*5.0+u_seed.x)
                         +0.007*nf_triangle(x*14.0+u_seed.z);
        float y = (fn.y-u_p.z-0.045)*u_resolution.y/min(u_resolution.x,u_resolution.y);
        vec2 q = vec2(x,y);
        float r = length(q), a = atan(x,max(0.002,y));
        float blade = pow(0.5+0.5*cos(15.0*a+1.4*sin(3.0*a+t)),4.0);
        float fan = nf_haze(r/u_p.y)*(0.09+0.91*blade)*smoothstep(-0.05,0.025,y);
        float d = fn.y-silhouette;
        float sky = smoothstep(-0.002,0.003,d);
        float motes = nf_stars(uv+vec2(0.008*cos(t),0.012*sin(t)),20.0+12.0*c,t,0.6);
        vec3 dawn = vec3(0.085*nf_haze(d/0.075),0.42*fan,
                         0.66*nf_haze(r/0.055)+u_p.w*motes*nf_haze(r/(0.16+0.12*c)));
        return mix(vec3(0.006,0.0008,0),dawn,sky)
             +vec3(0,0.048,0.08)*nf_line(d,0.002)*nf_haze(x/0.55);
      }
    `),
]);
