// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Distances use short-side units unless the composition is pinned to the frame.
// Convolve narrow light filaments with a pixel footprint to retain them on LEDs.
const OPTICS = glsl`
  float msBell(float x) { return exp(-x*x); }
  float msLine(float d, float width) {
    float pixel = 0.65/min(u_resolution.x,u_resolution.y);
    float sigma = sqrt(width*width+pixel*pixel);
    return width/sigma*msBell(d/sigma);
  }
  mat2 msTurn(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c,s,-s,c);
  }
  vec3 msLamp(int index) {
    return index == 0 ? vec3(1,0,0) : (index == 1 ? vec3(0,1,0) : vec3(0,0,1));
  }
  float msPhase() { return TAU*fract(u_phase*u_wind); }
`;

const DEVELOP = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float t = msPhase();
    vec3 light = stageLight(uv, fn, t, u_complexity);
    vec3 mid = u_pal[1]/max(0.09,max(u_pal[1].r,max(u_pal[1].g,u_pal[1].b)));
    vec3 accent = u_pal[2]/max(0.12,max(u_pal[2].r,max(u_pal[2].g,u_pal[2].b)));
    vec3 tip = u_pal[3]/max(0.18,max(u_pal[3].r,max(u_pal[3].g,u_pal[3].b)));
    // A low-amplitude moving reflection keeps the unlit glass from reading as a flat fill.
    float reflection = 0.5+0.5*sin(5.0*uv.x+3.2*uv.y+t+u_seed.z*0.1);
    vec3 ground = 0.55*u_pal[0]+mid*(0.0007+0.0015*reflection);
    vec3 rgb = ground+mid*light.x+accent*light.y+tip*light.z;
    float luminance = luma709(rgb);
    float excess = max(0.0,luminance-0.063);
    return rgb*((min(luminance,0.063)+excess/(1.0+14.0*excess))/max(1e-7,luminance));
  }
