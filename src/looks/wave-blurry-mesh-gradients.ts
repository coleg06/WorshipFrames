// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { RADIANCE } from './radiance.js';
import { ATMOSPHERE } from './atmosphere.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Smooth washes are exposed like projected light. Each study has its own
// geometry and motion. Wide, soft sources can overlap, while the unlit
// space between them retains the palette ground.
const WASH = RADIANCE + glsl`
  vec2 washPoint(vec2 fn){
    float scale=u_resolution.x/u_resolution.y;
    vec2 p=(fn-0.5)*vec2(mix(1.78,scale,0.37),1.0);
    float t=TAU*drift();
    float breath=1.0+0.06*u_p.z*sin(t+u_seed.x);
    return p*(0.81+0.38*u_complexity)/(u_p.x*breath);
  }
  vec2 washMotion(){
    float t=TAU*drift();
    // A shared phase keeps the two axes in quadrature. Independently
    // seeded axes used to stall and surge on nearly diagonal paths.
    vec2 arc=turn(u_seed.w)*(vec2(sin(t),cos(t))+0.105*vec2(cos(2.0*t),sin(2.0*t)));
    return u_p.y*(arc+0.08*reach()*turn(u_seed.w)*orbit(t));
  }
  float washHalo(vec2 p, float x,float y){
    return spot(p*vec2(x,y));
  }
  vec3 washPrint(vec3 color,vec2 fn) {
    vec3 c=max(vec3(0),mix(vec3(luma709(color)),color,u_p.w));
    // Feather illumination along the direction of the wash. A soft
    // shoulder controls peaks without stamping an oval into the gradient.
    c*=0.66+0.24*dot(fn-0.5,vec2(0.43,0.91));
    float y=luma709(c);
    float knee=0.159;
    float soft=1.0/sqrt(1.0+(y*y)/(knee*knee));
    return u_pal[0]*0.54+c*soft;
  }
`;
const LIQUID_CLOUD = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=washPoint(fn),m=turn(0.62)*washMotion();
    vec2 q=turn(-0.24)*(p+0.52*m);
    float atmosphere=brush(q*1.51+u_seed.xz);
    float plume=brush(q*2.6-1.3*m+u_seed.yx);
    vec2 v=q+vec2(atmosphere,plume)*0.125;
    float key=washHalo(v+vec2(0.62,-0.25),1.46,3.7);
    float fill=washHalo(v-vec2(0.61,0.41)-0.39*m,2.34,3.1);
    float pool=washHalo(v-vec2(0.39,-0.29)+0.71*m,3.34,5.16);
    vec3 c=gel(u_pal[1])*(0.063+0.56*key);
    c+=gel(u_pal[2])*(0.42*fill+0.38*pool);
    c+=u_pal[3]*pool*pool*0.38;
    return washPrint(c*exp2(0.72*atmosphere),fn);
  }
`;
const VELVET_AURORA = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 q=turn(0.38)*washPoint(fn),m=washMotion();
    float t=TAU*drift();
    vec3 c=gel(u_pal[1])*0.021;
    for(int i=0;i<4;i++){
      float k=float(i);
      float wave=sin(q.x*2.56+0.73*k+t+u_seed.w);
      float base=q.y+0.14*wave+0.43-0.26*k+0.37*m.y;
      float x=q.x+0.54*sin(t+1.74*k);
      float w=0.067+0.088*bell(x*1.6);
      float rim=bell(base/w);
      vec3 gelColor=dye(gel(u_pal[1]),gel(u_pal[2]),0.46+0.52*cos(3.71*k+1.8*x));
      c*=0.38+0.62*smoothstep(-0.05,0.29,abs(base));
      c+=gelColor*(0.017+0.39*rim+0.054*bell((base-0.094)*5.0))*(0.28+0.72*bell(1.2*x));
      c+=u_pal[3]*0.236*bell((base+0.056)*25.0)*bell(2.55*x);
    }
    return washPrint(c,fn);
  }
`;
const COLOR_TIDE = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 q=washPoint(fn),m=washMotion();
    float t=TAU*drift();
    vec3 c=gel(u_pal[1])*0.035;
    for(int i=0;i<4;i++){
      float k=float(i);
      float x=q.x-0.78*k;
      float y=q.y-0.24+0.164*k-0.219*sin(2.51*x+t+u_seed.x)-0.073*cos(4.2*x-2.0*t);
      y+=0.34*m.x;
      float glow=bell((q.x-0.54*cos(k*1.81+t))*2.15);
      vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),0.32+0.63*glow);
      float mask=1.0-smoothstep(-0.08,0.047,y);
      vec3 water=tint*(0.047+0.157*exp(-abs(y)*5.85)+0.2*bell(9.0*y)*glow);
      water+=u_pal[3]*0.27*glow*bell(y*29.0);
      c=mix(c,water,mask)+tint*0.046*bell(10.0*y);
    }
    return washPrint(c,fn);
  }
