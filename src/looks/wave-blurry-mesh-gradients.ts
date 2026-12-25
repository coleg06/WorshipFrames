// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { ATMOSPHERE } from './atmosphere.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/**
 * Liquid light, with no masks, edges, rings, outlines, or black background.
 * Radius means the broad Gaussian falloff radius in short-side units (not a
 * geometric disc). Every cloud has infinite support; normalized OKLab weights
 * keep even distant corners colored. Complexity changes spatial arrangement,
 * never loop frequency. All evolution uses integer harmonics of loop phase.
 * The engine grade supplies output-space, triangular ±0.5/255 micro-dither;
 * do not add a second dither here, which would exceed that amplitude budget.
 */
const LIQUID_LIBRARY = /* glsl */ `
vec2 meshRotate(vec2 p, float a) {
  float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
}
// Keep the supplied hue and relative lightness, including the ground.
// A nearly neutral palette must never acquire an invented accent.
vec3 meshStop(int k) {
  vec3 lab=linearToOklab(u_pal[k]);
  lab.x=0.135+0.62*lab.x;
  lab.yz*=0.88*u_p.w;
  return lab;
}
vec3 meshGamut(vec3 lab) {
  // Continuous neutral-axis gamut compression: the smooth positive-part
  // keeps every channel positive without quantized chroma steps or contours.
  vec3 rgb=oklabToLinear(lab);
  float gray=lab.x*lab.x*lab.x;
  float low=min(rgb.r,min(rgb.g,rgb.b));
  float excess=0.5*(sqrt(low*low+0.000016)-low);
  rgb=mix(vec3(gray),rgb,gray/(gray+excess));
  // Smooth high-luminance shoulder, never a dark spatial lyric-zone mask.
  float y=luma709(rgb);
  rgb*=0.148/(0.148+max(0.0,y-0.115));
  return rgb;
}
vec3 renderLook(vec2 uv, vec2 fragNorm) {
  // Explicit endpoint canonicalization also handles a direct phase=1 probe.
  float t=(u_speed==0.0 || u_phase==1.0) ? 0.0 : u_theta;
  float wind=max(1.0,abs(u_wind));
  float osc=max(1.0,abs(u_osc));
  float seed=u_seed.x*0.071+u_seed.y*0.037+PHASE_BIAS;
  float depth=u_complexity;
  float reach=u_p.y*(0.60+0.65*depth);
  vec2 p=uv;
  // Broad, analytic liquid displacement, never fine fractal texture.
  p+=WARP*vec2(sin(2.1*uv.y+t*wind+seed),sin(1.6*uv.x-t*osc-seed));
  vec3 colors[4];
  for(int k=0;k<4;k++) colors[k]=meshStop(k);
  // A tiny colored prior is normalized with ALL clouds, never composited black.
  vec3 sum=0.002*(colors[0]+colors[1]+colors[2]+colors[3]);
  float total=0.008;
  for(int i=0;i<CLOUD_COUNT;i++) {
    int k=i%4;
    float f=float(i), a=float(k)*1.57079632679+LAYOUT;
    float layer=floor(f/4.0);
    float phi=seed+f*1.713;
    vec2 anchor;
    ANCHOR_BODY
    vec2 orbit=vec2(sin(t*wind+phi),cos(t*osc+phi*1.17));
    orbit+=0.30*vec2(cos(2.0*t*wind+phi),sin(2.0*t*osc-phi));
    vec2 center=anchor+reach*orbit*(0.68+0.18*layer);
    float breathe=0.5+0.5*sin(t*osc+phi+0.45);
    float radius=clamp(u_p.x*(RADIUS+0.10*layer)*(1.0+0.30*u_p.z*(breathe-0.5)),0.45,1.35);
    vec2 d=meshRotate(p-center,TILT+0.13*sin(t*wind+phi));
    d*=vec2(1.0,ELONGATION);
    float weight=exp(-2.8*dot(d,d)/(radius*radius));
    weight*=0.68+0.32*(0.5+0.5*cos(t*osc+phi*0.83));
    weight*=mix(1.0,0.58+0.48*depth,step(0.5,layer));
    WEIGHT_BODY
    sum+=weight*colors[k]; total+=weight;
  }
  vec3 lab=sum/total;
  // Raking light along a curved sheet. Its bright side and long soft
  // falloff move together, leaving space between adjacent folds.
  float arc=p.y*cos(TILT+0.48)+p.x*sin(TILT+0.48)
    +0.18*sin(2.6*p.x+seed+t*wind)+0.11*cos(3.0*p.y-t*osc);
  float sweep=arc*(3.4+1.7*depth)/u_p.x+LAYOUT+0.48*sin(t*osc+seed);
  float fold=0.5+0.5*cos(sweep+0.26*sin(sweep));
  float glow=exp(-3.5*pow(abs(sin(0.5*sweep)),2.0));
  lab.x=0.09+lab.x*(0.28+0.61*fold)+0.095*glow;
  lab.yz*=0.52+0.58*fold;
  FINISH_BODY
  return meshGamut(lab);
}
`;

