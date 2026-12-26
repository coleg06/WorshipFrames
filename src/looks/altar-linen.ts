// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';

const LOOM = LIGHT_MOTION + glsl`
  vec2 loomGate() {
    float a=u_outputRes.x/u_outputRes.y;
    return vec2(a,1.0)*min(940.0,1672.0/a);
  }
  vec2 clothPoint(vec2 fn,vec2 size) {
    float edge=1.0-smoothstep(871.0,1609.0,size.x);
    vec2 center=vec2(836.0+399.0*edge,470.0);
    center.x=min(1672.0-size.x*0.5,center.x);
    return center+size*(fn-0.5)*vec2(1,-1);
  }
`;

// A window and a warm practical lamp graze the weave at different
// angles. Only the illumination changes. The cloth is at rest.
export const THREAD_LIGHT = LOOM + RADIANCE + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=clothPoint(fn,loomGate())/940.0;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float flame=0.57+0.21*swingAt(0.31,3.0*t,travel)+0.093*swingAt(1.71,11.0*t,travel)
              +0.103*swingAt(2.91+0.111*u_seed.z,17.0*t,travel);
    float wash=carry(p*vec2(2.93,2.13)+u_seed.xz,vec2(-3.11,0.73),0.291);
    float edge=carry(p*vec2(7.11,6.41)+0.47*wash+u_seed.wy,vec2(-5.93,1.61),0.413);
    float cool=smoothstep(-0.539,0.613,wash+0.279*edge);
    float slant=p.x+0.53*p.y;
    float key=bell((slant-1.217-0.713*swingAt(0.743,t,travel))*3.19);
    return vec3(flame,cool,key);
  }
`;

export const ALTAR_LINEN = STILL_LIFE + LOOM + glsl`
  // A separate patch of raised bullion work lies below the cloth in
  // the atlas. Integrate the thread over the pixel before compositing.
  vec3 motif(vec2 v,float footprint) {
    if(max(abs(v.x),abs(v.y))>0.579) return vec3(0);
    vec2 point=vec2(224.0,1184.0)+384.0*v;
    return textureLod(u_material,point/vec2(1672,1424),log2(clamp(footprint,1.0,32.0))).rgb;
  }
  float fold(vec2 p) {
    vec2 at=clamp(p,vec2(32),vec2(1640,908));
    float w=textureLod(u_material,at/vec2(1672,1424),4.91).b;
    return smoothstep(0.0061,0.157,w);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=loomGate();
    vec2 p=clothPoint(fn,size);
    vec2 q=(p-vec2(836,470.0))/940.0;
    float pixel=size.y*filmPixel();
    vec3 textile=textureLod(u_material,p/vec2(1672,1424),log2(clamp(pixel,1.0,16.0))).rgb;
    vec3 light=textureLod(u_lightField,fn,0.0).rgb;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float high=fold(p);
    float relief=fold(p+vec2(29,37))-fold(p-vec2(29,37));
    float pitch=91.79*u_p.x;
    // The stitch rows curve around the folds and alternate by half
    // a pitch. A little variation in position and twist survives on
    // the closest stars, with no sliding relative to the linen.
    vec2 d=p-vec2(618,339);
    vec2 woven=turn(-u_p.w)*(d+vec2(17.9,33.0)*(high-0.371));
    vec2 grid=woven/pitch;
    grid.y*=1.117;
    vec2 id=floor(grid+0.5);
    float stagger=0.5*mod(id.y,2.0);
    grid.x+=stagger;
    id.x=floor(grid.x+0.5);
    vec2 rand=hash22(id+u_seed.zy);
    vec2 center=grid-id-(rand-0.5)*0.029;
    float tiny=step(0.679,rand.x);
    float rad=1.397*u_p.y*(0.913+0.163*rand.y)*(1.0-0.437*tiny);
    vec2 local=turn(0.139*(rand.x-0.5))*(center*vec2(1,0.8953)/(rad*2.0));
    float px=1.0/(pitch*rad*2.0);
    vec3 yarn=textureLod(u_material,p/vec2(1672,1424),log2(clamp(pixel*2.191,4.1,16.0))).rgb;
    float grain=clamp((textile.b-yarn.b)/(0.0137+yarn.b),-0.69,0.731);
    local+=px*(1.51*grain*vec2(0.691,1));
    float footprint=0.871*384.0*pixel*px;
    vec3 star=motif(local,footprint);
    float back=motif(local-vec2(1.731,2.31)*px,max(footprint,1143.0*px)).r;
    // Keep the diagonal orphrey clean. A stitch centre that is too
    // near its edge is omitted in full rather than clipped in half.
    vec2 base=turn(u_p.w)*((grid-center-vec2(stagger,0))*vec2(1,0.8953)*pitch)+vec2(618,339);
    float room=1819.0-base.x-0.671*base.y;
    float clearance=smoothstep(rad*pitch*1.13+43.0,rad*pitch*1.13+67.0,room);
    float thread=clamp(7.91*star.r,0.0,1.0)*clearance;
    float seam=smoothstep(0.007,0.117,textile.r-textile.b);
    float shade=smoothstep(0.011,0.137,back)*clearance;
    vec3 night=mix(vec3(0.229,0.471,0.959),gel(u_pal[1]),0.379);
    vec3 amber=mix(vec3(1,0.571,0.221),gel(u_pal[2]),0.287);
    vec3 key=mix(vec3(1,0.787,0.381),gel(u_pal[3]),0.193);
    float sky=0.417+0.693*light.g+0.493*light.b;
    float warm=light.r*spot((q+vec2(0.73,0.53))*vec2(0.871,1.131));
    float cloth=0.713+1.577*u_p.z;
    vec3 yarnRelief=mix(yarn,textile,0.293+3.719*u_p.z);
    vec3 dyed=roomLight(max(vec3(0),yarnRelief),0.331)*cloth;
    vec3 c=dyed*(night*sky+amber*0.713*warm+0.193*sky);
    float oblique=0.39*swingAt(1.737,t,travel)+relief;
    float silk=bell(3.91*(oblique+0.371*q.x-0.313*q.y));
    float glint=0.317+0.491*light.g+0.379*light.b+0.377*high+0.471*silk;
    vec3 gold=key*(0.53+0.319*glint)+0.391*amber*warm;
    c=mix(c,textile*gold*glint,seam);
    c*=1.0-0.689*shade;
    // The bullion is wound across eight arms. A grazing source
    // catches the twist on just a few ribs at a time. Let the yarn
    // beneath interrupt the metal at the stitch boundary.
    float ray=atan(local.y,local.x+0.00001);
    float twist=0.793*sin(4.0*ray+rand.y*0.391);
    float arc=oblique+0.79*twist+0.411*rand.x-0.197;
    float catchLight=bell(3.71*arc);
    float sparkle=star.g*(0.71+(0.19+2.29*u_p.z)*grain)*glint;
    float sun=clamp(0.391+1.19*high,0.387,1.21);
    vec3 stitch=star*gold*(0.329+0.693*glint)*(1.04+0.39*grain);
    stitch+=mix(key,vec3(1),0.571)*sparkle*(0.173+1.93*catchLight);
    stitch*=sun;
    c=mix(c,stitch,thread);
    c+=night*(0.0031+0.0037*sky);
    return c/(1.0+2.091*luma709(c));
  }
`;
