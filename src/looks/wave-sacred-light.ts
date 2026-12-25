// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

/**
 * Sacred light studies, IDs 37-52: volumetric rays, glass, caustics and
 * celestial light. Every Look is original procedural work by Beam Networks.
 */

import { GLASS, STUDIO_LIGHT } from './glass.js';
import { LENS } from './lens.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/** Per-Look helpers, prefixed with the Look ID so sources concatenate safely. */
function sacredSource(id: number, source: string): string {
  const p = `wf${id}`;
  return `
float ${p}_ph() { return u_speed == 0.0 ? 0.0 : fract(u_phase); }
float ${p}_th() { return TAU * ${p}_ph(); }
float ${p}_wind() { return u_speed == 0.0 ? 0.0 : u_wind; }
float ${p}_osc() { return u_speed == 0.0 ? 0.0 : u_osc; }
float ${p}_rad() { return u_speed == 0.0 ? 0.0 : u_R; }
vec2 ${p}_view() { return u_resolution / min(u_resolution.x, u_resolution.y); }
float ${p}_px() { return 1.0 / max(u_pxScale * min(u_resolution.x, u_resolution.y), 1.0); }
float ${p}_rpx() { return 1.0 / max(min(u_resolution.x, u_resolution.y), 1.0); }
// Smallest safe feature size: whole output pixels (x1.5 camera-safe), >= 1.25 render px.
float ${p}_aa(float outPx) {
  return max(outPx * ${p}_px() * mix(1.0, 1.5, u_cameraSafe), 1.25 * ${p}_rpx());
}
// Lifetime envelope: 0 at both ends, 1 at mid-life, flat to all orders at the wrap.
float ${p}_bump(float age) {
  if (age <= 0.0 || age >= 1.0) return 0.0;
  return exp(4.0 - 1.0 / max(age * (1.0 - age), 0.0001));
}
vec3 ${p}_grade(vec3 c, vec2 fn, float lift) {
  vec3 lab = linearToOklab(max(c, vec3(0.0)));
  float edge = smoothstep(0.35, 0.49, abs(fn.y - 0.5));
  float ceiling = mix(mix(0.239, 0.40, clamp(lift, 0.0, 1.0)), 0.60, edge);
  // C1 soft knee: identity up to 55% of the ceiling, then an exponential
  // approach that never clips, so gradients survive instead of posterizing.
  float knee = 0.55 * ceiling;
  float x = max(lab.x, 0.0);
  float L = x < knee ? x : knee + (ceiling - knee) * (1.0 - exp(-(x - knee) / (ceiling - knee)));
  lab *= L / max(x, 0.00001);
  c = max(oklabToLinear(lab), vec3(0.0));
  return c / (1.0 + luma709(c) / 0.25);
}
vec3 ${p}_tone(float t, vec2 fn, float lift) {
  return ${p}_grade(samplePalette(clamp(t, 0.0, 1.0)), fn, lift);
}
` + source;
}

// 37 - Cathedral God Rays. Volumetric shafts fanning from a high clerestory.
const GOD_RAYS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 m=orbit(t)*reach();
    float aspect=u_resolution.x/u_resolution.y;
    vec2 source=vec2(u_p.z*aspect+0.069*m.x,0.636+0.03*m.y);
    vec2 q=source-p;
    float fan=atan(q.x,q.y)/u_p.y+0.43+0.19*m.x;
    float shaft=bell(fan*1.43);
    float sky=stream(p*vec2(3.24,5.52)+u_seed.xy+0.16*m,vec2(1.77,-0.42),u_phase*u_osc+0.19);
    float fine=brush(vec2(fan*34.91,u_seed.z));
    float coarse=brush(vec2(fan*7.32+0.29*m.x,u_seed.w));
    float rays=exp2(2.49*coarse+1.23*fine);
    float columns=0.59+0.41*cos(14.0*fan+0.37*m.x);
    float light=shaft*rays*columns*exp(-1.81*length(q));
    float air=exp2((0.79+1.38*u_p.w)*sky);
    vec3 blue=gel(u_pal[1]),sun=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=u_pal[0]+blue*(0.011+0.021*air);
    c+=sun*(0.013+0.079*air)*u_p.w*shaft;
    c+=key*u_p.x*light*(0.48+0.83*air);
    c+=key*u_p.x*spot(q*4.73)*1.18;
    vec3 dust=stars(p+0.083*m,18.7,7.94,t,u_complexity*0.41,0.84,key);
    dust+=stars(p-0.037*m,48.3,13.4,t,u_complexity*0.62,0.41,key);
    c+=dust*(0.13+2.52*light)*air;
    return exposeLight(c*(0.43+0.84*smoothstep(-0.3,0.48,p.y)),fn);
  }
