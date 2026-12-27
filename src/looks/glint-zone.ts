// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';

// Let small glass and metal reflections exceed diffuse white at
// the edges. Only change the shoulder of the highlight curve as a
// glint passes through the middle of the frame.
export const GLINT_ZONE = glsl`
  float glintZone(vec2 fn) {
    vec2 d=abs(fn-0.5)*vec2(1.0,1.571);
    vec2 opening=smoothstep(vec2(0.223),vec2(0.471),d);
    return 1.0-0.961*(1.0-opening.x)*(1.0-opening.y);
  }
`;