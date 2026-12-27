// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// A shallow studio set. Resolve the twist of three separate bands in
// depth, so the crossings carry a shadow onto whichever one passes below.
export const BRAID = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  struct Band {
    vec3 face;
    float alpha;
    float depth;
    float occlusion;
    vec3 bounce;
  };
  Band silk(float phase,vec2 p,vec2 m,vec2 n,float k,vec3 tint,vec3 fill,float rate) {
    float arch=sin(phase),depth=cos(phase);
    float tilt=0.5+0.49*cos(phase+1.19*sin(3.21*p.x+k)+0.729*n.x);
    float radius=0.241+0.069*cos(2.817*p.x+0.631*m.x+0.43);
    float y=p.y-radius*arch;
    float slope=rate*radius*depth+0.173;
    float metric=sqrt(1.0+slope*slope);
    float w=(0.017+0.092*tilt)*u_p.y*sqrt(metric);
    float f=y/w;
    float aa=opticalPixel()*metric;
    float cover=smoothstep(-aa,aa,w-abs(y));
    float a=phase+0.83+0.247*n.y;
    float ridge=0.57*cos(a)+0.111*sin(9.1*p.x+0.73*k);
    float spec=0.5+0.5*sin(a-0.497+0.33*m.y);
    float rim=penumbra((abs(y)-0.937*w)/metric,0.0017+0.011*w);
    float back=bell((f+0.7*ridge)*1.371);
    float key=bell((f-ridge)*(1.13+1.719*tilt));
    float glint=penumbra((f-ridge+0.057)*w/metric,0.0037+0.079*w);
    // Travel with the cloth. Steep sections have more fabric per
    // column, approximated by the second harmonic of the bend.
    float tangentRate=rate*radius;
    float bulge=tangentRate*tangentRate/(2.0+tangentRate*tangentRate);
    float u=(phase+0.239*bulge*sin(2.0*phase))/rate;
    vec2 warp=vec2(u,0.119*f+0.51*k);
    float threads=1.0+0.139*grainField(warp*vec2(0.21,1),83.0)+0.163*grainField(warp,231.0);
    float weave=29.0*f+0.719*sin(3.9*u+k);
    float flute=cos(TAU*weave);
    float footprint=u_resolution.y*opticalPixel();
    float fade=1.0-smoothstep(0.161,0.421,footprint*fwidth(weave));
    threads+=0.113*flute*fade;
    float roll=0.019*sin(4.51*u+0.39*k);
    float selvage=penumbra((abs(y)-(0.883+roll)*w)/metric,0.00119);
    selvage*=smoothstep(2.1,9.3,w/aa);
    float luminous=(0.49+0.43*depth)*(0.859+0.271*sin(6.379*p.x+2.187*k+0.713*m.x));
    vec3 sheen=mix(tint,fill,0.031+0.089*tilt);
    vec3 silkBody=tint*(0.067+0.111*back+0.177*key);
    silkBody+=sheen*(0.43*key+0.27*glint)*spec;
    silkBody+=mix(fill,tint,0.71)*(0.017+0.137*spec)*rim;
    silkBody+=mix(vec3(1.0),tint,0.69)*(0.051+0.347*spec)*glint*bell(1.71*cos(a+0.33));
    silkBody+=dispersed(tint,-0.31)*(0.017+0.173*back)*(1.0-spec);
    vec3 champagne=mix(tint,fill,0.29)+vec3(0.19);
    float seamLight=0.109+0.81*spec+0.671*glint;
    silkBody+=champagne*seamLight*(0.127*selvage+0.137*rim);
    float satin=9.27*f+0.127*sin(1.91*u);
    float streak=0.71+0.23*cos(TAU*satin)*(1.0-smoothstep(0.161,0.421,footprint*fwidth(satin)));
    silkBody+=champagne*streak*glint*(0.117+0.511*spec);
    vec3 body=silkBody*threads*luminous;
    vec3 bounce=tint*(0.191+spec)*luminous*bell((y-0.011)*6.3)*0.089;
    float drop=0.59*smoothstep(-0.113,0.061,w-abs(y+0.051));
    float contact=0.279*smoothstep(-0.029,0.019,w-abs(y+0.017));
    return Band(body,cover,depth,drop+contact,bounce);
  }
  void inOrder(inout Band a,inout Band b) {
    if(a.depth>b.depth){
      Band tmp=a;
      a=b;
      b=tmp;
    }
  }
  vec3 layerSilk(vec3 base,Band strand){
    return mix(base*(1.0-strand.occlusion)+strand.bounce*smoothstep(0.011,0.123,peak3(base)),strand.face,strand.alpha);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.071,1.17);
    vec2 m=lampOrbit(u_seed.z+2.391,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.391,returnPhase(t),travel);
    vec2 p=gelPoint(fn);
    p.x*=1.0+0.891*(1.0-smoothstep(0.59,1.33,u_resolution.x/u_resolution.y));
    vec2 q=turn(-0.291+0.073*m.y)*p;
    q.y-=0.141*sin(2.813*q.x+0.719*n.y)+0.051*m.x;
    float rate=u_p.x*(1.169+0.873*u_complexity);
    float u=q.x*rate+0.791*m.x+0.279*n.y+0.239*sin(2.617*q.x+0.821*n.x)+0.391*u_seed.w;
    vec3 blue=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    Band a=silk(u,q,m,n,0.0,blue,rose,rate);
    Band b=silk(u+TAU/3.0,q,m,n,1.0,rose,gold,rate);
    Band c=silk(u-TAU/3.0,q,m,n,2.0,gold,blue,rate);
    inOrder(a,b);inOrder(b,c);inOrder(a,b);
    float high=spot((p-vec2(0.561+0.251*m.x,0.631))*vec2(2.71,5.31));
    float low=spot((p-vec2(-0.73+0.319*n.y,-0.517))*vec2(2.91,3.73));
    vec3 pad=rose*(0.011+0.271*high)+blue*(0.023+0.371*low);
    float studio=bell((p.x-0.31*n.x-0.217*p.y)/0.519);
    pad+=mix(blue,rose,0.47)*studio*0.057;
    pad*=1.0+0.17*grainField(p,2.1);
    vec3 color=layerSilk(layerSilk(layerSilk(pad,a),b),c);
    return negativeLight(color,vec3(0.0),fn);
  }