`;

// 38 - Rose Window. Tracery rose at the head of the nave; glass breathes with cloud light.
const ROSE_WINDOW_SOURCE = sacredSource(38, glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    vec2 view = wf38_view();
    float th = wf38_th(), R = wf38_rad(), O = wf38_osc();
    float Rw = u_p.y;
    vec2 C = vec2(0.0, 0.5 * view.y - 0.10);
    vec2 p = uv - C;
    float r = length(p) / Rw;
    float a = atan(p.y, p.x);
    // Busyness sets the tracery order (always even, so the atan seam is a lead line).
    float N = 2.0 * floor(mix(4.0, 8.0, u_complexity) + 0.5);
    float lead = wf38_aa(1.5) / Rw + 0.007;
    float zone = r < 0.16 ? 0.0 : (r < 0.56 ? 1.0 : 2.0);
    float seg = zone < 1.5 ? N : 2.0 * N;
    float s = a * seg / TAU;
    float v = 2.0 * (fract(s) - 0.5);
    float cell = mod(floor(s), seg);
    float r0 = zone < 1.5 ? 0.16 : 0.56;
    float r1 = zone < 1.5 ? 0.56 : 1.0;
    float u = clamp((r - r0) / (r1 - r0), 0.0, 1.0);
    float halfArc = 3.14159265 / seg * r;
    float dl;
    if (zone < 0.5) {
      dl = 0.16 - r;
    } else {
      // Petals: rounded at the hub end, drawn to a point at the rim.
      float prof = zone < 1.5 ? sqrt(max(sin(3.14159265 * u), 0.0))
                              : pow(max(sin(3.14159265 * min(u * 1.12, 1.0)), 0.0), 0.7) * (1.0 - 0.3 * u);
      dl = min((0.86 * prof - abs(v)) * halfArc, min(u, 1.0 - u) * (r1 - r0));
    }
    float glassMask = smoothstep(0.5 * lead, 1.5 * lead, dl);
    // Busier tracery splits each outer lancet into two lights.
    float split = smoothstep(0.35, 0.8, u_complexity) * step(1.5, zone);
    glassMask *= 1.0 - split * (1.0 - smoothstep(0.5 * lead, 1.5 * lead, abs(v) * halfArc));
    float inside = 1.0 - smoothstep(1.0, 1.0 + lead, r);
    float h = hash12(vec2(cell + 17.0 * zone, u_seed.x));
    float cloud = pfbm(p * 2.4, th, R, 3, 1.1, u_seed.zw);
    float shimmer = 0.85 + 0.15 * sin(O * th + TAU * h);
    float glow = (0.55 + 0.45 * smoothstep(-0.45, 0.55, cloud)) * shimmer;
    float eye = exp(-r * r * 40.0);
    vec3 glass = samplePalette(zone < 0.5 ? 0.95 : mix(0.4, 1.0, h)) * glow * u_p.x * (0.55 + 0.45 * u + 0.8 * eye);
    vec3 stone = samplePalette(0.03) * (0.92 + 0.08 * pfbm(uv * 3.0, 0.0, 0.0, 2, 1.0, u_seed.yx));
    float rimLit = exp(-pow((r - 1.0) * 7.0, 2.0)) + 0.6 * exp(-pow((r - 0.56) * 14.0, 2.0));
    vec3 tracery = samplePalette(0.0) * 1.1 + samplePalette(0.6) * 0.08 * rimLit;
    vec3 col = mix(stone, mix(tracery, glass, glassMask), inside);
    // Coloured spill: light carried down into the nave haze below the rose.
    float below = max(-p.y, 0.0);
    float spillAng = atan(p.x, max(-p.y, 0.001));
    float spillTone = 0.5 + 0.5 * cos(0.5 * N * spillAng + u_seed.z);
    float spill = (1.0 - inside) * u_p.z * exp(-below * 2.2) * exp(-spillAng * spillAng * 3.0);
    col += samplePalette(mix(0.5, 0.95, spillTone)) * spill * 0.12 * (0.75 + 0.25 * cloud);
    return wf38_grade(col, fragNorm, 0.0);
  }
`);

// 39 - Font Caustics. Water-light rippling across a stone floor, echoed on the vault.
const FONT_CAUSTICS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  // Light focused by two oblique wave trains on a curved stone vault.
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn),m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 q=p;
    q.y+=u_p.z*0.47*q.x*q.x;
    q=turn(-0.36)*q*u_p.y+u_seed.xy;
    float a=brush(q*3.8+0.56*m);
    q+=0.13*vec2(a,brush(q*4.17+0.23*m.yx));
    float b=sin(14.1*q.y+3.6*sin(4.3*q.x+t)+t);
    float f=sin(8.4*q.x+2.13*sin(6.3*q.y-t)-t);
    float flux=bell((b+f+a*0.79)*4.6);
    float seam=bell((0.53*b+f+0.19*a)*15.4);
    float edge=smoothstep(0.04,0.54,abs(p.y)+0.11*p.x);
    vec3 pool=gel(u_pal[1]),jade=gel(u_pal[2]),white=gel(u_pal[3]);
    float cloud=stream(p*vec2(2.63,4.06)+u_seed.wz,vec2(1,0.2),drift()+0.23);
    vec3 c=u_pal[0]+pool*(0.043+0.085*edge)*exp2(2.06*cloud);
    c+=jade*(0.031+0.08*cloud+0.24*flux)*u_p.x*edge;
    c+=white*u_p.x*(0.032+0.31*seam+0.18*flux)*edge*exp2(1.79*a);
    c+=stars(p+0.036*orbit(t),16.0,1.56,t,0.46*u_complexity,0.33,white);
    return exposeLight(max(vec3(0),c),fn);
  }
