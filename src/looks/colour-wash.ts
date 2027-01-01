// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { EDGE_FILTER, LANTERN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// Project the same wash at each aspect, using a little extra field at
// either side of 16:9. Each light moves relative to its rest position.
// Keep the focus and centre of projection moving at different rates.
export const COLOUR_WASH = SPECTRAL_LIGHT + EDGE_FILTER + glsl`
  vec2 washSpace(vec2 fn) {
    float wide=smoothstep(0.57,2.13,u_resolution.x/u_resolution.y);
    vec2 plane=(fn-0.5)*vec2(mix(0.991,1.79,wide),1.0)/u_p.x;
    // Open the margins on long walls without cropping a portrait.
    plane.x*=1.0+0.29*min(3.0,max(0.0,u_resolution.x/u_resolution.y-1.79));
    return plane;
  }
  vec3 washFilm(vec3 c,vec3 highlights,vec2 fn) {
    vec3 coloured=negativeLight(c,highlights,fn);
    float grey=luma709(coloured);
    // At high saturation a negative component would have to clip,
    // raising luma. Keep the luminous weight of the original wash.
    vec3 bright=max(mix(vec3(grey),coloured,u_p.w),vec3(0.0));
    return bright*min(1.0,grey/max(0.0001,luma709(bright)));
  }
`;

export const LANTERN_WASH = LANTERN_LIGHT + EDGE_FILTER + glsl`
  vec2 lanternField(vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float span=mix(0.931,aspect,smoothstep(0.659,1.169,aspect));
    // Extra space is useful on a wide screen. Keep the illumination
    // moving across the whole width even on a very long wall.
    span-=max(0.0,span-1.91)*0.557;
    return (fn-0.5)*vec2(span,1.0)/u_p.x;
  }
  vec3 lanternPrint(vec3 c,vec3 key,vec2 fn){
    return lanternExposure(c,key,fn,u_p.w);
  }
`;

