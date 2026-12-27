// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT } from './spectral-light.js';
import { WOVEN_LIGHT } from './woven-light.js';

// Shot silk. The weft and the warp are different colours. The handedness
// of each roll determines which threads pick up the long strip light.
export const OPAL = WOVEN_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(2.07,1.117);
    vec2 m=lampOrbit(0.497+u_seed.y,phase,travel);
    vec2 n=lampOrbit(2.917+u_seed.z,returnPhase(phase),travel);
    float count=u_p.x;
    float curl=u_p.z;
    float weight=0.47+0.671*u_complexity;
    vec2 p=framePoint(fn);
    float tilt=0.419+0.219*n.y;
    vec2 sheet=turn(tilt)*p+curl*(0.21*m+0.137*n);
    vec3 x=vec3(sheet.x,1,0),y=vec3(sheet.y,0,1);
    vec3 bow=weaveWave(1.91*x,0.71*n.x+u_seed.w);
    vec3 swell=weaveWave(4.13*x+1.31*y,1.177*m.y);
    vec3 wind=weaveWave(3.019*y-1.73*x,0.91*n.y);
    vec3 small=weaveWave(4.31*y+3.71*x,0.919*n.x);
    vec3 line=y+curl*(0.173*bow+0.191*swell+0.207*wind+0.079*small);
    vec3 fold=line*count*6.17;
    fold.x+=1.317*m.x;
    vec3 pleat=weaveWave(1.71*fold+0.31*x+1.17*wind,TAU*0.25);
    vec3 ripples=weaveWave(3.17*fold-2.13*swell,0.93*m.y+TAU*0.25);
    vec3 billowing=weaveWave(fold+0.617*wind+0.317*pleat,0.0);
    vec3 crease=0.617*billowing+0.383*weaveWave(1.731*billowing,0.31);
    vec3 section=0.161*crease+weight*(0.037*pleat+0.0091*ripples);
    vec3 height=(section+0.073*swell+0.061*bow)/count;
    float arc=line.x,sweep=bow.x,crosswind=wind.x;
    float relief=section.x,roll=billowing.x,h=height.x;
    vec3 normal=normalize(vec3(turn(-tilt)*(-height.yz),1.0));
    vec3 strand=yarnTangent(normal,vec2(cos(tilt),-sin(tilt)));
    vec3 light=normalize(vec3(0.317+0.471*n.x,0.531+0.493*m.y,0.937));
    vec3 edge=normalize(vec3(-0.819,0.53*m.x-0.211,0.547));
    float key=silkLobe(normal,strand,light,vec2(0.813,0.137));
    float streak=silkLobe(normal,strand,edge,vec2(0.617,0.119));
    float fibre=silkLobe(normal,cross(normal,strand),light,vec2(0.81,0.171));
    float sheen=1.0-max(0.0,normal.z);
    float occlusion=0.091+0.917*smoothstep(-0.139,0.131,relief);
    vec2 grain=vec2(sheet.x+0.071*sweep,sheet.y+0.37*(arc-sheet.y)+0.619*h);
    vec3 raw=textile(grain*0.791,0.913);
    float glint=0.419+1.191*luma709(raw);
    float interference=u_p.y*(2.319*sheen+0.439*sweep+0.497*roll+1.37*crosswind-0.713*sheet.x);
    float shift=0.5+0.49*sin(interference+0.917*raw.r-0.617*raw.g);
    vec3 aqua=gel(u_pal[1]),rose=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 colour=dye(aqua,rose,shift);
    vec3 coat=dye(rose,aqua,0.5+0.49*cos(interference*0.719));
    float bounce=0.37+0.63*smoothstep(-0.71,0.91,dot(normal,light));
    float fill=0.29+0.71*bell((p.x+0.87*n.x+0.319*p.y)/0.719);
    float grazing=1.0-smoothstep(0.037,0.891,dot(normal,light));
    float cone=0.39*length(fwidth(normal));
    float blur=sqrt(0.031*0.031+cone*cone);
    float reflection=0.031*bell((dot(normal,edge)-0.919)/blur)/blur;
    float bright=bell((dot(normal,light)-0.733)/0.091);
    float dim=0.619+0.381*smoothstep(-0.39,0.37,p.y+0.131*sweep);
    vec3 c=colour*(0.023+0.277*occlusion*bounce)*(0.337+0.719*fill);
    c*=dim*(1.0-0.77*grazing);
    c+=coat*u_p.w*(0.071*sheen+0.091*key);
    vec3 gloss=mix(pearl,coat,0.391)*key*(0.213+0.717*fill);
    gloss+=mix(pearl,colour,0.431)*streak*(0.237+0.39*weight);
    gloss+=pearl*fibre*0.279;
    gloss+=coat*bright*fill*0.179+pearl*reflection*0.317;
    float meter=clothExposure(fn);
    return negativeLight(c*glint*meter,gloss*u_p.w*occlusion*glint*glint*meter,fn);
  }
`;
