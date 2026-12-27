// SPDX-License-Identifier: Apache-2.0
import { MINERAL } from './mineral-light.js';
import { glsl } from './shared.js';

// A naturally scalloped wall of blue ice. Thick lobes carry more
// suspended air. The sky seen through them is softer and further
// displaced than the light seen through the thin edges.
export const GLACIAL_PRISM_SOURCE = MINERAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float scale=(u_p.x-1.0)/1.6;
    float relief=(u_p.y-0.14)/0.43;
    vec2 rnd=hash22(u_seed.zw)-0.5;
    float portrait=1.0-smoothstep(0.71,1.539,u_resolution.x/u_resolution.y);
    vec2 anchor=vec2(0.87-0.149*portrait,0.47);
    Stone ice=stoneAt(fn,anchor,vec2(0.779,0.45)+0.091*rnd,0.987-0.361*scale);
    vec3 c=textureLod(u_material,ice.st,ice.lod).rgb;
    float broad=strata(ice.st,max(ice.lod,3.731));
    float thin=smoothstep(-5.71,-0.139,broad);
    float sharp=log2(luma709(c)+0.007);
    float scatterMap=strata(ice.st,ice.lod+1.17);
    float shell=mix(sharp,scatterMap,0.571)-broad;
    vec2 face=cleavage(ice,11.3,3.73);
    vec2 seam=cleavage(ice,1.91,max(ice.lod+0.93,1.219));
    float density=sqrt(wfDensity());
    vec3 normal=normalize(vec3(-(face*0.219+0.073*density*seam)*(0.49+1.073*relief),1.0));
    float glass=smoothstep(-0.081,0.211,c.g-c.r);
    float foam=smoothstep(0.059,0.679,shell);
    float phase=lightPhase(),travel=boundedTravel(1.071,1.047);
    vec2 light=lampOrbit(0.173*u_seed.x,phase,travel);
    vec2 bounce=lampOrbit(1.17+0.139*u_seed.y,returnPhase(phase),travel);
    vec3 eye=normalize(vec3(-0.493*ice.p,1.0));
    vec3 ray=refract(-eye,normal,0.763);
    vec3 sky=reflect(-eye,normal);
    float depth=0.231+0.913*(1.0-thin);
    vec2 q=ice.p+ray.xy*depth*(0.631+1.217*relief);
    // Project the sun and a broken reflection of it through the wall.
    float u=dot(q,vec2(0.793,0.611));
    float v=dot(q,vec2(-0.611,0.793));
    float channel=0.113*brush(q*2.73+u_seed.zx);
    float slip=u-0.371*light.x-0.217*bounce.y*depth+channel;
    float drift=v+0.319*light.y+0.25*bounce.x;
    float day=bell((slip-0.291)*3.19)*bell(drift*1.317);
    float shaft=bell((slip+0.319)*7.37)*bell((drift-0.193)*1.91);
    float veil=bell((slip+0.831)*3.53)*bell(1.371*(v-0.371*bounce.y));
    vec2 strip=turn(0.379)*sky.xy+vec2(0.493*light.x,-0.417+0.239*bounce.y);
    float reflection=bell(strip.x*6.71)*bell(strip.y*2.73);
    float pool=0.317+0.391*day+0.371*shaft+0.317*veil;
    float flash=bell((slip-0.109)*11.73)*bell(1.33*drift);
    vec3 blue=dispersed(u_pal[1],0.117),cyan=gel(u_pal[2]);
    vec3 mint=dispersed(u_pal[1],-0.713);
    vec3 frost=lampColour();
    float edge=smoothstep(0.049,0.69,c.r);
    vec3 water=mix(blue,mix(cyan,mint,0.471*glass),0.391+0.549*thin);
    vec3 body=mix(water,frost,0.53*edge);
    float scatter=exp2((broad+2.53)*0.673+shell*0.577+(sharp-broad)*0.297);
    float brightness=u_p.z*(0.17+0.973*pool);
    vec3 diffuse=body*brightness*(0.017+0.119*scatter);
    diffuse+=water*(0.091*day+0.091*veil+0.071*shaft)*depth;
    float trapped=0.71*foam+0.37*thin;
    vec3 glint=frost*trapped*(0.417*reflection+0.319*flash)*u_p.z;
    float chip=smoothstep(0.17,0.89,scatterMap-broad)+0.379*edge;
    float blaze=chip*(reflection+0.619*flash+0.231*day);
    blaze*=inversesqrt(1.0+4.67*blaze*blaze);
    vec3 tip=mix(cyan,frost,0.713)*blaze*u_p.z;
    return facetReturn(diffuse,glint,tip,fn,1.41);
  }
`;