// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { LIGHT_RESPONSE, RADIANCE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Each field is expressed in fractions of the stage aperture so its negative
// space survives a change from a portrait display to a panoramic LED wall.
const optics = RADIANCE + LIGHT_RESPONSE + glsl`
  float vgTime() { return u_theta * u_wind + 0.04 * u_seed.x; }
  float vgTravel() {
    // The torus displacement vanishes at the loop anchor at every speed.
    float travel = reach() * (1.0 - cos(u_theta*u_wind));
    return 0.68 + 0.32 * travel / (0.30 + travel);
  }
  float vgBell(float x) { return exp(-x * x); }
  float vgSpot(vec2 d, vec2 radii) {
    vec2 q = d / radii;
    return exp(-dot(q, q));
  }
  vec3 vgGel(vec3 stop){return gel(stop);}
  vec3 vgExpose(vec3 light,vec2 p){
    // Keep the corners chromatic even when the key leaves the frame.
    // A low-frequency moving fill links the different lamps together.
    vec2 q=p*vec2(1.13,1.62)+u_seed.yz;
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float air=brush(q+0.33*m)+0.38*brush(2.18*q-0.21*m);
    float edge=smoothstep(-0.84,0.87,0.50*p.x-0.38*p.y+0.53*air);
    float phase=0.44+0.42*sin(2.21*p.x+1.61*p.y+vgTime()+0.51*air);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),phase);
    vec3 c=tint*(0.037+0.046*edge)*exp2(1.79*air)+u_pal[0];
    c+=max(light,vec3(0))*(0.62+0.31*edge)*u_p.w;
    return exposeLight(balanceGel(c,tint,0.5*p+0.5),0.5*p+0.5);
  }
  vec3 vgLight(vec3 lobes, vec2 p) {
    vec3 w=max(lobes,vec3(0.0));
    w=w*(0.42+0.63*w);
    return vgExpose(w.x*gel(u_pal[1])+w.y*gel(u_pal[2])+w.z*gel(u_pal[3]),p);
  }
`;

const triColorSilk = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = 2.0 * fn - 1.0;
    float t = vgTime(), travel = vgTravel();
    vec3 silk;
    for (int i = 0; i < 3; ++i) {
      float a = t + TAU * float(i) / 3.0;
      vec2 radial = vec2(cos(a), sin(a));
      vec2 tangent = vec2(-radial.y, radial.x);
      vec2 d = p - radial * (u_p.x + 0.035 * travel * sin(2.0*a + 0.4));
      vec2 local = vec2(dot(d, tangent), dot(d, radial));
      local.y += u_p.z * local.x * local.x;
      float fold=local.y+0.11*sin(3.72*local.x+t+float(i));
      float broad=vgBell(fold/(2.59*u_p.y))*vgBell(local.x/0.91);
      float rim=vgBell((fold+u_p.y)*28.3)*vgBell(local.x*1.69);
      silk[i]=0.58*vgSpot(local,vec2(0.66+0.26*u_complexity,u_p.y))+0.47*broad+0.28*rim;
    }
    return vgLight(silk, p);
  }
`;

const liquidPrism = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = 2.0 * fn - 1.0;
    float t = vgTime(), travel = vgTravel();
    vec2 q = p;
    q.x += u_p.y * sin((2.0 + u_complexity)*p.y + t);
    q.y += u_p.y * sin((2.1 + u_complexity)*q.x - t);
    vec3 a = linearToOklab(vgGel(u_pal[1]));
    vec3 b = linearToOklab(vgGel(u_pal[2]));
    vec3 c = linearToOklab(vgGel(u_pal[3]));
    vec3 lab = vec3(0.0);
    float mass = 0.0;
    for (int i = 0; i < 5; ++i) {
      float k = float(i), angle = TAU*k/5.0 + 0.30;
      vec2 anchor = 0.92*vec2(cos(angle), sin(angle))
                  + travel*u_p.z*vec2(cos(t+2.1*k), sin(t-1.7*k));
      vec2 d = q - anchor;
      float w = vgSpot(d, vec2(0.42+u_p.x*(0.85+0.38*u_complexity), 0.44+u_p.x));
      vec3 dye = i == 0 ? a : i == 1 ? b : i == 2 ? c
               : i == 3 ? mix(a,b,0.20) : mix(c,b,0.32);
      lab += w*w*dye;
      mass += w*w;
    }
    vec3 mesh = max(vec3(0.0), oklabToLinear(lab / max(mass, 1.0e-10)));
    // The five color anchors overlap across the entire surface. Illuminate
    // its curled outer contour independently to leave open room for lyrics.
    float contour = length(q*vec2(0.86,1.06)) - 0.95
                  + 0.14*sin(2.7*q.x+1.4*q.y) - 0.085*cos(4.0*q.y-1.4*q.x);
    float ribbon = vgBell(contour/(0.51*u_p.x));
    float sheen = 0.76 + 0.24*sin(3.1*q.x-2.5*q.y+t);
    return vgExpose(mesh * (0.047 + 0.74*ribbon*ribbon*sheen)+gel(u_pal[3])*0.24*vgBell((contour-0.89*u_p.x)*12.4)*sheen, p);
  }
`;

