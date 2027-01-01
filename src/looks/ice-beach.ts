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
  float skyTravel(){
    if(u_phase==0.0)return 0.0;
    return boundedTravel(1.19,1.063)*inversesqrt(max(1.0,max(u_wind,u_osc)));
  }
  // Hold the wind position at the loop boundary. On a fast or short
  // cycle, fine ribs and short water waves travel less than the arc.
  vec2 skyWind(float t,float initial) {
    vec2 origin=orbit(initial);
    float gust=skyTravel();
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
  // Use one spectrum for the direct light, the sea and the ice.
  // The quieter, higher arc is violet. The low sheet is turquoise.
  vec3 glacialLight(vec2 hit,float t) {
    vec3 current=currentLight(hit,t);
    float high=max(0.0,current.b-current.g*0.723);
    vec3 iris=mix(vec3(0.673,0.113,1.0),gel(u_pal[2]),0.219);
    vec3 aqua=mix(vec3(0.087,1.0,0.757),gel(u_pal[1]),0.157);
    vec3 low=mix(current*vec3(0.619,0.943,1.17),aqua*current.g,0.417);
    return low+iris*high*2.37;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=lens(aspect);
    float px=filmPixel()/scale;
    float t=lightPhase();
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
    float reflection=0.83+0.271*brush(p*vec2(9.319,3.173)+skyWind(t,0.0));
    float slick=smoothstep(0.021,0.119,grey);
    c+=glow*(0.011+0.347*energy*reflection)*mix(moon,polar,slick);
    // The fractured lip traps a little of the steep light passing
    // through the ice. Follow the relief of its faces, keeping the
    // sampling footprint fixed to the source as resolution changes.
    float facet=smoothstep(0.031,0.163,grey)*smoothstep(0.029,0.119,ground.b);
    facet*=smoothstep(0.665,0.685,q.y);
    if(facet>0.001){
      float span=max(px,1.73/941.0);
      vec3 dx=landscapeAt(q+vec2(span,0),span*941.0)-landscapeAt(q-vec2(span,0),span*941.0);
      vec3 dy=landscapeAt(q+vec2(0,span),span*941.0)-landscapeAt(q-vec2(0,span),span*941.0);
      vec2 tilt=vec2(luma709(dx),luma709(dy));
      tilt*=inversesqrt(0.013+dot(tilt,tilt));
      vec2 hit=vec2(q.x,0.437+0.79*depth)+tilt*vec2(0.163,0.24);
      // On a panoramic screen the visible sky is pitched up.
      // A reflection already measures the world angle of the ray.
      hit.y=skyline()-clamp(skyline()-hit.y,0.0,0.711)/rise(aspect);
      vec3 light=glacialLight(hit,t);
      float facing=0.37+0.241*tilt.x-0.137*tilt.y;
      float cap=1.0+3.19*luma709(light);
      c+=light*(facing*facet/cap)*(0.139+0.97*polished);
    }
    // The sea beyond the ice has a skyward reflection. The glacial
    // fragments break the surface and return more diffuse light.
    float bank=smoothstep(0.089,0.193,ground.b)*smoothstep(0.019,0.073,ground.r);
    float water=(1.0-bank)*smoothstep(0.001,0.029,depth)*(1.0-smoothstep(0.043,0.123,depth));
    if(water>0.0) {
      vec2 wind=skyWind(t,0.0);
      vec2 pos=vec2(q.x*21.13,depth*179.1)+wind*0.419;
      float aa=1.0-smoothstep(0.217,0.713,179.1*px);
      float eddy=brush(pos*0.317+0.217*wind);
      float ripple=aa*brush(pos+0.591*eddy+0.317*wind)+0.611*eddy;
      float arc=skyline()-min(0.511,max(0.0,5.717*depth+0.091*ripple))/rise(aspect);
      vec3 caustic=glacialLight(vec2(q.x+0.026*ripple,arc),t);
      float incidence=1.0/(1.0+0.817*luma709(caustic));
      c+=water*(moon*0.0091+caustic*(0.173+0.091*ripple)*incidence);
    }
    // At grazing angles the water returns the same low sky seen
    // above it. Let the mist thin out on both sides of the horizon.
    float mist=bell(depth/0.017)*(1.0-bank)*(1.0-0.93*spire);
    vec3 skyLow=vec3(0.0013,0.0037,0.0131)+blue*0.022+rose*0.0137;
    float grazing=bell(depth/0.037)*smoothstep(-px,0.009,depth);
    c+=grazing*(1.0-bank)*(0.59*skyLow+0.0027*moon);
    if(clear>0.0) {
      vec3 current=glacialLight(q,t);
      float low=bell((q.y-0.831)/0.149);
      float air=0.79+0.213*hazePatch(p*vec2(1.191,5.917)+0.23*skyWind(t,0.0));
      vec3 sky=vec3(0.0013,0.0037,0.0131)+blue*(0.0037+0.019*low);
      sky+=rose*0.017*low*air+vec3(0.037,0.007,0.017)*air*low;
      float glint=bell((q.x-0.73)/0.137)*low;
      sky+=vec3(1.0,0.427,0.237)*glint*0.01;
      vec3 stars=photographStars(p,t,px,24.7,0.731);
      stars+=photographStars(p.yx+vec2(0.73,0.31),t,px,57.11,0.373);
      float light=luma709(current);
      float transmission=exp(-4.13*light)*smoothstep(0.091,0.317,skyline()-q.y);
      c+=clear*(sky+stars*transmission+current);
    }
    c=mix(c,skyLow*0.93+moon*0.0081,0.893*mist);
    c+=u_pal[0]*0.231;
    float y=luma709(c);
    // One continuous shoulder, so individual rays do not cut hard
    // green streaks through the much fainter upper emission.
    float wing=smoothstep(0.19,0.521,abs(fn.y-0.5));
    float knee=0.119+0.219*wing*wing+0.051*smoothstep(0.237,0.53,abs(fn.x-0.5));
    float d=y/knee;
    return c*inversesqrt(1.0+0.541*d+0.837*d*d);
  }
`;

export const AURORA_BRAID = auroraView(1, [
  [-.216,.273, .061,.47, .237,.581, .417,.479, .591,.241, .771,.261, .933,.439, 1.123,.591],
  [-.17,.417, .091,.33, .213,.207, .37,.261, .531,.487, .671,.581, .881,.347, 1.237,.091],
], ICE_CAMERA, ICE_BEACH, 'lightPhase()', {
  // Cover the reflected directions of all visible ice facets,
  // including those near the edge of a portrait composition.
  reflections: 'up=max(up,0.711); water=0.163*gate;',
  bend: glsl`
    float pitch=TAU*u_p.y;
    float drift=brush(vec2(3.09*s,3.27*layer)+u_seed.xz+0.371*wind);
    float curl=brush(vec2(5.77*s,1.913*layer)+u_seed.yy-0.271*wind);
    float phase=pitch*s+0.913*wind.x+2.37*layer+u_seed.y+1.17*drift;
    float fine=1.0-0.79*smoothstep(3.5,6.0,u_p.y);
    float eddyScale=0.033+0.073*layer;
    q.y+=eddyScale*drift+(0.024+0.019*curl)*sin(phase);
    q.y+=0.013*fine*cos(1.73*phase-0.471*wind.y);
    // Keep the weave spaced in magnetic azimuth. An upright return
    // on the film otherwise pushes an entire arc onto one ray.
    float dy=skyline()-q.y-0.41*(0.253-height());
    float azimuth=2.743*(s-0.5)+0.771*(q.x-s)+0.0091*cos(phase);
    q.x=0.5+(azimuth*(1.0-dy*pole().y)+dy*pole().x)/gate;
  `,
  // The back sheet is fainter and higher. Its violet base shows
  // through where the front sheet crosses it on the way to the sea.
  counterArc: {
    density: 0.617,
    spectrum: glsl`
          float flicker=exp2(0.681*streak);
          float seam=bell((altitude-0.063)*(i>segments?5.17:9.13));
          crimson*=0.349;
          bloom*=0.53;
          green*=flicker*exp2(-1.79*max(0.0,altitude));
          if(i>segments){
            pulse.y+=f.g*(0.331*green+0.473*seam*flicker);
            green*=0.117;
            skirt*=0.063;
            bloom*=0.19;
          }else{
            skirt=seam*1.791*flicker;
          }
    `,
  },
  spreadAngle: '0.0023+0.163*u_p.z',
});
