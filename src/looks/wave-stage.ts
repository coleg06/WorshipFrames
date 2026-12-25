// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { GLASS, STUDIO_LIGHT } from './glass.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { LENS } from './lens.js';
import { STARS } from './cosmos.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// 13 - Sanctuary Beams. Ceiling light caught by slow, large-scale dust.
const SANCTUARY_BEAMS_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 m=reach()*orbit(t);
    float a=u_resolution.x/u_resolution.y;
    float air=stream(p*vec2(3.16,5.04)+u_seed.xy+0.19*m,vec2(1.55,0.29),u_phase*u_osc+0.16);
    float fog=exp2(1.43*air);
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=u_pal[0]+cool*(0.013+0.031*fog);
    float h=0.65-p.y;
    float field=0.0;
    for(int i=0;i<5;i++){
      float k=float(i);
      float x=p.x-a*(k-2.0)*0.19;
      float sway=sin(t+0.43*k+u_seed.z)*radians(u_p.z);
      float center=(2.0-k)*0.155+sway*2.13;
      float u=x/h-center;
      float width=(0.102+0.058*sin(2.53*k))*u_p.x;
      float wash=bell(u/(2.6*width+0.08));
      float keyRay=bell(u/(width+0.025));
      float flutes=brush(vec2(17.2*u+0.083*m.x,u_seed.w+k));
      float rays=exp2(1.84*flutes+0.63*brush(vec2(47.5*u+0.34*m.x,k)));
      float beam=(0.19*wash+0.46*keyRay)*rays*fog*exp(-2.74*h);
      float lamp=spot(vec2(x-0.17*center,h-0.083)*vec2(11.4,9.1));
      c+=mix(warm,key,0.46+0.27*cos(k))*u_p.y*beam;
      c+=key*lamp*(0.21+1.4*keyRay);
      field+=beam;
    }
    c+=stars(p-0.06*m,23.6,6.02,t,0.52*u_complexity,0.83,key)*(0.1+3.29*field);
    return exposeLight(c*(0.49+0.78*smoothstep(-0.22,0.48,p.y)),fn);
  }