// Two currents pull the same suspension of ink into a broad curl and a
// smaller counter-eddy. Follow the distorted coordinates into the light
// and shadow, so the filaments move with the body of the cloud.
export const LIQUID_CLOUD = COLOUR_WASH + glsl`
  vec2 eddy(vec2 p, vec2 centre, float radius, float strength) {
    vec2 r=p-centre;
    float spin=strength*spot(r/radius);
    return centre+turn(spin)*r;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),span=boundedTravel(1.37,1.013);
    vec2 m=lampOrbit(u_seed.w+1.37,t,span);
    vec2 v=lampOrbit(u_seed.y+0.83,-t,span);
    vec2 n=lampOrbit(u_seed.z,2.0*t,span);
    vec2 p=turn(0.41+0.14*u_p.z*m.x)*washSpace(fn);
    vec2 wind=u_p.y*vec2(0.731*m.x,0.53*m.y);
    vec2 q=p-wind;
    q.y+=0.031*cos(7.31*q.x+0.71*v.x);
    vec2 drift=vec2(brush(2.19*q+u_seed.xz+0.17*m),brush(2.27*q.yx+u_seed.wy+0.27*v));
    vec2 fold=vec2(brush(5.91*q+drift+u_seed.zw),brush(5.17*q.yx+0.79*drift+u_seed.xy));
    q+=0.117*drift+(0.011+0.031*u_complexity)*fold;
    vec2 centre=vec2(-0.28,0.07)+0.077*v;
    vec2 a=eddy(q,centre,0.409+0.091*u_p.z*v.x,1.83+0.56*m.y);
    vec2 b=eddy(a,vec2(0.35,-0.11)+0.079*n,0.371,-1.71-0.39*v.y);
    // Use the same low frequencies to push the fine detail and bend
    // the boundary. Diffusion erases the tiniest folds first.
    vec2 current=vec2(brush(2.49*b+u_seed.xy+0.141*v),brush(2.93*b.yx+u_seed.zw+0.17*m));
    vec2 u=b+0.079*current;
    vec2 path=vec2(4.17,6.77)*u+u_seed.wz;
    float wave=brush(path+0.159*n);
    vec2 flow=turn(0.931)*(2.17*path+0.47*wave+0.21*current);
    float folds=brush(flow+0.13*v);
    float hair=projectedBrush(turn(-0.719)*flow*2.09+0.57*folds+0.19*m);
    float fine=projectedGrain(0.057*flow+0.021*folds,118.0);
    float detail=0.13+0.87*u_complexity;
    float wisp=wave+0.52*folds+detail*(0.31*hair+0.17*fine);
    float depth=u.y+0.077*sin(4.19*u.x+0.31*v.y)+0.053*wisp;
    float lower=depth+0.137+0.057*current.x+0.031*folds;
    float upper=depth-0.149-0.077*current.y+0.031*hair;
    float key=bell(2.73*(q.x+0.29-0.13*v.x));
    float fill=bell(2.19*(q.x-0.47-0.19*m.x));
    float plume=exp2(1.13*current.y+0.73*wisp);
    float shade=exp2(-1.03*current.x-0.71*wisp);
    vec3 blue=gel(u_pal[1]),iris=gel(u_pal[2]),warm=gel(u_pal[3]);
    vec3 c=blue*(0.011+0.031*spot(2.1*p+v));
    c+=blue*(0.051+0.291*fill)*smoothstep(-0.03,0.31,upper)*shade;
    c+=iris*(0.031+0.36*key)*(1.0-smoothstep(-0.29,0.051,lower))*plume;
    // Transmitted colour reaches further into the haze than reflected
    // light. The core of the back curl picks up the opposite lamp.
    // A paler suspension in front of the dense curl. Its smaller eddies
    // pass over the pigment boundary, breaking up the specular strip.
    vec2 nearFlow=7.41*q+0.73*current+0.53*drift+u_seed.xw+0.21*v;
    float veil=brush(nearFlow);
    vec2 fingers=turn(0.87)*nearFlow*2.17+0.71*veil+0.31*wave+0.21*n;
    float fog=brush(fingers);
    float smoke=veil+0.61*fog+0.41*detail*projectedBrush(turn(-0.61)*2.29*fingers+0.81*fog+0.13*m);
    float light=exp2(1.13*fold.y+0.69*wave+0.41*hair+0.73*smoke);
    float rim=edgeBloom(lower,0.077,0.031);
    float returnLight=edgeBloom(upper,0.051,0.137);
    float glint=edgeCore(lower-0.041+0.039*wave,0.023);
    vec3 hot=mix(iris,warm,0.59*key)*rim*key*(0.079+0.231*light*plume);
    hot+=dispersed(u_pal[1],-0.53)*returnLight*fill*(0.141+0.247*shade);
    hot+=mix(lampColour(),warm,0.61)*glint*key*key*(0.073+0.19*plume);
    hot+=blue*edgeCore(upper-0.067+0.073*wave,0.031)*fill*shade*0.291;
    float back=edgeCore(u.y+0.131*current.y-0.063*wisp,0.21);
    c+=mix(blue,iris,0.39)*back*spot(3.49*(q-centre))*0.117*shade;
    float fringe=lower+0.059*fold.x+0.031*wisp+0.043*smoke;
    float ray=edgeCore(fringe,0.019)*light;
    hot+=lampColour()*ray*key*key*0.171;
    hot+=iris*edgeCore(fringe+0.093+0.041*drift.x,0.039)*key*0.19;
    hot+=blue*edgeCore(upper-0.181-0.051*fold.y,0.047)*fill*0.127;
    float slip=0.049*smoke+0.13*current.x-0.043*wave;
    float haze=edgeBloom(lower+slip,0.147,0.113)*smoothstep(-0.47,0.83,smoke);
    float mist=edgeBloom(upper-slip,0.083,0.179)*smoothstep(-0.69,0.79,smoke);
    hot+=mix(iris,lampColour(),0.47)*haze*(0.017+0.153*key*key);
    hot+=dispersed(u_pal[1],-0.391)*mist*(0.039+0.181*fill);
    hot*=exp2(0.59*smoke+0.247*fog);
    c*=exp2(0.47*fold.y+0.41*fine*detail+0.237*hair+0.39*smoke);
    return washFilm(c,hot,fn);
  }
`;

