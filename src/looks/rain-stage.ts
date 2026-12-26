// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { rainLenses } from './rain-lenses.js';

// Render light into the visible part of the film gate. The bokeh
// diameter and the field resolution both follow the physical camera.
const STAGE_FRAME = glsl`
  vec4 stageWindow() {
    float ratio=u_outputRes.x/(u_outputRes.y*gate);
    float sweep=smoothstep(1.0,2.37,ratio);
    vec2 span=vec2(ratio,1.0)*(0.977-0.093*sweep);
    float x=0.5+clamp(0.5*(1.0-span.x),0.0,0.237);
    return vec4(x,0.5-0.037*sweep,span);
  }
  // On panoramic walls move the two banks of lights apart over
  // the unlit aisle. Preserve the lenses and their floor reflections.
  vec2 bank(vec2 p) {
    float gap=0.5*max(0.0,stageWindow().z-1.0);
    p.x-=clamp(p.x-0.651,-gap,gap);
    return p;
  }
`;

export const WET_STAGE = LOCATION + STAGE_FRAME + LIGHT_MOTION + MOVING_AIR + glsl`
  // Integrate a round exit pupil. Using a single coarse mip here
  // visibly turns circular stage bulbs into little squares.
  vec3 aperture(vec2 p,float radius) {
    vec2 size=vec2(1672.0,941.0);
    vec2 offset=vec2(0.991,0.134);
    float footprint=1.0+0.221*radius;
    vec3 sum=landscapeAt(p,footprint);
    for(int i=0;i<24;i++) {
      float f=float(i)+0.75;
      float r=radius*sqrt(f/24.0);
      sum+=landscapeAt(p+offset*r/size,footprint);
      offset=mat2(-0.737369,0.675490,-0.675490,-0.737369)*offset;
    }
    return sum*0.04;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 frame=stageWindow();
    vec2 film=frame.xy+(fn-0.5)*frame.zw;
    vec2 p=bank(film);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float chorus=swingAt(0.719+u_seed.y*0.091,t,travel);
    float phase=swingAt(1.413,2.0*t,travel);
    float floorMask=smoothstep(0.643,0.731,p.y);
    vec2 q=vec2(p.x,0.679-abs(p.y-0.679));
    float vapor=carry(vec2(film.x,q.y)*vec2(7.37,3.91)+u_seed.wz,vec2(3.17,0.97),0.137);
    // Integrate the smallest ripples away at preview resolution.
    float pixel=frame.w*filmPixel();
    vec2 water=film*vec2(13.51,46.7)+u_seed.xy;
    float wet=brush(water+vec2(0.79*chorus,0.93*phase))*(1.0-smoothstep(0.21,0.57,46.7*pixel));
    wet+=0.42*brush(2.37*water+vec2(1.41*phase,-1.13*chorus))*(1.0-smoothstep(0.21,0.57,110.7*pixel));
    float haze=0.481+0.29*vapor;
    float amber=0.63+0.293*phase;
    float violet=0.541+0.231*chorus-0.117*phase;
    float bow=bell((q.x-0.276-0.113*chorus-0.041*q.y)*13.97);
    float fill=0.753+0.273*haze+0.47*bow;
    float spill=0.883+0.479*floorMask*wet;
    float focus=1.13+53.0*u_p.x*u_p.x;
    float aisle=0.5*max(0.0,frame.z-1.0)-abs(film.x-0.651);
    float fringe=smoothstep(0.0,0.103,aisle);
    vec3 c=mix(aperture(p,focus),vec3(0.021,0.017,0.041)*(0.57+haze),fringe);
    float warm=smoothstep(0.51,0.793,p.x);
    vec3 gelA=mix(vec3(0.517,0.639,1),gel(u_pal[1]),0.413);
    vec3 gelB=mix(vec3(1,0.573,0.251),gel(u_pal[2]),0.231);
    vec3 gelC=mix(vec3(0.787,0.423,1.0),gel(u_pal[3]),0.239);
    vec3 key=mix(gelA,gelB,warm);
    float light=mix(violet,amber,warm);
    vec3 outColor=c*(0.63+0.61*key)*light*fill*spill;
    outColor+=gelC*(0.009+0.038*haze)*bow*light;
    outColor+=key*peak3(c)*haze*0.217;
    return wfPackRadiance(outColor);
  }
`;