`;

// 14 - Candlelight Motes. Defocused embers with flat, invisible lifetime joins.
const CANDLELIGHT_MOTES_SOURCE = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 ember=gel(u_pal[2]),key=gel(u_pal[3]);
    float air=stream(p*vec2(4.25,2.04)+u_seed.xz,vec2(-0.27,1.37),drift()+0.17);
    vec3 c=u_pal[0]+gel(u_pal[1])*(0.026+0.057*exp2(2.71*air));
    float flicker=brush(vec2(5.61*p.x+0.143*m.x,0.27*sin(2.0*t)+u_seed.z));
    float skirt=exp(-3.48*(p.y+0.5));
    c+=ember*skirt*exp2(1.48*air+flicker)*u_p.z;
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0;
      float pitch=16.8*exp(-2.46*z);
      vec2 cell=p*pitch+u_seed.yz+6.72*k;
      cell.x+=0.16*sin(4.17*p.y+t+0.51*k)+0.14*m.x;
      cell.y-=drift()*(4.0-floor(2.2*z));
      cell.y+=hash12(vec2(floor(cell.x),u_seed.x));
      vec2 h=hash22(vec2(floor(cell.x),mod(floor(cell.y),4.0-floor(2.2*z)))+k);
      vec2 v=fract(cell)-0.5-0.41*(h-0.5);
      float radius=(0.046+0.067*z*z)*(0.75+0.79*h.y)*u_p.y;
      float blur=0.16+0.27*z;
      float level=pupil(v/radius,fn-0.5,blur)+0.36*spot(v/(radius*1.52));
      float fade=1.0-smoothstep(0.18,0.27,length(v));
      float pick=smoothstep(0.96,1.17,h.x+u_p.x*(0.42+0.78*u_complexity));
      vec3 hue=mix(ember,key,h.y);
      c+=level*fade*pick*hue*u_p.z*(1.32-z)*(0.64+0.33*sin(t+11.97*h.x));
    }
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 15 - Velvet Dusk. Three broad cloud veils above a quiet, dark stage floor.
const VELVET_DUSK_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=orbit(TAU*drift())*reach();
    float y=fn.y-u_p.x;
    vec2 st=vec2(p.x+0.26*m.x,y+0.028*m.y)+u_seed.xy;
    float breeze=stream(st*vec2(2.03,8.31),vec2(2.63,0.02),drift()+0.157);
    float fold=stream(st*vec2(4.57,18.34)+0.89*breeze,vec2(1.91,-0.06),drift()+0.28);
    float cloud=u_p.z*(breeze+0.33*fold);
    float outline=bell((cloud-0.11)*6.7);
    float hot=bell((p.x+0.391-0.24*m.x)*2.5);
    vec3 cool=gel(u_pal[1]),rose=gel(u_pal[2]),lamp=gel(u_pal[3]);
    float sunset=exp(-abs(y)*3.34);
    vec3 c=cool*(0.034+0.12*exp2(2.64*cloud));
    c+=rose*(0.21+0.14*hot+0.43*outline*sunset)*sunset*u_p.y;
    c+=lamp*(0.12+hot)*sunset*sunset*u_p.y;
    c*=1.0-0.67*smoothstep(0.07,0.43,cloud);
    float mesa=brush(vec2(4.71*p.x+0.061*m.x,u_seed.x));
    float ridge=0.041*mesa+0.016*brush(vec2(12.3*p.x+0.068*m.x,u_seed.w));
    float ridge2=0.027*brush(vec2(6.91*p.x+0.129*m.x,u_seed.y));
    c=mix(cool*(0.067+0.28*hot*exp(-abs(y)*11.42)),c,smoothstep(ridge-0.004,ridge+0.005,y));
    c=mix(cool*(0.017+0.052*hot),c,smoothstep(ridge2-0.04,ridge2-0.036,y));
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 16 - Silent Sky. Fine stars, a deep wash, and one gentle shared sky rhythm.
const NORTH_STAR_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 m=orbit(t)*reach();
    vec2 q=p+0.056*m;
    vec3 ice=gel(u_pal[2]),ink=gel(u_pal[1]),white=gel(u_pal[3]);
    vec2 v=turn(0.39)*(p+0.014*m);
    float air=billow(v*vec2(3.17,7.05)+u_seed.xz+0.27*m);
    float milk=billow(v*vec2(2.49,13.42)+0.68*air+u_seed.yx);
    vec3 c=u_pal[0]+ink*(0.027+0.061*exp2(air*2.71));
    c+=ice*0.065*exp2(air*2.4+1.49*milk)*bell((v.y-0.169)*4.63);
    float dust=u_p.x*(0.46+u_complexity);
    vec3 sky=stars(q,84.0,3.8,t,0.53*dust,0.28,ice);
    sky+=stars(q,31.0,6.6,t,0.49*dust,0.73,white);
    sky+=stars(q,15.1,9.7,t,0.34*dust,1.24,white);
    vec2 polar=q-vec2(0.228*u_resolution.x/u_resolution.y,0.251);
    float line=starburst(polar,0.392,0.046*sin(t));
    float glint=1.14+0.32*sin(2.0*t);
    c+=sky*u_p.y*1.76;
    c+=ice*spot(polar*5.1)*0.33*u_p.y;
    c*=diffuseKey(fn);
    return exposeLight(c,fn)+line*white*glint*u_p.y;
  }
`;

