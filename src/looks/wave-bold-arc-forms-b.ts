// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { TRACERY } from './tracery.js';
import { RIGGING } from './rigging.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// The graphic studies share a low-key backdrop and a profiled edge.
// Each motif lays out its own geometry, material and moving key light.
const MATERIAL = RADIANCE + LIGHT_RESPONSE + glsl`
  float moment(){return u_theta*u_osc;}
  float pxSize(){return 0.81/u_resolution.y;}
  float sizeScale(){return u_p.x*(0.73+0.54*u_complexity);}
  vec3 ground(vec2 p){
    vec2 m=orbit(moment());
    vec2 q=turn(0.46)*(p+0.11*m);
    float fog=brush(q*vec2(2.93,4.1)+u_seed.xy+0.268*m);
    float sweep=bell((q.x+0.52*sin(moment()))*1.91);
    vec3 color=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.49*sin(3.14*q.x+0.36*fog));
    return u_pal[0]+color*(0.013+0.048*sweep)*exp2(2.3*fog);
  }
  float core(float d,float w){
    float px=pxSize();
    return (1.0-smoothstep(w-px,w+px,abs(d)))*min(1.0,w/px);
  }
  vec3 lacquer(vec3 c,float d,float width,vec3 tint,float key){
    float w=width*u_p.y;
    float roll=bell((d/w+0.38)*1.4);
    float rim=bell((d-w*0.89)/(0.0019+pxSize()))*0.0024/(0.0024+pxSize());
    c*=1.0-0.83*exp(-abs(d+0.88*w)*43.0);
    vec3 stripe=tint*(0.072+0.33*roll)*(0.47+0.89*key);
    stripe+=gel(u_pal[3])*key*bell((d/w+0.46)*5.78)*0.21;
    c=mix(c,stripe,core(d,w));
    c+=tint*key*exp(-abs(d)*23.0)*0.18;
    c+=gel(u_pal[3])*rim*key*0.73;
    return c;
  }
  vec3 finishStage(vec3 c,vec2 fn){
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

const BRAID = MATERIAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    vec3 c=ground(p);
    vec2 q=turn(-0.21)*p;
    float u=q.x*sizeScale()*1.84+t+0.23*u_seed.y;
    float spine=q.y+0.116*cos(q.x*2.35-t);
    for(int i=0;i<3;i++){
      float k=float(i);
      float a=u+2.0944*k;
      float d=spine-0.183*sin(a);
      float z=0.5+0.5*cos(a);
      float width=0.009+0.034*z;
      vec3 ink=gel(u_pal[1+i]);
      float key=bell((q.x-0.58*sin(1.37*k-t))*2.93);
      c+=ink*bell((d+0.17)*4.17)*0.13*z;
      c=lacquer(c,d,width,ink,0.17+0.69*key);
      float filament=core(d+0.068*u_p.y,0.0017);
      c+=ink*(0.44+z*0.96)*filament;
    }
    c+=gel(u_pal[2])*spot((p-vec2(0.73,0.39))*2.47)*0.23;
    return finishStage(c,fn);
  }
`;

const SHARDS = MATERIAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    vec2 m=orbit(t);
    vec3 c=ground(p);
    for(int i=0;i<9;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k,u_seed.z));
      float side=i%2==0?1.0:-1.0;
      vec2 v=p-vec2((0.21+0.29*h.x)*side*u_resolution.x/u_resolution.y,h.y-0.5);
      vec2 q=turn(0.53+0.26*sin(1.74*k+t)+side*0.31)*(v-0.086*m);
      q.y+=0.36*sin(k+t);
      float width=(0.23+0.19*h.x)/sizeScale()*u_p.y;
      float axis=q.x+q.y*(0.136+0.24*h.y);
      float d=max(max(-q.x-width,axis-width),abs(q.y)-0.52);
      float mask=1.0-smoothstep(-pxSize(),pxSize(),d);
      float edge=exp(-abs(d)*89.6);
      float edgeX=q.x+0.096*q.y;
      float ridge=bell(edgeX*27.6);
      float light=bell((q.y-0.41*sin(t+0.71*k))*4.07);
      vec3 tint=gel(u_pal[1+i%2]);
      vec3 shard=tint*(0.018+0.19*light+0.19*ridge);
      shard+=gel(u_pal[3])*0.51*light*smoothstep(-pxSize(),pxSize(),edgeX);
      shard+=gel(u_pal[3])*core(edgeX,0.0019)*(0.13+0.76*light);
      c=mix(c,shard,mask*0.76);
      c+=mix(tint,gel(u_pal[3]),0.52)*edge*(0.023+0.38*light);
      c+=tint*exp(-abs(d)*27.61)*light*0.19;
      c+=gel(u_pal[3])*core(d-0.008,0.0017)*light*0.77;
    }
    return finishStage(c,fn);
  }
