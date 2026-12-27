// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Register colour and relief to the same piece of material. A small
// second source can lift the reverse side of a fold independently.
const ENGRAVING = SPECTRAL_LIGHT + glsl`
  float fibreTooth(vec2 p){
    return 1.0+0.149*grainField(p,357.0)+0.077*grainField(p,131.0);
  }
  float yarn(float y,float count){
    float fade=1.0-smoothstep(0.171,0.579,opticalPixel()*count);
    return fade*cos(TAU*y*count);
  }
  float cuttingEdge(float d){
    float aa=0.91*opticalPixel();
    return smoothstep(-aa,aa,d);
  }
`;

// Silk bands. The projected width follows the turn of the cloth. The
// highlight moves from the broad satin face to the thin stitched crest.
export const HARMONIC_BANDS = ENGRAVING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.37,1.037);
    vec2 m=lampOrbit(u_seed.z+0.331,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.93,-t,travel);
    vec2 p=gelPoint(fn);
    float tall=1.0-smoothstep(0.53,1.39,u_resolution.x/u_resolution.y);
    p.x*=1.0+0.79*tall;
    vec3 green=gel(u_pal[1]),violet=gel(u_pal[2]);
    vec3 cobalt=dispersed(u_pal[1],0.917),ice=lampColour();
    float pool=spot((p-vec2(-0.537+0.39*m.y,0.517))*vec2(2.117,6.79));
    float low=spot((p-vec2(0.43+0.47*n.x,-0.517))*vec2(3.79,4.7));
    vec3 c=cobalt*(0.011+0.163*pool)+violet*(0.011+0.197*low);
    vec3 lamp=vec3(0);
    for(int i=0;i<5;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float f=k/(u_p.x-1.0);
      float x=p.x+0.39-0.71*f;
      float swing=0.391*k+0.813*m.y+0.319*n.x;
      float phase=3.717*x+swing+0.237*cos(2.17*x-0.913*n.y);
      float broad=sin(phase)+0.411*sin(1.913*x-1.37*n.y);
      float roll=cos(2.271*x-0.531*m.x+2.873*f);
      float flare=sin(4.31*x+0.317*n.x+0.271*m.y+0.43*k);
      float seam=p.y-0.593*(f-0.5)-0.119*p.x-u_p.y*broad;
      float width=0.077+0.119*roll*roll;
      float twist=0.57*flare+0.391*roll;
      float back=seam+width*(0.179+1.41*twist*u_p.z);
      float offset=width*(0.59+0.521*twist*u_p.z);
      float d=back/offset;
      float facing=0.53+0.47*twist;
      float angle=0.571*m.x+0.271*n.y;
      float fold=d+0.397*roll-0.179*angle;
      float rim=0.171+0.829*bell((flare-0.177*m.x)/0.571);
      float key=bell((p.x-0.931*n.y+0.531-0.971*f)/0.513);
      float hot=bell((p.x-0.631*m.y+0.571*f-0.317)/0.217);
      vec3 tint=dye(green,violet,0.19+0.697*f+0.197*roll);
      vec3 reverse=dye(cobalt,violet,0.091+0.677*f);
      vec3 fabric=dye(reverse,tint,0.091+0.839*facing);
      float edge=abs(back)-offset;
      float mask=1.0-cuttingEdge(edge);
      float shadow=1.0-0.773*bell(max(edge,0.0)/0.037);
      float coarse=yarn(back,117.0);
      float fine=yarn(back-0.073*offset,293.0);
      float nap=1.0+(0.117*coarse+0.221*fine)*u_complexity;
      float fringe=0.29+0.71*smoothstep(0.017,0.511,abs(p.y)+0.191*abs(x));
      float shine=grazing(back+offset*0.517,offset*0.39,offset*0.113);
      float diffuse=0.013+0.279*bell(fold*1.73)+0.047*bell(d*0.91);
      vec3 silk=fabric*diffuse*(0.291+0.371*facing+0.81*key);
      silk+=tint*shine*(0.071+0.317*rim);
      silk+=reverse*bell((fold-0.571)*4.713)*(0.071+0.271*u_complexity);
      float stitch=penumbra(back-0.897*offset,0.0013+0.023*offset);
      float lip=grazing(back+offset,0.00131,0.017);
      float stripe=penumbra(back+offset*0.731,0.071*offset);
      vec3 satin=mix(tint,ice,0.153+0.317*hot);
      vec3 glare=satin*(0.089+u_p.w*(0.137+0.671*hot+0.531*key));
      float crease=penumbra(back+offset*(0.269-0.093*twist),0.031*offset);
      float spec=0.417*lip+0.351*stitch+0.637*stripe*rim+0.291*shine*hot;
      spec+=crease*(0.169+0.741*key)*rim;
      silk+=reverse*penumbra(back+offset*0.137,0.113*offset)*0.237*hot;
      c=mix(c*shadow,silk*nap*fringe,mask);
      lamp=mix(lamp*shadow,glare*spec*fringe,mask);
      lamp+=tint*exp(-abs(edge)*33.1)*hot*0.039;
    }
    return negativeLight(c*fibreTooth(p),lamp,fn);
  }
