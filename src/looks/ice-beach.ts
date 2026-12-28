// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { auroraView } from './borealis.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { LOCATION } from './location.js';
import { glsl } from './shared.js';

// Blue hour on a beach of black volcanic sand. The spire at right
// catches the light of two curtains passing one in front of the other.
// Project the angular field onto ice as well as into the sky.
const ICE_CAMERA = LOCATION + BOUNDED_LIGHT + glsl`
  float braidTime(){
    float t=lightPhase();
    return t+(boundedTravel(1.291,1.13)-1.0)*0.171*sin(u_theta);
  }
  // Hold the wind position at the loop boundary. On a fast or short
  // cycle, fine ribs and short water waves travel less than the arc.
  vec2 polarWind(float t,float initial) {
    vec2 origin=orbit(initial);
    float turns=max(1.0,max(u_wind,u_osc));
    float gust=boundedTravel(1.19,1.063)/sqrt(turns);
    return origin+gust*(orbit(t+initial)-origin);
  }
  vec2 pole() {
    float wide=smoothstep(1.853,4.937,u_outputRes.x/u_outputRes.y);
    return vec2(0.079-0.037*wide,0.493);
  }
  float skyline(){return 750.0/941.0;}
  float height(){return 0.071+0.913*u_p.x;}
  float spread(){return 0.451+0.093*u_p.y;}
  float brightness(){return 0.391+0.577*u_p.w;}
  float lens(float aspect){return coverage(aspect);}
  vec2 axis(float aspect){
    float zoom=lens(aspect);
    float halfWidth=0.5*aspect/(gate*zoom);
    float x=clamp(0.667,halfWidth,1.0-halfWidth);
    float level=0.793-0.073*smoothstep(1.87,4.871,aspect);
    float y=min(1.0-0.5/zoom,skyline()-(level-0.5)/zoom);
    return vec2(x,y);
  }
  float rise(float aspect){
    return 1.0+1.81*smoothstep(1.83,5.17,aspect);
  }
`;