`;

// 40 - Spotlight Motes. Gold dust that only shows where the cones of light catch it.
const SPOTLIGHT_MOTES_SOURCE = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float aspect=u_resolution.x/u_resolution.y;
    float fog=stream(p*vec2(3.17,4.85)+u_seed.zy,vec2(-0.76,1.63),drift()+0.24);
    float density=exp2(2.07*fog);
    vec3 lamp=gel(u_pal[3]),gold=gel(u_pal[2]),haze=gel(u_pal[1]);
    vec3 c=haze*(0.01+0.019*density);
    float field=0.0;
    for(int i=0;i<3;i++){
      float k=float(i);
      float y=0.742+0.062*k-p.y;
      float x=p.x-(k-1.0)*0.33*aspect;
      float u=x/y+(k-1.0)*0.21+0.19*sin(t+k*1.45);
      float core=bell(u*6.71);
      float beam=bell(u*3.27)*exp(-1.42*y);
      float streak=exp2(0.79*brush(vec2(u*18.2+0.16*m.x,k+u_seed.z)));
      field+=(0.072+core)*beam*streak;
      c+=mix(gold,lamp,0.38+0.24*k)*beam*(0.203+0.72*core)*streak*density*u_p.x;
    }
    vec3 dust=vec3(0);
    for(int i=0;i<6;i++){
      float k=float(i),z=k/5.0;
      float pitch=28.0*exp(-2.79*z);
      vec2 q=(p+(0.023+0.054*z)*m)*pitch+u_seed.yz+6.38*k;
      q+=0.15*orbit(t+2.27*k);
      q.y+=hash12(vec2(floor(q.x),k+u_seed.y));
      vec2 h=hash22(floor(q)+u_seed.wx);
      vec2 v=fract(q)-0.5-0.47*(h-0.5);
      float r=(0.044+0.103*z*z)*u_p.z;
      float aa=pitch/u_resolution.y;
      float radius=sqrt(r*r+aa*aa);
      float lens=pupil(v/radius,fn-0.5,0.079+0.46*z);
      float light=(1.0-smoothstep(0.19,0.26,length(v)))*r/radius;
      float scatter=smoothstep(0.63,0.83,h.x+0.43*u_complexity);
      dust+=mix(gold,lamp,h.y)*scatter*light*(lens+0.17*spot(v/(radius*1.93)))*(1.0-0.63*z);
    }
    c+=dust*min(2.0,0.043+field*4.61)*u_p.y;
    c+=gold*field*0.094;
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 41 - Celestial Nebula. Warped gas clouds and filaments across a deep starfield.
const CELESTIAL_NEBULA_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn),m=reach()*orbit(u_theta*max(u_wind,u_osc));
    vec2 q=turn(-0.49)*(p+0.046*m);
    vec2 st=vec2(q.x*2.74,5.03*q.y)+u_seed.zy;
    float mass=stream(st,vec2(0.71,0.35),drift()+0.14);
    float spiral=brush(st*1.91-0.39*m);
    float cloud=billow(st*2.47+2.13*mass-0.18*m);
    float dust=billow(st*5.27+1.68*cloud+0.63*spiral);
    float path=q.y+u_p.z*(0.21*mass+0.029*cloud)-0.17;
    float band=bell(path*5.87)*exp2(2.61*cloud+1.4*mass+1.83*dust);
    float pillar=bell((path+0.048+0.024*dust)*21.3);
    vec3 night=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=u_pal[0]+night*(0.021+0.056*exp2(2.7*mass));
    c+=mix(rose,night,smoothstep(-0.56,0.69,q.x))*(0.081+0.24*band)*u_p.x;
    c+=gold*(0.016+0.081*band)*pillar*u_p.x;
    c*=exp2(-2.13*max(0.0,dust+0.71*cloud-0.18));
    vec2 sky=p+0.012*m;
    c+=stars(sky,31.23,7.6,t,0.46+0.36*u_complexity,0.82*u_p.y,gold);
    c+=stars(sky,11.9,0.84,t,0.74,1.83*u_p.y,mix(gold,vec3(1),0.46));
    c+=gold*starburst(q-vec2(-0.38,0.16),0.21,0.112)*u_p.y;
    return exposeLight(c,fn);
  }
`;

// 42 - Eclipse Corona. Pearl streamers, a chromosphere rim and a travelling diamond bead.
const ECLIPSE_CORONA_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn),m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(0.58,1.41,aspect);
    float scale=0.755+0.245*wide;
    vec2 q=p-vec2((0.12+0.082*wide)*aspect,0.071)+0.017*m;
    float radius=u_p.z*scale;
    float aa=0.71/u_resolution.y;
    vec2 axis=q/max(0.0001,length(q));
    float d=length(q)-radius;
    vec3 shadow=gel(u_pal[1]),haze=gel(u_pal[2]),key=gel(u_pal[3]);
    float mist=stream(p*vec2(1.8,5.4)+u_seed.yw,vec2(1.16,0.13),drift()+0.27);
    vec3 c=u_pal[0]+shadow*0.0092*exp2(3.24*mist);
    c+=stars(p+0.017*m,18.6,6.15,t,0.29+0.31*u_complexity,0.49,key);
    vec2 st=turn(0.124*sin(t))*axis;
    float ray=brush(st*4.17+u_seed.xy+0.32*m);
    float thread=billow(st*13.43+u_seed.wz+ray+0.58*m);
    float field=exp(-abs(d)*12.4/(u_p.y*scale))*exp2(1.84*ray+1.53*thread+0.41*mist);
    vec2 blaze=turn(t+u_seed.x)*vec2(0,radius);
    // The opaque disc silhouettes the corona. The moving point of
    // totality throws a hot arc and a much wider fan through the plasma.
    float facing=max(0.0,dot(axis,blaze/radius));
    float flare=facing*facing*facing;
    float surf=0.12+0.89*flare;
    c+=u_p.x*(haze*(0.22+0.93*flare)*field+key*surf*exp(-57.4*abs(d)/scale));
    vec3 sphere=u_pal[0]+shadow*(0.001+0.016*bell((d+0.006)*33.3));
    c=mix(c,sphere,1.0-smoothstep(-aa,aa,d));
    c=exposeLight(c,fn)*(1.0-0.078*smoothstep(0.52,0.87,luma709(haze)));
    float width=0.0014+0.0023*flare;
    float feather=0.61*opticalPixel()+width;
    float limb=bell(d/feather)*width/feather;
    float spill=exp(-abs(d)*(d<0.0 ? 209.0 : 68.0));
    vec3 fire=mix(haze,key,0.69*flare+0.16);
    c+=fire*u_p.x*((0.77+2.23*flare)*limb+(0.13+0.5*flare)*spill)*scale;
    c+=key*starburst(q-blaze,0.17,-0.13)*u_p.x;
    return c;
  }