`;
const HORIZON_MELT = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=washPoint(fn),m=washMotion();
    float t=TAU*drift();
    float line=p.y+0.232+0.057*sin(2.6*p.x+t)+0.24*m.y;
    float source=bell((p.x-0.41-0.81*m.x)*2.4);
    vec3 c=gel(u_pal[1])*(0.039+0.16*bell((line-0.18)*4.7));
    c+=gel(u_pal[2])*bell(line*8.74)*(0.165+0.34*source);
    c+=u_pal[3]*(0.43*source*bell(line*27.0)+0.098*bell((line+0.046)*11.4));
    float fill=washHalo(p+vec2(0.61,-0.35)+m,2.04,4.8);
    c*=0.47+0.58*source;
    c+=u_pal[3]*0.24*source*bell((line-0.051)*9.6);
    c+=gel(u_pal[1])*0.12*washHalo(p+vec2(0.74,0.47)+m,2.1,8.6);
    return washPrint(c+gel(u_pal[2])*fill*0.14,fn);
  }
`;
const TWILIGHT_ORBS = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=washPoint(fn),m=washMotion();
    float t=TAU*drift();
    vec3 c=gel(u_pal[1])*0.054;
    for(int i=0;i<9;i++){
      float k=float(i);
      vec2 h=hash22(u_seed.xy+k);
      vec2 center=0.82*(h-0.5)*vec2(2.5,1.5)+turn(k)*m;
      float r=0.19+0.24*h.x+0.064*sin(t+u_seed.x+2.4*k);
      float s=length(p-center)/r;
      float rim=bell((s-0.60)/(0.39+0.28*h.y));
      vec3 tint=mix(gel(u_pal[2]),gel(u_pal[3]),h.y);
      c*=1.0-0.44*bell(1.16*s);
      c+=tint*(0.059*rim+0.131*bell(s*1.34));
    }
    return washPrint(c,fn);
  }
`;
const CATHEDRAL_GLOW = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=turn(-0.39)*washPoint(fn),m=washMotion();
    q.x+=0.16*q.y*q.y+0.08*sin(q.y*3.1+TAU*drift());
    vec3 c=gel(u_pal[1])*0.023;
    for(int i=0;i<8;i++){
      float k=float(i);
      float phase=k*1.9+TAU*drift();
      float y=0.48*sin(phase+u_seed.x);
      float x=(k-3.5)*0.26+0.69*m.x+0.076*cos(phase);
      float broad=washHalo(q-vec2(x,y),7.0,2.7);
      float narrow=washHalo(q-vec2(x+0.061,y),24.0,3.1);
      vec3 tint=i%3==0 ? gel(u_pal[1]) : (i%3==1 ? gel(u_pal[2]) : gel(u_pal[3]));
      c+=tint*(0.29*broad+0.13*narrow);
    }
    return washPrint(c,fn);
  }
`;
const VELVET_BOKEH = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=washPoint(fn),m=washMotion();
    float t=TAU*drift();
    float fold=0.51+0.37*sin(3.86*p.x+0.95*sin(3.47*p.y+t));
    vec3 c=dye(gel(u_pal[1]),gel(u_pal[2]),smoothstep(-0.21,0.64,p.x+0.19*m.x))*(0.034+0.153*fold);
    for(int i=0;i<13;i++){
      float k=float(i);
      vec2 h=hash22(u_seed.yz+1.726*k);
      vec2 center=vec2(2.35,1.23)*(h-0.5)+0.55*turn(k)*m;
      float r=0.08+0.18*h.y+0.032*sin(t+k);
      float d=length(center-p)/r;
      float lamp=bell(d)*(0.21+0.37*h.x);
      vec3 light=mix(gel(u_pal[1]),gel(u_pal[3]),0.22+0.76*h.y);
      c+=light*lamp;
    }
    return washPrint(c,fn);
  }
