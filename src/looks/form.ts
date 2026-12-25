// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { STARS } from './cosmos.js';

// Brushed metal and a thin filament follow nested eccentric curves. The
// travelling reflection runs along the actual tangent of each arc.
const ARC_SOURCE = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float aspect=u_resolution.x/u_resolution.y;
    float haze=stream(p*vec2(3.51,4.46)+u_seed.zy,vec2(0.64,0.42),drift()+0.21);
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),edge=gel(u_pal[3]);
    vec3 c=u_pal[0]+cool*(0.052+0.146*u_p.z*exp2(2.23*haze));
    float px=0.8/u_resolution.y;
    float count=floor(u_p.x+0.5);
    for(int i=0;i<5;i++){
      if(float(i)>=count)break;
      float k=float(i);
      float side=i%2==0?-1.0:1.0;
      vec2 pivot=side*vec2(0.203*aspect,0.76+0.078*k);
      vec2 q=p-pivot+vec2(0.102*sin(t+0.826*k),0.027*cos(t+1.47*k))+0.049*m;
      float r=length(q);
      vec2 n=q/max(0.001,r);
      float d=r-(0.541+0.028*k);
      float thick=u_p.y*(0.95+0.34*sin(k*2.5+u_seed.x));
      float light=dot(n,vec2(cos(t+0.28*k),sin(t+0.28*k)));
      float pool=bell(2.46*(n.x-0.55*sin(t+0.73*k)));
      float radial=1.0-smoothstep(thick-px,thick+px,abs(d));
      float rim=bell((d-thick)/(0.002+px))*0.0024/(0.002+px);
      float wire=bell((d-thick*1.62)/(0.0009+px))*0.0017/(0.001+px);
      float band=smoothstep(-thick,thick,d);
      float grain=brush(vec2(d*244.0,n.x*6.7)+u_seed.wy);
      vec3 alloy=mix(cool,warm,0.26+0.65*pool);
      c*=1.0-0.82*exp(-28.0*abs(d+thick));
      c=mix(c,alloy*(0.039+0.32*band*band*pool)*(1.0+0.15*grain),radial);
      c+=edge*(0.12+u_p.w*pool*pool)*(rim+0.39*wire*u_complexity);
      c+=warm*u_p.w*exp(-abs(d-thick)*22.4)*pool*0.41;
      c+=edge*bell(d*36.7)*pow(max(0.0,light),34.0)*u_p.w*0.47;
    }
    c+=stars(p-0.062*m,22.6,2.5,t,0.29*u_complexity,0.72,edge);
    return balanceGel(c,warm,fn)*diffuseKey(fn);
  }
