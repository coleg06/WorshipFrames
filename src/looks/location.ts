// SPDX-License-Identifier: Apache-2.0
import { RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

// The lens faces a vertical film gate. Keep pixels square on every output.
// Wider screens crop vertically around the subject, with no repeated scenery.
export const LOCATION = RADIANCE + glsl`
  const float gate=1672.0/941.0;
  float cycle(){ return max(u_osc,u_wind)*u_phase; }
  vec2 filmGate(vec2 fn,float aperture,vec2 axis) {
    float ratio=u_resolution.x/(gate*u_resolution.y);
    return axis+(fn-0.5)*vec2(ratio,-1.0)/aperture;
  }
  // The plate has its own mip pyramid. Cover the wider of the
  // output and preview pixel footprints before final camera filtering.
  // Reserve the more conservative opticalPixel for synthetic detail.
  float filmPixel() {
    return max(1.0/u_resolution.y,(1.0+0.097*u_cameraSafe)/u_outputRes.y);
  }
  vec3 landscapeAt(vec2 q,float footprint) {
    return textureLod(u_material,q,log2(max(1.0,footprint))).rgb;
  }
  vec2 metres(vec2 p){ return p*vec2(gate,1.0); }
  // Colour the fill from the sky and the low sun independently. Keep
  // the inherent colour and fine contrast on bark, water, stone and snow.
  vec3 skylight(vec3 rgb,float wash) {
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),smoothstep(0.018,0.41,luma709(rgb)));
    return rgb*(1.0+wash*(tint-luma709(tint)))+0.051*u_pal[0];
  }
  float coverage(float aspect){ return max(1.0,aspect/gate); }
  float wings(float x){ return smoothstep(0.47,0.996,abs(x-0.5)); }
  // Atmospheric changes at this scale need only three octaves.
  // Stagger patches to maintain one-way motion through the wrap.
  float hazePatch(vec2 p) {
    vec2 q=turn(0.714)*(2.07*p)+vec2(9.1,5.7);
    float detail=0.47+0.13*u_complexity;
    return 0.621*(brush(p)+detail*(brush(q)+detail*brush(turn(0.714)*q*2.07+vec2(9.1,5.7))));
  }
  float airAt(vec2 p,float speed){
    float phase=cycle();
    vec2 travel=speed*vec2(1.0,0.084);
    vec2 ages=fract(vec2(phase,phase+0.5))-0.5;
    float fade=0.5-0.5*cos(TAU*phase);
    vec2 w=normalize(vec2(fade,1.0-fade));
    p+=u_seed.xy;
    return dot(w,vec2(hazePatch(p-ages.x*travel+vec2(37,19)),hazePatch(p-ages.y*travel)));
  }
`;
