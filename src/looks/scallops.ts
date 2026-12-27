// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Reflector shells with staggered pivots. Each shell casts a broad
// penumbra back onto the preceding one, under a tighter contact line.
export const CASCADE = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.373,1.031);
    vec2 m=lampOrbit(u_seed.y+0.671,t,travel);
    vec2 n=lampOrbit(u_seed.w+2.313,-t,travel);
    vec2 p=gelPoint(fn);
    float tall=1.0-smoothstep(0.571,1.47,u_resolution.x/u_resolution.y);
    p.x*=1.0+0.827*tall;
    vec2 v=turn(0.713+0.081*m.y)*p;
    float spread=(0.031+0.363/u_p.x)*(0.731+0.517*u_complexity);
    float aa=0.831*opticalPixel();
    vec3 violet=gel(u_pal[1]),aqua=gel(u_pal[2]);
    vec3 blue=dispersed(u_pal[2],1.113),steel=lampColour();
    float sky=spot((p-vec2(0.511+0.331*n.y,0.497))*vec2(2.831,4.913));
    float lower=spot((p-vec2(0.739+0.23*m.y,-0.319))*vec2(3.17,4.71));
    vec3 c=violet*(0.017+0.189*sky)+aqua*(0.013+0.119*lower);
    vec3 light=vec3(0);
    float plain=1.0+0.097*grainField(p,493.0)+0.089*grainField(p,173.0);
    for(int i=0;i<8;i++){
      float k=float(i),f=k/7.0;
      float hinge=0.717*k+0.719*m.x-0.519*n.y;
      float rise=0.037*m.y+0.067*cos(hinge)+0.061*n.x*cos(0.917*k);
      float lean=-0.573+0.817*f+0.139*m.x-0.097*sin(hinge);
      float radius=1.741-0.973*f;
      vec2 q=v-vec2(lean,(3.371-k)*spread+rise-radius);
      vec2 metric=vec2(0.791+0.13*f,1.0);
      q*=metric;
      float r=length(q);
      vec2 normal=q/max(r,0.0001);
      float d=(r-radius)/max(0.5,length(normal*metric));
      float width=0.019*u_p.y;
      float cover=1.0-smoothstep(-aa,aa,d);
      float shadow=1.0-0.79*exp(-max(0.0,d)/(0.29*spread));
      float inner=1.0-0.879*exp(-abs(d-0.001)/0.007);
      float x=normal.x-0.411*m.x+0.091*n.y-0.391+0.059*k;
      float strip=bell(x/0.141),spotlight=bell((x+0.249)/0.291);
      float key=0.391+0.239*sin(2.341*normal.x+0.41*k+0.851*m.y)+0.371*spotlight;
      float reverse=bell((normal.x+0.773-0.241*n.y)/0.173);
      float v1=smoothstep(0.131,0.91,f+0.091*n.x);
      vec3 ink=dye(violet,aqua,v1);
      vec3 back=mix(blue,ink,0.453);
      vec3 alloy=mix(steel,ink,0.431);
      float toe=bell((d+0.191*spread)/(0.573*spread));
      float crest=penumbra(d+0.33*width,width*0.329);
      float hair=penumbra(d+0.149*width,width*0.071);
      float skirt=bell((d+0.71*width)/(0.371*width));
      vec3 face=ink*(0.019+0.37*key*toe+0.201*strip*toe);
      face+=back*(0.071+0.147*reverse)*bell(d/(spread*1.37));
      face+=ink*reverse*0.123+alloy*(0.09*strip+0.123*spotlight)*skirt;
      face*=1.0-0.491*bell((d+width)/(width*0.139));
      vec3 lamp=alloy*(0.053+0.547*strip+0.23*reverse)*crest;
      lamp+=mix(ink,steel,0.371)*hair*(0.057+1.131*strip+0.571*reverse);
      lamp+=ink*(0.173*strip+0.141*reverse)*bell(d/(0.13*spread));
      c=mix(c*shadow*inner,face*plain,cover);
      light=light*(1.0-cover)*shadow+lamp;
    }
    float middle=length((fn-vec2(0.53,0.49))*vec2(1.071,2.31));
    float veil=0.317+0.683*smoothstep(0.19,0.79,middle);
    return negativeLight(c*veil,light*veil,fn);
  }
`;
