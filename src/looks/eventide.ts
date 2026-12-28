// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FILM_PIXEL } from './film-gate.js';
import { MOVING_AIR } from './house-lights.js';
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// A long lens across ridges at dusk. Hold the tree line still. In the
// negative the haze between the ridges is cooler and lighter than the
// slopes, so it receives more of the light moving along the valleys.
export const EVENTIDE = SPECTRAL_LIGHT + RETURN_LIGHT + FILM_PIXEL + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    vec2 size=vec2(textureSize(u_material,0));
    float span=min(size.y*0.797,size.x*0.983/aspect);
    vec2 field=span*vec2(aspect,1.0);
    // Map the full control to the available headroom without dead
    // zones at the ends of the travel on taller screens.
    float height=clamp((u_p.x+0.93)/0.46,0.0,1.0);
    float low=max(0.0,423.0-0.663*span);
    float high=min(size.y-span,423.0-0.249*span);
    float crop=mix(low,high,height);
    float offset=0.5+0.397*sin(u_seed.y);
    vec2 pixel=vec2((size.x-field.x)*offset,crop)+field*vec2(fn.x,1.0-fn.y);
    float lod=log2(max(1.0,span*filmPixel()));
    vec3 land=textureLod(u_material,pixel/size,lod).rgb;
    vec2 p=(pixel-vec2(836.0,399.0))/941.0;
    float t=lightPhase(),travel=boundedTravel(1.049,1.061);
    vec2 key=lampOrbit(0.43+0.27*sin(u_seed.z),t,travel);
    vec2 fall=lampOrbit(1.37+u_seed.w,returnPhase(t),travel);
    float value=luma709(land);
    // Colour and local relief separate warm sky from the ridges.
    float sky=smoothstep(0.069,0.201,value)*smoothstep(-0.119,0.197,land.r-land.b);
    float ridge=smoothstep(-0.063,0.107,p.y);
    float slope=p.y+u_p.z*0.911*p.x;
    float sweep=p.x-0.61*key.x+0.39*slope;
    float blaze=bell(sweep*2.71);
    float band=bell((slope+0.079+0.053*key.y)/(0.913*u_p.y));
    // The last light stays low over the same headland. High cloud
    // changes its intensity, while low cloud moves through the saddles.
    float bearing=0.427*sin(u_seed.x+1.731)+0.049*key.x;
    float window=bell((p.x-bearing)/(0.571+0.139*fall.x));
    float ember=window*bell((p.y+0.023+0.011*fall.y)*16.37);
    vec3 indigo=gel(u_pal[1]),apricot=gel(u_pal[2]),white=lampColour();
    // Retain the relative brightness of the palette stops. In a
    // muted palette the sky is lit later into the evening.
    float skyPower=sqrt(peak3(u_pal[2]));
    float fillPower=sqrt(peak3(u_pal[1]));
    vec3 shade=mix(indigo,dispersed(indigo,-0.471),0.719);
    vec3 reflected=dispersed(apricot,-0.669);
    vec3 tint=mix(shade,mix(apricot,reflected,0.469),sky);
    float strength=0.433+0.217*fillPower+0.491*skyPower;
    vec3 ground=mix(land,tint*value*1.831,0.591)*strength;
    vec3 light=ground*(0.583+0.293*blaze+0.121*fall.y);
    light+=shade*(1.0-ridge)*(0.013+0.039*blaze)*fillPower;
    light+=mix(reflected,apricot,window)*band*sky*(0.041+0.211*blaze)*skyPower;
    light+=mix(apricot,white,0.469)*sky*ember*(0.149+0.113*key.y)*skyPower;
    // The underside of the highest streaks still sees the sun.
    // Let these thin clouds travel more slowly than the low fog.
    vec2 highAir=vec2(p.x*2.61,(p.y-0.031*p.x)*29.71)+u_seed.xy;
    float cloud=carry(highAir,vec2(0.87,0.291),0.69);
    float streak=smoothstep(0.063,0.631,cloud)*bell((p.y+0.137)*10.19);
    float top=1.0-smoothstep(-0.069,-0.017,p.y);
    light*=1.0-0.417*streak*top;
    light+=reflected*top*streak*skyPower*(0.031+0.131*blaze);
    vec2 detail=p*vec2(3.71,31.77)+u_seed.zw;
    float middle=carry(detail,vec2(2.071,0.937),0.171);
    float front=carry(detail*1.873+vec2(0.391,0.631)*middle,vec2(3.79,0.631),0.573);
    float vapour=exp2(2.731*middle+1.921*front*u_complexity);
    float veil=luma709(textureLod(u_material,pixel/size,max(lod,4.7)).rgb);
    float relief=smoothstep(-0.011,0.029,value-veil);
    float hollow=relief*ridge*smoothstep(0.027,0.073,value);
    float pool=bell((slope-0.191-0.129*fall.x)/(1.173*u_p.y));
    vec3 mist=mix(shade,mix(white,apricot,0.27*window),0.37+0.41*blaze);
    float depth=hollow*pool*vapour*(0.137+0.291*band+0.179*blaze);
    vec3 haze=mix(mist,white,0.317*window)*strength;
    light=mix(light,haze,0.69*(1.0-exp(-1.19*depth)));
    // Keep detail in the foreground as well as the glowing sky.
    vec3 chroma=light-vec3(luma709(light));
    light=max(vec3(0.0),light+0.137*chroma);
    return exposeGel(0.13*u_pal[0]+u_p.w*light,fn);
  }
`;
