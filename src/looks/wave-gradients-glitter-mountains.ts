// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { LENS } from './lens.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const COLOR_AND_MOTION = glsl`
  // The fragment wrapper supplies the engine uniforms and GLSL stdlib.
  // An integer harmonic preserves the same position and velocity at the loop cut.
  float waveCycle() {
    return u_speed == 0.0 ? 0.0 : fract(fract(u_phase) * max(u_osc, 1.0));
  }

  vec2 waveOrbit(float angle) {
    return vec2(cos(angle), sin(angle));
  }

  vec2 waveRotate(vec2 p, float angle) {
    vec2 axis = waveOrbit(angle);
    return vec2(dot(p, axis), dot(p, vec2(-axis.y, axis.x)));
  }

  vec2 waveFrameAxes(vec2 p, float angle) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 extent = abs(waveOrbit(angle));
    return waveRotate(p, angle) / vec2(dot(view, extent), dot(view, extent.yx));
  }

  float waveBell(float x) {
    return exp(-x*x);
  }

  float wavePixel() {
    return 1.0 / min(u_resolution.x, u_resolution.y);
  }

  vec3 waveLight(vec3 color, float energy, vec2 frame) {
    // A small neutral floor keeps the normalization defined for black palettes.
    color = max(color, vec3(0.0)) + vec3(0.0001);
    // The darkest-to-brightest transition anywhere stays below 0.10 linear Y.
    float target = 0.0011 + 0.0928 * pow(clamp(energy, 0.0, 1.0), 1.35);
    // Dither and 8-bit rounding need additional red headroom at low values.
    float redGuard = 0.34 + 0.24*waveBell(target / 0.014);
    color.gb += vec2(0.54, 0.46)*max(redGuard*color.r - color.g - color.b, 0.0);
    float y = luma709(color);
    float lightness = max(linearToOklab(color).x, 0.001);
    float darkGain = 0.240 / lightness;
    float darkLimit = y * darkGain * darkGain * darkGain;
    // Reserve at least 74% for dark coverage. Round the edge roll-off so it
    // follows a broad vignette instead of producing straight horizontal lines.
    float room = 0.37 + 0.02*waveBell((frame.x - 0.5)*3.5);
    float edge = smoothstep(room, 0.51, abs(frame.y - 0.5));
    float limit = mix(darkLimit, 0.125, edge);
    float load = target / limit;
    float luminance = target * pow(1.0 + load*load*load, -1.0/3.0);
    return color * (luminance / y);
  }

  vec3 wavePalette(float tone, float energy, float warmth, vec2 frame) {
    vec3 color = samplePalette(tone) * mix(vec3(1.0), vec3(1.28, 0.85, 0.51), warmth);
    return waveLight(color, energy, frame);
  }
`;

const LINEAR_DRIFT = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 v=turn(radians(u_p.x))*p;
    float cloud=brush(v*vec2(2.21,1.43)+u_seed.yz+0.32*orbit(t));
    float d=(v.x+0.41*u_p.z*sin(t)+0.071*cloud+u_complexity*0.071*cos(t+3.1*v.y))/u_p.y;
    float slope=smoothstep(-0.39,0.58,d);
    vec3 cold=gel(u_pal[1]),rose=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=dye(cold,rose,slope)*(0.031+0.29*bell(1.73*d));
    c+=light*bell((d-0.49)*2.89)*u_p.w*0.64;
    c+=cold*bell((d+0.71)*4.9)*(0.16+0.076*cloud);
    c*=diffuseKey(fn);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

const LIQUID_MESH = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=fn-0.5;
    vec2 st=p*(2.03+u_complexity)+u_seed.xy;
    float dyeCloud=brush(st+0.21*orbit(t));
    vec2 warp=vec2(dyeCloud,brush(st+21.6-0.24*orbit(t)));
    vec2 q=p+warp*(0.029+0.091*u_p.z);
    float shape=1.0/u_p.y;
    vec3 c=gel(u_pal[1])*0.017;
    for(int i=0;i<6;i++){
      float k=float(i);
      float a=k*1.0472+0.63;
      vec2 center=0.46*vec2(cos(a),sin(a));
      center+=u_p.x*orbit(t+1.57*k);
      vec2 v=turn(0.66*k+0.21*sin(t))*(q-center);
      float lobe=spot(v*vec2(1.06,1.94)*shape);
      vec3 lamp=gel(u_pal[1+i%3]);
      float gain=1.0+sign(center.x)*u_p.w*0.61;
      c+=lamp*gain*pow(max(lobe,0.0),0.67+0.82*u_p.z)*(0.24+0.42*u_p.z);
    }
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const RADIAL_HALO = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn)-vec2(0,u_p.x-0.5);
    vec2 q=p-0.062*orbit(t);
    float mist=brush(p*1.94+u_seed.xy+0.37*orbit(t));
    float r=length(q)/(u_p.y*(1.0+0.138*u_p.w*sin(t)));
    float ring=r+0.049*mist*u_complexity;
    float key=bell((q.x+0.28*sin(t+u_seed.x))*2.71);
    vec3 blue=gel(u_pal[1]),gelB=gel(u_pal[2]),lamp=gel(u_pal[3]);
    float pool=exp(-pow(max(0.0,ring),u_p.z));
    // One pass of light through a thick lens. A broad pool, a soft inner
    // reflection and a narrow caustic move together as the radius varies.
    float direction=dot(q/max(0.0001,length(q)),vec2(cos(t+u_seed.x),sin(t+u_seed.x)));
    float arc=pow(clamp(0.5+0.5*direction,0.0,1.0),3.0);
    vec3 c=blue*(0.005+0.022*pool+0.043*bell((ring-0.82)*3.08));
    c+=gelB*(0.016*pool+0.21*bell((ring-0.88)*5.36));
    c+=lamp*key*bell((ring-0.94)*13.45)*(0.015+0.085*u_p.w);
    c+=blue*(0.058+0.044*mist)*bell((ring-1.24)*3.94);
    float seam=ring-0.918-0.036*direction;
    float caustic=bell(seam/(0.017+0.013*arc))*arc;
    vec3 light=mix(gelB,lamp,0.74*arc)*(0.26*caustic+0.082*arc*bell(seam*10.4));
    return u_pal[0]+0.83*exposeLight(c*diffuseKey(fn),fn)+light;
  }
`;