const neonHorizon = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn*2.0-1.0;
    float t = vgTime();
    float h = u_p.x + vgTravel()*u_p.z*sin(2.2*p.x+t);
    float y = p.y-h, f = 2.3 + 2.7*u_complexity;
    float upper = vgBell((y-0.08)/u_p.y) * (0.62+0.38*sin(f*p.x-t));
    float lower = vgBell((y+0.09)/(1.2*u_p.y)) * (0.60+0.40*cos(f*p.x+t));
    float glint = vgBell(y/0.025) * (0.53+0.47*cos(3.0*p.x-t+0.6));
    return vgLight(vec3(upper, lower, glint), p);
  }
`;

const velvetCorners = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn*2.0-1.0;
    float t = vgTime();
    vec3 lobes = vec3(0.0);
    for (int i=0; i<4; ++i) {
      float k = float(i);
      vec2 corner = vec2(i%2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0);
      float breath = sin(t + k*1.57 + 0.18*sin(t+k));
      vec2 d = p - corner*(0.96+vgTravel()*u_p.z*vec2(breath,cos(t+1.8*k)));
      float wash = vgSpot(d, vec2(u_p.x*(0.97+0.51*u_complexity), u_p.y*1.23))
                 * (0.77 + 0.23*breath);
      if (i == 3) lobes += wash*vec3(0.83,0.30,0.0);
      else lobes[i] += wash;
    }
    return vgLight(lobes,p);
  }
`;

const chromaticRibbon = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn*2.0-1.0;
    float t = vgTime();
    vec3 ribbons;
    for (int i=0; i<3; ++i) {
      float k = float(i);
      float a = (1.8+u_complexity)*p.x + t + k*0.62;
      float fold = 0.55 + (k-1.0)*u_p.y + vgTravel()*u_p.z*sin(a);
      fold += 0.095*cos(2.0*a+0.5);
      float width = u_p.x*(0.68+0.32*cos(a));
      ribbons[i] = vgBell((p.y-fold)/width)*(0.75+0.25*cos(a-0.5));
    }
    return vgLight(ribbons,p);
  }
`;

const twilightDrift = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn*2.0-1.0;
    float t=vgTime(), f=1.4+1.5*u_complexity;
    vec3 strata;
    for (int i=0; i<3; ++i) {
      float k=float(i);
      float a=f*p.x + t + 2.0*k;
      float skyline = u_p.x + 0.24*k + u_p.z*p.x + vgTravel()*0.075*sin(a);
      float y=p.y-skyline;
      // A sharp underside rolls into a broad atmospheric shelf above it.
      float width=u_p.y*mix(0.27,1.35,smoothstep(-0.045,0.060,y));
      strata[i]=vgBell(y/width)*(0.55+0.45*cos(a+0.8));
    }
    return vgLight(strata,p);
  }
`;

const iridescentCurtain = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    float a=(2.0+1.2*u_complexity)*p.y + t;
    float x=p.x-vgTravel()*u_p.y*(sin(a)+0.25*cos(2.0*a));
    float left=x+u_p.x, right=x-u_p.x;
    float leftVeil=vgBell(left/u_p.z)*(0.67+0.33*cos(2.7*p.y-t));
    float rightVeil=vgBell(right/(u_p.z*1.18))*(0.64+0.36*sin(3.3*p.y+t));
    float rims=(vgBell((left-0.07)/0.030)+vgBell((right+0.08)/0.034))
              *(0.54+0.42*sin(a+0.7));
    float striation=brush(vec2(x*12.19,p.y*0.78)+u_seed.yz);
    float pool=vgBell((p.y-0.48*cos(t))*1.79);
    float gauze=vgBell((abs(x)-u_p.x+0.19)/(1.83*u_p.z))*exp2(1.53*striation);
    vec3 veil=vec3(leftVeil,rightVeil,rims)+gauze*vec3(0.16,0.07,0.36*pool);
    return vgLight(veil,p);
  }