const ICE_BEACH = glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=lens(aspect);
    float px=filmPixel()/scale;
    float t=braidTime();
    vec2 q=filmGate(fn,scale,axis(aspect));
    vec2 p=metres(q-0.5);
    vec3 ice=landscapeAt(q,px*941.0);
    // The ice and sky share a hue. Only sample the blue key
    // above the strand line, finishing at the straight sea horizon.
    vec3 key=vec3(0.023,0.099,0.269);
    float dist=length((ice-key)*vec3(2.71,1.37,1));
    float clear=1.0-smoothstep(0.017,0.109,dist);
    float depth=q.y-skyline();
    float sea=1.0-smoothstep(-1.471*px,1.471*px,depth);
    // Resolve the waterline against the ocean's own blue. At a
    // grazing angle part of the sky is still inside the pixel.
    float spire=smoothstep(0.579,0.617,q.x)*(1.0-smoothstep(0.787,0.813,q.x));
    float horizon=clamp((ice.b-0.065)/0.204,0.0,1.0);
    float outside=mix(1.0,horizon,smoothstep(-2.1*px,0.0,depth));
    clear=mix(outside,clear,spire*smoothstep(0.681,0.701,q.y))*sea;
    vec3 ground=max(vec3(0),ice-key*clear);
    vec3 jade=gel(u_pal[1]),rose=gel(u_pal[2]),blue=gel(u_pal[3]);
    vec3 moon=mix(vec3(0.379,0.61,1.0),blue,0.23);
    vec3 polar=mix(vec3(0.219,1.0,0.539),jade,0.33);
    float energy=brightness()*textureLod(u_lightField,vec2(fn.x,0.5/rows),0.0).g;
    float dark=0.257+0.131*bell((q.x-0.29)/0.231);
    float grey=luma709(ground);
    float polished=smoothstep(0.043,0.39,grey);
    vec3 c=(mix(ground,moon*grey,0.373)*dark+ground*0.413*polished);
    float glow=clamp(ground.g+ground.b-0.57*ground.r,0.0,0.823);
    float reflection=0.83+0.271*brush(p*vec2(9.319,3.173)+orbit(t));
    float slick=smoothstep(0.021,0.119,grey);
    c+=glow*(0.011+0.347*energy*reflection)*mix(moon,polar,slick);
    // The sea beyond the ice has a skyward reflection. The glacial
    // fragments break the surface and return more diffuse light.
    float bank=smoothstep(0.089,0.193,ground.b)*smoothstep(0.019,0.073,ground.r);
    float water=(1.0-bank)*smoothstep(0.001,0.029,depth)*(1.0-smoothstep(0.043,0.123,depth));
    if(water>0.0) {
      vec2 wind=polarWind(t,0.0);
      vec2 pos=vec2(q.x*21.13,depth*179.1)+wind*0.419;
      float aa=1.0-smoothstep(0.217,0.713,179.1*px);
      float eddy=brush(pos*0.317+0.217*wind);
      float ripple=aa*brush(pos+0.591*eddy+0.317*wind)+0.611*eddy;
      float arc=skyline()-min(0.511,max(0.0,5.717*depth+0.091*ripple));
      vec3 caustic=currentLight(vec2(q.x,arc),t);
      float incidence=1.0/(1.0+0.817*luma709(caustic));
      c+=water*(moon*0.0091+caustic*(0.061+0.037*ripple)*incidence);
    }
    // At grazing angles the water returns the same low sky seen
    // above it. Let the mist thin out on both sides of the horizon.
    float mist=bell(depth/0.017)*(1.0-bank)*(1.0-0.93*spire);
    vec3 skyLow=vec3(0.0013,0.0037,0.0131)+blue*0.022+rose*0.0137;
    float grazing=bell(depth/0.037)*smoothstep(-px,0.009,depth);
    c+=grazing*(1.0-bank)*(0.59*skyLow+0.0027*moon);
    if(clear>0.0) {
      vec3 current=currentLight(q,t);
      float low=bell((q.y-0.831)/0.149);
      float air=0.79+0.213*hazePatch(p*vec2(1.191,5.917)+0.23*orbit(t));
      vec3 sky=vec3(0.0013,0.0037,0.0131)+blue*(0.0037+0.019*low);
      sky+=rose*0.017*low*air;
      float glint=bell((q.x-0.73)/0.137)*low;
      sky+=vec3(1.0,0.427,0.237)*glint*0.01;
      vec3 stars=photographStars(p,t,px,24.7,0.731);
      stars+=photographStars(p.yx+vec2(0.73,0.31),t,px,57.11,0.373);
      float light=luma709(current);
      float transmission=exp(-4.13*light)*smoothstep(0.091,0.317,skyline()-q.y);
      vec3 high=rose*max(0.0,current.b-current.g*0.719)*2.137;
      vec3 spectrum=current*vec3(0.63,1.0,0.819)+high;
      c+=clear*(sky+stars*transmission+spectrum);
    }
    c=mix(c,skyLow*0.93+moon*0.0081,0.893*mist);
    c+=u_pal[0]*0.231;
    float y=luma709(c);
    // One continuous shoulder, so individual rays do not cut hard
    // green streaks through the much fainter upper emission.
    float wing=smoothstep(0.19,0.521,abs(fn.y-0.5));
    float knee=0.153+0.317*wing*wing+0.051*smoothstep(0.237,0.53,abs(fn.x-0.5));
    float d=y/knee;
    return c*inversesqrt(1.0+0.541*d+0.837*d*d);
  }
`;

export const AURORA_BRAID = auroraView(1, [
  [-.216,.373, .061,.57, .237,.573, .417,.449, .591,.291, .771,.391, .933,.157, 1.123,.019],
  [-.17,.417, .091,.33, .213,.181, .37,.33, .531,.477, .671,.579, .881,.527, 1.237,.341],
], ICE_CAMERA, ICE_BEACH, 'braidTime()', {
  bend: glsl`
    float pitch=TAU*u_p.y;
    float drift=brush(vec2(3.09*s,3.27*layer)+u_seed.xz+0.371*wind);
    float curl=brush(vec2(5.77*s,1.913*layer)+u_seed.yy-0.271*wind);
    float phase=pitch*s+0.913*wind.x+2.37*layer+u_seed.y+1.17*drift;
    q.y+=(0.027+0.023*curl)*sin(phase)+0.013*cos(1.73*phase-0.471*wind.y);
    // Keep the weave spaced in magnetic azimuth. An upright return
    // on the film otherwise pushes an entire arc onto one ray.
    float dy=skyline()-q.y-0.41*(0.253-height());
    float azimuth=2.743*(s-0.5)+0.771*(q.x-s)+0.0091*cos(phase);
    q.x=0.5+(azimuth*(1.0-dy*pole().y)+dy*pole().x)/gate;
  `,
  wind: 'polarWind',
  spreadAngle: '0.0043+0.257*u_p.z',
});