`;

type Controls = readonly [string, string, string, string];

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number, controls: Controls,
  tags: string[], fragment: string, nativeWinding: number,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, version: 1, defaultFinishId: 0,
    channels: ['W'], nativeRate: 0, nativeOsc: 0, nativeWinding,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.15, tier: 'supporter',
    provenance: BEAM_SHADER_PROVENANCE, tags,
    params: controls.map((label, i) => param(label.toLowerCase().replace(/ /g, '-'), label, 0, 1, 0.5, i < 2)),
    fragmentSource: OPTICS + fragment + DEVELOP,
  };
}

export const WAVE_MODERN_STAGE_LOOKS: readonly LookManifest[] = Object.freeze([
  stage(201, 'anamorphic-flare-sweep', 'Anamorphic Flare Sweep', 'pane', 'field', 58,
    ['Lens stretch', 'Sweep span', 'Ghost spacing', 'Core brilliance'], ['cinema', 'flare', 'stage'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<4; i++) {
        float side = i%2==0 ? -1.0 : 1.0;
        float ghost = float(i/2);
        float a = t+0.72+ghost*1.54+0.07*u_seed.x;
        vec2 center = vec2(side*(0.19+(0.10+0.19*u_p.y)*sin(a)),
          side*(0.095+0.035*cos(a))+ghost*(0.11+0.09*u_p.z+0.08*c));
        vec2 p = uv-center;
        float stretch = 0.21+0.40*u_p.x;
        float streak = msLine(p.y,0.005)*exp(-abs(p.x)/stretch);
        float bloom = msBell(p.y/0.027)*msBell(p.x/(0.12+0.05*c));
        float fringing = msLine(p.y-0.019-0.015*c,0.003)*msBell(p.x/stretch);
        lamps += (1.0-0.57*ghost)*(msLamp(i%2)*(0.45*streak+0.071*bloom)
          +msLamp(1-i%2)*0.11*fringing);
        lamps.z += (0.18+0.43*u_p.w)*msBell(length(p*vec2(0.47,1))/0.010);
      }
      return lamps;
    }`, 4),

  stage(202, 'prism-edge-leak', 'Prism Edge Leak', 'pane', 'columns', 48,
    ['Leak depth', 'Refraction', 'Fringe spread', 'Edge bloom'], ['optical', 'light-leak', 'lyrics'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<2; i++) {
        float s = float(i), x = i==0 ? fn.x : 1.0-fn.x;
        float y = fn.y;
        float roll = 0.5+0.5*sin(5.0*y+t+2.5*s+0.08*u_seed.w);
        float skin = (0.032+0.036*u_p.x)*(0.65+roll)
          + (0.006+0.013*u_p.y)*sin((12.0+5.0*c)*y-t+3.0*s);
        float d = x-skin;
        float skirt = msBell(d/(0.013+0.022*u_p.w));
        float fringe = 0.014+0.021*u_p.z+0.016*c;
        float knot = 0.5+0.5*cos(11.0*y-t+2.3*s);
        lamps += msLamp(i)*(0.24*skirt+0.11*msBell(x/0.031))*(0.26+0.74*roll)
          +msLamp(1-i)*0.20*msBell((d-fringe)/0.008)*(0.15+0.85*knot);
        lamps.z += 0.27*msBell((d+0.008)/0.0035)*roll*knot;
      }
      return lamps;
    }`, 4),

  stage(203, 'cinematic-halos', 'Cinematic Halos', 'pane', 'field', 58,
    ['Aperture', 'Orbit spread', 'Chromatic split', 'Defocus'], ['lens', 'bokeh', 'optical'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<7; i++) {
        float k = float(i), a = k*2.39996+0.06*u_seed.y;
        vec2 center = vec2(cos(a)*(0.34+0.21*u_p.y),0.27*sin(a))
          +0.064*vec2(cos(t+a),sin(t+a));
        float r = (0.065+0.059*u_p.x+0.064*c)*(1.0+0.32*cos(3.2*k));
        vec2 p = uv-center;
        float d = length(p)-r;
        float facet = 0.58+0.42*dot(normalize(p+vec2(0.00001)),vec2(cos(t-a),sin(t-a)));
        float width = 0.004+0.006*u_p.w;
        lamps += msLamp(i%3)*(0.17*msLine(d,width)+0.028*msBell(d/(3.0*width)))*facet;
        lamps += msLamp((i+1)%3)*0.14*msLine(length(p-vec2(0.005+0.014*u_p.z,0))-r,0.003)*facet*facet;
      }
      return lamps;
    }`, 3),

  stage(204, 'stage-haze-beams', 'Stage Haze Beams', 'haze', 'horizon', 58,
    ['Beam angle', 'Fan width', 'Haze texture', 'Lamp intensity'], ['stage', 'moving-head', 'haze'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<2; i++) {
        float side = i==0 ? -1.0 : 1.0;
        vec2 origin = vec2(side*0.39,-0.42);
        vec2 p = uv-origin;
        float h = max(0.0,p.y);
        float slope = -side*(0.58+0.50*u_p.x+0.26*sin(t+1.65*float(i)+0.5));
        float d = (p.x-slope*h)/sqrt(1.0+slope*slope);
        float width = 0.007+h*(0.031+0.056*u_p.y);
        float fall = smoothstep(-0.012,0.005,p.y)*exp(-1.65*h);
        float mist = 0.68+0.32*sin((15.0+17.0*c)*p.y+t+sin(10.0*p.x-t));
        lamps += msLamp(i)*fall*(0.31*msBell(d/width)*mix(1.0,mist,u_p.z)
          +0.073*msLine(d-width*(0.6+c*0.45),0.004));
        lamps.z += (0.23+0.38*u_p.w)*msBell(length(p*vec2(0.68,1))/0.018)
          +0.076*fall*msLine(d+0.58*width,0.0028);
      }
      return lamps;
    }`, 4),

  stage(205, 'velvet-flare-horizon', 'Velvet Flare Horizon', 'haze', 'horizon', 42,
    ['Horizon height', 'Flare length', 'Ember lift', 'Afterglow'], ['ember', 'cinema', 'horizon'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      float y = fn.y-(0.12+0.18*u_p.x);
      vec3 lamps = vec3(0);
      for (int i=0; i<3; i++) {
        float a = t+2.0944*float(i)+0.4;
        float x = fn.x-(0.18+0.31*float(i)+0.12*sin(a));
        float d = y+(0.008+0.025*c)*cos(a);
        lamps += msLamp(i)*(msBell(d/0.005)*exp(-abs(x)/(0.075+0.16*u_p.y))*0.45
          +msBell(d/0.029)*msBell(x/0.095)*(0.045+0.08*u_p.w));
      }
      for (int i=0; i<20; i++) {
        vec2 rnd = hash22(vec2(float(i),17.0)+u_seed.xy);
        float age = fract(t/TAU+rnd.y);
        vec2 p = vec2(fn.x-rnd.x-0.021*sin(t+rnd.x*12.0),
          y-age*(0.12+0.19*u_p.z+0.14*c));
        float spark = msBell(length(p*vec2(1.45,0.8))/(0.0035+0.002*rnd.y));
        lamps += msLamp(1+i%2)*0.38*spark*sin(PI*age);
      }
      return lamps;
    }`, 3),

  stage(206, 'laser-ribbon-grid', 'Laser Ribbon Grid', 'form', 'horizon', 58,
    ['Vanishing point', 'Grid pitch', 'Pulse length', 'Laser width'], ['youth', 'perspective', 'laser'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      float h = (0.43+0.12*u_p.x)-fn.y;
      float depth = max(h,0.025);
      // Reciprocal depth projects a regular floor grid onto the stage.
      float pitch = 1.5+0.9*u_p.y+0.85*c;
      float track = uv.x*pitch/depth+0.1*sin(t+0.4);
      float range = (0.44+0.19*c)/depth-t/TAU+0.37;
      // Ease lines through the front edge as they leave the camera frustum.
      float ray = abs(fract(track+0.5)-0.5)*depth/pitch;
      float rung = abs(fract(range+0.5)-0.5)*depth*depth/(0.44+0.19*c);
      float line = 0.0013+0.0022*u_p.w;
      float fade = smoothstep(0.052,0.17,h)*smoothstep(0.0,0.13,depth/(0.15+abs(uv.x)));
      float pulse = 0.5+0.5*cos(1.8*track+7.0*depth-t+0.1*u_seed.x);
      float packet = pow(pulse,3.0+6.0*(1.0-u_p.z));
      return fade*vec3(0.25*msLine(ray,line),0.24*msLine(rung,line)*smoothstep(-0.035,0.075,fn.y),
        0.52*msLine(ray,1.3*line)*packet)
        +vec3(0.04,0.10,0.02)*msLine(h,0.006)*msBell(uv.x/0.48);
    }`, 6),

  stage(207, 'neon-equalizer-wave', 'Neon Equalizer Wave', 'current', 'field', 48,
    ['Wave height', 'Harmonics', 'Trace width', 'Echo spread'], ['youth', 'frequency', 'praise'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<3; i++) {
        float k = float(i);
        float x = uv.x*(6.0+2.8*u_p.y+3.6*c)+1.9*k+u_seed.x*0.08;
        float y = 0.077*(k-1.0)+(0.055+0.094*u_p.x)*sin(x+t)
          + (0.022+0.032*c)*cos(1.9*x-t+1.2*k);
        float d = uv.y-y;
        float echo = 0.018+0.026*u_p.w;
        float power = 0.67+0.33*cos(x-t);
        lamps += msLamp(i)*power*(0.39*msLine(d,0.004+0.006*u_p.z)
          +0.071*msLine(d+echo,0.003)+0.029*msBell(d/0.033));
      }
      return lamps;
    }`, 5),

  stage(208, 'kinetic-diamond-tunnel', 'Kinetic Diamond Tunnel', 'form', 'field', 48,
    ['Tunnel scale', 'Twist', 'Bevel width', 'Depth fade'], ['youth', 'tunnel', 'diamond'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      vec2 center = vec2(0.047*cos(t),0.032*sin(t));
      for (int i=0; i<9; i++) {
        float k = float(i);
        float age = fract((k+t/TAU*3.0)/9.0);
        float radius = (0.78+0.65*u_p.x)*exp2(4.6*(age-1.0));
        vec2 p = msTurn((0.04+0.36*u_p.y+0.12*c)*age+0.09*sin(t+0.5))*(uv-center);
        float edge = (abs(p.x)+abs(p.y)-radius)*0.7071;
        float fade = smoothstep(0.0,0.13,age)*(1.0-smoothstep(0.83,1.0,age));
        float facet = 0.63+0.37*sin(5.0*(p.x-p.y)+t+age*5.0);
        float gain = mix(1.0,0.32+0.68*age,u_p.w);
        lamps += msLamp(i%3)*fade*gain*facet*(0.39*msLine(edge,0.003+0.004*u_p.z)
          +0.092*msLine(edge+radius*(0.036+0.065*c),0.0028));
      }
      return lamps;
    }`, 5),

  stage(209, 'pulse-arc-rings', 'Pulse Arc Rings', 'form', 'field', 42,
    ['Radial spread', 'Arc length', 'Stroke width', 'Tip light'], ['youth', 'orbit', 'arc'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      float r = length(uv), a = atan(uv.y,uv.x+1e-7);
      vec3 lamps = vec3(0);
      for (int i=0; i<7; i++) {
        float k = float(i);
        float radius = 0.095+k*(0.059+0.022*u_p.x+0.019*c);
        float spin = (i%2==0 ? t : -t)+2.39996*k+0.11*u_seed.y;
        float angle = atan(sin(a-spin),cos(a-spin));
        float arc = 0.54+0.49*u_p.y;
        float width = 0.004+0.007*u_p.z;
        float stroke = msLine(r-radius,width)*(1.0-smoothstep(arc-0.07,arc,abs(angle)));
        float tip = msBell(length(vec2(r-radius,(angle-arc+0.07)*radius))/(1.5*width));
        lamps += msLamp(i%3)*(0.30*stroke+0.067*msLine(r-radius-0.018,0.002)*stroke);
        lamps += msLamp((i+1)%3)*(0.12+0.36*u_p.w)*tip;
      }
      return lamps;
    }`, 5),

  stage(210, 'chromatic-prism-grid', 'Chromatic Prism Grid', 'pane', 'field', 48,
    ['Cell scale', 'Grid tilt', 'Wave spread', 'Facet light'], ['youth', 'prism', 'geometry'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      float pitch = 0.16+0.13*u_p.x-0.051*c;
      vec2 q = msTurn(0.19+0.53*u_p.y)*uv/pitch;
      vec2 cell = floor(q), f = fract(q);
      float band = t+0.92*cell.x+1.21*cell.y+0.1*u_seed.y;
      vec3 lamps = vec3(0);
      for(int i=0; i<3; i++) {
        float pulse = pow(0.5+0.5*cos(band+2.0944*float(i)),4.0-2.0*u_p.z);
        float edge = i==0 ? min(f.x,1.0-f.x) : (i==1 ? min(f.y,1.0-f.y) : abs(f.x-f.y)*0.7071);
        float line = msLine(edge*pitch,0.003);
        float face = msBell((f.x-f.y-0.15)/0.26)*(0.4+0.6*f.x);
        lamps += msLamp(i)*pulse*(0.31*line+(0.004+0.012*u_p.w)*face);
      }
      return lamps;
    }`, 5),

  stage(211, 'candlelight-halo-drift', 'Candlelight Halo Drift', 'haze', 'field', 48,
    ['Halo radius', 'Lift', 'Wick focus', 'Lantern bloom'], ['prayer', 'candlelight', 'acoustic'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<18; i++) {
        vec2 rnd = hash22(vec2(float(i),5.0)+u_seed.xy);
        float age = fract(t/TAU+rnd.y);
        float x = (float(i)+rnd.x)/18.0+0.015*cos(t+rnd.y*TAU);
        float base = hash12(vec2(float(i),17.0)+u_seed.zw);
        float y = 0.03+base*0.49+age*(0.24+0.27*u_p.y);
        vec2 p = (fn-vec2(x,y))*u_resolution/min(u_resolution.x,u_resolution.y);
        float r = (0.018+0.026*u_p.x+0.013*c)*(0.62+0.72*rnd.x);
        float d = length(p);
        float envelope = sin(PI*age);
        float halo = 0.095*msBell((d-r)/(0.24*r))+(0.025+0.064*u_p.w)*msBell(d/(1.45*r));
        lamps += msLamp(i%3)*envelope*halo;
        float wick = length(p*vec2(1.1,0.64));
        lamps += msLamp((i+1)%3)*envelope*(0.18+0.27*u_p.z)*msBell(wick/(0.25*r));
      }
      return lamps;
    }`, 3),

  stage(212, 'incense-ribbon-plume', 'Incense Ribbon Plume', 'current', 'columns', 58,
    ['Plume curl', 'Ribbon width', 'Separation', 'Silver lining'], ['prayer', 'smoke', 'incense'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<2; i++) {
        float side = i==0 ? -1.0 : 1.0;
        float y = fn.y, a = (6.3+2.6*c)*y-t+2.2*float(i)+0.1*u_seed.w;
        float center = side*(0.065+0.18*u_p.z)
          +(0.073+0.13*u_p.x)*sqrt(y)*sin(a)+0.033*y*cos(2.0*a+t);
        float width = (0.012+0.032*u_p.y)*(0.5+1.1*y)*(0.68+0.32*cos(a));
        float d = uv.x-center;
        float edge = d-side*width;
        float veil = msBell(d/width);
        float fade = smoothstep(0.0,0.14,y)*(1.0-0.70*smoothstep(0.7,1.0,y));
        lamps += msLamp(i)*fade*(0.075*veil+0.19*msLine(edge,0.006)*(0.65+0.35*cos(a)));
        lamps.z += fade*(0.055+0.13*u_p.w)*msLine(d+side*width*0.7,0.003)
          *(0.5+0.5*sin(1.8*a+t));
      }
      return lamps;
    }`, 3),

  stage(213, 'linen-light-fold', 'Linen Light Fold', 'material', 'field', 60,
    ['Drape', 'Pleat scale', 'Hem sheen', 'Weave'], ['prayer', 'linen', 'fabric'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec2 p = msTurn(-0.23)*uv;
      float across = p.x/(0.20+0.12*u_p.y-0.045*c);
      float drape = (0.35+0.52*u_p.x)*cos(3.4*p.y+0.42*sin(t+2.0*p.y));
      float bend = 0.12*sin(6.7*p.y-t+u_seed.z*0.09);
      float pleat = across+drape+bend;
      float fold = floor(pleat);
      float f = fract(pleat);
      float ridge = msBell((f-0.57)/0.045);
      float face = 0.015*msBell((f-0.43)/0.17)+0.037*msBell((f-0.53)/0.076);
      float light = 0.48+0.52*pow(0.5+0.5*cos(4.0*p.y+1.3*fold+t),2.0);
      float yarn = 1.0-0.18*u_p.w*(0.5+0.5*cos(135.0*p.y+1.8*sin(5.2*p.x)));
      int dye = int(mod(fold,2.0));
      return light*yarn*(msLamp(dye)*(face+0.17*ridge)
        +msLamp(1-dye)*0.042*msBell((f-0.38)/0.039)
        +vec3(0,0,0.055+0.13*u_p.z)*msBell((f-0.62)/0.021));
    }`, 2),

  stage(214, 'vesper-ember-rise', 'Vesper Ember Rise', 'haze', 'field', 40,
    ['Ember size', 'Crosswind', 'Trailing ash', 'Twilight depth'], ['vespers', 'ember', 'prayer'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<36; i++) {
        vec2 rnd = hash22(vec2(float(i),9.0)+u_seed.xy);
        float age = fract(t/TAU+rnd.y);
        float height = 0.48+0.44*rnd.x;
        float y = 0.035+(age*height)*(0.84+0.24*c);
        float x = rnd.x+(0.019+0.043*u_p.y)*sin(5.0*age+7.4*rnd.y)
          +0.018*cos(t+rnd.x*TAU);
        vec2 p = (fn-vec2(x,y))*u_resolution/min(u_resolution.x,u_resolution.y);
        float size = (0.004+0.006*u_p.x)*(0.54+rnd.y);
        float body = msBell(length(p*vec2(1.14,0.83))/size);
        vec2 tail = p+vec2(0.0,size*(0.9+u_p.z));
        float trail = msBell(length(tail*vec2(1.15,0.35))/size);
        float fade = pow(sin(PI*age),1.25);
        lamps += fade*(msLamp(i%3)*(0.41*body+0.042*msBell(length(p)/(3.7*size)))
          +msLamp((i+1)%3)*(0.046+0.09*u_p.z)*trail);
      }
      float twilight = msBell((fn.y-0.14-0.022*cos(uv.x*4.0+t))/0.056);
      return lamps+vec3(0.009+0.015*u_p.w,0.001,0.0)*twilight;
    }`, 2),

  stage(215, 'sanctuary-chalice-glow', 'Sanctuary Chalice Glow', 'haze', 'field', 58,
    ['Vessel width', 'Halo spread', 'Rim glow', 'Foot light'], ['communion', 'prayer', 'chalice'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      // An elliptical lip opens above two cupped sides. The stem and foot
      // live below the lyric region and share the lip's reflected light.
      vec2 p = fn-vec2(0.5,0.62);
      float width = 0.31+0.12*u_p.x;
      vec2 q = vec2(p.x/width,p.y/(0.26+0.04*c));
      float r = length(q);
      float a = atan(q.y,q.x+1e-7);
      float orbit = 0.5+0.5*cos(a-t+0.11*u_seed.y);
      float bowl = msBell((r-1.0)/(0.042+0.046*u_p.y))*(1.0-smoothstep(-0.02,0.34,q.y));
      float lip = msBell((length(vec2(p.x/width,p.y/0.092))-1.0)/0.071);
      float base = msBell((fn.y-0.17-0.038*msBell(p.x/0.10))/0.012)*msBell(p.x/0.16);
      float stem = msBell(p.x/0.011)*smoothstep(0.18,0.23,fn.y)*(1.0-smoothstep(0.29,0.38,fn.y));
      return vec3(bowl*(0.06+0.18*orbit),bowl*(0.03+0.17*(1.0-orbit))+0.05*stem,
        (0.06+0.14*u_p.z)*lip*(0.3+0.7*orbit)+(0.054+0.15*u_p.w)*base);
    }`, 2),

  stage(216, 'broadcast-silk-ribbons', 'Broadcast Silk Ribbons', 'current', 'horizon', 48,
    ['Ribbon span', 'Silk width', 'Curl', 'Foil edge'], ['broadcast', 'welcome', 'silk'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<3; i++) {
        float k = float(i);
        // The traveling crest uses only integral turns of the animated phase.
        float crest = sin(2.8*uv.x+t+0.93*k+0.1*u_seed.x);
        float y = -0.21+0.065*k+(0.085+0.14*u_p.x)*crest
          +(0.025+0.048*u_p.z)*sin(5.2*uv.x-t+1.3*k);
        float twist = 0.5+0.5*cos(3.4*uv.x+t+1.7*k);
        float width = (0.013+0.029*u_p.y+0.016*c)*(0.24+0.76*twist);
        float d = uv.y-y;
        float face = msBell((d+0.18*width)/width);
        float selvage = msLine(d-width,0.0038);
        lamps += msLamp(i)*((0.037+0.075*twist)*face+0.092*selvage);
        lamps += msLamp((i+1)%3)*(0.11+0.20*u_p.w)*msLine(d+0.89*width,0.003)*twist;
      }
      return lamps;
    }`, 3),

  stage(217, 'editorial-arch-frames', 'Editorial Arch Frames', 'form', 'columns', 58,
    ['Arch span', 'Frame spacing', 'Reveal depth', 'Rim travel'], ['broadcast', 'architecture', 'arch'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      vec2 p = fn-vec2(0.5,0.51);
      for (int i=0; i<6; i++) {
        float k = float(i);
        float radius = 0.16+0.071*u_p.x+k*(0.041+0.026*u_p.y+0.008*c);
        float x = p.x+0.052-0.016*k;
        float y = (p.y+0.15-0.018*k)*0.81;
        float d = length(vec2(x,max(y,0.0)))-radius;
        float bright = pow(0.5+0.5*cos(4.8*x+3.4*y+t+1.65*k+0.07*u_seed.w),2.0);
        float reveal = msBell((d+0.013)/(0.005+0.009*u_p.z));
        lamps += msLamp(i%3)*((0.075+0.21*bright)*msBell(d/0.0042)
          +0.014*reveal+0.00055*(1.0-smoothstep(-0.02,0.0,d)));
        lamps += msLamp((i+1)%3)*(0.046+0.13*u_p.w)*msBell((d-0.007)/0.0026)*bright;
      }
      return lamps;
    }`, 2),

  stage(218, 'minimal-glass-slats', 'Minimal Glass Slats', 'pane', 'columns', 48,
    ['Slat width', 'Refraction', 'Band angle', 'Frost'], ['broadcast', 'glass', 'louver'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      float pitch = 0.091+0.10*u_p.x-0.029*c;
      float q = (uv.x+0.019)/pitch, f = fract(q);
      float bevel = msBell((f-0.17)/0.10);
      float lens = sin(PI*f)*(0.13+0.57*u_p.y)+0.13*floor(q);
      float field = uv.x*(3.6+2.4*u_p.z)+uv.y*4.8+lens+u_seed.x*0.07;
      float blue = pow(0.5+0.5*cos(field+t),7.0);
      float rose = pow(0.5+0.5*cos(field-t+2.5),7.0);
      float frost = 0.88+0.12*u_p.w*cos(83.0*uv.y+2.1*floor(q));
      float glass = 0.011+0.025*msBell((f-0.32)/0.25)+0.19*bevel;
      float rim = msLine((f-0.89)*pitch,0.0026);
      return frost*vec3(glass*blue,(glass+0.046*rim)*rose,
        0.21*rim*pow(0.5+0.5*cos(field+t+2.8),5.0));
    }`, 3),

  stage(219, 'sculpted-contour-waves', 'Sculpted Contour Waves', 'material', 'field', 58,
    ['Strata spacing', 'Relief', 'Contour weight', 'Stratum shadow'], ['broadcast', 'contour', 'acoustic'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      float hill = 0.63*msBell(length((uv-vec2(-0.31,0.10))*vec2(1.22,1.92))/0.59)
        -0.41*msBell(length((uv-vec2(0.38,-0.17))*vec2(1.43,1.0))/0.42);
      float level = uv.y+(0.38+0.38*u_p.y)*hill+
        0.029*sin(4.3*uv.x+t+0.07*u_seed.x)+0.021*cos(5.6*uv.y-t);
      float spacing = 0.084+0.065*u_p.x-0.029*c;
      float q = level/spacing, f = fract(q);
      int dye = int(mod(floor(q),3.0));
      float d = (f-0.52)*spacing;
      float line = msLine(d,0.0028+0.0036*u_p.z);
      float rake = 0.55+0.45*cos(3.3*uv.x+t+q*0.34);
      return msLamp(dye)*(0.30*line*rake+(0.013+0.026*u_p.w)*msBell((f-0.43)/0.11))
        + msLamp((dye+1)%3)*0.052*msLine(d-0.014,0.002)*rake;
    }`, 3),

  stage(220, 'obsidian-prism-bevel', 'Obsidian Prism Bevel', 'material', 'field', 58,
    ['Plane scale', 'Cut angle', 'Bevel width', 'Edge polish'], ['broadcast', 'obsidian', 'prism'], glsl`
    vec3 stageLight(vec2 uv, vec2 fn, float t, float c) {
      // The perpendicular bisector of each pair of sites is an exact planar cut.
      vec2 p = msTurn(0.18+0.65*u_p.y)*uv/(0.44+0.25*u_p.x-0.12*c)+u_seed.xy*0.05;
      vec2 cell = floor(p), nearest = vec2(0), site = vec2(0);
      float best = 100.0;
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) {
        vec2 key = cell+vec2(i,j);
        vec2 v = key+0.25+0.50*hash22(key+u_seed.zw)-p;
        if(dot(v,v)<best) { best=dot(v,v); nearest=v; site=key; }
      }
      float edge = 5.0;
      vec2 normal = vec2(1,0);
      for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++) {
        if(i==0 && j==0) continue;
        vec2 key = site+vec2(i,j);
        vec2 v = key+0.25+0.50*hash22(key+u_seed.zw)-p;
        vec2 n = normalize(v-nearest);
        float cut = dot(0.5*(v+nearest),n);
        if(cut<edge) { edge=cut; normal=n; }
      }
      float bearing = dot(normal,vec2(cos(t+0.4),sin(t+0.4)));
      float strip = pow(0.5+0.5*cos(dot(p,vec2(2.9,4.3))-t),3.0);
      float width = 0.008+0.019*u_p.z;
      int facet = int(floor(3.0*hash12(site+u_seed.xy)));
      float polish = 0.072+0.28*u_p.w;
      float sheen = 0.0025+0.005*(0.5+0.5*bearing);
      return msLamp(facet)*(sheen+msBell((edge-width)/width)*(0.06+0.19*strip))
        +msLamp((facet+1)%3)*msBell(edge/(width*0.38))*polish*(0.55+0.45*bearing)
        +msLamp((facet+2)%3)*0.10*msBell((edge-2.1*width)/(width*0.44))*strip;
    }`, 3),
]);