// 17 - Rising Mist. Curl bends advected billows into fog.
const RISING_MIST_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 q=p*vec2(2.74,1.83)/u_p.z+u_seed.zw;
    vec2 eddy=vec2(stream(q,vec2(0.16,2.82),drift()+0.18),
                   stream(q+17.5,vec2(-0.33,1.42),drift()+0.39));
    vec2 curl=q+eddy*u_p.y*1.83+0.28*m;
    float folds=stream(curl*vec2(1.06,1.93),vec2(0.44,2.13),drift());
    float detail=billow(curl*2.72+1.57*folds);
    float light=exp2(2.32*folds+0.82*detail+1.23*eddy.x);
    float veil=bell((p.x+0.52*sin(2.73*p.y+0.81)+0.19*m.x)*2.84);
    float window=0.53+0.27*sin(3.76*p.x+2.3*p.y+1.45*folds);
    vec3 dyeA=gel(u_pal[1]),dyeB=gel(u_pal[2]),key=gel(u_pal[3]);
    float energy=light*(0.16+1.24*veil+0.54*window)*u_p.x;
    vec3 c=dyeA*(0.019+0.037*exp2(1.76*eddy.y));
    c+=mix(dyeB,key,smoothstep(1.25,3.8,energy)*0.69)*0.169*energy;
    return u_pal[0]+exposeLight(c*(0.29+0.84*window),fn);
  }