`;

const splitWash = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    float axis=p.x+u_p.x*p.y-0.10*vgTravel()*sin(t+1.8*p.y);
    float lift=0.24+0.76*pow(abs(p.y),2.0);
    float f=2.1+2.4*u_complexity;
    // Give the opposing rails a quarter-turn between their sweeps. As one
    // changes direction the other still carries light across the stage.
    float swing=0.18*vgTravel();
    float left=vgBell((axis+u_p.y+swing*sin(t-p.y))/u_p.z)*(0.65+0.35*cos(f*p.y+t));
    float right=vgBell((axis-u_p.y+swing*cos(t+p.y))/u_p.z)*(0.65+0.35*sin(f*p.y-t));
    float seam=vgBell(axis/0.075)*(0.53+0.47*cos(f*p.y-t-0.7));
    return vgLight(vec3(left,right,seam)*lift,p);
  }
`;

const auroraSilk = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    vec3 crests;
    for (int i=0; i<3; ++i) {
      float k=float(i), a=(1.7+u_complexity)*p.x+t+0.85*k;
      float arc=0.55 + 0.18*(k-1.0) - u_p.x*p.x*p.x;
      arc+=vgTravel()*u_p.y*sin(a);
      float d=p.y-arc;
      float skirt=vgBell((d+0.60*u_p.z)/u_p.z);
      float striation=brush(vec2(p.x*16.42,d*1.05)+orbit(t)+u_seed.wz);
      float veil=0.43*vgBell((d-0.03)/(u_p.z*2.11))*exp2(1.73*striation);
      crests[i]=(0.53*skirt+0.36*vgBell(d/0.035)+veil)*(0.64+0.34*cos(a+1.4));
    }
    // The three veils can meet on a single crest. Diffuse the strongest
    // shafts before the quadratic lamp response, keeping the skirt lit.
    return vgLight(crests*inversesqrt(1.0+0.68*crests*crests),p);
  }
`;

const opalineMist = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    vec2 q=p;
    float f=2.8+2.8*u_complexity;
    q.y+=u_p.y*(0.62*sin(f*p.x+t)+0.38*sin(1.7*f*p.x-t+1.5*p.y));
    vec3 mist;
    for (int i=0; i<3; ++i) {
      float k=float(i), a=t+2.1*k;
      vec2 center=vec2(-0.79+0.76*k,0.68+0.13*cos(a));
      center.x+=vgTravel()*u_p.z*sin(a);
      vec2 d=q-center;
      float body=vgSpot(d,vec2(0.51,u_p.x));
      mist[i]=body*(0.71+0.16*cos(3.6*d.x+a))
             +0.15*vgSpot(d-vec2(0.08,0.06),vec2(0.21,0.048));
    }
    return vgLight(mist,p);
  }
`;

const dualPerimeter = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    // Distances to pairs of rails stay well-defined at the corners.
    vec2 inset=1.0-abs(p);
    vec2 r=exp(-inset*inset/(u_p.x*u_p.x));
    float perimeter=max(r.x,r.y);
    float split=smoothstep(-0.36,0.36,p.x+u_p.y*p.y + 0.16*sin(t));
    float a=atan(p.y,p.x+1.e-6);
    float beat=0.69+0.31*cos(2.0*a-t+0.84*u_complexity*sin(a));
    float glint=pow(0.5+0.5*cos(3.0*a+t),3.0+4.0*u_complexity);
    vec3 weights=vec3((1.0-split)*beat,split*(1.38-beat),vgTravel()*u_p.z*glint);
    return vgLight(perimeter*weights,p);
  }
`;

const arcHalo = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    // A circular halo uses physical screen units and crops naturally on a wall.
    vec2 q=2.0*uv-vec2(u_p.z+0.13*vgTravel()*sin(t),-0.20+0.09*cos(t));
    float r=length(q), a=atan(q.y,q.x+1.e-6);
    float halo=vgBell((r-u_p.x)/u_p.y);
    vec3 wheel=0.5+0.5*cos(vec3(a-t)+vec3(0.0,-2.0944,2.0944));
    wheel=pow(wheel,vec3(1.8+3.2*u_complexity));
    return vgLight(halo*wheel,p);
  }
`;