`;

// Slices following a contour through a polished block. Keep the join
// shut all the way around the arch. The tide marks and capillary line
// follow the same outline, even as the off-centre light moves.
export const WAVE_ARCHES = ENGRAVING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.297,1.093);
    vec2 m=lampOrbit(u_seed.y+0.147,t,travel);
    vec2 n=lampOrbit(u_seed.x+1.369,-t,travel);
    float ar=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.51,1.37,ar);
    vec2 p=framePoint(fn);
    p.x*=(1.0+0.619*tall)/(1.0+0.397*max(0.0,ar-1.79));
    vec2 q=p-vec2(0.391-0.217*tall,-0.691);
    float phase=3.47*q.x-1.79*q.y+0.417*m.x;
    float fold=sin(phase)+0.413*cos(2.131*q.x+3.17*q.y+0.391*n.y);
    float line=6.713*q.x+4.31*q.y+0.737*n.x;
    float ridge=cos(line+0.971*fold);
    float turbulence=brush(q*2.17+0.189*n+u_seed.xz);
    float bend=u_p.y*(0.169*fold+0.047*ridge);
    float ripple=u_p.z*(0.107*turbulence+0.063*sin(line*1.13+0.91*bend));
    vec2 world=q*vec2(0.87,1.07);
    float path=length(world)+bend+ripple;
    float pitch=u_p.x/(0.791+0.417*u_complexity);
    float h=path/pitch;
    float k=floor(h+0.5);
    float x=(h-k)*pitch;
    float offset=abs(x);
    float groove=0.019+0.117*pitch;
    float carving=exp(-offset/groove);
    float side=1.0-smoothstep(0.317*pitch,0.493*pitch,offset);
    float slope=0.5+0.5*sin(8.29*path+0.73*fold-0.411*m.y);
    float key=bell((p.x+0.47*p.y+0.619*n.y)/0.419);
    float back=bell((p.y-0.47*p.x+0.391*m.x)/0.179);
    float rim=bell((p.x+0.427*p.y+0.119*m.x-0.537)/0.147);
    float warm=0.5+0.5*tanh(-2.139*p.x+2.791*p.y+1.173*ridge+0.53*m.y);
    vec3 teal=gel(u_pal[1]),amber=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 dyeA=dye(teal,amber,warm);
    vec3 deep=dye(dispersed(u_pal[1],0.347),amber,0.317+0.31*fold);
    vec3 stone=dye(deep,dyeA,0.411+0.479*slope);
    float nap=fibreTooth(p)+0.091*yarn(path,277.0);
    float copper=0.5+0.5*cos(4.19*path+0.391*m.y);
    vec3 ore=dye(dyeA,gold,copper*0.69);
    vec3 c=stone*(0.023+0.051*key+0.027*back+0.097*slope);
    float lip=side*grazing(x-0.013,0.011,0.231*pitch);
    float thread=penumbra(x-0.011,0.0021);
    float trace=side*grazing(x-0.217*pitch,0.119*pitch,0.0037);
    float shadow=1.0-0.971*carving;
    c*=shadow;
    c+=ore*lip*(0.019+0.347*key+0.091*back);
    c+=dyeA*trace*0.117*(0.371+0.691*u_complexity);
    float gleam=bell((line-0.031*path-1.37*m.x)/1.87);
    float hot=0.097+0.531*gleam+0.471*key+0.213*back+0.671*rim;
    vec3 glint=mix(ore,lampColour(),0.347*gleam);
    vec3 shine=glint*(0.137+0.917*u_p.w)*thread*hot;
    shine+=ore*trace*back*rim*0.193+teal*bell((p.y+0.531)*7.13)*0.087*shadow*(0.391+0.631*key);
    return negativeLight(c*nap,shine,fn);
  }
`;