// A rivulet drains the same slightly crooked track each time.
// Keep these wet paths free of static beads throughout the loop.
const TRACKS = glsl`
  float focusAt(vec2 p) {
    return min(0.0113,0.0087*abs(p.x+0.177*p.y-0.183));
  }
  vec3 course(vec2 p,float pitch,float k) {
    float index=p.x/pitch+k;
    float lane=floor(index);
    vec2 seed=hash22(vec2(lane,k)+u_seed.xz);
    float y=p.y*(5.173+7.113*seed.y);
    float meander=brush(vec2(y,k+19.19*lane));
    float slip=brush(vec2(y*2.731,lane-13.73*k));
    float line=0.31*(seed.x-0.5)+0.097*meander+0.039*slip;
    float level=seed.y+0.279*u_complexity+0.381*u_p.z;
    return vec3(fract(index)-0.5-line,smoothstep(0.599,0.817,level),lane);
  }
  float drySite(vec2 p,float radius) {
    vec3 major=course(p,0.137,7.117);
    vec3 minor=course(p,0.069,3.397);
    float a=major.y*(1.0-smoothstep(0.035,0.127,abs(major.x)-0.37*radius/0.137));
    float b=minor.y*(1.0-smoothstep(0.031,0.133,abs(minor.x)-0.37*radius/0.069));
    return 1.0-max(a,b);
  }
`;