`;

// Five silk streamers wrap a common spindle. Project each cut edge
// separately. Its shadow falls across the folds that lie behind it.
// Distances are in frame heights so a narrow inner fold resolves as
// a single soft reflection, without the sparkle of a polar singularity.
export const VORTEX = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.29,1.071);
    vec2 m=lampOrbit(u_seed.z+0.39,t,travel);
    vec2 n=lampOrbit(u_seed.x+1.219,-t,travel);
    float wide=smoothstep(0.57,1.61,u_resolution.x/u_resolution.y);
    vec2 p=gelPoint(fn);
    p.x*=1.39-0.39*wide;
    vec2 v=p-vec2(0.213+0.379*wide+0.037*m.x,-0.149+0.067*n.y);
    v.y*=1.173+0.057*m.y;
    float r=sqrt(dot(v,v)+0.0000001);
    vec2 dir=v/r;
    float angle=r<0.001?0.0:atan(v.y,v.x);
    float twist=u_p.x*(0.159+0.187*u_complexity);
    float spindle=log(r+0.073);
    float sweep=angle+twist*spindle+0.271*m.y+0.139*n.x;
    float aa=1.177*opticalPixel();
    float metric=r*inversesqrt(1.0+twist*twist);
    float vanishing=smoothstep(0.027+aa,0.159+aa,r);
    vec3 green=gel(u_pal[1]),purple=gel(u_pal[2]),aqua=gel(u_pal[3]);
    vec3 deep=dispersed(green,1.117),pearl=lampColour();
    vec3 c=mix(deep,purple,0.5+0.43*dir.y)*(0.009+0.011*vanishing);
    vec3 shine=vec3(0);
    float lamp=dot(dir,vec2(cos(0.791+m.x),sin(0.791+m.x)));
    for(int i=0;i<5;i++){
      float k=float(i),hand=(i%2==0?1.0:-1.0);
      float turnPhase=0.913*k+0.731*spindle+0.517*n.y;
      float ripple=cos(turnPhase+0.717*m.x);
      float angleDelta=sweep-TAU*k/5.0+0.123*ripple+0.057*hand*sin(3.731*r-0.419*m.x);
      float offset=atan(sin(angleDelta),cos(angleDelta));
      float width=(0.681+0.137*sin(turnPhase+0.419)+0.117*ripple)*u_p.y;
      float s=offset/width;
      float d=(abs(offset)-width)*metric;
      float mask=1.0-smoothstep(-aa,aa,d);
      float edge=penumbra(d+min(0.0073,0.061*metric),min(0.0047,0.053*metric));
      float piping=penumbra(d+min(0.021,0.123*metric),min(0.001,0.031*metric));
      float shadow=smoothstep(-aa,0.083+aa,-d+0.071);
      float support=1.0-0.917*shadow;
      float lift=sin(1.531*turnPhase+0.61*m.y+0.219*r);
      float fold=hand*s+(0.39+0.137*ripple)*lift;
      float body=bell((fold+0.37)*1.73);
      float gleam=bell((fold-0.193)*3.97);
      float lampKey=0.53+0.317*lamp+0.219*lift;
      // The dye belongs to the cloth. Change the light on each turn
      // without carrying its pigment through a neutral midpoint.
      float pigment=0.173+0.131*sin(2.71*k+1.331);
      vec3 ink=i%2==0?dye(purple,deep,pigment):dye(green,aqua,pigment);
      vec3 border=mix(ink,pearl,0.319+0.183*lamp);
      vec2 warp=vec2(0.091*spindle+0.617*k,0.193*s);
      float grain=1.0+0.113*grainField(warp,173.0)*smoothstep(0.117,0.357,r);
      float cycles=37.0*aa/(width*metric);
      float threads=(1.0-smoothstep(0.053,0.213,cycles))*cos(219.0*s+0.937*lift);
      vec3 panel=ink*(0.013+(0.037+0.193*body+0.173*gleam)*(0.629+0.417*lampKey));
      panel+=mix(aqua,deep,0.371+0.217*lift)*(0.017+0.193*gleam)*max(0.0,lampKey);
      panel*=grain*(1.0+0.017*threads)*(1.0-0.531*bell((s+0.89)*4.397));
      float facing=smoothstep(-0.13,0.91,0.731*lift+0.471*lamp);
      vec3 reflection=border*(0.031+0.417*facing)*(edge+0.417*piping);
      c=mix(c*support,panel,mask);
      shine=shine*(1.0-mask)*support+reflection;
    }
    float field=length((fn-vec2(0.47,0.49))*vec2(1.113,2.471));
    float veil=0.327+0.761*smoothstep(0.153,0.831,field);
    return negativeLight(c*vanishing*veil,shine*vanishing*veil,fn);
  }
`;
