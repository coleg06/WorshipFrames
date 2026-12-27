// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { DOLLY } from './dolly.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION } from './light-motion.js';

// A row of arches at successive depths. Reflect each arch about its
// own projected foot. The rough floor defocuses and breaks up the
// return increasingly far from the contact between arch and stage.
export const PORTAL = RADIANCE + LIGHT_MOTION + DOLLY + glsl`
  float profile(vec2 q) {
    vec2 d=vec2(abs(q.x)-0.533,q.y-0.341);
    return length(max(vec2(0.0),d))+min(0.0,max(d.x,d.y))-0.133;
  }
  // One bay of floor, shared by all the archways. Match the grain
  // and its slope as the dolly crosses the boundary of a bay.
  float scuff(vec2 xz,vec2 seed,vec2 density){
    float k=smoothstep(0.087,0.913,xz.y);
    vec2 weights=normalize(vec2(1.0-k,k));
    vec2 p=xz*density+seed;
    return dot(weights,vec2(brush(p),brush(p-vec2(0.0,density.y))));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_outputRes.x/u_outputRes.y;
    float phase=lightPhase();
    float travel=min(1.17,lightTravel(1.071));
    float tilt=swingAt(u_seed.w,phase,travel);
    float cue=swingAt(0.671+u_seed.y,phase,travel);
    float bank=swingAt(u_seed.x+1.31,2.0*phase,travel);
    float scale=clamp(pow(aspect/1.77,0.521),0.491,1.513);
    float py=0.037*tilt-0.031;
    vec2 p=((fn-0.5)*vec2(aspect,1.0)-vec2(0.067*cue*scale,py))/scale;
    float px=opticalPixel()/scale;
    float key=0.137+1.41*u_p.y;
    float foot=0.257+0.021*bank;
    float pitch=0.941-0.347*u_p.x;
    float stepZ=dolly(0.377,0.0621);
    float along=foot/max(0.021,-p.y);
    vec3 cloud=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(cloud,vec3(2.917,1.731,0.937)));
    vec2 floorPoint=vec2(p.x*along,fract(along/pitch+stepZ));
    float slope=along*px*along/(foot*pitch);
    float clarity=1.0-smoothstep(0.017,0.077,slope);
    float rough=scuff(floorPoint,u_seed.xw,vec2(13.71,17.391));
    float grain=scuff(floorPoint,u_seed.zy,vec2(29.21,59.317));
    float polish=0.63*rough+0.837*grain*(1.0-smoothstep(0.0067,0.021,slope));
    float gleam=clarity*polish;
    vec3 nearTint=gel(u_pal[1]),farTint=gel(u_pal[2]),core=gel(u_pal[3]);
    float floorView=smoothstep(-0.001,0.047,-p.y);
    float dawn=spot(p*vec2(4.73,7.131));
    vec3 c=nearTint*(0.002+0.014*air)+farTint*dawn*air*0.044;
    c*=1.0-0.63*floorView;
    float hot=0.0;
    for(int i=15;i>=0;i--){
      float z=(float(i)-stepZ)*pitch;
      float farFade=smoothstep(0.117,0.271,z)*(1.0-smoothstep(8.0,14.97,z/pitch));
      if(farFade==0.0)continue;
      float aa=z*px;
      float y=p.y*z+foot;
      float mirror=smoothstep(-aa,aa,-y);
      float distortion=min(1.0,max(0.0,-y)*3.39);
      float blur=length(vec2(aa,(0.053-0.018*clarity)*distortion));
      vec2 q=vec2(p.x*z,abs(y)-foot);
      q.x+=0.0083*distortion*gleam;
      q.y+=0.013*distortion*(gleam+0.21*rough*clarity);
      float d=profile(q);
      // Compress the apparent depth of the jamb at very close range.
      float back=profile(q*(1.0+0.067/length(vec2(z,0.47))));
      float inner=back-d;
      float width=0.022+0.024*u_complexity;
      float face=1.0-smoothstep(width-blur,width+blur,abs(d));
      float deep=1.0-smoothstep(0.0,0.023+blur,min(d,back)-width);
      float cover=smoothstep(-width-blur,-width+blur,max(d,back))*deep;
      float bulb=strip(d+0.79*width,0.0061,blur);
      float returnLight=strip(back+width,0.0023,blur);
      float side=0.5+0.5*clamp(q.x/0.67,-1.0,1.0);
      float angle=1.77*z+0.79*sin(1.93*z)+u_seed.x+0.73*cue;
      float match=0.53+0.49*sin(angle+0.79*side);
      float track=0.65*q.y+0.29*q.x;
      float chase=sin(2.31*track+1.391*z-0.931*tilt);
      float lit=0.071+0.963*bell(2.417*chase);
      float hit=bell(11.9*chase);
      float inlay=bell((d-0.51*width)/width)*smoothstep(0.31,0.49,q.y);
      float haze=bell((d+width)*6.17);
      float reach=bell((d+width)*23.317);
      float veil=(0.063*haze+0.119*reach)*exp(-0.117*z);
      vec3 tint=mix(nearTint,farTint,smoothstep(0.093,0.921,match));
      vec3 hotLight=mix(tint,core,0.371+0.419*lit);
      vec3 metal=tint*(0.006+0.017*lit);
      float fold=clamp((d+width)/max(0.0017,2.0*width),0.0,1.0);
      float machined=0.039+0.73*bell((fold-0.43)*3.91)+0.49*bell((fold-0.937)*17.0);
      metal+=hotLight*machined*face*(0.073+0.23*hit+0.123*inlay);
      float depth=clamp((-d-width)/max(0.001,inner),0.0,1.0);
      float sheen=bell((depth-0.391-0.219*chase)*5.73);
      float reflected=0.019+0.157*sheen+0.031*depth;
      metal+=tint*reflected*(0.41+0.91*lit)*smoothstep(0.001,0.027,inner)*(1.0-face);
      float edge=bulb*(0.417+2.71*lit+1.191*hit)+0.143*returnLight;
      float fog=exp(-0.267*z)*farFade;
      float stone=0.473+0.37*tanh(1.37*gleam);
      float reflection=mix(1.0,stone*exp(-1.33*distortion),mirror);
      float airLight=1.0-0.93*smoothstep(-0.073,0.19,-y);
      float grounded=spot(vec2((abs(q.x)-0.643)*8.71,y*29.31))*floorView;
      float glint=bell((d+width*0.81)*39.0)*hit*hit;
      float exposure=key*fog*reflection;
      float transmission=1.0-0.957*cover*farFade*(1.0-0.47*distortion);
      c*=transmission;
      c+=exposure*(edge*hotLight+metal*cover+0.611*glint*core);
      c+=key*tint*fog*(veil*airLight*(0.37+1.07*lit)*air
          +0.107*grounded*(0.47+lit)*exp2(1.61*gleam));
      hot*=transmission;
      hot=max(hot,exposure*(bulb*lit+0.097*returnLight));
    }
    float stop=0.139+1.174*smoothstep(0.091,0.717,hot);
    float level=max(luma709(c),0.263*peak3(c))/stop;
    return u_pal[0]*0.193+c*inversesqrt(1.0+level*level);
  }
`;