`;

const CASCADE = MATERIAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    vec2 q=turn(0.71)*p;
    vec3 c=ground(p);
    for(int i=0;i<8;i++){
      float k=float(i);
      float height=(k-3.5)*0.42/sizeScale();
      vec2 v=q-vec2(0.19*sin(t+0.61*k),height-0.82);
      float d=length(v)-0.806;
      float light=bell((q.x-0.52*sin(t+0.84*k))*2.91);
      vec3 color=dye(gel(u_pal[1]),gel(u_pal[2]),0.5+0.42*sin(k*0.48+t));
      c=lacquer(c,d,0.149/sizeScale(),color,0.34+0.72*light);
      c+=color*core(d-0.186/sizeScale(),0.0023)*0.89*light;
    }
    return finishStage(c,fn);
  }
`;

const LATTICE = MATERIAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    vec2 q=turn(0.058*sin(t))*(p+0.057*orbit(t));
    q.x*=1.24;
    vec2 uvGrid=turn(PI/4.0)*q*sizeScale();
    vec2 grid=floor(uvGrid);
    vec2 st=fract(uvGrid)-0.5;
    float d=(0.5-max(abs(st.x),abs(st.y)))/sizeScale();
    float r=length(st);
    float h=hash12(grid+u_seed.xy);
    float phase=sin(t+1.42*grid.x+0.61*grid.y);
    float key=bell((p.x+p.y*0.71+0.39*cos(t))*2.71);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),h);
    float bevel=bell((d-0.016)*138.2);
    float face=st.x>st.y ? st.x : -st.y;
    vec3 c=ground(p)+tint*(0.041+0.149*key)*(1.0+0.84*face);
    c*=0.38+0.62*smoothstep(0.0,0.031,d);
    c+=tint*(0.17+0.78*key)*exp(-abs(d-0.039)*67.3)*(0.48+0.47*phase);
    c+=gel(u_pal[3])*bevel*key*(0.36+0.34*phase);
    c+=gel(u_pal[3])*core(d-0.049*u_p.y,0.00142)*0.44*key;
    c+=tint*bell(r*4.92)*key*0.17;
    return finishStage(c,fn);
  }