`;

// 18 - Still Waters. Long swells, dark water, and a distant reflected sky.
const STILL_WATERS_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float y=p.y-u_p.z;
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float blue=bell((p.x-0.48+0.089*m.x)*1.37);
    vec3 dark=gel(u_pal[1]),pool=gel(u_pal[2]),key=gel(u_pal[3]);
    vec2 st=p*vec2(2.76,14.61)+u_seed.xy;
    float cloud=stream(st,vec2(2.11,0.21),drift()+0.173);
    float sky=exp2(1.58*cloud);
    vec3 c=dark*(0.025+0.074*sky)+pool*(0.018+0.139*sky*blue);
    c+=key*exp(-abs(y)*12.7)*(0.079+0.82*blue);
    if(y<0.0){
      float z=-y;
      vec2 water=vec2(p.x/(z+0.29),0.41/(z+0.21))*0.26/u_p.y;
      vec2 q=water*vec2(0.84,12.12)+u_seed.wz;
      float swell=brush(q+0.92*m+0.61*orbit(t));
      float ripple=brush(q*vec2(2.31,3.21)+swell+1.14*orbit(t+1.71));
      float small=brush(q*vec2(6.5,8.3)+0.61*orbit(2.0*t));
      float grad=(swell+0.49*ripple+0.26*small*(0.55+u_complexity))*smoothstep(0.0,0.25,z);
      float sheen=exp2(1.92*grad);
      float reflection=bell((p.x-0.38+0.36*grad+0.089*m.x)*3.43);
      float line=bell((grad-0.32+0.21*y)*12.42)*reflection;
      c=dark*(0.017+0.029*sheen)+pool*(0.01+0.139*sheen*blue)*exp(-1.82*z);
      c+=key*(reflection*0.24*sheen+line*0.92)*exp(-3.6*z)*u_p.x;
      c+=key*(0.046+0.129*blue)*exp(-z*28.4);
    }
    c+=key*(0.23+blue)*bell(y*136.8)*0.33;
    c*=diffuseKey(fn);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

// 19 - Ribbon Fold. Analytic satin normals and a grazing, directional rim.
const RIBBON_FOLD_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(t)*reach();
    float seed=sin(u_seed.z);
    vec2 q=turn(0.47+0.081*seed)*(p+0.061*m);
    float shape=0.31*sin(q.x*1.98+0.83*m.x)+0.108*sin(5.08*q.x-0.53*m.y);
    vec3 base=gel(u_pal[1]),weft=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 c=base*0.026;
    float aa=1.0/u_resolution.y;
    for(int i=0;i<5;i++){
      float k=float(i);
      float y=q.y-0.61*u_p.x*(k-2.0)-shape;
      y+=0.13*u_p.z*sin(2.51*q.x+0.89*k+t);
      float d=y/(u_p.x*0.36);
      float curve=d+0.71*sin(1.78*q.x+t+1.23*k);
      float lobe=sin(4.26*q.x+1.74*k+u_p.w+0.46*m.x);
      float arc=bell((curve+0.42*lobe)*2.15);
      float shimmer=bell((d-0.91)/(0.043+aa))*0.68;
      float thread=brush(vec2(q.x*3.1,y*(164.0+241.0*u_complexity))+u_seed.xw);
      float edge=1.0-smoothstep(0.84,1.01+aa,abs(d));
      vec3 silk=mix(base,weft,0.43+0.43*lobe)*(0.071+0.43*arc);
      silk+=white*u_p.y*(0.46*pow(arc,4.0)+shimmer)*(0.47+0.42*lobe);
      silk*=1.0+0.153*thread;
      c*=1.0-0.83*bell((d+1.02)*2.73);
      c=mix(c,silk,edge);
    }
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 20 - Cathedral Glass. Organic thickness, seeded air, broad refracted light.
const CATHEDRAL_GLASS_SOURCE = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 st=p/u_p.z;
    vec2 q=st*vec2(1.94,0.91)+u_seed.xy;
    float ripple=billow(q);
    vec2 normal=vec2(brush(q*5.3+ripple),brush(q*7.16-ripple));
    float bubbles=brush(st*49.7+3.7*ripple);
    vec2 tile=turn(PI*0.25)*(st*vec2(1.26,0.74));
    vec2 h=hash22(floor(tile)+u_seed.zw);
    vec2 v=fract(tile)-0.5;
    float d=0.5-max(abs(v.x),abs(v.y));
    float px=1.0/(u_resolution.y*u_p.z);
    vec2 lens=(0.14*normal+0.087*v+0.021*bubbles)*u_p.x;
    vec3 c=splitRay(p+lens,0.026*normal*u_p.x);
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),h.x);
    c=mix(c,c*tint*1.41,0.61);
    float sheen=bell((ripple+0.42*normal.x+0.34*sin(t+p.y))*5.8);
    c+=tint*0.043*(0.43+h.y);
    c+=gel(u_pal[3])*sheen*u_p.y*(0.11+0.21*h.x);
    c*=exp2(1.12*ripple+0.22*bubbles);
    c*=0.04+0.96*smoothstep(0.005-px,0.015+px,d);
    float rim=bell((d-0.023)/(0.005+px))*0.012/(0.012+px);
    c+=gel(u_pal[3])*rim*(0.14+0.104*normal.x)*u_p.y;
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 21 - Glass Block. Individual pillow lenses meet softly at opaque mortar.
const GLASS_BLOCK_SOURCE = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_osc*u_theta;
    vec2 q=p/u_p.x+0.5;
    vec2 h=hash22(floor(q)+u_seed.wy);
    vec2 v=fract(q)-0.5;
    float px=0.9/u_resolution.y/u_p.x;
    vec2 corner=abs(v)-0.407;
    float dist=length(max(corner,0.0))+min(max(corner.x,corner.y),0.0)-0.071;
    float ripple=brush(3.7*v+12.41*h);
    vec2 n=vec2(v.x*abs(v.x),v.y*abs(v.y))*3.1;
    n+=vec2(ripple,brush(v*4.97+ripple))*0.19;
    vec2 lens=(n+v*exp(-abs(dist)*16.0))*u_p.y;
    vec3 transmitted=splitRay(p+0.31*lens,0.029*lens);
    vec3 reflection=lamp(p*vec2(-1,1)-0.43*lens+0.086*ripple);
    float shine=bell((dist+0.036)/(0.014+px))*0.023/(0.023+px);
    float caustic=bell((v.x+v.y-0.39*sin(t+h.y*5.2)+0.072*ripple)*6.1);
    vec3 c=transmitted+0.021*gel(u_pal[1]);
    c=mix(c,reflection+gel(u_pal[2])*0.19,0.72*exp(-abs(dist)*14.0));
    c+=gel(u_pal[3])*u_p.z*(shine*(0.46+0.42*sin(6.1*v.x+t))+0.23*caustic);
    c*=1.0+0.23*ripple*(0.58+u_complexity);
    c*=0.063+0.937*(1.0-smoothstep(-px,px,dist));
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 22 - Warm Louvers. Angled timber shadows, softly lit through frosted gaps.
const STAINED_VEIL_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 q=turn(u_p.z)*(p+0.04*m);
    float h=0.83+0.27*fn.y;
    float x=q.y/u_p.x/h+0.21*sin(t)+u_seed.y;
    float rib=fract(x);
    float air=stream(p*vec2(4.42,3.91)+u_seed.xw,vec2(-0.97,0.46),drift()+0.19);
    float width=0.34+0.12*cos(t);
    float lit=smoothstep(0.002,0.061,rib)*(1.0-smoothstep(width-0.042,width,rib));
    float key=bell((q.x-0.26*m.x)*1.39);
    float sheen=bell((rib-width-0.014)*23.18);
    vec3 amber=gel(u_pal[2]),timber=gel(u_pal[1]),warm=gel(u_pal[3]);
    float wood=brush(vec2(q.x*5.31,x*21.9)+u_seed.zy);
    vec3 c=timber*(0.051+0.074*key)*exp2(0.77*wood);
    c+=amber*(0.041+0.094*key)*exp2(air*2.37);
    c+=warm*(lit+0.39*sheen)*key*u_p.y*0.71*exp2(0.96*air);
    c+=stars(p+0.051*m,24.81,14.9,t,0.43*u_complexity,1.4,warm)*(0.23+lit);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 23 - Warm Plaster Sweep. Stationary trowel relief under wrapped raking light.
const PARCHMENT_LIGHT_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  float grain(vec2 q){
    float trough=billow(q);
    vec2 u=turn(-0.69)*(q+0.53*trough);
    float score=brush(u*vec2(9.72,43.7));
    return 0.6*trough+0.16*score+0.26*brush(q*19.1);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=p*1.75/u_p.z+u_seed.yz;
    vec2 axis=vec2(0.44*cos(t),0.58*sin(t));
    float height=grain(q);
    float delta=height-grain(q+axis*0.041);
    float rake=exp2((1.21*height+2.11*delta)*u_p.y);
    float x=p.x+0.54*p.y+0.37*sin(t);
    float beam=bell(x*1.73/u_p.x);
    float slit=bell((x-0.293)*9.6);
    float post=1.0-0.79*bell((x+0.21)*13.1);
    vec3 clay=mix(gel(u_pal[1]),gel(u_pal[2]),0.49+0.36*height);
    vec3 c=clay*(0.045+0.26*beam*post);
    c+=gel(u_pal[3])*(0.16*slit+0.106*beam)*post;
    return u_pal[0]+exposeLight(c*rake*diffuseKey(fn),fn);
  }
`;

