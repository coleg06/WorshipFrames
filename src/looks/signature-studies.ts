// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { WOVEN_LIGHT } from './woven-light.js';
import { RETURN_LIGHT } from './spectral-light.js';

// Sweep a shallow arc across a folded piece of mohair. The pile has
// a direction: dark when seen down the yarn, luminous on the grazing
// side of the roll where the back light reaches the individual tips.
export const VELVET_AURORA = WOVEN_LIGHT + RETURN_LIGHT + glsl`
  vec3 pileRoll(vec3 p,float grip) {
    float u=p.x;
    for(int j=0;j<5;j++){
      float f=u+grip*sin(u)-p.x;
      u-=clamp(f/(1.0+grip*cos(u)),-0.917,0.917);
    }
    return vec3(u,p.yz/(1.0+grip*cos(u)));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.317,1.031);
    vec2 wind=lampOrbit(u_seed.z+0.439,t,travel);
    vec2 glow=lampOrbit(u_seed.w+1.971,returnPhase(t),travel);
    vec2 p=turn(-0.417+0.137*wind.x)*framePoint(fn);
    vec3 x=vec3(p.x,1,0);
    vec3 y=vec3(p.y,0,1);
    float curve=u_p.x,softness=u_p.y,fold=u_p.z,light=u_p.w;
    vec3 billowA=weaveWave(3.419*x+1.479*y,u_seed.y+wind.y);
    vec3 bellows=weaveWave(2.817*x-2.73*y+0.793*billowA,0.877*glow.x+u_seed.z);
    vec3 lift=weaveWave(1.317*x+2.93*y-0.917*bellows,1.137*glow.y+0.73);
    vec3 pinch=weaveWave(4.183*y-2.17*x+1.193*lift,0.873*wind.x);
    vec3 surge=weaveWave(7.37*x+9.13*y-1.13*lift,0.73*glow.x);
    vec3 drift=curve*(1.139*billowA+0.497*bellows+0.213*lift);
    vec3 broad=y+drift+fold*(0.671*pinch+0.313*surge);
    float pitch=0.281+1.673*softness;
    vec3 coil=broad*(TAU/pitch)+0.913*lift;
    coil.x+=0.637*u_seed.x+0.719*glow.y;
    vec3 roll=pileRoll(coil,0.797-4.913*softness);
    vec3 crest=weaveWave(roll,0.5*PI);
    vec3 seam=weaveWave(coil*2.11+0.613*surge,0.79*glow.x);
    vec3 soft=weaveWave(roll*0.487+1.731*pinch+0.519*bellows,0.617*wind.y);
    vec3 form=weaveWave(coil*1.37-0.813*lift+1.213*bellows+0.341*surge,1.311*glow.y);
    vec3 relief=(0.037+0.843*fold)*(crest+0.097*seam+0.419*pinch+0.39*form+0.417*soft);
    relief+=0.069*lift+0.029*bellows+0.013*surge;
    vec3 normal=normalize(vec3(-relief.yz,1));
    // The warp follows the bias of the bolt. Small local wrinkles
    // can turn the normal back on itself without reversing the yarn.
    vec2 along=normalize(vec2(1.0+0.419*drift.z,-0.673*drift.y));
    vec3 yarn=yarnTangent(normal,along);
    vec3 view=normalize(vec3(-0.173*p,1));
    vec3 key=normalize(vec3(0.373*wind.x,0.87,0.41+0.171*glow.y));
    vec3 fill=normalize(vec3(-0.63,-0.617+0.417*glow.x,0.417));
    // Resolve the nap relative to broad dye variations in the cloth.
    vec2 st=vec2(p.x+0.051*bellows.x,p.y+0.31*drift.x+0.017*pinch.x);
    st.y+=0.17*(roll.x-coil.x)*pitch/TAU;
    float pile=textile(st*1.201,1.137).g;
    float dyeBed=textile(st*1.201,25.71).g;
    float nap=log2((pile+0.013)/(dyeBed+0.013));
    float lay=log2((dyeBed+0.021)/0.079);
    float grain=exp2((0.157+0.171*u_complexity)*nap+0.371*lay);
    float facing=clamp(dot(view,normal),0.0,1.0);
    float skim=pow(1.0-facing,1.713);
    float across=dot(normal,vec3(along.y,-along.x,0.0));
    float radiance=0.183*across*across+0.917*skim;
    float occlusion=smoothstep(-1.037,0.671,crest.x+0.31*pinch.x+0.243*soft.x+0.251*form.x);
    float primary=max(0.0,dot(normal,key));
    float secondary=max(0.0,dot(normal,fill));
    float catchLight=silkLobe(normal,yarn,normalize(view+key),vec2(0.297,0.337));
    float caress=silkLobe(normal,yarn,normalize(view+fill),vec2(0.249,0.347));
    float bank=bell((p.x+0.731*wind.y-0.419*p.y)/0.337);
    float sweep=bell((p.x-0.763*glow.y+0.471*p.y-0.317*lift.x)/0.431);
    vec3 emerald=gel(u_pal[1]),iris=gel(u_pal[2]),aurora=gel(u_pal[3]);
    float shade=0.293+0.313*bellows.x+0.277*lift.x+0.193*glow.x-0.313*p.y;
    vec3 body=dye(emerald,iris,shade);
    vec3 lining=dye(iris,aurora,0.31+0.41*pinch.x);
    float spotA=bell((p.x-0.117*form.x+0.591*glow.y+0.39*p.y)/0.213);
    float spotB=bell((p.x+0.117*soft.x+0.691*wind.y-0.417*p.y)/0.297);
    float field=0.119+0.641*spotA+0.87*spotB;
    vec3 shadow=body*(0.014+0.023*primary+0.015*secondary);
    vec3 direct=body*primary*(0.063+0.39*bank);
    vec3 reverse=lining*secondary*(0.027+0.217*sweep);
    vec3 fuzz=radiance*(primary*aurora*(0.191+0.737*bank)+secondary*iris*(0.331+0.731*sweep));
    float edge=0.12+0.88*occlusion;
    vec3 veil=aurora*catchLight*(0.037+0.297*bank+0.39*spotB);
    veil+=lining*caress*(0.091+0.319*sweep+0.371*spotA);
    vec3 cloth=shadow*(0.547+0.63*occlusion)*sqrt(grain)+grain*edge*(direct+reverse)*field;
    vec3 tips=(fuzz*field+veil)*light*grain*sqrt(edge);
    tips*=0.85+0.191*glow.x*wind.y;
    float meter=clothExposure(fn);
    // Resolve the small uncovered gaps between tufts in the final
    // exposure too. A scalar multiplier before the shoulder alone
    // disappears on the brightest grazing crests.
    vec3 colour=negativeLight(cloth*meter*0.89,tips*meter*mix(0.61,meter,0.47),fn);
    float fleck=tanh(0.991*nap)*smoothstep(0.037,0.317,peak3(colour));
    float textureGain=0.089+0.073*u_complexity;
    return colour*(1.0+textureGain*fleck);
  }
`;
