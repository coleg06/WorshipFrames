// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, param } from './shared.js';

/** Atmospheric optical studies. No literal symbols, masks, or black backplates.
 * Four independently positioned illuminants replace the old palette ramp.
 * Canonical loop endpoints and the engine's anchored torus preserve freeze.
 * Continuous OKLab gamut lift and a luminance shoulder avoid contour terraces.
 */
const OPTICS = /* glsl */ `
float mfT() { return (u_speed == 0.0 || u_phase == 1.0) ? 0.0 : u_theta; }
float mfO() { return mfT()*u_osc; }
float mfW() { return mfT()*u_wind; }
float mfN(vec2 p) { return pnoise(p,mfT(),u_R,u_seed.xy+vec2(4.7,13.1)); }
float mfF(vec2 p) { return pfbm(p,mfT(),u_R,3,1.08,u_seed.zw+vec2(7.1,1.3)); }
float mfG(float d,float width) { float q=d/width; return exp(-q*q); }
vec2 mfRot(vec2 p,float a) { return mat2(cos(a),sin(a),-sin(a),cos(a))*p; }
vec2 mfDrift() { return .10*vec2(cos(mfW())-1.0,sin(mfW())); }
vec3 mfGamut(vec3 lab) {
  vec3 c=oklabToLinear(lab);
  float low=min(c.r,min(c.g,c.b));
  return c+vec3(.5*(sqrt(low*low+.000016)-low));
}
vec3 mfGel(int i) {
  vec3 c=u_pal[i]+vec3(.000012);
  c-=.78*min(c.r,min(c.g,c.b));
  c/=(.015+max(c.r,max(c.g,c.b)));
  vec3 lab=linearToOklab(c);
  // Lift the ground's own hue into the mist; neutral Silver stays neutral.
  lab.x=.61; lab.yz*=1.28;
  return mfGamut(lab);
}
vec3 mfPaint(vec2 p) {
  vec4 w=exp(7.0*vec4(
    sin(2.2*p.x+1.8*p.y+.7),cos(2.1*p.x-2.4*p.y+1.4),
    sin(-2.7*p.x+1.5*p.y+2.6),cos(2.5*p.x+2.2*p.y-.9)));
  return (mfGel(0)*w.x+mfGel(1)*w.y+mfGel(2)*w.z+mfGel(3)*w.w)/dot(w,vec4(1));
}
vec3 mfOut(vec3 c) {
  // Smooth optical exposure, Y strictly below .174 even in neutral palettes.
  // No clamp, quantized lightness, min/max hue masks, or per-band thresholds.
  return c*(.174/(.174+luma709(c)));
}
vec3 mfAir(vec2 p,float n) {
  return mfPaint(p)*(.023+.030*(.5+.5*n));
}
float mfStars(vec2 p,float nebula) {
  // Irregular positions, sizes and occupancy: no visible dot lattice.
  float sum=0.0;
  for(int layer=0;layer<2;layer++) {
    float j=float(layer),scale=13.0+13.0*j+10.0*u_complexity;
    vec2 q=p*scale,cell=floor(q),h=hash22(cell+u_seed.zw+31.0*j);
    vec2 d=fract(q)-(.12+.76*h);
    float size=.025+.060*hash12(cell+17.0);
    float occupancy=smoothstep(.67,.91,hash12(cell+71.0));
    float star=mfG(length(d),size)+.11*mfG(length(d),size*4.5);
    sum+=star*occupancy*(.65+.20*cos(mfO()+h.x*TAU))*(1.0-.30*nebula);
  }
  return sum;
}
`;

