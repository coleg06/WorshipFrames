// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/**
 * Optical holiday studies. All light lives in the frame, with no icon geometry.
 * Particle positions are independent samples, never one sample per grid cell.
 * The only animated coordinates are closed integer-harmonic orbits. Explicit
 * phase wrapping also makes direct phase=1 evaluation bit-identical to phase=0.
 */
const OPTICS = glsl`
  const float xc_tau = 6.28318530718;
  float xc_gauss(vec2 p, vec2 radius) {
    vec2 q=p/max(radius,vec2(0.0008));
    return exp(-dot(q,q));
  }
  vec2 xc_orbit(float t,float seed) {
    return vec2(cos(t+seed),sin(t+seed));
  }
  vec3 xc_tint(int stop) {
    vec3 color=max(u_pal[stop],vec3(0.0));
    return color/max(max(color.r,max(color.g,color.b)),0.00001);
  }
  vec3 xc_light(float selector) {
    return mix(xc_tint(2),xc_tint(3),selector);
  }
  vec2 xc_extent() { return u_resolution/min(u_resolution.x,u_resolution.y); }
  // Rounded six-blade iris; Gaussian blur conceals the aperture boundary.
  float xc_bokeh(vec2 p,float radius,float defocus,float angle) {
    // Every lamp shares one camera iris orientation. Analytic hex distance
    // avoids per-particle angular transcendental functions.
    vec2 aperture=abs(p);
    float hex=max(aperture.x*0.8660254+aperture.y*0.5,aperture.y);
    float r=mix(length(p),hex,0.33);
    float d=r/max(radius,0.001);
    float disc=1.0-smoothstep(0.64-defocus,1.0+defocus,d);
    float velvet=exp(-d*d*1.9);
    float rim=exp(-pow((d-0.82)/(0.15+defocus),2.0));
    return mix(disc,velvet,0.38)+0.10*rim;
  }
  // Independent sampled depths produce large defocused lamps, smaller luminous
  // midground discs, and sparse tiny foreground particulates.
  vec3 xc_particles(vec2 p,float t,float density,float size,float sway,float focus,float seed) {
    vec3 rgb=vec3(0.0); vec2 extent=xc_extent();
    for(int i=0;i<44;++i) {
      float k=float(i);
      vec2 h=hash22(vec2(k+seed,seed+9.3)+u_seed.xy);
      vec2 j=hash22(vec2(k+71.3,seed+31.0)+u_seed.zw);
      float depth=j.x;
      float presence=1.0-smoothstep(9.0+29.0*density,12.0+29.0*density,k);
      if(presence<0.00001) continue;
      vec2 center=(h-0.5)*extent*1.36;
      center+=xc_orbit(t,j.y*xc_tau)*vec2(0.025+0.075*sway,0.045+0.09*sway)*(0.35+depth);
      float radius=size*mix(0.012,0.18,pow(depth,2.1));
      vec2 q=(p-center)*vec2(0.84+0.2*j.y,1.0);
      if(dot(q,q)>radius*radius*100.0) continue;
      float disc=xc_bokeh(q,radius,0.10+focus*depth*0.30,j.y*xc_tau);
      float breath=0.78+0.22*cos(t+j.y*xc_tau);
      float mist=xc_gauss(q,vec2(radius*2.6))*0.13;
      float brightness=mix(0.30,0.15,depth)*presence*breath;
      rgb+=xc_light(j.y)*(disc+mist)*brightness;
    }
    return rgb;
  }
  vec3 xc_dust(vec2 p,float t,float density,float seed) {
    vec3 rgb=vec3(0.0);vec2 extent=xc_extent();
    for(int i=0;i<26;++i) {
      float k=float(i);vec2 h=hash22(vec2(k+seed,83.0)+u_seed.zw);
      float gate=1.0-smoothstep(3.0+21.0*density,6.0+21.0*density,k);
      if(gate<0.00001) continue;
      vec2 center=(h-0.5)*extent*1.28+0.05*xc_orbit(t,h.x*xc_tau);
      float radius=0.0014+0.0028*h.x;
      radius=max(radius,0.75/min(u_resolution.x,u_resolution.y));
      float glow=xc_gauss(p-center,vec2(radius));
      float halo=xc_gauss(p-center,vec2(radius*4.0));
      rgb+=xc_light(h.y)*gate*(glow*0.12+halo*0.012)*(0.72+0.28*cos(t+h.y*xc_tau));
    }
    return rgb;
  }
  vec3 xc_wash(vec2 p,vec2 fn,float t,float variant) {
    vec2 v=fn-0.5;
    float rotation=variant*0.29;
    v=mat2(cos(rotation),-sin(rotation),sin(rotation),cos(rotation))*v;
    v+=0.055*xc_orbit(t,variant);
    float fog=0.5+0.5*pnoise(p*1.7+u_seed.xy, t,0.28,u_seed.zw);
    float a=xc_gauss(v-vec2(-0.42,0.33),vec2(0.65,0.6));
    float b=xc_gauss(v-vec2(-0.30,-0.19),vec2(0.48,0.57));
    float c=xc_gauss(v-vec2(0.43,-0.10),vec2(0.45,0.58));
    float d=xc_gauss(v-vec2(0.22,0.45),vec2(0.49,0.38));
    vec4 w=pow(vec4(a,b,c,d)+vec4(0.02),vec4(4.5));
    vec3 rgb=(xc_tint(0)*w.x*0.040+xc_tint(1)*w.y*0.20
             +xc_tint(2)*w.z*0.17+xc_tint(3)*w.w*0.075)/(w.x+w.y+w.z+w.w);
    float detail=0.5+0.5*pnoise(p*(3.0+5.0*u_complexity)+u_seed.zw,t,0.24,u_seed.xy);
    return rgb*(0.65+0.36*fog+(0.16+0.34*u_complexity)*detail);
  }
  vec3 xc_finish(vec3 color) {
    color=max(color,vec3(0.0));
    float y=luma709(color);
    // Smooth optical shoulder: even a Silver palette and overlapping lamps
    // cannot exceed 0.17 linear luminance (4.77:1 white contrast at the peak).
    float safe=0.17*(1.0-exp(-y/0.17));
    return color*(safe/max(y,0.000001));
  }
`;

