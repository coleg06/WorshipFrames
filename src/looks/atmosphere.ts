// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { glsl } from './shared.js';

// Common camera and atmosphere functions for the photographic studies.
// World units are frame heights. Keep the projection isotropic, including
// vertical screens. Sky, shafts and airborne material share the same wind.
export const ATMOSPHERE = glsl`
  vec2 airFrame(vec2 fn) {
    return (fn - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0);
  }

  // Evaluate four lattice corners together. Integer hashes avoid the
  // discontinuities of sin(dot(...)) at large or negative coordinates.
  float airNoise(vec2 p) {
    ivec2 i = ivec2(floor(p));
    uvec4 h = (uint(i.x) + uvec4(0,1,0,1)) * 1597334677u
            + (uint(i.y) + uvec4(0,0,1,1)) * 3812015801u;
    h = (h ^ (h >> 16)) * 2246822519u;
    h ^= h >> 13;
    vec2 w = fract(p);
    w = w*w*(3.0-2.0*w);
    vec4 c = vec4(h >> 8) / 16777216.0;
    vec2 row = mix(c.xz, c.yw, w.x);
    return mix(row.x, row.y, w.y);
  }

  // The displacement is zero at the anchor regardless of speed.
  vec2 airWind(float t) {
    return vec2(sin(t), 0.65 * (cos(t) - 1.0));
  }

  float airCloud(vec2 p) {
    float a = 0.50, sum = 0.0;
    for (int i = 0; i < 6; i++) {
      sum += a * (airNoise(p) - 0.5);
      p = mat2(1.72, 1.20, -1.20, 1.72) * p + vec2(5.8, 9.7);
      a *= 0.48 + 0.14 * u_complexity;
    }
    return sum;
  }

  float airSmoke(vec2 p, vec2 wind) {
    vec2 q = p + wind;
    vec2 curl = vec2(airCloud(q + 0.65*wind), airCloud(q.yx - wind + 8.1));
    return airCloud(2.2*q + 1.65*curl);
  }

  vec3 airTint(vec3 color) {
    return color / max(0.08, max(color.r, max(color.g, color.b)));
  }

  // Smooth exposure across long light shafts that cross the lyric zone.
  vec3 airShaftExposure(vec3 col, vec2 fn) {
    float edge = pow(abs(2.0*fn.y-1.0),4.0);
    return col/(1.0+luma709(col)/(0.195+0.53*edge));
  }

  // Roll off highlights smoothly at lyric height, allowing more latitude
  // at the frame edges. The shoulder retains hue without clipping a channel.
  vec3 airExpose(vec3 radiance, vec2 fn) {
    float light = luma709(radiance);
    float cap = mix(0.173, 1.0, smoothstep(0.29, 0.42, abs(fn.y-0.5)));
    float knee = cap * 0.46;
    float excess = max(light-knee, 0.0);
    vec3 film = radiance * ((knee + excess / (1.0+excess/(cap-knee))) / max(light,knee));
    float peak = max(film.r, max(film.g, film.b));
    float desat = max(0.0, peak-0.95) / max(0.05, peak-luma709(film));
    return mix(film, vec3(luma709(film)), clamp(desat, 0.0, 1.0));
  }
`;
