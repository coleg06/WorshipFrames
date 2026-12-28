// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// A hanging streamer keeps a little curl across the grain. Twisting a
// flat strip makes its ends meet at a mathematical point. A cambered
// strip shows a sliver of the reverse before the face turns away.
export const STREAMERS = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  float spanOfSilk(float x,float a,float b,float feather) {
    return smoothstep(a-feather,a+feather,x)-smoothstep(b-feather,b+feather,x);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.175,1.073);
    float flow=returnPhase(t);
    vec2 m=lampOrbit(u_seed.x+0.791,t,travel);
    vec2 b=lampOrbit(u_seed.y+1.231,flow,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(aspect*0.769,0.47,1.0)*(1.0+0.539*smoothstep(2.13,5.31,aspect));
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    float width=(0.041+0.097*u_p.x)*fit;
    float swing=(0.037+0.193*u_p.y)*fit;
    float pitch=3.137+4.513*u_p.z;
    float gleam=0.139+1.393*u_p.w;
    vec3 blue=gel(u_pal[1]),coral=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 lamp=lampColour(),silver=mix(lamp,vec3(1),0.731);
    vec3 royal=dispersed(blue,0.531);
    vec3 wine=dispersed(coral,-0.491);
    vec3 l=normalize(vec3(-0.739+0.573*m.x,0.691+0.391*m.y,0.57));
    vec3 bounce=normalize(vec3(0.97,-0.57,0.39+0.41*b.x));
    vec3 eye=normalize(vec3(-0.319*p,1.0));
    vec3 key=normalize(l+eye),fill=normalize(bounce+eye);
    float side=0.493+0.419*sin(3.97*fn.x-1.751+0.491*b.x);
    float air=brush(p*3.11+0.53*m+u_seed.wz);
    float top=bell((p.y-0.513-0.17*m.x)*3.27);
    vec3 body=mix(royal,wine,side)*(0.027+0.069*top)*exp2(0.91*air);
    body+=blue*0.071*spot((p-vec2(-0.31+0.31*b.x,-0.47))*vec2(1.537,3.71));
    float fabric=0.0;
    for(int i=0;i<10;i++){
      float j=float(i);
      vec2 seed=hash22(vec2(j,4.91)+u_seed.zy);
      float wing=mod(j,2.0)*2.0-1.0;
      float depth=floor(0.5*j)*0.25;
      // Keep a pair nearest the viewer and let the density control
      // bring the more distant ribbons in from the sides.
      float entrance=smoothstep(0.931,1.111,depth+u_complexity*0.917+0.181);
      if(entrance<=0.0)continue;
      float k=j*2.399+u_seed.w;
      float offset=wing*aspect*(0.193+0.263*seed.x+0.079*seed.y);
      offset+=wing*(1.0-entrance)*(0.61*aspect+swing+2.1*width+0.113);
      float frequency=1.673+2.197*seed.y;
      float bias=0.21*wing*(seed.x-0.517);
      float breeze=frequency*p.y+k+0.637*b.x+0.571*m.y;
      float swingX=swing*(0.691+0.591*seed.x);
      float path=offset+swingX*sin(breeze)+bias*p.y;
      float tangent=bias+frequency*swingX*cos(breeze);
      float fall=-frequency*swingX*sin(breeze)*0.63;
      float w=width*(0.449+0.729*depth)*(0.671+0.639*seed.y);
      float roll=wing*pitch*(0.597+0.739*seed.x);
      float angle=k+roll*p.y+0.537*sin(breeze)+wing*(t+0.471*b.y);
      float slope=roll+0.537*frequency*cos(breeze);
      float crown=0.293+0.251*seed.x;
      float co=cos(angle),si=sin(angle);
      float x=(p.x-path)/w;
      float blur=0.149*(1.0-depth)*(1.0-depth);
      float footprint=px*sqrt(1.0+tangent*tangent+w*w*slope*slope);
      float feather=length(vec2(blur,0.813*footprint/w));
      if(abs(x)>1.67+feather)continue;
      // Intersect the camera ray with x(u) = a*u*u + co*u - a,
      // for -1 <= u <= 1. Split at the turning point so even an
      // edge-on fold is integrated over its true projected width.
      float a=crown*si;
      float signA=si<0.0?-1.0:1.0;
      float bend=clamp(-0.5*co*signA/max(abs(a),0.00001),-1.0,1.0);
      float edge=co*bend+a*(bend*bend-1.0);
      float low=min(edge,-abs(co)),high=max(edge,abs(co));
      float shadow=max(0.0,max(low-x-0.113,x-high+0.113));
      // Only another strip of cloth can catch this close shadow.
      body*=1.0-0.527*fabric*exp(-shadow*2.47)*(1.0-smoothstep(1.137,1.57,abs(x)));
      float origin=smoothstep(0.159,0.841,seed.y+0.097*wing);
      vec3 face=mix(blue,coral,origin*origin);
      vec3 reverse=mix(blue,wine,0.683*origin);
      vec3 border=mix(face,gold,0.343+0.081*depth);
      for(int layer=0;layer<2;layer++){
        float facing=2.0*float(layer)-1.0;
        float rim=facing*signA*co;
        float lo=min(rim,edge),hi=max(rim,edge);
        float cover=spanOfSilk(x,lo,hi,feather);
        if(cover<=0.0)continue;
        float at=clamp(x,lo,hi);
        float rate=sqrt(max(0.0,co*co+4.0*a*(at+a)));
        // Use the conjugate root close to the flat position. The
        // front intersection is the positive branch in projected x.
        float u=facing*co>=0.0?
          2.0*(at+a)*facing/max(0.00001,abs(co)+rate):
          0.5*(facing*rate-co)*signA/max(0.00001,abs(a));
        u=clamp(u,-1.0,1.0);
        float height=si*u+crown*co*(1.0-u*u);
        vec3 across=vec3(co+2.0*a*u,0,si-2.0*co*crown*u);
        vec3 thread=normalize(vec3(tangent-w*slope*height,1,fall+w*slope*at));
        vec3 normal=facing*normalize(cross(across,thread));
        vec3 halfDyed=layer==1?face:reverse;
        // Follow the cloth in material coordinates. When it turns
        // into the light the weave shades down to its local average.
        float reach=max(0.019,rate);
        float cone=clamp(feather/reach,0.0,1.0);
        vec2 st=vec2(0.501+0.831*p.y,0.499+0.47*u);
        float lod=log2(max(1.0,461.0*cone));
        vec3 textile=textureLod(u_material,st,lod).rgb;
        vec3 ground=textureLod(u_material,st,max(4.71,lod)).rgb;
        float fibre=clamp((0.011+textile.r)/(0.011+ground.r),0.337,2.131);
        vec2 loom=vec2(u*0.713,p.y*3.19)+u_seed.xy+j;
        float nap=brush(loom)+0.471*brush(loom*vec2(5.1,2.1));
        float tooth=sin(37.0*u+0.31*nap)*sin(29.3*u+9.71*nap);
        float fold=nap*0.099+0.009*tooth*exp(-41.0*cone);
        normal=normalize(normal+fold*normalize(across));
        float diffuse=max(0.0,dot(l,normal));
        float underside=max(0.0,dot(bounce,normal));
        float glancing=1.0-smoothstep(0.031,0.853,abs(dot(normal,eye)));
        float brushed=bell(dot(key,normalize(across))*2.631)*pow(max(0.0,dot(key,normal)),4.3);
        float bar=bell((dot(normal,normalize(vec3(0.39,0.17,0.91)))-0.637)*5.17);
        float twill=bell((dot(normal,normalize(vec3(-0.673,-0.31,0.671)))-0.773)*8.93);
        float comb=bell((dot(normal,l)-0.317)*5.39);
        float rimLight=bell(dot(fill,thread)*2.713)*pow(max(0.0,dot(fill,normal)),13.0);
        vec3 cloth=halfDyed*(0.027+0.197*diffuse*diffuse+0.091*underside);
        cloth+=reverse*(0.011+0.101*glancing+0.139*brushed);
        cloth+=mix(halfDyed,silver,0.171)*(0.619*brushed+0.321*rimLight);
        cloth+=mix(reverse,silver,0.127)*(0.173*twill+0.131*bar+0.093*comb);
        cloth*=exp2(0.69*nap+0.019*tooth*exp(-43.0*cone));
        float sheen=0.037+0.169*underside+0.439*diffuse+0.271*glancing;
        sheen+=0.517*comb+0.933*twill+0.693*bar+0.279*brushed;
        float hem=spanOfSilk(abs(u),0.931,0.979,0.003+cone);
        float piping=spanOfSilk(abs(u),0.871,0.89,0.003+cone);
        cloth+=border*gleam*(hem+0.43*piping)*sheen*(0.537+1.317*brushed+0.77*rimLight);
        cloth*=mix(1.0,fibre,0.441)*(0.136+0.921*depth);
        body=mix(body,cloth,cover);
        fabric=mix(fabric,1.0,cover);
      }
    }
    return negativeLight(body,vec3(0),fn);
  }
`;