// The sheet gathers near one edge of the frame and falls away from
// the viewer on the return. Draw the translucent back of the curtain
// first, then let the thicker fold hide the lights seen through it.
export const VELVET_AURORA = COLOUR_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.371,1.013);
    vec2 m=lampOrbit(u_seed.x+1.317,t,span);
    vec2 n=lampOrbit(u_seed.z+0.439,-t,span);
    vec2 v=lampOrbit(u_seed.w,2.0*t,span);
    vec2 p=turn(-0.197+0.131*u_p.z*m.x)*washSpace(fn);
    vec2 q=p-vec2(0.971*m.x,0.41*m.y)*u_p.y;
    float ripple=0.031+0.073*u_complexity;
    float x=q.x+0.171*sin(3.41*q.y+0.513*n.x);
    float cloud=brush(2.19*q+u_seed.wz+0.157*n);
    float crest=0.181+0.231*cos(4.17*x-0.69*n.y)+0.031*cloud;
    float valley=0.21*sin(2.39*x+0.71*m.y)+ripple*cos(6.71*x+0.47*v.x);
    float seam=0.043+0.061*bell(3.91*x-0.37*n.y);
    float key=bell(3.19*(x-0.191)-0.77*m.x);
    float side=bell(2.17*(x+0.39)+0.47*n.x);
    float lift=0.37+u_p.z*(0.237+0.173*v.x);
    float rise=q.y-crest+0.17*valley;
    vec3 plum=gel(u_pal[1]),aqua=gel(u_pal[2]),peach=gel(u_pal[3]);
    vec3 ice=mix(aqua,lampColour(),0.169);
    vec3 c=plum*(0.009+0.031*spot(2.71*p-0.27*m));
    vec3 hot=vec3(0.0);
    // Light stretches away from each crease. Fibre density is measured
    // across the ribbon, with different focal depths through the fold.
    for(int i=0;i<3;i++){
      float j=float(i);
      float z=j-1.0;
      float gather=sin(4.19*x+0.741*z+0.83*n.y);
      float sweep=0.109*sin(3.73*x+0.517*j-0.73*m.x);
      float d=rise+z*seam+lift*(sweep+0.137*gather);
      float h=x+0.053*gather-z*0.19-0.13*d;
      float streak=projectedBrush(vec2(29.0*h,1.73*d)+u_seed.xy+0.47*v);
      float yarn=projectedGrain(vec2(0.731*h,0.027*d),137.1);
      float fibres=exp2((0.71*streak+0.87*yarn)*(0.21+u_complexity));
      float light=bell(2.17*x+0.913*z-0.417*n.x);
      float flare=bell(9.71*x+2.731*z+0.937+0.717*v.x);
      float width=0.0063+0.013*abs(z)+0.019*(1.0-light);
      float edge=edgeCore(d,width);
      float shaft=edgeBloom(d,0.031+0.017*z,0.179+0.091*gather);
      fibres=mix(1.0,fibres,smoothstep(-0.031,0.057,d));
      vec3 tint=mix(aqua,plum,0.131+0.12*z);
      float caustic=bell(6.71*x+1.61*z+0.69*n.y);
      c+=tint*shaft*(0.019+0.071*light+0.319*caustic)*fibres;
      hot+=ice*edge*(0.061+0.179*light+0.431*caustic)*sqrt(fibres);
      hot+=aqua*edgeBloom(d-0.037,0.039,0.097)*light*0.071;
      // The thinner edge catches a moving line of reflected skylight.
      float rim=edgeCore(d,0.003+0.004*abs(z));
      hot+=mix(aqua,vec3(1.0),0.63)*flare*rim*(0.231+0.371*caustic);
      c+=aqua*edgeBloom(d-0.031,0.047,0.137)*flare*fibres*0.217;
    }
    float edge=q.y+0.143-valley+0.131*x-0.079*crest;
    float rim=bell(3.47*x+0.731+0.717*n.y);
    float fall=edge-0.139*sin(3.91*x-0.53*n.x)+0.047*cloud;
    float cover=1.0-smoothstep(-0.147,0.071,edge);
    float nap=projectedGrain(vec2(0.17*x,edge),153.1)*u_complexity;
    float face=edgeBloom(edge,0.169,0.014+0.043*side);
    float sheen=brush(vec2(3.19*x,14.71*edge)+0.31*m+u_seed.wz);
    float velvet=exp2(0.317*nap+0.63*cloud+0.473*sheen);
    float turnIn=bell(5.173*x-2.17+0.531*m.x);
    c*=1.0-0.87*cover;
    hot*=1.0-cover;
    c+=plum*(0.041+0.237*rim+0.331*turnIn)*face*velvet;
    c+=plum*edgeCore(fall+0.179,0.137)*(0.073+0.237*side)*velvet;
    hot+=mix(peach,plum,0.473)*edgeBloom(fall,0.137,0.017)*0.237*side;
    hot+=mix(plum,ice,0.317)*edgeCore(edge,0.006+0.017*key)*(0.071+0.391*rim+0.41*turnIn);
    hot+=peach*edgeCore(fall+0.031,0.017)*side*side*0.19;
    hot+=mix(plum,peach,0.51)*edgeCore(edge+0.063+0.031*cloud,0.013)*turnIn*0.41;
    hot+=plum*edgeCore(fall+0.13,0.043)*rim*0.219;
    float light=bell(4.71*x+1.19-0.93*n.x);
    float glint=edgeCore(fall+0.011*sheen,0.009);
    glint*=1.0-smoothstep(-0.041,0.047,edge);
    hot+=mix(plum,vec3(1.0),0.57)*glint*(0.027+0.19*turnIn+0.247*light);
    float inside=edgeCore(fall+0.287+0.093*cos(4.31*x+v.y),0.089);
    c+=plum*inside*(0.037+0.047*side+0.097*turnIn)*velvet;
    float bounce=fall+0.37+0.131*valley;
    c+=mix(aqua,plum,0.63)*edgeBloom(bounce,0.29,0.173)*turnIn*0.047;
    return washFilm(c,hot,fn);
  }