const AURORA_SILK = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 q=turn(radians(u_p.x))*p;
    float haze=brush(q*vec2(1.49,2.73)+u_seed.zx+0.35*orbit(t));
    vec3 north=gel(u_pal[1]),teal=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=north*(0.021+0.048*exp2(1.94*haze));
    for(int i=0;i<6;i++){
      float k=float(i);
      float z=(k+0.5)/u_p.y;
      float visible=clamp(u_p.y-k,0.0,1.0);
      float x=q.x+z*0.48;
      float y=q.y-0.67*(z-0.5)+0.27*sin(x*3.6+t+1.92*z);
      y+=0.087*cos(6.7*x-2.0*t+1.47*k)+0.091*haze;
      float ramp=bell((x+0.16+0.49*sin(t+1.76*k))*1.94);
      float arc=bell(y/(u_p.z*(1.0+0.79*ramp)));
      float sheen=bell(y*3.86/u_p.z);
      float fold=0.68+0.24*cos(4.3*x+2.0*t+0.92*k);
      vec3 dye=mix(north,teal,z*0.89);
      c+=visible*fold*u_p.w*(dye*(0.051+0.37*ramp)*arc+light*0.26*ramp*sheen*u_complexity);
    }
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const CONIC_PRISM = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float spread=radians(u_p.x);
    float softness=u_p.z;
    vec2 v=p-vec2(u_p.y,0.186+0.064*sin(t));
    float radius=length(v);
    float aa=opticalPixel();
    float sweep=0.33*sin(t)+0.048*u_seed.w;
    vec3 shade=gel(u_pal[1]),hue=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=shade*(0.006+0.049*spot((v-vec2(0.54,0.15))*vec2(1.64,2.7)));
    // A rotating bevel disperses one source into a fan of shafts. The
    // offset between the spectral edges grows away from the virtual slit.
    for(int i=0;i<5;i++){
      float k=float(i);
      float pivot=0.34+0.142*sin(2.87*k+t);
      float angle=sweep+spread*(k-1.62)*0.253+0.08*sin(2.11*k+t);
      vec2 q=turn(angle)*v;
      float facet=sin(1.23*k+t);
      float warped=q.y+0.49*q.x*q.x*(pivot-0.13)+0.082*facet;
      warped+=0.144*sin(1.3+2.9*k+1.92*q.x+0.63*sin(t));
      float width=0.027+(0.018+softness)*(0.23+0.88*radius);
      float dist=warped/width;
      float grazing=smoothstep(0.023,0.57,abs(q.x));
      float transmission=0.53+0.47*sin(3.42*k+1.23*sin(t)+2.55*q.x);
      float outer=0.76+0.21*sin(k*1.13-t);
      float energy=(0.074+1.33*transmission*transmission)*(0.17+1.20*grazing)*outer;
      float side=mod(k,2.0)*2.0-1.0;
      float front=0.16+0.84*smoothstep(-0.26,0.46,q.x*side);
      float broad=bell(dist*0.78);
      float cut=side*dist+0.35;
      float edgeWidth=0.004+0.12*softness*softness+aa/width;
      float beam=0.79*smoothstep(-edgeWidth,edgeWidth,cut)+0.11;
      float throat=bell(dist*2.64+side*0.47);
      vec3 tint=mix(shade,hue,0.5+0.5*cos(1.23*k-t));
      vec3 rim=mix(light,hue,0.33+0.28*cos(t+3.75*k));
      vec3 tintA=tint*vec3(0.29,1.52,1.46)+vec3(0.0,0.096,0.31)*hue.b;
      vec3 tintB=rim*vec3(1.58,1.15,0.47)+vec3(0.21,0.046,0.0)*hue.r;
      vec3 ray=mix(tintA,tintB,smoothstep(-0.72,0.83,dist+q.x*0.28));
      float micro=brush(vec2(dist*5.61,k+0.29*sin(t)+q.x*0.71));
      float key=energy*front*(0.93+micro*0.29*u_complexity);
      c+=key*(ray*beam*broad+0.22*tint*throat);
      float separation=0.031+0.057*radius;
      vec3 split=tintA*bell((cut+separation)/(edgeWidth+0.052))
                +tintB*bell((cut-separation)/(edgeWidth+0.094));
      c+=u_p.w*key*(1.27*split+mix(light,vec3(1.0),0.31)*bell(cut/edgeWidth)*4.76);
      float caustic=bell((cut+(0.44*sin(k)+0.36)*q.x*q.x+0.19)/(0.007+aa/width));
      c+=key*u_p.w*(0.28*tint*bell((dist-0.97*side)*6.2)+tintA*caustic*1.27);
    }
    float flare=spot(v*vec2(5.01,8.76));
    c+=hue*0.079*flare+light*0.116*spot(v*4.98)*u_p.w;
    // Neutral and pastel palettes put much more energy into the same
    // illuminated area. Meter the fan before adding its specular streaks.
    float pale=smoothstep(0.19,0.68,luma709(hue));
    c*=1.0-0.67*pale;
    float gleam=0.27*(1.0-pale)*smoothstep(0.39,0.97,luma709(c));
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn)+gleam*c;
  }
`;

const HORIZON_BAND = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    float n=brush(p*vec2(1.53,3.77)+0.33*orbit(t)+u_seed.zy);
    float y=fn.y-u_p.x+0.082*n*u_complexity;
    float along=p.x+0.54*sin(t+0.27);
    float h=y/u_p.y;
    float atmosphere=exp(-abs(y)*u_p.w);
    float pool=bell(along*1.62);
    float flare=bell(h*3.21)*bell(along*1.13);
    vec3 dusk=gel(u_pal[1]),red=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 c=dusk*(0.031+0.26*atmosphere)*exp2(1.37*n);
    c+=red*bell(h)*(0.112+0.31*pool);
    c+=amber*u_p.z*(0.47*flare+0.34*bell(h*19.4)*pool);
    c*=0.61+0.31*smoothstep(-0.031,0.048,y);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

const VELVET_VIGNETTE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=fn-0.5;
    vec2 q=p*u_p.y+0.084*orbit(t);
    float cloud=brush(q*(2.31+u_complexity)+u_seed.wy);
    float r=length(p)+0.086*cloud;
    vec3 cold=gel(u_pal[1]),berry=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=cold*(0.016+0.058*exp2(2.37*cloud));
    float left=spot((q+vec2(0.43,0.37))*vec2(2.41,2.85));
    float right=spot((q-vec2(0.47,0.28))*vec2(3.7,2.62));
    c+=mix(berry,tip,u_p.w)*(0.81+u_p.z*0.71)*right*0.47;
    c+=berry*(0.91-u_p.z*0.73)*left*0.42;
    c*=1.0-u_p.x*(1.0-smoothstep(0.04,0.56,r));
    return u_pal[0]+exposeLight(c,fn);
  }
`;

const CHROMATIC_WAVE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 q=turn(radians(u_p.z))*p;
    float curve=sin(2.71*q.x+t)+0.46*sin(4.92*q.x-t+u_seed.x);
    float height=q.y+u_p.y*curve+0.031*brush(q*1.78+u_seed.zw);
    float spread=1.42+0.43*sin(q.x*2.16-t);
    float phase=TAU*height*u_p.x/spread+t;
    float shade=sin(phase+0.57*sin(2.31*q.x+t+1.44*height));
    float rim=bell((shade-0.617)*(2.0+2.71*u_complexity));
    float flare=0.48+0.46*sin(2.37*q.x-1.89*height+t);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),c=gel(u_pal[3]);
    vec3 film=mix(a,b,0.5+0.47*shade)*(0.024+0.071*(1.0+shade));
    film+=c*rim*u_p.w*(0.039+0.31*flare);
    film+=b*bell((phase-t)*0.17)*0.19;
    film+=a*bell((phase-t-5.7)*0.27)*0.21;
    return u_pal[0]+exposeLight(film*diffuseKey(fn),fn);
  }
