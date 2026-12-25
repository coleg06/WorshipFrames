// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { SKY } from './skies.js';
import { glsl } from './shared.js';

// Advect in one direction around the loop. The two fields trade places
// at zero weight so both position and velocity match across the seam.
const WATER = SKY + glsl`
  float waterFlow(vec2 q, vec2 travel, float t) {
    float f = fract(t);
    float w = smoothstep(0.0,1.0,f);
    float sampleA = airCloud(q+travel*f);
    float sampleB = airCloud(q+travel*(f-1.0));
    return mix(sampleA,sampleB,w)*inversesqrt(w*w+(1.0-w)*(1.0-w));
  }
`;

export const OCEAN_BIOLUMINESCENCE = WATER + glsl`
  float oceanHeight(vec2 q, float t) {
    float h = waterFlow(q,vec2(0.77,3.5),t);
    return h+0.32*waterFlow(q*2.9+vec2(1.4*h,0.0),vec2(-2.9,5.7),t);
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    float t = u_phase*u_wind;
    vec3 night = mix(airTint(u_pal[1]),airTint(u_pal[2]),0.41);
    vec3 blue = airTint(u_pal[2]);
    vec3 silver = mix(airTint(u_pal[3]),vec3(1.0),0.68);
    vec2 moon = p-vec2(-min(0.32,0.3*u_resolution.x/u_resolution.y),0.34);
    float depth = 0.11-p.y;
    if (depth <= 0.0) {
      vec3 sky = skyLight(moon,airWind(u_theta*u_wind)*0.19,night,night,silver*0.35);
      float stars = skyStars(p,29.0,u_seed.x)+0.27*skyStars(p,61.0,u_seed.z);
      sky = sky*0.31 + silver*stars*smoothstep(0.0,0.31,-depth);
      return airExpose(sky,fn)+skySun(moon,silver);
    }

    // Intersect the view ray with the sea and displace it towards the
    // camera on the upwind face. Broaden the footprint near the horizon.
    float z = 1.0/(0.058+depth);
    vec2 q = vec2(p.x,1.7)*z*u_p.z*0.38+u_seed.xy;
    q.y -= u_p.x*7.0*waterFlow(q,vec2(0.77,3.5),t);
    float h = oceanHeight(q,t);
    float stepSize = 0.046+0.00068*z*z;
    vec2 slope = vec2(oceanHeight(q+vec2(stepSize,0),t),oceanHeight(q+vec2(0,stepSize),t))-h;
    slope *= u_p.x/stepSize;
    float glitter = exp(-80.0*abs(slope.y+0.14*depth-0.022)-60.0*abs(slope.x+moon.x*0.29));
    float reflection = exp(-moon.x*moon.x*13.0);
    float crest = smoothstep(0.01,0.34,h+0.52*slope.y);
    float froth = waterFlow(q*6.0+4.0*h,vec2(0.84,9.0),t);
    float lace = smoothstep(0.06,0.32,froth+h*0.39);
    vec3 col = night*(0.018+0.046*exp(-abs(slope.y)*30.0));
    col += silver*reflection*(0.021+glitter*0.78);
    col += blue*u_p.y*crest*(0.24+lace*0.76);
    col += silver*u_p.w*crest*lace*lace*0.48;
    col = mix(col,night*0.089+silver*reflection*0.021,exp(-depth*20.0));
    return airExpose(col,fn);
  }
`;