`;

const TRUSS = MATERIAL + RIGGING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    // A dolly move just below the rig. Its plane recedes to the right.
    vec2 q=turn(-0.42-0.025*sin(t))*(p+vec2(0.062,0.028)*orbit(t));
    float depth=exp2(clamp(q.x*0.264,-0.65,0.72));
    q=vec2(q.x*sqrt(depth),q.y*depth);
    float pitch=1.97/sizeScale();
    float lane=floor(q.y/pitch);
    float y=q.y-(lane+0.5)*pitch;
    float h=0.066;
    float aa=pxSize()*depth;
    float x=q.x+0.097*lane;
    float focus=0.38+0.62*bell((q.x-0.68*sin(t+lane))*1.68);
    float haze=billow(p*3.5+u_seed.xz+0.41*orbit(t));
    float smoke=exp2(1.87*haze);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    vec3 c=ground(p)*0.36;
    float spill=exp(-abs(abs(y)-h)*9.31)*(1.0-smoothstep(0.36*pitch,0.5*pitch,abs(y)));
    vec3 glow=mix(a,b,smoothstep(-0.045,0.045,y));
    c+=glow*spill*smoke*(0.027+0.095*focus);
    c=rig(c,vec2(x,y),h,u_p.y*0.011,1.0,aa,a,b,focus);
    vec3 glints=vec3(0);
    for(int i=0;i<2;i++){
      float side=i==0?-1.0:1.0;
      float reachY=side*y-h-0.045;
      float spacing=0.298;
      float tilt=side*(0.42*sin(t+lane*1.1)+0.21);
      float loc=x/spacing+0.5*float(i);
      float base=floor(loc+0.5);
      vec3 lamp=i==0?a:b;
      float fade=1.0-smoothstep(0.26*pitch,0.49*pitch,abs(y));
      float level=0.57+0.44*sin(t+base*1.61+lane);
      vec2 v=vec2((loc-base)*spacing,reachY);
      // Let the shaft cross into the next bay without clipping it there.
      float off=floor(loc-tilt*reachY/spacing+0.5);
      float power=0.57+0.44*sin(t+off*1.61+lane);
      vec2 beam=vec2((loc-off)*spacing,reachY);
      float aperture=1.0-smoothstep(0.34,0.5,abs(beam.x-tilt*beam.y)/spacing);
      c+=lamp*shaft(beam,tilt,0.134,3.87)*power*smoke*fade*aperture*0.96;
      c=fixture(c,v,aa,lamp,u_pal[3],level*fade*(1.0-smoothstep(0.36,0.50,abs(loc-base))));
      glints+=lensCore(v,aa,lamp,level)*fade*0.86;
    }
    return finishStage(c*1.4,fn)+glints;
  }
`;

const BAUHAUS = MATERIAL + glsl`
  // Quarter turns of enamel inlaid in a grid of individually printed
  // panels. The curve centres meet at every seam, even on flipped tiles.
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    float scale=0.585*sizeScale();
    float a=0.056*sin(t);
    vec2 q=turn(a)*(p+vec2(0.084,0.057)*orbit(t))*scale;
    vec2 cell=floor(q);
    vec2 v=fract(q);
    vec2 seed=hash22(cell+u_seed.xy);
    vec2 tile=abs(v-0.5);
    float side=max(tile.x,tile.y);
    float edge=0.5-side;
    vec2 slope=normalize(vec2(0.46,-0.89));
    vec2 offset=slope*0.044;
    if(seed.x<0.5){v.x=1.0-v.x;offset.x=-offset.x;}
    vec2 origin=v.x+v.y<1.0?v:v-1.0;
    float d=length(origin)-0.5;
    float aa=pxSize()*scale;
    float width=u_p.y*(0.139+0.022*sin(t+q.x+q.y));
    float pulse=bell((p.x-0.63*p.y-0.75*sin(t+0.5))*1.91);
    float rag=grainField(p,412.0)+0.45*grainField(p,233.0);
    float rough=brush(p*43.7+u_seed.zy);
    float sweep=0.57+0.76*pulse+0.14*rough;
    vec3 aInk=gel(u_pal[1]),bInk=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=u_pal[0]+mix(aInk,gold,0.087*seed.x)*(0.057+0.082*seed.y);
    c*=0.48+0.56*smoothstep(-0.092,0.14,d);
    float lower=length(origin-offset)-0.5;
    float shadow=1.0-smoothstep(-0.036,0.094,abs(lower)-width);
    c*=1.0-0.77*shadow;
    // The narrow foil line belongs to the recessed paper.
    float foil=bell((d+0.262)/(aa+0.006));
    c+=mix(gold,vec3(1.0),0.17)*foil*(0.14+0.51*pulse);
    vec3 ink=seed.y<0.33?bInk:(seed.y<0.70?aInk:gold);
    float edgeD=abs(d)-width;
    float cover=1.0-smoothstep(-aa,aa,edgeD);
    float facing=sign(d)*dot(origin/max(0.001,length(origin)),-offset/0.044);
    float bevel=bell((edgeD+0.014)/(aa+0.014));
    float ridge=bell((edgeD+0.002)/(aa+0.004));
    float glint=0.5+0.5*sin(16.0*length(p)+t);
    vec3 face=ink*(0.35+0.084*seed.x+0.035*cos(15.6*d));
    face*=1.0+bevel*facing*0.68;
    face+=gold*(0.32+0.17*glint)*ridge*max(0.0,facing);
    c=mix(c,face,cover);
    c*=sweep*(1.0+0.23*rag);
    float rim=tile.x>tile.y?sign(fract(q.x)-0.5):-sign(fract(q.y)-0.5);
    c*=1.0-0.86*bell(edge/(0.004+aa));
    c+=gold*bell((edge-0.007)/(0.002+aa))*max(0.0,rim)*0.074*sweep;
    return finishStage(c,fn);
  }
`;

