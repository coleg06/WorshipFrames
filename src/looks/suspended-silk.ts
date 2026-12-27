// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT } from './spectral-light.js';
import { WOVEN_LIGHT } from './woven-light.js';

// A length of suspended silk, seen from below. The fabric collects at
// the far end of the canopy. Divide the material coordinate by its
// hanging span, carrying its derivative so the highlights converge too.
export const CANOPY = WOVEN_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(3.19,1.071);
    vec2 m=lampOrbit(4.117+u_seed.z,phase,travel);
    vec2 n=lampOrbit(2.71+u_seed.x,returnPhase(phase),travel);
    vec2 p=framePoint(fn);
    float tilt=-0.419+0.171*m.x;
    vec2 sheet=turn(tilt)*p+vec2(0.137*n.y,-0.043*m.y);
    vec3 x=vec3(sheet.x,1,0),y=vec3(sheet.y,0,1);
    float flow=u_p.y;
    float count=u_p.x;
    float detail=0.29+0.831*u_complexity;
    vec3 gust=weaveWave(3.13*x+0.617*y,1.317*m.y+u_seed.w);
    vec3 lift=weaveWave(4.311*x-1.731*y,1.21*n.x+0.937*m.x);
    vec3 swell=weaveWave(1.79*x,-0.51+0.37*n.y);
    vec3 line=y+flow*(0.457*gust+0.217*lift)+0.213*swell;
    float reach=tanh(1.473*sheet.x);
    float inverse=1.071+0.493*reach;
    vec3 drape=line*inverse;
    drape.y+=0.493*1.473*(1.0-reach*reach)*line.x;
    vec3 fold=5.417*count*drape;
    fold.x+=0.719*m.x+0.311*n.y;
    vec3 tucked=weaveWave(fold*1.31-1.67*x,0.479*n.x);
    vec3 pleat=weaveWave(fold+0.317*tucked-0.717*gust,0.713*n.y);
    vec3 rib=weaveWave(2.31*fold+1.171*lift,0.817*m.x);
    vec3 sail=0.143*pleat+0.063*weaveWave(pleat*1.71,0.37)+0.031*rib*detail;
    vec3 height=(sail+0.061*gust+0.091*swell)/count;
    vec3 normal=normalize(vec3(-turn(-tilt)*height.yz,1.0));
    vec3 strand=yarnTangent(normal,vec2(cos(tilt),-sin(tilt)));
    float blur=u_p.w;
    vec3 over=normalize(vec3(0.49*n.x,0.79+0.317*m.y,0.419));
    vec3 side=normalize(vec3(-0.217+0.497*m.x,-0.817+0.137*n.y,0.617));
    float soft=silkLobe(normal,strand,over,vec2(0.717,0.217*blur));
    float sharp=silkLobe(normal,strand,over,vec2(0.613,0.057*blur));
    float other=silkLobe(normal,strand,side,vec2(0.69,0.129*blur));
    vec2 along=vec2(sheet.x,drape.x+0.317*height.x);
    vec3 threads=textile(0.871*along,1.37*blur);
    float fibre=0.561+1.13*luma709(threads);
    float window=bell((sheet.x+0.517*n.x+0.371*line.x)/0.731);
    float reflectance=0.31+0.673*max(0.0,dot(normal,over));
    float face=0.49+0.49*pleat.x;
    float overlap=0.137+0.913*smoothstep(-0.131,0.163,sail.x);
    vec3 teal=gel(u_pal[1]),warm=gel(u_pal[2]),light=gel(u_pal[3]);
    float colour=smoothstep(-0.63,0.61,0.83*sheet.x-0.91*sheet.y+0.197*gust.x+0.239*m.y);
    vec3 cloth=dye(teal,warm,colour);
    float seam=4.0*colour*(1.0-colour);
    cloth=mix(cloth,teal,0.37*seam);
    vec3 lamp=mix(light,cloth,0.391+0.371*window);
    float rim=1.0-normal.z;
    vec3 body=cloth*(0.027+overlap*(0.183+0.21*window)*reflectance);
    body+=lamp*(0.019+0.153*window)*rim*face;
    vec3 transmission=lamp*(soft*0.237+sharp*(0.191+0.619*window));
    transmission+=mix(cloth,light,0.37)*other*(0.123+0.491*(1.0-window));
    float thread=0.47+0.917*face;
    float veil=clothExposure(fn);
    // Let the bright silk retain the colour and structure of its
    // individual strands across the full span of the softbox.
    vec3 radiance=(body+transmission*fibre*thread*u_p.z)*fibre*veil;
    return dyedCloth(radiance,fn);
  }
`;
