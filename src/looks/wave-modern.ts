// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/**
 * Modern stage studies. Motion uses integer Fourier periods, anchored torus
 * noise, or closed oscillations; no finite image-sum wraps or animated hashes.
 * The shared shoulder reserves the middle 70% of the picture at L < 0.25,
 * even with a custom palette. Highlights belong to the upper/lower edges.
 */
function stageSource(id: number, source: string): string {
  return `
float wf${id}_theta() { return u_speed == 0.0 ? 0.0 : u_theta; }
float wf${id}_wind() { return u_speed == 0.0 ? 0.0 : u_wind; }
float wf${id}_osc() { return u_speed == 0.0 ? 0.0 : u_osc; }
float wf${id}_radius() { return u_speed == 0.0 ? 0.0 : u_R; }
float wf${id}_px() { return 1.0 / max(u_pxScale * min(u_resolution.x, u_resolution.y), 1.0); }
vec3 wf${id}_color(vec3 c, vec2 fn) {
  vec3 lab = linearToOklab(c);
  float edge = smoothstep(0.35, 0.49, abs(fn.y - 0.5));
  float ceiling = mix(0.239, 0.56, edge);
  // A smooth high-order shoulder preserves dark surface relief and caps light.
  float inputL = max(lab.x, 0.0);
  float L = inputL / pow(1.0 + pow(inputL / ceiling, 8.0), 0.125);
  lab *= L / max(lab.x, 0.00001);
  c = max(oklabToLinear(lab), vec3(0.0));
  // Bound mean luminance independently of hue and palette choice.
  return c / (1.0 + luma709(c) / 0.1);
}
vec3 wf${id}_stage(float tone, vec2 fn) {
  return wf${id}_color(samplePalette(clamp(tone, 0.0, 1.0)), fn);
}
` + source;
}

const HORIZON_PLANES_SOURCE = stageSource(25, glsl`
  // Integer spatial harmonics translate 1, 2, and 3 tile periods per winding.
  // No fract-and-resample seam: the ridge itself is a periodic Fourier field.
  float wf25_ridge(float a, float seed) {
    return 0.055 * sin(a + seed) + 0.023 * sin(2.0*a - seed)
         + 0.011 * cos(3.0*a + 0.7*seed);
  }
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float phase = wf25_theta() * wf25_wind();
    float soft = max(0.009, wf25_px() * mix(3.0, 5.0, u_cameraSafe));
    float sky = exp(-pow((fragNorm.y - 0.22) / 0.17, 2.0));
    float tone = 0.018 + 0.3 * u_p.y * sky;
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float a = TAU * uv.x / u_p.x - (f + 1.0) * phase;
      float height = -0.18 - 0.105*f + wf25_ridge(a, u_seed.x + 1.7*f);
      float ridge = 1.0 - smoothstep(-soft, soft, uv.y - height);
      tone = mix(tone, 0.21 - 0.065*f, ridge);
      float mist = exp(-pow((uv.y - height) / (0.045 + soft), 2.0));
      tone += u_p.z * 0.07 * mist;
    }
    return (wf25_stage(tone, fragNorm)) * wfLayer;
  }
`);

const LIGHT_BARS_SOURCE = stageSource(26, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float px = wf26_px();
    float pitch = max(u_p.x / wfDensity(), mix(32.0, 48.0, u_cameraSafe) * px);
    float a = TAU * (uv.x / pitch + u_seed.x / 64.0);
    // Angular Gaussian width converts back to >= 3 output px sigma (5 safe).
    float width = max(u_p.y, TAU * mix(3.0, 5.0, u_cameraSafe) * px / pitch);
    // Analytic periodic Gaussian: no cell discontinuity, even in derivatives.
    float d = (1.0 - cos(a)) / max(width * width, 0.001);
    float resolve = smoothstep(3.0, 6.0, pitch / (px * max(u_pxScale, 0.001)));
    float wave = 0.5 + 0.5*cos(0.7*uv.x - wf26_wind()*wf26_theta());
    float breath = 0.3 + 0.7*wave*wave;
    float fall = 0.45 + 0.55*pow(abs(2.0*fragNorm.y - 1.0), 2.0);
    float core = exp(-d) + 0.12*u_p.z*exp(-d*0.12);
    float tone = 0.015 + 0.68*resolve*core*breath*fall;
    return (wf26_stage(tone, fragNorm)) * wfLayer;
  }