function opticalLook(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], palette: number, variant: number,
  labels: readonly [string,string,string,string], scene: string, tags: readonly string[],
): LookManifest {
  const prefix=slug.replace(/-/g,'_')+'_';
  return {
    id,slug,name,family,composition,version:2,
    channels:['W'],nativeRate:0,nativeWinding:4,nativeOsc:0,
    breatheThreshold:0,boilThreshold:1,bitrateBoost:1.2,
    defaultPaletteId:palette,defaultFinishId:0,
    params:labels.map((label,i)=>param(['density','diffusion','spread','radiance'][i]!,label,0,1,[0.68,0.58,0.62,0.7][i]!,i<2)),
    provenance:BEAM_SHADER_PROVENANCE,tier:'supporter',tags,
    fragmentSource:(OPTICS+scene+glsl`
      vec3 renderLook(vec2 uv,vec2 fn) {
        float t=xc_tau*fract(u_phase)*u_wind;
        float complexity=clamp(u_complexity,0.0,1.0);
        vec3 color=xc_wash(uv,fn,t,XC_VARIANT);
        color+=xc_scene(uv,fn,t,complexity)*(0.45+1.75*u_p.w);
        return xc_finish(color);
      }
    `.replace('XC_VARIANT',variant.toFixed(3))).replace(/\bxc_/g,prefix),
  };
}