const SANCTUARY = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=uv*(.8+.65*u_p.x)+mfDrift();
  float n=mfF(p*1.4),f=mfN(p*(7.0+10.0*u_complexity));
  vec2 q=p+vec2(n,.35*n)*u_p.y;
  float veil=.5+.5*sin(q.x*3.6+q.y*1.7+2.0*n);
  vec3 c=mfAir(q*.8,n)*(.55+.5*u_p.z);
  c+=mfGel(1)*(.045+.15*veil)*(.6+.4*n);
  c+=mfGel(2)*mfG(q.x+.52+.24*sin(q.y*2.2),.40)*(.26+.15*f);
  c+=mfGel(3)*(.92*mfG(q.x-.55,.25)*mfG(q.y-.12,.65)
      +.40*mfG(q.x+.72,.36))*(.6+u_p.w);
  c*=.90+.18*n+.035*f;
  return mfOut(c);
}`;

const GOOD_FRIDAY = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=uv+mfDrift();
  float n=mfF(p*vec2(2.0,3.6));
  vec2 q=p+vec2(n*.12,n*.08);
  float a=.42+.14*(u_p.x-.8)+.20*sin(mfO())*u_p.x;
  float ray=mfG(q.x+a*q.y-.40,u_p.y*.09+.03);
  float counter=mfG(q.x-.68*q.y+.51,.09+.08*u_p.y);
  float body=.5+.5*mfN(p*vec2(6.0,11.0));
  vec3 c=mfAir(q*.85,n)*(.65+.6*u_p.z);
  c+=mfGel(1)*(.03+.06*body);
  c+=mfGel(2)*counter*(.28+.30*body);
  c+=mfGel(3)*ray*(.55+1.1*u_p.w)*(.5+.5*body);
  c+=mfGel(0)*mfG(q.y+.32,.36)*.18;
  return mfOut(c);
}`;

const PENTECOST = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=mfRot(uv,-.62)*(.72+.65*u_p.x)+mfDrift();
  float n=mfF(p*vec2(1.0,2.2));
  vec2 q=p+u_p.y*vec2(n*.22,mfN(p*2.1+4.1)*.15);
  float f=mfF(q*vec2(1.8,3.5));
  float billow=exp(4.6*f+1.7*n);
  float flame=exp(3.1*mfN(q*vec2(.75,2.8)));
  vec3 c=mfAir(q*.75,n)*.65;
  c+=mix(mfGel(1),mfGel(0),.40)*(.025+.11*exp(-3.0*f));
  c+=mfGel(2)*billow*(.08+.18*u_p.z);
  c+=mfGel(3)*billow*billow*flame*(.04+.12*u_p.w);
  c+=mfGel(0)*(.04+.11*flame);
  return mfOut(c);
}`;

const LOOM = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=uv+mfDrift();
  float n=mfN(p*(3.0+5.0*u_complexity));
  vec3 c=mfAir(p*.8,n);
  for(int i=0;i<5;i++) {
    float j=float(i),a=.34+j*.31+.13*sin(mfO()+j)*u_p.x;
    vec2 q=mfRot(p*(.8+.4*u_complexity),a);
    float d=q.y+.32*sin(q.x*1.5+j)+.28*(j-2.0);
    float band=mfG(d,u_p.y*.07+.025);
    float edge=mfG(d-.08,u_p.y*.025+.010);
    c+=mfGel(i%4)*band*(.38+.46*u_p.z);
    c+=mfPaint(q*1.5+vec2(j,.2))*edge*(.14+.24*u_p.w);
  }
  return mfOut(c*(.92+.09*n));
}`;

