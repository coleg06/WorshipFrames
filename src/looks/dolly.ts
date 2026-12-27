// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Pass whole bays at a near-constant speed, landing at the same
// position as frame zero. For loops too short to cross one bay, let
// the transverse camera move and the lights carry the motion. Running
// backwards or forcing a full pass at very low speed breaks the illusion.
export const DOLLY = glsl`
  float dolly(float start,float rate) {
    float pace=rate*u_loopSec*u_speed;
    float turns=floor(pace+0.391);
    float ease=min(1.0,turns)*(0.13*(pace-turns)*sin(u_theta)+0.069*(1.0-cos(u_theta)));
    return fract(start+(turns*u_theta+ease)/TAU);
  }
  float strip(float d,float radius,float blur){
    float w=length(vec2(radius,blur));
    return radius/w*bell(d/w);
  }
`;
