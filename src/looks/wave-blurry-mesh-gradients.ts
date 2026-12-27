// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { EASTER_GLOW, VELVET_BOKEH } from './seasons-in-focus.js';
import { stillLife } from './still-life.js';
import { LIQUID_CLOUD, VELVET_AURORA, COLOR_TIDE } from './colour-wash.js';
import { HORIZON_MELT, TWILIGHT_ORBS } from './evening-wash.js';
import { CATHEDRAL_GLOW } from './projected-glass.js';
import { NEON_HAZE, SPECTRUM } from './spectrum-wash.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { ATMOSPHERE } from './atmosphere.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Both studies keep the four liquid controls and the shipped Frame Code
// defaults. Saturation is applied to reflected light, leaving Silver neutral.
const LIGHT_STUDY = ATMOSPHERE + BOUNDED_LIGHT + glsl`
  vec3 washFilm(vec3 col) {
    vec3 color = mix(vec3(luma709(col)), col, u_p.w);
    float y = luma709(max(vec3(0.0),color));
    float excess = max(0.0,y-0.077);
    return max(vec3(0.0),color)*(0.077+excess/(1.0+excess/0.096))/max(0.077,y);
  }
`;

const PRISM_SILK_BLOOM = LIGHT_STUDY + glsl`
  // Folds radiate from a gathered seam. Sum their height gradients, then
  // shade the resulting surface normal instead of coloring the ridges.
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec4 seed = u_seed/64.0;
    float t=lightPhase(),travel=boundedTravel(1.497,1.021);
    float breath=u_p.z*swingAt(u_seed.y,t,travel);
    float gather=swingAt(u_seed.z+1.5707963,t,travel);
    float angle = 0.82+0.56*(seed.z-0.5);
    vec2 q = mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
    vec2 grad = vec2(0.0);
    float height = 0.0;
    float size = u_p.x;
    float bend = 0.15*sin(2.5*q.x+u_seed.z+0.37*breath);
    float pull = clamp((q.x+0.79)/1.38,0.0,1.0);
    float tension = pull*pull*(3.0-2.0*pull);
    float spacing = (0.11+0.18*tension)*size;
    float stretch = (0.18*6.0/1.38)*size*pull*(1.0-pull);
    float v = q.y-bend;
    float pleat = mix(0.47,1.07,smoothstep(0.05,0.96,u_complexity));
    for(int i=0;i<9;i++) {
      float k = float(i)-4.0;
      vec2 h = hash22(vec2(k,u_seed.y));
      float angleAlong=h.y*TAU+q.x*(1.1+h.x);
      float wave=swingAt(angleAlong,t,travel);
      float flow=u_p.y*(0.23*wave+0.31*gather);
      float center = spacing*(k+0.48*h.x) + flow + 0.067*cos(3.5*q.x+5.8*h.y);
      float w = spacing*(0.21+0.43*h.y);
      float x = (v-center)/w;
      float ridge = exp(-x*x)*(0.46+pleat*h.x)*(1.0+0.25*breath);
      float dx = -0.375*cos(2.5*q.x+u_seed.z+0.37*breath)
        +0.2345*sin(3.5*q.x+5.8*h.y)-0.23*u_p.y*(1.1+h.x)*swingAt(angleAlong+1.5707963,t,travel);
      dx -= stretch*(v-flow-0.067*cos(3.5*q.x+5.8*h.y))/spacing;
      grad += vec2(dx,1.0)*(-2.0*x*ridge);
      height += ridge;
    }
    // Directional slubs ride on the moving warp. Avoid high frequency
    // thread detail below the resolution where it can be sampled cleanly.
    vec2 yarn = vec2(q.x*4.7,74.0*(v-0.24*u_p.y*gather))+u_seed.zw;
    float nap = (airNoise(yarn)-0.5)*0.53 + (airNoise(2.3*yarn)-0.5)*0.36;
    float thread = airNoise(yarn*vec2(10.0,5.1))-0.5;
    thread *= smoothstep(450.0,1000.0,min(u_resolution.y,u_outputRes.y));
    vec3 n = normalize(vec3(grad+vec2(nap*0.049,0.041*thread),1.0));
    float sheen = dot(n,normalize(vec3(-0.14,0.54,1.0)));
    float edge = dot(n,normalize(vec3(0.37,-0.91,1.0)));
    float key = exp(-1.55*pow(abs(p.x-0.44*p.y+0.35*seed.w),2.0));
    vec3 blue = airTint(u_pal[1]);
    vec3 rose = airTint(u_pal[2]);
    vec3 gold = airTint(u_pal[3]);
    vec3 base = mix(blue,rose,smoothstep(-0.62,0.63,0.61*q.x+v));
    vec3 fibre = mix(base,gold,0.12+0.67*key);
    vec3 rim = mix(base,vec3(1.0),0.55);
    float light = exp2((nap*0.59+thread*0.78)*(0.5+u_complexity));
    vec3 col = u_pal[0]+base*(0.009+0.049*height);
    col += fibre*(0.092*pow(max(sheen,0.0),9.0)+0.48*pow(max(sheen,0.0),58.0))*key;
    col += (blue+0.22*rose)*0.21*pow(max(edge,0.0),11.0);
    col += 0.15*rim*pow(max(edge,0.0),157.0);
    col *= (0.29+0.71*smoothstep(0.0,0.9,height))*light;
    return washFilm(col);
  }
`;