const TRINITY = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=mfRot(uv,-.20)+mfDrift();
  float n=mfN(p*(4.0+6.0*u_complexity));
  vec3 c=mfAir(p*.9,n)*.95;
  for(int i=0;i<3;i++) {
    float j=float(i),phase=j*2.094;
    float bend=.26*sin(p.x*(2.0+u_p.x)*(.8+.4*u_complexity)+phase+.18*sin(mfO()));
    float d=p.y-bend-(j-1.0)*.23;
    float w=.055+.075*u_p.y;
    float ribbon=mfG(d,w),rim=mfG(d-w*.60,w*.20);
    float sheen=.52+.48*cos(d/w*2.7+.6*p.x+.15*n);
    vec3 silk=mix(mfGel(i),mfGel(i+1),.3+.22*sin(p.x*1.7+phase));
    c+=silk*ribbon*sheen*(.48+.80*u_p.z);
    c+=mfGel(3)*rim*(.10+.45*u_p.w);
  }
  return mfOut(c);
}`;

const EMBER = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=mfRot(uv,.35)*(.75+.65*u_p.x)+mfDrift();
  float n=mfF(p*1.7),m=mfF(p*2.7+vec2(n*.50,-n*.35));
  vec2 q=p+vec2(n,m)*(.16+.25*u_p.y);
  float dust=mfF(q*(8.0+5.0*u_complexity));
  float density=exp(5.8*m+1.8*n);
  float cloud=density/(1.0+density);
  float lit=exp(4.0*n+2.1*dust);
  vec3 c=mfAir(q*.95,n)*(.4+.8*cloud);
  c+=mfGel(0)*(.025+.025*lit);
  c+=mfGel(1)*cloud*cloud*(.07+.45*lit);
  c+=mfGel(2)*cloud*(.025+.33*exp(-3.0*n+1.8*dust));
  c+=mfGel(3)*pow(cloud,3.0)*lit*(.12+.30*u_p.w)*(.7+.4*u_p.z);
  c*=.43+.85*exp(1.9*dust);
  c+=mfGel(3)*mfStars(p,cloud)*(.70+.90*u_p.w);
  return mfOut(c);
}`;

const OPAL = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=mfRot(uv,.27)*(.85+.75*u_p.x)+mfDrift();
  float n=mfN(p*(2.0+2.0*u_complexity));
  vec2 q=p+vec2(n*.035,n*.025)*u_p.y;
  float a=q.x+.32*sin(q.y*2.0+.16*sin(mfO()));
  float b=q.y+.26*sin(q.x*2.3+.13*cos(mfO()));
  vec3 c=mfGel(0)*(.025+.018*n);
  c+=mfGel(1)*(.035+.30*mfG(b+.24,.28+.14*u_p.z));
  c+=mfGel(2)*(.025+.30*mfG(a-.28,.34+.16*u_p.y));
  c+=mfGel(3)*mfG(a+.25,.08+.07*u_p.z)*(.30+.60*u_p.w);
  c+=mfGel(3)*mfG(b-.26,.10)*mfG(a,.65)*.24;
  c+=mfPaint(q*.7)*.035;
  c*=.94+.10*mfN(p*(7.0+12.0*u_complexity));
  return mfOut(c);
}`;

const FESTIVAL = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=uv+mfDrift();
  float n=mfN(p*vec2(6.0,2.0));
  vec3 c=mfAir(p*.9,n)*(.9+.6*u_p.z);
  float curtain=.5+.5*cos(p.x*(11.0+9.0*u_complexity)+n*3.0+.22*sin(mfO()));
  c+=mfPaint(vec2(p.x*1.8,p.y*.5))*(.025+.45*pow(curtain,5.0))*u_p.x;
  for(int i=0;i<22;i++) {
    float j=float(i);vec2 h=hash22(vec2(j,37)+u_seed.xy);
    vec2 center=vec2((h.x-.5)*3.7,(h.y-.5)*1.8);
    center+=.09*vec2(sin(mfO()+j),cos(mfO()+j*1.7));
    vec2 d=p-center;
    float radius=.020+.085*h.y*u_p.y;
    float bokeh=exp(-dot(d,d)/(radius*radius));
    float flare=mfG(d.y,.008+.006*h.y)*mfG(d.x,.12+.10*u_p.y);
    c+=mfGel(i%4)*(bokeh*1.1+flare*.23)*(.4+.6*u_p.w);
  }
  return mfOut(c);
}`;

