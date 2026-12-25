// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { SKY } from './skies.js';
import { glsl } from './shared.js';

// Light is integrated along folded curtains. Thin folds run up from a
// narrow green base into diffuse violet at higher altitude.
const POLAR = SKY + glsl`
  vec3 polarNight(vec2 fn, bool pines) {
    vec2 p = airFrame(fn);
    vec2 wind = airWind(u_theta*u_wind);
    float folds = pines ? u_p.z : 9.0;
    float energy = pines ? u_p.w : u_p.z;
    float stars = pines ? 0.74 : u_p.w;
    vec3 green = airTint(u_pal[1]);
    vec3 violet = airTint(u_pal[2]);
    vec3 ice = airTint(u_pal[3]);
    vec3 col = u_pal[0]*0.5+violet*0.008+green*0.041*exp(-4.8*abs(p.y+0.21));
    col += (ice+0.65)*stars*(skyStars(p,24.0,u_seed.y)+0.36*skyStars(p,69.0,u_seed.x));
    for (int i=0; i<3; i++) {
      float n = float(i);
      float x = p.x*(1.0-0.16*p.y) + 0.12*p.y*(n-1.0);
      vec2 q = vec2(x*folds*0.35+u_seed.x,8.3*n+u_seed.y)+wind*0.36;
      if (pines) q += vec2(3.81,12.7);
      float fold = airCloud(q);
      float base = -0.13+0.11*n+0.19*x*(n-1.0)+0.23*fold;
      base += (pines ? 0.13 : -0.08)*sin(x*3.3+wind.x*0.28+n);
      float y = (p.y-base)/u_p.x;
      float line = airCloud(q*vec2(9.5,1.0)+wind*0.27);
      float rays = exp2(2.3*line+4.5*fold);
      vec3 light = mix(green,ice,0.24+0.56*exp(-abs(y)*7.0));
      light = mix(light,violet,smoothstep(0.16,1.5,y));
      col += light*energy*rays*smoothstep(-0.16,0.09,y)*exp(-1.83*abs(y))*0.10;
    }
    // Static moonlit ridgelines and a separate foreground tree line.
    for (int i=0; i<4; i++) {
      float n = float(i);
      vec2 q = vec2(p.x*(pines ? 2.4 : u_p.y),17.1*n)+u_seed.zw;
      float h = airCloud(q);
      float ridge = -0.15-0.086*n + (pines ? u_p.y*(0.23+h) : 0.46*h+0.10*abs(p.x));
      float d = ridge-p.y;
      float trees = 0.0;
      if (pines) {
        float lane = p.x*(101.0-21.0*n)+u_seed.x;
        float r = hash12(vec2(floor(lane),n));
        float branches = airNoise(vec2(lane*6.0,p.y*265.0));
        trees = (0.025+0.032*n)*r*(1.0-abs(fract(lane)-0.5)*(1.1+branches));
      }
      float crag = airCloud(q*vec2(8.2,1.0)+vec2(7.5*p.y,p.y*13.0));
      float snow = pines ? 0.0 : smoothstep(-0.18,0.15,p.y+0.47*crag);
      vec3 slope = (green*0.012+ice*(0.023+0.115*snow)*exp2(3.2*crag))*exp(-0.92*n);
      float aa = 0.85/u_resolution.y;
      col = mix(col,slope,smoothstep(-aa,aa,d+trees));
    }
    return airExpose(col,fn);
  }
`;

export const AURORA_OVER_PEAKS = POLAR + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) { return polarNight(fn,false); }
`;
export const NORTHERN_PINES_AURORA = POLAR + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) { return polarNight(fn,true); }
`;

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