`;

const PARTICLE_FIELD = glsl`
  // Padded cells contain their entire footprint. Reindexing the repeating rows
  // makes the translating field continuous both at cell edges and at the cut.
  vec2 waveParticle(vec2 p, float pitch, float rows, float cycle, float angle,
                    float chance, float size, float softness, float shape,
                    float twinkle, float sway, float salt) {
    vec2 grid = p / max(pitch, 12.0*wavePixel()) - vec2(0.0, rows*cycle);
    vec2 index = floor(grid);
    vec2 key = vec2(index.x, rows == 0.0 ? index.y : mod(index.y, abs(rows)));
    key += u_seed.xy + vec2(salt, salt*2.19);
    vec2 center = (hash22(key) - 0.5) * 0.29;
    float random = hash12(key + 3.17);
    float a = angle + TAU*hash12(key + 8.9);
    center.x += sway * 0.084 * sin(a);
    center.y += sway * 0.048 * cos(a);
    vec2 d = fract(grid) - 0.5 - center;
    float radius = clamp(size * mix(0.54, 1.0, random), 0.045, 0.25);
    // Reduce subpixel contrast in proxies and on LED camera feeds.
    float pixel = wavePixel() / max(pitch, 12.0*wavePixel());
    float resolve = smoothstep(0.70, mix(1.55, 2.30, u_cameraSafe), radius / pixel);
    float fade = clamp((chance - hash12(key + 12.3))*6.0, 0.0, 1.0);
    vec2 q = waveRotate(d, 0.74*sin(a) + TAU*random) / radius;
    float r = length(q);
    float core = 1.0 - smoothstep(0.10, 1.0, r);
    float disc = 1.0 - smoothstep(0.52 - 0.39*softness, 1.0, r);
    float diamond = 1.0 - smoothstep(0.12, 1.0, abs(q.x) + abs(q.y));
    float ring = disc * waveBell((r - 0.57) / 0.22);
    float flake = 1.0 - smoothstep(0.28, 1.0, length(q * vec2(1.0, 1.9 + 0.8*cos(a))));
    float footprint = mix(core, disc, step(0.5, shape));
    footprint = mix(footprint, diamond, step(1.5, shape));
    footprint = mix(footprint, 0.63*ring + 0.37*core, step(2.5, shape));
    footprint = mix(footprint, flake, step(3.5, shape));
    float breath = 1.0 - 0.34*twinkle*(0.5 + 0.5*cos(a));
    float glint = footprint * (0.60 + 0.40*cos(a + 1.7*q.x));
    return fade * breath * mix(0.55, 1.0, resolve) * vec2(footprint, glint);
  }
`;

const CHRISTMAS_GOLD = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 m=orbit(t);
    float soft=u_p.y;
    float air=brush(p*vec2(3.31,2.78)+0.38*m+u_seed.yx);
    vec3 amber=gel(u_pal[1]),gold=gel(u_pal[2]),key=gel(u_pal[3]);
    key=mix(key,vec3(peak3(key)),0.49);
    vec3 c=u_pal[0]+amber*(0.009+0.028*exp2(2.24*air));
    for(int i=0;i<5;i++){
      float k=float(i),z=0.25*k;
      vec2 q=p+0.027*(k+1.0)*orbit(t+1.43*k);
      float pitch=(7.9+9.4*k)*(0.67+0.67*u_complexity);
      float x=q.x-0.69+0.29*k;
      float y=q.y-0.34+0.39*x*x-0.061*k;
      float curtain=bell(y*8.36)+0.29*bell((x+0.38)*5.42);
      vec2 lattice=q*pitch+u_seed.zy+5.3*k;
      vec2 h=hash22(floor(lattice)+u_seed.xz);
      vec2 v=fract(lattice)-0.5-0.42*(h-0.5);
      float size=u_p.z*(0.21+0.17*h.x)*(1.0-0.71*z);
      float aa=pitch/u_resolution.y;
      float r=sqrt(size*size+aa*aa);
      float lens=pupil(v/r,fn-0.5,0.19+0.44*soft);
      float pulse=0.86+0.72*sin((k+1.0)*t+17.4*h.y);
      float bright=smoothstep(0.98,1.13,h.y+u_p.x*0.71);
      float glint=spot(v/(r*1.89))*0.19;
      float gate=1.0-smoothstep(0.181,0.27,length(v));
      vec3 tint=mix(gold,key,h.x);
      c+=tint*(lens+glint)*gate*size/r*bright*pulse*(0.034+2.6*curtain)*u_p.w;
      c+=gold*curtain*u_p.w*(0.019+0.012*air);
    }
    vec3 fire=stars(p+0.049*m,37.81,12.74,t,u_p.x*0.46,1.89,key);
    vec2 q=p-vec2(-0.38,0.23)-0.071*m;
    fire+=key*starburst(q,0.162,0.19)*(0.62+0.41*sin(2.0*t))*u_p.w;
    fire+=key*starburst(p-vec2(0.49,0.381)+0.11*m,0.117,-0.27)*u_p.w;
    c*=diffuseKey(fn);
    return exposeLight(c,fn)+fire*0.85;
  }
`;

const SNOWFALL_LANTERNS = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 flow = waveRotate(uv, radians(u_p.y));
    vec2 snow = waveParticle(flow, 0.115, -6.0, cycle, theta,
                            u_p.x*mix(0.48, 1.0, u_complexity), 0.15, 0.65, 0.0, 0.0, 1.0, 53.0);
    vec2 flurry = waveParticle(flow, 0.071, -5.0, cycle, theta,
                              0.94*u_p.x*u_complexity, 0.18, 0.75, 0.0, 0.15, 0.8, 81.0);
    vec2 lamp = waveParticle(uv + vec2(0.13, 0.24), 0.34, 0.0, cycle, theta,
                            u_p.z, 0.25, 0.77, 1.0, 0.20, 0.60, 59.0);
    float horizon = waveBell((frame.y - 0.27 - 0.027*sin(theta))/0.22);
    float squall = u_complexity*u_p.x*waveBell((frame.y - 0.61 + 0.09*sin(4.0*flow.x - theta))/0.21);
    vec3 night = samplePalette(0.11 + 0.34*horizon*u_p.w + 0.50*(snow.x + flurry.x) + 0.14*squall);
    vec3 amber = samplePalette(0.74) * vec3(1.22, 0.88, 0.57);
    return waveLight(mix(night, amber, clamp(lamp.x, 0.0, 1.0)),
                     0.09 + 0.28*u_p.w*horizon + 0.63*lamp.x + 0.52*snow.x
                     + 0.40*flurry.x + 0.15*squall, frame);
  }
