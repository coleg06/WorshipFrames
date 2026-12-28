// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { MOVING_AIR } from './house-lights.js';
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// Profile lanterns in the opposite wings. Each image of a shutter
// has a defined edge and a much softer falloff on the lit side. The
// hanging gauze catches one image and the cyclorama catches the other.
export const DIVIDED_WASH = SPECTRAL_LIGHT + RETURN_LIGHT + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.079,1.057);
    vec2 a=lampOrbit(1.671+u_seed.x,t,travel);
    vec2 b=lampOrbit(2.917+u_seed.w,returnPhase(t),travel);
    // Change the field of view on taller and wider screens.
    // Keep the projected diagonal and shutter cuts at physical angles.
    float aspect=u_resolution.x/u_resolution.y;
    float gateWidth=clamp(sqrt(1.779/aspect),0.419,1.97);
    vec2 p=framePoint(fn)*gateWidth;
    // The front lamp remains legible even with a bare stage.
    // Bring up the rear shutter and gauze as the layers build up.
    float layers=2.0*u_complexity;
    float spread=u_p.z;
    float tilt=atan(u_p.x);
    vec2 axis=turn(-tilt)*p;
    vec2 ip=vec2(2.37,3.11)*p+u_seed.zy;
    float farAir=carry(ip,vec2(0.937,1.91),0.191);
    float air=carry(ip*2.27+0.391*farAir,vec2(1.371,1.27),0.697);
    float haze=exp2(0.617*farAir+(0.123+0.194*layers)*air);
    float scuff=grainField(p/gateWidth,297.1)+0.711*grainField((p/gateWidth)*vec2(1.0,0.173),111.7);
    float weave=1.0+(0.091+0.082*layers)*scuff;
    vec3 gold=gel(u_pal[2]),blue=gel(u_pal[1]);
    vec3 red=dispersed(u_pal[2],-0.613);
    vec3 dusk=dispersed(u_pal[1],-0.871);
    vec3 f=mix(blue,red,smoothstep(-0.69,0.61,axis.x));
    vec3 c=0.009*f*haze;
    vec3 light=vec3(0.0);
    for(int i=0;i<2;i++){
      float side=i==0?-1.0:1.0;
      vec2 key=i==0?a:b;
      vec2 left=turn(0.103*key.x)*axis*side;
      float along=left.y+0.491*key.y;
      float line=left.x-u_p.y*0.711+0.173*key.x;
      float cone=spread*max(0.31,0.671-0.173*left.y);
      float opening=bell(along/(0.193+0.591*spread));
      float aa=length(vec2(opticalPixel()*gateWidth,0.0031+0.089*along*along));
      float d=line+0.53*cone;
      float shutter=smoothstep(-aa,aa,d);
      float shaft=shutter*bell((d-0.017*cone)/(cone*0.371));
      float beam=grazing(line-0.319*cone,0.279*cone,1.497*cone);
      float curtain=0.049+0.897*opening;
      float echo=line+0.231*left.y*side-0.197*cone;
      float wing=grazing(echo,0.0091,0.177*cone);
      vec3 dyeLight=i==0?blue:gold;
      vec3 other=i==0?dusk:red;
      vec3 spectral=mix(other,dyeLight,smoothstep(-0.73,0.413,along));
      float pool=bell((left.y-0.491*key.x+line*0.57)*2.73);
      float mist=0.31+0.69*haze;
      c+=spectral*(0.017+0.081*pool)*bell(line/(1.137*cone))*mist;
      c+=weave*curtain*(dyeLight*0.127*shaft+other*0.167*beam);
      light+=mix(spectral,lampColour(),0.073)*shaft*opening*0.671;
      light+=mix(other,dyeLight,0.317)*wing*curtain*0.317*haze*(0.19+0.81*layers);
      float lineGlow=grazing(d,aa,aa+0.069*cone);
      light+=mix(dyeLight,lampColour(),0.279)*0.197*lineGlow*pool;
      // The second image forms farther back and at a different
      // focus. The shutter closest to the lamp gives the longest fan.
      float rear=d+0.141*left.y+0.139*key.y-0.139*cone;
      float cut=0.009+0.231*cone*pool;
      float sharp=grazing(-rear,cut,cut+0.83*cone);
      float wingGlow=bell((left.y-0.451*key.y)*3.19);
      c+=sharp*wingGlow*other*0.261*weave*layers;
      float shadow=smoothstep(-0.371*cone,0.293*cone,line-0.119*left.y);
      vec3 vane=mix(other,dyeLight,shadow);
      float slit=grazing(d/gateWidth,aa/gateWidth,(0.017+0.049*cone)/gateWidth);
      light+=vane*wingGlow*slit*0.41*(0.13+0.87*layers);
    }
    float gate=smoothstep(0.119,0.847,length((fn-0.5)*vec2(1.479,1.591)));
    return negativeLight(c*u_p.w,light*u_p.w*(0.23+gate),fn);
  }
`;
