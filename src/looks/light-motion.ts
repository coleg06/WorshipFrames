// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Winding gives a closed orbit. The distance travelled per cycle
// still has to follow the speed control on short or very slow loops.
// Measure each displacement from the same initial position. A longer
// gust spans the entire loop, so fast turns do not replay verbatim.
export const LIGHT_MOTION = glsl`
  float lightTravel(float cadence) {
    float turns=max(1.0,max(u_wind,u_osc));
    return min(1.49,cadence*u_loopSec*u_speed/(20.0*turns));
  }
  float lightPhase() {
    float turns=max(1.0,max(u_wind,u_osc));
    float slow=0.37*sin(u_theta)+0.23*(1.0-cos(u_theta));
    return u_theta*turns+min(1.0,turns-1.0)*slow;
  }
  float swingAt(float start,float phase,float travel) {
    // The sine difference identity gives exactly zero displacement
    // at phase zero, even when one sine is folded by the compiler.
    float halfPhase=0.5*phase;
    return sin(start)+2.0*travel*sin(halfPhase)*cos(start+halfPhase);
  }
`;

export const BOUNDED_LIGHT = LIGHT_MOTION + glsl`
  // Keep a little travel in reserve when winding stays at the same
  // integer. A hard stop makes a whole range of speed settings identical.
  float boundedTravel(float cadence,float limit) {
    float turns=max(1.0,max(u_wind,u_osc));
    float distance=cadence*u_loopSec*u_speed/(20.0*turns);
    float reserve=0.231*limit;
    float knee=limit-reserve;
    float extra=max(0.0,distance-knee);
    return min(distance,knee)+reserve*extra/(reserve+extra);
  }
`;

// Keep the calibrated sweep at normal speed and leave room for a little
// more travel before the angle becomes implausible. The slope is the
// same on both sides of the shoulder, including on single-turn loops.
export const LIGHT_THROW = glsl`
  float lightThrow(float calibrated,float limit) {
    float turns=max(1.0,max(u_wind,u_osc));
    float distance=calibrated*u_loopSec*u_speed/(20.0*turns);
    float reserve=limit-calibrated;
    float extra=max(0.0,distance-calibrated);
    return min(calibrated,distance)+reserve*extra/(reserve+extra);
  }
`;
