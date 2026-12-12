// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const OPTICS = glsl`
  float skBell(float x) { return exp(-x*x); }

  // Convolve a filament with the pixel footprint while retaining its energy.
  float skLine(float d, float width) {
    float pixel = 0.58/min(u_resolution.x,u_resolution.y);
    float sigma = sqrt(width*width+pixel*pixel);
    return width/sigma*skBell(d/sigma);
  }

  float skFill(float d) {
    float pixel = 0.8/min(u_resolution.x,u_resolution.y);
    return 1.0-smoothstep(-pixel,pixel,d);
  }

  float skBox(vec2 p, vec2 bounds) {
    vec2 q = abs(p)-bounds;
    return length(max(q,0.0))+min(max(q.x,q.y),0.0);
  }

  float skSegment(vec2 p, vec2 a, vec2 b) {
    vec2 d = b-a;
    return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-7),0.0,1.0));
  }

  mat2 skTurn(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c,s,-s,c);
  }

  vec3 skGel(int i) {
    return i == 0 ? vec3(1,0,0) : (i == 1 ? vec3(0,1,0) : vec3(0,0,1));
  }

  vec3 skNormalizeGel(vec3 c) {
    return c/max(0.050,max(c.r,max(c.g,c.b)));
  }
`;

const DEVELOP = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    // The renderer snaps winding to integers and sets it to zero on freeze.
    float t = TAU*fract(u_phase*u_wind)+SEASONAL_PHASE;
    vec3 levels = seasonalLight(uv,fn,t,u_complexity);
    vec3 mid = skNormalizeGel(u_pal[1]);
    vec3 accent = skNormalizeGel(u_pal[2]);
    vec3 tip = skNormalizeGel(u_pal[3]);
    vec3 rgb = 0.50*u_pal[0]+mix(0.74,1.22,u_complexity)*
      (mid*levels.x+accent*levels.y+tip*levels.z);
    // A luminance shoulder limits bright overlaps while preserving gel hues.
    float light = luma709(rgb);
    float excess = max(0.0,light-0.048);
    return rgb*((min(light,0.048)+excess/(1.0+10.5*excess))/max(light,1e-7));
  }
`;

function look(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], defaultPaletteId: number,
  labels: readonly [string, string, string, string], tags: string[],
  fragment: string, phase = 0,
): LookManifest {
  return {
    id, slug, name, family, composition, defaultPaletteId, version: 1, defaultFinishId: 0,
    channels: ['W'], nativeRate: 0, nativeOsc: 0, nativeWinding: 7,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.15, tier: 'supporter',
    provenance: BEAM_SHADER_PROVENANCE, tags,
    params: labels.map((label,index) => param(label.toLowerCase().replace(/ /g,'-'),
      label,0,1,0.5,index < 2)),
    fragmentSource: OPTICS + fragment + DEVELOP.replace('SEASONAL_PHASE', phase.toFixed(4)),
  };
}

