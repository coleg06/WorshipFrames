// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { stageOptics } from './house-lights.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { STILL_LIFE } from './still-life.js';
import { glsl } from './shared.js';

// The six fixed Fresnel lamps have different throw distances. Fit each
// ellipse to the opening in the housing, in the coordinates of the plate.
// Power fades from bank to bank while the internal shutters shape the beam.
export const OUTRIGGER = STILL_LIFE + BOUNDED_LIGHT + stageOptics(18.97) + glsl`
  vec4 lantern(int i){
    if(i==0)return vec4(149.1,308.2,62.7,26.1);
    if(i==1)return vec4(348.7,381.1,40.3,16.7);
    if(i==2)return vec4(482.3,422.1,25.1,10.1);
    if(i==3)return vec4(1551.9,319.2,58.5,26.4);
    if(i==4)return vec4(1333.7,385.9,39.7,16.9);
    return vec4(1205.2,418.3,24.7,10.4);
  }
  float rakeOf(int i){
    if(i==0)return 0.497;
    if(i==1)return 0.589;
    if(i==2)return 0.691;
    if(i==3)return -0.409;
    if(i==4)return -0.607;
    return -0.749;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.197,1.067);
    float aspect=u_resolution.x/u_resolution.y;
    // In portrait follow the left bank. On wide walls grow only
    // the unlit space between the two, keeping round lamps round.
    float span=941.0*aspect;
    float origin=mix(0.5*min(1672.0,span),836.0,smoothstep(0.79,1.37,aspect));
    float wing=max(0.0,0.5*span-836.0);
    vec2 p=camera(fn,vec2(0.5),vec2(origin,593.5),1.0);
    float aa=detailFootprint(1.0);
    float separation=p.x-836.0;
    float panel=sign(separation)*max(0.0,abs(separation)-wing);
    vec2 st=vec2(836.0+panel,p.y);
    vec3 plate=negativeAt(st,plateFootprint(1.0));
    float value=luma709(plate)*(1.0-smoothstep(61.0,357.0,wing-abs(separation)));
    vec3 mist=2.56*(texture(u_lightField,fn).rgb-0.5);
    float grit=grainField(framePoint(fn),317.0);
    float haze=exp2(dot(mist,vec3(1.079,0.537,0.281))+0.097*grit);
    vec3 low=gel(u_pal[1]),high=gel(u_pal[2]),hot=gel(u_pal[3]);
    vec3 white=mix(hot,vec3(1.0),0.579);
    vec3 steel=mix(vec3(0.417,0.69,0.961),white,0.39);
    vec3 c=steel*value*1.217+0.273*u_pal[0];
    float power=0.239+1.161*u_p.y;
    float key=0.671+0.247*sin(u_seed.y);
    // Begin with both banks exposed, even on very short or slow loops.
    float crossfade=sin(t)*(0.873+0.097*cos(t+key))*travel;
    float air=bell((p.y-657.0)/311.0);
    c+=power*mix(low,high,0.371)*haze*(0.0047+0.019*air);
    vec3 practical=vec3(0.0);
    const float focal=1507.0;
    vec2 principal=vec2(836.0,470.5);
    vec3 eye=normalize(vec3((p-principal)/focal,1.0));
    for(int i=0;i<6;i++){
      vec4 stop=lantern(i);
      float side=i<3?-1.0:1.0;
      float k=mod(float(i),3.0);
      stop.x+=side*wing;
      float radius=stop.z;
      float phase=0.711*k+0.391*side+key;
      float pulse=swingAt(phase,t,travel);
      float tilt=u_p.x-0.5;
      float selector=(k-1.0)*tilt;
      float fade=0.5+0.453*side*crossfade+0.069*pulse+0.219*selector;
      float gain=power*(0.129+1.127*clamp(fade,0.0,1.0));
      float rake=rakeOf(i);
      vec2 delta=p-stop.xy;
      vec2 local=turn(rake)*delta;
      float r=length(local/stop.zw);
      float footprint=aa/stop.w;
      float iris=1.0-smoothstep(0.769-0.67*footprint,0.939+0.67*footprint,r);
      float ripple=0.103*cos(45.0*r+3.1*r*r)*smoothstep(0.17,0.69,r)*bell(8.9*footprint);
      float lens=iris*(0.347+0.737*bell(r*2.03)+ripple+1.479*value);
      // Reconstruct the axis in view space from its foreshortening.
      // Project it back through the same point as the glass centre.
      vec2 pivot=(stop.xy-principal)/focal;
      vec3 source=vec3(pivot,1.0)*(18.97*focal/radius);
      vec2 along=vec2(sin(rake),cos(rake));
      float facing=stop.w/radius;
      vec3 axis=normalize(vec3(along*sqrt(1.0-facing*facing)-pivot*facing,-facing));
      float spread=0.067+0.121*u_complexity+0.023*pulse;
      Shaft beam=section(eye,source,axis,spread,9999.0);
      float forward=smoothstep(-0.173*radius,0.31*radius,dot(along,delta));
      // The housings never move. Tilt a shutter across the fixed
      // cone to favour one side of it and cue the more steeply
      // angled fixtures as the inner bank comes up.
      float across=local.x/(radius+spread*max(0.0,local.y));
      float shutter=0.63*tilt+0.093*pulse;
      float vane=0.213+0.889*bell((across+side*shutter)*1.03);
      float throwLight=beam.path*forward*beam.attenuation*vane;
      float edge=bell((beam.spread-0.731)/0.119);
      float diffusion=0.069*spot(delta/(2.771*radius))
                    +0.197*spot(delta/(1.119*radius));
      vec3 dyeLight=mix(low,high,0.509+0.337*side);
      vec3 beamLight=mix(dyeLight,hot,0.073+0.17*beam.attenuation);
      beamLight=mix(beamLight,white,0.037+0.241*beam.attenuation);
      float rim=spot(delta/(1.311*radius));
      c=mix(c,dyeLight*value*0.317,0.91*iris);
      c+=gain*dyeLight*(diffusion+0.319*value*rim)*haze;
      c+=gain*beamLight*throwLight*haze*(0.241+0.059*edge);
      float spill=0.057*spot(delta/(0.83*radius));
      vec3 bulb=mix(mix(dyeLight,hot,0.43),white,smoothstep(0.087,0.931,gain));
      practical+=bulb*gain*(1.537*lens+spill);
    }
    float ends=smoothstep(0.231,0.501,abs(fn.y-0.5));
    float limit=0.139+0.79*ends*ends;
    float peak=luma709(c)/limit;
    return c*inversesqrt(1.0+peak*peak)+practical;
  }
`;