`;

const BETHLEHEM_STAR = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 p = uv - (vec2(0.54, u_p.y) - 0.5)*view;
    float r = length(p);
    // The two-argument atan is undefined when its second argument is zero.
    float angle = atan(p.y, abs(p.x) + 0.000001);
    angle = mix(PI - angle, angle, step(0.0, p.x));
    float rays = pow(0.5 + 0.5*cos(u_p.x*(angle - PI*0.5)), 8.0);
    float aa = wavePixel() * mix(1.3, 2.4, u_cameraSafe);
    float core = waveBell(r / max(0.032, 4.0*aa));
    float arms = waveBell(p.x/max(0.012 + 0.035*r, 2.0*aa))
               * waveBell(p.y/0.25)
               + 0.73*waveBell(p.y/max(0.010 + 0.045*r, 2.0*aa))*waveBell(p.x/0.22);
    float burst = rays * smoothstep(0.018, 0.067, r) * waveBell(r/0.22);
    float halo = waveBell(r/(0.14 + 0.16*u_p.w));
    float away = smoothstep(0.045, 0.18, r);
    vec2 stars = waveParticle(uv, 0.149, 0.0, cycle, theta,
                             u_p.z*mix(0.48, 1.0, u_complexity), 0.23, 0.55, 2.0, 0.54, 0.8, 63.0);
    float dust = stars.x * (0.26 + 0.74*waveBell(r/0.57)) * away;
    float rings = 0.54 + 0.46*cos(12.0*r + 2.0*angle - 0.65*sin(theta));
    float scatter = u_p.z*(0.10 + 0.21*u_complexity)*away*waveBell((r - 0.31)/0.36)*rings;
    float breath = 0.92 + 0.08*cos(theta);
    return wavePalette(0.10 + 0.86*core + 0.44*burst + 0.48*dust + 0.34*u_p.w*halo + scatter,
                       0.055 + 0.84*core + breath*(0.42*arms + 0.29*burst
                       + 0.29*u_p.w*halo + 0.52*dust) + scatter, 0.35, frame);
  }
`;

const SHIMMER_CURTAIN = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    float x = frame.x*u_p.x;
    float weave = x + 0.13*sin(5.9*frame.y + theta + u_seed.x);
    float folds = pow(0.5 + 0.5*cos(TAU*weave), 4.0);
    float sheer = pow(0.5 + 0.5*cos(TAU*(weave*1.61 + 0.13)), 3.0);
    // Blend two loopable travel rates so every speed setting closes.
    float fall = TAU*2.0*frame.y + 0.44*weave;
    float cascade = 0.5 + 0.5*mix(cos(fall + theta), cos(fall + 2.0*theta), u_p.z);
    float chance = 0.56 + 0.40*u_complexity;
    vec2 slow = waveParticle(uv, 0.123, -4.0, cycle, theta,
                            chance, 0.16, 0.65, 2.0, u_p.y, 0.46, 71.0);
    vec2 fast = waveParticle(uv, 0.123, -7.0, cycle, theta,
                            chance, 0.16, 0.65, 2.0, u_p.y, 0.46, 71.0);
    vec2 lights = mix(slow, fast, u_p.z);
    float ribbon = folds * mix(1.0, 0.42 + 0.58*cascade, u_p.y);
    float drape = (0.42 + 0.58*frame.y) * (ribbon + 0.38*u_complexity*sheer);
    return wavePalette(0.09 + 0.55*drape + 0.39*lights.x*folds,
                       0.065 + u_p.w*(0.68*drape + 0.58*lights.x*(0.28 + 0.72*folds)), 0.18, frame);
  }
`;

const CHAMPAGNE_SPARKLE = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float age=u_phase*u_osc;
    float air=stream(p*vec2(3.42,2.39)+u_seed.xy,vec2(-0.41,2.03),age+0.21);
    vec3 honey=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=gel(u_pal[1])*(0.011+0.029*exp2(2.13*air));
    float streamers=bell(5.32*(p.x-0.51-0.17*sin(2.74*p.y+t)))+
                    bell(3.18*(p.x+0.71-0.12*sin(3.18*p.y-t)));
    c+=honey*streamers*(0.031+0.071*exp2(1.41*air));
    vec3 pin=vec3(0);
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0;
      float pitch=32.53*exp(-2.72*z);
      vec2 q=p*pitch+u_seed.xw+5.72*k;
      q.x+=u_p.y*0.53*sin(3.91*p.y+1.61*k+t);
      float riseCount=4.0+floor(3.0*hash12(vec2(floor(q.x),k)));
      q.y+=hash12(vec2(k,floor(q.x)))-age*riseCount;
      vec2 h=hash22(vec2(floor(q.x),mod(floor(q.y),riseCount))+u_seed.yw);
      vec2 v=fract(q)-0.5-(h-0.5)*0.43;
      float r=0.041+0.121*h.x*u_p.z;
      float aa=0.71*pitch/u_resolution.y;
      float radius=sqrt(r*r+aa*aa);
      float light=0.72+0.26*sin(3.0*t+17.91*h.x);
      float shell=bell((length(v)-radius)/(aa+0.23*radius))*0.37;
      float reflection=spot((v-vec2(-0.41,0.46)*radius)/(aa+0.41*radius));
      float body=pupil(v/radius,fn-0.5,0.14+0.27*z);
      float sparkle=(shell+1.71*reflection)*u_p.w+body*(0.14+0.43*z);
      float selection=smoothstep(0.89,1.13,h.y+u_p.x*(0.29+0.46*u_complexity));
      float fade=1.0-smoothstep(0.176,0.27,length(v));
      c+=key*selection*light*sparkle*fade*r/radius*(0.12+1.03*streamers);
      pin+=key*selection*light*reflection*fade*r/radius*u_p.w*streamers;
    }
    c*=diffuseKey(fn);
    return u_pal[0]+exposeLight(c,fn)+pin*(0.16+0.76*smoothstep(0.242,0.46,abs(p.y)));
  }
`;

const FROSTED_CRYSTAL = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 ice = waveRotate(uv + 0.026*waveOrbit(theta), 0.70);
    vec2 facets = waveParticle(ice, u_p.x, 0.0, cycle, theta,
                              0.62 + 0.33*u_complexity, 0.25, 0.8, 2.0, 0.18, 0.42, 113.0);
    vec2 shards = waveParticle(ice, 0.091, 0.0, cycle, theta,
                              u_p.y*mix(0.49, 1.0, u_complexity), 0.21, 0.52, 2.0, 0.62, 0.72, 127.0);
    vec2 p = 2.0*(frame - 0.5);
    float rim = smoothstep(0.34, 1.32, length(p));
    float pane = 0.5 + 0.5*cos(12.0*ice.x + 0.58*cos(7.1*ice.y));
    float frost = rim*u_p.z*(0.20 + 0.32*pane);
    return wavePalette(0.08 + 0.38*frost + 0.50*facets.x + 0.30*shards.x,
                       0.05 + u_p.w*(frost + 0.43*facets.x + (0.18 + 0.42*rim)*shards.x), 0.0, frame);
  }