const JUBILEE = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=uv+mfDrift();
  float n=mfF(p*2.5);
  vec3 c=mfAir(p*.9,n)*(.8+.7*u_p.z);
  for(int i=0;i<9;i++) {
    float j=float(i),slope=(j-4.0)*(.15+.12*u_p.x)+.08*sin(mfO()+j*.9);
    float d=p.x-slope*(p.y+1.2);
    float w=(.018+.025*u_p.y)*(.8+.32*(p.y+.5));
    float ray=mfG(d,w)+.28*mfG(d,w*3.0);
    c+=mfGel(i%4)*ray*(.30+.65*u_p.w)*(.65+.3*n);
  }
  return mfOut(c);
}`;

const CLERESTORY = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=uv+mfDrift();
  float n=mfN(p*vec2(4.0,1.5)),m=mfN(p*(12.0+16.0*u_complexity));
  float x=p.x+u_p.x*.15*sin(p.y*2.8+mfO())+.06*n;
  float flutes=.5+.5*cos(x*(13.0+10.0*u_p.y)*(.78+.44*u_complexity)+.20*sin(mfO()));
  float fine=.5+.5*cos(x*(37.0+28.0*u_complexity)+n*2.0);
  vec3 c=mfAir(vec2(p.x*1.1,p.y*.55),n);
  c+=mfPaint(vec2(x*1.3,p.y*.65))*(.035+.65*pow(flutes,4.0))*(.7+.6*u_p.z);
  c+=mfGel(3)*pow(flutes,10.0)*(.07+.32*u_p.w)*(.65+.3*fine);
  return mfOut(c*(.94+.05*m));
}`;

