// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { RADIANCE } from './radiance.js';
import { BEND } from './sway.js';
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
` + FILM_PIXEL + glsl`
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

// Each turn exchanges one pair of air masses. The loop needs a whole
// number of exchanges, but their distance can follow the speed exactly.
// A weak crosswind lasts the full take on long exposures so that gusts
// on successive turns are related without retracing the same ground.
export const WIND_LOCATION = LOCATION + glsl`
  float windTravel() {
    float turns=max(1.0,max(u_wind,u_osc));
    return (u_loopSec*u_speed)/(20.0*turns);
  }
  // At slow speeds a short gust cannot carry a whole cloud through the
  // frame. Keep part of the original patch circulating on a shallow orbit.
  // The remainder flows in one direction, exchanging at zero weight and
  // zero slope. Its displacement vanishes at the midpoint reset even when
  // the original patch is still visible. Unit weights keep the contrast.
  vec4 windPath(float phase) {
    vec2 age=fract(vec2(phase,phase+0.5))-0.5;
    float exchange=smoothstep(0.037,0.713,windTravel());
    float weight=(0.5-0.5*cos(TAU*phase))*exchange;
    float held=(1.0-exchange)/max(0.000001,1.0-weight);
    vec2 slow=orbit(TAU*phase)*vec2(1.0,0.57)/TAU;
    vec2 displacement=mix(vec2(age.y,0.0),slow,held);
    return vec4(age.x,displacement,weight);
  }
  vec2 windWeights(vec4 path){
    return normalize(vec2(path.w,1.0-path.w));
  }
  vec2 downwind(vec2 travel,vec4 path){
    return travel*path.y+vec2(-travel.y,travel.x)*path.z;
  }
  float windStream(vec2 p,vec2 speed,float phase){
    vec4 path=windPath(phase);
    vec2 flow=speed*windTravel();
    return dot(windWeights(path),vec2(billow(p-flow*path.x+vec2(37,19)),
                                      billow(p-downwind(flow,path))));
  }
  float windAt(vec2 p,float speed) {
    float run=speed*windTravel();
    float air=step(2.0,max(u_wind,u_osc));
    vec2 eddy=vec2(0.033,0.057)*orbit(u_theta);
    vec4 path=windPath(cycle());
    vec2 flow=run*vec2(1.0,0.084);
    p-=air*run*eddy;
    p+=u_seed.xy;
    return dot(windWeights(path),vec2(hazePatch(p-flow*path.x+vec2(37,19)),
                                      hazePatch(p-downwind(flow,path))));
  }
`;

// Measure the wind-driven part of a pose from its opening position.
// The frame does not jump as the operator adjusts speed while paused.
// Keep some play above one turn without overbending stems and folds.
export const GUSTS = WIND_LOCATION + BEND + glsl`
  float gustChange() {
    return flexChange(max(u_wind,u_osc));
  }
  vec2 gustOrbit(float time,float start) {
    vec2 pose=orbit(time+start);
    return windBend(pose,orbit(start),gustChange());
  }
`;
