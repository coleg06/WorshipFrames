// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const optics = glsl`
  float m300Glow(float d, float radius) {
    float q = d / radius;
    return exp2(-2.0*q*q);
  }
  float m300Spot(vec2 q) { return exp2(-2.0*dot(q,q)); }
  vec2 m300Unit(float angle) { return vec2(cos(angle), sin(angle)); }
  float m300Pulse(float angle) { return 0.5 + 0.5*cos(angle); }
  float m300Segment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b-a;
    return length(p-a-ab*clamp(dot(p-a,ab)/max(dot(ab,ab),0.00001),0.0,1.0));
  }
  vec3 m300Ink(int index) {
    if (index == 0) return vec3(1,0,0);
    if (index == 1) return vec3(0,1,0);
    return vec3(0,0,1);
  }
  vec3 m300Gel(vec3 stop) {
    return stop * min(3.5, 0.26 / max(luma709(stop),0.001));
  }
  vec3 m300Light(vec3 light, vec2 p) {
    // Keep specular peaks on the surround, with a gentler shoulder behind type.
    float surround = smoothstep(0.40,0.88,max(abs(p.x)*0.85,abs(p.y)));
    float shoulder = mix(0.11,0.34,surround);
    return u_pal[0] * 0.52 + light / (1.0+luma709(light)/shoulder);
  }
  vec3 m300Expose(vec3 ink, vec2 p) {
    return m300Light(m300Gel(u_pal[1])*ink.x + m300Gel(u_pal[2])*ink.y
                    + m300Gel(u_pal[3])*ink.z,p);
  }
