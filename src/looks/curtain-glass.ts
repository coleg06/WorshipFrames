// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SILK_LIGHT } from './spectral-light.js';

// A folded strip lit from behind. The projected width narrows as it
// turns edge-on. Occlude the more distant strip before adding glints,
// so two crossing bands do not combine into an overexposed knot.
export const CHROMATIC_RIBBON = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.51,1.031);
    vec2 m=lampOrbit(u_seed.y+1.373,t,travel);
    vec2 n=lampOrbit(u_seed.x+2.617,t*2.0,travel);
    vec2 p=(fn-0.5)*vec2(1.61,1.0);
    float x=p.x+u_p.z*(0.69*m.x+0.31*n.x);
    float light=brush(vec2(1.417*x,1.973*p.y)+u_seed.wz+0.113*n);
    vec3 red=gel(u_pal[1]),saffron=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 dusk=dispersed(u_pal[1],-1.261);
    vec3 c=dusk*(0.029+0.061*spot(vec2(x+0.319,p.y)*2.113));
    vec3 hot=vec3(0.0);
    for(int i=0;i<2;i++){
      float side=2.0*float(i)-1.0;
      float arc=3.317*x+side*(0.913+0.57*m.y)+0.197*light;
      float fold=sin(arc)+0.291*sin(1.71*arc-0.67*n.y);
      float bend=0.231+0.49*u_p.z;
      float y=p.y-0.073-side*0.819*u_p.y-0.273*x-bend*fold*0.583;
      float angle=arc*0.71+0.51*fold+side+0.49*n.y;
      float facing=sin(angle);
      float open=sqrt(0.041+facing*facing);
      float width=u_p.x*open;
      float d=y/width;
      float edge=cos(angle);
      float skirt=y-width*edge;
      float core=grazing(y,width*0.791,width*1.79);
      float wrap=1.0-smoothstep(0.491,1.037,abs(d));
      float key=bell(2.03*x+side*0.719-0.791*m.y);
      vec3 inner=mix(dusk,red,0.567+0.297*edge);
      vec3 outer=mix(saffron,gold,smoothstep(-0.81,0.87,side*facing));
      vec3 hue=mix(inner,outer,smoothstep(-0.41,1.21,d+side*0.51));
      float veil=0.781*wrap*(0.61+0.39*open);
      c=c*(1.0-veil)+hue*core*(0.141+0.481*key);
      hot*=1.0-veil;
      c+=inner*penumbra(y+side*0.93*width,0.47*width)*0.197;
      float crest=grazing(skirt,0.41*width,0.139*width);
      hot+=outer*crest*(0.091+0.487*key);
      hot+=mix(outer,lampColour(),0.49)*u_complexity*key
          *penumbra(skirt-0.019*width,0.063*width)*(0.173+0.369*edge*edge);
      c+=red*penumbra(y-0.513*width,2.51*u_p.x)*0.071;
    }
    return silkPrint(c*(0.31+0.739*u_p.w),hot*u_p.w,fn);
  }
