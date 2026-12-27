// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { DOLLY } from './dolly.js';
import { glsl } from './shared.js';

// Concentric aluminium channels filled with ribbed diffusion glass.
// The housings stay fixed while an electronic chase travels around
// the rings. A whole number of sections closes every brushed rail.
export const PULSE_ARCS = FOUNDRY + GLINT_ZONE + DOLLY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.317,1.113);
    vec2 m=lampOrbit(0.117*u_seed.x+0.471,t,travel);
    vec2 n=lampOrbit(0.31*u_seed.z,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.973,4.113,aspect);
    float tall=1.0-smoothstep(0.637,1.237,aspect);
    float px=opticalPixel();
    float size=1.061+0.591*wide-0.219*tall;
    vec2 center=vec2(aspect*(0.319-0.147*tall),0.139-0.423*tall);
    center+=size*(0.037*m+0.019*n);
    vec2 p=framePoint(fn)-center;
    vec2 gate=turn(0.43+0.079*m.x)*p/size;
    float tilt=0.571+0.117*n.y;
    float depth=max(0.613,1.0-0.171*gate.x);
    vec2 q=vec2(gate.x/tilt,gate.y)/depth;
    float r=length(q);
    float pitch=0.043+0.079*u_p.x;
    float root=0.099+0.417*pitch;
    float track=(r-root)/pitch;
    float count=6.0+floor(5.31*u_complexity);
    vec3 ember=gel(u_pal[1]),fire=gel(u_pal[2]),lamp=lampColour();
    vec3 copper=mix(ember,fire,0.39);
    float rimRadius=root+(count-0.5)*pitch;
    float wash=bell((r-rimRadius)*4.713);
    float start=TAU*dolly(0.137,0.071)+0.179*m.x+0.217*u_seed.z;
    vec2 seek=vec2(cos(start-0.439*count),sin(start-0.439*count));
    float spill=spot((q-seek*rimRadius)*2.131);
    vec3 c=ember*(0.006+0.027*wash)+fire*0.011*bell((p.y+0.439*p.x+0.13*n.x)*4.791);
    c+=copper*0.177*spill+ember*0.031*bell((r-root)*11.1);
    c+=copper*0.047*wash*bell((p.y+0.73*p.x+0.31*m.y)*4.171);
    float hot=0.0;
    if(track>-0.5 && track<count-0.5){
      float k=floor(track+0.5);
      float radius=root+k*pitch;
      float a=atan(q.y,q.x+0.000001);
      float v=track-k;
      float d=abs(v);
      float width=0.063+0.151*u_p.z;
      float edge=width-d;
      float outer=0.5-width;
      float at=0.127*min(1.0,d/width)+0.367*max(0.0,-edge)/outer;
      float segments=2.0*max(1.0,floor(PI*radius/(1.917*pitch)+0.5));
      float location=segments*a/TAU+0.571*k;
      vec2 st=vec2(0.011+0.978*(1.0-abs(mod(location,2.0)-1.0)),0.5+sign(v)*at);
      float focus=q.x-0.17*m.y+0.17*q.y;
      float blur=0.00093+0.017*focus*focus;
      float footprint=px/(tilt*size*depth);
      float aa=length(vec2(0.79*footprint,blur))/pitch;
      float zoom=max(1.0,mix(0.367/outer,0.127/width,smoothstep(-aa,aa,edge)));
      float lod=log2(max(1.0,941.0*aa*zoom));
      float metal=textureLod(u_material,st,lod).g;
      float glass=1.0-smoothstep(width-aa,width+aa,d);
      float face=1.0-smoothstep(0.39,0.5,d);
      float angle=a-start+0.439*k+0.119*n.y*sin(k*1.31);
      float end=0.371+2.293*u_p.y;
      float softness=0.061+1.59*footprint/radius;
      float drive=smoothstep(-softness,softness,cos(angle)-cos(end));
      float tip=1.0-cos(angle-end);
      float hit=exp(-tip/(0.0017+2.0*footprint*footprint/(radius*radius)));
      float voltage=0.53+0.37*cos(0.713*k+u_seed.y+0.73*m.y);
      vec3 gelled=mix(ember,fire,0.5+0.43*sin(2.417*k+0.417*m.x));
      vec3 light=gelled*drive*voltage+lamp*hit*u_p.w;
      float halo=softTrace(v,0.261,aa);
      float rim=softTrace(d-width-0.019,0.013,aa);
      float key=bell((0.517*sin(a)+0.617*cos(a)+0.31*n.x)*3.317);
      float linked=1.0-0.719*softTrace(sin(PI*location),0.053,2.0*aa);
      float lip=softTrace(d-0.37,0.019,aa);
      float core=softTrace(v,0.39*width,aa);
      vec3 shell=mix(gelled,lamp,0.49)*metal*(0.147+1.23*key);
      shell+=copper*(0.017*wash+0.087*spill)+lamp*lip*0.179*key;
      shell+=linked*light*(0.119*halo+0.619*metal+0.517*rim);
      vec3 diffuser=mix(gelled,lamp,0.237)*metal*0.127;
      diffuser+=linked*light*(0.53+1.47*metal+0.531*core);
      diffuser+=lamp*hit*1.91*u_p.w;
      c=mix(c,mix(shell,diffuser,glass),face);
      hot=face*(hit*u_p.w+0.317*glass*drive*voltage+rim*0.37);
    }
    float cap=0.121+0.911*glintZone(fn)*smoothstep(0.171,0.717,hot);
    float meter=luma709(c)/cap;
    return u_pal[0]*0.17+c*inversesqrt(1.0+meter*meter);
  }
`;