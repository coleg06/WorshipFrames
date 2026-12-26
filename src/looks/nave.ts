// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { RADIANCE } from './radiance.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

const NAVE = LIGHT_MOTION + glsl`
  // Span selects the field of view. Lens shift raises the framing
  // within the available image circle without deforming the arches.
  vec2 naveGate() {
    float aspect=u_outputRes.x/u_outputRes.y;
    float height=min(941.0,1672.0/aspect)*(0.657+0.263*u_p.x);
    return vec2(aspect,1.0)*height;
  }
  vec2 navePoint(vec2 fn,vec2 size) {
    float top=(941.0-size.y)*clamp(1.5-1.667*u_p.y,0.0,1.0);
    float left=836.0-319.0*(1.0-smoothstep(0.573,0.957,size.x/size.y));
    return vec2(left,top)+vec2(fn.x-0.5,1.0-fn.y)*size;
  }
`;

export const NAVE_SKY = RADIANCE + MOVING_AIR + NAVE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=navePoint(fn,naveGate());
    vec2 q=(p-vec2(836,1059))/941.0;
    vec2 sky=vec2(q.x+0.139*q.y,q.y);
    float overcast=carry(sky*vec2(1.61,1.31)+u_seed.xy,vec2(2.47,0.21),0.171);
    float silver=carry(sky*vec2(3.73,3.19)+u_seed.zw,vec2(5.29,0.47),0.391);
    float air=carry(q*vec2(4.711,6.71)+u_seed.wx,vec2(-1.19,-1.71),0.237);
    return clamp(0.5+0.413*vec3(overcast,silver,air),0.0,1.0);
  }
`;

export const RIB_VAULT = STILL_LIFE + FINE_DUST + NAVE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=naveGate();
    float pixel=size.y*filmPixel();
    vec2 p=navePoint(fn,size);
    vec2 q=(p-vec2(836,1059))/941.0;
    vec3 stone=negativeAt(p,pixel);
    vec3 sky=textureLod(u_lightField,fn,0.0).rgb-0.5;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float light=swingAt(1.77+0.13*u_seed.x,t,travel);
    float sun=exp2(2.33*sky.r+0.937*sky.g);
    vec3 blue=mix(vec3(0.051,0.23,0.73),gel(u_pal[2]),0.269);
    vec3 air=mix(vec3(0.217,0.537,1.0),gel(u_pal[3]),0.213);
    vec3 gold=mix(vec3(1,0.473,0.191),gel(u_pal[1]),0.213);

    // Distance down the aisle varies inversely with the apparent
    // height of a bay above the vanishing point. The diagonal
    // ribs fall into the same cool air as the surrounding blocks.
    float scale=length(q*vec2(1.39,0.879));
    float near=smoothstep(0.137,1.21,scale);
    float recess=0.73/max(0.139,scale)-0.497;
    float distance=1.0-exp(-max(0.0,recess)*(0.11+2.37*(u_p.z-0.55)));
    float clear=1.0-0.67*distance;
    float glass=smoothstep(0.113,0.339,stone.b);
    // Below the diagonal cornice, amber light reaches the piers.
    // The small yellow panes above it are lit entirely from outside.
    float lower=smoothstep(0.0,47.0,p.y-1157.0+0.747*abs(p.x-836.0));
    float lamp=lower*smoothstep(0.001,0.113,stone.r-stone.b);
    // A thick relief casts a wider penumbra. Resolve its width in
    // stone coordinates, shrinking with each pair of receding piers.
    float width=u_p.w*(159.0+701.0*near);
    vec2 direction=normalize(vec2(-0.93*tanh(6.89*q.x),0.24-0.231*q.y));
    vec3 toe=negativeAt(p+direction*width,max(pixel,0.573*width));
    vec3 lip=negativeAt(p-direction*width,max(pixel,0.573*width));
    float bevel=(luma709(lip)-luma709(toe))/(0.11+luma709(lip+toe));
    float shade=clamp(1.0+0.89*bevel,0.51,1.47);
    // Thick members catch more side light and cast deeper joint shadows.
    float edge=smoothstep(0.013,0.113,abs(bevel));
    float relief=shade*(0.951+edge*bevel*(38.0*u_p.w-0.131));
    // Diffuse light enters the left windows at y = 263 and 512.
    // Anchor the shafts to that row, feathering to darkness over
    // the stone reveal as the volume expands into the nave.
    float x=p.x-143.0;
    float path=(p.y-263.0-(0.491+0.017*light)*x)/941.0;
    float shafts=bell(9.37*path)+0.473*bell(14.71*(path-0.264));
    float west=smoothstep(-0.711,0.237,-q.x)*smoothstep(-0.781,-0.437,q.x);
    float beam=shafts*west*(0.917+0.337*light)*smoothstep(39.0,263.0,x);
    float trans=0.283+0.547*sun+0.613*beam;
    vec3 wall=roomLight(stone,0.231)*vec3(0.481,0.671,1.053);
    vec3 masonry=wall*relief*(0.183+0.493*trans);
    vec3 windows=stone*vec3(0.923,1.147,1.63)*(0.169+0.269*sun);
    vec3 c=mix(masonry,windows,glass)*clear;
    c+=gold*stone.r*lamp*(0.697+0.271*swingAt(0.81,2.0*t,travel));
    float mist=exp2(1.29*sky.b+0.61*sky.r);
    c+=blue*(0.0037+0.026*distance)*mist;
    float dust=fineDust(q,t,size.y*opticalPixel()/941.0);
    c+=air*(0.0021+0.053*beam)*sun*mist;
    c+=air*(0.781*beam*clear)*sun*dust;
    return c/(1.0+1.319*luma709(c));
  }
`;
