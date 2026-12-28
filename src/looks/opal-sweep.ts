// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { MOVING_AIR } from './house-lights.js';
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

const TANK = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  vec2 tankPoint(vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float span=aspect+0.217*(1.779-aspect);
    return (fn-0.5)*vec2(span,1.0);
  }
`;

// Backlit ink in a shallow tank. Advect the flow once in the light
// pass, then integrate overlapping wisps near to far. The three
// channels carry opacity, how close the cloud is and forward scatter.
export const OPAL_CLOUD = TANK + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 q=tankPoint(fn);
    float t=lightPhase(),travel=boundedTravel(0.91,1.043);
    vec2 a=lampOrbit(0.193+u_seed.x,t,travel);
    vec2 b=lampOrbit(1.179+u_seed.y,returnPhase(t),travel);
    float body=u_p.x,billowHeight=u_p.y,drift=u_p.z;
    vec2 flow=q*vec2(1.491,1.919)+u_seed.zw;
    vec2 speed=vec2(0.873,-0.317)*(0.171+2.619*drift);
    float roll=carry(flow,speed,0.173);
    float eddy=carry(flow*2.319+0.537*roll,speed*1.947,0.391);
    vec2 hook=vec2(eddy,-roll);
    vec2 current=q+billowHeight*1.131*hook;
    float sweep=sin(4.219*current.x+0.491*a.x+0.719*b.y);
    float level=0.169+0.141*tanh(current.x)+billowHeight*(0.739*sweep+0.417*b.y);
    float ridge=(current.y-level)/body;
    vec2 ray=current*vec2(3.97,4.73)-vec2(1.471,0.793)*drift*a+u_seed.xy;
    float band=bell((current.x-0.793*b.x)*1.497);
    float visibility=1.0;
    float depth=0.0,scatter=0.0;
    // The in-plane velocity and the parallax differ across the tank.
    // A ribbon close to the glass can eclipse a deeper fold.
    for(int i=0;i<8;i++){
      float z=(float(i)+0.5)*0.125;
      float slope=z-0.5;
      // A slow rotation through depth keeps the turbulent boundary
      // from stamping the same contour on adjacent layers.
      vec2 offset=ray-u_seed.xy;
      vec2 p=turn(0.617*slope)*offset+u_seed.xy;
      p+=slope*(2.137*hook+vec2(1.37,1.731)+drift*1.571*b);
      float whorl=brush(p+0.987*hook);
      float vein=brush(p*2.17+vec2(0.69,-0.43)*whorl);
      float grain=brush(p*4.73+0.617*vein+whorl+vec2(2.17,5.91)*z);
      float curl=0.93*whorl+0.39*vein+0.231*u_complexity*grain;
      float fold=ridge+1.39*slope+curl*(0.39+2.31*billowHeight);
      float ink=bell(fold*1.541)*bell(slope*2.691)*exp2(1.921*curl);
      float opacity=1.0-exp2(-(0.271+0.211*band)*ink);
      float layer=visibility*opacity;
      depth+=(1.0-z)*layer;
      scatter+=layer*(0.147+0.853*bell((fold-0.31)*3.19));
      visibility-=layer;
    }
    return clamp(vec3(1.0-visibility,depth,scatter),0.0,1.0);
  }
`;

export const OPAL_SWEEP = TANK + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=tankPoint(fn);
    float t=lightPhase(),travel=boundedTravel(1.057,1.073);
    vec2 a=lampOrbit(0.391+u_seed.w,t,travel);
    vec2 b=lampOrbit(-1.691+u_seed.z,returnPhase(t),travel);
    vec3 field=texture(u_lightField,fn).rgb;
    float ink=field.r,nearInk=field.g,pearl=field.b;
    vec2 towards=vec2(-0.931+0.31*a.x,0.671+0.21*b.y);
    towards.x*=u_resolution.y/u_resolution.x;
    float broad=texture(u_lightField,fn+towards*0.047).r;
    float narrow=texture(u_lightField,fn+towards*0.0079).r;
    float rim=max(0.0,ink-narrow);
    float soft=0.31*narrow+0.69*broad;
    float light=1.0-0.97*soft;
    float shine=bell((fn.x-0.5-0.371*a.x)*3.497);
    float violet=spot(((fn-0.5)*vec2(1.71,1.0)+vec2(0.53*b.x,0.23*b.y))*1.93);
    vec3 indigo=gel(u_pal[1]),orchid=gel(u_pal[2]),white=lampColour();
    vec3 fire=dispersed(orchid,0.831);
    vec3 blue=dispersed(indigo,-1.71);
    vec3 sky=mix(blue,indigo,0.63+0.239*b.y);
    vec3 colour=mix(sky,orchid,0.169+0.79*shine);
    vec3 glow=mix(fire,blue,0.23+0.71*violet);
    vec3 silver=mix(white,gel(u_pal[3]),0.417);
    vec3 c=sky*(0.013+0.091*violet)+0.049*fire*shine;
    c+=colour*ink*(0.067+0.131*shine)+glow*nearInk*0.117;
    // Scatter from the fine pigment at the edge of a plume. Keep its
    // small wisps aligned with the moving density at larger scales.
    vec2 fibres=p+u_seed.wx+(0.039+0.39*u_p.z)*vec2(a.x,b.y);
    fibres+=0.037*vec2(nearInk-ink,pearl-ink);
    float dust=0.631*grainField(fibres,23.71)+0.231*grainField(fibres,51.13);
    float milk=max(0.0,pearl-0.139*ink);
    vec3 key=(0.421*glow+0.149*white)*pearl;
    key+=silver*milk*milk*(0.731+0.257*dust);
    key+=mix(glow,silver,0.537)*rim*(0.739+0.337*dust);
    key+=mix(glow,orchid,0.61)*ink*0.213;
    float entering=1.0-0.69*bell((fn.y-0.5)*3.43);
    float glowLight=0.213+1.719*entering*(0.51+shine);
    vec3 lit=negativeLight(c*u_p.w,key*light*u_p.w*glowLight,fn);
    return max(vec3(0.0),mix(vec3(luma709(lit)),lit,1.231));
  }
`;