const PRAYER_CLOUD_WASH = LIGHT_STUDY + glsl`
  // Only the final plume needs six octaves. Lower-frequency turbulence
  // transports the cloud and casts broad shadows through the nearby mist.
  float washCurl(vec2 q) {
    float sum = 0.51*airNoise(q);
    q = mat2(1.8,1.2,-1.2,1.8)*q;
    sum += 0.26*airNoise(q) + 0.13*airNoise(2.1*q);
    q = mat2(3.6,2.4,-2.4,3.6)*q;
    sum += 0.10*airNoise(q);
    return sum-0.5;
  }
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec4 seed = u_seed/64.0;
    float t=lightPhase(),travel=boundedTravel(1.539,1.031);
    vec2 wind=u_p.y*airWind(t)*travel;
    float breath=u_p.z*swingAt(u_seed.z,t,travel);
    vec3 jade = airTint(u_pal[1]);
    vec3 lilac = airTint(u_pal[2]);
    vec3 mint = airTint(u_pal[3]);
    // A large soft opening behind the mist. Reserve a calm diagonal between
    // two banks instead of stretching the near bank across the whole image.
    vec2 source = vec2(-0.47+0.51*(seed.w-0.5),0.47);
    vec2 d = p-source;
    float air = airCloud(p*vec2(2.8,2.1)+u_seed.xy+wind);
    float direction = d.x/max(0.22,0.67-p.y+0.22*d.x);
    float shafts = washCurl(vec2(direction*3.6+u_seed.x,u_seed.w+wind.x));
    float light = exp(-3.2*dot(d,d))*(1.0+0.23*breath)*exp2(2.1*air);
    light *= exp2(1.55*shafts);
    vec3 col = u_pal[0]+mix(jade,lilac,smoothstep(-0.84,0.72,p.x))*0.019;
    col += (jade*0.087+mint*0.103)*light;
    for (int i=0;i<3;i++) {
      float z = float(i)*0.5;
      float side = i==1 ? 1.0 : -1.0;
      vec2 q = p*(2.9-1.64*z)/u_p.x + u_seed.xy + vec2(5.8,9.4)*z;
      vec2 motion = wind*(1.5+1.26*z)*side;
      vec2 curl = vec2(washCurl(q+motion),washCurl(q.yx+motion.yx+3.1));
      vec2 plume = q+1.12*curl+motion*0.60;
      float billow = airCloud(plume*2.1);
      float wisp = (airNoise(plume*16.3 + 8.2*billow)-0.5)*(0.53+0.831*u_complexity);
      float bank = side*(p.y+0.43*p.x)-0.16-z*0.13;
      float depth = bank+0.54*curl.y+0.41*billow+breath*0.07+0.065*wisp;
      // Offset a sample toward the opening. Wisps exposed there catch the
      // strongest rim light, while denser foreground folds absorb behind it.
      float shadow = 0.54*(airNoise(plume*2.1-0.32*d)-0.5);
      float sun = exp(-5.7*max(0.0,depth+0.58*(shadow-billow)));
      float alpha = smoothstep(-0.17,0.27,depth);
      vec3 sky = mix(jade,lilac,0.5+0.36*side);
      vec3 fog = sky*(0.009+0.152*sun)+mint*(0.040+0.27*light)*sun;
      fog *= (1.1-0.66*z)*exp2(1.82*billow+0.39*wisp);
      col = mix(col,fog,0.93*alpha);
    }
    col += mint*light*0.024;
    return washFilm(col);
  }
`;