`);

const CONTOUR_LINES_SOURCE = stageSource(27, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 p = uv*u_p.x + vec2(4.7, 1.8);
    float terrain = pfbm(p, wf27_theta(), wf27_radius(), 3, 1.1, u_seed.xy);
    float h = uv.y*0.7 + terrain*0.65;
    float bands = u_p.y;
    float field = h*bands;
    float grad = max(length(vec2(dFdx(field), dFdy(field))), 0.00001);
    // Distances and AA widths in render pixels; requested width is output px.
    float linePx = max(u_p.z, mix(3.0, 5.0, u_cameraSafe)) / max(u_pxScale, 0.001);
    float dist = abs(sin(PI*field)) / (PI*grad);
    float aa = mix(0.8, 1.25, u_cameraSafe);
    float line = 1.0 - smoothstep(linePx*0.5, linePx*0.5 + aa, dist);
    float resolve = 1.0 - smoothstep(0.08, 0.22, grad);
    // Line-to-stock contrast stays below 0.25, including at parameter extremes.
    vec3 stock = wf27_stage(0.14 + 0.025*terrain, fragNorm);
    return (stock * (1.0 - min(u_p.w, 0.25)*line*resolve)) * wfLayer;
  }
`);

const BRUSHED_BRONZE_SOURCE = stageSource(28, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float pitch = max(u_p.x / wfDensity(), mix(8.0, 12.0, u_cameraSafe));
    float resolve = smoothstep(2.5, 5.0, pitch / max(u_pxScale, 0.001));
    vec2 op = fragNorm*u_outputRes;
    // Satin striations are fixed to the surface, never reseeded per frame.
    float brush = sin(TAU*op.y/pitch + 0.3*sin(uv.x*3.0));
    // Start the loop during a light sweep so the wrap does not coincide with a turn.
    float a = wf28_wind()*wf28_theta() + 0.7;
    vec2 keyA = vec2(-0.6 + 0.4*(cos(a)-1.0), 0.3 + 0.15*sin(a));
    vec2 keyB = vec2(0.8 - 0.3*(cos(a)-1.0), -0.25 + 0.18*sin(a));
    vec2 da = (uv-keyA)/vec2(u_p.y, 0.65);
    vec2 db = (uv-keyB)/vec2(0.7*u_p.y, 0.9);
    float light = exp(-dot(da,da)) + 0.55*exp(-dot(db,db));
    float grain = 1.0 + resolve*u_p.z*0.06*brush;
    float tone = (0.06 + 0.38*light)*grain;
    return (wf28_stage(tone, fragNorm)) * wfLayer;
  }
`);

const FOLDED_PAPER_SOURCE = stageSource(29, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float pitch = max(u_p.x / wfDensity(), mix(40.0, 56.0, u_cameraSafe)*wf29_px());
    float a = TAU*uv.x/pitch + u_seed.x/64.0;
    // Rounded triangular pleats: finite normals, no hard crease or outline.
    float slope = sin(a) / sqrt(0.12 + sin(a)*sin(a));
    vec3 n = normalize(vec3(u_p.y*slope, 0.12*sin(uv.y*2.0), 1.0));
    float swing = u_p.z*sin(wf29_osc()*wf29_theta());
    vec3 key = normalize(vec3(-0.8 + swing, 0.25, 0.45));
    float lambert = 0.5 + 0.5*dot(n,key);
    float grazing = pow(lambert, 2.0);
    float window = 0.35 + 0.65*exp(-pow((uv.x+0.35)/0.9, 2.0));
    return (wf29_stage(0.025 + 0.47*grazing*window, fragNorm)) * wfLayer;
  }
`);

