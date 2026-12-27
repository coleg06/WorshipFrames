// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Integrate a continuous velocity over a whole number of rows. Rounding
// the distance alone would give adjacent speed settings the same motion.
export const ROW_TRAVEL = glsl`
  float advance(float travel,float count,float offset) {
    // At least one row, even on slow two-second loops. The derivative
    // of the correction can never take more than 29% of the descent.
    float ripple=sin(0.5*u_theta)*cos(TAU*offset+0.5*u_theta);
    float limit=0.29*count;
    return count*u_phase+limit*tanh((travel-count)/limit)*2.0*ripple/TAU;
  }
`;
