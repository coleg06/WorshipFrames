// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_WASH } from './colour-wash.js';

// Pull the focus through two planes of airborne colour. A pair of
// raking lights skims a folded scatterer. Its lip catches a thin line
// of lime before the second light falls away into the haze.
export const NEON_HAZE = LANTERN_WASH + glsl`
  float stageAir(vec2 p) {
    float a=brush(p);
    float b=brush(2.137*turn(1.07)*p+0.513*a+u_seed.wz);
    return a+0.277*b+u_complexity*0.071*brush(4.29*p+0.53*b);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.437,1.053);
    vec2 m=lampOrbit(u_seed.y+0.419,t,span);
    vec2 n=lampOrbit(u_seed.z+0.91,2.0*t,span);
    float breath=u_p.z,flow=u_p.y;
    vec2 p=lanternField(fn);
    vec2 q=turn(-0.631+0.093*m.x)*p;
    vec2 fog=vec2(q.x*1.793,q.y*3.171)+u_seed.xw+flow*m;
    float haze=stageAir(fog);
    float edge=stageAir(1.891*fog+0.39*haze-1.39*flow*n);
    vec3 violet=gel(u_pal[1]),cyan=gel(u_pal[2]),lime=gel(u_pal[3]);
    vec3 blue=dispersed(u_pal[2],0.739);
    float sweep=q.x-1.13*flow*m.x;
    float key=bell((sweep-0.191)*2.53);
    float wash=bell((sweep+0.193+0.239*n.x)*2.13);
    float layer=q.y+0.031*haze+0.049*sin(q.x*3.0+0.371*m.x);
    float nearSide=layer+0.319-0.39*flow*n.y-0.039*sin(4.73*q.x+0.79*m.x);
    float top=0.219+0.19*q.x*q.x+0.51*flow*m.y;
    float farSide=layer-top;
    float pulse=exp2(0.713*breath*n.x+0.791*haze-0.317*edge);
    float cove=bell((farSide+0.171)*6.73);
    float beam=grazing(nearSide-0.021,0.153,0.073);
    vec3 c=blue*(0.011+0.067*cove)*exp2(0.631*haze);
    c+=violet*beam*(0.267+0.737*wash)*pulse;
    c+=cyan*grazing(farSide,0.071,0.259)*(0.179+0.331*key);
    float sharp=0.041+0.049*(0.5+0.43*n.x)+0.031*(1.0-key);
    float lip=farSide-0.089+0.033*sin(3.971*q.x+0.31*n.y);
    vec3 hot=cyan*penumbra(farSide+0.013,sharp)*(0.171+0.43*key);
    vec3 edgeTint=dye(cyan,lime,0.419);
    float lipFocus=penumbra(lip,0.091+0.039*(1.0-key));
    hot+=edgeTint*lipFocus*key*key*pulse*0.319;
    float glide=nearSide+0.061-0.069*q.x-0.013*edge;
    vec3 pink=dispersed(u_pal[1],0.691);
    hot+=pink*penumbra(glide,0.041)*wash*0.531;
    hot+=mix(blue,violet,0.47)*grazing(glide-0.11,0.051,0.19)*pulse*0.193;
    float point=bell((sweep-0.191)*8.17)*penumbra(lip,0.027);
    return lanternPrint(c*exp2(0.719*haze+0.193*edge),hot,fn)+glintExposure(edgeTint*point*0.139,fn);
  }
`;

// Prism on a curved, brushed mirror. Sample its two wide reflections
// and their narrower spectral edges at different distances from the
// focus. The reflected source bends back into the bottom corner.
export const SPECTRUM = LANTERN_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.479,1.043);
    vec2 m=lampOrbit(u_seed.w+0.791,t,span);
    vec2 n=lampOrbit(u_seed.y+0.379,2.0*t,span);
    float flow=u_p.y,breath=u_p.z;
    vec2 p=turn(-0.681+0.17*breath*m.y)*lanternField(fn);
    vec2 q=p+flow*vec2(0.79*n.x,m.y*0.63);
    float cloud=brush(q*2.41+u_seed.xy+flow*m);
    float dapple=brush(q*vec2(2.7,4.71)+u_seed.zw+0.59*cloud-flow*n);
    float mid=q.y+0.287*q.x*q.x+0.63*flow*m.x*q.x+0.051*cloud;
    float spanY=0.273+0.119*cos(4.71*q.x+breath*n.x)+0.031*dapple;
    float top=mid-spanY;
    float bottom=mid+spanY;
    float window=bell((q.x+0.31*m.y-0.119)*2.93);
    float low=bell((q.x+0.37*n.x+0.317)*2.47);
    vec3 jade=gel(u_pal[1]),pink=gel(u_pal[2]),orange=gel(u_pal[3]);
    vec3 blue=dispersed(u_pal[1],1.187);
    vec3 red=dispersed(u_pal[2],0.739);
    vec3 c=blue*(0.009+0.061*bell((mid-0.147)*6.71));
    c+=jade*grazing(top,0.111,0.31)*(0.113+0.731*low);
    c+=pink*grazing(bottom,0.37,0.081)*(0.113+0.579*window);
    float key=bell((q.x-0.579+0.67*flow*m.y)*3.911);
    float split=top+0.081+0.039*dapple;
    float bar=bottom-0.113+0.053*cloud;
    float glint=0.017+0.039*(0.53+0.39*m.y);
    float returnPath=bottom+0.041-0.103*q.x*q.x-0.139*q.x+0.039*dapple;
    float glimmer=exp2(1.179*cloud+0.379*dapple);
    vec3 hot=mix(orange,red,0.591)*grazing(bar,0.071,0.135)*low*0.371;
    hot+=red*penumbra(bar-0.051,glint+0.043)*window*0.279;
    hot+=blue*penumbra(split,0.059)*low*glimmer*0.571;
    hot+=jade*penumbra(split-0.053,glint)*low*low*(0.131+0.484*u_complexity);
    hot+=mix(orange,red,0.541)*grazing(returnPath,0.073,0.139)*key*0.617;
    hot+=orange*penumbra(returnPath-0.037,0.041)*key*key*(0.223+0.712*u_complexity);
    float lines=grainField(vec2(q.x*0.151,mid),91.0);
    return lanternPrint(c*exp2(0.639*dapple),hot*(1.0+0.139*u_complexity*lines),fn);
  }
`;