export const WAVE_SEASONAL_KINETIC_LOOKS: readonly LookManifest[] = Object.freeze([
  look(221,'advent-candle-rings','Advent Candle Rings','form','field',67,
    ['Wreath size','Candle flicker','Wax halo','Rose light'],['advent','liturgical'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec2 p = (uv-vec2(0,0.049))*vec2(1.0,1.14);
      float r = length(p), az = atan(p.y,p.x+1e-6);
      float radius = 0.14+0.10*u_p.x;
      vec3 lamps = vec3(0);
      for (int i=0; i<4; i++) {
        float k = float(i), a = k*1.5708+t;
        float pulse = 0.67+0.27*sin(a)+0.06*sin(2.0*a+0.7);
        float wavering = (0.003+0.013*u_p.y)*sin(a+3.0*az);
        float d = r-radius*(0.43+0.32*k)-wavering;
        float glow = 0.19*skLine(d,0.0036+0.0022*c)
          +(0.016+0.042*u_p.z)*skBell(d/(0.012+0.004*k));
        vec2 wick = radius*(0.43+0.32*k)*vec2(cos(1.1+1.75*k),sin(1.1+1.75*k));
        float flame = skBell(length((p-wick)*vec2(1.3,0.72))/(0.011+0.005*c));
        float rose = i==2 ? 0.42+1.60*u_p.w : 1.0;
        lamps += skGel(i==2 ? 1 : 0)*rose*(glow*pulse+0.028*flame);
        lamps.z += 0.40*flame*pulse;
      }
      return lamps;
    }`),

  look(222,'palm-frond-shadows','Palm Frond Shadows','material','columns',62,
    ['Frond sway','Leaflet length','Backlight spread','Gold shafts'],['palm-sunday','easter','nature'],glsl`
    float palmCutout(vec2 p, float sway, float leaflet, float detail) {
      p.x -= 0.32*p.y*p.y+sway*p.y;
      float y = p.y+0.30;
      float rail = (1.0-smoothstep(0.003,0.008,abs(p.x)))*
        smoothstep(0.0,0.07,y)*(1.0-smoothstep(0.54,0.62,y));
      float spread = leaflet*max(0.0,1.0-abs(y-0.24)/0.35);
      float angled = y-abs(p.x)*0.64;
      float rib = abs(fract(angled*(19.0+8.0*detail))-0.5);
      float pinna = (1.0-smoothstep(0.11,0.26,rib))*
        (1.0-smoothstep(max(0.0,spread-0.017),spread+0.002,abs(p.x)))*
        smoothstep(0.01,0.095,y)*(1.0-smoothstep(0.49,0.61,y));
      return max(rail,pinna);
    }
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<3; i++) {
        float k = float(i), a = t+2.0944*k;
        vec2 anchor = vec2(0.18+0.32*k,0.47+0.08*cos(2.5*k));
        vec2 p = vec2((fn.x-anchor.x)*min(u_resolution.x/u_resolution.y,2.0),uv.y);
        p = skTurn(0.40-0.39*k+0.16*sin(a))*p;
        float shadow = palmCutout(skTurn(0.14*cos(a))*p,0.12+0.30*u_p.x*sin(a),
          0.072+0.099*u_p.y,c);
        shadow = max(shadow,0.62*palmCutout(skTurn(-0.32)*p+vec2(-0.076,0.13),
          0.12*cos(a),0.064+0.060*u_p.y,c));
        float offset = p.x-0.019*cos(a)+0.063*sin(3.0*p.y+0.5*k);
        float portrait = smoothstep(0.50,1.00,u_resolution.x/u_resolution.y);
        float shaftWidth = (0.034+0.045*u_p.z)*mix(0.73,1.0,portrait);
        float shaft = skBell(offset/shaftWidth)*skBell(p.y/0.29);
        lamps += skGel(i)*shaft*(0.18+0.12*u_p.w)*(1.0-0.94*shadow);
        lamps.z += 0.13*u_p.w*skLine(offset-0.071,0.012)*skBell(p.y/0.31)*(1.0-shadow);
      }
      return lamps;
    }`),

  look(223,'good-friday-cross-light','Good Friday Cross Light','pane','columns',69,
    ['Opening width','Ray spread','Stone bevel','Window light'],['good-friday','lent','sacred'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec2 p = uv-vec2(0,0.14);
      float width = 0.008+0.016*u_p.x;
      float span = 0.15+0.050*u_p.y;
      float cross = min(skBox(p+vec2(0,0.114),vec2(width,0.269)),
        skBox(p,vec2(span,width)));
      float gate = skFill(cross);
      float bevel = skLine(cross-0.009,0.003+0.004*u_p.z);
      vec3 lamps = vec3(0);
      for (int i=0; i<4; i++) {
        float k = float(i), a = t+1.5708*k;
        vec2 source = vec2((k-1.5)*span*0.52,0);
        vec2 q = p-source;
        float spread = (0.16+0.45*u_p.y)*(k-1.5)+0.17*sin(a);
        float ray = skLine(q.x+spread*q.y,0.009+0.013*c+0.014*abs(q.y))*
          smoothstep(-0.005,0.10,-q.y)*skBell(q.y/0.33);
        lamps += skGel(i%2)*(0.10+0.15*u_p.w)*ray*(0.82+0.18*cos(a));
      }
      lamps += vec3(0.091*bevel,0.037*skBell(cross/0.032),
        gate*(0.28+0.42*u_p.w)*(0.87+0.13*sin(t)));
      return lamps;
    }`),

  look(224,'pentecost-wind-flames','Pentecost Wind Flames','current','columns',69,
    ['Flame height','Curl','Tongue width','Ember edge'],['pentecost','fire','spirit'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float aspect = clamp(u_resolution.x/u_resolution.y,0.68,2.5);
      for (int i=0; i<5; i++) {
        float k = float(i), a = t+2.39996*k;
        float height = 0.35+0.24*u_p.x+0.09*sin(k*5.2+a);
        float y = (fn.y-0.075-0.025*cos(k*3.1))/height;
        float rise = clamp(y,0.0,1.0);
        float bend = (0.033+0.066*u_p.y)*sin(5.8*rise-a)*rise+
          0.058*cos(k*2.7)*rise*rise;
        float width = (0.012+0.025*u_p.z)*sqrt(max(0.0,sin(3.14159*rise)));
        float edge = abs((fn.x-(0.17+0.165*k))*aspect-bend)-width;
        float taper = smoothstep(0.0,0.13,y)*(1.0-smoothstep(0.81,1.0,y));
        lamps.y += 0.22*skFill(edge)*taper;
        lamps.x += (0.07+0.057*c)*skLine(edge-0.010,0.011)*taper;
        float crease = (fn.x-(0.17+0.165*k))*aspect-bend+0.31*width;
        lamps.z += (0.18+0.52*u_p.w)*skLine(crease,0.004+0.006*c)*taper*rise;
      }
      return lamps;
    }`),

  look(225,'harvest-wheat-sway','Harvest Wheat Sway','material','horizon',62,
    ['Stalk height','Wind strength','Grain length','Harvest glow'],['thanksgiving','autumn','nature'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float aspect = min(u_resolution.x/u_resolution.y,2.7);
      for (int i=0; i<9; i++) {
        float k = float(i), a = t+2.39996*k;
        float root = 0.05+0.113*k+0.013*cos(k*4.3);
        float h = (0.24+0.25*u_p.x)*(0.58+0.36*sin(k*2.2)*sin(k*2.2));
        float y = fn.y/h;
        float bend = (0.018+0.067*u_p.y)*sin(a+2.5*y)*min(y*y,1.0);
        float x = (fn.x-root)*aspect-bend;
        float stem = skLine(x,0.003)*smoothstep(0.0,0.26,y)*(1.0-smoothstep(0.91,1.0,y));
        float earY = (y-0.79)*h, awn = 0.009+0.019*u_p.z;
        vec2 ear = vec2(abs(x),earY);
        float husk = skBell(length((ear-vec2(0.008,0))*vec2(1.6,0.56))/awn);
        float kernels = 0.52+0.48*cos(earY*(165.0+120.0*c)-68.0*abs(x));
        lamps += vec3(0.12*stem,0.12*husk*(0.48+0.52*kernels),
          (0.10+0.23*u_p.w)*husk*pow(kernels,2.0));
      }
      float sky = skBell((fn.y-0.31-0.031*sin(8.0*fn.x+t))/0.082);
      lamps.x += (0.004+0.009*c)*sky;
      return lamps;
    }`),

  look(226,'epiphany-star-compass','Epiphany Star Compass','form','field',69,
    ['Compass size','Orbit swing','Engraved ticks','Starlight'],['epiphany','christmas','sacred'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec2 p = uv-vec2(0,0.056);
      float r = length(p), theta = atan(p.y,p.x+1e-6);
      float scale = 0.139+0.13*u_p.x;
      vec3 lamps = vec3(0);
      for (int i=0; i<8; i++) {
        float k = float(i), a = k*0.785398+0.036*sin(t+k*1.5708);
        vec2 q = skTurn(-a)*p;
        float reach = scale*(i%2==0 ? 0.89 : 0.49);
        reach *= 0.93+0.07*cos(t+1.5708*k);
        float tip = q.x/reach;
        float ray = abs(q.y)-(0.017+0.010*u_p.w)*(1.0-clamp(tip,0.0,1.0));
        float stroke = skFill(max(ray,max(-q.x,q.x-reach)));
        lamps += skGel(i%2==0 ? 2 : 1)*stroke*(0.17+0.44*u_p.w)*(1.0-0.54*tip);
      }
      float turn = theta-t;
      float orbit = scale*(1.17+0.11*u_p.y*cos(turn*2.0));
      float tick = abs(sin((24.0+8.0*floor(c*1.999))*turn));
      lamps.x += 0.21*skLine(r-orbit,0.004)+0.16*skLine(r-scale*1.47,0.003);
      lamps.y += (0.05+0.25*u_p.z)*skLine(r-orbit-0.024,0.010)*(1.0-smoothstep(0.09,0.46,tick));
      lamps.z += 0.25*skBell(r/0.023);
      return lamps;
    }`),

  look(227,'confetti-spark-drift','Confetti Spark Drift','form','field',72,
    ['Flutter span','Paper size','Foil glint','Tumble'],['celebration','youth','glitter'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<39; i++) {
        float k = float(i), density = clamp(22.0+17.0*c-k,0.0,1.0);
        if (density == 0.0) break;
        vec2 seed = vec2(hash12(vec2(k,7)+u_seed.xy),hash12(vec2(31,k)+u_seed.zw));
        float a = t+TAU*seed.x;
        float x = 0.065+0.87*seed.x+(0.016+0.028*u_p.x)*sin(a+TAU*seed.y);
        float y = 0.09+0.82*seed.y+(0.021+0.042*u_p.x)*cos(a);
        vec2 p = uv-(vec2(x,y)-0.5)*u_resolution/min(u_resolution.x,u_resolution.y);
        float size = (0.006+0.014*u_p.y)*(0.70+0.55*seed.y);
        if (any(greaterThan(abs(p),vec2(1.56*size+0.027)))) continue;
        p = skTurn((i%2==0 ? a : -a)+17.0*seed.y)*p;
        float roll = 0.38+(0.26+0.33*u_p.w)*abs(cos(a+5.0*seed.y));
        float shape = i%3==0 ? abs(p.x)+abs(p.y)-size :
          skBox(p,vec2(size*roll,size*(i%3==1 ? 0.45 : 1.22)));
        float sheen = 0.63+0.37*sin(a+4.0*seed.y);
        lamps += skGel(i%3)*density*skFill(shape)*(0.20+0.20*sheen);
        lamps.z += density*(0.054+0.57*u_p.z)*sheen*skLine(shape,0.0020+0.0013*u_p.z)*
          smoothstep(0.0,0.86,cos(a+3.4*seed.y));
      }
      return lamps;
    }`),

  look(228,'prism-bubble-rise','Prism Bubble Rise','pane','field',71,
    ['Bubble size','Lateral drift','Prism split','Surface sheen'],['youth','celebration','modern'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      vec2 aspect = u_resolution/min(u_resolution.x,u_resolution.y);
      for (int i=0; i<10; i++) {
        float k = float(i), a = t+2.39996*k;
        float life = fract(t/TAU+k*0.618);
        float opacity = smoothstep(0.02,0.16,life)*(1.0-smoothstep(0.84,0.98,life));
        float lane = 0.12+0.76*fract(0.137+k*0.317);
        vec2 p = uv-vec2(lane-0.5+(0.015+0.040*u_p.y)*sin(a),life-0.5)*aspect;
        float radius = (0.033+0.051*u_p.x)*(0.63+0.36*sin(k*4.4)*sin(k*4.4));
        float d = length(p)-radius;
        vec2 normal = p/max(length(p),0.00001);
        vec2 lamp = vec2(cos(a+1.35),sin(a+1.35));
        float fresnel = dot(normal,lamp), width = 0.003+0.003*c;
        lamps += opacity*vec3(
          0.17*skLine(d,width)*(0.52+0.48*fresnel)+0.008*skFill(d),
          0.22*skLine(d+(0.003+0.009*u_p.z),width)*(0.53-0.47*fresnel),
          (0.075+0.29*u_p.w)*skLine(d,width)*pow(max(0.0,fresnel),9.0));
      }
      return lamps;
    }`),

  look(229,'ribbon-streamer-dance','Ribbon Streamer Dance','current','columns',61,
    ['Silk width','Ribbon swing','Twist pitch','Selvedge shine'],['celebration','praise','kinetic'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float aspect = min(u_resolution.x/u_resolution.y,2.4);
      for (int i=0; i<4; i++) {
        float side = i%2==0 ? -1.0 : 1.0, k = float(i/2);
        float y = fn.y;
        float a = t+(7.0+7.0*u_p.z)*y+side*1.4+k*3.0;
        float x = (fn.x-(0.5+side*(0.37-0.090*k)))*aspect;
        x -= (0.026+0.073*u_p.y)*sin(a);
        float twist = 0.19+0.81*abs(cos(a));
        float width = (0.008+0.018*u_p.x)*twist;
        float d = abs(x)-width;
        float surface = skFill(d)*(0.35+0.65*twist);
        float nap = 0.70+0.30*cos(x*(480.0+140.0*c));
        float highlight = skLine(x-width*0.76,0.0021+0.002*c);
        lamps += skGel(i%2)*(0.24*surface*nap+0.054*skLine(d,0.007));
        lamps.z += (0.12+0.41*u_p.w)*highlight*twist;
        lamps += skGel(1-i%2)*0.094*skLine(x+width,0.0025)*twist;
      }
      return lamps;
    }`),

  look(230,'arcade-chevron-stream','Arcade Chevron Stream','form','columns',61,
    ['Rail span','Chevron rise','Tube width','Pulse glow'],['youth','kinetic','form'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float aspect = clamp(u_resolution.x/u_resolution.y,0.68,2.7);
      for (int i=0; i<2; i++) {
        float side = i==0 ? -1.0 : 1.0;
        float x = (fn.x-0.5-side*(0.29+0.078*u_p.x))*aspect;
        float rail = 0.045+0.046*u_p.x;
        float gate = 1.0-smoothstep(rail-0.004,rail+0.003,abs(x));
        float pitch = 0.168-0.045*c;
        float y = fn.y;
        float run = (y+abs(x)*(0.65+1.04*u_p.y))/pitch-t/TAU+0.23*side;
        float d = abs(fract(run+0.5)-0.5)*pitch;
        float tube = skLine(d,0.004+0.006*u_p.z)*gate;
        float echo = skLine(abs(fract(run+0.18)-0.5)*pitch,0.0038)*gate;
        float blink = 0.64+0.36*cos(t+9.0*y+2.0*side);
        lamps += skGel(i)*(0.27*tube+0.15*skLine(abs(x)-rail,0.0022+0.0015*c));
        lamps += skGel(1-i)*0.17*echo;
        lamps.z += (0.05+0.24*u_p.w)*tube*blink;
      }
      return lamps;
    }`),

  look(231,'starburst-firefly-meadow','Starburst Firefly Meadow','haze','horizon',72,
    ['Meadow swell','Flight arc','Spark radius','Star rays'],['celebration','sparkle','nature'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      vec2 aspect = u_resolution/min(u_resolution.x,u_resolution.y);
      for (int i=0; i<3; i++) {
        float k = float(i), a = t+2.0944*k;
        float ridge = 0.12+0.086*k+(0.022+0.038*u_p.x)*sin(7.0*fn.x+a);
        lamps += skGel(i)*(0.011+0.013*c)*skBell((fn.y-ridge)/(0.032+0.012*k));
      }
      for (int i=0; i<27; i++) {
        float k = float(i), a = t+2.39996*k;
        vec2 h = vec2(hash12(vec2(k,2)+u_seed.xy),hash12(vec2(k,3)+u_seed.zw));
        vec2 center = vec2(0.04+0.92*h.x,0.10+0.64*h.y*h.y)
          +(0.013+0.046*u_p.y)*vec2(sin(a),cos(a+4.0*h.y));
        vec2 p = uv-(center-0.5)*aspect;
        float radius = (0.006+0.014*u_p.z)*(0.62+0.42*h.x);
        float rayLength = radius*(0.76+0.88*u_p.w);
        if (any(greaterThan(abs(p),vec2(4.0*max(radius,rayLength))))) continue;
        float glow = 0.43+0.57*pow(0.5+0.5*sin(a+6.0*h.x),2.0);
        float core = skLine(length(p),radius*0.50);
        float arm = skLine(p.x,radius*0.28)*skBell(p.y/rayLength)+
          skLine(p.y,radius*0.28)*skBell(p.x/rayLength);
        float density = clamp(15.0+12.0*c-k,0.0,1.0);
        lamps += skGel(i%3)*density*glow*(0.38*core+(0.053+0.52*u_p.w)*arm);
      }
      return lamps;
    }`),

  look(232,'bauhaus-arc-grid','Bauhaus Arc Grid','form','field',72,
    ['Tile scale','Counter motion','Arc weight','Inner track'],['form','minimal','modern'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float cell = (0.22+0.14*u_p.x)*(1.0-0.17*c);
      vec2 grid = (uv+0.035*vec2(cos(t),sin(t)))/cell+0.5;
      vec2 tile = floor(grid), local = fract(grid)-0.5;
      float parity = mod(tile.x+tile.y,2.0);
      float a = t+parity*3.14159;
      vec2 q = skTurn((0.07+0.22*u_p.y)*sin(a))*local;
      int gel = int(mod(tile.x-tile.y,3.0));
      for (int i=0; i<2; i++) {
        float side = i==0 ? -1.0 : 1.0;
        vec2 corner = side*vec2(0.37,parity==0.0 ? 0.37 : -0.37);
        vec2 p = q-corner;
        float radius = 0.30+side*0.045*cos(a);
        float d = (length(p)-radius)*cell;
        float inset = (1.0-smoothstep(0.39,0.48,abs(local.x)))*
          (1.0-smoothstep(0.39,0.48,abs(local.y)));
        float line = skLine(d,0.0028+0.0045*u_p.z)*inset;
        lamps += skGel((gel+i)%3)*line*0.30;
        lamps += skGel((gel+i+1)%3)*skLine(d-0.014-0.008*c,0.0022)*
          inset*(0.068+0.24*u_p.w);
      }
      return lamps;
    }`),

  look(233,'pendulum-light-curtain','Pendulum Light Curtain','form','columns',65,
    ['Sway span','Filament count','Curtain weight','Lamp tips'],['form','stage','modern'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float aspect = max(0.84,u_resolution.x/u_resolution.y);
      float count = 8.0+floor(6.0*u_p.y+6.0*c);
      float y = 1.0-fn.y;
      float k = floor(fn.x*count);
      for (int i=-3; i<=3; i++) {
        float j = k+float(i);
        float a = t+0.76*j;
        float anchor = (j+0.5)/count;
        float lengthY = 0.62+0.15*cos(j*1.87)+0.044*cos(a);
        float x = (fn.x-anchor)*aspect;
        float bend = (0.026+0.082*u_p.x)*y*y*sin(a);
        float d = x-bend;
        float envelope = smoothstep(0.015,0.105,y)*(1.0-smoothstep(lengthY-0.03,lengthY,y));
        float filament = skLine(d,0.0018+0.0028*u_p.z)*envelope;
        float tip = skBell(length(vec2(d,(y-lengthY+0.033)*0.74))/0.010);
        lamps += skGel(int(mod(j,3.0)))*(filament*0.29+tip*(0.05+0.36*u_p.w));
      }
      return lamps;
    }`),

  look(234,'layered-paper-waves','Layered Paper Waves','material','horizon',70,
    ['Fold height','Sheet spacing','Cut depth','Edge glow'],['material','gradient','modern'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      for (int i=0; i<5; i++) {
        float k = float(i), a = t+1.72*k;
        float x = fn.x+0.05*cos(a);
        float h = 0.16+k*(0.066+0.041*u_p.y);
        h += (0.025+0.068*u_p.x)*(sin(8.0*x+a)+0.27*sin((15.0+7.0*c)*x-a));
        float d = fn.y-h;
        float shadow = smoothstep(-0.085,-0.016,d)*(1.0-smoothstep(-0.013,0.0,d));
        float paper = (0.74+0.26*cos(uv.x*210.0+uv.y*96.0));
        float rim = skLine(d,0.0029+0.0029*u_p.w);
        lamps += skGel(i%3)*(rim*(0.20+0.25*u_p.w)+shadow*(0.008+0.015*u_p.z)*paper);
        lamps += skGel((i+1)%3)*(0.028+0.083*u_p.z)*skLine(d-0.011,0.0036);
      }
      return lamps;
    }`),

  {
    id: 235, slug: 'kinetic-louvers', name: 'Kinetic Louvers',
    family: 'pane', composition: 'columns', defaultPaletteId: 67,
    version: 2, defaultFinishId: 0, channels: ['W'],
    nativeRate: 0, nativeOsc: 0, nativeWinding: 1,
    breatheThreshold: 0, boilThreshold: 0, bitrateBoost: 1.15, tier: 'supporter',
    provenance: BEAM_SHADER_PROVENANCE, tags: ['pane','stage','kinetic'],
    params: [
      param('louver-angle', 'Louver angle', 0, 1, 0.5, true),
      param('sweep-depth', 'Sweep depth', 0, 1, 0.5, true),
      param('mirror-width', 'Mirror width', 0, 1, 0.5, false),
      param('grazing-light', 'Grazing light', 0, 1, 0.5, false),
    ],
    fragmentSource: ATMOSPHERE + glsl`
      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = airFrame(fn);
        float t = u_theta*u_wind;
        vec4 seed = u_seed/64.0;
        float tilt = 0.07 + 0.55*u_p.x + 0.24*(seed.y-0.5);
        vec2 q = mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;
        float pitch = (0.36+0.15*seed.z)/(0.85+1.58*u_complexity);
        float x = q.x/pitch+seed.w;
        float blade = floor(x);
        float side = fract(x)-0.5;
        vec2 h = hash22(vec2(blade,u_seed.z));
        // Foreshorten each slat as it turns on its own fixed pivot.
        float yaw = 0.52+0.15*h.x + (0.16+0.48*u_p.y)*sin(t+0.78*blade+u_seed.x);
        float width = (0.32+0.166*u_p.z)*cos(yaw);
        float dist = width-abs(side);
        float aa = min(0.09,0.85/(pitch*u_resolution.y));
        float mask = smoothstep(-aa,aa,dist);
        float rim = exp(-abs(dist)/max(aa,0.011));
        vec3 cool = airTint(u_pal[1]);
        vec3 amber = airTint(u_pal[3]);
        vec3 plum = airTint(u_pal[2]);
        float key = 0.43*sin(t+u_seed.y)+0.29*(seed.x-0.5);
        float haze = airCloud(p*vec2(1.9,3.8)+u_seed.xy+airWind(t)*0.52);
        float hot = exp(-4.5*pow(abs(p.x-0.44*p.y-key),2.0));
        vec3 air = (cool*0.042+mix(plum,amber,hot)*hot*0.27)*exp2(3.7*haze);
        // Each face mirrors the same broad source, shifted by twice its yaw.
        float delta = 2.0*yaw-1.30+0.40*q.y+0.27*side+0.4*key;
        float reflection = exp(-7.0*delta*delta);
        float spec = exp(-119.0*delta*delta);
        vec3 metal = cool*(0.016+0.053*reflection)+mix(plum,amber,h.y)*0.014;
        metal += mix(plum,amber,0.69)*(0.11*reflection+0.15*spec)*(0.42+hot);
        metal *= 0.59+0.41*smoothstep(0.0,0.28,dist);
        vec3 col = u_pal[0]*0.65+mix(air,metal,mask);
        col += amber*u_p.w*rim*(0.055+0.71*hot)*smoothstep(-0.5,0.45,side);
        return airExpose(col,fn);
      }
    `,
  },

  look(236,'floating-monolith-rims','Floating Monolith Rims','form','field',63,
    ['Monolith height','Orbit span','Bevel depth','Rim intensity'],['form','minimal','architectural'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      vec2 aspect = u_resolution/min(u_resolution.x,u_resolution.y);
      for (int i=0; i<3; i++) {
        float k = float(i), a = t+2.0944*k;
        vec2 center = (vec2(0.25+0.25*k,0.50+0.044*cos(3.1*k))-0.5)*aspect;
        center += (0.012+0.066*u_p.y)*vec2(0.65*cos(a),sin(a));
        vec2 p = skTurn(-0.12-0.09*cos(a))* (uv-center);
        vec2 size = vec2((0.036+0.014*k)*(0.78+0.22*cos(a)),
          (0.112+0.153*u_p.x)*(0.8+0.2*sin(k*4.0)*sin(k*4.0)));
        float bevel = 0.009+0.030*u_p.z;
        float d = max(skBox(p,size),(abs(p.x)+abs(p.y)-size.x-size.y+bevel)*0.7071);
        float norm = max(0.0001,length(p));
        float side = dot(p/norm,vec2(cos(a),sin(a)));
        float edge = skLine(d,0.0024+0.0025*c);
        lamps += skGel(i)*((0.15+0.32*u_p.w)*edge*(0.56+0.44*side)+0.007*skFill(d));
        lamps += skGel((i+1)%3)*skLine(d+0.010+0.007*c,0.0028)*
          (0.15+0.17*u_p.w)*(0.56-0.44*side);
      }
      return lamps;
    }`),

  look(237,'glacier-fjord-glow','Glacier Fjord Glow','pane','horizon',68,
    ['Summit height','Water ripple','Polar glow','Ice facets'],['mountain','water','nature'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      float horizon = 0.38;
      float depth = fn.y-horizon;
      float x = fn.x+0.014*sin(88.0*depth+t)*smoothstep(-0.01,0.15,-depth)*u_p.y;
      float y = depth >= 0.0 ? depth : -depth*1.40;
      float reflection = depth >= 0.0 ? 1.0 : 0.42*exp(depth*3.5);
      vec3 lamps = vec3(0);
      float ridge = 0.0, face = 0.0, ridgeSlope = 0.0;
      for (int i=0; i<5; i++) {
        float k = float(i), peak = 0.10+0.192*k+0.019*sin(k*3.1);
        float p = x-peak;
        float height = (0.13+0.25*u_p.x)*(0.65+0.35*sin(0.8+k*4.1)*sin(0.8+k*4.1));
        float slope = p>0.0 ? 2.1+0.49*cos(k) : -1.5+0.37*sin(k);
        float mountain = max(0.0,height-p*slope-0.018*abs(sin(31.0*p)));
        if (mountain > ridge) {
          ridge = mountain;
          face = p;
          ridgeSlope = slope;
        }
      }
      float strata = 0.5+0.5*cos((19.0+14.0*c)*face+67.0*y);
      float ice = smoothstep(0.005,0.045,ridge)*skFill(y-ridge);
      float glacialShoulder = ice*smoothstep(0.045,0.16,y)*(0.33+0.67*step(0.0,ridgeSlope));
      lamps.x += reflection*ice*(0.009+0.018*u_p.w*strata);
      lamps.z += reflection*(0.21*skLine(y-ridge,0.0042)*smoothstep(0.008,0.060,ridge)
        +glacialShoulder*(0.010+0.044*u_p.w)*strata);
      float polar = y-ridge-0.099-0.036*sin(9.0*x+t)-0.012*cos(20.0*x-t);
      lamps.y += (0.026+0.14*u_p.z)*skBell(polar/(0.027+0.028*c))*
        (0.59+0.41*sin(7.0*x-t))*reflection;
      float chop = depth+0.038+0.008*cos(24.0*x-2.0*t);
      lamps.x += 0.13*skLine(chop,0.0031)*skBell((x-0.58)/0.36);
      lamps.z += 0.060*skLine(depth+0.074+0.012*sin(19.0*x+t),0.0027);
      return lamps;
    }`),

  look(238,'tide-line-shimmer','Tide Line Shimmer','current','horizon',71,
    ['Tide reach','Shoreline curl','Foam width','Moon shimmer'],['water','ocean','nature'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float x = fn.x, y = fn.y;
      for (int i=0; i<5; i++) {
        float k = float(i), a = t+1.25664*k;
        float pitch = 0.054+0.016*k+0.041*u_p.x;
        float h = 0.16+pitch*k+(0.013+0.022*u_p.y)*sin((7.2+1.2*k)*x-a)
          +0.011*sin(16.0*x+a);
        float d = y-h;
        float cap = 0.60+0.40*cos(18.0*x+a);
        float foam = skLine(d,0.0028+0.0037*u_p.z+0.002*c);
        float scatter = skLine(d+0.010+0.004*sin(21.0*x-a),0.0028);
        lamps += skGel(i%3)*(0.24*foam*cap+0.044*skBell((d+0.013)/0.017));
        lamps += skGel((i+1)%3)*(0.036+0.060*c)*scatter*(1.0-cap);
        float glitter = pow(0.5+0.5*sin((87.0+25.0*c)*x+a),5.0);
        lamps.z += (0.05+0.21*u_p.w)*glitter*foam*skBell((x-0.61)/0.24);
      }
      return lamps;
    }`),

  look(239,'highland-cloud-sea','Highland Cloud Sea','haze','horizon',68,
    ['Ridge height','Cloud drift','Mist depth','Silver lining'],['mountain','mist','nature'],glsl`
    float highlandRidge(float x) {
      float p = 1.0-abs(fract(x)-0.5)*2.0;
      float fine = 1.0-abs(fract(2.73*x+0.17)-0.5)*2.0;
      return 0.74*p+0.26*fine;
    }

    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec3 lamps = vec3(0);
      float x = fn.x, y = fn.y;
      float distant = 0.46+(0.14+0.20*u_p.x)*highlandRidge(2.73*x+0.67);
      float near = 0.31+(0.16+0.15*u_p.x)*highlandRidge(2.31*x+0.16);
      float skylight = skBell((y-distant-0.029-0.019*sin(7.0*x+t))/0.040);
      lamps.y += skylight*(0.036+0.030*c)*smoothstep(-0.006,0.018,y-distant);
      lamps.x += 0.080*skLine(y-distant,0.0032)*smoothstep(-0.01,0.03,distant-near);
      for (int i=0; i<3; i++) {
        float k = float(i), a = t+2.0944*k;
        float shift = (0.017+0.077*u_p.y)*sin(a);
        float p = x+shift;
        float crowns = 0.062*abs(cos((12.0+3.0*k)*p+1.4*k))+
          0.017*sin((27.0+3.0*c)*p-a);
        float h = 0.10+0.074*k+crowns;
        float d = y-h;
        float veil = skBell((d+0.025)/(0.021+0.027*u_p.z));
        float curl = skBell((d-0.007)/(0.005+0.007*c));
        float valley = 1.0-smoothstep(near-0.050,near-0.015,y);
        lamps += skGel(i)*valley*veil*(0.024+0.035*u_p.z);
        lamps.z += (0.025+0.13*u_p.w)*curl*valley*(0.59+0.41*cos(9.0*p+a));
      }
      return lamps;
    }`),

  look(240,'rain-on-stage-glass','Rain on Stage Glass','pane','field',67,
    ['Bokeh defocus','Drop length','Rain density','Glass edge'],['water','rain','mood'],glsl`
    vec3 seasonalLight(vec2 uv, vec2 fn, float t, float c) {
      vec2 aspect = u_resolution/min(u_resolution.x,u_resolution.y);
      vec2 refraction = vec2(0);
      vec3 lamps = vec3(0);
      float lanes = floor(10.0+7.0*u_p.z+5.0*c);
      float lane = floor(fn.x*lanes);
      for (int i=-1; i<=1; i++) {
        float k = lane+float(i);
        float h = hash12(vec2(k,1)+u_seed.xy);
        float life = fract(h-t/TAU);
        float fade = smoothstep(0.02,0.15,life)*(1.0-smoothstep(0.83,0.98,life));
        vec2 p = (fn-vec2((k+0.24+0.54*h)/lanes,life))*aspect;
        p.x += 0.007*sin(12.0*p.y+13.0*h);
        float tail = 0.018+0.085*u_p.y*h;
        float drop = skBox(p-vec2(0,tail*0.52),vec2(0.0035+0.0028*c,tail*0.5));
        float bulb = length(p*vec2(1.0,0.68))-(0.0055+0.005*h);
        float film = min(drop,bulb);
        float rim = fade*skLine(film,0.0018+0.0013*c);
        refraction += fade*skBell(film/0.016)*vec2(0.025*cos(160.0*p.x),0.011*sin(t+h));
        lamps.z += rim*(0.035+0.22*u_p.w);
        lamps.x += 0.067*fade*skLine(film+0.004,0.002);
      }
      for (int i=0; i<10; i++) {
        float k = float(i), a = t+2.39996*k;
        vec2 h = vec2(hash12(vec2(k,11)+u_seed.xy),hash12(vec2(k,12)+u_seed.zw));
        vec2 center = (vec2(0.05+0.90*h.x,0.10+0.77*h.y)-0.5)*aspect;
        vec2 p = uv-center-refraction-0.032*vec2(cos(a),sin(a+0.47));
        float r = (0.035+0.062*u_p.x)*(0.61+0.63*h.y);
        float d = length(p);
        float disk = (1.0-smoothstep(0.47*r,1.40*r,d));
        float caustic = skBell((d-r)/(0.17*r+0.002));
        lamps += skGel(i%3)*(0.078*disk+0.043*caustic)*(0.76+0.24*cos(a-1.3));
      }
      return lamps;
    }`),
]);