`;

// Light spilled through a crest, from below. Project the moving
// surface onto successively deeper layers. Where neighbouring rays
// converge the band is narrower and the irradiance increases.
export const COLOR_TIDE = COLOUR_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.273,1.031);
    vec2 m=lampOrbit(u_seed.y+2.31,t,span);
    vec2 n=lampOrbit(u_seed.w+0.79,2.0*t,span);
    vec2 p=washSpace(fn);
    vec2 wind=u_p.y*m;
    float v=p.y+0.37*wind.y;
    float x=p.x-1.19*wind.x+0.13*v;
    vec3 sea=gel(u_pal[1]),cyan=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 ink=dispersed(u_pal[1],0.613);
    float depth=max(0.0,0.651-v);
    float through=exp2(-4.73*depth);
    float source=0.39+0.13*n.x+0.29*wind.x;
    float spread=0.237+1.191*depth;
    // Back-project the refracted shafts to their source. Fine rays
    // inside a single broad opening follow the same capillary ripple.
    float ray=(p.x-source)/spread;
    ray+=0.253+0.009*brush(3.13*p+u_seed.wz+0.17*m);
    float lobe=bell(3.73*ray+0.37+0.193*m.x);
    float roll=brush(vec2(5.13*ray-0.83*m.x,0.79*depth)+u_seed.xy);
    vec2 shaft=vec2(19.1*ray+0.67*roll,0.73*v+0.31*m.x);
    float rays=groundDetail(shaft,1.0)*brush(shaft+u_seed.zw);
    float threads=projectedGrain(vec2(ray+0.0117*rays,0.023*depth),97.1);
    float scatter=exp2(2.39*roll+1.51*rays+1.39*threads*u_complexity);
    float light=smoothstep(-0.19,0.73,lobe+0.19*roll-0.231);
    vec3 c=ink*(0.001+0.019*through)+sea*(0.003+0.013*lobe);
    c+=cyan*through*(0.057+light*0.473*scatter);
    vec3 hot=mix(cyan,pearl,0.31)*through*light*light*(0.077+0.171*scatter);
    float fall=1.0;
    for(int i=0;i<4;i++){
      float z=float(i)/3.0;
      float phase=4.79*x+0.853*n.x+2.91*z;
      float swell=2.31*x-0.571*m.y+1.79*z+0.11;
      float chop=9.11*x+0.571*n.y-3.713*z;
      float amplitude=0.007+0.017*u_complexity;
      vec3 height=vec3(0.103*sin(phase),0.079*sin(swell),amplitude*cos(chop));
      vec3 rate=vec3(4.79,2.31,9.11);
      float surface=dot(height,vec3(1.0));
      float slope=dot(rate,vec3(0.103*cos(phase),0.079*cos(swell),-amplitude*sin(chop)));
      float curve=-dot(rate*rate,height);
      float bend=0.051+0.119*z;
      float scale=1.0+bend*curve;
      float squeeze=inversesqrt(scale*scale+0.23);
      float width=(0.041+0.039*z)/squeeze;
      float rise=surface+0.09+0.137*x+0.191*z+0.273*wind.y;
      float d=v-rise-bend*slope;
      float glare=bell(4.73*(x-source)+3.11*z+0.69*m.y);
      float drift=brush(vec2(7.31*x+0.37*slope,2.31*d)+u_seed.xy+3.71*z+0.29*m);
      float wave=d+0.013*drift;
      float refraction=brush(vec2(11.37*x,3.91*wave)+0.793*drift+0.73*wind+u_seed.wz+1.37*z);
      float chopLight=exp2(0.79*refraction+1.21*drift);
      float glint=edgeBloom(wave,0.271*width,1.73*width);
      float flood=edgeBloom(wave+0.031,0.137+0.071*z,0.057+0.031*z);
      float gleam=0.041+0.71*glare+u_p.z*(0.257+0.21*sin(swell+n.y));
      vec3 glass=mix(ink,cyan,0.31+0.41*glare);
      c+=glass*flood*(0.009+0.127*gleam)*fall*chopLight;
      hot+=mix(cyan,pearl,0.113+0.171*glare)*glint*gleam*squeeze*fall*0.29*chopLight;
      float spill=edgeBloom(wave-0.071-0.031*refraction,0.027,0.131);
      c+=sea*spill*(0.031+0.157*glare)*fall*chopLight;
      float caustic=edgeCore(wave+0.017,0.007+0.007*z);
      float focus=bell(4.13*(x-source)+3.17*z-0.71*n.y+0.413*slope);
      hot+=mix(cyan,vec3(1.0),0.21)*caustic*focus*focus*fall*0.37*chopLight;
      float glintRay=edgeCore(wave-0.079-0.067*slope,0.019+0.011*z);
      hot+=cyan*glintRay*fall*squeeze*(0.017+0.37*glare)*chopLight;
      fall*=0.73;
    }
    // A broad, deeper reflection enters from the edge opposite the sun.
    float trough=v+0.319-0.117*cos(3.17*x+0.721*m.x)+0.237*x;
    float reef=edgeBloom(trough,0.231,0.071);
    float low=bell(3.71*x+1.417+0.731*wind.y);
    float back=brush(vec2(4.31*x,1.83*v)+0.31*n+u_seed.xw);
    float turnIn=trough+0.053*back+0.041*sin(4.73*x+0.713*m.x);
    float rim=edgeCore(turnIn,0.029);
    hot+=sea*rim*low*0.043;
    c+=cyan*edgeBloom(turnIn+0.119,0.173,0.093)*low*0.037;
    c+=ink*reef*(0.007+0.059*low);
    hot+=sea*edgeCore(trough+0.081,0.067)*low*0.057;
    return washFilm(c,hot,fn);
  }
`;