const SPECTRAL_CURTAIN_SOURCE = stageSource(30, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float theta = wf30_theta();
    float pitch = max(u_p.x / wfDensity(), mix(40.0, 56.0, u_cameraSafe)*wf30_px());
    float billow = pfbm(uv*vec2(1.0, 0.45), theta, wf30_radius(), 3, 1.1, u_seed.xy);
    float sway = u_p.y*(sin(uv.y*2.1 + wf30_osc()*theta) + 0.6*billow);
    float a = TAU*(uv.x + 0.08*sway)/pitch;
    float fold = 0.5 + 0.5*cos(a + 0.35*sin(a));
    float velvet = fold*fold*fold;
    float fall = 0.45 + 0.55*fragNorm.y;
    float pool = exp(-pow((fragNorm.y-0.12)/0.2, 2.0));
    return (wf30_stage(0.018 + u_p.z*(0.35*velvet*fall + 0.08*pool), fragNorm)) * wfLayer;
  }
`);

const AURORA_RIBBON_SOURCE = stageSource(31, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float theta = wf31_theta()*wf31_osc();
    float side = u_p.z;
    float mid = mix(0.16, 0.84, side);
    float path = mid + 0.035*sin(uv.x*2.3 + theta)
               + 0.018*sin(uv.x*4.6 - theta);
    float width = max(u_p.x, mix(8.0, 12.0, u_cameraSafe)*wf31_px());
    float d = (fragNorm.y-path)/width;
    float silk = exp(-d*d) * (0.65 + 0.35*cos(uv.x*1.7 - theta));
    float scatter = exp(-d*d*0.1);
    float centerRoom = smoothstep(0.19, 0.32, abs(fragNorm.y-0.5));
    float energy = centerRoom*u_p.y*(0.65*silk + 0.06*scatter);
    // A fixed accent hue with intensity variation, never a hue-cycling rainbow.
    vec3 c = mix(u_pal[0], samplePalette(0.64), energy);
    return (wf31_color(c, fragNorm)) * wfLayer;
  }
`);

const ECLIPSE_RIM_SOURCE = stageSource(32, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    vec2 view = u_resolution/min(u_resolution.x,u_resolution.y);
    float a = wf32_wind()*wf32_theta() + 0.8;
    vec2 light = vec2(cos(a), sin(a));
    vec2 center = vec2(u_p.z*view.x, -0.35*view.y) + 0.075 * vec2(light.y, -light.x);
    vec2 p = uv-center;
    float r = length(p);
    vec2 normal = p/max(r, 0.00001);
    // Ambient light keeps the drifting rim visible while the bright side is offscreen.
    float facing = 0.18 + 0.82 * exp(2.4 * (dot(normal, light) - 1.0));
    float width = max(u_p.y, mix(6.0, 10.0, u_cameraSafe)*wf32_px());
    float d = (r-u_p.x)/width;
    float rim = exp(-d*d)*facing;
    float atmosphere = exp(-d*d*0.035)*facing;
    float body = 1.0 - smoothstep(u_p.x-width, u_p.x+width, r);
    return (wf32_stage(0.018*(1.0-0.7*body) + 0.75*rim + 0.1*atmosphere, fragNorm)) * wfLayer;
  }
`);

const ARCH_COLONNADE_SOURCE = stageSource(33, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float pitch = max(u_p.x / wfDensity(), mix(80.0, 112.0, u_cameraSafe)*wf33_px());
    float a = TAU*uv.x/pitch;
    // A smooth barrel vault descends into piers; all edges are light gradients.
    float vault = 0.08 + u_p.y*(0.5 + 0.5*cos(a));
    float soft = max(0.045, mix(6.0, 10.0, u_cameraSafe)*wf33_px());
    float arch = exp(-pow((uv.y-vault)/soft, 2.0));
    float pier = exp(-7.0*(1.0+cos(a)));
    float under = 1.0-smoothstep(vault-soft, vault+soft, uv.y);
    float sweep = 0.5 + 0.5*cos(uv.x*1.1 - wf33_wind()*wf33_theta());
    float key = 0.25 + 0.75*sweep*sweep;
    float shape = 0.45*arch + 0.18*pier*under;
    return (wf33_stage(0.02 + u_p.z*shape*key, fragNorm)) * wfLayer;
  }
`);

