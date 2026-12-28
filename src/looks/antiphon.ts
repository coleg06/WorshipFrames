// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LAMP_HARDWARE } from './rigging.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// A responding pair of six-head floor bars. Project the yoke and lens
// in the same basis as the shaft. Evaluate the virtual image below the
// deck separately from the light scattered by scratches in the varnish.
export const BEAM_MATRIX = STILL_LIFE + BOUNDED_LIGHT + LAMP_HARDWARE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.79,4.57,aspect);
    float scale=max(1.0,aspect*941.0/1672.0);
    float time=lightPhase();
    float travel=boundedTravel(1.101,1.089);
    float lensHeight=0.239-0.017*wide;
    vec2 p=camera(fn,vec2(0.5,lensHeight),vec2(836.0,716.0),scale);
    float aa=detailFootprint(scale)/941.0;
    vec3 frame=negativeAt(p,plateFootprint(scale));
    vec3 mist=2.56*(texture(u_lightField,fn).rgb-0.5);
    float density=exp2(dot(mist,vec3(0.811,0.623,0.257)));
    vec2 world=vec2(p.x-836.0,739.0-p.y)/941.0;
    float deck=smoothstep(713.7-941.0*aa,719.1+941.0*aa,p.y);
    float reflected=1.0-smoothstep(-aa,aa,world.y);
    float depth=max(0.0,-world.y);
    float mark=grainField(world*vec2(0.231,1.0),337.0);
    float score=grainField(world*vec2(0.11,1.731),61.37);
    float varnish=luma709(frame);
    float scrape=mark*0.91+score+clamp(19.0*varnish-0.319,-0.29,0.79);
    float rough=0.097*depth;
    float strength=(0.231+0.177*tanh(1.237*scrape))/(1.0+4.79*depth);
    float reflection=mix(1.0,strength,reflected);
    vec2 stage=vec2(world.x,abs(world.y))+vec2(0.39*score,scrape)*rough;
    float soft=length(vec2(aa,0.493*rough));
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),ivory=gel(u_pal[3]);
    vec3 house=mix(left,right,smoothstep(-0.591,0.661,world.x));
    float halo=bell((world.y-0.097)*5.79);
    vec3 c=mix(house,vec3(1.0),0.369)*varnish*1.379+u_pal[0]*0.419;
    c+=house*(0.0057+0.027*halo)*density*(1.0-0.771*deck);
    float spacing=0.0397+u_p.x*0.479;
    float drift=0.39*u_seed.y;
    vec3 veil=vec3(0.0);
    vec3 lamps=vec3(0.0);
    vec3 bounce=vec3(0.0);
    for(int i=0;i<12;i++){
      float j=float(i)-5.5;
      float side=sign(j);
      float order=abs(j)-0.5;
      float centre=spacing*j;
      float phase=drift+0.619*order+1.031*side;
      float sweep=swingAt(phase,time,travel);
      float flash=swingAt(phase+0.971,-time,travel);
      float group=0.5+0.5*swingAt(0.831*side+0.217*order+drift,time,travel);
      float weight=0.247+0.753*smoothstep(order-1.71,order+0.19,2.79+4.63*u_complexity);
      float gain=weight*(0.311+0.81*smoothstep(-0.629,0.93,flash));
      float slope=side*(0.487-0.171*order)+u_p.y*sweep;
      vec2 axis=normalize(vec2(slope,1.0));
      vec2 crossAxis=vec2(axis.y,-axis.x);
      vec2 arm=stage-vec2(centre,0.02907);
      vec2 aim=vec2(dot(arm,crossAxis),dot(arm,axis)-0.01653);
      float along=max(0.0,aim.y);
      float size=0.00971+along*(0.021+1.691*u_p.z);
      float coverage=size/length(vec2(size,soft));
      float radial=abs(aim.x)*coverage/size;
      float path=coverage*smoothstep(-0.0019-soft,0.007+soft,aim.y)/(1.0+3.31*along);
      float core=0.793*(1.0-smoothstep(0.237,1.09,radial))+0.207*bell(radial*0.673);
      float haze=(0.247+1.473*u_p.w)*density;
      float glow=0.319*spot(aim/0.0217)+0.079*spot(aim/0.071);
      vec3 tint=mix(left,right,smoothstep(-0.137,1.073,group));
      // Lose the white centre of the lamp in the rough varnish
      // before reducing its intensity in the reflected image.
      vec3 hot=mix(tint,mix(ivory,vec3(1.0),0.819),0.627-0.417*reflected);
      float edge=bell((radial-0.719)/0.109)*0.071;
      veil+=gain*tint*((core+edge)*haze*path+glow);
      float x=world.x-centre;
      float pool=spot(vec2(x,world.y*3.77)/0.087);
      float spec=bell((x+slope*depth*0.13)/(0.007+0.091*depth));
      bounce+=gain*tint*(0.139*pool+0.713*spec*exp(-depth*13.7));
      if(abs(arm.x)<0.079+soft && abs(arm.y)<0.067+soft){
        float contact=spot(vec2(x,world.y*3.7)/0.033);
        c*=1.0-0.837*contact;
        vec3 head=movingHead(c,vec2(arm.x,stage.y)/0.57,slope,soft/0.57,tint,gain);
        c=mix(c,head,reflection);
        vec2 radius=vec2(0.01237,0.00497);
        float d=length(aim/radius);
        float aaLens=soft/radius.y;
        float glass=1.0-smoothstep(0.731-aaLens,1.131+aaLens,d);
        glass=mix(glass,bell(d*0.877),0.811*reflected);
        lamps+=hot*(2.91*glass*gain/(1.0+aaLens*aaLens));
      }
    }
    c+=reflection*veil;
    c+=bounce*deck*min(1.0,0.091+13.7*varnish);
    float amplitude=0.153+0.37*smoothstep(0.273,0.497,abs(fn.y-0.5));
    float peak=luma709(c)/amplitude;
    // An isolated specular can outshine the surrounding diffuse
    // reflection. Keep wood grain visible in its falloff.
    vec3 gleam=lamps*strength;
    float flare=luma709(gleam)/0.491;
    return c*inversesqrt(1.0+peak*peak)
         +mix(lamps,gleam*inversesqrt(1.0+flare*flare),reflected);
  }
`;