// 24 - Pentecost Glow. Smoke and ash lit from below.
const EMBER_ASH_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 st=p*vec2(4.91,2.56)+u_seed.zy;
    float smoke=stream(st+0.36*m,vec2(0.21,2.33),drift()+0.181);
    float curl=stream(st*2.49+smoke*1.65,vec2(-0.26,2.74),drift()+0.39);
    float y=fn.y/u_p.x;
    float energy=exp2(2.91*u_p.y*smoke+1.43*curl);
    float heat=exp(-y*0.93)*u_p.z*energy;
    vec3 ember=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=u_pal[0]+gel(u_pal[1])*(0.019+0.096*exp2(1.41*smoke));
    c+=glow(ember,1.1*heat);
    c+=gold*bell((y-0.08-0.17*smoke)*1.58)*heat;
    c+=stars(p+0.084*m,23.7,4.8,t,0.33*u_complexity,1.59,gold)*min(1.0,5.0*heat);
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

/** Twelve original stage Looks; immutable, append-only IDs 13 through 24. */
export const WAVE_STAGE_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    id: 13,
    slug: 'sanctuary-beams',
    name: 'Sanctuary Beams',
    family: 'haze',
    version: 2,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.085,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.25,
    boilThreshold: 1.6,
    bitrateBoost: 1.2,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('beamWidth', 'Beam width', 0.7, 1.8, 1.15, true),
      param('hazeLight', 'Haze light', 0.35, 1.0, 0.7, true),
      param('sway', 'Beam sway', 0, 3, 2, false, { unit: 'deg' }),
    ],
    fragmentSource: SANCTUARY_BEAMS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['stage', 'volumetric', 'overhead', 'lyric-friendly'],
  },
  {
    id: 14,
    slug: 'candlelight-motes',
    name: 'Candlelight Motes',
    family: 'haze',
    version: 2,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.065,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.22,
    boilThreshold: 1.5,
    bitrateBoost: 1.2,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('motes', 'Mote density', 0.3, 1.0, 0.55, true),
      param('defocus', 'Defocus', 0.8, 1.8, 1.2, true),
      param('glow', 'Ember glow', 0.25, 0.8, 0.55, false),
    ],
    fragmentSource: CANDLELIGHT_MOTES_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['christmas', 'eve', 'communion', 'bokeh', 'warm'],
  },
  {
    id: 15,
    slug: 'velvet-dusk',
    name: 'Velvet Dusk',
    family: 'haze',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.075,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.24,
    boilThreshold: 1.6,
    bitrateBoost: 1.25,
    defaultPaletteId: 15,
    defaultFinishId: 0,
    params: [
      param('floorHeight', 'Stage floor', 0.03, 0.16, 0.07, true),
      param('twilight', 'Twilight', 0.5, 1.3, 1.0, true),
      param('cloudVeils', 'Cloud veils', 0.2, 1.0, 0.6, false),
    ],
    fragmentSource: VELVET_DUSK_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['twilight', 'sky', 'ultrawide', 'quiet'],
  },
  {
    id: 16,
    slug: 'north-star',
    name: 'Silent Sky',
    family: 'haze',
    version: 2,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.035,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.12,
    boilThreshold: 1.2,
    bitrateBoost: 1.25,
    defaultPaletteId: 22,
    defaultFinishId: 0,
    params: [
      param('starDensity', 'Star density', 0.25, 1.0, 0.55, true),
      param('starlight', 'Starlight', 0.2, 0.65, 0.45, true),
    ],
    fragmentSource: NORTH_STAR_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['advent', 'christmas', 'night', 'stars', 'quiet'],
  },
  {
    id: 17,
    slug: 'rising-mist',
    name: 'Rising Mist',
    family: 'current',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.065,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.22,
    boilThreshold: 1.4,
    bitrateBoost: 1.2,
    defaultPaletteId: 22,
    defaultFinishId: 0,
    params: [
      param('mistLight', 'Mist light', 0.35, 0.95, 0.7, true),
      param('curl', 'Curl', 0.1, 0.8, 0.45, true),
      param('plumeScale', 'Plume scale', 0.45, 1.0, 0.7, false),
    ],
    fragmentSource: RISING_MIST_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['fog', 'stage', 'horizon', 'lyric-friendly'],
  },
  {
    id: 18,
    slug: 'still-waters',
    name: 'Still Waters',
    family: 'current',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.035,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.12,
    boilThreshold: 1.2,
    bitrateBoost: 1.2,
    defaultPaletteId: 19,
    defaultFinishId: 0,
    params: [
      param('reflection', 'Reflection', 0.3, 1.0, 0.75, true),
      param('swellScale', 'Swell scale', 0.06, 0.18, 0.11, true),
      param('horizon', 'Horizon height', 0.12, 0.24, 0.2, false),
    ],
    fragmentSource: STILL_WATERS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['baptism', 'water', 'lake', 'contemplative'],
  },
  {
    id: 19,
    slug: 'ribbon-fold',
    name: 'Ribbon Fold',
    family: 'current',
    version: 2,
    composition: 'field',
    channels: ['E', 'W'],
    nativeRate: 0.07,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.23,
    boilThreshold: 1.5,
    bitrateBoost: 1.15,
    defaultPaletteId: 20,
    defaultFinishId: 0,
    params: [
      param('foldPitch', 'Fold scale', 0.35, 1.2, 0.7, true),
      param('rimLight', 'Rim light', 0.2, 1.0, 0.7, true),
      param('foldDepth', 'Fold depth', 0.5, 2.0, 1.2, false),
      param('lightAngle', 'Light angle', 0.15, 1.4, 0.6, false, { unit: 'rad' }),
    ],
    fragmentSource: RIBBON_FOLD_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['satin', 'drapery', 'warm', 'quiet'],
  },
  {
    id: 20,
    slug: 'cathedral-glass',
    name: 'Cathedral Glass',
    family: 'pane',
    version: 2,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.045,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.15,
    boilThreshold: 1.3,
    bitrateBoost: 1.15,
    defaultPaletteId: 13,
    defaultFinishId: 0,
    params: [
      param('refraction', 'Refraction', 0.2, 1.1, 0.65, true),
      param('glassSheen', 'Glass sheen', 0.1, 0.9, 0.45, true),
      param('hammerScale', 'Hammer scale', 0.25, 0.65, 0.4, false),
    ],
    lightSource: STUDIO_LIGHT, fragmentSource: CATHEDRAL_GLASS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'architectural', 'antique', 'warm'],
  },
  {
    id: 21,
    slug: 'glass-block',
    name: 'Glass Block',
    family: 'pane',
    version: 2,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.04,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.14,
    boilThreshold: 1.3,
    bitrateBoost: 1.1,
    defaultPaletteId: 24,
    defaultFinishId: 0,
    params: [
      param('blockPitch', 'Block size', 0.10, 0.3, 0.18, true),
      param('lensDepth', 'Lens depth', 0.2, 1.0, 0.65, true),
      param('bevelLight', 'Bevel light', 0.1, 0.8, 0.4, false),
    ],
    lightSource: STUDIO_LIGHT, fragmentSource: GLASS_BLOCK_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'mid-century', 'architecture', 'columns'],
  },
  {
    id: 22,
    slug: 'stained-veil',
    name: 'Warm Louvers',
    family: 'pane',
    version: 2,
    composition: 'columns',
    channels: ['E', 'W'],
    nativeRate: 0.04,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.14,
    boilThreshold: 1.3,
    bitrateBoost: 1.15,
    defaultPaletteId: 21,
    defaultFinishId: 0,
    params: [
      param('louverPitch', 'Louver spacing', 0.10, 0.32, 0.19, true),
      param('shaftLight', 'Shaft light', 0.3, 1.1, 0.8, true),
      param('angle', 'Louver angle', 0.3, 0.9, 0.55, false, { unit: 'rad' }),
    ],
    fragmentSource: STAINED_VEIL_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['timber', 'frosted', 'architecture', 'warm'],
  },
  {
    id: 23,
    slug: 'parchment-light',
    name: 'Warm Plaster Sweep',
    family: 'material',
    version: 2,
    composition: 'field',
    channels: ['W'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0,
    boilThreshold: 0,
    bitrateBoost: 1.2,
    defaultPaletteId: 23,
    defaultFinishId: 0,
    params: [
      param('sunWidth', 'Sunbeam width', 0.35, 0.85, 0.6, true),
      param('trowelDepth', 'Trowel depth', 0.2, 1.0, 0.65, true),
      param('plasterScale', 'Plaster scale', 0.3, 0.8, 0.5, false),
    ],
    fragmentSource: PARCHMENT_LIGHT_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['plaster', 'handmade', 'sunlight', 'sermon'],
  },
  {
    id: 24,
    slug: 'ember-ash',
    name: 'Pentecost Glow',
    family: 'haze',
    version: 2,
    composition: 'horizon',
    channels: ['E', 'W'],
    nativeRate: 0.055,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.18,
    boilThreshold: 1.4,
    bitrateBoost: 1.25,
    defaultPaletteId: 18,
    defaultFinishId: 0,
    params: [
      param('glowHeight', 'Glow height', 0.08, 0.22, 0.14, true),
      param('warmAir', 'Warm air', 0.1, 0.8, 0.4, true),
      param('coalLight', 'Coal light', 0.4, 1.0, 0.8, false),
    ],
    fragmentSource: EMBER_ASH_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['pentecost', 'charcoal', 'warm', 'horizon', 'led-safe'],
  },
] satisfies LookManifest[]);