`;
const EASTER_GLOW = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=turn(-0.25)*washPoint(fn),m=washMotion();
    vec2 v=p+vec2(0.68,-0.74)+0.65*m;
    float r=length(v*vec2(1,1.26));
    float ring=bell((r-0.59)*5.2);
    vec3 c=gel(u_pal[1])*(0.086+0.12*bell((r-1.26)*3.4));
    c+=gel(u_pal[2])*(0.31*ring+0.24*bell(r*1.36));
    c+=u_pal[3]*0.65*bell(r*1.91);
    float reflection=washHalo(p-vec2(0.65,-0.34)-m,2.1,6.2);
    return washPrint(c+gel(u_pal[2])*0.16*reflection,fn);
  }
`;
const NEON_HAZE = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=turn(-0.71)*washPoint(fn),m=washMotion();
    float t=TAU*drift();
    float vapor=brush(q*1.87-m+u_seed.xy);
    q.y+=0.32*m.x+0.069*vapor;
    float x=q.x*0.31;
    float spark=bell((q.y+x*0.24-0.22)*12.5)*bell(1.7*(q.x-m.y));
    vec3 c=gel(u_pal[1])*(0.069+0.38*bell((q.y+0.33)*6.46));
    c+=gel(u_pal[2])*(0.28*bell((q.y-0.34)*5.5)+0.21*spark);
    c+=u_pal[3]*(0.21*spark+0.17*washHalo(q-vec2(-0.56,0.43)-m,3.4,6.6));
    return washPrint(c*exp2(vapor*1.4),fn);
  }
`;
const SPECTRUM = WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=washPoint(fn),m=turn(-0.71)*washMotion();
    vec2 q=turn(0.59+0.36*m.y)*(p-0.47*m);
    float d=q.y+0.124*brush(q*1.4+u_seed.xy);
    float s=0.143+0.185*abs(q.x);
    vec3 c=u_pal[0]+gel(u_pal[1])*0.047;
    c+=gel(u_pal[1])*bell((d-0.68*s)/s)*0.38;
    c+=gel(u_pal[2])*bell((d+0.88*s)/s)*0.42;
    c+=u_pal[3]*bell(d/(s*0.53))*0.22;
    float fade=1.0-0.89*washHalo(q-vec2(0.13,0),2.92,3.9);
    return washPrint(c*fade,fn);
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
    shader: LIQUID_CLOUD, tags: ['worship', 'jewel'] }),
  liquid({ id: 302, name: 'Velvet Aurora Mesh', slug: 'velvet-aurora-mesh', palette: 63,
    shader: VELVET_AURORA, tags: ['aurora', 'silk'] }),
  liquid({ id: 303, name: 'Sanctuary Color Tide', slug: 'sanctuary-color-tide', palette: 55,
    shader: COLOR_TIDE, tags: ['ocean', 'rolling'] }),
  liquid({ id: 304, name: 'Prism Silk Bloom', slug: 'prism-silk-bloom', palette: 61,
    shader: PRISM_SILK_BLOOM, version: 2, tags: ['prism', 'warm-core', 'silk'] }),
  liquid({ id: 305, name: 'Horizon Glow Melt', slug: 'horizon-glow-melt', palette: 105,
    shader: HORIZON_MELT, tags: ['atmosphere', 'horizon'] }),
  liquid({ id: 306, name: 'Twilight Orb Flow', slug: 'twilight-orb-flow', palette: 46,
    shader: TWILIGHT_ORBS, breath: 0.9, tags: ['twilight', 'defocused'] }),
  liquid({ id: 307, name: 'Cathedral Glass Glow', slug: 'cathedral-glass-glow', palette: 69,
    shader: CATHEDRAL_GLOW, tags: ['cathedral', 'jewel', 'stained-glass'] }),
  liquid({ id: 308, name: 'Christmas Velvet Bokeh', slug: 'christmas-velvet-bokeh', palette: 99,
    shader: VELVET_BOKEH, tags: ['christmas', 'crimson', 'emerald', 'gold'] }),
  liquid({ id: 309, name: 'Easter Dawn Glow', slug: 'easter-dawn-glow', palette: 75,
    shader: EASTER_GLOW, tags: ['easter', 'dawn', 'rose', 'violet'] }),
  liquid({ id: 310, name: 'Youth Neon Haze', slug: 'youth-neon-haze', palette: 98,
    shader: NEON_HAZE, flow: 0.30, rate: 0.06, tags: ['youth', 'electric', 'neon'] }),
  liquid({ id: 311, name: 'Prayer Cloud Wash', slug: 'prayer-cloud-wash', palette: 78,
    shader: PRAYER_CLOUD_WASH, flow: 0.10, breath: 0.32, rate: 0.015, version: 2, tags: ['prayer', 'communion', 'calm'] }),
  liquid({ id: 312, name: 'Spectrum Melt', slug: 'spectrum-melt', palette: 72,
    shader: SPECTRUM, tags: ['spectrum', 'four-corner', 'modern'] }),
]);
