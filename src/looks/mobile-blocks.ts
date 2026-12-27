// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FILM_PIXEL } from './film-gate.js';
import { RETURN_LIGHT } from './spectral-light.js';
import { FOUNDRY } from './foundry.js';
import { glsl } from './shared.js';

// A wall relief made from stained walnut. Two independently driven
// semicircles and a brass fillet share a centre on each square panel.
// Cut the shadow with the same two radii as the moving piece.
export const ARC_BLOCKS = FOUNDRY + RETURN_LIGHT + FILM_PIXEL + glsl`
  float walnut(vec2 q,vec2 variation,float lod){
    vec2 st=0.5+q*vec2(0.351,0.619)+0.197*(variation-0.5);
    float wood=textureLod(u_material,st,lod).r;
    float base=textureLod(u_material,st,max(lod,4.73)).r;
    return exp2(0.891*log2((0.013+wood)/(0.013+base)));
  }
  float sector(vec2 v,float r,float radius,float bore){
    return max(max(r-radius,bore-r),-v.y);
  }
  float pieceShade(vec2 v,float r,float radius,float bore,float aa){
    float d=sector(v,r,radius,bore);
    return 1.0-smoothstep(-aa,aa,d);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(1.079,1.049);
    vec2 m=lampOrbit(0.391*u_seed.y,phase,travel);
    vec2 n=lampOrbit(0.319*u_seed.w,returnPhase(phase),travel);
    float tile=(0.393+0.537*u_p.x)/sqrt(wfDensity());
    float spin=0.279+1.371*u_p.y;
    float bore=0.329-0.171*u_p.z;
    float width=0.009+0.057*u_p.w;
    vec2 p=framePoint(fn);
    vec2 grid=turn(-0.139+0.027*n.y)*p/tile+0.041*n+vec2(0.139,-0.271);
    vec2 id=floor(grid);
    vec2 q=fract(grid)-0.5;
    float aa=opticalPixel()/tile;
    float scale=float(textureSize(u_material,0).y);
    float lod=log2(max(1.0,0.691*scale*filmPixel()/tile));
    vec2 seed=hash22(id+u_seed.wz);
    float direction=mod(id.x+id.y,2.0)*2.0-1.0;
    float start=0.5*PI*floor(4.0*seed.y);
    float shift=dot(id,vec2(0.71,0.47))+0.13*u_seed.w;
    float swing=swingAt(shift,phase,travel);
    float swingBack=swingAt(shift+1.019,returnPhase(phase),travel);
    float angle=start+direction*spin*swing;
    float counter=start-1.571-direction*spin*swingBack;
    mat2 outer=turn(angle),inner=turn(counter);
    vec2 v=outer*q,w=inner*q;
    float r=length(q);
    float rim=0.437;
    float core=bore-0.027;
    float track=core-0.021;
    vec2 normal=q/max(r,0.0001);
    vec2 keyDir=normalize(vec2(-0.791+0.419*m.x,0.719+0.391*m.y));
    float at=dot(normal,keyDir);
    vec2 opening=vec2(p.x+0.617*p.y+0.53*m.x,p.y-0.371*m.y);
    float window=spot(opening*vec2(1.761,1.371));
    float glancing=bell((opening.x-0.331)*7.31);
    float returnLamp=bell(2.53*(0.79*p.x-0.53*p.y-0.679*n.x));
    float sky=0.117+0.871*window+0.397*returnLamp;

    vec3 teal=gel(u_pal[1]),rose=gel(u_pal[2]),brass=gel(u_pal[3]);
    vec3 pearl=lampColour();
    vec3 ochre=mix(mix(brass,rose,0.119),pearl,0.171);
    rose=mix(mix(rose,brass,0.133),pearl,0.109);
    teal=mix(teal,pearl,0.109);
    vec3 dusk=dispersed(u_pal[1],0.59);
    vec3 stain=mix(ochre,rose,smoothstep(0.59,0.73,seed.x));
    vec3 lamp=lampColour();
    // Backboard seams are continuous in screen space. Stop the
    // grain short of the black joint as it changes direction.
    float join=0.5-max(abs(q.x),abs(q.y));
    float seam=smoothstep(0.0031-aa,0.0031+aa,join);
    vec2 cut=direction>0.0?q:q.yx;
    float frame=walnut(cut,seed,lod+0.471);
    vec3 wall=mix(dusk,stain,0.17+0.197*seed.y);
    vec3 c=wall*(0.006+0.037*sky+0.011*glancing)*frame;
    c+=lamp*softTrace(join-0.009,0.0021,aa)*0.017*window;
    c*=seam;

    vec2 shadow=q+keyDir*0.047;
    float offset=length(shadow);
    float occlusion=pieceShade(outer*shadow,offset,rim,bore,0.031+aa);
    float distanceToOuter=sector(v,r,rim,bore);
    float contact=exp(-max(distanceToOuter,0.0)*57.3);
    c*=(1.0-0.79*occlusion)*(1.0-0.671*contact);
    float cover=1.0-smoothstep(-aa,aa,distanceToOuter);
    float arc=walnut(v,seed.yx,lod+0.391);
    float gloss=bell((dot(outer*keyDir,vec2(1,0))-0.139)*4.17);
    float facing=clamp(0.5+0.5*at,0.0,1.0);
    vec3 face=seed.x<0.37?ochre:(seed.x<0.69?rose:teal);
    float falloff=0.43+0.57*bell(3.17*(v.x-0.231*m.y));
    vec3 leaf=face*(0.061+0.311*sky+0.103*gloss)*arc*falloff;
    float crossLight=bell(7.39*(v.y-0.23*m.y-0.371*v.x));
    leaf+=mix(face,lamp,0.291)*(0.041+0.213*gloss)*crossLight*arc*window;
    float bevel=softTrace(distanceToOuter+0.004,0.0051,aa);
    float bright=mix(1.0-facing,facing,smoothstep(bore,rim,r));
    vec3 bronze=mix(brass,lamp,0.21+0.411*gloss);
    leaf+=bronze*bevel*(0.021+0.53*bright*sky);
    float inlay=softTrace(r-(rim-0.023),0.00271,aa);
    leaf+=bronze*inlay*(0.041+0.491*window+0.231*gloss);
    float inlay2=softTrace(r-(bore+0.023),0.00331,aa);
    leaf+=bronze*inlay2*(0.059+0.471*glancing);
    c=mix(c,leaf,cover);
    vec2 across=turn(counter+0.5*PI)*q;
    vec2 below=q+keyDir*0.023;
    float shade=pieceShade(inner*below,length(below),core,-0.19,0.017+aa);
    float centre=pieceShade(w,r,core,-0.19,aa);
    float faceWood=walnut(across,vec2(1.0)-seed,lod+0.217);
    float brad=softTrace(r-core,0.0037,aa);
    vec3 insert=seed.x<0.37?teal:(seed.x<0.69?ochre:rose);
    float star=bell(5.79*(w.x-0.49*m.y));
    vec3 heart=insert*faceWood*(0.039+0.139*sky+0.053*glancing+0.091*star);
    heart+=bronze*brad*(0.031+0.217*sky*facing);
    heart+=bronze*sky*softTrace(w.y-0.007,0.0031,aa)*0.137;
    // The thin brass arc is recessed into the other half of the disk.
    float hoop=pieceShade(-w,r,track,track-width,aa);
    float glitter=bell((dot(normal,vec2(keyDir.y,-keyDir.x))-0.239*n.y)*9.1);
    float trackEdge=softTrace(abs(r-track+width*0.5)-width*0.43,0.00193,aa);
    float bevelLight=bell((r-track+0.73*width)/(0.27*width+aa));
    vec3 metal=bronze*(0.027+0.079*window+0.13*glancing);
    metal+=bronze*0.191*trackEdge*(0.237+0.93*sky);
    metal+=lamp*(0.31+0.53*bevelLight)*glitter*sky;
    c=mix(c,metal,hoop);
    c=mix(c*(1.0-0.731*shade),heart,centre);
    c*=1.0-0.73*spot((q+keyDir*0.013)*35.31);
    float ax=1.0-smoothstep(0.024-aa,0.024+aa,r);
    float shine=spot((q-0.013*keyDir)*79.3);
    c=mix(c,bronze*sky*(0.041+0.71*shine+0.07*facing),ax);
    return lanternExposure(c,vec3(0),fn,0.961);
  }
`;