`;

const GILDED_CONFETTI = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 flow = waveRotate(uv, -0.28);
    flow.x += 0.046*sin(6.0*flow.y + theta + u_seed.x);
    float coverage = mix(0.32, 1.04, u_p.z);
    float fan = waveBell((frame.x - 0.50 - 0.12*(frame.y - 0.5))/coverage);
    float density = u_p.x*fan*mix(0.55, 1.0, u_complexity);
    vec2 foil = waveParticle(flow, 0.164, -5.0, cycle, theta,
                             density, 0.24, 0.5, 4.0, 0.8*u_p.y, 0.95, 131.0);
    vec2 flakes = waveParticle(flow + vec2(0.067, 0.08), 0.105, -4.0, cycle, theta,
                               density*(0.28 + 0.72*u_complexity), 0.22, 0.55, 4.0, u_p.y, 0.85, 149.0);
    float spill = fan*waveBell((frame.y - 0.21)/0.46);
    float key = 0.5 + 0.5*cos(12.0*flow.x + 4.0*flow.y - theta);
    float glint = u_p.y*(foil.y + 0.74*flakes.y + 0.22*spill*key);
    float scatter = 0.17*u_complexity*spill*(0.38 + 0.62*key);
    return wavePalette(0.12 + 0.22*spill + 0.48*foil.x + 0.56*glint + scatter,
                       0.06 + u_p.w*(0.27*spill + 0.54*foil.x + 0.45*flakes.x
                       + 0.50*glint + scatter), 0.41, frame);
  }
`;

const CANDLELIGHT_VEIL = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 m=orbit(t);
    vec3 amber=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=u_pal[0]+gel(u_pal[1])*0.039;
    float wind=0.14*sin(t+u_seed.z);
    for(int i=0;i<4;i++){
      float k=float(i);
      float scale=1.84+1.87*k;
      vec2 q=turn(0.47*k+0.32)*p*scale+vec2(3.9*k,u_seed.w);
      q+=u_p.z*0.43*orbit(t+1.48*k);
      q.x+=brush(vec2(q.y*0.71,k+wind))*0.126;
      vec2 cell=floor(q);
      vec2 h=hash22(cell+u_seed.zy);
      vec2 v=fract(q)-0.5-0.34*(h-0.5);
      float r=0.061+0.13*h.y;
      float light=0.68+0.29*cos(2.0*t+27.2*h.x);
      float gate=1.0-smoothstep(0.228,0.326,length(v));
      float lens=pupil(v/r,fn-0.5,0.17+u_p.y*(0.69-0.17*k));
      float spill=spot(v/(r*1.82));
      float on=smoothstep(1.07,1.26,h.x+u_p.x*(0.61+0.66*u_complexity));
      vec3 lamp=mix(gold,amber,u_p.w*h.y);
      c+=(lens+0.29*spill)*lamp*light*on*gate*(0.33+0.246*k);
    }
    float pool=brush(p*vec2(4.7,1.68)+0.39*m+u_seed.yw);
    c+=amber*exp2(2.71*pool)*exp(-3.62*fn.y)*0.57;
    c+=stars(p+0.071*m,23.7,31.5,t,u_p.x*0.74,1.37,gold);
    c*=diffuseKey(fn);
    return exposeLight(c,fn);
  }
`;

const TERRAIN = glsl`
  float waveNoise1(float x, float seed) {
    float cell = floor(x);
    float t = fract(x);
    float blend = t*t*t*(t*(6.0*t-15.0)+10.0);
    return mix(hash12(vec2(cell, seed)), hash12(vec2(cell + 1.0, seed)), blend);
  }

  float waveRidge(float x, float seed) {
    float foothills = waveNoise1(x, seed);
    float summits = 1.0 - abs(2.0*waveNoise1(2.17*x + 4.6, seed + 7.3) - 1.0);
    float scree = waveNoise1(5.8*x + 2.9, seed + 12.0) - 0.5;
    return 0.62*foothills + 0.30*summits + (0.05 + 0.12*u_complexity)*scree;
  }

  float waveMesa(float x, float seed) {
    float bedrock = waveNoise1(x, seed);
    float plateau = smoothstep(0.33, 0.67, bedrock);
    float ledges = waveNoise1(2.9*x + 3.6, seed + 8.1);
    float talus = waveNoise1(6.2*x + 6.2, seed + 4.0);
    return (0.13 + 0.59*plateau) + 0.20*bedrock + 0.12*ledges
           + 0.10*u_complexity*(talus - 0.5)*(1.0 - plateau);
  }

  float waveSilhouette(float dy) {
    float aa = max(mix(0.7, 1.2, u_cameraSafe)*fwidth(dy),
                   0.60 / u_resolution.y);
    return 1.0 - smoothstep(-aa, aa, dy);
  }

  float waveStars(vec2 uv, float opacity) {
    float pitch = max(0.088, 11.0*wavePixel());
    vec2 p = uv / pitch;
    vec2 key = floor(p) + u_seed.zw;
    vec2 d = fract(p) - 0.5 - (hash22(key) - 0.5)*0.58;
    float size = max(mix(0.033, 0.091, hash12(key + 4.7)),
                     mix(1.2, 2.2, u_cameraSafe)*wavePixel()/pitch);
    float star = 1.0 - smoothstep(0.0, size, length(d));
    return star*clamp((opacity - hash12(key + 9.8))*5.0, 0.0, 1.0);
  }
`;

const MISTY_MOUNTAIN_RIDGES = COLOR_AND_MOTION + TERRAIN + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    float x = uv.x;
    float y = frame.y;
    float glow = waveBell((y - 0.61)/0.31) * waveBell((frame.x - 0.66)/0.66);
    float stars = waveStars(uv, 0.26 + 0.42*u_complexity) * smoothstep(0.55, 0.93, y);
    float tone = 0.17 + 0.45*u_p.w*glow + 0.32*stars;
    float energy = 0.10 + 0.53*u_p.w*glow + 0.32*stars;
    for (int layer = 0; layer < 4; ++layer) {
      float depth = float(layer);
      float offset = (0.022 + 0.018*depth) * sin(theta + 0.69*depth);
      float terrain = waveRidge((x + offset)*u_p.z*(0.91 + 0.17*depth) + 10.7*depth,
                               u_seed.x + 6.1*depth);
      float crest = 0.49 - 0.079*depth + u_p.x*(terrain - 0.35);
      float dy = y - crest;
      float ridge = waveSilhouette(dy);
      float width = 0.044 + 0.010*depth;
      float fog = waveBell((dy + 0.055)/width);
      float wind = 0.58 + 0.42*waveNoise1(x*2.7 - 0.37*cos(theta + depth), u_seed.y + depth);
      float mist = u_p.y * fog * wind;
      tone = mix(tone, 0.29 - 0.065*depth + 0.25*mist, ridge);
      energy = mix(energy, 0.33 - 0.081*depth, ridge)
             + mist*(0.11 + 0.14*u_complexity);
    }
    return wavePalette(tone, energy, 0.05, frame);
  }
`;

