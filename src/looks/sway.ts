// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// The path closes after a whole number of turns. Adjust its reach from
// the original pose as well, so speed changes between turns remain visible.
// A flexible surface bends a little farther while crossing
// the seam at the same rate.
export const BEND = glsl`
  float flexChange(float turns) {
    // Opening poses have zero displacement by construction. Return it
    // explicitly so precomputed and runtime trig cannot round differently
    // at a pixel boundary when the speed control moves while paused.
    if (u_phase==0.0) return 0.0;
    float change=u_loopSec*u_speed/(20.0*max(1.0,turns))-1.0;
    float lift=max(0.0,change);
    return min(0.0,change)+0.181*lift/(0.181+lift);
  }
  float windBend(float pose,float start,float change) {
    return pose+change*(pose-start);
  }
  vec2 windBend(vec2 pose,vec2 start,float change) {
    return pose+change*(pose-start);
  }
`;

// A broad sweep carries finer ripples. Keep the slow component on its
// own whole turns even when there are four ripples per sweep.
export const BROAD_SWEEP = BEND + glsl`
  float broadTurns() {
    return max(1.0,floor(0.05*u_loopSec*u_speed+0.5));
  }
`;