const ORION = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=mfRot(uv,-.32)*(.8+.60*u_p.x)+mfDrift();
  float n=mfF(p*1.5),m=mfF(p*2.8+vec2(n*.55,n*.30));
  vec2 q=p+vec2(n,m)*(.13+.26*u_p.y);
  float f=mfF(q*(8.0+5.0*u_complexity));
  float density=exp(6.2*m+1.5*n);
  float cloud=density/(1.0+density);
  float lit=exp(3.4*n+2.3*f);
  vec3 c=mfAir(q*1.1,n)*(.3+.5*cloud);
  c+=mfGel(1)*cloud*cloud*(.045+.40*lit);
  c+=mfGel(2)*cloud*(.025+.25*exp(-3.0*n+1.7*f));
  vec3 blueLab=linearToOklab(mfGel(1));blueLab.yz=mfRot(blueLab.yz,.85);
  c+=mfGamut(blueLab)*pow(cloud,2.0)*exp(-2.0*n+f)*.22;
  c+=mfGel(3)*pow(cloud,3.0)*lit*(.11+.28*u_p.w)*(.6+.5*u_p.z);
  c*=.38+.75*exp(2.0*f);
  c+=mfGel(3)*mfStars(p,cloud)*(.90+1.0*u_p.w);
  return mfOut(c);
}`;

const TRICENTENNIAL = /* glsl */ `
vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=mfRot(uv,-.24)*(.8+.45*u_p.x)+mfDrift();
  float n=mfF(p*2.2);
  vec3 c=mfAir(p*.8,n)*1.1;
  for(int i=0;i<5;i++) {
    float j=float(i),phase=j*1.2566;
    float wave=.31*sin(p.x*(1.8+.5*u_p.x)+phase+.20*sin(mfO()))
       +.11*sin(p.x*4.4+phase*1.3)+n*.14*u_p.y;
    float d=p.y-wave-(j-2.0)*.17;
    float w=.045+.065*u_p.y;
    float body=mfG(d,w);
    float satin=.5+.5*cos(d/w*2.7+.20*mfN(p*(7.0+10.0*u_complexity)));
    vec3 gel=mix(mfGel(i%4),mfGel((i+1)%4),.12+.10*sin(p.x*1.4+phase));
    c+=gel*body*(.10+.85*satin)*(.65+.50*u_p.z);
    c+=mfGel(3)*mfG(d-w*.72,w*.14)*(.09+.25*u_p.w);
  }
  return mfOut(c);
}`;

type Sliders = readonly [string,string,string,string];
function rebuilt(id:number,slug:string,name:string,family:LookManifest['family'],
  composition:LookManifest['composition'],palette:number,sliders:Sliders,shader:string,
  tags:readonly string[]):LookManifest {
  return {
    id,slug,name,family,composition,version:2,channels:['E','W','O'],
    nativeRate:.028,nativeWinding:1,nativeOsc:1,breatheThreshold:0,boilThreshold:4,
    bitrateBoost:1.25,defaultPaletteId:palette,defaultFinishId:0,
    params:sliders.map((label,i)=>param(['scale','flow','body','light'][i]!,label,.15,1.55,
      [.80,.85,.90,.85][i]!,i<2)),
    fragmentSource:OPTICS+shader,provenance:BEAM_SHADER_PROVENANCE,
    tier:'supporter',featured:true,tags:[...tags,'atmosphere','multicolor','optical'],
  };
}

export const WAVE_REBUILD_MILESTONE_F_LOOKS: readonly LookManifest[] = Object.freeze([
  rebuilt(215,'sanctuary-chalice-glow','Sanctuary Chalice Glow','haze','field',80,
    ['Sanctuary scale','Velvet drift','Candle haze','Golden bloom'],SANCTUARY,['sacred','velvet','amber']),
  rebuilt(223,'good-friday-cross-light','Good Friday Cross Light','haze','field',80,
    ['Shaft crossing','Shaft softness','Plum atmosphere','Bronze light'],GOOD_FRIDAY,['good-friday','chiaroscuro']),
  rebuilt(224,'pentecost-wind-flames','Pentecost Wind Flames','current','field',86,
    ['Current scale','Wind turbulence','Flame softness','Radiant air'],PENTECOST,['pentecost','fire','wind']),
  rebuilt(251,'metatron-star-loom','Metatron Star Loom','pane','field',61,
    ['Plane motion','Prism breadth','Glass density','Refracted edge'],LOOM,['stage','architectural','prism']),
  rebuilt(253,'trinity-triquetra-rings','Trinity Triquetra Rings','current','field',83,
    ['Weave reach','Silk breadth','Satin body','Edge light'],TRINITY,['sacred','silk','weave']),
  rebuilt(258,'ember-galaxy-swirl','Ember Galaxy Swirl','haze','field',83,
    ['Nebula scale','Dust turbulence','Cloud depth','Ember starlight'],EMBER,['cosmic','nebula','dust']),
  rebuilt(272,'opal-leadlight-rings','Opal Leadlight Rings','material','field',71,
    ['Glass scale','Refraction','Opal softness','Pearl light'],OPAL,['glass','opalescent','caustic']),
  rebuilt(279,'festival-spark-curtain','Festival Spark Curtain','haze','columns',85,
    ['Curtain light','Bokeh depth','Magenta haze','Gold bloom'],FESTIVAL,['celebration','bokeh','anamorphic']),
  rebuilt(280,'jubilee-crown-burst','Jubilee Crown Burst','haze','field',61,
    ['Prism fan','Ray aperture','Atmosphere','Stage radiance'],JUBILEE,['celebration','stage','volumetric']),
  // These two historic slugs are intentionally retained from the live registry.
  rebuilt(282,'chromatic-arc-cathedral','Clerestory in Counterpoint','pane','columns',77,
    ['Counterpoint sway','Flute spacing','Glass body','Transmitted light'],CLERESTORY,['architectural','fluted-glass']),
  rebuilt(299,'nebula-prism-spiral','The Choir Beyond Orion','haze','field',91,
    ['Deep-field scale','Cloud turbulence','Emission depth','Starlight'],ORION,['cosmic','nebula','deep-field']),
  rebuilt(300,'tricentennial-crown','Tricentennial Crown','current','field',83,
    ['Aurora reach','Silk breadth','Prism body','Champagne edge'],TRICENTENNIAL,['signature','aurora','silk','celebration']),
]);
