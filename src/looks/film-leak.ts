// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { glsl } from './shared.js';

// A leak exposes two layers on the same piece of film. The exposure
// rolls through a curved strip of glass. Fine silver grains and scuffs
// belong to the stock and never drift with the incoming light.
export const EDGE_LEAK = STILL_LIFE + BOUNDED_LIGHT + glsl`
  vec3 expose(vec2 p,float lod) {
    return textureLod(u_material,p,lod).rgb;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float travel=boundedTravel(1.071,1.207);
    float t=lightPhase();
    float shutter=swingAt(1.073+0.443*sin(u_seed.w),t,travel);
    float lift=swingAt(2.171+0.391*cos(u_seed.w),t,travel);
    float bend=swingAt(u_seed.y,-t,travel);
    float second=swingAt(u_seed.z+0.871,-t,travel);
    vec2 p=vec2(fn.x,1.0-fn.y);
    float aspect=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(aspect/1.778,0.291),0.927,1.557);
    float lod=log2(max(1.0,plateFootprint(min(1.0,aspect/1.778))));
    // Fine scratches are fixed on the stock. Keep their scale across
    // display sizes, even when the light leak spans a panoramic wall.
    float scan=(p.x-0.5)*aspect/1.777+0.5;
    vec2 film=vec2(0.891-abs(mod(scan-0.109,1.564)-0.782),p.y);
    float grainLod=log2(max(1.0,plateFootprint(1.0)));
    vec3 stock=expose(film,grainLod);
    vec3 veil=expose(film,max(3.971,grainLod));
    vec3 red=gel(u_pal[1]),blue=gel(u_pal[2]),key=gel(u_pal[3]);
    float depth=u_p.x;
    float curve=u_p.y;
    float prism=u_p.z;
    float bloom=u_p.w;
    float y=p.y-0.53+0.371*lift;
    float v=0.617-p.y+0.291*bend;
    float gate=0.819+0.531*shutter;
    float fog=0.751+0.53*second;
    float wash=brush(vec2(y*2.47,0.431*bend)+u_seed.zy);
    float reach=(0.391+0.89*depth+0.179*gate)/scale;
    float tail=(0.317+1.091*depth+0.217*fog)/scale;
    // Parallax between the two internal images of the open gate.
    // Stay on each half of the stock so neither edge repeats.
    float left=p.x*(1.0+(0.267*y+0.217*wash)*curve)/reach;
    float right=(1.0-p.x)*(1.0-0.379*curve*v)/tail;
    float across=clamp(p.y*0.813+0.091+0.079*bend,0.0,1.0);
    float da=max(2.137,lod);
    float db=max(4.371,lod);
    vec3 cloud=expose(vec2(min(0.413,left),across),da);
    vec3 arc=expose(vec2(1.0-min(0.373,right*0.757),across),da);
    vec3 scatter=expose(vec2(min(0.413,left*0.59),across),db);
    float bleed=bell((p.x-0.021)*4.319);
    float leftEdge=(0.177+0.571*gate*bell(y*2.713))*bleed;
    // The three emulsions meter exposure. Their colour comes from
    // the selected gels, including low-chroma Ash and Silver.
    vec3 warmth=mix(red,gel(red*key),0.717*smoothstep(0.013,0.39,cloud.r));
    vec3 honey=mix(key,gel(red*key),0.511);
    vec3 light=warmth*(0.617*cloud.r+0.571*scatter.r*bloom)*leftEdge;
    light+=honey*cloud.g*(0.331+1.473*gate)*leftEdge;
    light+=key*0.073*cloud.g*cloud.g*leftEdge;
    // A weak secondary reflection at a different incidence, with
    // separation between the far red and far blue image of the edge.
    float a=left-0.311*curve*pow(max(0.0,0.593-y),2.0)-0.039*gate;
    float cut=0.0031+0.013*bloom+0.017*length(vec2(y,0.173))+filmPixel();
    float redRay=bell((a+0.013*prism)/cut);
    float blueRay=bell((a-0.031*prism)/(1.41*cut));
    float band=0.331*gate*bell((y+0.221)*3.39)*bleed;
    light+=band*(warmth*redRay+honey*blueRay);
    light+=red*0.173*bleed*gate*bell((a-0.049)*7.31)*bell((y+0.371)*2.31);
    vec3 cyan=mix(blue,gel(blue*key),0.371*smoothstep(0.01,0.33,arc.b));
    float flare=0.091+0.539*bell(v*3.791);
    float cutback=bell(right*4.37);
    light+=fog*cutback*(arc.b*0.847+arc.g*0.391)*cyan;
    light+=fog*cutback*key*(arc.r*0.119+arc.g*arc.g*0.619);
    float bow=right-curve*(0.139-0.313*v*v)+0.061*bend;
    float gleam=bell((bow+0.031*prism)/(0.011+0.039*bloom+0.139*length(vec2(v,0.173))));
    light+=cyan*flare*gleam*cutback*(0.119+0.29*fog);
    float fine=length(vec2(0.00855,filmPixel()/(aspect*tail)));
    float trace=0.00855/fine*bell((bow-0.021*prism)/fine);
    light+=mix(blue,key,0.411)*flare*0.073*trace*cutback;
    light+=blue*0.053*bell(right*6.21)*fog*(1.0+0.279*wash);
    vec2 s=framePoint(fn);
    float dyes=brush(s*vec2(1.513,1.79)+u_seed.xy+0.237*vec2(shutter,lift));
    vec3 shadow=mix(red,blue,0.5+0.341*bend);
    light+=shadow*0.013*exp2(1.831*dyes)*bell((s.y-0.451*lift)*2.73);
    light+=u_pal[0]*0.57+mix(red,blue,p.x)*0.153*luma709(expose(p,lod));
    float dust=log2((0.0073+luma709(stock))/(0.0073+luma709(veil)));
    float weight=0.493+0.617*u_complexity;
    float grain=grainField(s,391.131);
    light*=exp2((dust*0.941+grain*0.279)*weight);
    float luma=max(luma709(light),0.137*peak3(light));
    float cap=0.123+0.189*bell(p.x/0.029)+0.119*bell((1.0-p.x)/0.011);
    cap+=0.389*bell(p.x/0.011)*bell(y*3.179);
    return light*inversesqrt(1.0+(luma/cap)*(luma/cap));
  }
`;
