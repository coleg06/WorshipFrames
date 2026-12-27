// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FILM_PIXEL } from './film-gate.js';
import { RETURN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';
import { WOVEN_LIGHT } from './woven-light.js';

// A sequence of silk ribbons suspended between two wings. The grosgrain
// and the double gold cord turn with the face of each ribbon. Evaluate
// the two tangents of the twisted strip before lighting its threads.
export const BROADCAST_SILK = WOVEN_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(1.097,1.061);
    vec2 m=lampOrbit(0.793+0.19*u_seed.y,phase,travel);
    vec2 n=lampOrbit(0.377*u_seed.x,returnPhase(phase),travel);
    vec2 p=turn(-0.297+0.073*n.x)*gelPoint(fn);
    float px=opticalPixel();
    float pitch=0.071+0.157*u_p.x;
    float radius=0.061+0.153*u_p.y;
    float curl=0.49+0.637*u_p.z;
    float foil=u_p.w;
    vec3 velvet=gel(u_pal[1]),coral=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 ruby=dispersed(u_pal[1],-0.611);
    vec3 lamp=lampColour();
    vec3 eye=normalize(vec3(-0.291*p,1.0));
    vec3 key=normalize(vec3(-0.391+0.53*m.x,0.619+0.49*m.y,0.71));
    vec3 fill=normalize(vec3(0.39+0.419*n.x,-0.79+0.317*n.y,0.439));
    vec3 soft=normalize(eye+key);
    vec3 box=normalize(eye+fill);
    float sweep=p.y+0.273*m.y+0.13*sin(3.7*p.x+0.93*n.x);
    vec3 c=ruby*(0.007+0.021*bell(5.17*sweep));
    c+=velvet*spot((p-vec2(0.41*n.x,-0.337))*vec2(1.817,3.19))*0.079;

    for(int i=0;i<5;i++){
      float index=float(i);
      float z=index*0.25;
      float seed=u_seed.w+1.71*index;
      float freq=(2.99+0.591*sin(seed))*sqrt(wfDensity());
      float wave=freq*p.x-0.497*index+0.091*u_seed.x+0.731*m.x+0.231*cos(seed)*n.y;
      float amp=0.187+0.067*cos(seed+0.73*m.y);
      float angle=wave+1.017*z;
      float path=amp*sin(wave)+0.039*sin(angle*1.771+0.419*n.y);
      float centre=pitch*(2.0-index)+path-0.063*z*z+0.059*cos(1.73*index+0.713*n.y);
      float dy=freq*(amp*cos(wave)+0.039*1.771*cos(angle*1.771+0.419*n.y));
      float dz=-0.113*freq*sin(angle+0.419*n.x);
      float bias=0.291*sin(2.1*index+0.171*u_seed.z);
      float twist=1.19*wave+index*0.831+0.753*n.x;
      float roll=bias+curl*sin(twist);
      float slope=curl*freq*1.19*cos(twist);
      float co=cos(roll),si=sin(roll);
      float cut=radius*(0.819+0.281*cos(1.39*index+0.771));
      float height=cut*abs(co);
      float d=p.y-centre;
      float edge=abs(d)-height;
      float across=clamp(d/max(0.00001,height),-1.0,1.0);
      float slopeAt=dy-cut*si*slope*across;
      float span=sqrt(1.0+slopeAt*slopeAt);
      float focus=px*span+0.0037*(1.0-z)*(1.0-z);
      float show=smoothstep(-focus,focus,height-d)-smoothstep(-focus,focus,-height-d);
      float bend=0.279*across+0.031*sin(4.1*across+1.437*angle+index);
      vec3 normal=normalize(vec3(dy*si-dz*co-across*cut*slope,-si+co*bend,co+si*bend));
      vec3 along=yarnTangent(normal,vec2(1.0,dy-si*across*cut*slope));
      float direct=max(0.0,dot(normal,key));
      float bounce=max(0.0,dot(normal,fill));
      float shine=silkLobe(normal,along,soft,vec2(0.673,0.231));
      float wash=silkLobe(normal,along,box,vec2(0.731,0.391));
      float flash=silkLobe(normal,along,box,vec2(0.377,0.127));
      float pool=bell(3.73*(p.x+0.57*n.x-0.591*z+0.173*across));
      float keySpot=bell(4.17*(p.x-0.571*m.y+0.417*p.y+0.17*z));
      float depth=0.49+0.671*z;

      // A length of woven ribbon, folded over its long axis. Use the
      // projected width to integrate even the foreshortened cord.
      float texel=filmPixel()*float(textureSize(u_material,0).y);
      float lod=log2(max(1.0,texel*span/max(0.0001,2.0*height)));
      float warp=p.x+0.019*sin(2.0*wave);
      float crescent=bell(9.13*(dot(box,along)+0.267*across+0.291*n.x+0.149*sin(twist)));
      float skim=bell(23.1*(dot(soft,normal)-0.809));
      vec2 st=vec2(abs(1.0-mod(1.71*warp+0.57*index,2.0)),0.5+0.481*across);
      vec3 thread=textureLod(u_material,st,lod+0.531*(1.0-z)).rgb;
      vec3 micro=textureLod(u_material,st,max(lod,4.53)).rgb;
      float weave=exp2(1.27*log2((0.039+thread.r)/(0.037+micro.r)));
      float filament=penumbra((abs(d)-height*0.911)/span,height*0.029/span);
      float cord=filament*(0.213+2.193*smoothstep(0.019,0.241,thread.g));
      float edgeLight=penumbra(edge/span,0.00127);
      float gradient=0.5+0.5*sin(1.731*index+0.931*p.x+0.53*n.y);
      vec3 dye=mix(velvet,coral,gradient*gradient);
      dye=mix(dye,ruby,0.47*keySpot+0.191*wash);
      float face=0.519+0.481*abs(co);
      float satin=weave*face*depth;
      vec3 silk=dye*(0.011+0.087*direct+0.023*bounce);
      silk+=ruby*(0.006+0.071*keySpot);
      silk+=mix(dye,lamp,0.249)*shine*(0.291+1.147*keySpot);
      silk+=mix(velvet,coral,0.29)*wash*(0.119+0.419*pool);
      silk+=mix(dye,lamp,0.491)*flash*(0.291+1.291*pool);
      silk+=mix(velvet,lamp,0.29)*crescent*(0.031+0.31*wash)*satin;
      silk*=satin;
      float wire=cord*(0.279+0.931*foil)+edgeLight*(0.049+0.38*foil);
      vec3 metal=mix(gold,lamp,0.19+0.49*pool);
      metal*=0.331+0.891*skim+0.71*weave*crescent+0.419*shine;
      silk+=metal*depth*wire*(0.063+0.31*pool+0.681*direct+1.417*shine+1.79*flash)*(0.11+1.61*foil);
      float shadeAt=abs(d+0.031*key.y)-height;
      float shadow=exp(-max(0.0,shadeAt)*39.1/span)*smoothstep(0.0,0.069,height);
      c=mix(c*(1.0-0.857*shadow),silk,show);
    }
    return exposeGel(c+u_pal[0]*0.391,fn);
  }
`;