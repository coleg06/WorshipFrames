// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SILK_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// Sweep a prism across a single drape. The transmitted light follows the
// fall of the drape, the narrow reflection follows the turn of the top.
// Keep both functions of the same free edge so they do not drift apart.
export const AURORA_PRISM = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.431,1.043);
    vec2 m=lampOrbit(u_seed.z+1.37,t,travel);
    vec2 n=lampOrbit(u_seed.x+0.931,t*2.0,travel);
    vec2 p=(fn-0.5)*vec2(1.49,1.0);
    vec2 q=turn(-0.37+0.251*m.y)*p;
    float twist=u_p.z;
    float x=q.x+0.219*m.x+0.479*q.y*twist*(q.y-0.419*n.y);
    float haze=brush(vec2(2.71*x+u_seed.x,1.913*q.y+0.193*n.y+u_seed.y));
    float roll=x*u_p.x+0.871*m.y+0.371*twist*haze;
    float lean=sin(roll);
    float away=0.5+0.5*cos(roll+0.79*n.y);
    float freeEdge=0.131+0.073*m.y+0.147*lean+twist*0.223*x;
    float y=q.y-freeEdge;
    float scale=u_p.y*(0.721+0.361*away);
    float skirt=grazing(y,0.391*scale,scale*1.41);
    float edge=y+scale*(0.137+0.391*away);
    float under=grazing(edge,scale,0.397*scale);
    float burnish=bell(3.49*x-0.97*n.x+0.49*m.y);
    vec3 plum=gel(u_pal[1]);
    vec3 ice=dispersed(u_pal[1],-0.879);
    vec3 iris=gel(u_pal[2]);
    vec3 ink=mix(plum,ice,away);
    vec3 c=ink*(0.023+0.093*spot(p*vec2(1.91,1.39)-0.237*n));
    float lightLeak=brush(vec2(6.371*x-0.91*q.y+0.47*m.x,u_seed.x+0.21*n.y));
    c+=mix(plum,iris,0.479+0.411*lean)*skirt*(0.113+0.319*away+0.121*lightLeak);
    c+=ice*under*(0.079+0.231*burnish);
    c+=iris*grazing(y-scale*0.673,0.319*scale,scale)*(0.217-0.187*away);
    vec3 hot=iris*penumbra(y,0.371*scale)*(0.119+0.419*burnish);
    float facing=bell(2.17*x+0.57*m.y-1.03);
    hot+=mix(ice,lampColour(),0.17)*grazing(edge,0.079*scale,0.439*scale)*(0.057+0.431*facing);
    float rim=y+0.183*scale+0.027*twist*haze;
    hot+=lampColour()*penumbra(rim,0.137*scale)*0.439*burnish*away*u_complexity;
    return silkPrint(c,hot*(0.119+u_p.w),fn);
  }