`;

// Repeated pointed arches in one-point perspective. Distances are in
// masonry space so the mouldings, imposts and bases foreshorten together.
const NAVE_SOURCE = STARS + glsl`
  float lancet(vec2 p,float rise,float halfSpan) {
    return length(vec2(abs(p.x)+0.51*halfSpan,max(0.0,p.y-rise)))-1.51*halfSpan;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float px=0.81/u_resolution.y;
    float seed=sin(u_seed.z);
    p.y+=0.072;
    p.x-=0.046*m.x;
    vec3 stone=gel(u_pal[1]),honey=gel(u_pal[2]),key=gel(u_pal[3]);
    float mist=stream(p*vec2(2.93,4.81)+u_seed.xy,vec2(1.36,0.13),drift()+0.31);
    float dusk=exp2(mist*1.9);
    float sweep=0.41+0.42*sin(t+0.26*seed);
    float shaft=p.x-p.y*0.76+0.11+0.21*sin(t);
    float sun=bell(shaft*2.04/u_p.y);
    float beam=brush(vec2(shaft*(12.6+12.0*u_complexity)+0.41*m.x,seed))+0.29*brush(vec2(shaft*74.2,u_seed.z));
    float rays=(0.29+sun)*exp2(1.91*beam)*smoothstep(-0.32,0.72,p.y);
    float flood=spot(p*vec2(2.41,1.65));
    vec3 c=u_pal[0]+stone*(0.063+0.172*flood);
    c+=honey*flood*(0.082+0.169*u_p.w*dusk);
    // Three very distant lancet windows.
    for(int i=-1;i<=1;i++){
      vec2 q=p-vec2(0.069*float(i),0.0);
      float cut=max(lancet(q,0.109-0.037*abs(float(i)),0.021),-q.y-0.012);
      float glass=1.0-smoothstep(-px,px,cut);
      float bars=bell(q.x/(0.0011+px))+bell((q.y-0.014)/(0.0013+px));
      c+=key*u_p.w*(1.52*glass*max(0.19,1.0-0.59*bars)+0.28*exp(-abs(cut)*31.0));
    }
    // The floor extends beneath the masonry. Perspective compresses the
    // reflected window light and the paving toward the far wall.
    float z=max(0.037,-p.y);
    vec2 ground=vec2(p.x*0.864,0.71)/z;
    float light=bell((p.x+0.052*sin(t))*5.6);
    float paving=brush(ground*vec2(2.61,7.03))+0.41*brush(ground*vec2(7.32,19.9));
    float reflected=0.0;
    for(int i=-1;i<=1;i++){
      float x=p.x-0.07*float(i)+0.017*paving;
      reflected+=bell(x*41.6);
    }
    float crossLight=0.5+0.5*cos((ground.y+ground.x*0.67)*3.9);
    float side=bell((abs(ground.x)-1.64)*2.84);
    vec3 floorColor=stone*0.018+honey*(0.025+0.11*light)*exp2(1.29*paving);
    floorColor+=key*reflected*u_p.w*exp2(paving*1.84)*0.56*bell(z*4.61);
    floorColor+=honey*side*crossLight*0.31*exp2(paving);
    vec2 joint=abs(fract(ground*vec2(0.76,0.35))-0.5);
    floorColor*=0.63+0.37*smoothstep(0.0,0.012+0.82*px/z,min(joint.x,joint.y));
    c=mix(c,floorColor,1.0-smoothstep(-0.086,-0.027,p.y));
    for(int i=7;i>=0;i--){
      float k=float(i);
      float depth=1.0+u_p.x*k*1.46;
      float scale=1.34/depth;
      vec2 q=p/scale;
      q.x+=0.044*m.x;
      float d=lancet(q,0.098,0.561);
      float a=px/scale;
      float base=-0.278;
      float y=q.y-base;
      float cap=(1.0-smoothstep(0.018,0.023+a,abs(q.y-0.099)))+1.0-smoothstep(0.038,0.047+a,y);
      float body=max(abs(d-0.064)-0.075-0.016*cap,-y);
      float cut=1.0-smoothstep(-a,a,body);
      float foot=spot(vec2(6.31*(abs(q.x)-0.62),24.0*y));
      c*=1.0-0.92*foot;
      float side=q.x>0.0?1.0:-1.0;
      float light=0.11+0.9*bell((d+0.008)*18.0);
      light+=0.46*bell((d-0.098)*37.2);
      float flute=0.68+0.29*cos(d*159.0)+0.19*sin(d*274.0);
      flute=mix(0.76,flute,smoothstep(0.0,0.06,y)*smoothstep(0.0,0.024,abs(q.y-0.1)));
      float seam=bell((abs(q.y-0.1)-0.021)/(0.002+a))+bell((y-0.031)/(0.002+a));
      float sunSide=0.19+0.58*(0.5+0.5*side*cos(t+0.53*k));
      float texture=brush(q*vec2(31.7,16.2)+k);
      vec3 rib=stone*(0.006+0.053*texture*texture)+honey*light*flute*(0.031+0.19*sunSide);
      rib+=key*(0.028*cap+0.065*seam)*light*sunSide;
      float rim=bell((d+0.007)/(0.004+a))*smoothstep(-a,a,y);
      rib+=key*rim*sunSide*(0.16+u_p.w*0.63);
      c=mix(c,rib+stone*(0.032*k),cut);
      c+=honey*exp(-42.0*abs(d))*smoothstep(-a,a,y)*sunSide*0.077;
    }
    c+=mix(honey,key,0.76)*rays*dusk*u_p.z*(0.073+0.175*sweep);
    c+=stars(p-0.041*m,24.0,6.0,t,u_complexity*0.39,0.73,key)*(0.48+sun);
    float open=diffuseKey(fn);
    float portrait=0.79+0.21*smoothstep(0.59,1.38,u_resolution.x/u_resolution.y);
    c=balanceGel(c*open*portrait,honey,fn);
    // Compress the broad sunlit stone more than the window highlights.
    float illumination=luma709(c);
    return c*(0.19+0.81/(1.0+2.76*illumination));
  }
`;

export const FORM_LOOKS: readonly LookManifest[] = [
  {
    id: 11,
    slug: 'arc',
    name: 'Arc',
    family: 'form',
    version: 2,
    composition: 'field',
    channels: ['W', 'E'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 2,
    defaultFinishId: 0,
    params: [
      param('arcCount', 'Arc count', 3, 5, 4, true, { integer: true }),
      param('thickness', 'Thickness', 0.02, 0.08, 0.04, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('glow', 'Glow', 0, 1, 0.5, false),
    ],
    fragmentSource: ARC_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['geometry', 'architectural', 'christmas', 'ultrawide'],
  },
  {
    id: 12,
    slug: 'nave',
    name: 'Nave',
    family: 'form',
    version: 2,
    composition: 'columns',
    channels: ['W', 'E'],
    nativeRate: 0.1,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.25,
    boilThreshold: 1.8,
    bitrateBoost: 1.1,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('spacing', 'Column spacing', 0.3, 0.8, 0.5, true),
      param('sweepWidth', 'Sweep width', 0.25, 1.0, 0.5, true),
      param('haze', 'Haze', 0, 1, 0.5, false),
      param('backLight', 'Back light', 0, 1, 0.5, false),
    ],
    fragmentSource: NAVE_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['architectural', 'columns', 'ultrawide', 'warm'],
  },
];
