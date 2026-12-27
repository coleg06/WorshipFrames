// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT } from './spectral-light.js';
import { WOVEN_LIGHT } from './woven-light.js';

// Bias-cut satin. Each crest has a cylindrical shoulder and falls
// away into the shadow of the next length of cloth. The across-thread
// distance follows the arc of the roll, including at grazing angles.
export const SATIN = WOVEN_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(3.291,1.073);
    vec2 m=lampOrbit(0.913+u_seed.z,phase,travel);
    vec2 n=lampOrbit(2.319+u_seed.w,returnPhase(phase),travel);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 sheet=turn(-u_p.z)*p;
    float breadth=u_p.x,wind=u_p.y;
    vec3 violet=gel(u_pal[1]),cyan=gel(u_pal[2]),pearl=gel(u_pal[3]);
    // The far selvedge recedes above the frame. Let two broader rolls
    // take up the extra bias at the ends of a panoramic projection.
    float span=dot(abs(vec2(sin(u_p.z),cos(u_p.z))),vec2(u_resolution.x/u_resolution.y,1.0));
    float excess=max(0.0,0.5*span-0.83);
    vec3 backing=textile(0.891*sheet+0.079*n,2.17);
    float mantle=bell((sheet.y-0.813-0.231*m.y-0.173*sin(2.13*sheet.x+n.x))/0.31);
    vec3 base=(violet*(0.031+0.069*mantle)+0.031*cyan)*(0.19+1.59*sqrt(backing.g));
    vec3 luminous=vec3(0);
    for(int i=-2;i<6;i++){
      float k=float(i);
      vec2 motion=turn(k*0.941)*m;
      vec2 fill=turn(1.571*k+0.391)*n;
      float x=sheet.x+wind*(0.31*motion.x+0.319*fill.y);
      float drift=2.131*x+0.731*k+1.113*wind*motion.y;
      float curl=3.51*x-1.37*k-0.79*wind*fill.x;
      float ridge=0.51-0.207*k+0.173*wind*motion.x;
      float backRoll=max(0.0,-k);
      ridge+=0.231*excess*backRoll*backRoll;
      ridge+=breadth*(0.163*sin(drift)+0.041*sin(curl));
      float slope=breadth*(0.163*2.131*cos(drift)+0.041*3.51*cos(curl));
      float scale=inversesqrt(1.0+slope*slope);
      vec2 tangent=vec2(1,slope)*scale;
      vec2 across=vec2(-tangent.y,tangent.x);
      float d=(ridge-sheet.y)*scale;
      // A flatter roll on the leeward side, tighter at the ends.
      float radius=(1.0+excess*backRoll)*breadth*(0.091+0.051*cos(2.417*x+1.731*k+0.517*fill.y));
      float depth=max(0.0,d);
      float lean=exp(-depth/radius);
      float front=sqrt(max(0.0,1.0-lean*lean));
      float arc=radius*acos(lean)+depth-0.937*radius*front*front;
      vec2 st=vec2(x+0.137*k,0.31*k-arc);
      vec3 satin=textile(st*0.891,1.017);
      float warp=0.511+1.317*sqrt(satin.b)+0.731*sqrt(satin.g);
      float twist=(0.041+0.079*u_complexity)*sin(1.57*k+2.313*x+0.719*fill.x);
      vec3 normal=normalize(vec3(across*lean+tangent*twist,front));
      vec3 strand=normalize(vec3(tangent,0.0)-normal*dot(normal.xy,tangent));
      vec3 source=normalize(vec3(0.319*motion.y,0.91,0.491+0.271*fill.x));
      vec3 lamp=normalize(vec3(0.31*fill.x,0.379+0.093*motion.y,0.829));
      float shine=silkLobe(normal,strand,source,vec2(0.631,0.237));
      float glint=silkLobe(normal,strand,source,vec2(0.419,0.079));
      float reflection=silkLobe(normal,strand,lamp,vec2(0.517,0.319));
      float lit=bell((x+0.791*fill.y-0.419*motion.x)/0.653);
      float shade=exp(-depth/(0.163+0.131*breadth));
      float dyeWeight=0.49+0.489*cos(1.81*k-1.493*x+0.47*motion.x+u_seed.x);
      vec3 colour=dye(violet,cyan,dyeWeight);
      vec3 silk=colour*(0.013+shade*(0.113+0.139*lit+0.191*reflection))*warp;
      float softness=0.00137+0.0071*(1.0-smoothstep(0.0,1.73,k));
      float aa=sqrt(softness*softness+0.79*px*px);
      float edge=0.00137*bell((d-0.00137)/aa)/aa;
      vec3 spec=mix(colour,pearl,0.391)*shine*(0.073+0.479*lit);
      spec+=pearl*glint*(0.057+0.311*lit);
      spec+=mix(colour,pearl,0.71)*edge*(0.137+0.731*lit);
      float shadow=1.0-0.879*bell(min(0.0,d)/0.041);
      float cover=smoothstep(-aa,aa,d);
      base=mix(base*shadow,silk,cover);
      luminous=mix(luminous*shadow,spec*u_p.w*warp*warp*shade,cover);
    }
    float meter=clothExposure(fn);
    vec3 incident=(base+luminous)*meter;
    return dyedCloth(incident,fn);
  }
`;