`;

type Setting = readonly [key: string, label: string, min: number, max: number, initial: number];
type Sliders = readonly [Setting, Setting, Setting, Setting];

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number,
  tags: readonly string[], sliders: Sliders, geometry: string,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, version: 1,
    tags: [family, ...tags], channels: ['O'], nativeRate: 0, nativeOsc: 4,
    nativeWinding: 0, breatheThreshold: 0, boilThreshold: 1, defaultFinishId: 0,
    bitrateBoost: tags.includes('gradient') || family === 'haze' ? 1.2 : 1,
    provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    params: sliders.map(([key, label, min, max, initial], i) => param(key, label, min, max, initial, i < 2)),
    fragmentSource: optics + glsl`
      vec3 renderLook(vec2 uv, vec2 fragNorm) {
        vec2 p = fragNorm * 2.0 - 1.0;
        vec2 aspect = u_resolution / min(u_resolution.x,u_resolution.y);
        float t = TAU * fract(u_phase * u_osc) + 0.013*u_seed.y;
        float c = u_complexity;
        vec3 ink = vec3(0);
    ` + geometry + '\n}',
  };
}

export const WAVE_MILESTONE_300_LOOKS: readonly LookManifest[] = Object.freeze([
  stage(281, 'arena-beam-matrix', 'Antiphon at Full Tilt', 'form', 'columns', 61,
    ['stage','kinetic','bold'], [
      ['spread','Head spacing',0.08,0.20,0.14], ['pan','Pan travel',0.10,0.54,0.34],
      ['aperture','Beam aperture',0.009,0.046,0.021], ['haze','Air scatter',0.04,0.38,0.15],
    ], glsl`
      float throwHeight = (p.y+1.0)*0.5;
      for (int i=0; i<4; ++i) {
        float j = float(i);
        float head = 0.94-j*u_p.x;
        float slope = -0.31+0.18*j + u_p.y*sin(t+1.57*j);
        float d = abs(p.x) - head - throwHeight*slope*(1.1+0.7*c);
        float cone = u_p.z*(0.48+throwHeight);
        float density = m300Glow(d,cone)+u_p.w*m300Glow(d,2.0*cone);
        ink += m300Ink(i%3)*density*(1.0-0.62*throwHeight);
      }
      return m300Expose(ink,p);
    `),
  stage(282, 'chromatic-arc-cathedral', 'Clerestory in Counterpoint', 'form', 'columns', 69,
    ['bold','cathedral','stage'], [
      ['vault','Vault height',0.46,0.98,0.75], ['span','Arch span',0.24,0.58,0.40],
      ['block','Stone length',0.09,0.27,0.16], ['joint','Joint reveal',0.08,0.42,0.20],
    ], glsl`
      for (int i=0; i<3; ++i) {
        float j = float(i), phase = t + j*2.094;
        float bay = p.x*(1.20+0.40*c) + 0.10*sin(phase);
        float x = (fract(bay+0.5)-0.5)/u_p.y;
        vec2 rib = vec2(abs(x)+0.42,(p.y+0.66)/(u_p.x+0.14*j));
        float d = length(rib)-(1.05+0.08*j);
        float block = fract(atan(rib.y,rib.x)/u_p.z + 0.22*sin(phase));
        float stone = smoothstep(0.0,u_p.w,min(block,1.0-block));
        ink += m300Ink(i)*m300Glow(d,0.045)*stone*smoothstep(-0.72,-0.62,p.y);
      }
      return m300Expose(ink,p);
    `),
  stage(283, 'prisma-ribbon-cascade', 'Downstage, Cut on the Bias', 'current', 'columns', 72,
    ['gradient','bold'], [
      ['bias','Ribbon bias',0.09,0.44,0.25], ['fold','Satin fold',0.04,0.23,0.14],
      ['width','Ribbon breadth',0.035,0.13,0.083], ['selvedge','Edge catchlight',0.25,1.45,0.90],
    ], glsl`
      for (int i=0; i<4; ++i) {
        float j=float(i), a=t+p.y*(2.8+2.0*c)+1.7*j;
        float center = (j-1.5)*0.46 + u_p.x*p.y + u_p.y*sin(a);
        float width = u_p.z*(0.58+0.42*m300Pulse(a+1.3));
        float v = (p.x-center)/width;
        float satin = (1.0-smoothstep(0.80,1.08,abs(v)))*(0.28+0.72*m300Pulse(v*2.7+a));
        ink = mix(ink, m300Ink(i%2)*satin + vec3(0,0,u_p.w*m300Glow(v-0.87,0.18)),
                  1.0-smoothstep(0.97,1.23,abs(v)));
      }
      return m300Expose(ink,p);
    `),
  stage(284, 'kinetic-orb-constellation', 'The Choir of Satellites', 'form', 'field', 63,
    ['modern','kinetic'], [
      ['orbit','Orbital reach',0.54,0.94,0.76], ['radius','Sphere radius',0.033,0.099,0.067],
      ['wire','Filament light',0.05,0.48,0.22], ['incline','Orbital tilt',0.16,0.64,0.43],
    ], glsl`
      const float stepAngle = TAU/9.0;
      for (int i=0; i<9; ++i) {
        float a = t + float(i)*stepAngle, b = a+stepAngle;
        vec2 pos = vec2(u_p.x*cos(a),0.49*sin(a)+u_p.w*sin(2.0*a+1.1*c));
        vec2 next = vec2(u_p.x*cos(b),0.49*sin(b)+u_p.w*sin(2.0*b+1.1*c));
        vec2 q = (p-pos)*aspect / (u_p.y*(0.80+0.26*sin(a)));
        float r = dot(q,q);
        float diffuse = max(0.0, dot(vec3(q,sqrt(max(0.0,1.0-r))),vec3(-0.43,0.50,0.74)));
        float sphere = (1.0-smoothstep(0.70,1.15,r))*(0.24+0.76*diffuse);
        ink += m300Ink(i%3)*(sphere + u_p.z*m300Glow(m300Segment(p*aspect,pos*aspect,next*aspect),0.009));
        ink.z += 0.5*m300Spot((q-vec2(-0.28,0.34))/0.24);
      }
      return m300Expose(ink,p);
    `),
  stage(285, 'stage-led-horizon', 'Rails for the Refrain', 'form', 'horizon', 71,
    ['stage','youth','modern'], [
      ['rail','Rail separation',0.44,0.87,0.66], ['pitch','Bar pitch',7,19,12],
      ['rise','Meter travel',0.06,0.28,0.16], ['gap','Bar spacing',0.15,0.70,0.36],
    ], glsl`
      float along = (p.x+1.0)*u_p.y*(0.75+0.51*c);
      float cell = floor(along), dx = abs(fract(along)-0.5);
      float direction = sign(p.y), v = abs(p.y)-u_p.x;
      float signal = m300Pulse(cell*0.67 + direction*t);
      float top = 0.018+u_p.z*signal;
      float bar = (1.0-smoothstep(0.43-u_p.w*0.37,0.49-u_p.w*0.37,dx))
                * smoothstep(-0.013,0.002,v)*(1.0-smoothstep(top,top+0.012,v));
      ink = m300Ink(int(mod(cell,3.0)))*bar;
      ink.z += 0.44*m300Glow(v+0.032,0.012)*(0.4+0.6*signal);
      return m300Expose(ink,p);
    `),
  stage(286, 'iridescent-silk-sweep', 'Selah in Shot Silk', 'haze', 'field', 68,
    ['gradient','worship'], [
      ['drape','Silk drape',0.07,0.34,0.19], ['loom','Band breadth',0.032,0.13,0.064],
      ['twist','Warp twist',0.8,3.7,2.3], ['lustre','Silk lustre',0.2,1.3,0.82],
    ], glsl`
      float a = atan(p.y,p.x+0.00001);
      float fold = sin(3.0*a-t) + 0.33*sin(5.0*a+t);
      float d = length(p*vec2(0.76,1.0))-0.84-u_p.x*0.48*fold;
      float hue = 0.5+0.5*sin(2.0*a+t + u_p.z*d);
      vec3 gel = samplePalette((1.0+2.0*hue)/3.0);
      float sheen = m300Pulse((25.0+16.0*c)*d+u_p.z*sin(a+t));
      float weight = m300Glow(d,u_p.y*(0.65+0.7*c))*(0.32+u_p.w*sheen);
      return m300Light(m300Gel(gel)*weight,p);
    `),
  stage(287, 'twilight-prism-wash', 'Four Corners after Vespers', 'haze', 'field', 67,
    ['gradient','modern'], [
      ['reach','Corner reach',0.15,0.47,0.225], ['orbit','Pool travel',0.04,0.23,0.14],
      ['aspect','Pool elongation',0.56,1.55,1.1], ['glaze','Velvet glaze',0.12,0.70,0.43],
    ], glsl`
      for (int i=0; i<4; ++i) {
        float j=float(i), a=t+j*1.57;
        vec2 corner=vec2(i%2==0 ? -0.87:0.87,i<2 ? -0.85:0.85);
        vec2 q=(p-corner-u_p.y*m300Unit(a))/(u_p.x*(0.76+0.42*c));
        q.x = q.x*u_p.z + 0.35*q.y;
        float body=m300Spot(q), bloom=m300Spot(q*0.81);
        ink += m300Ink(i%3)*(body+u_p.w*(bloom-body)*m300Pulse(q.y+0.5*sin(a)));
      }
      return m300Expose(ink,p);
    `),
  stage(288, 'aurora-ribbon-mesh', 'Braid of the Northern Lights', 'current', 'horizon', 68,
    ['gradient','aurora'], [
      ['lift','Braid lift',0.10,0.37,0.22], ['weave','Weave frequency',2.5,6.0,4.1],
      ['silk','Strand breadth',0.019,0.085,0.052], ['knots','Crossing glints',0.15,1.5,0.90],
    ], glsl`
      float base=0.38+0.11*p.x*p.x;
      float a=u_p.y*p.x*(0.77+0.46*c);
      float d=p.y-base-u_p.x*sin(a+t);
      float e=p.y-base-u_p.x*sin(1.27*a-t+1.1);
      float first=m300Glow(d,u_p.z), second=m300Glow(e,u_p.z*1.22);
      ink.x=first*(0.42+0.58*m300Pulse(a-t));
      ink.y=second*(0.42+0.58*m300Pulse(a+t));
      ink.z=u_p.w*(sqrt(first*second)+0.28*m300Glow(e+0.032,0.015));
      return m300Expose(ink,p);
    `),
  stage(289, 'opaline-veil-drift', 'The Organ Loft Sheers', 'haze', 'columns', 71,
    ['gradient','prayer'], [
      ['wind','Pleat sway',0.018,0.15,0.077], ['gauze','Gauze width',0.018,0.075,0.038],
      ['hang','Hem slope',0.05,0.39,0.24], ['pearl','Pearl facing',0.18,1.15,0.74],
    ], glsl`
      for (int i=0;i<6;++i) {
        float j=float(i), side=i<3 ? -1.0:1.0;
        float k=mod(j,3.0), a=t+j*1.83;
        float hem=0.80-0.12*k+u_p.z*p.y;
        float fold=side*p.x-hem-u_p.x*sin(a+(1.6+1.9*c)*p.y);
        float gauze=m300Glow(fold,u_p.y)*(0.4+0.6*m300Pulse(j+p.y*1.9-t));
        ink += m300Ink(i%3)*gauze;
        ink.z += u_p.w*0.27*m300Glow(fold+0.55*u_p.y,0.26*u_p.y)*m300Pulse(a+p.y*3.0);
      }
      return m300Expose(ink,p);
    `),
  stage(290, 'velvet-spectrum-arc', 'Velour Proscenium', 'current', 'horizon', 66,
    ['gradient','stage'], [
      ['rise','Crown rise',0.27,0.79,0.53], ['bow','Arch curvature',0.43,1.17,0.79],
      ['width','Halo width',0.032,0.13,0.078], ['echo','Inner reflection',0.11,0.72,0.43],
    ], glsl`
      float x=p.x, crown=u_p.x+0.18-u_p.y*x*x;
      float d=p.y-crown-0.062*sin(t+2.8*x);
      float hue=m300Pulse(3.0*x+0.58*sin(t+2.3*x));
      vec3 gel=m300Gel(samplePalette((1.0+2.0*hue)/3.0));
      float band=m300Glow(d,u_p.z*(0.62+0.72*c));
      float echo=m300Glow(d+0.12+0.054*c+0.025*cos(t-4.1*x),0.025);
      return m300Light(gel*band + m300Gel(u_pal[3])*echo*u_p.w,p);
    `),
  stage(291, 'nave-stained-beams', 'The South Transept at Three', 'pane', 'columns', 69,
    ['stained-glass','sacred'], [
      ['slant','Shaft angle',0.12,0.65,0.39], ['pitch','Lancet pitch',2.5,6.5,4.2],
      ['pane','Glazing width',0.040,0.18,0.103], ['lead','Mullion width',0.012,0.11,0.050],
    ], glsl`
      float fall=1.0-p.y;
      float projected=(p.x+u_p.x*fall)*u_p.y*(0.81+0.37*c);
      float lancet=floor(projected), x=fract(projected)-0.5;
      float a=t+1.91*lancet;
      float d=x-0.08*fall*sin(a);
      float shaft=m300Glow(d,u_p.z*(0.72+0.35*fall))*(0.38+0.62*m300Pulse(1.4*p.y+a));
      float lead=abs(fract(p.x*u_p.y+0.15)-0.5);
      float mullion=smoothstep(u_p.w,u_p.w+0.025,lead);
      ink=m300Ink(int(mod(lancet,3.0)))*shaft*mullion;
      ink.z+=m300Glow(d-u_p.z*0.65,0.027)*0.27*mullion;
      return m300Expose(ink,p);
    `),
  stage(292, 'chalice-light-rings', 'Rings on the Communion Cup', 'form', 'horizon', 62,
    ['sacred','prayer'], [
      ['bowl','Cup diameter',0.43,0.91,0.71], ['rim','Rim depth',0.14,0.46,0.28],
      ['stack','Foot separation',0.06,0.21,0.14], ['polish','Brass polish',0.2,1.25,0.82],
    ], glsl`
      for (int i=0;i<4;++i) {
        float j=float(i), a=t+j*1.44;
        vec2 ring=vec2(u_p.x*(1.0-0.17*j),u_p.y*(1.0-0.15*j));
        vec2 q=(p-vec2(0.0,-0.30-j*u_p.z))/ring;
        float angle=atan(q.y,q.x+0.00001);
        float d=length(q)-1.0-0.032*sin(a);
        float light=m300Pulse(angle*(2.0+floor(j*0.5))+a);
        float rim=m300Glow(d,0.035+0.019*c)*(0.28+light*u_p.w);
        ink+=m300Ink(int(mod(j+2.0,3.0)))*rim;
        ink.z+=0.23*c*m300Glow(d-0.095,0.032)*light;
      }
      return m300Expose(ink,p);
    `),
  stage(293, 'mosaic-crown-halo', 'A Diadem Cut in Cames', 'pane', 'horizon', 69,
    ['stained-glass','sacred'], [
      ['tiles','Crown facets',8,22,14], ['spires','Finial height',0.055,0.24,0.15],
      ['camber','Diadem camber',0.23,0.78,0.50], ['silver','Glass reflection',0.18,1.15,0.80],
    ], glsl`
      float z=(p.x+1.0)*u_p.x*(0.76+0.46*c)*0.5;
      float cell=floor(z), x=fract(z);
      float base=0.67-u_p.z*p.x*p.x;
      float peak=1.0-abs(2.0*x-1.0);
      float v=(p.y-base)/u_p.y;
      float frame=smoothstep(-0.07,0.04,v)*(1.0-smoothstep(0.28+peak,0.37+peak,v));
      float join=min(min(x,1.0-x)*2.1,abs(v-peak+0.02));
      float glass=frame*smoothstep(0.035,0.11,join);
      int tile=int(mod(cell+step(v,peak),3.0));
      float glint=m300Pulse(t+cell*1.27+3.9*v);
      ink=m300Ink(tile)*glass*(0.27+u_p.w*glint);
      ink.z+=0.38*m300Glow(v+0.25,0.088)*(0.5+0.5*glint);
      return m300Expose(ink,p);
    `),
  stage(294, 'vesper-star-lattice', 'Stars in the Altar Linen', 'pane', 'field', 64,
    ['sacred','christmas'], [
      ['weft','Lattice spacing',2.0,5.0,3.2], ['point','Star length',0.08,0.24,0.16],
      ['weave','Woven thread',0.05,0.36,0.19], ['tilt','Loom tilt',0.08,0.47,0.30],
    ], glsl`
      vec2 q=p*aspect*u_p.x*(0.82+0.39*c);
      q=vec2(q.x+u_p.w*q.y,q.y-0.23*q.x);
      vec2 id=floor(q+0.5), v=fract(q+0.5)-0.5;
      float a=t+TAU*hash12(id+u_seed.xy);
      float jewel=m300Pulse(a);
      vec2 s=abs(v);
      float star=m300Glow(min(s.x,s.y),0.022)*m300Glow(max(s.x,s.y),u_p.y);
      float thread=u_p.z*(m300Glow(v.y-0.036*sin(TAU*v.x+a),0.027)
                         +m300Glow(v.x-0.036*cos(TAU*v.y+a),0.027));
      ink=m300Ink(int(mod(id.x+2.0*id.y,3.0)))*(star*(0.34+0.9*jewel)+thread);
      ink.z+=0.28*jewel*m300Spot(v/0.066);
      return m300Expose(ink,p);
    `),
  stage(295, 'gloria-sunburst-veil', 'First Light through the Cloudbank', 'haze', 'horizon', 66,
    ['easter','dawn','sacred'], [
      ['source','Sun elevation',0.40,0.85,0.61], ['rays','Ray count',12,35,23],
      ['veil','Cloud relief',0.06,0.25,0.15], ['glory','Ray spread',0.045,0.18,0.11],
    ], glsl`
      vec2 q=p-vec2(-0.54,-u_p.x);
      float a=atan(q.x,q.y+0.00001), r=length(q);
      float n=u_p.y*(0.77+0.46*c)/PI;
      float ray=a*n+0.19*sin(3.2*a+t);
      float index=floor(ray+0.5), f=fract(ray+0.5)-0.5;
      float cloud=-0.47+u_p.z*(sin(5.1*p.x+t)+0.45*sin(10.7*p.x-t));
      float opening=smoothstep(cloud-0.05,cloud+0.08,p.y);
      float filament=m300Glow(f,u_p.w)*m300Glow(r-0.53,0.64);
      ink=m300Ink(int(mod(index,3.0)))*filament*opening*(0.44+0.56*m300Pulse(index*1.4+t));
      ink.z+=0.48*m300Glow(p.y-cloud,0.020)*m300Glow(q.x,0.37);
      return m300Expose(ink,p);
    `),
  stage(296, 'midnight-ridge-aurora', 'The Pass above Timberline', 'haze', 'horizon', 68,
    ['mountain','nature'], [
      ['ridge','Ridge relief',0.09,0.31,0.20], ['curtain','Aurora height',0.12,0.43,0.28],
      ['width','Curtain spread',0.03,0.14,0.086], ['ice','Snowline light',0.16,1.17,0.72],
    ], glsl`
      float x=p.x;
      float back=-0.22+u_p.x*(1.0-abs(sin(4.2*x+0.7)) + 0.21*sin(11.0*x));
      float front=-0.51+u_p.x*(1.15-abs(sin(6.1*x-0.5)) + 0.16*sin(15.0*x));
      // Fractured summits and a finer, independent scree line in the foreground.
      back+=0.038*(1.0-abs(sin(17.0*x+0.52)))+0.016*abs(sin(39.0*x));
      front+=0.049*abs(sin(12.0*x-1.12))+0.025*abs(sin(30.0*x));
      float curtain=0.29+u_p.y*sin(PI*x+t+0.67)+0.055*cos((7.0+4.0*c)*x-t);
      float second=curtain+0.18+0.10*sin(3.1*x-t);
      float sky=smoothstep(back,back+0.019,p.y);
      float flute=m300Pulse((24.0+25.0*c)*x+2.5*p.y-t);
      ink.x=m300Glow(p.y-curtain,u_p.z)*(0.38+0.62*flute)*sky;
      ink.y=m300Glow(p.y-second,1.10*u_p.z)*(0.45+0.55*m300Pulse(4.0*x+t))*sky;
      ink.z=u_p.w*(0.58*m300Glow(p.y-back,0.013)+0.34*m300Glow(p.y-front,0.017))
            *(0.30+0.70*m300Pulse(6.2*x-t));
      ink.x+=0.018*smoothstep(front,front+0.015,p.y)*(1.0-sky);
      return m300Expose(ink,p);
    `),
  stage(297, 'starlit-sea-swell', 'Soundings under Starlight', 'current', 'horizon', 65,
    ['water','nature'], [
      ['swell','Swell height',0.035,0.15,0.090], ['fetch','Wave length',2.8,7.2,4.9],
      ['trails','Reflection reach',0.09,0.40,0.24], ['foam','Silver crests',0.25,1.2,0.85],
    ], glsl`
      for(int i=0;i<7;++i) {
        float j=float(i), depth=j/6.0;
        float phase=p.x*u_p.y*(1.0+0.8*depth)+t+2.15*j;
        float height=-0.05-0.84*depth*depth+u_p.x*(0.36+depth)*sin(phase);
        float d=p.y-height;
        float starX=0.62*sin(2.15*j+0.24*cos(t+2.15*j));
        float trail=m300Glow(p.x-starX,u_p.z*(0.65+depth));
        float facet=m300Pulse((21.0+20.0*c)*p.x+2.0*j-t);
        float crest=m300Glow(d,0.014+0.017*depth);
        ink+=m300Ink(i%3)*crest*(0.18+trail*u_p.w*(0.62+facet));
        vec2 star=(p-vec2(starX,0.21+0.60*fract(j*0.618)))*aspect;
        ink+=m300Ink(i%3)*m300Spot(star/0.022)*(0.42+0.58*m300Pulse(t+j));
      }
      return m300Expose(ink,p);
    `),
  stage(298, 'winter-sparkle-drift', 'Snow in the Followspot', 'haze', 'field', 64,
    ['christmas','glitter','festive'], [
      ['pitch','Crystal spacing',1.7,4.4,2.9], ['flake','Crystal size',0.06,0.19,0.13],
      ['drift','Crosswind',0.03,0.28,0.16], ['bokeh','Defocus',0.06,0.23,0.14],
    ], glsl`
      for(int i=0;i<2;++i) {
        float j=float(i), scale=u_p.x*(0.77+0.48*c)*(1.0+0.42*j);
        vec2 q=p*aspect*scale;
        q.x+=0.55*j+u_p.z*sin(t+q.y*0.13+j);
        // Circular precipitation belt: the hashed rows repeat after one full descent.
        q.y+=3.0*fract(u_phase*u_osc)+0.42*j;
        vec2 cell=floor(q), key=vec2(cell.x,mod(cell.y,3.0))+u_seed.xy+j;
        vec2 v=fract(q)-0.5-(hash22(key)-0.5)*0.48;
        float angle=atan(v.y,v.x+0.00001)+0.31*cos(t+cell.x);
        float radius=length(v), spoke=radius*sin(3.0*angle);
        float crystal=m300Glow(spoke,0.016)*m300Glow(radius,u_p.y);
        float blur=m300Spot(v/u_p.w)*0.40;
        ink+=m300Ink(int(floor(3.0*hash12(key+11.4))))*mix(crystal,blur,j);
      }
      return m300Expose(ink,p);
    `),
  stage(299, 'nebula-prism-spiral', 'The Choir Beyond Orion', 'haze', 'field', 63,
    ['cosmic','worship'], [
      ['coil','Spiral pitch',4.0,11.0,7.2], ['arm','Dust lane width',0.13,0.44,0.28],
      ['tilt','Galactic inclination',0.48,0.95,0.68], ['stars','Stellar light',0.3,1.4,0.9],
    ], glsl`
      vec2 q=(p-vec2(0.42,0.13))*aspect;
      q.y=(q.y-0.19*q.x)/u_p.z;
      float r=length(q), a=atan(q.y,q.x+0.00001);
      float spiral=a+u_p.x*r-t;
      // Rotate a low-frequency dust field with the arms; its knots follow the disk.
      vec2 cloud=m300Unit(a-t)*r;
      float wisps=sin(14.0*cloud.x+sin(8.0*cloud.y))*sin(17.0*cloud.y-3.0*cloud.x);
      spiral+=0.12*wisps;
      float dust=(0.58+0.42*m300Pulse(spiral*3.0+(22.0+18.0*c)*r))*(0.78+0.22*wisps);
      float disk=m300Glow(r-0.44,0.41)*smoothstep(0.01,0.13,r);
      ink.x=disk*dust*m300Glow(sin(0.5*spiral),u_p.y);
      ink.y=disk*dust*m300Glow(cos(0.5*spiral),u_p.y);
      vec2 sky=p*aspect*(3.9+2.3*c), id=floor(sky);
      vec2 v=fract(sky)-0.5-0.58*(hash22(id+u_seed.xy)-0.5);
      ink.z=u_p.w*m300Spot(v/0.047)*(0.35+0.65*m300Pulse(t+id.x+2.1*id.y))
           +0.58*m300Glow(r,0.066);
      return m300Expose(ink,p);
    `),
  stage(300, 'tricentennial-crown', 'Tricentennial Crown', 'form', 'horizon', 72,
    ['bold','sacred','celebration'], [
      ['tiers','Tier separation',0.085,0.25,0.164], ['vault','Vault rise',0.08,0.31,0.19],
      ['orbit','Arc eccentricity',0.08,0.34,0.23], ['nodes','Crossing stars',0.25,1.6,1.05],
    ], glsl`
      for(int i=0;i<3;++i) {
        float j=float(i), dir=i==1 ? -1.0:1.0;
        // A traveling pair of ribs meet in a cusp at each bay's keystone.
        float a=(2.4+0.72*c)*PI*p.x+dir*t+2.094*j;
        float base=0.67-u_p.x*j-0.36*p.x*p.x;
        float arc=base+u_p.y*(1.0-abs(sin(a)));
        float sweep=base+u_p.z*cos(a+1.10);
        float d=p.y-arc, e=p.y-sweep;
        float rib=m300Glow(d,0.022+0.006*j), orbit=m300Glow(e,0.014);
        ink+=m300Ink(i)*rib + m300Ink((i+1)%3)*orbit*0.80;
        float joint=m300Glow(arc-sweep,0.034);
        float star=joint*m300Glow(d,0.069)+m300Glow(arc-sweep,0.080)*m300Glow(d,0.011);
        ink.z+=u_p.w*star;
        // Jewel-set keystones and a stepped supporting cornice ground the moving tracery.
        float crest=base+u_p.y;
        vec2 finial=vec2(sin(a)*0.30,p.y-crest);
        ink+=m300Ink((i+2)%3)*m300Glow(abs(finial.x)+abs(finial.y),0.044);
        ink+=m300Ink(i)*0.27*m300Glow(p.y-base+0.105,0.012)*(0.5+0.5*m300Pulse(a));
      }
      return m300Expose(ink,p);
    `),
]);