const MOUNTAIN_LAKE_REFLECTION = COLOR_AND_MOTION + TERRAIN + glsl`
  // The reflected scene uses the same peaks and sky at the mirrored coordinate.
  vec2 waveLakeScene(float x, float y, float waterline, float theta, vec2 view) {
    float above = y - waterline;
    vec2 moon = vec2(x - 0.24*view.x, (above - 0.32)*view.y);
    float r = length(moon);
    float core = 1.0 - smoothstep(0.043, 0.049 + wavePixel(), r);
    float aura = waveBell(r/0.19);
    float dusk = waveBell((above - 0.13)/0.25);
    vec2 color = vec2(0.15 + 0.32*dusk + 0.23*aura + 0.30*core,
                      0.083 + 0.37*dusk + 0.24*aura + 0.35*core);
    for (int layer = 0; layer < 3; ++layer) {
      float depth = float(layer);
      float land = waveRidge((x + 0.014*depth*sin(theta))* (2.20 + 0.66*depth) + 9.1*depth,
                            u_seed.x + 4.3*depth);
      float base = 0.127 - 0.046*depth;
      float dy = above - base - (0.18 - 0.027*depth)*(land - 0.46);
      float ridge = waveSilhouette(dy);
      float rim = waveBell((dy + 0.012)/0.045);
      color = mix(color, vec2(0.26 - 0.066*depth, 0.26 - 0.095*depth), ridge);
      color += u_p.w*rim*vec2(0.064, 0.083 + 0.081*u_complexity);
    }
    return color;
  }

  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float delta = frame.y - u_p.x;
    float depth = max(-delta, 0.0);
    float q = u_p.y*log(1.0 + 10.0*depth) + 2.2*uv.x;
    float ripple = sin(q + theta + 0.56*cos(3.7*uv.x - theta));
    float chop = sin(1.88*q - theta + u_seed.y);
    float cross = smoothstep(0.0, 0.048, depth);
    float shift = cross*u_p.z*(0.023*ripple + 0.015*u_complexity*chop);
    vec2 scene = waveLakeScene(uv.x + shift, u_p.x + abs(delta), u_p.x, theta, view);
    float sheen = cross*u_p.z*(0.5 + 0.5*ripple)*waveBell((uv.x - 0.24*view.x)/0.44);
    float reflection = smoothstep(0.0, 0.065, depth);
    float mist = u_p.w*waveBell(delta/(0.035 + 0.02*u_p.w))
               * (0.75 + 0.25*sin(5.0*uv.x + theta));
    float tone = scene.x*(1.0 - 0.37*reflection) + 0.22*sheen + 0.26*mist;
    float energy = scene.y*(1.0 - 0.38*reflection) + 0.20*sheen
                 + 0.18*mist + 0.060*u_complexity*cross*(0.5 + 0.5*chop);
    return wavePalette(tone, energy, 0.06, frame);
  }
`;

const AURORA_OVER_PEAKS = COLOR_AND_MOTION + TERRAIN + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    float x = uv.x;
    float y = frame.y;
    float fold = 3.7*x + 0.7*sin(1.9*x - theta + u_seed.x);
    float curtain = 0.62 + 0.087*sin(fold + theta)
                  + 0.032*u_complexity*sin(2.35*fold - theta);
    float h = y - curtain;
    float hem = waveBell(h/0.031);
    float veil = smoothstep(-0.045, 0.012, h)*waveBell(h/u_p.x);
    float pleats = 0.49 + 0.51*pow(0.5 + 0.5*cos(3.9*fold + 6.0*y - theta), 2.0);
    float strands = mix(1.0, 0.40 + 0.60*cos(7.7*fold - 3.4*y + theta), 0.33*u_complexity);
    float light = u_p.z*(0.32*hem + 0.55*veil*pleats*strands);
    float starCover = smoothstep(0.48, 0.87, y);
    float stars = starCover*(waveStars(0.60*uv, u_p.w*mix(0.62, 1.0, u_complexity))
                + 0.48*u_complexity*waveStars(uv + vec2(0.15, 0.26), u_p.w));
    float starGlow = u_p.w*starCover*waveBell((frame.x - 0.30)/0.45);
    float tone = 0.16 + 0.86*light + 0.56*stars + 0.12*starGlow;
    float energy = 0.095 + light + 0.54*stars + 0.11*starGlow;
    for (int layer = 0; layer < 3; ++layer) {
      float depth = float(layer);
      float terrain = waveRidge((x + 0.027*depth*sin(theta + depth))*u_p.y*(0.96 + 0.23*depth)
                                + 7.9*depth, u_seed.z + 5.9*depth);
      float dy = y - (0.36 - 0.088*depth) - 0.28*(terrain - 0.46);
      float ridge = waveSilhouette(dy);
      float mist = waveBell((dy + 0.018)/0.054);
      tone = mix(tone, 0.34 - 0.105*depth + 0.13*mist, ridge);
      energy = mix(energy, 0.30 - 0.10*depth + 0.076*mist, ridge);
    }
    return wavePalette(tone, energy, 0.0, frame);
  }
`;

const DAWN_CANYON_HORIZON = COLOR_AND_MOTION + TERRAIN + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    float x = uv.x;
    float y = frame.y;
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 sunPoint = (frame - vec2(0.68, 0.55))*view;
    float r = length(sunPoint);
    float disc = 1.0 - smoothstep(0.057, 0.059 + 1.6*wavePixel(), r);
    float dawn = waveBell((y - 0.49)/0.28);
    float halo = waveBell(r/0.30);
    float air = waveBell((y - 0.53 - 0.025*sin(4.3*x + theta))/0.105);
    float tone = 0.11 + u_p.y*(0.44*dawn + 0.29*halo + 0.19*disc);
    float energy = 0.093 + u_p.y*(0.37*dawn + 0.22*halo + 0.26*disc) + 0.11*u_p.z*air;
    for (int layer = 0; layer < 4; ++layer) {
      float depth = float(layer);
      float drift = 0.024*depth*sin(theta + 1.1*depth);
      float mesa = waveMesa((x + drift)*u_p.x*(0.80 + 0.24*depth) + 12.7*depth,
                            u_seed.y + 6.2*depth);
      float dy = y - (0.40 - 0.080*depth) - (0.12 + 0.026*depth)*(mesa - 0.42);
      float rock = waveSilhouette(dy);
      float haze = u_p.z*waveBell((dy + 0.057)/(0.065 + 0.019*depth));
      float strata = 0.5 + 0.5*cos(56.0*dy + 2.1*x + depth);
      tone = mix(tone, 0.35 - 0.066*depth + 0.19*haze + 0.07*strata*u_complexity, rock);
      energy = mix(energy, 0.32 - 0.087*depth + 0.13*haze + 0.07*strata*u_complexity, rock);
      energy += 0.08*haze*(1.0 - rock)*(0.65 + 0.35*cos(2.9*x - theta));
    }
    return wavePalette(tone, energy, u_p.w, frame);
  }
`;