const VORTEX = MATERIAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    vec2 origin=vec2(0.35*u_resolution.x/u_resolution.y,-0.19)+0.051*orbit(t);
    vec2 q=p-origin;
    q.x*=0.83;
    float r=length(q);
    float a=atan(q.y,q.x+0.000019);
    float air=brush(p*3.12+0.37*orbit(t)+u_seed.wy);
    float phase=a*3.0+r*sizeScale()*4.12-t+0.51*air;
    float fold=0.5+0.5*sin(phase);
    float braid=0.5+0.5*sin(phase+0.94+0.71*cos(a*2.0+t));
    float fine=bell((fold-0.86)*23.87);
    float edge=bell((braid-0.056)*27.3);
    float spec=bell((cos(a+0.34)-0.17*sin(t))*1.86);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),0.5-0.49*sin(a-t));
    vec3 c=ground(p)*0.71;
    float fade=smoothstep(0.024,0.19,r);
    float shadow=1.0-0.74*braid;
    c+=tint*(pow(fold,2.13)*shadow*0.47+0.29*fine+0.19*edge)*u_p.y*fade;
    c+=gel(u_pal[3])*spec*(0.54*edge+0.23*fold*fold)*fade;
    c+=gel(u_pal[3])*bell((fold-0.69)*117.0)*(0.11+0.61*spec)*fade;
    return finishStage(c,fn);
  }
`;

const STAINED = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float pitch=1.91/(u_p.x*(0.87+0.26*u_complexity));
    vec2 q=p-0.047*orbit(t);
    float x=q.x/pitch;
    float tile=floor(x+0.5);
    vec2 v=vec2(fract(x+0.5)-0.5,q.y/pitch+0.24);
    float arch=sgArch(v,0.47,0.43);
    float d=abs(arch);
    float inner=abs(sgArch(v,0.39,0.43));
    float rib=abs(abs(v.x)-0.177);
    float crown=abs(length(v-vec2(0,0.27))-0.174);
    float knot=abs(length(v-vec2(0,0.27))-0.121);
    float border=min(inner,d);
    if(arch<0.0){
      border=min(border,min(crown,knot));
      if(v.y<0.27)border=min(border,rib);
    }else{
      float masonry=min(abs(fract(v.y*3.0+0.5)-0.5)/3.0,
                         min(0.5-abs(v.x),abs(abs(v.x)-0.177)));
      border=min(border,masonry);
    }
    float id=6.31*tile+2.71*step(0.177,abs(v.x));
    if(arch>0.0)id+=floor(3.0*v.y);
    else if(v.y>0.27)id=6.31*tile;
    vec3 c=sgGlass(q,border*pitch,0.007*u_p.y,id,0.71);
    c+=sgAir(p)+sgDust(p,0.52);
    c+=gel(u_pal[3])*exp(-abs(crown)*18.19)*0.16;
    return exposeLight(c*diffuseKey(fn),fn);
  }
`;

const CHEVRONS = MATERIAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=moment();
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.39)*(p+0.047*orbit(t));
    float wave=abs(fract(q.x*0.51*sizeScale()+0.082*sin(t))-0.5);
    float wave2=abs(fract(q.x*0.63*sizeScale()-0.116*sin(t))-0.5);
    float y=q.y+(wave*0.53+0.26*wave2)/sizeScale();
    float glow=bell((q.x-0.61*sin(t))*2.26);
    float air=brush(p*vec2(2.53,3.19)+u_seed.wy+0.46*orbit(t));
    float pitch=0.57/sizeScale();
    float tile=floor(y/pitch);
    float height=fract(y/pitch);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 color=dye(a,b,0.5+0.49*sin(0.61*tile+0.91*q.x+t));
    vec3 c=ground(p)+color*(0.053+0.27*height*height);
    float edge=core((height-0.959)*pitch,0.0036*u_p.y);
    c+=gold*edge*(0.11+0.67*glow);
    c+=color*exp(-abs(height-0.78)*12.3)*glow*0.39;
    c*=exp2(0.72*air);
    return finishStage(c,fn);
  }
