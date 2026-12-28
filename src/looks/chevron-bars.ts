// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FILM_PIXEL } from './film-gate.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// Two banks of bent tubes seen down the centre of a stage. Light
// travels along the rows of a fixed frame. Mounting shoes and the
// anodised channels on either side pick up the nearest tube.
export const ARCADE = SPECTRAL_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  float tubeBand(float d,float width,float px) {
    return smoothstep(-width-px,-width+px,d)-smoothstep(width-px,width+px,d);
  }
  vec2 railCue(float row,float panel,float side,float t,float lamp,float haze) {
    float phase=1.21*row+0.773*panel+0.839*side+0.173*u_seed.w;
    float pulse=exp(1.719*(cos(phase-t+0.471*haze)-1.0));
    float chase=exp(3.391*(cos(0.791*row+0.93*side+1.317*panel-t+0.793*lamp)-1.0));
    float tint=0.5+0.47*sin(phase*0.73-1.731*side+0.97*lamp);
    return vec2(tint,1.583*pulse+0.49*chase);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.21,1.041);
    vec2 lamp=lampOrbit(u_seed.x+0.39,t,travel);
    vec2 haze=lampOrbit(u_seed.y+0.741,returnPhase(t),travel);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    float edge=smoothstep(0.073,0.497,abs(fn.x-0.5));
    float side=p.x<0.0?-1.0:1.0;
    float fit=min(1.0,0.659*aspect);
    float scaled=fit*(1.0+0.79*smoothstep(1.79,5.331,aspect));
    float bay=(0.169+0.231*u_p.x)*scaled;
    float gap=aspect*0.111;
    // The two walls recede towards a common vanishing point. Project
    // into the plane first, including the footprint of the tube.
    float distance=abs(p.x)-gap;
    float foreshorten=0.539/max(0.653,scaled);
    float inv=1.0+max(0.0,distance)*foreshorten;
    float depth=1.0/inv;
    float x=distance*depth;
    float y=(p.y+0.119)*depth;
    float panel=floor(x/bay);
    float u=x-bay*(panel+0.5);
    float gate=smoothstep(0.0,0.039*bay,distance);
    float wing=smoothstep(-0.139,0.291,distance/scaled);
    float px=opticalPixel()*depth;
    float height=(0.119+0.113*u_p.y)*(1.17-0.477*u_complexity)*sqrt(scaled);
    float slope=(0.457+0.673*u_p.y)*height/bay*1.39;
    float size=min(height,bay*0.537);
    float radius=size*(0.019+0.041*u_p.z);
    float power=0.351+0.859*u_p.w;
    float end=0.371*bay;
    float axis=abs(u);
    float roundTop=max(0.038*bay,2.93*radius);
    float elbow=length(vec2(axis,roundTop));
    float level=(y+slope*elbow)/height+0.017*u_seed.z+0.31*panel;
    float row=floor(level+0.5);
    float offset=(level-row)*height;
    float direction=slope*axis/elbow;
    float scale=inversesqrt(1.0+direction*direction);
    float normal=offset*scale;
    float s=axis-normal*direction*scale;
    float cap=(s-end)/scale;
    float d=length(vec2(max(0.0,cap),normal));
    float fade=1.0-smoothstep(0.331,0.493,abs(level-row));
    float sideFade=1.0-smoothstep(0.423,0.491,axis/bay);
    float lit=fade*sideFade*gate;
    vec3 blue=gel(u_pal[1]),red=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 cool=dispersed(blue,-0.719),violet=dispersed(red,-0.531);
    vec3 white=lampColour();
    vec2 cue=railCue(row,panel,side,t,lamp.y,haze.y);
    float tint=cue.x;
    float sweep=0.5+0.419*sin(2.31*p.y-2.391*fn.x+1.491*haze.x);
    vec3 tube=mix(blue,red,tint);
    vec3 rim=mix(cool,violet,sweep);
    vec3 face=mix(tube,rim,0.331);
    float drive=(0.053+power*cue.y)*(0.383+0.839*edge);
    // Colour the moving air across the open stage independently of
    // the joints in the wall. Its light reaches into the dark aisle.
    float air=brush(p*vec2(3.137,2.117)+u_seed.zy+0.47*haze);
    air+=0.39*brush(p*vec2(6.17,4.17)+u_seed.xw+0.331*lamp);
    float beam=bell((p.y+0.317-0.31*lamp.x+0.213*p.x)*4.713);
    vec3 c=mix(blue,violet,sweep)*(0.006+0.031*edge+0.073*beam*edge)*exp2(0.793*air);
    c+=cool*0.013*spot((p+0.293*haze)*vec2(1.171,2.317));
    // Keep the atmospheric spill continuous across the inner rail.
    // Interpolate along the stack, away from the individual sockets.
    float recess=1.0-foreshorten*(0.5*bay-end);
    float stagger=((p.y+0.119)*recess+slope*length(vec2(end,roundTop)))/height+0.017*u_seed.z;
    float lower=floor(stagger);
    vec2 a=railCue(lower,0.0,side,t,lamp.y,haze.y);
    vec2 b=railCue(lower+1.0,0.0,side,t,lamp.y,haze.y);
    vec2 flood=mix(a,b,smoothstep(0.0,1.0,fract(stagger)));
    vec3 spill=mix(blue,red,flood.x);
    float aisle=bell((distance-(0.5*bay-end)/recess)/(0.251*bay));
    float openSide=smoothstep(0.0,gap,abs(p.x));
    float capHeight=(fract(stagger+0.5)-0.5)*height;
    float gleam=bell(capHeight/(0.111*height+radius));
    c+=spill*aisle*openSide*(0.017+power*(0.061+0.093*gleam)*flood.y);
    vec3 key=vec3(0.0);
    if(gate>0.0){
      // Oblique footlights rake a black steel grille. Use the same
      // plane as the tube centres so the highlights stay put as the
      // lighting cue runs across the perforations.
      vec2 st=vec2(0.5+0.93*x*side/(1.67*aspect),0.5-y*0.71);
      float lod=log2(max(1.0,filmPixel()*941.0*depth*max(0.83,0.917/aspect)));
      float steel=textureLod(u_material,st,lod+1.13).r;
      float post=axis-0.437*bay;
      float metal=tubeBand(post,bay*0.021,px);
      float rimA=penumbra(post-0.019*bay,0.0031*bay);
      float rimB=penumbra(post+0.011*bay,0.0027*bay);
      float light=bell(d/(radius+0.129*height));
      float shine=bell((post+0.007*bay)/(0.039*bay));
      vec3 glint=mix(white,rim,0.749);
      float frame=0.011+0.073*metal+0.41*rimA+0.13*rimB;
      c+=gate*glint*(0.039*steel*steel+0.006+0.073*frame);
      c+=gate*glint*frame*(0.131+0.371*beam)*(0.36+0.67*edge);
      c+=tube*lit*drive*(0.91*light*steel*steel+0.197*shine*frame);
      // Quarter-round end fittings and small retaining collars.
      float ferrule=0.0033*bay+0.283*radius;
      float socket=length(vec2(max(abs(cap)-ferrule,0.0),normal));
      float mount=1.061*radius+0.0007*bay;
      float casing=tubeBand(socket,mount,px);
      float collar=penumbra(socket-mount*0.87,0.073*mount);
      float bead=penumbra(cap+0.833*ferrule,0.091*ferrule);
      float shoulder=penumbra(normal-0.491*radius,0.187*radius);
      float roll=bell((normal-0.139*radius)/mount);
      float jacket=tubeBand(d,radius*1.119,px);
      float highlight=penumbra(normal-1.09*radius,0.083*radius);
      c*=1.0-0.637*lit*max(casing,jacket);
      c+=lit*casing*glint*(0.011+0.113*roll+0.279*shoulder+0.171*collar+0.231*bead)*(0.153+0.631*drive);
      float bracket=tubeBand(post+0.033*bay,0.038*bay,px);
      float tail=(y+slope*length(vec2(end,roundTop)))/height+0.017*u_seed.z+0.31*panel-row;
      // Let the shoe follow the tangent of the bent glass. The
      // retaining screw is recessed in the rail outside the end.
      float rise=height*tail+0.066*bay*slope*end/length(vec2(end,roundTop));
      float hinge=length(vec2(post,rise));
      float tie=bracket*tubeBand(normal,0.39*mount,px)*smoothstep(-px,px,cap);
      float screw=penumbra(hinge-0.011*bay,0.0031*bay);
      c*=1.0-0.731*tie*lit;
      c+=gate*glint*(0.391*screw+0.19*tie*penumbra(normal,0.079*mount))*(0.311+0.739*drive)*fade;
      c+=lit*face*jacket*(0.073+highlight*0.591)*drive;
      float clear=1.0-smoothstep(-0.97*ferrule-0.139*radius-px,0.07*ferrule+0.679*radius+px,cap);
      float glass=tubeBand(d,radius,px)*clear;
      float core=penumbra(normal,0.239*radius);
      float flame=penumbra(normal-0.063*radius,0.497*radius);
      float bloom=bell(d/(radius*2.913+px));
      float arc=bell(d/(radius*1.39+px));
      vec3 electrode=mix(tube,amber,0.613);
      float endLight=penumbra(cap+1.133*ferrule,0.317*ferrule);
      key+=lit*face*drive*(0.209*bloom+0.397*arc);
      key+=lit*glass*drive*(face*1.417+mix(tube,white,0.457)*(3.057*core+1.417*flame));
      key+=lit*electrode*endLight*glass*drive*2.13;
      key+=gate*rim*wing*(0.017+0.037*haze.y)*beam;
    }
    c+=mix(blue,red,sweep)*beam*(0.009+0.047*wing);
    c+=mix(red,violet,sweep)*spot((p-vec2(-0.019,0.49))*vec2(1.77,4.09))*0.039;
    return exposeGel(0.531*u_pal[0]+c+key,fn);
  }
`;
