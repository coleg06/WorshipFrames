// SPDX-License-Identifier: Apache-2.0
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { glsl } from './shared.js';

export const ORNAMENT = STILL_LIFE + LIGHT_MOTION + glsl`
  // The same small group of practical lamps illuminates the needles,
  // the softly defocused background and the curved mirror in the bauble.
  float practical(vec2 p,vec2 center,float t,float n) {
    float distance=lightTravel(2.0);
    float a=0.23*u_seed.x;
    float shimmer=0.72+0.22*swingAt(a+n+0.5*PI,t,distance)
                      +0.07*swingAt(3.0*a+2.7*n,3.0*t,distance);
    vec2 delta=p-center;
    return shimmer*(spot(delta/55.0)+0.24*spot(delta/151.0));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float fit=smoothstep(0.61,1.67,aspect);
    float scale=1.036+0.14*u_p.x+0.123*smoothstep(1.87,4.51,aspect);
    // Continue the branch off the right edge even on a panoramic wall.
    float center=max(mix(0.55,0.76,fit),1.0-0.416*scale/aspect);
    vec2 p=camera(fn,vec2(center,0.369),vec2(1273,607),scale);
    float t=lightPhase();
    float span=lightTravel(2.0);
    float phase=0.23*u_seed.x;
    float aa=detailFootprint(scale);
    vec3 glass=roomAt(p,plateFootprint(scale),vec3(0.63,0.18,0.058),LAMPS_LEFT);
    vec2 q=(p-vec2(1273,607))/139.0;
    float r2=dot(q,q);
    // The nearer branch and hook occupy the upper foreground. A radial
    // focus mask alone would smear them while keeping the sphere sharp.
    float foreground=smoothstep(728.0,1130.0,p.x)*(1.0-smoothstep(240.0,488.0,p.y));
    float inFocus=max(foreground,1.0-smoothstep(1.0,1.54,r2));
    float soft=(1.0-inFocus)*u_p.y*u_p.y;
    vec3 plate=mix(glass,roomAt(p,max(plateFootprint(scale),8.6),vec3(0.63,0.18,0.058),LAMPS_LEFT),soft*0.75);
    vec3 amber=mix(vec3(1.0,0.43,0.103),gel(u_pal[2]),0.26);
    vec3 pearl=mix(vec3(1.0,0.79,0.56),gel(u_pal[3]),0.33);
    float lights=practical(p,vec2(88,55),t,1.61)+practical(p,vec2(218,133),t,3.7)
                +practical(p,vec2(323,133),t,5.39)+practical(p,vec2(1543,550),t,2.75);
    float moving=swingAt(phase+0.007*p.x+0.5*PI,t,span)
                +0.44*swingAt(2.0*phase+0.006*p.y,2.0*t,span);
    float drape=bell(2.25*(p.x*0.0021+p.y*0.00067-2.34-0.44*swingAt(phase,t,span)));
    vec3 c=roomLight(plate,0.29)*(0.68+0.091*moving);
    c+=plate*amber*(0.31+drape+0.84*lights)*u_p.w;
    c+=amber*lights*(0.031+0.048*u_p.y)*u_p.w;
    float glint=0.0;
    if(r2<1.0){
      vec3 normal=vec3(q,sqrt(1.0-r2));
      vec3 reflected=reflect(vec3(0,0,-1),normal);
      float edge=(1.0-smoothstep(0.88,1.0,r2))*smoothstep(-0.96,-0.81,q.y);
      float arc=0.023+0.42*u_p.z;
      float beam=0.48+0.52*swingAt(0.18*u_seed.y+0.5*PI,t,span);
      // Mirror projection compresses the virtual skylight and the string of
      // lamps toward the rim. Preserve the speckled silvering underneath.
      vec3 sky=normalize(vec3(-0.84+arc*beam,-0.67,0.11+arc*span*sin(t)));
      float skylight=dot(sky,reflected);
      float glazing=smoothstep(0.83,0.99,skylight);
      float flecks=smoothstep(0.10,0.54,glass.r);
      glint=edge*glazing*flecks*(0.38+0.78*beam);
      float lamps=0.0;
      for(int i=0;i<5;i++){
        float k=float(i);
        float a=1.59+0.31*k+arc*swingAt(0.38*k,t,span);
        vec3 bulb=normalize(vec3(cos(a),0.19*sin(4.1*a)+0.38,sin(a)));
        float d=2.0-2.0*dot(reflected,bulb);
        float sigma=0.00069+0.0031*u_p.y*u_p.y+aa*aa/(19321.0*max(0.21,1.0-r2));
        float shine=(0.51+0.48*swingAt(k*2.41,t,span))*(0.44+0.87*u_complexity);
        lamps+=shine*(0.0024/sigma*exp(-max(0.0,d)/sigma)+0.09*exp(-max(0.0,d)*42.0));
      }
      // Sweep the softbox across the silvered surface, with a broad
      // penumbra around its small moving filament reflections.
      float softbox=smoothstep(0.37,0.96,skylight);
      float movingLight=mix(0.68,1.24,u_p.z);
      c+=edge*plate*(0.38+movingLight*(1.17*glazing+0.76*softbox+0.62*beam))*u_p.w;
      c+=edge*amber*lamps*(0.11+0.82*flecks)*(0.25+0.92*u_p.x);
    }
    float line=swingAt(phase+0.008*p.x,t,span)+0.26*swingAt(3.0*phase-0.017*p.y,3.0*t,span);
    float star=smoothstep(0.38,0.96,plate.r)*smoothstep(0.26,1.05,line);
    c*=1.0/(1.0+1.84*luma709(c));
    c+=pearl*(1.32*glint+star*(0.38+1.03*u_complexity))*u_p.w;
    return c;
  }
`;
