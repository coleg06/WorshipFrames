// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A pair of independently suspended cloisonné medallions. Resolve the
// face and back of the setting on the same camera ray. The exposed
// edge is the swept cylindrical wall between those intersections.
export const LOOM = SPECTRAL_LIGHT + glsl`
  vec3 firedGlass(vec2 q,float lod){
    vec2 centre=vec2(623.0,621.0);
    vec2 axes=vec2(601.0,-605.0);
    vec2 texel=(centre+q*axes)/vec2(textureSize(u_material,0));
    return textureLod(u_material,texel,lod).rgb;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.319,1.113);
    vec2 m=lampOrbit(5.23+u_seed.w,t,travel);
    vec2 n=lampOrbit(2.331+u_seed.z,-t,travel);
    vec3 blue=gel(u_pal[1]),rose=gel(u_pal[2]);
    vec3 gold=gel(u_pal[3]),white=mix(gold,vec3(1),0.719);
    vec2 p=framePoint(fn),b=gelPoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.61,1.617,ar);
    float px=opticalPixel();
    float wash=bell((b.x-0.57*m.x+0.39*b.y)/0.417);
    float velvet=0.371+0.139*grainField(p,3.7)+0.119*grainField(p,9.1)+0.081*grainField(p,137.0);
    vec3 c=blue*(0.011+0.137*wash)+rose*(0.011+0.133*bell((b.x+b.y+0.57*n.x)/0.413));
    // A soft projection on the wall behind the metal. At this throw
    // the individual wires dissolve into overlapping pools of colour.
    vec2 wallPoint=turn(-0.313+0.097*m.y)*(0.849*p+0.071*n);
    vec3 pool=firedGlass(wallPoint,4.93+1.17*wash);
    pool*=1.0-smoothstep(0.719,0.971,length(wallPoint));
    c*=velvet;
    c+=blue*(0.041+0.393*wash)*pool.b+rose*(0.133+0.217*wash)*pool.r;
    c+=gold*0.071*pool.g;
    for(int side=0;side<2;side++){
      float hand=side==0?-1.0:1.0;
      float scale=(side==0?0.573:0.441)*(0.651+0.373*u_p.y)*(1.0-0.391*tall);
      vec2 centre=vec2((0.427+0.041*tall)*ar,0.263+0.131*tall)*hand;
      centre+=vec2(0.063*m.x,0.073*n.y)*(1.0-0.631*tall);
      vec2 v=(p-centre)/scale;
      if(length(v)>1.49)continue;
      float twist=0.219*hand+u_p.x*(0.291*m.y+hand*0.173*n.x);
      float yaw=hand*(0.53+0.193*m.x)+0.093*n.y;
      float pitch=0.213*n.x+0.091*hand;
      vec3 across=vec3(cos(yaw),0.0,-sin(yaw));
      vec3 front=vec3(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch));
      vec3 up=cross(front,across);
      vec3 ray=vec3(v*0.131,-1.0);
      float depth=-dot(ray,front);
      vec3 hit=vec3(v,0.0)+ray*(dot(v,front.xy)/depth);
      vec2 local=vec2(dot(hit,across),dot(hit,up));
      vec2 offset=vec2(dot(ray,across),dot(ray,up))*(0.073/depth);
      vec2 witness=local+offset*clamp(-dot(local,offset)/max(0.000001,dot(offset,offset)),0.0,1.0);
      float radius=length(local),wall=length(witness);
      float pixel=px*front.z/(scale*depth*depth);
      vec2 q=turn(twist)*local;
      float key=dot(v,vec2(0.91,0.37))+hand*0.891*n.y+0.53*m.x;
      float flare=bell(key/0.179);
      float fill=bell((v.y-0.71*n.x-0.317*v.x)/0.39);
      float beam=0.119+0.931*bell(key/0.579)+0.419*fill;
      float sideKey=bell((dot(witness,vec2(0.37,0.91))-0.391*m.y)/0.317);
      float edge=1.0-smoothstep(0.983-pixel,0.983+pixel,wall);
      vec2 along=turn(twist)*(witness*(0.953/max(0.0001,wall)));
      float edgeLod=log2(max(1.0,605.0*pixel));
      vec3 fluting=firedGlass(along,edgeLod);
      float channel=bell((radius-0.994)/(0.003+pixel));
      float ridge=0.093+fluting.g*0.617+0.237*channel;
      vec3 band=gold*ridge*(0.051+0.191*sideKey+0.831*sideKey*sideKey*beam);
      c*=1.0-0.73*bell(max(0.0,wall-0.973)/0.137);
      c=mix(c,band,edge);
      if(radius>0.99+pixel)continue;
      // Resolve the enamel and its metal ground from the same firing.
      // Measure the slope of the raised wire at the current footprint.
      float footprint=max(1.0/601.0,pixel);
      float lod=log2(605.0*footprint);
      vec3 plate=firedGlass(q,lod);
      vec2 dx=vec2(footprint,0.0);
      vec2 dy=dx.yx;
      vec2 slope=vec2(firedGlass(q+dx,lod).g-firedGlass(q-dx,lod).g,
                      firedGlass(q+dy,lod).g-firedGlass(q-dy,lod).g);
      vec2 gradient=transpose(turn(twist))*slope;
      vec3 normal=normalize(front-1.31*(across*gradient.x+up*gradient.y));
      vec3 spec=reflect(normalize(ray),normal);
      float strip=bell((spec.y+0.419*spec.x-0.591*n.y)/0.19);
      float brass=smoothstep(-0.013,0.127,plate.r-0.91*plate.b+0.47*plate.g);
      float detail=0.179+0.831*u_complexity;
      float bevel=dot(plate,vec3(0.17,0.61,0.22));
      float wire=brass*bevel*(0.179+1.19*u_p.w);
      vec3 metal=gold*(0.137+0.613*beam)*(0.713+0.857*bevel);
      metal+=white*(0.191+1.31*detail)*(flare+strip+0.473*bevel)*beam;
      vec3 pane=dye(blue,rose,0.123+0.171*hand+0.917*plate.r/(0.013+plate.b));
      float colour=0.009+plate.b*0.689+plate.g*0.291;
      vec3 glass=pane*colour*(0.319+1.31*u_p.z)*(0.237+beam);
      glass+=mix(blue,white,0.771)*strip*detail*(0.042+0.33*colour)*beam;
      vec3 face=glass*(1.0-0.719*brass)+metal*wire;
      float cover=1.0-smoothstep(0.982-pixel,0.982+pixel,radius);
      c=mix(c,face,cover);
    }
    float zone=length((fn-0.5)*vec2(1.31,1.91));
    float shade=0.239+0.917*smoothstep(0.171,0.791,zone);
    return negativeLight(c*shade,vec3(0),fn);
  }
`;
