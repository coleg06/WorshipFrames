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