const liquidPool = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime();
    vec3 pools;
    for (int i=0; i<3; ++i) {
      float k=float(i), a=t+2.1*k;
      vec2 center=vec2(-0.74+0.76*k,-0.46+0.18*cos(a));
      vec2 d=p-center-vgTravel()*0.14*vec2(sin(a),0.53*cos(a));
      float curl=u_p.y*vgBell(length(d)/0.53)+0.35*sin(a);
      vec2 q=mat2(cos(curl),sin(curl),-sin(curl),cos(curl))*d;
      vec2 st=q*vec2(4.16,5.41)+u_seed.xz;
      float water=brush(st+0.37*orbit(a));
      float r=length(q/vec2(0.57,1.28*u_p.x))+0.24*water;
      float ripple=cos((9.0+8.0*u_complexity)*r-a)*exp(-r);
      pools[i]=exp(-r*r)*(0.79+u_p.z*ripple)+0.21*vgBell((r-1.31)*5.13);
    }
    return vgLight(pools,p);
  }
`;

const edgeWash = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime(), f=2.2+2.4*u_complexity;
    float up=(1.0-p.y)/u_p.x, down=(1.0+p.y)/u_p.y;
    float top=exp(-up)*(0.68+0.32*cos(f*p.x-t));
    float base=exp(-down)*(0.66+0.34*sin(f*p.x+t));
    float pulse=vgBell(up*2.3)*pow(0.5+0.5*cos(PI*p.x-t),4.0)
               +vgBell(down*2.3)*pow(0.5+0.5*cos(PI*p.x-t+PI),4.0);
    return vgLight(vec3(top,base,u_p.z*vgTravel()*pulse),p);
  }
`;

const satinWave = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p=fn*2.0-1.0;
    float t=vgTime(), f=2.1+1.9*u_complexity;
    float along=p.x+0.56*p.y;
    float crossBand=p.y-u_p.x*p.x;
    vec3 satin;
    for (int i=0; i<3; ++i) {
      float k=float(i), a=f*along+t+k*0.59;
      float crest=(-0.51+0.28*k)+vgTravel()*u_p.y*sin(a);
      float d=(crossBand-crest)/u_p.z;
      float gleam=vgBell((d-0.61)*5.37);
      float sheen=(vgBell(d)+0.36*gleam)*(0.58+0.42*cos(a+0.91*k));
      satin[i]=sheen*(0.79+0.21*tanh(2.0*d));
    }
    return vgLight(satin,p);
  }
