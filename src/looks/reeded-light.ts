// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// A pair of strip lights behind a ribbed diffuser. Each rib throws
// a soft fan with a stronger caustic on one side. Pixel integration
// brings unresolved flutes back to the brightness of the wash.
export const REEDED_LIGHT = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  float fold(float phase,float pitch,float width){
    float pixel=TAU*pitch*opticalPixel();
    float variance=width*width+0.53*pixel*pixel;
    float key=exp((cos(TAU*phase)-1.0)/variance);
    return key*width*inversesqrt(variance);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.079,1.039);
    vec2 upper=lampOrbit(u_seed.y+0.753,t,travel);
    vec2 lower=lampOrbit(u_seed.x+2.173,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float divergence=1.497/max(1.0,0.57*aspect);
    vec3 blue=gel(u_pal[1]),gold=gel(u_pal[2]),white=lampColour();
    vec3 dusk=dispersed(blue,-0.731),red=dispersed(gold,-0.571);
    float x=fn.x*2.0-1.0;
    float pulse=0.151+0.739*u_p.z;
    float dust=grainField(p,187.11)+0.37*grainField(p,337.31);
    float air=brush(p*3.91+u_seed.xw+0.23*upper);
    vec3 c=mix(blue,red,0.5-0.43*x)*(0.015+0.006*air);
    vec3 source=vec3(0.0);
    for(int i=0;i<2;i++){
      vec2 lamp=i==0?upper:lower;
      float side=i==0?1.0:-1.0;
      float reach=0.087+0.659*(i==0?u_p.x:u_p.y);
      float height=0.5-p.y*side;
      float h=height/reach;

      // Each glass flute has a fixed axis. A travelling light excites
      // different parts of that section, moving its caustic inside it.
      float incidence=side*0.237;
      float ray=(p.x+incidence*height)/(1.0+divergence*height);
      float pitch=3.973+6.933*u_complexity;
      float unit=ray*pitch;
      float ripple=sin(2.211*unit+u_seed.w+side);
      float line=unit+0.189*ripple+0.187*sin(1.491*unit+u_seed.z);
      float glass=brush(vec2(unit*0.933+side,0.043*h)+u_seed.xy);
      float rippleLight=brush(vec2(unit*1.479,side+0.397*lamp.y)+u_seed.yz);
      float transmission=0.51+0.45*brush(vec2(3.371*ray,side+0.531*lamp.y)+u_seed.zy);
      float lit=bell((transmission-0.737)*3.193);
      float spill=bell((h-0.051)*(1.901-0.697*transmission+0.263*glass));
      float depth=bell((h+0.073)*0.499);
      float centre=min(0.407*aspect,1.481)*lamp.x;
      float focus=bell((ray-centre)*2.897);
      float through=0.091+0.839*bell((ray+0.817*centre)*1.791);
      float power=(0.171+0.261*pulse+1.493*focus*pulse)*(0.183+1.366*lit);
      float phase=line+0.127*lamp.y+0.143*lamp.x*glass+0.071*rippleLight;
      float slope=1.0+0.418*cos(2.211*unit+u_seed.w+side)+0.279*cos(1.491*unit+u_seed.z);
      float frequency=pitch*slope*length(vec2(1.0,incidence-ray*divergence))/(1.0+divergence*height);
      float blade=fold(phase,frequency,0.461+0.81*h+0.17*glass);
      float faint=fold(phase+0.311+0.149*glass,frequency,0.223+0.73*h);
      float sheen=fold(phase-0.133+0.071*ripple,frequency,0.151+0.431*h);
      float roll=0.519+0.419*cos(TAU*phase)*exp(-h*1.31);
      float flank=bell(h*2.79);
      vec3 dyeLight=i==0?blue:gold;
      vec3 complement=i==0?dusk:red;
      vec3 tint=mix(dyeLight,complement,through);
      vec3 band=mix(tint,white,0.089+0.151*focus);
      float scuff=1.0+0.061*dust+0.49*glass;
      c+=depth*tint*(0.071+0.117*focus+0.051*air);
      c+=dyeLight*power*spill*roll*0.153;
      c+=complement*depth*through*0.081*scuff;
      source+=tint*scuff*spill*power*(0.033+0.419*blade+0.141*faint);
      source+=band*flank*power*(0.043+sheen*(0.559+0.449*rippleLight));
      source+=band*focus*pulse*bell(h*5.317)*scuff*(0.073+0.231*blade+0.39*faint);
    }
    float exposure=0.207+0.803*u_p.w+0.117*bell((u_p.w-0.38)*5.39);
    return negativeLight(c*exposure,source*exposure,fn);
  }
`;