`;

// 43 - Incense Ribbons. Thin smoke lifting and twisting from hidden censers.
const INCENSE_RIBBONS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn),m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 base=gel(u_pal[1]),blue=gel(u_pal[2]),pearl=gel(u_pal[3]);
    float fog=stream(p*vec2(3.3,2.17)+u_seed.xy,vec2(0.61,1.82),drift()+0.21);
    vec3 c=u_pal[0]+base*0.067*exp2(1.83*fog);
    float f=fn.y;
    for(int i=0;i<4;i++){
      float k=float(i),side=i%2==0?1.0:-1.0;
      float height=0.54+0.46*f;
      float x=p.x+side*(0.291-0.039*k)*u_resolution.x/u_resolution.y;
      float swirl=sin(6.51*f-t+1.42*k+u_seed.z);
      float path=x+u_p.y*height*(0.063*swirl+0.078*fog+0.046*m.x);
      float curl=brush(vec2(5.17*path,8.13*f)+u_seed.wz+0.63*m);
      float v=path+0.047*curl*f;
      float width=u_p.z*(0.009+0.068*f*f);
      float smoke=bell(v/width)*exp2(1.46*curl);
      float rim=bell((v-0.013*swirl)/(width*0.17+0.0016));
      vec3 colour=mix(blue,base,k*0.28);
      c+=(colour*(0.23*smoke+0.14*bell(v/(width*2.56)))+pearl*(0.119*smoke+0.23*rim))
         *u_p.x*(0.86-0.42*f);
    }
    c+=stars(p+0.07*orbit(t),21.1,1.4,t,u_complexity*0.38,0.43,pearl);
    return exposeLight(c,fn);
  }
`;

// 44 - Altar Brass Bokeh. Out-of-focus brass and candle glints through a rounded hex iris.
const ALTAR_BOKEH_SOURCE = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 q=turn(0.079)*(p+0.014*reach()*orbit(t));
    float y=q.y+0.232+0.14*q.x*q.x;
    vec3 amber=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 c=velvet(p,fn,0.65,0.49);
    c+=bulbs(p,fn,u_p.y*17.3,0.29,0.74,0.21,0.91,true)*u_p.x;
    float aa=0.71/u_resolution.y;
    float shine=0.71+0.57*cos(4.51*q.x+t+u_seed.y);
    float striation=brush(q*vec2(10.6,91.7)+u_seed.xy);
    c+=amber*0.091*bell(y*24.5)*shine;
    c+=white*0.67*bell((y+0.008)/(0.0054+aa))*shine*u_p.z*exp2(1.7*striation);
    c+=white*starburst(vec2(q.x-0.38*sin(t),y),0.23,0.13)*u_p.z;
    return exposeLight(c,fn);
  }
`;

// 45 - Prism Sunbeam. A dusty sunbeam split into spectral arcs above the room.
const PRISM_SUNBEAM_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 m=orbit(t)*reach();
    float a=u_resolution.x/u_resolution.y;
    vec2 source=vec2(-0.27*a+0.153*m.x,0.68+0.019*m.y);
    vec2 v=source-p;
    float mist=stream(p*vec2(4.03,4.88)+u_seed.yw+0.16*m,vec2(1.73,-0.18),u_phase*u_osc+0.19);
    float air=exp2(1.74*mist);
    vec3 cool=gel(u_pal[1]),hot=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=cool*(0.029+0.021*air);
    float x=atan(v.x,v.y)+0.48+0.13*sin(t);
    float beam=bell(x*3.06)*air*exp(-1.74*length(v));
    float rays=exp2(1.26*brush(vec2(x*12.4,u_seed.y+0.16*m.x)));
    c+=mix(cool,key,0.74)*u_p.y*beam*rays;
    // The bow is dispersed through three eccentric bevels. Its
    // illuminated segment advances with the key crossing the glass.
    vec2 center=vec2(0.42*a,-0.59)+0.11*m;
    vec2 q=turn(0.46+0.19*sin(t))*(p-center);
    float d=length(q*vec2(1.0,0.93))-0.83;
    float glint=bell((q.x+0.13+0.39*sin(t))*3.08);
    float arc=bell((q.x+0.14+0.52*sin(t))*2.03);
    float u=d/u_p.z;
    float fine=brush(vec2(q.x*4.1,u*7.67)+u_seed.yx);
    vec3 band=cool*bell((u-0.44)*1.72)+hot*bell((u+0.22)*3.74)+key*bell((u+0.39)*8.73);
    float facet=0.26+0.74*smoothstep(-0.06,0.03,u);
    c*=0.54;
    c+=band*(0.61+0.84*air)*arc*u_p.x*(0.82+0.39*fine);
    c*=facet;
    c+=cool*arc*exp(-abs(u-1.07)*8.6)*1.13*u_p.x;
    c+=hot*arc*exp(-abs(u-1.27)*12.6)*0.69*u_p.x;
    c+=stars(p+0.083*m,24.6,6.02,t,0.53*u_complexity,0.78,key)*(0.07+beam);
    float px=0.59/u_resolution.y;
    vec3 rim=mix(key,vec3(1),0.64)*glint*u_p.x*bell(d/(0.003+px))*0.007/(0.003+px);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn)+rim;
  }
`;