type WashSpec = {
  id: number; name: string; slug: string; palette: number;
  tags: readonly string[]; flow?: number; rate?: number; breath?: number;
};

function liquid(spec: WashSpec & { shader: string; version?: number }): LookManifest {
  return Object.freeze({
    id: spec.id, slug: spec.slug, name: spec.name, family: 'haze', version: spec.version ?? 3,
    composition: 'field', channels: ['E', 'W', 'O'],
    nativeRate: spec.rate ?? 0.035, nativeWinding: 1, nativeOsc: 1,
    breatheThreshold: 0.02, boilThreshold: 1.3, bitrateBoost: 1.35,
    defaultPaletteId: spec.palette, defaultFinishId: 0, tier: 'supporter', featured: true,
    params: [
      param('cloud-size', 'Cloud size', 0.75, 1.35, 1.0, true),
      param('liquid-flow', 'Liquid flow', 0.05, 0.45, spec.flow ?? 0.23, true),
      param('breathing', 'Breathing', 0.1, 0.95, spec.breath ?? 0.60, false),
      param('color-richness', 'Color richness', 0.70, 1.50, 1.12, false),
    ], fragmentSource: spec.shader, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['gradient', 'mesh', 'ultra-blurry', 'multicolor', 'liquid', ...spec.tags],
  } satisfies LookManifest);
}

export const WAVE_BLURRY_MESH_GRADIENTS: readonly LookManifest[] = Object.freeze([
  liquid({ id: 301, name: 'Liquid Cloud Drift', slug: 'liquid-cloud-drift', palette: 101,
    shader: LIQUID_CLOUD, version: 4, tags: ['worship', 'jewel'] }),
  liquid({ id: 302, name: 'Velvet Aurora Mesh', slug: 'velvet-aurora-mesh', palette: 63,
    shader: VELVET_AURORA, version: 4, tags: ['aurora', 'silk'] }),
  liquid({ id: 303, name: 'Sanctuary Color Tide', slug: 'sanctuary-color-tide', palette: 55,
    shader: COLOR_TIDE, version: 4, tags: ['ocean', 'rolling'] }),
  liquid({ id: 304, name: 'Prism Silk Bloom', slug: 'prism-silk-bloom', palette: 61,
    shader: PRISM_SILK_BLOOM, version: 3, tags: ['prism', 'warm-core', 'silk'] }),
  liquid({ id: 305, name: 'Horizon Glow Melt', slug: 'horizon-glow-melt', palette: 105,
    shader: HORIZON_MELT, version: 4, tags: ['atmosphere', 'horizon'] }),
  liquid({ id: 306, name: 'Twilight Orb Flow', slug: 'twilight-orb-flow', palette: 46,
    shader: TWILIGHT_ORBS, version: 4, breath: 0.9, tags: ['twilight', 'defocused'] }),
  stillLife(liquid({ id: 307, name: 'Cathedral Glass Glow', slug: 'cathedral-glass-glow', palette: 69,
    shader: CATHEDRAL_GLOW, tags: ['cathedral', 'jewel', 'stained-glass'] }), 'vitrail', 'projected-light'),
  stillLife(liquid({ id: 308, name: 'Christmas Velvet Bokeh', slug: 'christmas-velvet-bokeh', palette: 99,
    shader: VELVET_BOKEH, tags: ['christmas', 'crimson', 'emerald', 'gold'] }), 'tinsel', 'ornament'),
  stillLife(liquid({ id: 309, name: 'Easter Dawn Glow', slug: 'easter-dawn-glow', palette: 75,
    shader: EASTER_GLOW, tags: ['easter', 'dawn', 'rose', 'violet'] }), 'lilies', 'lily'),
  liquid({ id: 310, name: 'Youth Neon Haze', slug: 'youth-neon-haze', palette: 98,
    shader: NEON_HAZE, version: 4, flow: 0.30, rate: 0.06, tags: ['youth', 'electric', 'neon'] }),
  liquid({ id: 311, name: 'Prayer Cloud Wash', slug: 'prayer-cloud-wash', palette: 78,
    shader: PRAYER_CLOUD_WASH, flow: 0.10, breath: 0.32, rate: 0.015, version: 3, tags: ['prayer', 'communion', 'calm'] }),
  liquid({ id: 312, name: 'Spectrum Melt', slug: 'spectrum-melt', palette: 72,
    shader: SPECTRUM, version: 4, tags: ['spectrum', 'four-corner', 'modern'] }),
]);
