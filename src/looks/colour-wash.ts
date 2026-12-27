// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// Project the same wash at each aspect, using a little extra field at
// either side of 16:9. Each light moves relative to its rest position.
// Keep the focus and centre of projection moving at different rates.
export const COLOUR_WASH = SPECTRAL_LIGHT + glsl`
  vec2 washSpace(vec2 fn) {
    float wide=smoothstep(0.57,2.13,u_resolution.x/u_resolution.y);
    return (fn-0.5)*vec2(mix(0.991,1.79,wide),1.0)/u_p.x;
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

export const LANTERN_WASH = LANTERN_LIGHT + glsl`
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

// Indigo ink in water. Introduce two light beams at different depths,
// with a dark plume absorbing the key before it reaches the front.
// The small eddies follow the slow curl of the denser ink.
export const LIQUID_CLOUD = COLOUR_WASH + glsl`
  float eddy(vec2 p) {
    float a=brush(p);
    vec2 q=turn(0.67)*p*2.113+0.619*a;
    float b=brush(q+u_seed.zx);
    float c=brush(turn(-0.991)*q*2.091+0.79*b+u_seed.wy);
    return 0.61*a+0.261*b+0.173*u_complexity*c;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),span=boundedTravel(1.51,1.043);
    vec2 m=lampOrbit(u_seed.w+1.37,t,span);
    vec2 n=lampOrbit(u_seed.y+1.91,2.0*t,span);
    vec2 p=turn(0.389+0.057*m.y)*washSpace(fn);
    vec2 wind=u_p.y*m;
    vec2 q=p+vec2(0.371,-0.819)*wind;
    vec2 tangent=vec2(eddy(1.739*q+u_seed.xy),eddy(1.719*q.yx+0.131*n+u_seed.zw));
    vec2 u=q+0.291*tangent;
    float ink=eddy(u*2.491-u_seed.wy+0.139*n);
    float curl=eddy(u*3.113+0.417*tangent+0.193*m);
    float height=u.y+0.103*sin(3.71*u.x-0.79*n.y)+0.213*ink;
    float gap=0.193+0.131*tangent.x+0.103*u_p.z*m.y;
    float lower=height+gap+0.113*u.x;
    float crest=height-gap+0.117*curl;
    float back=smoothstep(-0.119,0.347,crest);
    float veil=1.0-smoothstep(-0.29,0.093,lower);
    float key=bell((u.x+0.619*wind.x-0.191)*2.717);
    float shade=bell(2.19*u.x+0.41-0.617*n.y);
    vec2 strata=vec2(3.213*p.x,5.91*p.y)+1.31*tangent+0.771*ink+wind;
    float drift=eddy(strata+0.231*m);
    float hair=eddy(1.913*strata+0.413*drift+0.13*n);
    float roll=exp2(2.317*ink+0.83*curl+0.291*u_p.z*m.x+0.391*drift);
    vec3 blue=gel(u_pal[1]),iris=gel(u_pal[2]),warm=gel(u_pal[3]);
    vec3 dark=dispersed(u_pal[1],0.371);
    vec3 c=dark*(0.003+0.023*spot(p*1.71+0.37*m));
    c+=blue*(0.037+0.539*shade)*back*roll;
    c+=iris*(0.041+0.339*key)*veil*exp2(-1.473*curl+0.47*drift);
    float dust=grazing(crest+0.031*drift,0.049,0.173);
    float side=grazing(lower+0.051*drift,0.129,0.051);
    vec3 hot=mix(blue,gel(u_pal[3]),0.21)*dust*shade*(0.319+0.477*roll);
    float scatter=penumbra(crest+0.063*drift+0.023*hair,0.043)*exp2(1.79*drift);
    hot+=dispersed(u_pal[1],-0.681)*scatter*0.391*shade;
    float sun=penumbra(lower+0.131*drift-0.063*hair,0.047);
    hot+=warm*key*key*sun*0.513*exp2(-1.417*curl);
    c*=exp2(drift*1.379+u_complexity*hair*0.731);
    hot+=mix(iris,warm,smoothstep(0.29,0.971,key)*0.811)*side*key*exp2(1.03*ink)*0.491;
    hot+=iris*penumbra(lower+0.117*curl,0.057)*key*0.139;
    return washFilm(c,hot,fn);
  }
`;