// 46 - Aurora Veil. Folded light curtains over a sleeping gothic skyline.
const AURORA_VEIL_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=0.72/u_resolution.y;
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 blue=gel(u_pal[1]),mint=gel(u_pal[2]),silver=gel(u_pal[3]);
    float fog=stream(p*vec2(2.61,4.81)+u_seed.wz,vec2(1.7,0.37),drift()+0.17);
    vec3 c=u_pal[0]+blue*0.057*exp2(1.91*fog);
    c+=stars(p+0.021*m,19.4,4.43,t,0.45+0.43*u_complexity,0.66,silver);
    for(int i=0;i<2;i++){
      float k=float(i);
      float x=p.x+0.39*k+0.27*p.x*p.y+0.097*m.x;
      float xWave=x+0.081*brush(vec2(x*3.73+u_seed.z,k+0.31*m.y));
      float y=p.y+0.06*k-0.164-0.081*sin(4.71*xWave+t+2.6*k);
      y+=0.046*sin(8.29*x-2.0*t+u_seed.w);
      float light=0.64+0.34*brush(vec2(xWave*70.18,u_seed.y+0.41*m.x));
      float fall=exp(-abs(y)/u_p.y)*smoothstep(-0.023,0.037,y);
      float phase=0.56+0.44*sin(5.9*x+t-2.8*k+u_seed.y);
      vec3 hue=mix(blue,mint,phase);
      c+=u_p.x*light*(hue*fall*(0.26+0.86*phase)+silver*0.16*bell(y*47.2));
    }
    c+=mint*0.093*bell((p.y+0.33)*6.48)*exp2(2.03*fog);
    for(int i=0;i<3;i++){
      float k=float(i);
      float pitch=16.91-4.73*k;
      float x=p.x*pitch+5.7*k+u_seed.x+0.11*k*m.x;
      vec2 h=hash22(vec2(floor(x),k+u_seed.w));
      float spire=smoothstep(0.79,0.84,h.y)*max(0.0,1.0-6.7*abs(fract(x)-0.5));
      float roof=0.041*bell((fract(x)-0.5)*2.6);
      float top=-0.446-0.061*k+u_p.z*(0.14*h.x+0.119*spire+roof);
      float cover=1.0-smoothstep(-aa,aa,p.y-top);
      c=mix(c,u_pal[0]+blue*0.029*exp(-1.4*k),cover*u_p.z);
    }
    return exposeLight(c,fn);
  }
`;

// 47 - Halo Rings. Thin luminous halos rising out of a crown of light.
const HALO_RINGS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float t=TAU*drift(),aa=0.67*opticalPixel();
    vec2 q=turn(0.16*sin(t+u_seed.x))*(p-vec2(0.0,0.067)+0.034*m);
    vec3 blue=gel(u_pal[1]),violet=gel(u_pal[2]),white=gel(u_pal[3]);
    float fog=stream(p*vec2(3.22,5.36)+u_seed.xy,vec2(0.91,0.25),drift()+0.22);
    vec3 c=u_pal[0]+blue*0.012*exp2(2.86*fog),shine=vec3(0);
    for(int i=0;i<6;i++){
      float k=float(i);
      float scale=0.16+0.11*k;
      float squash=u_p.y*(0.91+0.14*sin(t+1.26*k));
      vec2 v=q-vec2(0.034*cos(t+0.52*k),0.059*k-0.176);
      vec2 e=v/vec2(scale,scale*squash);
      // Correct ellipse distance along the projected normal. This keeps
      // the rim thickness constant on the tight curves at either end.
      float r=max(0.0001,length(e));
      float d=(r-1.0)*scale*r/max(r,length(e/vec2(1,squash)));
      float facing=clamp(0.5+0.5*dot(e/r,orbit(t+1.81*k)+vec2(0,1)),0.0,1.0);
      float flare=pow(facing,5.0);
      float glint=flare*flare*flare;
      float width=0.00162*u_p.z;
      float edge=bell(d/(width+aa))*width/(width+aa);
      vec3 lamp=mix(blue,violet,k*0.2);
      c+=lamp*(0.18+0.82*flare)*u_p.x*(edge+0.27*exp(-abs(d)*48.4));
      c+=white*0.27*exp(-abs(d)*121.1)*flare*u_p.x;
      shine+=mix(lamp,white,0.38+0.47*flare)*(0.083+1.93*glint)*edge*u_p.x;
    }
    c+=stars(p+0.036*m,15.91,1.38,t,u_complexity*0.61,0.36,white);
    float spread=smoothstep(0.53,1.61,u_resolution.x/u_resolution.y);
    return 0.72*exposeLight(c,fn)+shine*(0.56+0.44*spread);
  }
`;

// 48 - Lancet Shadows. Sun through tall pointed lancets, laid across the stone.
const LANCET_SHADOWS_SOURCE = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 m=orbit(t)*reach();
    vec2 q=vec2(p.x+u_p.z*p.y,p.y+0.16*p.x)+m*0.073;
    float width=u_p.y;
    float cell=q.x/(3.41*width)+u_seed.x;
    vec2 f=vec2((fract(cell)-0.5)*3.41,(q.y-0.061)/width);
    float arch=length(vec2(abs(f.x)+0.57,max(f.y,0.0)))-1.57;
    float lower=abs(f.y+1.24)-2.21;
    float mullion=0.071-abs(f.x);
    float bar=0.063-abs(f.y+1.34);
    float rose=abs(length(f-vec2(0,0.75))-0.26)-0.061;
    float window=max(arch,max(mullion,bar));
    window=max(window,max(lower,-rose));
    float soft=0.046+0.13*(0.51+0.49*sin(t+q.x*4.6));
    float mask=1.0-smoothstep(-soft,soft,window);
    float wall=brush(p*vec2(16.2,9.73)+u_seed.yz);
    float dust=grainField(p,376.0);
    float sun=bell((q.x+0.393-0.31*sin(t))*2.91);
    vec3 stone=gel(u_pal[1]),key=gel(u_pal[2]),ivory=gel(u_pal[3]);
    vec3 c=u_pal[0]+stone*(0.063+0.094*sun);
    float spill=exp(-2.2*max(window,0.0));
    c+=key*(0.036+0.57*mask+0.13*spill)*u_p.x*(0.22+0.78*sun);
    c*=exp2(0.61*wall+0.42*dust);
    c+=ivory*0.148*sun*bell((p.y+0.24)*4.3);
    c+=stars(p+m*0.047,22.81,5.62,t,u_complexity*0.34,0.47,ivory);
    return exposeLight(c,fn);
  }