const PRISM_FLUTES_SOURCE = ATMOSPHERE + glsl`
  // A long studio softbox seen through polished, bevel-ground glass.
  // The grooves stay registered to the seed while the illumination travels.
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec4 seed = u_seed / 64.0;
    float t = u_theta*u_osc;
    float angle = 0.44*(seed.z-0.5);
    vec2 across = vec2(cos(angle),sin(angle));
    float pitch = max(u_p.x/wfDensity(),mix(40.0,56.0,u_cameraSafe)/u_outputRes.y);
    float coord = dot(p,across)/pitch + seed.x;
    float panel = floor(coord);
    float face = fract(coord)-0.5;
    vec2 h = hash22(vec2(panel,u_seed.w));
    float bevel = 0.075 + 0.080*h.x;
    float edge = 0.5-abs(face);
    float aa = min(0.1,0.9/(pitch*u_resolution.y));
    float cut = 1.0-smoothstep(bevel-aa,bevel+aa,edge);
    // Air-to-glass refraction. Polish rounds the shoulder and produces a
    // narrow moving reflection where the bevel meets the broad face.
    float curve = 1.0-smoothstep(0.0,bevel+aa,edge);
    float tilt = sign(face)*(0.49*cut+0.26*curve) + 0.22*face + 0.13*(h.y-0.5);
    vec3 normal = vec3(across*sin(tilt),cos(tilt));
    vec3 ray = refract(vec3(0.0,0.0,-1.0),normal,1.0/1.51);
    vec2 q = p + ray.xy * (1.34*u_p.y);
    float key = 0.72*sin(t+u_seed.y)+0.32*(seed.w-0.5);
    float d = q.x - key - 0.46*q.y;
    float beam = exp(-19.0*d*d);
    float fill = exp(-9.0*pow(abs(q.x+0.72*key+0.52*q.y),2.0));
    float cloud = airCloud(3.2*q+u_seed.xz+0.36*airWind(t));
    vec3 tint = airTint(u_pal[1]);
    vec3 light = mix(airTint(u_pal[2]),airTint(u_pal[3]),0.48);
    vec3 col = u_pal[0]+tint*(0.016+0.085*fill);
    col += light*beam*exp2(2.7*cloud)*(0.15+0.19*cut)*(0.73+0.60*q.y);
    float gleam = exp(-48.0*pow(abs(tilt-0.43*key+0.08*p.y),2.0));
    float lip = exp(-abs(edge-bevel)/max(0.009,aa));
    float source = exp(-4.0*pow(abs(p.x-key-0.46*p.y),2.0));
    col *= 0.54+0.46*smoothstep(0.0,0.012+aa,edge);
    col += light*u_p.z*(gleam*0.12+lip*(0.053+0.74*source));
    return airExpose(col,fn);
  }
`;

const RAIN_GLASS_SOURCE = stageSource(35, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float pitch = max(u_p.x / wfDensity(), mix(16.0, 24.0, u_cameraSafe)*wf35_px());
    float lane = TAU*uv.x/pitch;
    // The complete trail is periodic in height; no new drops pop into cells.
    float y = TAU*uv.y/u_p.y + wf35_wind()*wf35_theta();
    float trail = exp(-5.0*(1.0-cos(lane + 0.12*sin(y))));
    float beads = exp(-2.2*(1.0-cos(y + 0.3*sin(lane))));
    vec2 p = uv + u_p.z*0.018*vec2(sin(lane)*beads, trail*sin(y));
    float lamps = 0.0;
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      vec2 h = hash22(vec2(f+17.0, u_seed.z));
      vec2 center = vec2((h.x-0.5)*2.2, mix(-0.42,0.42,h.y));
      vec2 d = (p-center)/vec2(0.1 + 0.07*h.y, 0.16);
      lamps += exp(-dot(d,d));
    }
    float fog = pnoise(uv*1.2, 0.0, 0.0, u_seed.xy);
    float tone = (0.02 + 0.54*lamps)*(1.0 - 0.16*trail*beads) + 0.015*fog;
    return (wf35_stage(tone, fragNorm)) * wfLayer;
  }