`;

const PLANES = MATERIAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=moment();
    vec3 c=ground(p);
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0;
      float seed=hash12(vec2(k,u_seed.z));
      vec2 q=turn(0.26+0.68*seed)*(p+0.12*(1.0+z)*orbit(t+1.83*k));
      float h=q.y+(k-3.0)*0.75/sizeScale();
      float d=h-0.27*q.x;
      float light=bell((q.x+0.31*sin(t+1.24*k))*2.31);
      float width=0.133*u_p.y;
      vec3 tint=gel(u_pal[1+i%2]);
      float mask=1.0-smoothstep(width-pxSize(),width+pxSize(),abs(d));
      float key=bell((d-0.037)*7.41)*light;
      vec3 facet=tint*(0.051+0.37*key);
      c=mix(c,facet,0.79*mask);
      c+=tint*exp(-abs(d-width)*34.21)*light*0.51;
      c+=gel(u_pal[3])*core(d-width,0.0021)*(0.14+1.12*light);
      c*=1.0-0.43*bell((d+width)*47.41);
    }
    return finishStage(c,fn);
  }
`;

function stageLook(
  id: number, slug: string, name: string, motif: string, defaultPaletteId: number, scale: number,
  tags: readonly string[],
): LookManifest {
  return {
    id, slug, name, family: 'form', version: 2, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1, breatheThreshold: 0.25, boilThreshold: 1.8,
    bitrateBoost: 1.1, defaultPaletteId, defaultFinishId: 0, tier: 'supporter',
    params: [
      param('scale', 'Repeats per short side', scale * 0.8, scale * 1.25, scale, true),
      param('weight', 'Stroke weight', 0.85, 1.03, 1, true),
    ],
    fragmentSource: motif, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['geometry', 'multicolor', 'ultrawide', ...tags],
  };
}

export const WAVE_BOLD_ARC_B_LOOKS: readonly LookManifest[] = Object.freeze([
  stageLook(131, 'braided-helix-ribbons', 'Braided Helix Ribbons', BRAID, 61, 2.7, ['ribbon', 'braid']),
  stageLook(132, 'prism-shard-cascade', 'Prism Shard Cascade', SHARDS, 66, 3.6, ['facets', 'prism']),
  stageLook(133, 'kinetic-arc-cascade', 'Kinetic Arc Cascade', CASCADE, 63, 3.2, ['arc', 'fan']),
  stageLook(134, 'diamond-lattice-pulse', 'Diamond Lattice Pulse', LATTICE, 65, 2.9, ['lattice', 'diamond']),
  stageLook(135, 'dual-hue-stage-trusses', 'Dual-Hue Stage Trusses', TRUSS, 62, 2.8, ['truss', 'architectural']),
  stageLook(136, 'interlocking-bauhaus-curves', 'Interlocking Bauhaus Curves', BAUHAUS, 72, 3.0, ['curve', 'tile']),
  stageLook(137, 'chromatic-ribbon-vortex', 'Chromatic Ribbon Vortex', VORTEX, 68, 3.9, ['ribbon', 'spiral']),
  stageLook(138, 'vaulted-stained-arcs', 'Vaulted Stained Arcs', STAINED, 69, 3.4, ['vault', 'stained-glass']),
  stageLook(139, 'chevron-wave-interference', 'Chevron Wave Interference', CHEVRONS, 67, 2.8, ['chevron', 'wave']),
  stageLook(140, 'parallax-light-planes', 'Parallax Light Planes', PLANES, 70, 3.0, ['parallax', 'planes']),
]);