export const STAGE_RAIN = LOCATION + STAGE_FRAME + TRACKS + rainLenses(
  '(0.361*u_complexity+1.181*u_p.z-0.093)', 'focusAt(site)', '  coverage*=drySite(p-raw,radius*pitch);\n',
) + glsl`
  // Each event travels from above the visible pane to below the
  // lower edge, including its wake. Nothing resets in the frame.
  vec4 runoff(vec2 p,float pitch,float k,float aa,inout vec2 trail) {
    vec3 line=course(p,pitch,k);
    vec2 lane=vec2(line.z,k)+u_seed.zy;
    vec2 h=hash22(lane);
    float count=1.0+floor(2.93*h.y);
    float tau=cycle();
    float turns=max(1.0,u_wind);
    // Vary stick and slip per groove. Both the clock correction
    // and its derivative vanish at frame zero for every speed.
    vec2 beat=(hash22(lane+vec2(11,17))-0.5)*vec2(0.73,0.291);
    float cadence=clamp(u_speed*u_loopSec/(20.0*turns)-1.0,-1.0,1.0);
    float angle=TAU*tau;
    float slip=cadence*(1.0-cos(angle))*(beat.x+beat.y*sin(angle));
    float slope=1.0+cadence*dot(beat,vec2(sin(angle),cos(angle)-cos(2.0*angle)));
    float run=(tau+slip/TAU)*count+h.x;
    float index=mod(floor(run),turns*count);
    vec2 wet=hash22(19.317*lane+vec2(3.11,29.73)*index);
    float pulse=3.0+floor(4.773*wet.x);
    float cycleAngle=TAU*pulse;
    float time=fract(run);
    float speed=slope*(1.0+0.813*cos(time*cycleAngle));
    float advance=time+0.813*sin(time*cycleAngle)/cycleAngle;
    float length=(0.079+0.337*u_p.y)*(0.639+0.77*wet.y);
    float x=line.x*pitch;
    float y=p.y+0.571-advance*(1.142+length);
    float radius=pitch*(0.069+0.043*wet.x);
    vec2 raw=vec2(x,y);
    vec2 d=raw;
    d.y/=0.873+0.329*speed+0.177*wet.y;
    d.x*=1.0-0.269*clamp(d.y/radius,-1.0,0.71);
    vec4 drop=cap(d,raw,radius,line.y,aa);
    float bound=1.0-smoothstep(0.461,0.499,abs(fract(p.x/pitch+k)-0.5));
    drop.z*=bound;
    float wake=1.0-smoothstep(0.0,length,-y);
    float path=wake*(1.0-smoothstep(-0.69*radius,0.071*radius,y));
    float width=radius*(0.141+0.271*wake*wake);
    float trace=bell(x/(width+aa))*width/(width+aa);
    float wetGlass=bell(x/(1.31*radius+aa));
    trail=max(trail,line.y*bound*path*vec2(wetGlass,trace));
    return drop;
  }
  vec3 stageAt(vec2 p) {
    vec4 frame=stageWindow();
    vec2 uv=0.5+(p-frame.xy)/frame.zw;
    vec2 wing=max(-uv,uv-1.0);
    float off=smoothstep(0.0,0.043,max(wing.x,wing.y));
    vec3 light=wfUnpackRadiance(textureLod(u_lightField,clamp(uv,0.0,1.0),0.0).rgb);
    if(off<0.001) return light;
    // A refracted ray can pick up lamps beyond the portrait crop.
    vec2 q=bank(p);
    float distance=max(abs(q.x-0.5),abs(q.y-0.5));
    float focal=3.1+54.0*u_p.x*u_p.x;
    vec3 remote=landscapeAt(clamp(q,0.0,1.0),focal)*0.47;
    return mix(light,remote*(1.0-smoothstep(0.477,0.571,distance)),off);
  }
  vec3 wetLens(vec2 q,vec4 drop,vec3 c,vec3 key,vec3 fill) {
    vec2 n=drop.xy;
    float r=length(n);
    float spread=drop.w;
    // The miniature inverted image brightens near the foot. A
    // specular from the booth light follows the opposite rim.
    float span=max(stageWindow().z,1.0);
    vec2 ray=vec2(0.5+0.63*(q.x-0.5)/span,0.537+0.341*(q.y-0.47));
    ray-=n*vec2(0.391,0.531)*(0.847+0.217*r*r);
    ray.x=0.5+(ray.x-0.5)*span;
    vec3 lamp=stageAt(ray);
    float edge=bell((r-0.853)/(0.063+0.197*spread));
    float foot=bell((r-0.629)/(0.231+0.173*spread))*smoothstep(0.07,0.331,n.y);
    float f=0.091+0.391*spread;
    float left=spot((n-vec2(-0.361,-0.517))*vec2(0.619,1.061)/f);
    float right=spot((n-vec2(0.57-0.197*q.x,-0.197))*vec2(1.21,0.691)/f);
    vec3 surface=mix(fill,key,smoothstep(0.19,0.83,q.x));
    float relief=0.117+u_p.w*1.67;
    vec3 detail=lamp*(2.137+0.91*foot)*(1.0-smoothstep(0.719,1.021,r));
    detail+=c*0.731*smoothstep(0.617,1.081,r);
    detail+=(0.31*fill*left+0.273*key*right)*0.109/f*relief;
    detail+=surface*(0.089+0.71*peak3(c))*(0.451*edge+1.39*foot)*relief;
    vec3 soft=0.79*c+surface*relief*(0.047+0.137*peak3(c))*(0.71+0.71*foot);
    return mix(detail,soft,smoothstep(0.331,0.931,spread));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 frame=stageWindow();
    vec2 q=frame.xy+(fn-0.5)*vec2(frame.z,-frame.w);
    vec2 p=metres(q-0.5);
    float aa=filmPixel()*frame.w;
    float coc=focusAt(p);
    float pixel=sqrt(0.513*aa*aa+0.791*coc*coc);
    vec2 trail=vec2(0);
    vec4 mainDrop=runoff(p,0.137,7.117,pixel,trail);
    vec4 smallDrop=runoff(p,0.069,3.397,pixel,trail);
    vec4 fine=beads(p,0.0391,2.137,pixel);
    vec4 thick=beads(p,0.0713,9.37,pixel);
    vec4 hanging=beads(p,0.127,4.73,pixel);
    hanging.z*=smoothstep(-0.213,0.373,brush(7.19*p+u_seed.zx));
    vec4 stillDrop=strongest(hanging,strongest(thick,fine));
    vec4 drop=strongest(strongest(mainDrop,smallDrop),stillDrop);
    vec3 key=mix(vec3(1.0,0.573,0.191),gel(u_pal[2]),0.179);
    vec3 fill=mix(vec3(0.249,0.391,1.0),gel(u_pal[1]),0.391);
    vec3 plate=stageAt(q);
    float wet=0.0071*exp2(0.771*brush(7.13*p+u_seed.xw));
    float mist=wet*(1.0-0.297*trail.x);
    vec3 c=plate*0.911+fill*mist*(0.57+0.733*u_p.z);
    // The wake is a thin water cylinder. It borrows its glints
    // from neighbouring lamps, and stays dark in unlit areas.
    vec2 normal=vec2(0.0091,0.0017);
    vec3 reflected=0.5*(stageAt(q+normal)+stageAt(q-normal));
    vec3 glint=min(reflected,1.17*plate+0.019*fill);
    c+=trail.y*(0.19+0.621*u_p.w)*(0.211*glint+0.023*fill*mist);
    if(drop.z>0.001){
      vec3 image=wetLens(q,drop,c,key,fill);
      c=mix(c,image,drop.z);
    }
    return c/(1.0+luma709(c)*2.213);
  }
`;
