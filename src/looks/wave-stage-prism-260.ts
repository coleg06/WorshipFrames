// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Masks are linear light. Each emitter keeps its gel's chromaticity even when
// two fixtures overlap or a custom palette has a much brighter light stop.
const optics = glsl`
  float prismClock() {
    return TAU * fract(u_phase * u_osc) + 0.8 + 0.017 * u_seed.x;
  }
  float prismStripe(float distance, float width) {
    float x = distance / width;
    return exp2(-x*x);
  }
  float prismRepeat(float x) {
    return fract(x + 0.5) - 0.5;
  }
  mat2 prismRotate(float a) {
    return mat2(cos(a), sin(a), -sin(a), cos(a));
  }
  float prismSegment(vec2 p, vec2 a, vec2 b) {
    vec2 v = b-a;
    return length(p-a-v*clamp(dot(p-a,v)/max(dot(v,v),0.000001),0.0,1.0));
  }
  vec3 prismGel(vec3 stop) {
    return stop * min(2.8, 0.145 / max(0.001, luma709(stop)));
  }
  vec3 prismLight(vec3 masks) {
    vec3 light = prismGel(u_pal[1])*masks.x + prismGel(u_pal[2])*masks.y
               + prismGel(u_pal[3])*masks.z;
    return u_pal[0]*0.36 + light/(1.0+2.4*luma709(light));
  }
`;

type StageLook = Pick<LookManifest, 'id' | 'slug' | 'name' | 'family' | 'composition' |
  'defaultPaletteId' | 'params' | 'tags'>;

function look(spec: StageLook, source: string): LookManifest {
  return { ...spec, version: 1, channels: ['O'], nativeOsc: 4, nativeRate: 0, nativeWinding: 0,
    breatheThreshold: 0, boilThreshold: 1, bitrateBoost: spec.family === 'haze' ? 1.2 : 1,
    defaultFinishId: 0, provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    fragmentSource: optics + source };
}