`;

type Control = readonly [key: string, label: string, min: number, max: number, initial: number];
type Controls = readonly [Control, Control, Control];

function gradient(
  id: number, slug: string, name: string, family: 'current' | 'haze',
  composition: LookManifest['composition'], defaultPaletteId: number,
  tags: string[], shader: string, controls: Controls,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, tier: 'supporter',
    version: 2, channels: ['W', 'E'], nativeRate: 0.18, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.05, boilThreshold: 3.2, bitrateBoost: 1.25, defaultFinishId: 0,
    params: [
      ...controls.map(([key,label,min,max,value], i) => param(key,label,min,max,value,i < 2)),
      param('brilliance', 'Brilliance', 0.38, 1.20, 0.82, false),
    ],
    tags: ['gradient', 'multicolor', ...tags],
    fragmentSource: optics + shader, provenance: BEAM_SHADER_PROVENANCE,
  };
}

export const WAVE_VIBRANT_GRADIENTS_LOOKS: readonly LookManifest[] = Object.freeze([
  gradient(156, 'tri-color-silk-wash', 'Tri-Color Silk Wash', 'current', 'field', 48,
    ['radiant', 'prism', 'silk'], triColorSilk, [
      ['orbit','Orbit radius',0.68,1.08,0.92], ['silk','Silk width',0.09,0.29,0.145],
      ['bend','Silk bend',-0.30,0.62,0.24],
    ]),
  gradient(157, 'liquid-prism-mesh', 'Liquid Prism Mesh', 'current', 'field', 58,
    ['liquid', 'indigo', 'amber'], liquidPrism, [
      ['spread','Anchor spread',0.15,0.38,0.22], ['curl','Boundary curl',0.04,0.31,0.18],
      ['wander','Anchor wander',0.03,0.24,0.16],
    ]),
  gradient(158, 'neon-horizon-bleed', 'Neon Horizon Bleed', 'haze', 'horizon', 58,
    ['neon', 'indigo', 'amber', 'horizon'], neonHorizon, [
      ['horizon','Horizon height',-0.78,0.78,-0.52], ['bleed','Light bleed',0.06,0.25,0.16],
      ['bow','Horizon bow',0.02,0.16,0.085],
    ]),
  gradient(159, 'velvet-corner-glows', 'Velvet Corner Glows', 'haze', 'field', 42,
    ['velvet', 'coral', 'warm'], velvetCorners, [
      ['reach','Wash reach',0.30,0.84,0.49], ['height','Wash height',0.25,0.70,0.42],
      ['breath','Breath depth',0.04,0.24,0.17],
    ]),
  gradient(160, 'chromatic-ribbon-fold', 'Chromatic Ribbon Fold', 'current', 'horizon', 48,
    ['bright', 'ribbon', 'prism'], chromaticRibbon, [
      ['width','Ribbon width',0.07,0.23,0.112], ['spacing','Fold spacing',0.09,0.33,0.21],
      ['sweep','Curtain sweep',0.12,0.45,0.33],
    ]),
  gradient(161, 'twilight-gradient-drift', 'Twilight Gradient Drift', 'haze', 'horizon', 58,
    ['twilight', 'indigo', 'atmospheric'], twilightDrift, [
      ['height','Strata height',-0.93,-0.47,-0.80], ['depth','Haze depth',0.11,0.31,0.17],
      ['incline','Strata incline',-0.30,0.30,0.17],
    ]),
  gradient(162, 'iridescent-curtain', 'Iridescent Curtain', 'current', 'columns', 37,
    ['cobalt', 'iridescent', 'veil'], iridescentCurtain, [
      ['opening','Curtain opening',0.46,1.02,0.83], ['sway','Veil sway',0.06,0.32,0.21],
      ['veil','Veil width',0.08,0.25,0.15],
    ]),
  gradient(163, 'stage-wash-split', 'Stage Wash Split', 'haze', 'field', 58,
    ['dramatic', 'indigo', 'amber'], splitWash, [
      ['tilt','Split diagonal',0.28,1.20,0.74], ['split','Gel separation',0.22,0.81,0.57],
      ['spread','Beam spread',0.22,0.62,0.43],
    ]),
  gradient(164, 'aurora-silk-fold', 'Aurora Silk Fold', 'current', 'field', 53,
    ['aurora', 'orchid', 'silk'], auroraSilk, [
      ['bend','Arc curvature',0.18,0.95,0.63], ['sweep','Crest sweep',0.10,0.44,0.30],
      ['skirt','Silk skirt',0.08,0.27,0.15],
    ]),
  gradient(165, 'opaline-mist-sweep', 'Opaline Mist Sweep', 'haze', 'field', 53,
    ['opal', 'orchid', 'cloud'], opalineMist, [
      ['body','Cloud depth',0.11,0.31,0.21], ['billow','Billow height',0.06,0.28,0.19],
      ['drift','Mist travel',0.08,0.40,0.27],
    ]),
  gradient(166, 'dual-color-perimeter', 'Dual-Color Perimeter', 'haze', 'field', 58,
    ['framing', 'amber', 'indigo'], dualPerimeter, [
      ['edge','Frame depth',0.045,0.16,0.108], ['lean','Color diagonal',-0.9,1.1,0.53],
      ['glint','Corner lights',0.13,0.85,0.58],
    ]),
  gradient(167, 'gradient-arc-halo', 'Gradient Arc Halo', 'current', 'field', 48,
    ['halo', 'radiant', 'gold'], arcHalo, [
      ['radius','Halo radius',0.62,1.38,0.97], ['width','Halo width',0.045,0.20,0.12],
      ['offset','Halo offset',-0.64,0.64,-0.26],
    ]),
  gradient(168, 'liquid-opal-pool', 'Liquid Opal Pool', 'current', 'field', 46,
    ['liquid', 'opal', 'violet'], liquidPool, [
      ['depth','Pool depth',0.12,0.29,0.20], ['curl','Swirl angle',0.25,2.30,1.54],
      ['ripples','Ripple strength',0.04,0.50,0.29],
    ]),
  gradient(169, 'luminous-edge-wash', 'Luminous Edge Wash', 'haze', 'horizon', 58,
    ['luminous', 'edge', 'amber'], edgeWash, [
      ['top','Upper throw',0.075,0.34,0.22], ['bottom','Lower throw',0.075,0.34,0.19],
      ['pulse','Traveling pulse',0.16,0.90,0.65],
    ]),
  gradient(170, 'prism-satin-wave', 'Prism Satin Wave', 'current', 'field', 48,
    ['satin', 'prism', 'celebration'], satinWave, [
      ['bias','Satin diagonal',0.26,1.05,0.67], ['wave','Wave height',0.08,0.39,0.26],
      ['width','Peak width',0.09,0.26,0.17],
    ]),
]);