`;

// 49 - Starlight Trails. Long-exposure star arcs wheeling around a hidden pole.
const STAR_TRAILS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  // Populate complete circular paths. Polar distance is evaluated per
  // concentric lane, so a trail crossing the angular seam has no end cut.
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach(),p=framePoint(fn);
    vec2 q=p-vec2(u_p.z*u_resolution.x/u_resolution.y,0.079)+0.028*m;
    float r=length(q);
    float angle=atan(q.y,q.x+0.00001)/TAU;
    vec3 blue=gel(u_pal[1]),red=gel(u_pal[2]),white=gel(u_pal[3]);
    float cloud=stream(p*vec2(2.41,4.16)+u_seed.xy,vec2(0.78,0.29),drift()+0.19);
    vec3 c=u_pal[0]+blue*0.071*exp2(2.45*cloud);
    c+=red*0.083*bell((p.y+0.38)*5.3);
    c+=stars(turn(t)*q,17.4,2.83,t,0.56,0.21,white);
    for(int i=0;i<3;i++){
      float k=float(i), pitch=(57.2+37.61*k)*(0.57+0.78*u_complexity);
      float lane=r*pitch+u_seed.y;
      vec2 h=hash22(vec2(floor(lane),u_seed.z+4.73*k));
      float dr=fract(lane)-0.5-0.41*(h.x-0.5);
      float head=fract(angle+h.y+drift()-0.42)-0.5;
      float aa=0.69*pitch/u_resolution.y;
      float w=sqrt(aa*aa+0.014);
      float filament=bell(dr/w)*0.123/w;
      float longTail=exp(-abs(head)/(0.16*u_p.y))*smoothstep(-0.003,0.003,head)*(1.0-smoothstep(0.31,0.49,head));
      float star=bell(head*587.1);
      float area=smoothstep(0.032,0.18,r)*(1.0-smoothstep(0.32,0.5,abs(dr)));
      vec3 light=mix(white,red,0.62*h.x);
      c+=light*(0.057*bell(dr*3.13)+filament)*(0.76*longTail+1.42*star)*area*u_p.x;
    }
    c+=white*starburst(q,0.14,0.06)*u_p.x;
    return exposeLight(c,fn);
  }
`;

// 50 - Candlelit Nave. Twin rows of candles receding under ribbed vaults.
const CANDLELIT_NAVE_SOURCE = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn),m=orbit(t)*reach();
    vec2 q=p+0.013*m;
    vec3 stone=gel(u_pal[1]),flame=gel(u_pal[2]),white=gel(u_pal[3]);
    float fog=billow(p*vec2(3.71,6.81)+u_seed.xy+0.16*m);
    vec3 c=u_pal[0]+stone*(0.027+0.061*bell(p.y*2.71))*exp2(2.37*fog);
    float aa=0.71/u_resolution.y;
    for(int i=0;i<8;i++){
      float k=float(i),z=exp(-0.29*k);
      vec2 v=vec2(abs(q.x),q.y)/z;
      float vault=length(vec2(v.x+0.23,max(v.y-0.31,0.0)))-0.878;
      float d=abs(vault);
      c+=flame*exp(-d*23.1)*z*u_p.z*exp2(1.13*fog)*0.17;
      c*=1.0-0.53*bell((vault-0.013)*39.1);
      v-=vec2(0.52,-0.31);
      float a=t+2.51*k+u_seed.x+step(0.0,q.x);
      float pulse=0.78+0.23*u_p.y*sin(3.0*a)+0.16*u_p.y*sin(5.0*a);
      float fire=spot((v-vec2(0.006*sin(3.0*a),0.16))*vec2(111.0,34.7));
      float glow=spot((v-vec2(0,0.159))*vec2(8.61,6.7));
      float wax=1.0-smoothstep(-aa,aa,max(abs(v.x)-0.024,abs(v.y-0.061)-0.068));
      c=mix(c,flame*(0.079+0.34*bell((v.y-0.131)*27.1)),wax);
      c+=flame*glow*u_p.x*pulse*0.34;
      c+=white*(1.18*fire+0.11*spot((v-vec2(0,0.16))*18.4))*u_p.x*pulse;
    }
    c+=stars(p+0.117*m,13.73,2.21,t,0.44*u_complexity,0.52,white);
    return exposeLight(c,fn)+0.21*c*smoothstep(0.7,1.4,luma709(c));
  }
