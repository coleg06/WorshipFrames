// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { SKY } from './skies.js';
import { glsl } from './shared.js';

const CANYON = SKY + glsl`
  vec3 canyonView(vec2 fn, bool night) {
    vec2 p = airFrame(fn);
    vec2 wind = airWind(u_theta*u_wind);
    vec3 shade = airTint(u_pal[1]);
    vec3 clay = airTint(u_pal[2]);
    vec3 light = airTint(u_pal[3]);
    float mist = night ? u_p.y : u_p.z;
    float scale = night ? 2.2 : u_p.x;
    float steps = night ? u_p.z : 8.0;
    vec2 sun = p-(night ? vec2(-0.23,0.24) : vec2(0.17,0.053));
    float glow = exp(-dot(sun,sun)*7.1);
    vec3 col = skyLight(sun,wind*0.32,shade,clay,light*(night ? 0.32 : u_p.y));
    if (night) {
      col = col*0.32+shade*0.012+skyStars(p,28.0,u_seed.x)*0.46;
      light = mix(light,vec3(1.0),0.76);
    }
    vec3 solar = skySun(sun,light)*(night ? 0.56 : u_p.y);
    for (int i=0; i<6; i++) {
      float z = float(i)/5.0;
      vec2 q = vec2(p.x*scale*(1.8-z),float(i)*14.37)+u_seed.zy;
      float cut = airCloud(q);
      float ledge = (floor(cut*steps)+smoothstep(0.25,0.72,fract(cut*steps)))/steps;
      float valley = smoothstep(0.0,0.81,abs(sun.x+0.17*sin(q.y)));
      float height = night ? u_p.x : 0.31;
      float ridge = -0.09-0.53*z+height*(mix(cut,ledge,0.59)+valley*(0.61+0.75*z));
      float d = ridge-p.y+0.032*airCloud(q*9.8);
      if (d < -0.08) continue;
      float groove = airCloud(vec2(q.x*7.4+p.y*4.8,p.y*10.8+q.y));
      float strata = airNoise(vec2(q.x, p.y*steps*9.0+groove));
      float face = exp2(3.7*groove+0.56*strata);
      vec3 rock = mix(shade,clay,night ? 0.14 : 0.42+0.53*u_p.w);
      vec3 cliff = rock*(0.014+0.052*face)*exp(-3.35*z);
      cliff += light*u_p.w*face*exp(-abs(d)*79.0-2.1*z)*0.064;
      float aa = max(0.001,0.7/u_resolution.y);
      float solid = smoothstep(-aa,aa,d);
      solar *= 1.0-solid;
      col = mix(col,cliff,solid);
      float fog = airCloud(p*vec2(6.1,19.0)+wind*0.35+q.y);
      float bank = smoothstep(-0.077,0.0,d)*smoothstep(-0.08,0.14,d+fog*0.58);
      col += (light*glow+rock)*mist*bank*exp(-3.1*z)*0.12;
    }
    return airExpose(col+0.44*u_pal[0],fn)+solar;
  }
`;

export const DAWN_CANYON_HORIZON = CANYON + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) { return canyonView(fn,false); }
`;
export const MOONLIT_CANYON_MIST = CANYON + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) { return canyonView(fn,true); }
`;

export const GLACIER_FJORD_GLOW = SKY + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn)+vec2(0.0,0.15);
    vec2 wind = airWind(u_theta*u_wind);
    vec3 blue = airTint(u_pal[1]);
    vec3 ice = airTint(u_pal[2]);
    vec3 sun = airTint(u_pal[3])*u_p.z;
    float depth = max(0.0,-p.y);
    float wave = 0.0;
    if (depth>0.0) {
      vec2 water = vec2(p.x,4.2)*6.4/(depth+0.21)+u_seed.xz;
      wave = airCloud(water+wind*1.95)+0.45*airCloud(2.7*water-wind);
      p.y = depth*(1.0+wave*u_p.y);
    }
    vec3 col = skyLight(p-vec2(-0.157,0.088),wind*0.34,blue,ice,sun);
    for (int i=0; i<5; i++) {
      float z = float(i)*0.25;
      vec2 q = vec2(p.x*(3.8-2.4*z),float(i)*12.2)+u_seed.yz;
      float cut = smoothstep(0.04,0.75,abs(p.x+0.12-0.23*z)-0.29*z);
      float ridge = u_p.x*(0.27+1.16*cut+airCloud(q)*1.42)-0.23*z;
      float d = ridge-p.y;
      if (d < -0.03) continue;
      float flank = airCloud(q*vec2(5.5,1.0)+p.y*vec2(8.6,3.0));
      float crag = airCloud(p*57.0+flank*3.4);
      float snow = smoothstep(0.095,0.24,p.y+0.27*flank+0.10*crag-0.24*z);
      vec3 face = mix(blue*0.018+ice*0.015,ice*0.14+sun*0.13,snow);
      face *= exp2((flank*4.5+crag*2.2)*u_p.w-1.4*z);
      face += (ice+sun)*exp(-3.6*z)*0.038;
      float aa = max(0.001,0.83/u_resolution.y);
      col = mix(col,face,smoothstep(-aa,aa,d));
    }
    if (depth>0.0) col = col*exp2(2.6*wave*u_p.y-4.6*depth)+0.008*ice*smoothstep(0.0,0.13,depth);
    return airExpose(col+u_pal[0],fn);
  }
`;