// A haze of velvet behind a twist of iridescent film. Bend both faces
// around the same apex and let the cyan light slip under the return.
export const VELVET_AURORA = COLOUR_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.547,1.039);
    vec2 m=lampOrbit(u_seed.x+1.317,t,span);
    vec2 n=lampOrbit(u_seed.z+0.439,-t,span);
    vec2 p=turn(0.797+0.231*u_p.z*m.x)*washSpace(fn);
    vec2 q=p+vec2(0.917*m.x,0.479*m.y)*u_p.y;
    float cloud=brush(2.19*q+u_seed.wz+0.13*n);
    float x=q.x+0.317*sin(2.57*q.y+0.831*m.y)+0.051*cloud;
    float focus=bell((x-0.37*n.y)*2.913);
    // Increase the secondary ripple as well as the velvet nap. The
    // shape stays legible when the fibres are too fine to resolve.
    float ripple=0.031+0.12*u_complexity;
    float turnAt=0.231*sin(3.47*x+0.717*m.x)+ripple*cos(5.717*x+0.913*n.y);
    float throat=0.037+0.139*bell(2.179*x+0.73*m.x)+0.131*u_p.z*(0.61+0.419*n.x);
    float rise=q.y-turnAt-throat-0.023;
    float side=q.y-turnAt+throat+0.573*x;
    vec3 purple=gel(u_pal[1]),aqua=gel(u_pal[2]),peach=gel(u_pal[3]);
    vec3 c=purple*(0.009+0.033*spot(p*2.71-0.27*m));
    float high=grazing(rise,0.061,0.221);
    float low=grazing(side,0.297,0.041+0.047*focus);
    float flank=bell(2.79*q.x+1.137-0.91*n.y);
    c+=aqua*high*(0.141+0.393*focus);
    c+=purple*low*(0.103+0.31*flank+0.071*cloud);
    c+=aqua*penumbra(rise-0.17,0.237)*0.069*(1.0-focus);
    float centre=rise+0.191*throat;
    vec3 hot=aqua*penumbra(centre,0.073-0.051*focus)*(0.079+0.371*focus);
    hot+=lampColour()*penumbra(centre+0.011,0.017)*focus*focus*0.203;
    hot+=mix(peach,purple,0.539)*grazing(side,0.179,0.053)*(0.061+0.31*flank);
    float bend=side+0.173*cos(x*5.19-0.651*n.x)+0.063*cloud;
    float billow=bell(2.73*q.y-0.753*m.y+0.531);
    c+=purple*grazing(bend,0.031,0.217)*0.091;
    hot+=peach*penumbra(bend,0.063)*billow*0.23;
    hot+=mix(purple,peach,0.437)*penumbra(side-0.031,0.043)*flank*0.173;
    float nap=grainField(vec2(x*0.19,q.y-turnAt),123.7);
    return washFilm(c*(1.0+nap*0.087*u_complexity),hot,fn);
  }
`;

// Shallow sea, seen from below a moving surface. Overlapping waves
// bend a broad source into convergent streaks in the upper third.
// Attenuation favours cooler light further below the surface.
export const COLOR_TIDE = COLOUR_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.531,1.013);
    vec2 m=lampOrbit(u_seed.y+2.31,t,span);
    vec2 n=lampOrbit(u_seed.w+0.79,2.0*t,span);
    vec2 p=washSpace(fn);
    vec2 wind=m*u_p.y;
    float v=p.y+0.617*wind.y;
    float x=p.x-1.219*wind.x+0.193*v;
    float crest=3.947*x+0.531*n.x;
    float back=2.61*x-0.713*m.y+0.417;
    float surface=0.117*sin(crest)+0.091*sin(back);
    float slope=0.463*cos(crest)+0.237*cos(back);
    float swell=0.571+0.417*sin(1.773*x+0.619*m.x+0.417*n.y);
    float drift=brush(vec2(3.19*x,1.731*v)+u_seed.xy+wind);
    float clear=0.131+surface-0.241*p.x+0.273*(v-0.37)*slope;
    float nearWave=v-clear+0.057*drift;
    float farWave=v-0.61*clear-0.29+0.19*slope-0.137*n.x;
    float deep=v+0.39-0.177*x+0.111*cos(back-0.37*n.y);
    float light=bell((x-0.21+0.217*m.x)*2.93);
    float depth=exp2(-0.71*abs(nearWave)-1.91*max(0.0,-p.y));
    float breath=0.89+u_p.z*(0.41*n.y+0.19*m.x);
    vec3 cyan=gel(u_pal[2]),foam=gel(u_pal[3]);
    vec3 ink=dispersed(u_pal[1],0.631);
    float reef=grazing(deep,0.319,0.113+0.147*light);
    float trough=grazing(farWave,0.137,0.31);
    vec3 c=ink*(0.007+0.019*depth+0.131*reef*light);
    c+=cyan*trough*depth*(0.051+0.207*breath*light);
    c+=gel(u_pal[1])*grazing(nearWave,0.093,0.271)*0.223*depth;
    c+=ink*spot(vec2(x+0.361+0.391*n.x,2.19*v))*0.031;
    float shallow=0.031+0.141*swell;
    float line=grazing(nearWave,0.391*shallow,shallow*1.19);
    vec3 hot=mix(cyan,foam,0.361)*line*(0.139+0.251*light)*breath;
    hot+=foam*penumbra(farWave-0.073,0.093)*swell*0.261;
    hot+=cyan*penumbra(deep,0.11+0.107*swell)*0.139*(1.0-light);
    // Submerged light shafts open towards the observer. Bend the
    // caustic back along the near wave so it concentrates on a face
    // when the surface turns towards the light.
    float shaft=(p.x+0.391-0.131*m.x)/(1.51-0.79*p.y);
    float streak=brush(vec2(6.71*shaft+0.971*drift,0.51*v)+u_seed.zw);
    float sweep=bell(2.017*shaft-0.517*n.x);
    float shaftLight=exp2(1.831*streak+0.473*drift)*depth*depth*sweep;
    c+=cyan*shaftLight*(0.023+0.071*breath);
    float reflection=nearWave+0.083*slope+0.083*streak+0.093;
    float glancing=grazing(reflection,0.093,0.031);
    hot+=mix(cyan,foam,0.17)*glancing*(0.119+0.351*shaftLight);
    hot+=foam*penumbra(nearWave,0.017)*light*light*(0.113+0.219*depth);
    c*=exp2(streak*0.719*depth*u_complexity);
    return washFilm(c,hot,fn);
  }
`;
