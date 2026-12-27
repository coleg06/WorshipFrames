// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FILM_PIXEL } from './film-gate.js';
import { HEIGHT_READ, HEIGHT_WRITE } from './height.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION } from './light-motion.js';

const LOOM = RADIANCE + LIGHT_MOTION + glsl`
  vec2 gateSpan(){ return vec2(u_outputRes.x/u_outputRes.y,1.0); }
  float clothScale(){
    return clamp(pow(gateSpan().x/1.777,0.41),0.683,1.691);
  }
  // Continue the cloth beyond the frame. Even the furthest shadow
  // sample (0.2073 lengths) must land on fabric, never the texture edge.
  vec2 warpSpan(float scale){return gateSpan()+0.431*scale;}
  vec2 toLoom(vec2 fn,float scale){
    return 0.5+(fn-0.5)*gateSpan()/warpSpan(scale);
  }
  // Maintain the resting pose at frame zero, even as the amount of
  // fabric caught by the air changes with speed and loop length.
  float breath(float offset,float phase,float travel){
    float current=swingAt(offset,phase,travel);
    float slow=swingAt(offset+1.23,u_theta,travel);
    return 0.871*current+0.129*slow;
  }
`;
export const LOOM_PROFILE = LOOM + HEIGHT_WRITE;
export const TEXTILE = LOOM + HEIGHT_READ + FILM_PIXEL + glsl`
  vec2 clothSlope(vec2 coord,float px,float scale) {
    return slopeAt(coord,px)*scale*gateSpan()/warpSpan(scale);
  }
  // Form a tangent frame along the warp, including the stretch of
  // the textile on steep slopes. Satin spreads the reflection of a
  // lamp chiefly across the fibres, velvet carries more grazing fill.
  struct TangentFrame { vec3 n; vec3 warp; vec3 weft; };
  TangentFrame atThread(vec2 slope,vec2 axis) {
    vec3 n=normalize(vec3(-slope,1));
    vec3 warp=normalize(vec3(axis,dot(axis,slope)));
    return TangentFrame(n,warp,cross(n,warp));
  }
  float shineAt(TangentFrame frame,vec3 h,vec2 widths) {
    float cosine=max(0.0,dot(frame.n,h));
    vec2 q=vec2(dot(frame.warp,h),dot(frame.weft,h))/widths;
    float d=cosine*cosine+dot(q,q);
    return cosine/(d*d);
  }
  // Self-shadowing from the next roll. A distant fold casts a softer
  // shadow, and a low light can be completely hidden from a valley.
  float occlusion(vec2 fn,float z,float scale,vec2 lamp,float rise) {
    vec2 dir=lamp*scale/warpSpan(scale);
    float clear=1.0;
    for(int i=0;i<9;i++) {
      float stepNo=float(i)+1.0;
      float r=stepNo*(0.0053+0.00197*stepNo);
      float slope=(altitude(fn+dir*r)-z)/r;
      float penumbra=0.193+0.79*r;
      clear=min(clear,smoothstep(-penumbra,penumbra,rise-slope));
    }
    return clear;
  }
  // Unroll the stock before sampling the fibre pattern. Fold back
  // only the address, never its pixel footprint, at a repeat.
  float threadDetail(vec2 point,float footprint,vec3 channel,float toe) {
    vec2 size=vec2(textureSize(u_material,0));
    vec2 q=1.0-abs(1.0-mod(point*size.y/size+0.5,2.0));
    float lod=log2(max(1.0,footprint*size.y));
    float fibre=dot(textureLod(u_material,q,lod).rgb,channel);
    float base=dot(textureLod(u_material,q,max(lod,5.317)).rgb,channel);
    return log2((toe+fibre)/(toe+base));
  }
  vec3 exposure(vec3 c,float glint,vec2 fn) {
    c=balanceGel(c,gel(u_pal[2]),fn);
    float side=smoothstep(0.203,0.593,length((fn-0.5)*vec2(0.713,1.017)));
    float y=max(luma709(c),0.417*peak3(c))/(0.127+0.223*side*glint);
    return c*inversesqrt(1.0+y*y)*(1.0+0.063*y)+0.157*u_pal[0];
  }
`;
