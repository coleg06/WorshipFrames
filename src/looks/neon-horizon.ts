// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// Edge light in a stack of bent glass. The near and far faces draw
// a pair of lines. Only the small patch facing the source catches
// white light. The opposite edge reflects the second gel.
export const NEON_HORIZON = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.037,1.067);
    vec2 amber=lampOrbit(0.717+0.537*sin(u_seed.y),t,travel);
    vec2 blue=lampOrbit(-1.471+0.619*cos(u_seed.z),returnPhase(t),travel);
    vec2 p=gelPoint(fn);
    float x=(fn.x-0.5)*1.871;
    float y=p.y-0.461*u_p.x;
    float bleed=u_p.y,bow=u_p.z;
    float inside=bell((x-0.163*amber.y)*1.317);
    float air=brush((p+vec2(0.211,0.073)*blue)*3.71+u_seed.zw);
    float base=0.021*blue.x+bow*(1.51*inside+1.07*x*amber.x-0.913);
    float h=y-base;
    float fibre=0.71+0.57*u_complexity;
    vec3 violet=gel(u_pal[1]),gold=gel(u_pal[2]),white=lampColour();
    vec3 dusk=dispersed(u_pal[1],-0.739);
    vec3 ember=dispersed(u_pal[2],-0.617);
    float east=bell((x-0.67*amber.x)*1.73);
    float west=bell((x+0.73*blue.x)*1.67);
    float spill=bell((h-0.37*bleed)/(2.69*bleed));
    vec3 field=dusk*(0.0093+0.041*spill)+violet*spill*(0.021+0.117*west);
    field+=mix(gold,ember,0.687)*east*(0.021+0.093*bell((h+0.031)/(0.93*bleed)));
    field*=0.439+0.139*air;
    vec3 spark=vec3(0.0);
    vec3 core=vec3(0.0);
    for(int i=0;i<7;i++){
      float plane=float(i)-3.0;
      float depth=plane/3.0;
      float bend=sin(1.731*plane+u_seed.w);
      float side=depth*0.69+0.47*bend;
      float curve=bow*side*(2.031*blue.y*x*x+2.21*amber.y*x+0.931*bend-0.317);
      float d=h-curve-bleed*(0.59*depth+0.417*side*blue.x);
      float pitch=0.61*plane+0.27*bend;
      float axle=0.757*(amber.x*cos(pitch)+amber.y*sin(pitch));
      float focus=0.191*blue.y+0.109*amber.y+0.193*x;
      float blur=0.00119+0.0119*(depth-focus)*(depth-focus);
      float spotlit=bell((x-axle)*(2.71+0.59*bend));
      float frost=0.127+0.973*bell(1.27*depth);
      float glass=0.79+0.39*bend;
      float path=0.047*bleed*glass;
      float edge=grazing(d,blur,blur+path);
      float inner=grazing(-d-path*1.13,blur*1.73,blur*2.71);
      float fringe=penumbra(d-0.37*path,0.47*blur+0.137*path);
      float source=0.761*depth+0.53*blue.x+0.89*x;
      vec3 gelA=mix(dusk,violet,smoothstep(-0.73,0.19,source));
      vec3 gelB=mix(ember,gold,smoothstep(0.031,0.37,source));
      vec3 emission=mix(gelA,gelB,smoothstep(-0.167,0.119,source));
      vec3 edgeLight=mix(emission,white,0.031+0.21*spotlit);
      field+=emission*bell(d/(bleed*0.431))*(0.0027+0.031*spotlit)*frost;
      float definition=0.0027/(blur+0.0017);
      float power=frost*(0.037+1.379*spotlit)*definition;
      float glint=bell((x-axle)*7.39);
      float tracer=penumbra(d+0.471*path,0.73*blur);
      spark+=mix(emission,white,0.49+0.347*glint)*power*tracer*(0.31+3.913*glint);
      core+=power*(edgeLight*edge+0.37*emission*inner+0.13*white*fringe);
      // Wider flare in the plane of the edge, with a sharp lip and
      // a longer coloured reflection on the side away from the lens.
      float flare=grazing(-d,1.73*blur,0.141*bleed);
      float flash=grazing(d+1.71*path,blur,0.273*bleed);
      vec3 opposite=mix(gelB,gelA,smoothstep(-0.437,0.163,source));
      field+=opposite*frost*flash*(0.031+0.091*spotlit);
      core+=fibre*power*emission*(0.139+0.917*glint)*flare;
      spark+=mix(opposite,emission,0.71)*frost*power*0.837*edge;
      field+=emission*power*(0.023+0.069*glint)*bell(d/(bleed*0.479));
      core+=mix(violet,ember,0.47+0.37*bend)*0.093*power*bell(d/(0.391*bleed));
    }
    float clear=smoothstep(0.179,0.393,abs(fn.y-0.5));
    float peak=0.019+0.619*clear;
    spark*=u_p.w;
    // A pin of white light runs along the front lip. Let the
    // glow bleed across the frame without colouring the whole glass.
    float film=0.71+0.41*amber.y;
    float back=bell((x-0.67*amber.x)*5.7);
    float rim=h+0.231*bleed+bow*(1.379*x*x-0.557*blue.y*x);
    vec3 pin=mix(violet,white,0.779)*penumbra(rim,0.00171)*back*film;
    pin+=mix(violet,white,0.277)*0.379*penumbra(rim,0.0091)*back;
    float load=luma709(spark)/peak;
    vec3 c=negativeLight(field*u_p.w,core*u_p.w,fn)+spark*inversesqrt(1.0+load*load);
    c=max(vec3(0.0),mix(vec3(luma709(c)),c,1.369));
    // Separate the broad bloom from the small, bright line so a
    // pale gel cannot fill the entire lower lyric line with glare.
    float limit=0.151+0.631*smoothstep(0.235,0.463,abs(fn.y-0.5));
    float diffuse=luma709(c)/limit;
    float specular=luma709(pin)*u_p.w/(0.037+0.693*clear);
    return c*inversesqrt(1.0+diffuse*diffuse)
         +pin*u_p.w*inversesqrt(0.317+specular*specular);
  }
`;
