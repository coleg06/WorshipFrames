// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { SIDE_LIGHT } from './side-light.js';
import { glsl } from './shared.js';

// A strip of light, partly intercepted by the jamb and a moving
// branch outside. Project its shadow on the wall, boards and cup.
export const SUPPER_TABLE = SIDE_LIGHT + glsl`
  float windowLight(vec2 plane,float phase,float motion) {
    float wind=swingAt(u_seed.x+0.341*plane.y,phase,motion);
    float flutter=swingAt(u_seed.z-0.471*plane.x,3.0*phase,motion);
    float offset=0.067*wind+0.017*flutter;
    float v=plane.x+offset+0.028*brush(3.8*plane+u_seed.zw+wind*0.319);
    float lintel=smoothstep(-0.571,-0.283,v)*(1.0-smoothstep(0.277,0.473,v));
    float shadow=bell((v-0.079-0.181*plane.y+0.071*wind)/0.173);
    return lintel*(1.0-0.831*shadow);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float tight=1.0-smoothstep(0.673,1.764,aspect);
    float scale=1.015+(0.084-0.059*tight)*u_p.x+max(0.091*smoothstep(2.13,4.731,aspect),aspect/4.097-1.004);
    float screen=min(mix(0.189,0.493,tight),(0.315+0.072*tight)*scale/aspect);
    vec2 anchor=mix(vec2(300,461),vec2(357,470),tight);
    // As the frame widens keep the front of the loaf and the crumbs
    // above the bottom border, without looking below the table.
    anchor.y+=min(0.133*941.0*smoothstep(1.86,5.12,aspect),max(0.0,935.0-anchor.y-474.264/scale));
    vec2 p=roomCamera(fn,vec2(screen,0.504),anchor,scale);
    vec2 m=(p-vec2(300,461))/941.0;
    float t=lightPhase(), travel=boundedTravel(1.99,1.031);
    float wind=swingAt(0.781*u_seed.x,t,travel);
    float flame=swingAt(u_seed.z,3.0*t,travel);
    float exposure=0.483+u_p.y*(0.88+0.127*wind+0.049*flame);
    vec3 c=alcoveAt(p,roomFootprint(scale),true,0.74);
    vec3 light=mix(vec3(1.0,0.766,0.491),gel(u_pal[3]),0.239);
    vec3 clay=mix(vec3(0.871,0.473,0.25),gel(u_pal[2]),0.311);
    float wall=windowLight(vec2(m.x+0.203-0.471*m.y,m.y),t,travel);
    float table=windowLight(vec2(0.81*m.x-0.163-0.79*m.y,m.y*1.33),t,travel);
    vec2 bowl=(p-vec2(292,451))/vec2(179.0,58.0);
    float lip=length(bowl);
    float side=1.0-smoothstep(0.83,1.023,abs(bowl.x));
    float shade=0.5+0.5*clamp(-bowl.x,-1.0,1.0);
    float vessel=side*smoothstep(375.0,484.0,p.y)*(1.0-smoothstep(693.0,831.0,p.y));
    float foreground=smoothstep(394.0,527.0,p.y);
    float pattern=mix(mix(wall,table,foreground),shade,vessel);
    float rays=exposure*(1.071-u_p.z*(0.912-0.897*pattern));
    // Grazing light scatters from the torn crumb and the unglazed
    // body. A much narrower return comes from the burnished lip.
    vec3 colour=roomLight(c,0.327);
    float lit=smoothstep(0.0041,0.237,c.r);
    vec3 frame=colour*(0.491+0.657*rays);
    frame+=c*light*(0.053+0.471*rays*lit);
    frame+=clay*lit*0.023*table*foreground;
    float moving=wind*0.217+flame*0.063;
    float shine=bell((bowl.x+0.57+moving)*4.92);
    float edge=bell((lip-0.967)*19.73)*shine;
    frame+=light*edge*lit*u_p.w*0.433*exposure;
    // Wine reflects a strip of the unseen opening at the far
    // edge. Map to the liquid plane, tilt its normal with two
    // short travelling waves, then clip to the pottery and wine.
    vec2 wine=(p-vec2(296.0,471.0))/vec2(143.0,34.0);
    float r=length(wine);
    if(r<1.0) {
      float inside=(1.0-smoothstep(0.881,1.0,r))*(1.0-smoothstep(0.013,0.041,c.g));
      float wave=swingAt(6.49*wine.x+4.91*wine.y+u_seed.y,-2.0*t,travel);
      wave+=0.42*swingAt(-11.21*wine.x+7.67*wine.y+u_seed.x,3.0*t,travel);
      vec2 path=wine-vec2(0.519+0.131*wind,-0.596+0.061*wave);
      float farSide=1.0-smoothstep(-0.85,0.041,wine.y);
      float nearLip=farSide*bell((r-0.887+0.023*wave)*14.71);
      float spark=spot(path*vec2(5.51,14.71));
      vec3 red=mix(vec3(0.593,0.0193,0.033),clay,0.139);
      frame+=inside*u_p.w*exposure*(red*(0.012+0.079*nearLip)+light*spark*0.237);
    }
    float beam=bell((0.73*m.x-m.y-0.161+0.036*wind)/0.137);
    float dust=sideDust(m,normalize(vec2(0.73,-1)), -0.198,0.349,travel,t,opticalPixel()/scale);
    frame+=light*exposure*beam*(0.0047+0.173*dust)*wall*(1.0-foreground);
    // A little reflected sky reaches the cool side of the linen.
    float cloth=smoothstep(0.336,0.73,m.y+0.513-0.17*m.x);
    frame+=c*cloth*vec3(0.021,0.077,0.147);
    return sideExposure(frame,fn,0.117,mix(0.313,0.171,tight));
  }
`;