`;

// A broad curtain with a translucent selvedge. Tilt the upper and
// lower parts in opposite directions, then shift the reflected colour
// with the incidence angle. A wide return on the right faces the lamp.
export const IRIDESCENT_CURTAIN = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.419,1.061);
    vec2 m=lampOrbit(u_seed.z+0.719,t,travel);
    vec2 n=lampOrbit(u_seed.w+1.913,2.0*t,travel);
    vec2 p=(fn-0.5)*vec2(1.373,1.0);
    float cloud=brush(vec2(2.91,1.71)*p+u_seed.xy+0.253*m);
    vec3 violet=dispersed(u_pal[1],0.597);
    vec3 water=dispersed(u_pal[3],-0.619);
    vec3 blue=gel(u_pal[2]);
    vec3 c=violet*(0.013+0.097*spot((p+0.271*m)*vec2(1.97,2.51)));
    vec3 hot=vec3(0.0);
    for(int i=0;i<2;i++){
      float hand=float(i)*2.0-1.0;
      float v=hand*p.y+0.251*m.y;
      float tilt=u_p.y*(0.451*m.x+0.237*n.y+hand*(0.793+0.19*n.x));
      float bias=0.071*hand+0.037*cloud;
      float edge=0.519*u_p.x+tilt*v-0.091*cos(v*3.93+hand+1.317*m.y)+0.271*v*v*hand;
      float a=p.x*hand-edge+bias+u_p.y*0.33*m.x;
      float lobe=0.521+0.459*sin(3.91*v+hand+0.419*m.x);
      float reach=u_p.z*(0.319+1.251*lobe);
      float bank=0.791*v+0.337*n.y+0.491*hand;
      float gloss=bell(2.57*bank);
      vec3 gelA=mix(violet,blue,0.151+0.79*lobe);
      vec3 gelB=mix(water,blue,0.091+0.531*gloss);
      c+=gelA*grazing(a,0.31*reach,2.413*u_p.z)*(0.113+0.261*gloss);
      c+=gelB*penumbra(a+0.711*reach,1.519*reach)*(0.039+0.137*lobe);
      float caustic=grazing(a-0.59*reach,0.311*reach,0.647*reach);
      hot+=gelB*caustic*(0.063+0.51*gloss);
      float selvage=a+reach*(0.397+0.367*lobe);
      float taper=bell(2.391*v-0.491*m.y+0.399*n.y);
      hot+=mix(gelA,water,0.59)*grazing(selvage,0.097*reach,0.531*reach)*0.489*taper;
      hot+=lampColour()*penumbra(selvage,0.071*reach)*gloss*taper*0.471*u_complexity;
    }
    return silkPrint(c*(0.231+0.817*u_p.w),hot*u_p.w,fn);
  }
`;

// An auroral sheet seen at a grazing angle. Work along a single
// crest, fold the far side under, and diffuse into the space above.
// Colour and thickness vary with the turn of the sheet, keeping the
// profile continuous across the whole width of a panoramic display.
export const AURORA_SILK = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.47,1.021);
    vec2 m=lampOrbit(u_seed.w+1.191,t,travel);
    vec2 n=lampOrbit(u_seed.x+0.173,-t,travel);
    vec2 p=gelPoint(fn);
    vec3 blue=dispersed(u_pal[1],-0.671);
    vec3 iris=gel(u_pal[1]),pink=gel(u_pal[2]);
    float x=p.x+u_p.y*(0.937*m.x+0.31*n.y);
    float ripple=brush(vec2(x*1.79+u_seed.y,0.153*n.y+u_seed.x));
    float a=3.131*x-0.913+0.473*m.y+0.237*ripple;
    float high=0.53+0.439*cos(a);
    float side=sin(a+0.73*m.x);
    float bend=u_p.x*(0.251*side+0.113*cos(1.79*a+0.719*n.y));
    float y=p.y+0.259*p.x-bend-0.209+0.141*m.y+0.031*ripple;
    float depth=0.591+0.369*sin(0.69*a+0.473*n.y);
    float width=u_p.z*(0.43+depth);
    float fall=width*(0.51+0.719*high);
    float filament=brush(vec2(11.7*x+1.73*y+u_seed.x,y+0.137*m.y));
    float skirt=grazing(y,0.381*fall,2.131*width);
    float fold=y+fall*(0.231+0.731*depth+0.097*ripple)+0.097*x*(0.519+0.619*n.x);
    float core=grazing(fold,width*0.371,0.531*fall);
    vec3 drape=mix(iris,pink,0.31+0.47*high);
    vec3 c=blue*(0.011+0.073*spot((p-0.291*n)*1.711));
    c+=drape*skirt*(0.169+0.413*depth)*(1.0+0.289*filament*u_complexity);
    c+=blue*grazing(fold,2.47*width,0.431*fall)*(0.051+0.141*high);
    c+=iris*core*(0.057+0.179*high);
    float key=bell(1.79*x-0.31+0.391*n.y);
    float hem=grazing(y+0.111*width,0.137*fall,0.73*fall);
    vec3 hot=mix(pink,lampColour(),0.219)*hem*(0.061+0.71*key*high);
    hot+=mix(blue,pink,0.431)*core*(0.231+0.39*(1.0-key));
    float lift=bell(2.91*x+0.57*n.y-0.731);
    hot+=lampColour()*penumbra(fold-0.071*width,0.13*width)*0.491*depth*lift;
    c+=pink*grazing(y-0.73*width,0.73*width,0.23*width)*0.219*(1.0-key);
    return silkPrint(c*(0.241+0.731*u_p.w),hot*u_p.w,fn);
  }
`;
