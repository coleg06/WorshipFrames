// SPDX-License-Identifier: Apache-2.0
import { glsl } from '../looks/shared.js';

export const NONE_SOURCE = glsl`
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    return texture(u_tex, fragNorm).rgb;
  }
`;