export const WATERFALL_SILK_VEIL = WATER + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    float t = u_phase*u_wind;
    vec3 river = airTint(u_pal[1]);
    vec3 shade = mix(river,airTint(u_pal[2]),0.32);
    vec3 light = mix(airTint(u_pal[3]),vec3(1.0),0.41);
    float pool = -0.29-p.y;
    vec2 q = p*vec2(7.0,4.6)+u_seed.xy;
    float crack = airCloud(q);
    float stratum = airCloud(q*vec2(0.9,6.2)+crack*1.3);
    float edge = airCloud(q*vec2(5.1,2.3)+stratum*0.72);
    float ridge = abs(crack+edge*0.24)+stratum*0.22;
    float ledge = airCloud(q*vec2(8.8,19.0)+ridge);
    float lit = exp2(5.3*edge+4.1*stratum+3.3*ledge)*smoothstep(0.03,0.22,ridge);
    vec3 col = shade*0.009+(shade+light*0.42)*lit*0.036;
    col *= 0.15+0.85*exp(-p.x*p.x*4.8);
    // Split the lip into separate channels. Horizontal velocity carries
    // each sheet out from its ledge as it accelerates under gravity.
    float spill = 0.0;
    for (int i=0; i<3; i++) {
      float n = float(i);
      float lip = 0.56+0.12*n;
      float fall = lip-p.y;
      float flight = sqrt(fall);
      if (pool > 0.0) break;
      float x = p.x+(i==0 ? 0.40 : (i==1 ? 0.21 : -0.17))-0.094*flight;
      float span = u_p.x*(i==0 ? 0.22 : (i==1 ? 0.89 : 0.11));
      if (abs(x) > span*4.0) continue;
      vec2 stream = vec2(x*62.0+u_seed.x,5.3*flight+u_seed.y+n);
      float spray = waterFlow(stream*vec2(0.72,2.8),vec2(0,-12.0),t);
      float strands = airCloud(vec2(stream.x,17.7*n+u_seed.z)+1.8*fall*spray);
      float body = waterFlow(stream*vec2(2.4,0.76),vec2(0,-7.4),t);
      float distanceToSheet = abs(x)/(span*(1.0+0.35*fall));
      float veil = 1.0-smoothstep(0.24,1.01,distanceToSheet+1.56*strands+fall*spray*2.7);
      veil *= 1.0-smoothstep(2.0,4.0,abs(x)/span);
      float silk = exp2(4.1*strands+3.6*body+2.8*spray);
      spill += veil*(0.015+0.21*silk*u_p.y);
    }
    col += light*spill;
    // Backlight scatters off spray on the lee side of the main fall.
    float drift = airSmoke(p*vec2(5.5,4.0)+u_seed.xy,airWind(u_theta*u_wind)*0.29);
    col += (river+light)*u_p.z*exp(-9.0*p.x*p.x-5.0*abs(pool)+drift*4.2)*0.076;
    col += river*exp(-p.x*p.x*6.7)*0.045;
    if (pool > 0.0) {
      vec2 surface = vec2(p.x,1.0)/(pool+0.14)*vec2(3.8,8.1)+u_seed.zw;
      float wave = waterFlow(surface,vec2(0.8,5.2),t);
      float reflectedX = p.x+0.091+wave*0.39;
      float reflection = exp(-24.0*reflectedX*reflectedX);
      col = river*(0.019+0.041*reflection)+light*reflection*exp2(5.2*wave)*(0.046+0.11*u_p.w);
    }
    vec2 fog = vec2(p.x*5.4,pool*15.0)+u_seed.yw;
    float plume = airSmoke(fog,airWind(u_theta*u_wind)*0.55);
    col += light*u_p.z*exp(-abs(pool)*15.0-p.x*p.x*6.4+plume*3.2)*0.59;
    // Foam along the impact line gives way to wet foreground rocks.
    float foam = airCloud(fog*vec2(4.0,6.0)+plume+airWind(u_theta*u_wind));
    col += light*exp(-abs(pool+foam*0.06)*82.0-p.x*p.x*11.0+foam*4.3)*0.51;
    float bank = pool-0.21+0.42*abs(p.x+0.031)+0.2*crack+0.044*edge;
    float rocks = smoothstep(0.0,0.008,bank)*smoothstep(0.28,0.49,abs(p.x));
    vec3 stone = (river*0.18+light*0.22)*lit*(0.022+0.21*exp(-abs(bank)*41.0));
    col = mix(col,stone+shade*0.006,rocks);
    return airShaftExposure(col,fn);
  }
`;