const OSCILLATING_LOOK = {
  version: 1,
  channels: ['O'],
  nativeRate: 0,
  nativeWinding: 0,
  nativeOsc: 1,
  breatheThreshold: 0.2,
  boilThreshold: 1.8,
  bitrateBoost: 1.2,
  defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
} as const;

export const WAVE_GRADIENTS_GLITTER_MOUNTAINS_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    ...OSCILLATING_LOOK,
    id: 101, version: 2, slug: 'linear-drift-gradient', name: 'Linear Drift Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 48,
    params: [
      param('angle', 'Angle', -180, 180, 38, true, { unit: '°' }),
      param('spread', 'Spread', 0.28, 1.62, 0.86, true),
      param('wave-drift', 'Wave Drift', 0, 1, 0.54, false),
      param('warm-glow', 'Warm Glow', 0, 1, 0.44, false),
    ],
    fragmentSource: LINEAR_DRIFT,
    tags: ['gradient', 'linear', 'wash', 'minimal'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 102, version: 2, slug: 'liquid-mesh-gradient', name: 'Liquid Mesh Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 46,
    params: [
      param('drift-radius', 'Drift Radius', 0, 0.24, 0.135, true),
      param('blend-softness', 'Blend Softness', 0.18, 0.62, 0.33, true),
      param('contrast', 'Contrast', 0, 1, 0.68, false),
      param('color-balance', 'Color Balance', -0.7, 0.7, 0.19, false),
    ],
    fragmentSource: LIQUID_MESH,
    tags: ['gradient', 'mesh', 'organic', 'modern'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 103, version: 3, slug: 'radial-halo-gradient', name: 'Radial Halo Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 43,
    params: [
      param('center-height', 'Center Height', 0.12, 0.88, 0.62, true),
      param('radius', 'Radius', 0.19, 0.74, 0.43, true),
      param('falloff', 'Falloff', 1.15, 4.6, 2.2, false),
      param('pulse', 'Pulse', 0, 1, 0.54, false),
    ],
    fragmentSource: RADIAL_HALO,
    tags: ['gradient', 'radial', 'halo', 'prayer'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 104, version: 2, slug: 'aurora-silk-gradient', name: 'Aurora Silk Gradient',
    family: 'current', composition: 'field', defaultPaletteId: 47,
    params: [
      param('tilt-angle', 'Tilt Angle', -65, 65, 20, true, { unit: '°' }),
      param('wave-count', 'Wave Count', 1, 6, 3, false, { integer: true }),
      param('ribbon-width', 'Ribbon Width', 0.035, 0.24, 0.109, true),
      param('glow', 'Glow', 0.22, 1, 0.82, false),
    ],
    fragmentSource: AURORA_SILK,
    tags: ['gradient', 'aurora', 'silk', 'ribbon'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 105, version: 2, slug: 'conic-prism-gradient', name: 'Conic Prism Gradient',
    family: 'pane', composition: 'field', defaultPaletteId: 38,
    params: [
      param('sweep-spread', 'Sweep Spread', 34, 224, 128, true, { unit: '°' }),
      param('focus-offset', 'Focus Offset', -0.32, 0.32, 0.15, true),
      param('softness', 'Softness', 0.09, 0.44, 0.23, false),
      param('sheen', 'Sheen', 0, 1, 0.53, false),
    ],
    fragmentSource: CONIC_PRISM,
    tags: ['gradient', 'conic', 'prism', 'modern'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 106, version: 2, slug: 'horizon-band-gradient', name: 'Horizon Band Gradient',
    family: 'haze', composition: 'horizon', defaultPaletteId: 42,
    params: [
      param('horizon-height', 'Horizon Height', 0.14, 0.74, 0.24, true),
      param('band-spread', 'Band Spread', 0.035, 0.27, 0.12, true),
      param('shimmer', 'Shimmer', 0, 1, 0.56, false),
      param('depth', 'Depth', 0.6, 7, 3.4, false),
    ],
    fragmentSource: HORIZON_BAND,
    tags: ['gradient', 'horizon', 'sunset', 'warm'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 107, version: 3, slug: 'velvet-vignette-gradient', name: 'Velvet Vignette Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 39,
    params: [
      param('vignette-depth', 'Vignette Depth', 0.10, 1, 0.75, true),
      param('swell-scale', 'Swell Scale', 0.55, 1.80, 1.11, true),
      param('corner-balance', 'Corner Balance', -0.93, 0.93, -0.62, false),
      param('warmth', 'Warmth', 0, 1, 0.30, false),
    ],
    fragmentSource: VELVET_VIGNETTE,
    tags: ['gradient', 'vignette', 'stage', 'quiet'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 108, version: 2, slug: 'chromatic-wave-gradient', name: 'Chromatic Wave Gradient',
    family: 'current', composition: 'field', defaultPaletteId: 48,
    params: [
      param('band-count', 'Band Count', 1, 8, 4, true, { integer: true }),
      param('wave-height', 'Wave Height', 0.017, 0.25, 0.095, true),
      param('angle', 'Angle', -85, 85, -16, false, { unit: '°' }),
      param('energy', 'Energy', 0.22, 1, 0.86, false),
    ],
    fragmentSource: CHROMATIC_WAVE,
    tags: ['gradient', 'waves', 'chromatic', 'celebration'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 109, version: 2, slug: 'christmas-gold-glitter', name: 'Christmas Gold Glitter',
    family: 'material', composition: 'field', defaultPaletteId: 44,
    params: [
      param('glitter-density', 'Glitter Density', 0.22, 1, 0.83, true),
      param('twinkle-softness', 'Twinkle Softness', 0.10, 1, 0.73, false),
      param('bokeh-size', 'Bokeh Size', 0.19, 0.57, 0.34, true),
      param('warm-glow', 'Warm Glow', 0.15, 1, 0.80, false),
    ],
    fragmentSource: CHRISTMAS_GOLD,
    tags: ['christmas', 'glitter', 'bokeh', 'gold'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 110, slug: 'snowfall-lantern-bokeh', name: 'Snowfall Lantern Bokeh',
    family: 'haze', composition: 'field', defaultPaletteId: 24,
    params: [
      param('snow-density', 'Snow Density', 0.19, 1, 0.77, true),
      param('drift-angle', 'Drift Angle', -55, 55, -16, false, { unit: '°' }),
      param('bokeh-count', 'Bokeh Count', 0.19, 1, 0.72, true),
      param('haze', 'Haze', 0, 1, 0.63, false),
    ],
    fragmentSource: SNOWFALL_LANTERNS,
    tags: ['christmas', 'snow', 'bokeh', 'winter'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 111, slug: 'star-of-bethlehem-burst', name: 'Star of Bethlehem Burst',
    family: 'form', composition: 'field', defaultPaletteId: 24,
    params: [
      param('ray-count', 'Ray Count', 4, 12, 8, true, { integer: true }),
      param('star-height', 'Star Height', 0.52, 0.92, 0.88, true),
      param('sparkle-density', 'Sparkle Density', 0.16, 1, 0.73, false),
      param('halo', 'Halo', 0.15, 1, 0.77, false),
    ],
    fragmentSource: BETHLEHEM_STAR,
    tags: ['christmas', 'advent', 'star', 'sparkle'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 112, slug: 'festive-shimmer-curtain', name: 'Festive Shimmer Curtain',
    family: 'material', composition: 'columns', defaultPaletteId: 44,
    params: [
      param('strand-count', 'Strand Count', 3, 22, 11, true, { integer: true }),
      param('shimmer-depth', 'Shimmer Depth', 0, 1, 0.67, true),
      param('cascade-speed', 'Cascade Speed', 0, 1, 0.64, false),
      param('glow', 'Glow', 0.22, 1, 0.82, false),
    ],
    fragmentSource: SHIMMER_CURTAIN,
    tags: ['christmas', 'glitter', 'curtain', 'stage'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 113, version: 2, slug: 'champagne-sparkle-drift', name: 'Champagne Sparkle Drift',
    family: 'current', composition: 'field', defaultPaletteId: 13,
    params: [
      param('bubble-density', 'Bubble Density', 0.22, 1, 0.81, true),
      param('rise-sway', 'Rise Sway', 0, 1, 0.58, true),
      param('size-spread', 'Size Spread', 0, 1, 0.58, false),
      param('shimmer', 'Shimmer', 0, 1, 0.62, false),
    ],
    fragmentSource: CHAMPAGNE_SPARKLE,
    tags: ['champagne', 'bokeh', 'celebration', 'gold'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 114, slug: 'frosted-crystal-glint', name: 'Frosted Crystal Glint',
    family: 'pane', composition: 'field', defaultPaletteId: 37,
    params: [
      param('facet-scale', 'Facet Scale', 0.16, 0.56, 0.30, true),
      param('glint-density', 'Glint Density', 0.20, 1, 0.78, true),
      param('frost-vignette', 'Frost Vignette', 0, 1, 0.66, false),
      param('glow', 'Glow', 0.24, 1, 0.80, false),
    ],
    fragmentSource: FROSTED_CRYSTAL,
    tags: ['christmas', 'winter', 'ice', 'crystal'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 115, slug: 'gilded-confetti-glow', name: 'Gilded Confetti Glow',
    family: 'material', composition: 'field', defaultPaletteId: 40,
    params: [
      param('flake-density', 'Flake Density', 0.23, 1, 0.82, true),
      param('tumbling-sheen', 'Tumbling Sheen', 0, 1, 0.68, true),
      param('spread', 'Spread', 0, 1, 0.63, false),
      param('glow', 'Glow', 0.24, 1, 0.81, false),
    ],
    fragmentSource: GILDED_CONFETTI,
    tags: ['christmas', 'easter', 'celebration', 'foil'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 116, version: 2, slug: 'candlelight-sparkle-veil', name: 'Candlelight Sparkle Veil',
    family: 'haze', composition: 'field', defaultPaletteId: 18,
    params: [
      param('orb-count', 'Orb Count', 0.21, 1, 0.77, true),
      param('softness', 'Softness', 0.15, 1, 0.80, true),
      param('drift-width', 'Drift Width', 0, 1, 0.60, false),
      param('warmth', 'Warmth', 0, 1, 0.69, false),
    ],
    fragmentSource: CANDLELIGHT_VEIL,
    tags: ['christmas-eve', 'candlelight', 'haze', 'bokeh'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 117, slug: 'misty-mountain-ridges', name: 'Misty Mountain Ridges',
    family: 'form', composition: 'horizon', defaultPaletteId: 19,
    params: [
      param('peak-height', 'Peak Height', 0.16, 0.62, 0.37, true),
      param('fog-density', 'Fog Density', 0, 1, 0.63, true),
      param('ridge-scale', 'Ridge Scale', 1.3, 5.5, 2.65, false),
      param('sky-glow', 'Sky Glow', 0.14, 1, 0.68, false),
    ],
    fragmentSource: MISTY_MOUNTAIN_RIDGES,
    tags: ['landscape', 'mountains', 'fog', 'stars'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 118, slug: 'mountain-lake-reflection', name: 'Mountain Lake Reflection',
    family: 'form', composition: 'horizon', defaultPaletteId: 24,
    params: [
      param('waterline', 'Waterline', 0.21, 0.62, 0.37, true),
      param('ripple-scale', 'Ripple Scale', 5, 31, 15, true),
      param('shimmer', 'Shimmer', 0, 1, 0.65, false),
      param('mist', 'Mist', 0, 1, 0.55, false),
    ],
    fragmentSource: MOUNTAIN_LAKE_REFLECTION,
    tags: ['landscape', 'mountains', 'lake', 'reflection'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 119, slug: 'aurora-over-peaks', name: 'Aurora Over Peaks',
    family: 'form', composition: 'horizon', defaultPaletteId: 41,
    params: [
      param('curtain-height', 'Curtain Height', 0.07, 0.38, 0.21, true),
      param('peak-scale', 'Peak Scale', 1.1, 5.8, 2.68, true),
      param('aurora-glow', 'Aurora Glow', 0.20, 1, 0.82, false),
      param('stars', 'Stars', 0, 1, 0.59, false),
    ],
    fragmentSource: AURORA_OVER_PEAKS,
    tags: ['landscape', 'mountains', 'aurora', 'night'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 120, slug: 'dawn-canyon-horizon', name: 'Dawn Canyon Horizon',
    family: 'form', composition: 'horizon', defaultPaletteId: 40,
    params: [
      param('mesa-scale', 'Mesa Scale', 1.4, 5.6, 2.55, true),
      param('horizon-glow', 'Horizon Glow', 0.18, 1, 0.77, true),
      param('haze-depth', 'Haze Depth', 0, 1, 0.66, false),
      param('warmth', 'Warmth', 0, 1, 0.55, false),
    ],
    fragmentSource: DAWN_CANYON_HORIZON,
    tags: ['landscape', 'canyon', 'dawn', 'desert'],
  },
] satisfies LookManifest[]);
