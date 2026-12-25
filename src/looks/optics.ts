// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import { glsl } from './shared.js';

export const SUSPENSION = ATMOSPHERE + glsl`
  float opticsDust(vec2 p, vec2 wind, float seed) {
    float sum = 0.0;
    for (int i=0; i<4; i++) {
      float z = float(i)/3.0;
      float pitch = mix(31.0,4.0,z);
      vec2 q = p*pitch+wind*(0.37+0.52*z)+seed+float(i)*5.81;
      vec2 h = hash22(floor(q)+seed);
      vec2 d = fract(q)-0.5+0.55*(h-0.5);
      float r = length(d);
      float width = 0.013 + 0.023*z;
      float edge = min(0.15,pitch/u_resolution.y+0.036*z);
      float point = 1.0-smoothstep(width-edge,width+edge,r);
      sum += point*pow(h.y,3.0)*(0.5+0.5*u_complexity)*min(1.0,width/edge);
    }
    return sum;
  }
`;

export const NAVE = SUSPENSION + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec2 wind = airWind(u_theta*u_osc);
    float depth = 0.52-p.y;
    float angle = u_p.x*1.6+0.032*wind.x;
    float x = (p.x-depth*angle)/(1.0+0.36*depth*u_p.w);
    vec3 stone = airTint(u_pal[1]);
    vec3 ruby = airTint(u_pal[2]);
    vec3 amber = airTint(u_pal[3]);
    float fog = airSmoke(p*vec2(1.9,2.8)+u_seed.xy,wind*0.36);
    float haze = u_p.y*exp2(fog*2.1);
    // Apertures separated by stone piers. Narrow mullions interrupt the
    // sunlight near the window and soften as light travels across the nave.
    float penumbra = 0.009+depth*(0.085+0.12*u_p.w);
    float shards = mix(airNoise(vec2(x*83.0,u_seed.y+0.22*wind.x)),
      airNoise(vec2(x*16.0,u_seed.z)), smoothstep(0.0,0.56,depth));
    vec3 shafts = vec3(0);
    for (int i=0; i<4; i++) {
      float n = float(i);
      float offset = x - (0.72-0.16*n-0.09*n*n);
      float span = i == 1 ? 0.122 : 0.058;
      float aperture = 1.0-smoothstep(span-penumbra,span+penumbra,abs(offset));
      float bar = 1.0-smoothstep(0.003,0.009+penumbra,abs(abs(offset)-0.035));
      float trunk = aperture*(1.0-bar*exp(-depth*7.0));
      float bloom = exp(-offset*offset*32.0)*0.115;
      vec3 glass = i == 0 ? mix(stone,amber,0.66) : (i == 2 ? mix(ruby,amber,0.7) : amber);
      shafts += glass*(trunk*(0.18+0.91*shards)+bloom)*(i == 1 ? 1.35 : 0.36);
    }
    float dust = opticsDust(p,wind*2.4,u_seed.w);
    vec3 col = u_pal[0]+stone*(0.009+0.014*haze);
    col += (amber+0.34*ruby)*0.038*haze*exp(-1.7*depth);
    col += shafts*(0.56*haze+0.35)*exp(-2.65*depth);
    col += (0.17*amber+shafts*1.4)*dust*u_p.z;
    return airShaftExposure(col,fn);
  }
`;