`);

const STARFIELD_DRIFT_SOURCE = stageSource(36, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    // Broad secondary illumination: less layering at 0, exact baseline at 128.
    // Static, multiplicative and <=1: preserves closure, pitch and lyric luminance.
    float wfLayer = 1.0 - abs(u_complexity - 0.5) * 0.55 *
      (0.5 + 0.5 * sin(uv.x * wfDensity() * 5.0 + 0.7 * sin(uv.y * 3.0) + u_seed.x));
    float phase = wf36_wind()*wf36_theta();
    float glow = 0.0;
    // Fixed seed planes and cosine distance make every tile seam analytic.
    // Every plane crosses an integer number of complete spatial periods.
    for (int layer = 0; layer < 3; layer++) {
      float f = float(layer);
      float period = 1.8 + 0.6*f;
      vec2 p = uv/period;
      p.x -= (f+1.0)*phase/TAU;
      p.y += f*phase/TAU;
      for (int i = 0; i < 8; i++) {
        float j = float(i);
        vec2 star = hash22(vec2(j + 19.0*f, u_seed.x + 2.0));
        vec2 a = TAU*(p-star);
        float sigma = max(u_p.x*(1.0+0.3*f), mix(6.0,10.0,u_cameraSafe)*wf36_px());
        // Chord distance agrees with Euclidean distance near each soft bokeh.
        float variance = pow(TAU*sigma/period, 2.0);
        float d = (2.0-cos(a.x)-cos(a.y))/variance;
        float strength = mix(0.22,0.65,hash12(star+vec2(7.0,3.0)))/(1.0+f);
        glow += strength*exp(-d);
      }
    }
    float haze = pfbm(uv*0.8, wf36_theta(), wf36_radius(), 2, 1.05, u_seed.zw);
    return (wf36_stage(0.012 + 0.016*u_p.z*(0.5+haze) + u_p.y*glow, fragNorm)) * wfLayer;
  }
`);

