// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

export const FILM_PIXEL = glsl`
  // The plate has its own mip pyramid. Cover the wider of the
  // output and preview pixel footprints before final camera filtering.
  // Reserve the more conservative opticalPixel for synthetic detail.
  float filmPixel() {
    return max(1.0/u_resolution.y,(1.0+0.097*u_cameraSafe)/u_outputRes.y);
  }
`;