`;

// 51 - Radiant Sunburst. A sun on the sea line throwing slow wheeling rays.
const SUNBURST_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    p.y+=u_p.z+0.067;
    vec2 q=p-vec2(-0.123+0.093*m.x,0);
    float a=atan(q.x,max(0.0,q.y)+0.00001);
    float n=floor(u_p.y+0.5);
    float edge=cos(a*n+0.461*sin(t));
    float cloud=stream(q*vec2(3.61,9.43)+u_seed.zy,vec2(1.39,0.12),drift()+0.21);
    float haze=exp2(1.71*cloud);
    float lamp=exp(-3.44*length(q));
    float rays=smoothstep(-0.41,0.16,edge+0.41*cloud);
    vec3 rust=gel(u_pal[1]),red=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=u_pal[0]+rust*(0.053+0.11*lamp)*haze;
    c+=red*u_p.x*(0.038+0.68*lamp*rays)*haze;
    c+=gold*u_p.x*(0.44*lamp+2.34*spot(q*31.47));
    float ripple=brush(p*vec2(4.61,111.7)+u_seed.wy+0.52*m);
    vec3 sea=rust*0.041+red*0.094*lamp*exp2(ripple);
    sea+=gold*(0.063+0.86*bell((q.x+ripple*0.063)*16.1))*lamp*exp2(3.11*ripple)*u_p.x;
    c=mix(c,sea,1.0-smoothstep(-0.006,0.002,p.y));
    c+=stars(p+0.026*m,22.1,11.7,t,u_complexity*0.47,0.28,gold);
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 52 - Diamond Shimmer. A faceted crystal wall catching slow glints.
const DIAMOND_SHIMMER_SOURCE = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn),m=reach()*orbit(t);
    vec2 q=turn(0.78)*(p+0.048*m);
    vec2 g=q/(u_p.y*(1.56-0.61*u_complexity));
    vec2 cell=floor(g);
    vec2 rand=hash22(cell+u_seed.xy);
    vec2 f=fract(g)-0.5;
    float axis=step(abs(f.y),abs(f.x));
    float edge=max(abs(f.x),abs(f.y));
    vec2 slope=mix(vec2(0,sign(f.y)),vec2(sign(f.x),0),axis);
    vec2 ray=0.183*(rand-0.5)+0.24*slope*(0.56+0.44*sin(t+rand.y*TAU));
    vec3 light=splitRay(p+ray,slope*0.091*u_p.z);
    float key=0.43+0.41*cos(t+6.21*rand.y+dot(slope,vec2(1.62,0.37)));
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),rand.x);
    vec3 c=u_pal[0]+light*(0.21+0.66*key)+tint*(0.021+0.104*key);
    float rim=bell((edge-0.49)/(0.011+0.27/(u_p.y*u_resolution.y)));
    float glint=pow(0.5+0.5*cos(6.28*rand.x+t),19.0);
    c+=gel(u_pal[3])*(rim*0.113+spot(f*6.1)*glint*0.86)*key*u_p.x;
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

/** IDs 37..52 are permanent; array position is never serialized. */
export const WAVE_SACRED_LIGHT_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 37, slug: 'clerestory-god-rays', name: 'Clerestory Rays', family: 'haze',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.05, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.2,
    defaultPaletteId: 13, defaultFinishId: 0,
    params: [
      param('rayLight', 'Ray light', 0.3, 1.0, 0.7, true),
      param('fan', 'Fan width', 0.35, 1.1, 0.75, true, { unit: 'rad' }),
      param('source', 'Window position', -0.45, 0.45, -0.2, false),
      param('haze', 'Haze', 0, 1, 0.5, false),
    ],
    fragmentSource: GOD_RAYS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['volumetric', 'god-rays', 'cathedral', 'worship'],
  },
  {
    id: 38, slug: 'rose-window', name: 'Rose Window', family: 'pane',
    version: 1, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.045, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.14, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 3, defaultFinishId: 0,
    params: [
      param('glassLight', 'Glass light', 0.3, 1.0, 0.75, true),
      param('roseSize', 'Rose size', 0.25, 0.5, 0.36, true),
      param('spill', 'Colour spill', 0, 1, 0.5, false),
    ],
    fragmentSource: ROSE_WINDOW_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stained-glass', 'gothic', 'rose', 'cathedral'],
  },
  {
    id: 39, slug: 'font-caustics', name: 'Font Caustics', family: 'current',
    version: 2, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.06, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.18, boilThreshold: 1.5, bitrateBoost: 1.25,
    defaultPaletteId: 19, defaultFinishId: 0,
    params: [
      param('causticLight', 'Caustic light', 0.3, 1.0, 0.7, true),
      param('ripple', 'Ripple scale', 0.6, 2.0, 1.1, true),
      param('vault', 'Vault reflection', 0, 1, 0.5, false),
    ],
    fragmentSource: FONT_CAUSTICS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['baptism', 'water', 'caustics', 'cathedral'],
  },
  {
    id: 40, slug: 'spotlight-motes', name: 'Spotlight Motes', family: 'haze',
    version: 2, composition: 'columns', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.2,
    defaultPaletteId: 26, defaultFinishId: 0,
    params: [
      param('coneLight', 'Cone light', 0.2, 0.9, 0.55, true),
      param('moteGlow', 'Mote glow', 0.2, 1.0, 0.7, true),
      param('moteSize', 'Mote size', 0.6, 1.6, 1.0, false),
    ],
    fragmentSource: SPOTLIGHT_MOTES_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['dust', 'spotlight', 'stage', 'gold'],
  },
  {
    id: 41, slug: 'celestial-nebula', name: 'Celestial Nebula', family: 'haze',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.035, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.11, boilThreshold: 1.2, bitrateBoost: 1.25,
    defaultPaletteId: 46, defaultFinishId: 0,
    params: [
      param('cloudLight', 'Cloud light', 0.2, 1.0, 0.65, true),
      param('stars', 'Star density', 0, 1, 0.5, true),
      param('warp', 'Cloud warp', 0.2, 1.2, 0.7, false),
    ],
    fragmentSource: CELESTIAL_NEBULA_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['cosmos', 'creation', 'night', 'stars'],
  },
  {
    id: 42, slug: 'eclipse-corona', name: 'Eclipse Corona', family: 'form',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 32, defaultFinishId: 0,
    params: [
      param('coronaLight', 'Corona light', 0.3, 1.0, 0.75, true),
      param('reach', 'Streamer reach', 0.4, 1.4, 0.9, true),
      param('discSize', 'Disc size', 0.08, 0.2, 0.13, false),
    ],
    fragmentSource: ECLIPSE_CORONA_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['celestial', 'eclipse', 'halo', 'good-friday'],
  },
  {
    id: 43, slug: 'incense-ribbons', name: 'Incense Ribbons', family: 'current',
    version: 2, composition: 'columns', channels: ['E', 'W'],
    nativeRate: 0.05, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.15,
    defaultPaletteId: 33, defaultFinishId: 0,
    params: [
      param('smokeLight', 'Smoke light', 0.3, 1.0, 0.7, true),
      param('sway', 'Sway', 0.2, 1.2, 0.7, true),
      param('ribbonWidth', 'Ribbon width', 0.5, 1.6, 1.0, false),
    ],
    fragmentSource: INCENSE_RIBBONS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['incense', 'prayer', 'smoke', 'liturgy'],
  },
  {
    id: 44, slug: 'altar-brass-bokeh', name: 'Altar Brass Bokeh', family: 'material',
    version: 2, composition: 'horizon', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 44, defaultFinishId: 0,
    params: [
      param('brassGlow', 'Brass glow', 0.3, 1.0, 0.7, true),
      param('discSize', 'Disc size', 0.04, 0.12, 0.07, true),
      param('railGleam', 'Rail gleam', 0, 1, 0.5, false),
    ],
    fragmentSource: ALTAR_BOKEH_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['bokeh', 'brass', 'altar', 'christmas'],
  },
  {
    id: 45, slug: 'prism-sunbeam', name: 'Prism Sunbeam', family: 'pane',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.04, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 48, defaultFinishId: 0,
    params: [
      param('arcLight', 'Arc light', 0.3, 1.0, 0.7, true),
      param('beamLight', 'Sunbeam', 0, 1, 0.55, true),
      param('arcWidth', 'Arc width', 0.06, 0.2, 0.11, false),
    ],
    fragmentSource: PRISM_SUNBEAM_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['prism', 'rainbow', 'covenant', 'sunlight'],
  },
  {
    id: 46, slug: 'sanctuary-aurora', name: 'Sanctuary Aurora', family: 'haze',
    version: 2, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.05, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.15, boilThreshold: 1.4, bitrateBoost: 1.2,
    defaultPaletteId: 47, defaultFinishId: 0,
    params: [
      param('auroraLight', 'Aurora light', 0.3, 1.0, 0.7, true),
      param('curtainDrop', 'Curtain drop', 0.08, 0.35, 0.17, true),
      param('skyline', 'Skyline', 0, 1, 0.7, false),
    ],
    fragmentSource: AURORA_VEIL_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['aurora', 'night', 'skyline', 'wonder'],
  },
  {
    id: 47, slug: 'halo-rings', name: 'Halo Rings', family: 'form',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 24, defaultFinishId: 0,
    params: [
      param('haloLight', 'Halo light', 0.3, 1.0, 0.7, true),
      param('tilt', 'Ring tilt', 0.2, 1.0, 0.38, true),
      param('ringWidth', 'Ring width', 0.5, 2.0, 1.0, false),
    ],
    fragmentSource: HALO_RINGS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['halo', 'glory', 'geometric', 'easter'],
  },
  {
    id: 48, slug: 'lancet-shadows', name: 'Lancet Shadows', family: 'form',
    version: 2, composition: 'columns', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.1,
    defaultPaletteId: 23, defaultFinishId: 0,
    params: [
      param('sunLight', 'Sunlight', 0.3, 1.0, 0.7, true),
      param('lancetWidth', 'Lancet width', 0.06, 0.18, 0.11, true),
      param('skew', 'Sun angle', -0.6, 0.6, 0.25, false),
    ],
    fragmentSource: LANCET_SHADOWS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['gothic', 'architecture', 'sunlight', 'lent'],
  },
  {
    id: 49, slug: 'starlight-trails', name: 'Starlight Trails', family: 'haze',
    version: 2, composition: 'field', channels: ['E', 'W'],
    nativeRate: 0.03, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.15,
    defaultPaletteId: 34, defaultFinishId: 0,
    params: [
      param('trailLight', 'Trail light', 0.3, 1.0, 0.7, true),
      param('trailLength', 'Trail length', 0.2, 1.0, 0.55, true, { unit: 'rad' }),
      param('pole', 'Pole position', -0.5, 0.5, 0.3, false),
    ],
    fragmentSource: STAR_TRAILS_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stars', 'night', 'advent', 'long-exposure'],
  },
  {
    id: 50, slug: 'candlelit-nave', name: 'Candlelit Nave', family: 'haze',
    version: 2, composition: 'horizon', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.15,
    defaultPaletteId: 1, defaultFinishId: 0,
    params: [
      param('candleGlow', 'Candle glow', 0.3, 1.0, 0.7, true),
      param('flicker', 'Flicker', 0, 1, 0.5, true),
      param('vaultLight', 'Vault light', 0, 1, 0.5, false),
    ],
    fragmentSource: CANDLELIT_NAVE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['candles', 'christmas-eve', 'nave', 'vigil'],
  },
  {
    id: 51, slug: 'sunburst-horizon', name: 'Sunburst Horizon', family: 'form',
    version: 2, composition: 'horizon', channels: ['E', 'W'],
    nativeRate: 0.04, nativeWinding: 1, nativeOsc: 0,
    breatheThreshold: 0.12, boilThreshold: 1.3, bitrateBoost: 1.15,
    defaultPaletteId: 40, defaultFinishId: 0,
    params: [
      param('rayLight', 'Ray light', 0.3, 1.0, 0.7, true),
      param('rayCount', 'Ray count', 8, 24, 14, true, { integer: true }),
      param('horizon', 'Horizon height', 0.08, 0.2, 0.13, false),
    ],
    fragmentSource: SUNBURST_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['sunrise', 'easter', 'sea', 'radiant'],
  },
  {
    id: 52, slug: 'diamond-shimmer', name: 'Diamond Shimmer', family: 'material',
    version: 2, composition: 'field', channels: ['E', 'O'],
    nativeRate: 0.03, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.1, boilThreshold: 1.2, bitrateBoost: 1.2,
    defaultPaletteId: 22, defaultFinishId: 0,
    params: [
      param('glint', 'Glint', 0.3, 1.0, 0.7, true),
      param('facetSize', 'Facet size', 0.06, 0.18, 0.11, true),
      param('caustic', 'Caustic web', 0, 1, 0.5, false),
    ],
    lightSource: STUDIO_LIGHT, fragmentSource: DIAMOND_SHIMMER_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['crystal', 'facets', 'sparkle', 'glory'],
  },
] satisfies LookManifest[]);