export const WAVE_STAGE_PRISM_LOOKS: readonly LookManifest[] = Object.freeze([
  look({
    id: 241, slug: 'dichroic-glass-fins', name: 'Dichroic Glass Fins', family: 'pane',
    composition: 'columns', defaultPaletteId: 58, tags: ['pane', 'glass', 'prism', 'modern'],
    params: [param('pitch','Fin spacing',0.12,0.38,0.23,true), param('rake','Fin tilt',-0.6,0.6,0.24,true),
      param('split','Edge separation',0.04,0.19,0.105,false), param('sweep','Light travel',0.18,0.85,0.55,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t = prismClock();
      float course = (uv.x + u_p.y * uv.y) * (0.76 + 0.48*u_complexity) / u_p.x;
      float slice = floor(course+0.5);
      float vane = prismRepeat(course);
      float beam = 0.5+0.5*cos(t + uv.y*5.0 + slice*0.93);
      float split = u_p.z*(0.8+0.4*beam);
      float front = prismStripe(vane+split,0.037) * (0.32+beam*u_p.w);
      float back = prismStripe(vane-split,0.032) * (1.18-beam*u_p.w);
      float face = prismStripe(vane,split)*0.056*(0.24+beam);
      float glint = prismStripe(vane-split*0.8,0.019) * pow(beam,12.0);
      return prismLight(vec3(front+face,back,glint));
    }
  `),
  look({
    id: 242, slug: 'fresnel-lens-rings', name: 'Fresnel Lens Rings', family: 'pane',
    composition: 'field', defaultPaletteId: 60, tags: ['pane','optical','stage'],
    params: [param('pitch','Lens step',0.05,0.19,0.092,true), param('aperture','Glint aperture',0.1,0.85,0.47,true),
      param('offset','Optical offset',-0.55,0.55,-0.22,false), param('bevel','Ridge bevel',0.03,0.12,0.068,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = uv-vec2(u_p.z,0.03);
      float r = length(p);
      float stepPos = r*(0.73+0.54*u_complexity)/u_p.x;
      float ridge = prismRepeat(stepPos);
      float t = prismClock()+floor(stepPos+0.5)*0.17;
      float facing = dot(p/max(r,0.0001),vec2(cos(t),sin(t)));
      float power = mix(9.0,2.0,u_p.y);
      float a = pow(max(0.0,facing),power);
      float b = pow(max(0.0,-facing),power);
      return prismLight(vec3(prismStripe(ridge,u_p.w)*(0.14+0.92*a),
        prismStripe(ridge+0.13,0.045)*(0.06+0.98*b),
        prismStripe(ridge-0.045,0.023)*pow(max(0.0,facing),24.0)));
    }
  `),
  look({
    id: 243, slug: 'refract-arch-gallery', name: 'Refract Arch Gallery', family: 'pane',
    composition: 'columns', defaultPaletteId: 53, tags: ['pane','stained-glass','arch'],
    params: [param('bay','Arch bay width',0.24,0.76,0.46,true), param('rise','Arch rise',0.14,0.55,0.32,true),
      param('flutes','Glass flutes',3,11,7,false,{integer:true}),param('lead','Glass seam width',0.006,0.022,0.012,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float bay = u_p.x/(0.8+0.4*u_complexity);
      float course = uv.x/bay;
      float x = prismRepeat(course)*2.0;
      float y = (uv.y+0.14)/u_p.y;
      float arch = length(vec2(x,max(y,0.0)))-0.83;
      float flute = prismRepeat(x*u_p.z*0.5);
      float t = prismClock()+course*1.7+y*1.3;
      float refraction = 0.5+0.5*sin(t+2.5*flute);
      float interior = 1.0-smoothstep(-0.12,0.0,arch);
      float glass = interior*prismStripe(flute,0.082)*(0.08+0.85*pow(refraction,3.0));
      float lead = prismStripe(arch,u_p.w*2.0/bay);
      return prismLight(vec3(glass + 0.04*interior*refraction, lead*(1.0-0.35*refraction),
        prismStripe(arch+0.09,0.024)*(0.16+0.84*refraction)));
    }
  `),
  look({
    id: 244, slug: 'crystal-facet-drift', name: 'Crystal Facet Drift', family: 'pane',
    composition: 'field', defaultPaletteId: 48, tags: ['pane','crystal','modern'],
    params: [param('facet','Crystal size',0.18,0.62,0.36,true),param('cut','Crystal cut',0.08,0.82,0.54,true),
      param('turn','Facet angle',-0.8,0.8,-0.23,false),param('polish','Edge polish',0.012,0.052,0.031,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t = prismClock();
      vec2 p = prismRotate(u_p.z)*uv*(0.74+0.52*u_complexity)/u_p.x + 0.08*vec2(cos(t),sin(t));
      vec2 cell = floor(p), f = fract(p);
      float first=8.0, second=8.0;
      vec2 winner=vec2(0.0), normal=vec2(0.0);
      for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) {
        vec2 tile=vec2(i,j);
        vec2 d=tile+0.5+(hash22(cell+tile+0.43)-0.5)*u_p.y-f;
        float d2=dot(d,d);
        if (d2<first) { second=first; first=d2; winner=cell+tile; normal=d; }
        else second=min(second,d2);
      }
      float face=hash12(winner+2.31)*TAU;
      float incidence=0.5+0.5*cos(face+t);
      float edge=second-first;
      float cleavage=dot(normal,vec2(cos(face),sin(face)));
      float plane=0.022+0.026*smoothstep(-0.007,0.007,cleavage);
      return prismLight(vec3(plane*incidence*incidence+prismStripe(edge,0.067)*0.14,
        prismStripe(edge-0.035,u_p.w)*(0.18+0.78*incidence),
        prismStripe(edge,0.014)*(0.12+0.88*pow(1.0-incidence,3.0))+
        0.22*prismStripe(cleavage,0.018)*incidence));
    }
  `),
  look({
    id: 245, slug: 'liquid-mercury-glass', name: 'Liquid Mercury Glass', family: 'material',
    composition: 'field', defaultPaletteId: 58, tags: ['material','glass','fluid'],
    params: [param('scale','Ripple scale',2.5,8,5.2,true),param('curl','Surface curl',0.28,1.8,0.95,true),
      param('focus','Reflection focus',0.025,0.12,0.062,false),param('rake','Wash rake',-0.8,0.8,0.33,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p=prismRotate(u_p.w)*uv*u_p.x*(0.76+0.48*u_complexity);
      float t=prismClock();
      float fold=p.y + u_p.y*sin(p.x+0.52*cos(p.y-0.6*p.x+t)) + 0.31*sin(p.y*1.9-t);
      float normal=sin(fold+0.24*sin(p.x*1.8+t));
      float rim=prismStripe(normal-0.45,u_p.z);
      float opposite=prismStripe(normal+0.53,u_p.z*1.3);
      float caustic=prismStripe(normal-0.58,u_p.z*0.43)*(0.52+0.48*cos(p.x+t));
      return prismLight(vec3(rim+0.055*prismStripe(normal-0.45,0.23),opposite,caustic));
    }
  `),
  look({
    id: 246, slug: 'double-helix-beams', name: 'Double Helix Beams', family: 'form',
    composition: 'horizon', defaultPaletteId: 58, tags: ['form','kinetic','bold'],
    params: [param('pitch','Helix pitch',2.8,8,5.4,true),param('radius','Coil radius',0.08,0.36,0.22,true),
      param('gauge','Beam gauge',0.008,0.032,0.018,false),param('bridges','Cross links',0,1,0.66,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float phase=prismClock()+uv.x*u_p.x*(0.76+0.48*u_complexity);
      float height=u_p.y*sin(phase);
      float y=uv.y-0.055*sin(uv.x*2.3);
      float front=0.5+0.5*cos(phase);
      float a=prismStripe(y-height,u_p.z*(0.75+front*0.5));
      float b=prismStripe(y+height,u_p.z*(1.25-front*0.5));
      float links=prismStripe(prismRepeat(phase*(8.0/TAU)),0.048)*
        (1.0-smoothstep(0.0,0.014,abs(y)-abs(height)));
      float fillet=prismStripe(y-height-u_p.z,0.004)*(0.22+front*0.7);
      return prismLight(vec3(a*(0.4+front*0.7),b*(1.1-front*0.7)*(1.0-a*front),fillet+links*u_p.w*0.55));
    }
  `),
  look({
    id: 247, slug: 'sonic-wave-ribbon', name: 'Sonic Wave Ribbon', family: 'current',
    composition: 'horizon', defaultPaletteId: 48, tags: ['current','kinetic','worship'],
    params: [param('amplitude','Crest height',0.06,0.29,0.17,true),param('harmonic','Overtone spacing',2.5,9,5.2,true),
      param('spread','Voice spacing',0.014,0.095,0.055,false),param('wire','Filament glow',0.15,1.25,0.8,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      float x=uv.x*u_p.y*(0.78+0.44*u_complexity);
      vec3 bands=vec3(0.0);
      for(int i=0;i<5;i++){
        float voice=float(i)-2.0;
        float beat=x+0.3*voice+t;
        float y=u_p.x*(0.73*sin(beat)+0.27*sin(2.0*x-t+voice*0.65))+
          voice*u_p.z*(0.55+0.45*cos(0.7*x+t));
        float d=uv.y-y;
        if(i<2) bands.x=max(bands.x,prismStripe(d,0.013)*(0.65+0.15*float(i)));
        else if(i<4) bands.y=max(bands.y,prismStripe(d,0.009)*0.82);
        else bands.z=prismStripe(d,0.006)*u_p.w;
      }
      return prismLight(bands);
    }
  `),
  look({
    id: 248, slug: 'orbital-ribbon-sling', name: 'Orbital Ribbon Sling', family: 'form',
    composition: 'field', defaultPaletteId: 53, tags: ['form','kinetic','bold'],
    params: [param('reach','Orbital reach',0.35,0.9,0.70,true),param('lift','Sling height',0.12,0.42,0.295,true),
      param('weave','Loop separation',0.1,0.65,0.37,false),param('gauge','Ribbon gauge',0.007,0.026,0.014,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock()-0.63;
      vec2 p=prismRotate(0.11*sin(t))*uv;
      vec3 bands=vec3(0.0), depth=vec3(0.0), covers=vec3(0.0);
      // The two inverse branches of x = sin(a) give the crossed Lissajous traces.
      for(int i=0;i<3;i++){
        float k=float(i)-1.0;
        vec2 axes=vec2(u_p.x*(1.0-0.055*k),u_p.y*(0.88+0.24*u_complexity));
        vec2 q=prismRotate(k*u_p.z*0.43)*p/axes;
        float phase=k*u_p.z+0.28*sin(t+float(i)*1.9);
        float xx=clamp(q.x,-0.99995,0.99995);

        float nearest=10.0;
        for(int branch=0;branch<2;branch++){
          float a=branch==0?asin(xx):PI-asin(xx);
          // Project onto the curve twice, including the nearly vertical tips.
          for(int stepIndex=0;stepIndex<2;stepIndex++){
            vec2 curve=axes*vec2(sin(a),sin(2.0*a+phase));
            vec2 tangent=axes*vec2(cos(a),2.0*cos(2.0*a+phase));
            a+=clamp(dot(q*axes-curve,tangent)/max(dot(tangent,tangent),0.0001),-0.45,0.45);
          }
          float d=length(axes*(q-vec2(sin(a),sin(2.0*a+phase))));
          if(d<nearest) { nearest=d; depth[i]=cos(a+1.3*k); }
        }
        covers[i]=1.0-smoothstep(0.4*u_p.w,1.8*u_p.w,nearest);
        bands[i]=prismStripe(nearest,u_p.w)*(0.52+0.48*(0.5+0.5*cos(t+k*2.0+q.x*4.0)));
      }
      for(int i=0;i<3;i++) for(int j=0;j<3;j++) {
        if(i!=j) bands[i]*=1.0-covers[j]*smoothstep(0.0,0.15,depth[j]-depth[i]);
      }
      return prismLight(bands);
    }
  `),
  look({
    id: 249, slug: 'prism-wave-curtain', name: 'Prism Wave Curtain', family: 'current',
    composition: 'columns', defaultPaletteId: 48, tags: ['current','gradient','stage'],
    params: [param('pleats','Pleat spacing',0.13,0.42,0.245,true),param('sway','Curtain sway',0.018,0.14,0.08,true),
      param('bias','Bias cut',-0.4,0.4,0.12,false),param('edge','Selvedge width',0.01,0.055,0.019,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      float fold=(uv.x+uv.y*u_p.z+u_p.y*(sin(5.3*uv.y+t)+0.42*sin(10.0*uv.y-2.2*uv.x-t)))*
        (0.75+0.50*u_complexity)/u_p.x;
      float rib=prismRepeat(fold);
      float catchLight=0.54+0.46*cos(floor(fold+0.5)*1.2+uv.y*5.2-t);
      return prismLight(vec3(prismStripe(rib+0.13,0.025)*(0.32+0.7*catchLight),
        prismStripe(rib,0.032)*(0.90-0.51*catchLight)+0.023*prismStripe(rib,0.19),
        prismStripe(rib-0.10,u_p.w)*pow(catchLight,2.0)));
    }
  `),
  look({
    id: 250, slug: 'horizon-ribbon-sweep', name: 'Horizon Ribbon Sweep', family: 'current',
    composition: 'horizon', defaultPaletteId: 58, tags: ['current','gradient','modern'],
    params: [param('opening','Stage opening',0.16,0.43,0.31,true),param('arc','Ribbon bow',0.025,0.18,0.105,true),
      param('silk','Silk width',0.008,0.044,0.024,false),param('offset','Hem offset',0.013,0.075,0.042,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      float x=uv.x*(2.6+1.9*u_complexity);
      float y=fragNorm.y-0.5;
      float sky=y-u_p.x-u_p.y*sin(x+t);
      float floorLine=y+u_p.x+u_p.y*sin(x*0.83-t+0.65);
      float upper=0.55+0.45*cos(x-1.0+t), lower=0.55+0.45*sin(x+0.4-t);
      return prismLight(vec3(prismStripe(sky,u_p.z)*(0.45+0.55*upper),
        prismStripe(floorLine,u_p.z*1.22)*(0.42+0.62*lower),
        max(prismStripe(sky-u_p.w,0.005)*upper,prismStripe(floorLine+u_p.w,0.006)*lower)));
    }
  `),
  look({
    id: 251, slug: 'metatron-star-loom', name: 'Metatron Star Loom', family: 'form',
    composition: 'field', defaultPaletteId: 58, tags: ['form','sacred','geometric'],
    params: [param('span','Loom span',0.21,0.47,0.37,true),param('circle','Circle diameter',0.3,1.05,0.69,true),
      param('thread','Thread gauge',0.0035,0.012,0.006,false),param('pulse','Harmonic breath',0.08,0.8,0.41,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      vec2 p=prismRotate(0.1*sin(t-0.58))*uv;
      float span=u_p.x*(0.88+0.24*u_complexity);
      vec3 threads=vec3(0.0);
      for(int i=0;i<6;i++){
        float a=TAU*float(i)/6.0+PI*0.5;
        vec2 spoke=vec2(cos(a),sin(a));
        vec2 tip=spoke*span, other=prismRotate(TAU/3.0)*tip;
        float breath=0.55+0.45*cos(t+a);
        float edge=prismSegment(p,tip,other);
        float ring=abs(length(p-tip*0.55)-span*u_p.y*(0.52+0.043*u_p.w*cos(t+a)));
        threads.x=max(threads.x,prismStripe(edge,u_p.z)*(0.46+0.54*breath));
        threads.y=max(threads.y,prismStripe(ring,u_p.z*0.8)*(1.0-u_p.w*breath));
        threads.z=max(threads.z,prismStripe(length(p-tip),u_p.z*2.5)*(0.45+0.55*breath));
      }
      threads.z+=0.55*prismStripe(length(p)-span*0.56,u_p.z*0.66);
      return prismLight(threads);
    }
  `),
  look({
    id: 252, slug: 'celtic-knot-light', name: 'Celtic Knot Light', family: 'form',
    composition: 'horizon', defaultPaletteId: 60, tags: ['form','sacred','celtic'],
    params: [param('repeat','Knot spacing',0.33,0.82,0.59,true),param('reach','Knot height',0.09,0.30,0.18,true),
      param('strap','Braid width',0.01,0.035,0.024,false),param('emboss','Raised border',0.18,1,0.72,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      float x=uv.x*(0.76+0.48*u_complexity)*TAU/u_p.x+0.24*sin(t-0.58);
      vec3 layers=vec3(0.0);
      // Three continuous braid courses. Tangent slope sets both their true width
      // and which strap casts the underpass shadow at each crossing.
      for(int i=0;i<3;i++){
        float k=float(i)*TAU/3.0;
        float a=x+k;
        float tangent=u_p.y*cos(a)*TAU*(0.76+0.48*u_complexity)/u_p.x;
        float d=(uv.y-u_p.y*sin(a))/sqrt(1.0+tangent*tangent);
        float light=0.58+0.42*cos(t+k+0.75*uv.x);
        float underpass=0.0;
        for(int j=0;j<3;j++){
          if(i==j)continue;
          float b=x+float(j)*TAU/3.0;
          float otherSlope=u_p.y*TAU*(0.76+0.48*u_complexity)/u_p.x*cos(b);
          float gap=abs(uv.y-u_p.y*sin(b))/sqrt(1.0+otherSlope*otherSlope);
          underpass=max(underpass,(1.0-smoothstep(u_p.z,2.1*u_p.z,gap))*smoothstep(-0.14,0.14,cos(b)-cos(a)));
        }
        layers[i]=(1.0-underpass)*light*(0.40*prismStripe(d,u_p.z)+u_p.w*prismStripe(abs(d)-u_p.z*0.74,u_p.z*0.21));
      }
      return prismLight(layers);
    }
  `),
  look({
    id: 253, slug: 'trinity-triquetra-rings', name: 'Trinity Triquetra Rings', family: 'form',
    composition: 'field', defaultPaletteId: 53, tags: ['form','sacred','trinity'],
    params: [param('orbit','Ring orbit',0.13,0.32,0.194,true),param('reach','Ring span',0.16,0.39,0.32,true),
      param('oval','Ring ovality',0.26,0.68,0.46,false),param('filigree','Ring filigree',0.2,1,0.67,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      vec3 rings=vec3(0.0), depth=vec3(0.0), covers=vec3(0.0);
      for(int i=0;i<3;i++){
        float a=float(i)*TAU/3.0+0.12*sin(t-0.58);
        vec2 p=prismRotate(-a)*uv-vec2(0.0,u_p.x*(0.92+0.16*u_complexity));
        vec2 axes=u_p.y*vec2(1.0,u_p.z);
        vec2 q=p/axes;
        float r=length(q);
        float d=(r-1.0)*r/max(length(q/axes),0.0001);
        float turn=dot(q/max(r,0.001),vec2(cos(t+a),sin(t+a)));
        float glint=0.58+0.42*turn;
        depth[i]=q.x; covers[i]=1.0-smoothstep(0.007,0.028,abs(d));
        rings[i]=prismStripe(d,0.0085)*(0.45+0.55*glint)+
          u_p.w*prismStripe(d-0.016-0.010*u_complexity,0.0036)*glint;
      }
      for(int i=0;i<3;i++) for(int j=0;j<3;j++) {
        if(i!=j) rings[i]*=1.0-covers[j]*smoothstep(0.0,0.12,depth[j]-depth[i]);
      }
      return prismLight(rings);
    }
  `),
  look({
    id: 254, slug: 'cathedral-rib-vault', name: 'Cathedral Rib Vault', family: 'form',
    composition: 'columns', defaultPaletteId: 58, tags: ['form','sacred','cathedral'],
    params: [param('span','Vault span',0.48,1.12,0.76,true),param('rise','Crown height',0.3,0.90,0.65,true),
      param('bays','Bay recession',0.55,0.85,0.70,false),param('stone','Rib thickness',0.006,0.022,0.012,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      vec2 p=uv-vec2(0.0,-0.23);
      vec3 ribs=vec3(0.0);
      float scale=1.0;
      for(int i=0;i<5;i++){
        float idx=float(i);
        vec2 q=p/(scale*vec2(u_p.x,u_p.y));
        float x=abs(q.x);
        // Each pointed arch is the intersection of two circular barrel vaults.
        float arch=length(vec2(x+0.48,max(q.y,0.0)))-1.14;
        float stone=prismStripe(arch,u_p.w/max(scale,0.35));
        float climb=0.5+0.5*cos(t-4.8*q.y+0.93*idx+uv.x);
        ribs.x=max(ribs.x,stone*(0.34+0.38*climb));
        ribs.y=max(ribs.y,prismStripe(arch+0.048,0.009/max(scale,0.35))*climb);
        ribs.z=max(ribs.z,stone*pow(climb,9.0)*0.94);
        scale*=u_p.z*(0.95+0.1*u_complexity);
      }
      float groin=abs(p.x)-max(p.y,0.0)*u_p.x/u_p.y*0.64;
      ribs.y+=prismStripe(groin,u_p.w*0.5)*smoothstep(0.0,0.16,p.y)*(1.0-smoothstep(0.80,1.03,length(p/vec2(u_p.x,u_p.y))))*0.7;
      return prismLight(ribs);
    }
  `),
  look({
    id: 255, slug: 'golden-ratio-spirals', name: 'Golden Ratio Spirals', family: 'form',
    composition: 'field', defaultPaletteId: 58, tags: ['form','sacred','bold'],
    params: [param('span','Spiral span',0.22,0.64,0.42,true),param('opening','Arm separation',0.38,1.5,0.95,true),
      param('ink','Arc width',0.004,0.018,0.008,false),param('stars','Star size',0.005,0.027,0.014,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      vec3 arms=vec3(0.0);
      // A quarter turn grows the radius by phi.
      const float growth=0.306349;
      for(int i=0;i<2;i++){
        float side=i==0?-1.0:1.0;
        vec2 p=uv-vec2(side*u_p.x*u_p.y*0.48,0.0);
        float r=max(length(p),0.0001);
        float turn=side*t+float(i)*PI;
        float angle=atan(p.y,p.x+0.000001)-turn;
        float outer=u_p.x*(0.83+0.34*u_complexity);
        float sheet=prismRepeat((log(r/outer)/growth-angle)/TAU)*TAU;
        float fade=smoothstep(0.012,0.045,r)*(1.0-smoothstep(outer*0.90,outer*1.06,r));
        arms[i]=fade*prismStripe(sheet*r*growth,u_p.z);
        for(int j=0;j<6;j++){
          float a=-float(j)*PI*0.5;
          vec2 node=outer*exp(a*growth)*vec2(cos(turn+a),sin(turn+a));
          vec2 d=abs(p-node);
          float star=min(length(d*vec2(0.55,2.0)),length(d*vec2(2.0,0.55)));
          arms.z=max(arms.z,prismStripe(star,u_p.w*(1.0-0.08*float(j))));
        }
      }
      return prismLight(arms);
    }
  `),
  look({
    id: 256, slug: 'velvet-spotlight-cross', name: 'Velvet Spotlight Cross', family: 'haze',
    composition: 'field', defaultPaletteId: 58, tags: ['haze','stage','spotlight'],
    params: [param('aim','Crossing angle',0.44,1.45,0.91,true),param('cone','Cone spread',0.02,0.13,0.064,true),
      param('travel','Fixture sweep',0.03,0.25,0.11,false),param('dust','Dust light',0.15,1.25,0.80,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      float depth=1.0-fragNorm.y;
      float reach=depth*(u_p.x+0.12*u_complexity)*u_resolution.x/min(u_resolution.x,u_resolution.y);
      float origin=0.49*u_resolution.x/min(u_resolution.x,u_resolution.y);
      float left=uv.x+origin-reach*(1.0+u_p.z*sin(t));
      float right=uv.x-origin+reach*(1.0+u_p.z*cos(t));
      float cone=0.009+depth*u_p.y;
      float a=prismStripe(left,cone), b=prismStripe(right,cone*1.12);
      float scatter=0.82-0.46*depth;
      vec2 field=uv*(19.0+13.0*u_complexity);
      vec2 id=floor(field), pos=fract(field)-0.5;
      vec2 anchor=(hash22(id+3.61)-0.5)*0.62;
      pos-=anchor+0.10*vec2(cos(t+id.y),sin(t+id.x));
      float mote=prismStripe(length(pos),0.07);
      return prismLight(vec3(a*scatter,b*scatter,
        (u_p.w*mote+0.15*a*b)*min(a+b,1.0)));
    }
  `),
  look({
    id: 257, slug: 'aurora-prism-veil', name: 'Aurora Prism Veil', family: 'haze',
    composition: 'columns', defaultPaletteId: 53, tags: ['haze','aurora','gradient'],
    params: [param('fold','Veil fold',2.7,7.4,4.8,true),param('fall','Veil fall',0.09,0.43,0.26,true),
      param('twist','Skyward twist',0.1,1.1,0.62,false),param('silvery','Ray glint',0.15,1.2,0.88,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      float x=uv.x*u_p.x*(0.75+0.50*u_complexity);
      float hem=0.025+0.12*sin(x+t)+0.06*sin(1.8*x-t);
      float y=uv.y-hem;
      float rise=max(y,0.0);
      float thread=x+rise*u_p.z*sin(x*2.1+t)+0.28*sin(x*2.4-t);
      float curtain=prismRepeat(thread);
      float envelope=smoothstep(-0.026,0.014,y)*exp(-rise/u_p.y*2.5);
      float edge=prismStripe(y,0.015)*(0.55+0.45*cos(x*2.1-t));
      float a=prismStripe(curtain+0.12,0.114)*envelope;
      float b=prismStripe(curtain-0.11,0.084)*envelope;
      float rays=prismStripe(prismRepeat(thread*3.0),0.05)*envelope;
      return prismLight(vec3(a,b+0.22*edge,u_p.w*(0.6*edge+rays*0.46)));
    }
  `),
  look({
    id: 258, slug: 'ember-galaxy-swirl', name: 'Ember Galaxy Swirl', family: 'haze',
    composition: 'field', defaultPaletteId: 48, tags: ['haze','cosmic','sparkle'],
    params: [param('winding','Arm winding',3.5,10,6.3,true),param('incline','Galaxy inclination',0.35,0.86,0.55,true),
      param('radius','Nebula radius',0.35,0.96,0.68,false),param('embers','Ember size',0.035,0.15,0.091,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      vec2 p=prismRotate(-0.27)*uv;
      p.y/=u_p.y;
      float r=length(p);
      float a=atan(p.y,p.x+0.000001);
      float phase=a+r*u_p.x*(0.80+0.40*u_complexity)-t;
      float envelope=(1.0-smoothstep(0.18*u_p.z,u_p.z,r))*smoothstep(0.025,0.095,r);
      float arm=sin(phase);
      float laneA=prismStripe(arm,0.18)*(0.66+0.34*cos(phase));
      float laneB=prismStripe(sin(phase+0.43),0.13)*(0.72-0.28*cos(phase));
      vec2 grid=p*(26.0+18.0*u_complexity);
      vec2 c=floor(grid);
      vec2 speck=fract(grid)-0.5-(hash22(c+8.1)-0.5)*0.66;
      float dust=prismStripe(length(speck),u_p.w)*(0.5+0.5*cos(t+hash12(c)*TAU));
      float glow=prismStripe(r,0.032);
      return prismLight(vec3(envelope*(laneA+0.045*prismStripe(arm,0.48)),
        envelope*laneB+glow*0.5,glow*0.8+dust*(0.055+envelope*(0.22+1.2*laneA))));
    }
  `),
  look({
    id: 259, slug: 'silk-halo-pulse', name: 'Silk Halo Pulse', family: 'current',
    composition: 'field', defaultPaletteId: 60, tags: ['current','gradient','modern'],
    params: [param('spacing','Halo spacing',0.15,0.48,0.31,true),param('oval','Silk aspect',0.5,1.55,0.95,true),
      param('width','Halo width',0.018,0.105,0.057,false),param('offset','Edge offset',-0.2,0.28,0.04,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      vec3 silk=vec3(0.0);
      for(int i=0;i<2;i++){
        float side=i==0?-1.0:1.0;
        vec2 p=uv-vec2(side*(0.5*u_resolution.x/min(u_resolution.x,u_resolution.y)+u_p.w),side*0.13);
        p.y*=u_p.y;
        float r=length(p);
        float q=r*(0.79+0.42*u_complexity)/u_p.x-t/TAU+float(i)*0.33;
        float band=prismRepeat(q);
        float fade=exp(-r*1.9);
        silk[i]=prismStripe(band,u_p.z)*fade;
        silk.z=max(silk.z,prismStripe(band-0.10,0.023)*fade*(0.6+0.4*p.y/max(r,0.001)));
      }
      return prismLight(silk);
    }
  `),
  look({
    id: 260, slug: 'sanctuary-prism-dawn', name: 'Sanctuary Prism Dawn', family: 'haze',
    composition: 'horizon', defaultPaletteId: 48, tags: ['haze','gradient','dawn'],
    params: [param('radius','Sun radius',0.17,0.49,0.32,true),param('height','Horizon height',-0.37,-0.06,-0.24,true),
      param('spread','Spectral spacing',0.014,0.07,0.039,false),param('mirror','Water reflection',0.1,1,0.63,false)],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t=prismClock();
      float y=uv.y-u_p.y;
      vec2 p=vec2(uv.x,abs(y)+0.045);
      float r=length(p);
      float az=atan(p.y,p.x+0.000001);
      float radius=u_p.x*(0.92+0.16*u_complexity);
      float drift=0.014*sin(t+az)+0.007*cos(t-2.0*az);
      float arc=r-radius-drift;
      float light=0.58+0.42*cos(az*2.0-t);
      vec3 sunrise=vec3(prismStripe(arc-u_p.z,0.023),
        prismStripe(arc,0.016)*(0.53+0.47*light),
        prismStripe(arc+u_p.z,0.008)*(0.48+0.52*(1.0-light)));
      sunrise.x+=0.065*prismStripe(arc,0.085);
      float water=0.11+0.72*prismStripe(prismRepeat(y*(17.0+13.0*u_complexity)+0.12*sin(13.0*uv.x+t)),0.12);
      sunrise*=y>=0.0?1.0:water*u_p.w*exp(y*8.0);
      sunrise.z+=0.4*prismStripe(y,0.004)*prismStripe(uv.x,0.32)*(0.65+0.35*light);
      return prismLight(sunrise);
    }
  `),
]);