// Hammered copper set into fluted amethyst. Two ranks of circular
// cut-outs make each almond-shaped opening. Light from behind the
// lattice reveals the tooling at their intersections.
export const VESICA_LATTICE = ENGRAVING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.631,1.063);
    vec2 m=lampOrbit(u_seed.w+0.47,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.73,-t,travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float gate=1.0+0.231*max(0.0,ar-1.81);
    float pitch=u_p.x*(1.579-0.317*u_complexity);
    vec2 q=turn(-0.129)*(p-vec2(0.137,-0.131));
    q+=vec2(brush(p*9.731+u_seed.xy),brush(p*7.97+u_seed.zw))*0.00093;
    float radius=pitch*(0.413+0.017*u_p.z*m.x);
    float width=min(u_p.y*1.43,0.031*pitch);
    vec3 glass=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 brass=gel(u_pal[3]),blue=dispersed(u_pal[1],-0.479);
    float cloud=brush(p*1.793+u_seed.xy+0.191*m);
    float beam=(p.x-0.431*p.y)/gate+0.571*m.y-0.091*cloud;
    float broad=bell(beam/0.337);
    float flare=bell((beam-0.113)/0.071);
    float glow=spot((fn-vec2(0.231+0.17*n.x,0.931+0.13*n.y))*vec2(3.7,5.1));
    float pool=spot((fn-vec2(0.871+0.11*n.y,0.071+0.089*m.x))*vec2(5.31,4.31));
    float window=0.011+0.241*glow+0.317*pool+0.069*broad;
    vec3 colour=dye(blue,glass,0.511+0.73*cloud);
    vec3 c=colour*window;
    vec3 shine=vec3(0.0);
    float grain=fibreTooth(p);
    float prior=1.0;
    float brushwork=grainField(p,311.0)+0.47*grainField(p,169.0);
    float setting=brush(17.3*p+u_seed.wx)*0.071;
    float ripple=brush((p+vec2(0.61*cloud,0.0))*11.31+u_seed.zx);
    float film=1.0+0.113*ripple+0.319*brushwork;
    for(int i=0;i<2;i++){
      float rank=float(i);
      vec2 cell=q/pitch+0.5*rank;
      vec2 delta=(fract(cell)-0.5)*pitch;
      float r=length(delta);
      float d=r-radius;
      vec2 normal=delta/max(r,0.017);
      vec2 id=floor(cell);
      vec2 jitter=hash22(id+13.317*rank+u_seed.yx);
      float angle=1.39*n.y+3.141*rank+1.37*jitter.y;
      float slope=dot(normal,vec2(cos(angle),sin(angle)));
      float facing=0.5+0.5*slope;
      float ridge=bell((slope-0.61)/0.231);
      float segment=0.5+0.5*jitter.x;
      float inside=1.0-cuttingEdge(d);
      // End the cast shadow just short of the next cell. The two
      // bevels must still read separately at the smallest pitch.
      float fade=1.0-smoothstep(0.043*pitch,0.067*pitch,abs(d));
      float depth=1.0-0.91*bell(d/(0.011+width))*fade;
      float skin=0.53+0.273*yarn(delta.x+0.31*delta.y,119.0)+0.271*ripple;
      c+=colour*inside*window*(0.173+0.431*facing+0.173*skin)*segment;
      c*=depth;
      vec3 gilt=dye(copper,brass,0.19+0.417*facing);
      vec3 face=gilt*(0.021+0.231*facing)*(0.137+0.411*broad+0.53*glow+0.371*pool);
      float turnLight=penumbra(d-width*(0.171+setting),0.31*width);
      face+=gilt*turnLight*(0.083+0.419*ridge)*segment;
      face*=film;
      float mask=1.0-cuttingEdge(abs(d)-width);
      c=mix(c,face*grain,mask);
      float glint=penumbra(d+0.713*width,0.139*width);
      float bead=penumbra(d-0.819*width,0.137*width);
      float key=0.113+0.47*broad+0.371*glow+0.397*pool;
      vec3 light=mix(gilt,lampColour(),0.317+0.31*flare);
      shine*=1.0-mask;
      shine+=light*key*(glint*ridge+bead*facing)*(0.13+segment)*film;
      float stud=width*0.691;
      float joint=penumbra(d,stud)*penumbra(prior,stud);
      float glimmer=0.071+0.83*flare+0.417*pool+0.31*ridge;
      shine+=light*joint*(0.391+1.671*u_p.w)*glimmer*key;
      prior=d;
    }
    // Allow the centre to fall into shadow along the diagonal
    // cast by the sash, with a second pool on the far sill.
    float centre=length((fn-0.5)*vec2(1.239,1.917));
    float reveal=0.291+0.741*smoothstep(0.117,0.793,centre+0.093*cloud);
    return negativeLight(c*reveal,shine*reveal,fn);
  }
`;
