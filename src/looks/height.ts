// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Carry two components of height in the light pass so the slope of a
// shallow ramp survives quantisation. Both channels interpolate linearly.
export const HEIGHT_WRITE = glsl`
  #define WF_PROFILE_ALPHA 1.0
  vec3 survey(float h,float grain) {
    float v=clamp(h,0.0,1.0)*255.0;
  #ifdef WF_RGBA8
    return vec3(floor(v)/255.0,fract(v),grain);
  #else
    return vec3(floor(v),fract(v),grain);
  #endif
  }
`;
export const HEIGHT_READ = glsl`
  float altitude(vec2 fn) {
    vec2 h=texture(u_lightField,fn).rg;
  #ifdef WF_RGBA8
    return h.r+h.g/255.0;
  #else
    return (h.r+h.g)/255.0;
  #endif
  }
  // Use the actual distance between samples. At the film edges a
  // clamped texture coordinate only reaches the last texel centre.
  // Dividing by a full step there would bevel an otherwise flat ramp.
  vec2 slopeAt(vec2 fn,float px) {
    vec2 pixel=1.0/vec2(textureSize(u_lightField,0));
    vec2 scale=vec2(u_resolution.x/u_resolution.y,1.0);
    vec2 d=max(vec2(px)/scale,pixel);
    vec2 lo=max(fn-d,0.5*pixel);
    vec2 hi=min(fn+d,1.0-0.5*pixel);
    vec2 stepSize=max((hi-lo)*scale,vec2(0.00001));
    vec2 delta=vec2(altitude(vec2(hi.x,fn.y))-altitude(vec2(lo.x,fn.y)),
                    altitude(vec2(fn.x,hi.y))-altitude(vec2(fn.x,lo.y)));
    return delta/stepSize;
  }
`;
