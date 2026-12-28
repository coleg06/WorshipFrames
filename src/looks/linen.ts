// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';

// A camera looking down at hanging linen. A ray meets each pleat at
// its projected position, while the yarn stays in cloth coordinates.
// The steep flanks foreshorten and shadow the neighbouring valleys.
export const LINEN_FOLD = STILL_LIFE + LIGHT_MOTION + LIGHT_THROW + glsl`
  struct Drop {
    float period;
    float phase;
    float depth;
    float gather;
    float pull;
  };
  Drop drape(float y,float t,float travel) {
    float weight=smoothstep(-1.297,0.913,y);
    float gust=swingAt(0.39*u_seed.x-y*2.413,t,travel);
    float lift=swingAt(1.74-3.31*y,2.0*t,travel);
    float draft=gust+0.27*lift;
    float pull=weight*(0.047+0.091*u_p.x)*draft;
    float period=TAU/(0.281+0.427*u_p.y);
    float phase=1.013+0.481*sin(3.71*y+0.19*u_seed.y)+0.781*y*y+0.473*weight*lift;
    float depth=0.697+0.81*u_p.x+0.247*draft*weight;
    float gather=0.217+0.319*u_p.x;
    return Drop(period,phase,depth,gather,pull);
  }
  // Orthographic intersection with the folded sheet. The derivative of
  // the projection stays positive even at maximum gathering.
  vec2 intersectCloth(float x,Drop fabric) {
    float goal=(x-fabric.pull)*fabric.period;
    float v=goal;
    for(int i=0;i<4;i++) {
      float d=2.0*(v+fabric.phase);
      float shift=0.5*fabric.gather*sin(d);
      float derivative=1.0-fabric.gather*cos(d);
      v-=(v-shift-goal)/derivative;
    }
    return vec2(v/fabric.period,v+fabric.phase);
  }
  float ridgeHeight(vec2 st,Drop fabric,float phase) {
    float tilt=st.x-0.49*st.y;
    float sag=st.y-0.831*st.x*st.x+fabric.pull;
    float lap=0.5+0.5*sin(2.79*st.y+4.19*st.x-0.691);
    float angle=phase+1.39*sin(4.91*st.x-1.37*st.y)+0.371*cos(7.11*st.y+6.11*st.x);
    float depth=sin(angle)+0.237*sin(1.97*angle-1.617*st.y)+0.067*cos(4.11*angle-3.13*st.y);
    float gather=sin(7.37*sag+0.71*sin(3.7*tilt))+0.217*cos(14.74*sag-tilt);
    float fine=0.139*sin(5.3*tilt+11.7*sag);
    float swell=0.671+0.327*sin(6.471*st.x+0.91*st.y)+0.221*cos(3.37*st.y-st.x);
    float tension=smoothstep(-0.83,0.79,sag+0.619*tilt);
    float wrinkle=sin(29.13*sag+2.317*sin(6.73*tilt))+0.391*sin(32.7*st.x+6.31*sag);
    float amplitude=0.009+0.037*u_complexity;
    float surface=mix(0.271,1.073,lap)*swell*depth+0.66*gather+fine+amplitude*tension*wrinkle;
    return fabric.depth*surface/fabric.period;
  }
  // Walk towards the key in projected sheet coordinates. A slanted
  // ray meets different drops. Resolve the cloth intersection afresh
  // at each sample and integrate a finite-width source at the horizon.
  float shadowAt(vec2 q,float t,float travel,float period,float height,vec3 key) {
    float slope=key.z/length(key.xy);
    vec2 stepDir=normalize(key.xy)/period;
    float horizon=-1.0;
    for(int j=1;j<=9;j++) {
      float f=float(j);
      vec2 offset=stepDir*f*(0.15+0.059*f);
      vec2 sampleAt=q+offset;
      Drop fabric=drape(sampleAt.y,t,travel);
      vec2 hit=intersectCloth(sampleAt.x,fabric);
      float z=ridgeHeight(vec2(hit.x,sampleAt.y),fabric,hit.y);
      horizon=max(horizon,(z-height)/length(offset));
    }
    float cover=smoothstep(slope-0.31,slope+0.39,horizon);
    return 1.0-0.87*cover;
  }

  // Overlap adjacent swatches with the warp and weft running in the
  // same directions. The thread footprint is measured before wrapping.
  vec2 sampleCloth(vec2 uv,float mip) {
    float g=textureLod(u_material,uv,mip).g;
    float soft=textureLod(u_material,uv,max(4.251,mip)).g;
    float edge=textureLod(u_material,uv+vec2(0.00129,-0.00073),mip).g;
    return vec2((g-soft)/(0.037+soft),(g-edge)/(0.071+edge));
  }
  vec2 weaveAt(vec2 st,float mip) {
    // The warp and weft align most closely at these offsets in
    // the 1672 x 941 negative. The overlapping edges still carry
    // only about 20 percent correlated yarn detail.
    vec2 repeat=vec2(1542.0/1672.0,886.0/941.0);
    vec2 uv=mod(st+0.5,repeat);
    vec2 blend=1.0-smoothstep(vec2(0.0),1.0-repeat,uv);
    blend+=0.417*blend*(1.0-blend)*brush(st*17.3);
    vec2 rms=inversesqrt(1.0-vec2(1.59,1.53)*blend*(1.0-blend));
    vec2 a=sampleCloth(uv,mip);
    if(blend.x>0.0) a=mix(a,sampleCloth(uv+vec2(repeat.x,0),mip),blend.x);
    if(blend.y>0.0){
      vec2 b=sampleCloth(uv+vec2(0,repeat.y),mip);
      if(blend.x>0.0) b=mix(b,sampleCloth(uv+repeat,mip),blend.x);
      a=mix(a,b,blend.y);
    }
    return a*rms.x*rms.y;
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float a=u_outputRes.x/u_outputRes.y;
    float scale=min(0.971,2.139/a);
    vec2 q=turn(0.391)*(scale*vec2(a,-1.0)*(fn-0.5));
    float t=lightPhase();
    float travel=lightThrow(1.0,1.079);
    Drop fabric=drape(q.y,t,travel);
    vec2 hit=intersectCloth(q.x,fabric);
    vec2 st=vec2(hit.x,q.y);
    float z=ridgeHeight(st,fabric,hit.y);
    float hem=st.x-0.357-0.193*st.y;
    vec2 pixels=vec2(u_resolution.x/a,-u_resolution.y)/scale;
    float px=max(opticalPixel()*scale,1.0/pixels.x);
    // Differentiate the rolled edge analytically. Taking derivatives
    // across it with a screen quad produces stair steps at grazing light.
    vec2 dh=turn(0.391)*(vec2(dFdx(hem),dFdy(hem))*pixels);
    float spread=px*length(dh);
    float width=length(vec2(0.0039,spread));
    float piping=bell(hem/width)*0.0039/width;
    float span=length(vec2(0.014,spread));
    float fold=clamp(0.73+hem/span,0.0,1.0);
    float slide=swingAt(0.39,t,travel);
    float low=swingAt(2.47,2.0*t,travel);
    vec3 key=normalize(vec3(-1.0,0.211*low,0.41+0.163*slide));
    vec2 dz=turn(0.391)*(vec2(dFdx(z),dFdy(z))*pixels);
    // A back-facing pleat hides its stitching from the key. Keep
    // the raised thread from relighting a hidden part of the seam.
    float incidence=dot(normalize(vec3(-dz,1.0)),key);
    float exposed=smoothstep(-0.113,0.517,incidence);
    float slope=0.013*fold*(1.0-fold)/span-0.0013*hem*piping/(width*width);
    vec3 normal=normalize(vec3(-dz-dh*slope*exposed,1.0));
    vec2 thread=st*vec2(1.073,0.937)+0.0071*sin(7.3*st.yx+0.31*st.xy);
    float rate=max(length(dFdx(thread)),length(dFdy(thread)));
    float footprint=max(rate,px*1.071)*941.0;
    float mip=log2(max(1.0,footprint));
    vec2 pattern=thread*vec2(941.0/1672.0,1.0);
    float edge=smoothstep(-0.003-spread,0.001+spread,hem);
    vec2 farSide=vec2(0.021,-0.073);
    vec2 yarn=weaveAt(pattern+(edge>=1.0?farSide:vec2(0)),mip);
    if(edge>0.0&&edge<1.0) yarn=mix(yarn,weaveAt(pattern+farSide,mip),edge);
    float gain=0.371+1.337*u_p.w;
    float flax=max(0.17,1.0+gain*(clamp(yarn.x,-0.731,0.531)+0.291*clamp(yarn.y,-0.61,0.73)));
    vec3 side=normalize(vec3(0.911,-0.613,0.519));
    float lit=shadowAt(q,t,travel,fabric.period,z,key);
    float opening=bell((q.y-0.237*q.x+0.263*slide)*1.81);
    float grazing=bell((q.x+0.719*q.y-0.431-0.291*slide)*2.37);
    float facing=dot(normal,key);
    float mainLight=lit*max(0.0,0.23+0.77*facing)*(0.103+0.613*opening+0.779*grazing);
    float fringe=max(0.0,dot(normal,side));
    float fill=0.5+0.317*low;
    float bevel=pow(max(0.0,dot(normal,normalize(key+vec3(0,0,1)))),17.3);
    float stitch=0.5+0.5*cos(239.17*st.y+1.137*sin(12.0*st.y))*(1.0-smoothstep(0.004,0.011,px));
    float threadLight=(0.137+0.923*stitch)*piping*lit*exposed*max(0.0,0.14+0.86*facing);
    float sheen=(0.037+1.137*u_p.z)*(0.161*bevel*lit+0.019*fringe+0.196*threadLight)*opening;
    vec3 shade=mix(vec3(0.019,0.201,0.571),gel(u_pal[1]),0.431);
    vec3 dye=mix(vec3(1,0.537,0.273),gel(u_pal[2]),0.197);
    vec3 silk=mix(vec3(1,0.891,0.797),gel(u_pal[3]),0.247);
    float cavity=0.593+0.407*tanh(z*21.31);
    vec3 bounce=(0.015+0.111*fringe*fill+0.061*opening)*shade;
    vec3 color=flax*(bounce*cavity+0.231*dye*mainLight+silk*sheen);
    color*=0.89+0.211*cavity;
    color+=0.011*shade*(0.371+0.529*opening);
    return color/(1.0+2.913*luma709(color));
  }
`;
