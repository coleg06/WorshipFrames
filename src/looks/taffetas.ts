// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { WOVEN_LIGHT } from './woven-light.js';
import { RETURN_LIGHT } from './spectral-light.js';

// The cloth is longer than its projection. Compress a roll into a
// pinched valley, then recover its material coordinate by inverting
// x + a sin(x). The derivative stays positive over the whole range
// of gathers. Differentiate implicitly to keep the fine threads and
// the normal continuous through the turn.
export const SHOT_SILK = WOVEN_LIGHT + RETURN_LIGHT + glsl`
  vec3 recoverFold(vec3 v,vec3 a){
    float x=v.x;
    for(int i=0;i<5;i++){
      float delta=(x-v.x+a.x*sin(x))/(1.0+a.x*cos(x));
      x-=clamp(delta,-0.813,0.813);
    }
    return vec3(x,(v.yz-a.yz*sin(x))/(1.0+a.x*cos(x)));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase(),travel=boundedTravel(1.113,1.073);
    vec2 m=lampOrbit(0.617+0.197*sin(u_seed.x),phase,travel);
    vec2 n=lampOrbit(1.71+u_seed.z,returnPhase(phase),travel);
    float scale=clamp(pow(u_resolution.x/u_resolution.y/1.77778,0.41),0.719,1.571);
    vec2 sheet=turn(-0.587+0.047*n.x)*framePoint(fn)/scale;
    float drape=u_p.x,pitch=5.913*u_p.y,twist=u_p.z,lustre=u_p.w;
    vec3 u=vec3(sheet.x,1.0,0.0),v=vec3(sheet.y,0.0,1.0);
    vec3 pull=weaveWave((0.791+twist)*u+0.69*v,u_seed.x+1.23*m.x);
    vec3 lift=weaveWave((2.41+twist)*u-1.371*v,u_seed.y+1.037*n.y);
    vec3 ease=weaveWave(2.719*u+3.71*v+0.69*pull,0.81*m.y-0.719*n.x);
    vec3 tension=weaveWave(2.371*v-1.737*u+0.471*lift,u_seed.w+0.79*n.x);
    vec3 bias=weaveWave(3.417*u+7.39*v-0.69*lift,0.779*m.y);
    vec3 gather=weaveWave(1.571*u+3.91*v+0.913*tension,0.419*n.x+u_seed.z);
    vec3 stock=v+drape*(0.711*pull+0.219*lift)+0.051*ease;
    stock+=0.021*bias+0.043*gather;
    vec3 coil=stock*(TAU/pitch);
    coil.x+=0.29*u_seed.y;
    vec3 pinch=0.151*tension+0.073*pull;
    pinch.x+=0.493;
    vec3 angle=recoverFold(coil,pinch);
    vec3 front=weaveWave(angle,0.5*PI);
    vec3 curl=weaveWave(1.79*angle-1.193*ease-1.177*lift,0.73*m.y);
    vec3 ripple=weaveWave(3.11*angle+6.137*u+1.77*tension,1.79*n.y);
    vec3 relief=pitch*(0.179*front+0.031*curl+0.0091*u_complexity*ripple);
    relief+=0.047*tension-0.037*ease+0.027*bias;
    vec3 normal=normalize(vec3(-relief.yz,1.0));
    vec2 across=normalize(stock.yz);
    vec3 warp=yarnTangent(normal,vec2(across.y,-across.x));
    vec3 weft=cross(normal,warp);
    vec3 eye=normalize(vec3(-sheet*0.219,1.0));
    vec3 lamp=normalize(vec3(0.531*m.y,0.87,0.671+0.371*m.x));
    vec3 fill=normalize(vec3(-0.451*n.y-0.11,-0.71,0.57));
    vec3 key=normalize(lamp+eye);
    vec3 bounce=normalize(fill+eye);
    float green=silkLobe(normal,warp,key,vec2(0.217,0.619));
    float pink=silkLobe(normal,weft,bounce,vec2(0.23,0.831));
    float line=silkLobe(normal,weft,key,vec2(0.119,0.817));
    float facing=clamp(dot(eye,normal),0.0,1.0);
    float rim=(1.0-facing)*(1.0-facing);
    float edge=0.5+0.5*sin(1.171*angle.x-0.91*ease.x);
    float pickup=0.5+0.5*dot(normal.xy,across);
    float dyeAngle=0.61*pickup+0.27*edge+0.211*gather.x+0.103;
    vec2 st=vec2(sheet.x+0.113*pull.x,pitch*angle.x/TAU);
    vec3 texel=textile(st*1.093,1.071);
    float yard=clamp(0.673+4.913*texel.b+0.491*texel.r,0.67,2.813);
    float clear=0.119+0.881*smoothstep(-0.91,0.73,front.x+0.219*ease.x);
    float pool=bell(2.917*(sheet.x+0.57*m.x+0.43*sheet.y));
    vec3 jade=gel(u_pal[1]),iris=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 silk=dye(jade,iris,smoothstep(0.13,0.91,dyeAngle));
    vec3 body=silk*(0.007+0.069*clear+0.019*pool);
    vec3 weftLight=mix(iris,pearl,0.097+0.193*pool)*pink;
    vec3 warpLight=mix(jade,pearl,0.319)*green;
    vec3 spec=warpLight*(0.13+0.271*pool)+weftLight*(0.193+0.179*(1.0-pool));
    spec+=pearl*line*(0.089+0.39*pool)+silk*rim*0.119;
    float lampLevel=0.21+0.79*clear;
    vec3 reflected=reflect(-eye,normal);
    float cut=dot(reflected,normalize(vec3(0.211*m.y,0.937,0.37)))-0.69+0.119*n.x;
    float area=length(vec2(0.079,1.037*fwidth(cut)));
    float strip=0.079*bell(cut/area)/area;
    float flag=bell(1.91*(dot(reflected,warp)-0.177*m.x))*smoothstep(-0.11,0.47,reflected.z);
    vec3 edgeLight=mix(pearl,dispersed(iris,0.69),0.21+0.49*pool);
    spec+=edgeLight*(0.129+0.511*pool)*strip*flag;
    vec3 c=(body+spec*lustre*lampLevel)*yard;
    c+=pearl*texel.r*lustre*(0.031+0.71*pool)*clear;
    return dyedCloth(c,fn);
  }
`;
