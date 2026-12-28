// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';

// A finite length of air travels down the stage. A full turn advances
// an integer number of rows. Both ends of the strip have the same ids
// and the same stagger, including in the lane just left of the origin.
export const PARADE = glsl`
  vec2 parcel(vec2 field,float rows,float layer,out vec2 id,out vec2 offset) {
    field.y+=hash12(vec2(floor(field.x),layer)+u_seed.yw);
    id=vec2(floor(field.x),mod(floor(field.y),rows));
    offset=hash22(id+u_seed.zy+layer*41.37);
    return fract(field)-0.5;
  }
`;
