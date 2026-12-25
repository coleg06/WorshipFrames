// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import { glsl } from './shared.js';

export const SKY = ATMOSPHERE + glsl`
  // Random subpixel stars. A minimum footprint trades peak intensity for
  // area on lower resolution previews so fine stars don't strobe.
  float skyStars(vec2 p, float frequency, float seed) {
    vec2 q = p*frequency;
    vec2 h = hash22(floor(q) + seed);
    vec2 d = fract(q) - (0.17 + 0.66*h);
    float power = pow(h.y, 9.0);
    float sigma = 0.013 + 0.017*power;
    float width = max(sigma, min(0.12, 0.68*frequency/u_resolution.y));
    return power * (0.008*exp(-120.0*dot(d,d)) +
      exp(-dot(d,d)/(width*width)) * sigma*sigma/(width*width));
  }

  vec3 skyLight(vec2 p, vec2 wind, vec3 zenith, vec3 dusk, vec3 sunlight) {
    float angle = max(0.0,p.y);
    float path = exp(-angle*5.2);
    float distance2 = dot(p,p);
    float sun = exp(-distance2*8.0);
    vec2 q = p*vec2(1.9,12.0) + u_seed.xy + wind;
    float cirrus = airCloud(q + 0.9*airCloud(q*0.51-wind));
    float veil = smoothstep(-0.04,0.27,cirrus);
    vec3 sky = zenith*(0.031 + 0.072*path) + dusk*path*path*0.18;
    sky += sunlight*(0.017*path + 0.078*sun + 0.00067/(distance2+0.001));
    sky = mix(sky, dusk*(0.05 + 0.32*path)+sunlight*sun*0.24, veil*0.64);
    return sky;
  }

  // Small sun and forward scattering corona, confined to the solar disc
  // and its immediate surroundings. Lyric Room still grades the final image.
  vec3 skySun(vec2 p, vec3 gold) {
    float r = length(p);
    float disc = 1.0-smoothstep(0.012,0.015,r);
    return (mix(gold,vec3(1.0),0.55)*0.86*disc + gold*0.52*exp(-54.0*r));
  }
`;

export const NEBULA = SKY + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    float t = u_theta*u_wind;
    vec2 wind = airWind(t);
    vec2 q = mat2(0.86,-0.51,0.51,0.86) * p * u_p.x;
    float band = exp(-q.y*q.y*1.5);
    vec3 gas = airTint(u_pal[1]);
    vec3 flare = airTint(u_pal[2]);
    vec3 stars = mix(airTint(u_pal[3]),vec3(1.0),0.68);
    float n = airSmoke(q+u_seed.xy,wind*0.20);
    float veil = airSmoke(q*(1.4+u_p.w)+u_seed.zw,-wind*0.13);
    float knots = airCloud(q*14.0 + u_seed.yx + 2.1*wind + vec2(n,veil)*6.0);
    float dust = smoothstep(-0.17,0.25,veil + knots*0.36);
    float opacity = exp(-dust*u_p.z*5.0);
    float field = (band+0.12)*exp2(n*7.0 + knots*1.2);
    vec3 cloud = mix(gas,flare,smoothstep(-0.22,0.31,n+0.18*q.x));
    cloud += stars*0.45*smoothstep(0.14,0.40,n+knots*0.25);
    vec3 col = u_pal[0]*0.56+gas*(0.004+0.015*dust);
    col += cloud*u_p.y*field*(0.012+opacity*0.091);
    col += stars*(skyStars(p,16.0,u_seed.x) + 0.42*skyStars(p,45.0,u_seed.z)
      + u_complexity*0.6*skyStars(p,120.0,u_seed.y))*(0.24+opacity);
    return airExpose(col,fn);
  }
`;
