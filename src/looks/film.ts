// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_LIGHT } from './spectral-light.js';

// A daylight leak reaches the emulsion from one side of the aperture.
// Project the near and reflected images through a curved piece of glass.
// Their axes stay coupled, while dispersion opens the cold return.
// Keep the broad halation separate from the narrow line of focus.
export const LIGHT_LEAK = LANTERN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.493,1.037);
    vec2 m=lampOrbit(u_seed.z+0.313,t,span);
    vec2 n=lampOrbit(u_seed.y+1.13,2.0*t,span);
    float focus=u_p.y,split=u_p.z,power=u_p.w;
    float wide=smoothstep(0.47,1.93,u_resolution.x/u_resolution.y);
    vec2 p=turn(u_p.x)*(fn-0.5)*vec2(0.947+0.791*wide,1.0);
    vec2 q=p-vec2(0.137*m.x,0.091*m.y);
    vec3 red=gel(u_pal[2]),blue=gel(u_pal[1]),sun=gel(u_pal[3]);
    vec3 amber=dye(red,sun,0.531);
    vec3 indigo=dispersed(u_pal[1],0.537);
    float cloud=brush(p*2.713+u_seed.yx+0.31*n);
    float ripple=brush(p*vec2(2.71,4.39)+u_seed.zw+0.37*cloud-0.31*m);
    float source=exp2(0.791*cloud+0.513*n.x);
    vec3 c=indigo*(0.009+0.019*spot(q*1.71+0.71*m));
    vec3 hot=vec3(0);
    for(int i=0;i<2;i++){
      bool nearGate=i==0;
      float side=nearGate?1.0:-1.0;
      float angle=nearGate?(-0.211+0.141*m.y):(0.337+0.151*n.x);
      vec2 image=vec2((0.39+0.291*wide)+0.107*n.x,0.153+0.149*m.y);
      vec2 r=turn(angle)*(side*q-image);
      float along=r.y+0.03*ripple;
      float curve=0.473+0.157*n.y;
      float across=r.x+along*along*curve+0.017*cloud;
      float z=focus*(0.91+0.171*m.y);
      float shine=bell((along+0.043)*2.739);
      float edge=bell((along+0.21+0.117*m.x)*5.371);
      float d=split*(0.093+0.049*shine);
      float beam=grazing(across,0.081*z,0.239*z);
      float returnBand=grazing(across+d+0.037*along,0.137*z,0.073*z);
      float burn=bell((across-0.057)/(0.417*z));
      vec3 warm=nearGate?red:blue;
      vec3 cool=nearGate?mix(red,indigo,0.281):indigo;
      vec3 clip=nearGate?amber:dispersed(u_pal[1],-0.473);
      float gain=nearGate?source:(1.163-0.491*m.y);
      c+=warm*(0.117*burn+0.417*beam)*gain*shine;
      // A stronger internal reflection supports the fine emulsion
      // detail even when the grain is smaller than a screen pixel.
      c+=cool*returnBand*gain*(0.091+0.176*u_complexity)*shine;
      float flare=penumbra(across-0.019*ripple,0.061*z);
      float inner=penumbra(across+d*0.81,0.057*z);
      hot+=clip*flare*(0.131*shine+0.493*edge)*gain;
      hot+=cool*inner*edge*(0.051+0.244*u_complexity);
      float sharp=penumbra(across+0.013+0.017*cloud,0.051*z);
      hot+=(nearGate?mix(amber,sun,0.7):clip)*sharp*edge*edge*gain*0.361;
    }
    // A grazing plane at the edge catches a brighter, shorter leak.
    float y=p.y-0.207*m.y;
    float slope=p.x+0.219*y+0.371*y*y+0.031*ripple;
    float run=slope-0.377-0.191*wide+0.113*n.x;
    float edgeLight=grazing(run,0.067*focus,0.191*focus);
    float blaze=spot(vec2((y-0.213)*3.971,run*4.91));
    hot+=amber*blaze*edgeLight*source*0.291;
    float glint=penumbra(run,0.021*sourceRadius())*bell((y-0.213)*9.731);
    vec3 spec=glintExposure(mix(sun,vec3(1.0),0.17)*glint*power*0.311,fn);
    // Late reflection in the rear element, soft and off axis.
    float trail=q.y+0.291*q.x+0.091*cloud+0.191*n.y;
    c+=mix(blue,red,0.57)*grazing(trail,0.31,0.093)*0.031;
    float grain=grainField(p,417.0);
    return lanternExposure(c*power*(1.0+0.139*grain*u_complexity),hot*power,fn,1.091)+spec;
  }
`;