`;

// A rainbow scattered over a vaulted ceiling by two thick window edges.
// Unfold the spectrum with a continuous rotation of the light from each
// side. Keep the source broad, with a rolling focus across the bevel.
export const PRISM_BLOOM = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.479,1.039);
    vec2 m=lampOrbit(u_seed.w+0.439,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.639,t*2.0,travel);
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]);
    vec3 c=mix(blue,pink,fn.x*fn.x)*(0.013+0.021*fn.y);
    vec3 hot=vec3(0.0);
    float split=u_p.z;
    for(int i=0;i<2;i++){
      float k=float(i);
      vec2 corner=i==0?vec2(fn.x,1.0-fn.y):vec2(1.0-fn.x,fn.y);
      vec2 pivot=i==0?m:vec2(-n.y,m.x);
      float theta=u_p.y+u_p.w*(0.47*pivot.x+0.19*n.x);
      vec2 p=turn(theta)*(corner*vec2(1.237,1.0));
      float x=p.x-0.091+u_p.w*0.691*pivot.x;
      float caul=brush(p*2.137+0.13*n+u_seed.xw);
      float bow=0.13*x*x+0.061*caul;
      float bend=p.y-0.369*u_p.x+bow+u_p.w*(0.517*pivot.y+0.213*m.y);
      float width=0.141*u_p.x+0.311*split;
      float focus=bell(3.711*x+0.411*k-0.739*pivot.x);
      float beam=bell(x/(0.419+0.17*u_p.x));
      vec3 dyeA=i==0?blue:pink;
      vec3 dyeB=i==0?dispersed(u_pal[1],-0.919):dispersed(u_pal[2],1.213);
      float light=grazing(bend,1.417*width,width);
      float tint=0.5+0.5*tanh((bend-0.13*split)/split);
      c+=mix(dyeA,dyeB,tint)*light*beam*(0.327+0.193*focus);
      float slip=bend-0.731*split;
      float strip=penumbra(slip,width*(0.531-0.319*focus));
      c+=dyeB*strip*0.131*u_complexity;
      vec3 lamp=mix(gel(u_pal[3]),dyeB,tint);
      hot+=lamp*penumbra(bend+0.739*split,split*0.761)*focus*0.491;
      hot+=mix(dyeB,lampColour(),0.23)*penumbra(bend+0.079*split,0.33*split)*focus*0.19;
      hot+=mix(dyeA,lampColour(),0.271)*strip*beam*(0.157+0.371*focus);
      c+=dyeA*penumbra(bend+1.391*width,1.37*width)*(0.047+0.079*beam);
    }
    return negativeLight(c,hot,fn);
  }
`;

// No lattice of emitters. Each point in the mesh is a large, defocused
// source casting a pool on frosted glass. The overlapping pools form an
// aperture for the lyric line. Stretch each source in the tangential
// direction, like a lens near the edge of its image circle.
export const HALO_MESH = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.491,1.031);
    vec2 m=lampOrbit(u_seed.y+1.273,t,travel);
    vec2 n=lampOrbit(u_seed.z+0.677,2.0*t,travel);
    vec2 p=fn-0.5;
    float skew=u_p.w;
    p.x+=skew*p.y;
    p.y+=0.351*skew*(p.x-0.141*m.y);
    vec2 uv0=p*vec2(1.269,1.0);
    float cloud=brush(2.179*uv0+u_seed.wy+0.217*n);
    float aperture=u_p.x;
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 iris=dispersed(u_pal[1],0.791);
    vec3 c=iris*(0.023+0.061*spot(1.939*p-0.217*m));
    vec3 hot=vec3(0);
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 phase=lampOrbit(2.391*k+u_seed.x,t,travel);
      float orbitAngle=1.256637*k+0.37+0.379*phase.x+0.17*m.y;
      vec2 q=turn(orbitAngle)*uv0;
      float spread=u_p.y*(0.179+0.045*phase.y+0.019*k);
      float radius=0.87*aperture+u_p.z*phase.y*0.491;
      float d=q.y-radius+0.047*cloud;
      float x=q.x+u_p.z*(0.691*phase.x+0.47*n.y);
      float width=spread*(0.93+0.22*m.x);
      float tangent=x/(spread+0.143);
      float dist=length(vec2(tangent,d/width));
      float body=bell(dist*0.871);
      float cut=bell((dist-0.89)/(0.679+0.071*phase.x));
      float rim=bell((tangent-0.49*phase.y)*1.713);
      vec3 tint=i==0?pink:i==1?blue:i==2?iris:i==3?dispersed(u_pal[1],-0.411):pink;
      c+=tint*body*(0.179+0.147*(0.5+0.5*phase.x));
      float fall=smoothstep(-0.391,0.67,d/width);
      hot+=tint*cut*fall*rim*(0.103+0.331*u_complexity);
      float pin=spot(vec2(x+spread*0.131,d-0.037)*vec2(1.731,1.391)/width);
      hot+=mix(key,tint,0.811)*pin*rim*0.271;
    }
    float opening=smoothstep(0.191*aperture,aperture,length(uv0+0.039*m));
    return silkPrint(c*(0.271+0.761*opening),hot*opening,fn);
  }
`;
