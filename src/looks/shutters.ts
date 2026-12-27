// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Pivot a bank of brushed metal blades in front of a warm cyclorama.
// The face changes apparent width once per turn. A reflected light
// sweeps twice the mechanical angle. Keep the machining marks on the
// blade even when it turns almost edge-on to the viewer.
export const SHUTTERS = SPECTRAL_LIGHT + glsl`
  float machining(vec2 at,float compression){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 texel=vec2(at.y,-at.x)*size.y/size*0.897+0.5;
    texel=1.0-abs(mod(texel,2.0)-1.0);
    float lod=log2(max(1.0,size.y*opticalPixel()*0.897/compression));
    float local=luma709(textureLod(u_material,texel,lod).rgb);
    float diffuse=luma709(textureLod(u_material,texel,max(4.31,lod)).rgb);
    float delta=log2((0.039+local)/(0.039+diffuse));
    return delta*inversesqrt(1.0+delta*delta);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.281,1.073);
    vec2 m=lampOrbit(1.913+u_seed.x,t,travel);
    vec2 n=lampOrbit(0.379+u_seed.y,-t,travel);
    float angle=0.057+0.517*u_p.x+0.067*m.y;
    vec2 q=turn(-angle)*framePoint(fn)+vec2(0.113*m.x,0.059*n.y);
    float pitch=0.317/(0.967+1.331*u_complexity);
    float slot=floor(q.x/pitch+0.5);
    float local=q.x-slot*pitch;
    vec2 seed=hash22(vec2(slot,u_seed.y));
    float drive=0.539*slot+0.13*seed.x+u_seed.w;
    float wave=sin(drive)*m.x+cos(drive)*m.y;
    float yaw=0.437+(0.187+0.601*u_p.y)*wave+0.091*n.x;
    float speed=sin(yaw),facing=max(0.079,cos(yaw));
    float width=pitch*(0.339+0.093*u_p.z);
    float thickness=0.039*pitch;
    float face=local-thickness*speed;
    float d=width*facing-abs(face);
    float end=width*facing+thickness*abs(speed)-abs(local);
    float px=opticalPixel();
    float mask=smoothstep(-px,px,end);
    float front=smoothstep(-px,px,d);
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),brass=gel(u_pal[3]);
    vec3 violet=dispersed(u_pal[1],0.531);
    vec3 chalk=lampColour();
    vec2 frame=gelPoint(fn);
    float high=frame.x-0.31*frame.y+0.491*m.x;
    float beam=bell((high-0.071)/0.39);
    float amber=bell((frame.y+0.471*frame.x+0.43*n.y+0.237)/0.29);
    float iris=bell((high+0.071)/0.131);
    float lamp=0.391+0.491*beam+0.437*amber;
    vec3 air=cool*(0.051+0.217*beam)+warm*(0.037+0.257*amber)+brass*iris*amber*0.47;
    air*=1.0-0.693*bell((end+0.007)/0.021);
    // Reflected strip lights and their flags are continuous along the
    // full length of the blade. Its ground edge has a separate return.
    float u=clamp(face/facing,-width,width);
    float grain=machining(vec2(u,q.y)+seed*2.317,facing);
    float wear=0.931+0.671*grain;
    float curve=0.173*u/width;
    float ray=2.0*yaw-0.997+0.813*q.y+curve+0.573*n.x;
    float soft=0.093+0.591*u_p.z;
    float reflection=bell(ray/soft);
    float key=grazing(ray+0.317,0.037,0.17);
    float flag=1.0-0.813*bell((ray-0.47)/0.21);
    float line=bell((ray-0.579)/0.071);
    float returnRay=bell((ray+1.13-1.63*q.y+0.419*n.y)/0.417);
    vec3 metal=dye(cool,violet,0.319+0.317*seed.y);
    vec3 glow=dye(warm,brass,0.17+0.473*seed.x);
    float mirror=0.79+0.19*smoothstep(-0.139,0.09,u);
    vec3 body=metal*(0.037+0.271*returnRay);
    body+=glow*(0.029+reflection*0.471)*mirror;
    body+=mix(chalk,glow,0.37)*key*0.391;
    body+=mix(metal,chalk,0.231)*line*0.211;
    body*=lamp*wear*flag*(1.0-0.53*bell(d/0.006));
    float angleLight=bell((ray-0.23*sign(face))/0.47);
    vec3 side=mix(cool,brass,0.713)*(0.019+0.297*angleLight*lamp);
    vec3 image=mix(air,mix(side,body,front),mask);
    float bevel=penumbra(d-0.0019,0.0017);
    float trim=penumbra(end,0.0011);
    float widthLight=0.117+0.87*angleLight+0.53*returnRay;
    vec3 shine=chalk*bevel+mix(warm,brass,0.79)*trim;
    shine*=lamp*wear*widthLight*(0.113+0.919*u_p.w);
    float shade=0.319+0.893*smoothstep(0.171,0.791,length((fn-0.5)*vec2(1.137,2.11)));
    return negativeLight(image*shade,shine*shade,fn);
  }
`;