/** IDs 25..36 are permanent; array position is never serialized. */
export const WAVE_MODERN_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 25, slug: 'horizon-planes', name: 'Horizon Planes', family: 'form',
    version: 1, composition: 'horizon', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('period', 'Ridge span', 1.2, 3.6, 2.4, true),
      param('dusk', 'Dusk light', 0, 1, 0.65, true),
      param('mist', 'Valley mist', 0, 1, 0.4, false),
    ],
    fragmentSource: HORIZON_PLANES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['modern', 'landscape', 'parallax', 'prayer'],
  },
  {
    id: 26, slug: 'light-bars', name: 'Kinetic Lightbars', family: 'form',
    version: 1, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 25, defaultFinishId: 0,
    params: [
      param('pitch', 'Bar spacing', 0.08, 0.3, 0.16, true),
      param('width', 'Bar softness', 0.12, 0.4, 0.24, true),
      param('glow', 'Stage glow', 0, 1, 0.45, false),
    ],
    fragmentSource: LIGHT_BARS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['praise', 'kinetic', 'led', 'modern'],
  },
  {
    id: 27, slug: 'contour-lines', name: 'Topographic Drift', family: 'material',
    version: 1, composition: 'field', channels: ['E'],
    nativeRate: 0.045, nativeWinding: 0, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.5, bitrateBoost: 1.15,
    defaultPaletteId: 28, defaultFinishId: 0,
    params: [
      param('scale', 'Terrain scale', 0.6, 2.2, 1.2, true),
      param('bands', 'Contour count', 5, 14, 9, true),
      param('lineWidth', 'Line width', 3, 8, 4, false, { unit: 'px' }),
      param('contrast', 'Contour contrast', 0.04, 0.25, 0.18, false),
    ],
    fragmentSource: CONTOUR_LINES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['topographic', 'architectural', 'sermon', 'quiet'],
  },
  {
    id: 28, slug: 'brushed-bronze', name: 'Brushed Metal', family: 'material',
    version: 1, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 27, defaultFinishId: 0,
    params: [
      param('pitch', 'Brush pitch', 8, 20, 11, false, { unit: 'px' }),
      param('keyWidth', 'Key light width', 0.35, 1.2, 0.7, true),
      param('satin', 'Satin relief', 0, 1, 0.6, true),
    ],
    fragmentSource: BRUSHED_BRONZE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['metal', 'satin', 'modern', 'warm'],
  },
  {
    id: 29, slug: 'folded-paper', name: 'Paper Folds', family: 'material',
    version: 1, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 33, defaultFinishId: 0,
    params: [
      param('pitch', 'Pleat width', 0.16, 0.55, 0.3, true),
      param('relief', 'Fold depth', 0.3, 1.6, 0.9, true),
      param('swing', 'Light travel', 0.1, 0.7, 0.4, false),
    ],
    fragmentSource: FOLDED_PAPER_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['paper', 'architectural', 'acoustic', 'sermon'],
  },
  {
    id: 30, slug: 'spectral-curtain', name: 'Velvet Curtain', family: 'current',
    version: 1, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.035, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.08, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 29, defaultFinishId: 0,
    params: [
      param('pitch', 'Curtain folds', 0.18, 0.6, 0.32, true),
      param('billow', 'Billow', 0.1, 0.9, 0.4, true),
      param('light', 'Velvet light', 0.4, 1, 0.8, false),
    ],
    fragmentSource: SPECTRAL_CURTAIN_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['velvet', 'sanctuary', 'worship', 'evening'],
  },
  {
    id: 31, slug: 'aurora-ribbon', name: 'Soft Ribbon', family: 'current',
    version: 1, composition: 'horizon', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 30, defaultFinishId: 0,
    params: [
      param('width', 'Silk width', 0.018, 0.07, 0.035, true),
      param('light', 'Ribbon light', 0.3, 1, 0.7, true),
      param('placement', 'Upper third', 0, 1, 0, false, { integer: true }),
    ],
    fragmentSource: AURORA_RIBBON_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['silk', 'ribbon', 'prayer', 'calm'],
  },
  {
    id: 32, slug: 'eclipse-rim', name: 'Soft Rim', family: 'form',
    version: 1, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('radius', 'Celestial scale', 0.42, 0.9, 0.64, true),
      param('width', 'Atmosphere width', 0.012, 0.055, 0.025, true),
      param('offset', 'Horizontal framing', -0.45, 0.45, 0.28, false),
    ],
    fragmentSource: ECLIPSE_RIM_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['celestial', 'rim', 'conference', 'modern'],
  },
  {
    id: 33, slug: 'arch-colonnade', name: 'Cloister Arches', family: 'form',
    version: 1, composition: 'columns', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('pitch', 'Arch spacing', 0.38, 0.95, 0.62, true),
      param('height', 'Vault rise', 0.12, 0.38, 0.26, true),
      param('light', 'Grazing light', 0.3, 1, 0.75, false),
    ],
    fragmentSource: ARCH_COLONNADE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['cloister', 'architectural', 'sanctuary', 'warm'],
  },
  {
    id: 34, slug: 'prism-flutes', name: 'Beveled Glass', family: 'pane',
    version: 2, composition: 'columns', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('pitch', 'Panel width', 0.12, 0.4, 0.24, true),
      param('refraction', 'Glass depth', 0.2, 1.5, 0.8, true),
      param('sheen', 'Bevel sheen', 0, 1, 0.5, false),
    ],
    fragmentSource: PRISM_FLUTES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'beveled', 'architectural', 'modern'],
  },
  {
    id: 35, slug: 'rain-glass', name: 'Quiet Rain', family: 'pane',
    version: 1, composition: 'field', channels: ['W'],
    nativeRate: 0, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.2,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('pitch', 'Trail spacing', 0.035, 0.12, 0.065, true),
      param('period', 'Condensation length', 0.6, 1.6, 1.1, true),
      param('glass', 'Glass relief', 0.2, 1, 0.65, false),
    ],
    fragmentSource: RAIN_GLASS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['rain', 'window', 'prayer', 'evening'],
  },
  {
    id: 36, slug: 'starfield-drift', name: 'Soft Constellation', family: 'haze',
    version: 1, composition: 'field', channels: ['W', 'E'],
    nativeRate: 0.025, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.06, boilThreshold: 1.5, bitrateBoost: 1.2,
    defaultPaletteId: 25, defaultFinishId: 0,
    params: [
      param('radius', 'Bokeh radius', 0.006, 0.024, 0.011, true),
      param('light', 'Dust light', 0.2, 0.8, 0.5, true),
      param('haze', 'Stage haze', 0, 1, 0.4, false),
    ],
    fragmentSource: STARFIELD_DRIFT_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['haze', 'bokeh', 'parallax', 'minimal'],
  },
] satisfies LookManifest[]);
