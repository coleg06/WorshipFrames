// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { glsl } from './shared.js';
import { SUSPENSION } from './optics.js';

export const REEF = SUSPENSION + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec2 wind = airWind(u_theta*u_wind);
    vec3 deep = airTint(u_pal[1]);
    vec3 coral = airTint(u_pal[2]);
    vec3 aqua = airTint(u_pal[3]);
    float depth = 0.5-p.y;
    float current = u_p.y;
    // View from below the surface. The ray intersects a rippled plane.
    // Compress the foreshortened ripples into haze before the horizon.
    float h = max(0.063,p.y-0.073);
    vec2 q = vec2(p.x,0.8)/h*1.5+u_seed.xy+wind*current;
    float swell = airCloud(q+wind*0.47);
    float wave = airCloud(q*3.2+vec2(swell*3.8,wind.y));
    float caustic = exp(-14.0*abs(swell+0.45*wave));
    float sun = exp(-5.5*(p.x+0.34)*(p.x+0.34));
    float surface = smoothstep(0.09,0.40,h);
    vec3 col = u_pal[0]+deep*0.019;
    col += aqua*(0.037+0.34*sun)*exp(-3.42*depth);
    col += (aqua+vec3(0.4))*surface*caustic*(0.035+0.84*sun)*u_p.z;
    // Broken shafts fan out from the refracted sun. Nearer suspended
    // particles move faster across the frame than those further away.
    float a = (p.x+0.34)/(depth+0.54);
    float rays = airCloud(vec2(a*7.2,0.0)+u_seed.zw+wind*current*1.52);
    float fine = airNoise(vec2(a*81.0,wind.x+u_seed.z));
    float lit = exp2(5.8*rays)*(0.7+0.48*fine)*exp(-a*a*0.72-3.2*depth);
    col += (aqua+0.32*deep)*lit*u_p.x*0.15;
    float reef = airCloud(vec2(p.x*5.0,p.y*11.0)+u_seed.zw+0.16*wind);
    col += coral*exp(-8.4*(p.y+0.50))*u_p.w*0.063*exp2(6.0*reef);
    col += (0.24+lit)*aqua*opticsDust(p,wind*2.7,u_seed.x)*0.45;
    return airExpose(col,fn);
  }
`;