// Both studies keep the four liquid controls and the shipped Frame Code
// defaults. Saturation is applied to reflected light, leaving Silver neutral.
const LIGHT_STUDY = ATMOSPHERE + glsl`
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
    float t = u_theta*u_wind;
    float breath = u_p.z*sin(u_theta*u_osc+u_seed.y);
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
      float wave = t+h.y*TAU+q.x*(1.1+h.x);
      float flow = u_p.y*(0.23*sin(wave)+0.31*cos(t+u_seed.z));
      float center = spacing*(k+0.48*h.x) + flow + 0.067*cos(3.5*q.x+5.8*h.y);
      float w = spacing*(0.21+0.43*h.y);
      float x = (v-center)/w;
      float ridge = exp(-x*x)*(0.46+pleat*h.x)*(1.0+0.25*breath);
      float dx = -0.375*cos(2.5*q.x+u_seed.z+0.37*breath)
        +0.2345*sin(3.5*q.x+5.8*h.y)-0.23*u_p.y*(1.1+h.x)*cos(wave);
      dx -= stretch*(v-flow-0.067*cos(3.5*q.x+5.8*h.y))/spacing;
      grad += vec2(dx,1.0)*(-2.0*x*ridge);
      height += ridge;
    }
    // Directional slubs ride on the moving warp. Avoid high frequency
    // thread detail below the resolution where it can be sampled cleanly.
    vec2 yarn = vec2(q.x*4.7,74.0*(v-0.24*u_p.y*cos(t+u_seed.z)))+u_seed.zw;
    float nap = (airNoise(yarn)-0.5)*0.53 + (airNoise(2.3*yarn)-0.5)*0.36;
    float thread = airNoise(yarn*vec2(10.0,5.1))-0.5;
    thread *= smoothstep(450.0,1000.0,u_resolution.y);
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
    vec2 wind = u_p.y*airWind(u_theta*u_wind);
    float breath = u_p.z*sin(u_theta*u_osc+u_seed.z);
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
      float wisp = airNoise(plume*16.3 + 8.2*billow)-0.5;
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

type LiquidSpec = WashSpec & {
  clouds: number; radius: number; elongation: number; tilt: number;
  layout: number; warp: number; anchor: string;
  finish?: string; weight?: string; phaseBias?: number;
};

const CORNERS = `anchor=vec2(0.69*cos(a),0.39*sin(a));
    anchor+=0.12*layer*vec2(cos(phi),sin(phi));`;

function liquid(spec: LiquidSpec | (WashSpec & { shader: string })): LookManifest {
  const number = (n: number): string => Number.isInteger(n) ? `${n}.0` : String(n);
  const source = 'shader' in spec ? spec.shader : LIQUID_LIBRARY
    .replaceAll('PHASE_BIAS', number(spec.phaseBias ?? 0))
    .replaceAll('WARP', number(spec.warp))
    .replaceAll('CLOUD_COUNT', String(spec.clouds))
    .replaceAll('LAYOUT', number(spec.layout))
    .replaceAll('ANCHOR_BODY', spec.anchor)
    .replaceAll('RADIUS', number(spec.radius))
    .replaceAll('ELONGATION', number(spec.elongation))
    .replaceAll('TILT', number(spec.tilt))
    .replaceAll('FINISH_BODY', spec.finish ?? '')
    .replaceAll('WEIGHT_BODY', spec.weight ?? '');
  return Object.freeze({
    id: spec.id, slug: spec.slug, name: spec.name, family: 'haze', version: 2,
    composition: 'field', channels: ['E', 'W', 'O'],
    nativeRate: spec.rate ?? 0.035, nativeWinding: 1, nativeOsc: 1,
    breatheThreshold: 0.02, boilThreshold: 1.3, bitrateBoost: 1.35,
    defaultPaletteId: spec.palette, defaultFinishId: 0, tier: 'supporter', featured: true,
    params: [
      param('cloud-size', 'Cloud size', 0.75, 1.35, 1.0, true),
      param('liquid-flow', 'Liquid flow', 0.05, 0.45, spec.flow ?? 0.23, true),
      param('breathing', 'Breathing', 0.1, 0.95, spec.breath ?? 0.60, false),
      param('color-richness', 'Color richness', 0.70, 1.50, 1.12, false),
    ], fragmentSource: source, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['gradient', 'mesh', 'ultra-blurry', 'multicolor', 'liquid', ...spec.tags],
  } satisfies LookManifest);
}

export const WAVE_BLURRY_MESH_GRADIENTS: readonly LookManifest[] = Object.freeze([
  liquid({ id: 301, name: 'Liquid Cloud Drift', slug: 'liquid-cloud-drift', palette: 101,
    clouds: 8, radius: 0.66, elongation: 1, tilt: 0, layout: 0.76, warp: 0.11,
    anchor: CORNERS,
    finish: `// Offset pools of light diffuse into a darker ground.
  vec2 d1=(p-vec2(-0.48,0.31)-reach*vec2(cos(t*wind),sin(t*wind)))/u_p.x;
  vec2 d2=(p-vec2(0.44,-0.25)+reach*vec2(sin(t*osc),cos(t*osc)))/u_p.x;
  float pools=exp(-6.0*dot(d1,d1))+exp(-10.0*dot(d2,d2));
  lab=mix(colors[0],lab,0.24+0.72*pools);
  lab.x+=0.12*pools;`, tags: ['worship', 'jewel'] }),
  liquid({ id: 302, name: 'Velvet Aurora Mesh', slug: 'velvet-aurora-mesh', palette: 63,
    clouds: 6, radius: 0.73, elongation: 1.65, tilt: -0.65, layout: 0.2, warp: 0.15,
    anchor: `anchor=vec2((float(k)-1.5)*0.55,(float(k)-1.5)*0.10);
    anchor.y+=0.20*(layer-0.5);`, finish: `// A second curtain catches the light on the opposite side.
  float rib=exp(-6.0*pow(abs(sin(1.15*sweep+0.4)),2.0));
  lab=mix(lab,colors[3],0.38*rib);
  lab.x+=0.075*rib;`, tags: ['aurora', 'silk'] }),
  liquid({ id: 303, name: 'Sanctuary Color Tide', slug: 'sanctuary-color-tide', palette: 55,
    clouds: 8, radius: 0.76, elongation: 1.5, tilt: 0.16, layout: 0, warp: 0.18,
    anchor: `anchor=vec2((float(k)-1.5)*0.57,0.28*sin(float(k)*2.2+layer*2.1));`,
    finish: `float crest=p.y+0.24*cos(3.7*p.x+0.42*sin(t*osc+seed));
  float foam=exp(-42.0*crest*crest);
  lab=mix(lab,colors[2],0.56*foam);
  lab.x+=0.08*foam;`, tags: ['ocean', 'rolling'] }),
  liquid({ id: 304, name: 'Prism Silk Bloom', slug: 'prism-silk-bloom', palette: 61,
    shader: PRISM_SILK_BLOOM, tags: ['prism', 'warm-core', 'silk'] }),
  liquid({ id: 305, name: 'Horizon Glow Melt', slug: 'horizon-glow-melt', palette: 105,
    clouds: 8, radius: 0.77, elongation: 1.3, tilt: 0, layout: 0, warp: 0.12,
    phaseBias: 0.5, anchor: `anchor=vec2((float(k%2)-0.5)*1.22,(float(k/2)-0.5)*0.82);
    anchor.y+=0.12*sin(t*osc+phi);`, finish: `float horizon=p.y+0.12*sin(p.x*2.5+t*wind);
  lab=mix(lab,colors[0],0.64*smoothstep(0.0,0.50,abs(horizon)));
  lab.x+=0.11*exp(-80.0*horizon*horizon);`, tags: ['atmosphere', 'horizon'] }),
  liquid({ id: 306, name: 'Twilight Orb Flow', slug: 'twilight-orb-flow', palette: 46,
    clouds: 10, radius: 0.60, elongation: 0.9, tilt: 0.4, layout: 0.8, warp: 0.11,
    anchor: `anchor=vec2(0.72*cos(a),0.40*sin(a));
    anchor+=0.15*layer*vec2(cos(phi),sin(phi));`, breath: 0.9,
    tags: ['twilight', 'defocused'] }),
  liquid({ id: 307, name: 'Cathedral Glass Glow', slug: 'cathedral-glass-glow', palette: 69,
    clouds: 8, radius: 0.65, elongation: 0.87, tilt: -0.2, layout: -0.8, warp: 0.10,
    anchor: CORNERS, tags: ['cathedral', 'jewel', 'stained-glass'] }),
  liquid({ id: 308, name: 'Christmas Velvet Bokeh', slug: 'christmas-velvet-bokeh', palette: 99,
    clouds: 10, radius: 0.64, elongation: 1.1, tilt: -0.3, layout: 0.83, warp: 0.10,
    weight: 'if(k==2) weight*=2.0; if(k==0) weight*=0.8;', anchor: `anchor=vec2(0.74*cos(a),0.42*sin(a));
    anchor+=0.13*layer*vec2(cos(phi),sin(phi));`,
    finish: `// Broad sub-perceptual defocused shimmer, never points or star glyphs.
  float shimmer=sin(p.x*9.0+t*wind+seed)*sin(p.y*8.0-t*osc);
  lab.x+=0.0025*shimmer*(0.4+0.6*depth);`,
    tags: ['christmas', 'crimson', 'emerald', 'gold'] }),
  liquid({ id: 309, name: 'Easter Dawn Glow', slug: 'easter-dawn-glow', palette: 75,
    clouds: 8, radius: 0.66, elongation: 1.1, tilt: 0.10, layout: 0, warp: 0.12,
    phaseBias: 0.5, anchor: `// GL y points upward: violet below, gold/rose above.
    anchor=vec2((float(k%2)-0.5)*1.14,mix(-0.43,0.43,float(k)/3.0));
    anchor.x+=0.11*layer;`,
    tags: ['easter', 'dawn', 'rose', 'violet'] }),
  liquid({ id: 310, name: 'Youth Neon Haze', slug: 'youth-neon-haze', palette: 98,
    clouds: 8, radius: 0.57, elongation: 1.1, tilt: 0.2, layout: 0.7, warp: 0.18,
    anchor: CORNERS, flow: 0.30, rate: 0.06,
    tags: ['youth', 'electric', 'neon'] }),
  liquid({ id: 311, name: 'Prayer Cloud Wash', slug: 'prayer-cloud-wash', palette: 78,
    shader: PRAYER_CLOUD_WASH, flow: 0.10, breath: 0.32, rate: 0.015,
    tags: ['prayer', 'communion', 'calm'] }),
  liquid({ id: 312, name: 'Spectrum Melt', slug: 'spectrum-melt', palette: 72,
    clouds: 9, radius: 0.66, elongation: 1, tilt: 0, layout: 0.8, warp: 0.16,
    anchor: `anchor=vec2(0.75*cos(a),0.43*sin(a));
    if(i==8) anchor=vec2(0.14*sin(t*wind+seed),0.12*cos(t*osc+seed));`,
    tags: ['spectrum', 'four-corner', 'modern'] }),
]);