export const WAVE_REBUILD_CHRISTMAS_LOOKS: readonly LookManifest[]=Object.freeze([
  opticalLook(110,'snowfall-lantern-bokeh','Snowfall Lantern Bokeh','haze','field',82,0.1,
    ['Snow depth','Lens diffusion','Lantern spread','Candlelight'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec2 q=p+vec2(0.10*u_p.z,0.0);
        vec3 lamps=xc_particles(q,t,0.23+0.56*u_p.z,1.0+0.5*u_p.y,0.45,0.65,5.0);
        vec3 snow=xc_particles(p,t,0.08+0.35*u_p.x+0.45*c,0.24+0.22*u_p.y,0.45+u_p.z,0.9,42.0);
        return lamps+snow*(0.35+1.3*u_p.x)+xc_dust(p,t,(0.15+0.8*c)*u_p.x,81.0);
      }
    `,['christmas','winter','snow','cinema','bokeh']),
  opticalLook(111,'star-of-bethlehem-burst','Star of Bethlehem Burst','form','field',84,1.2,
    ['Diffraction detail','Halo softness','Beacon height','Beacon glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec2 center=vec2((0.31+0.025*cos(t))*xc_extent().x,(0.14+0.20*u_p.z)*xc_extent().y);
        vec2 q=p-center;float r=length(q);
        vec3 light=xc_tint(3)*xc_gauss(q,vec2(0.024+0.025*u_p.y))*0.65;
        light+=xc_tint(2)*xc_gauss(q,vec2(0.22+0.24*u_p.y))*0.22;
        light+=xc_tint(3)*xc_gauss(q,vec2(0.83,0.006+0.008*u_p.y))*0.16;
        // Many softly resolved diffraction lobes, no crossed star blades.
        for(int i=0;i<15;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,17.0)+u_seed.xy);
          float angle=h.x*xc_tau+0.012*sin(t+h.y*xc_tau);
          vec2 axis=vec2(cos(angle),sin(angle));
          float a=dot(q,axis),b=dot(q,vec2(-axis.y,axis.x));
          float gate=1.0-smoothstep(3.0+10.0*c*u_p.x,6.0+10.0*c*u_p.x,k);
          light+=xc_light(h.y)*xc_gauss(vec2(a,b),vec2(0.18+0.42*h.y,0.012+0.023*h.y))*0.035*gate;
        }
        return light+xc_particles(p,t,0.06+0.28*c*u_p.x,0.5,0.4,0.8,71.0)*0.65;
      }
    `,['christmas','advent','epiphany','diffraction','beacon']),
  opticalLook(112,'festive-shimmer-curtain','Festive Shimmer Curtain','material','columns',64,0.0,
    ['Curtain fullness','Silk softness','Pleat sway','Shimmer glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec3 light=vec3(0);float fullness=0.18+0.45*u_p.x+0.37*c;
        for(int i=0;i<30;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,6.0)+u_seed.xy);
          float gate=1.0-smoothstep(5.0+23.0*fullness,8.0+23.0*fullness,k);
          float x=(h.x-0.5)*xc_extent().x*1.35;
          x+=(0.008+0.06*u_p.z)*sin(t+h.y*xc_tau+fn.y*(2.0+2.5*h.y));
          float d=p.x-x;
          float width=0.002+0.013*u_p.y+0.006*h.y;
          float fold=exp(-d*d/(width*width));
          float bloom=exp(-d*d/(width*width*28.0));
          float shimmer=0.5+0.5*cos(fn.y*(7.0+12.0*h.x)+t+h.y*xc_tau);
          light+=xc_light(h.y)*gate*(fold*0.032+bloom*0.018)*(0.35+0.65*shimmer);
        }
        return light+xc_particles(p,t,0.08+0.28*c,0.7,0.2,0.9,19.0)*0.55;
      }
    `,['christmas','festive','silk','curtain','gold']),
  opticalLook(114,'frosted-crystal-glint','Frosted Crystal Glint','pane','field',74,2.4,
    ['Crystal depth','Frost diffusion','Refraction spread','Silver glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec3 light=vec3(0);vec2 orbit=xc_orbit(t,2.0)*0.04;
        for(int i=0;i<12;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,43.0)+u_seed.zw);
          float angle=h.x*3.14;vec2 axis=vec2(cos(angle),sin(angle));
          vec2 q=p-(h-0.5)*xc_extent()*1.65-orbit*(0.3+h.y);
          vec2 local=vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)));
          float gate=1.0-smoothstep(2.0+8.0*(0.4*u_p.x+0.6*c),5.0+8.0*(0.4*u_p.x+0.6*c),k);
          float w=0.018+0.045*u_p.y;
          float caustic=xc_gauss(local,vec2(0.22+0.45*u_p.z,w));
          float spectral=xc_gauss(local-vec2(0,w*1.6),vec2(0.32,w*2.1));
          light+=gate*(xc_tint(3)*caustic*0.06+xc_tint(2)*spectral*0.085);
        }
        return light+xc_particles(p,t,0.11+0.32*c*u_p.x,0.8+0.8*u_p.y,0.3,1.0,63.0)*0.6;
      }
    `,['winter','christmas','frost','ice','optical']),
  opticalLook(115,'gilded-confetti-glow','Gilded Confetti Glow','material','field',70,3.2,
    ['Foil density','Defocus depth','Tumbling spread','Gold glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec3 light=xc_particles(p,t,0.24+0.34*u_p.x+0.32*c,0.95+0.8*u_p.y,0.3+u_p.z,0.8,22.0)*0.85;
        for(int i=0;i<22;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,14.0)+u_seed.xy);
          float gate=1.0-smoothstep(3.0+17.0*(0.4*u_p.x+0.6*c),6.0+17.0*(0.4*u_p.x+0.6*c),k);
          vec2 center=(h-0.5)*xc_extent()*1.3+xc_orbit(t,h.y*xc_tau)*0.08*u_p.z;
          float angle=h.y*xc_tau+0.55*sin(t+h.x*xc_tau);
          vec2 axis=vec2(cos(angle),sin(angle));vec2 q=p-center;
          float glint=xc_gauss(vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x))),vec2(0.010+0.018*u_p.y,0.0035+0.005*u_p.y));
          light+=xc_light(h.x)*glint*gate*(0.12+0.25*pow(0.5+0.5*cos(t+h.y*xc_tau),2.0));
        }
        return light;
      }
    `,['christmas','easter','celebration','foil','bokeh']),
  opticalLook(196,'golden-tinsel-cascade','Golden Tinsel Cascade','material','columns',82,4.7,
    ['Tinsel density','Ribbon softness','Cascade curl','Amber glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec3 light=vec3(0);
        for(int i=0;i<26;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,113.0)+u_seed.xy);
          float gate=1.0-smoothstep(4.0+20.0*(0.5*u_p.x+0.5*c),7.0+20.0*(0.5*u_p.x+0.5*c),k);
          float curl=(0.01+0.07*u_p.z)*sin(fn.y*(5.0+4.0*h.x)+t+h.y*xc_tau);
          float x=(h.x-0.5)*xc_extent().x*1.4+curl;
          float width=0.0015+0.009*u_p.y+0.006*h.y;
          float ribbon=exp(-pow((p.x-x)/width,2.0));
          float gleam=pow(0.5+0.5*cos(fn.y*(15.0+12.0*h.y)+t+h.x*xc_tau),3.0);
          float halo=exp(-pow((p.x-x)/(width*5.0),2.0));
          light+=xc_light(h.y)*gate*(ribbon*(0.015+0.1*gleam)+halo*0.012);
        }
        return light+xc_particles(p,t,0.08+0.26*c,0.9,0.3,0.75,104.0)*0.45;
      }
    `,['christmas','festive','tinsel','metallic','cascade']),
  opticalLook(197,'velvet-snow-flurry','Velvet Snow Flurry','material','field',80,1.8,
    ['Flurry density','Snow defocus','Velvet drift','Winter glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec2 q=p+vec2(0.03*sin(3.0*fn.y+t),0.0);
        vec3 snow=xc_particles(q,t,0.18+0.38*u_p.x+0.4*c,0.19+0.7*u_p.y,0.4+u_p.z,0.9,92.0);
        float mist=xc_gauss(vec2(fn.x-0.75,fn.y-0.23-0.08*sin(t+fn.x*3.0)),vec2(0.55,0.2+0.16*u_p.y));
        return snow*0.9+xc_dust(p,t,(0.15+0.85*c)*u_p.x,23.0)*0.7+xc_tint(1)*mist*0.05;
      }
    `,['christmas','winter','velvet','snow','flurry']),
  opticalLook(198,'champagne-sparkle-curtain','Champagne Sparkle Curtain','current','columns',64,5.1,
    ['Sparkle fullness','Champagne defocus','Curtain falloff','Celebration glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec3 light=vec3(0);
        for(int i=0;i<24;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,66.0)+u_seed.xy);
          float gate=1.0-smoothstep(4.0+18.0*(0.45*u_p.x+0.55*c),7.0+18.0*(0.45*u_p.x+0.55*c),k);
          vec2 center=(h-0.5)*xc_extent()*1.32+0.055*xc_orbit(t,h.y*xc_tau);
          float vertical=xc_gauss(p-center,vec2(0.0025+u_p.y*0.012,0.07+0.24*u_p.z));
          light+=xc_light(h.y)*vertical*gate*0.036*(0.65+0.35*cos(t+h.x*xc_tau));
        }
        light+=xc_particles(p,t,0.15+0.35*u_p.x+0.32*c,0.45+0.45*u_p.y,0.45,0.7,36.0);
        return light+xc_dust(p,t,(0.35+0.65*c)*u_p.x,68.0);
      }
    `,['christmas','new-years-eve','champagne','sparkle','curtain']),
  opticalLook(199,'festive-ornament-bokeh','Festive Ornament Bokeh','material','field',73,2.8,
    ['Lens layering','Aperture softness','Parallax spread','Festive glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        // Ornament is conveyed entirely through colored defocused reflections.
        vec3 far=xc_particles(p,t,0.15+0.26*u_p.x+0.24*c,1.7+u_p.y,0.2+0.6*u_p.z,1.0,2.0);
        vec3 near=xc_particles(p+vec2(0.16,-0.09),t,0.08+0.30*u_p.x+0.20*c,0.28+0.6*u_p.y,0.6+u_p.z,0.15+0.55*u_p.y,125.0);
        return far*0.76+near+xc_dust(p,t,c*0.55,29.0);
      }
    `,['christmas','festive','cinema','ornament','bokeh']),
  opticalLook(200,'resurrection-dawn-burst','Resurrection Dawn Burst','form','horizon',75,0.7,
    ['Ray depth','Dawn diffusion','Sunrise height','Dawn radiance'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec2 center=vec2(0.25*xc_extent().x,(-0.32+0.24*u_p.z)*xc_extent().y);
        center+=vec2(0.025*cos(t+0.7),0.018*sin(t+0.7));
        vec2 q=p-center;vec3 light=xc_tint(2)*xc_gauss(q,vec2(0.9,0.30+0.28*u_p.y))*0.14;
        light+=xc_tint(3)*xc_gauss(q,vec2(0.065+0.085*u_p.y))*0.70;
        for(int i=0;i<15;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,157.0)+u_seed.xy);
          float angle=0.15+2.84*h.x+0.012*sin(t+h.y*xc_tau);
          vec2 axis=vec2(cos(angle),sin(angle));
          float along=dot(q,axis),across=dot(q,vec2(-axis.y,axis.x));
          float gate=1.0-smoothstep(3.0+10.0*(0.4*u_p.x+0.6*c),6.0+10.0*(0.4*u_p.x+0.6*c),k);
          float width=0.018+0.055*u_p.y+0.045*abs(along);
          float ray=exp(-across*across/(width*width)-along*along/1.1)*smoothstep(-0.12,0.15,along);
          light+=xc_light(h.y)*ray*gate*0.055;
        }
        float haze=0.5+0.5*pnoise(vec2(p.x*2.0,p.y*6.0)+u_seed.xy,t,0.2,u_seed.zw);
        light+=xc_tint(1)*haze*xc_gauss(q-vec2(-0.4,0.24),vec2(0.9,0.16+0.12*u_p.y))*0.065;
        return light+xc_dust(p,t,c*u_p.x*0.5,9.0)*0.35;
      }
    `,['easter','resurrection','sunrise','dawn','atmosphere']),
  opticalLook(226,'epiphany-star-compass','Epiphany Star Compass','form','field',67,3.7,
    ['Optical depth','Halo diffusion','Guiding light position','Epiphany glow'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec2 source=vec2((-0.36+0.32*u_p.z)*xc_extent().x,0.27*xc_extent().y);
        source+=0.025*xc_orbit(t,3.0);vec2 q=p-source;
        vec2 axis=normalize(vec2(1.0,0.27));
        vec2 a=vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)));
        vec3 light=xc_tint(3)*xc_gauss(q,vec2(0.018+0.027*u_p.y))*0.6;
        light+=xc_tint(2)*xc_gauss(q,vec2(0.20+0.28*u_p.y))*0.22;
        light+=xc_tint(3)*xc_gauss(a,vec2(1.2,0.009+0.014*u_p.y))*0.13;
        // Off-axis lens ghosts, variably defocused, with no compass icon.
        for(int i=0;i<7;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,13.0)+u_seed.zw);
          vec2 center=-source*(0.24+2.6*h.x);
          float gate=1.0-smoothstep(1.0+4.0*u_p.x+2.0*c,3.0+4.0*u_p.x+2.0*c,k);
          float radius=0.025+0.09*h.y+0.035*u_p.y;
          light+=mix(xc_tint(1),xc_tint(2),h.y)*xc_bokeh(p-center,radius,0.4,0.5)*gate*0.032;
        }
        return light+xc_particles(p,t,0.08+0.30*c*u_p.x,0.45+0.4*u_p.y,0.3,0.8,61.0)*0.6;
      }
    `,['epiphany','christmas','guiding-light','anamorphic','optics']),
  opticalLook(278,'winter-frost-prism','Winter Frost Prism','pane','field',78,5.6,
    ['Prism layering','Frosted softness','Chromatic spread','Ice radiance'],glsl`
      vec3 xc_scene(vec2 p,vec2 fn,float t,float c) {
        vec3 light=vec3(0);
        for(int i=0;i<16;++i) {
          float k=float(i);vec2 h=hash22(vec2(k,85.0)+u_seed.zw);
          float gate=1.0-smoothstep(3.0+11.0*(0.45*u_p.x+0.55*c),6.0+11.0*(0.45*u_p.x+0.55*c),k);
          float angle=0.38+0.42*h.y;vec2 axis=vec2(cos(angle),sin(angle));
          vec2 center=(h-0.5)*xc_extent()*1.8+0.045*xc_orbit(t,h.x*xc_tau);
          vec2 q=p-center;vec2 local=vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)));
          float width=0.008+0.023*u_p.y;
          float offset=width*(0.4+2.0*u_p.z);
          light+=xc_tint(1)*xc_gauss(local-vec2(0,-offset),vec2(0.3+0.4*h.x,width*2.2))*gate*0.15;
          light+=xc_tint(2)*xc_gauss(local-vec2(0,offset),vec2(0.4+0.4*h.x,width*1.5))*gate*0.15;
          light+=xc_tint(3)*xc_gauss(local,vec2(0.22+0.40*h.x,width))*gate*0.11;
        }
        return light+xc_particles(p,t,0.05+0.28*c*u_p.x,1.2+u_p.y,0.25,1.0,49.0)*0.45;
      }
    `,['winter','christmas','frost','prism','refraction']),
]);
