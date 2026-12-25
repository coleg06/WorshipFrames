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

export const CLOUD_SEA = SKY + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    p.y -= 0.5*u_p.x;
    vec2 wind = airWind(u_theta*u_wind);
    vec3 cool = mix(airTint(u_pal[1]),vec3(1.0),0.105);
    vec3 coral = airTint(u_pal[2]);
    vec3 gold = airTint(u_pal[3])*u_p.z;
    vec2 sun = vec2(p.x-0.56,p.y-0.064);
    vec3 col = skyLight(sun, wind*0.26, cool, coral, gold)*0.57;
    vec3 solar = gold*0.20*exp(-dot(sun,sun)*38.0);
    // Composite cloud banks back to front. Near banks reveal larger eddies
    // and deeper blue shadows. Sample toward the sun for self-shadowing.
    for (int i=0; i<7; i++) {
      float z = float(i)/6.0;
      float span = 0.043 + 0.42*z*z;
      float y = p.y+0.012+z*z*0.42+0.021*sin(3.1*p.x+12.0*z+u_seed.x);
      if (y > span*1.35) continue;
      vec2 q = vec2(p.x,y) / span + u_seed.yz + float(i)*12.2;
      q += wind*vec2(0.19+0.26*z,0.055);
      vec2 curl = vec2(airCloud(q+wind*0.18),airCloud(q.yx-0.23*wind));
      q += 0.76*curl;
      float field = airCloud(q*2.15)+0.63*curl.x;
      float rho = 0.12-y/span + u_p.y*1.7*field;
      float cover = smoothstep(-0.27,0.24,rho);
      vec2 toSun = vec2(-0.22*tanh(sun.x*4.0),0.28);
      float shadow = 0.12-y/span-toSun.y+u_p.y*1.7*(airCloud((q+toSun)*2.15)+0.63*curl.x);
      float rim = exp(-3.8*max(0.0,shadow+0.18*rho));
      float glow = 0.11+0.89*exp(-sun.x*sun.x*5.9);
      vec3 bank = cool*(0.013+0.062*exp(-max(rho,0.0))) + coral*0.005;
      // Side light on the cloud tops and cooler occluded undersides.
      float facing = clamp(0.48+0.91*(rho-shadow),0.12,1.0);
      bank += (coral*0.105 + gold*glow*0.56)*rim*facing*exp(-3.4*max(rho,0.0));
      bank += gold*glow*0.13*exp(-abs(rho)*9.5)*rim;
      float haze = exp(-(1.9+4.7*z)/u_p.w);
      bank += (gold*glow+coral)*haze*0.58;
      col = mix(col,bank,cover);
      solar *= 1.0-cover;
    }
    col += gold*0.075*exp(-dot(sun,sun)*23.0);
    return airExpose(col+u_pal[0]*0.65+solar,fn);
  }
`;

export const DAWN = SKY + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    p.y -= 0.5*u_p.x;
    vec2 wind = airWind(u_theta*u_osc);
    vec3 cool = airTint(u_pal[1]);
    vec3 blush = airTint(u_pal[2]);
    vec3 gold = airTint(u_pal[3])*u_p.w;
    vec2 sun = vec2(p.x+0.355,p.y-0.111);
    vec3 col = skyLight(sun,wind*0.36,cool,blush,gold);
    vec3 solar = skySun(sun,gold);
    // Light breaks in the high clouds cast a fan through the inversion.
    float a = sun.x/max(0.08,0.40+sun.y);
    float shafts = airCloud(vec2(a*5.0+wind.x*0.42,wind.y*0.7)+u_seed.xz);
    col *= 1.0 + u_p.z*shafts*exp(-dot(sun,sun)*4.0);
    for (int i=0; i<6; i++) {
      float z = float(i)/5.0;
      float x = p.x*(4.7-3.3*z);
      vec2 ridge = vec2(x+u_seed.x,12.7*float(i)+u_seed.y);
      float height = 0.025-0.42*z + (0.17+0.31*z)*airCloud(ridge);
      height += 0.11*abs(p.x+0.25) + 0.004*airNoise(ridge*155.0);
      float d = height - p.y;
      vec3 rock = mix(blush*0.068+cool*0.08,cool*0.004,z);
      float trees = airCloud(vec2(x*16.0,p.y*26.0)+u_seed.zw);
      float slope = airCloud(ridge+vec2(-d*2.6,d*1.5))+trees*0.15;
      rock *= exp2(slope*2.3);
      float solid = smoothstep(-0.002,0.002,d);
      col = mix(col,rock,solid);
      solar *= 1.0-solid;
      float mist = airCloud(vec2(p.x*5.2,p.y*24.0)+ridge.y+wind*vec2(0.46,0.12));
      float scatter = smoothstep(-0.11,0.16,d+mist*0.47)*u_p.y;
      col += (blush+gold*exp(-3.8*sun.x*sun.x))*scatter*exp(-4.1*z)*0.17;
    }
    col += gold*0.045*exp(-dot(sun,sun)*17.0);
    return airExpose(col+u_pal[0]*0.38,fn)+solar;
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

// Stacked ridgelines are stationary in world space. Only the high cloud,
// valley mist and water move. Evaluate the same scene for direct and reflected
// rays so the silhouette and its reflection always meet at the same shore.
const RIDGES = SKY + glsl`
  vec3 ridgeScene(vec2 p, vec2 wind, float height, float scale, float mist,
                  float glow, bool lake, bool alpine) {
    vec3 blue = airTint(alpine ? u_pal[2] : u_pal[1]);
    vec3 horizon = airTint(alpine ? u_pal[1] : u_pal[2]);
    vec3 peak = airTint(u_pal[3]);
    vec3 cold = mix(blue,peak,0.16);
    if (alpine) horizon = mix(horizon,cold,0.64);
    vec2 sun = p-vec2(alpine ? 0.26 : -0.20,lake ? 0.104 : 0.065);
    vec3 col = skyLight(sun,wind*0.32,cold,horizon,peak*glow);
    col += skyStars(p,32.0,u_seed.y)*smoothstep(0.17,0.44,p.y)*0.34;
    float scatter = exp(-sun.x*sun.x*4.1);
    for(int i=0; i<5; i++) {
      float z = float(i)*0.25;
      vec2 q = vec2(p.x*scale*(1.6-0.95*z),float(i)*21.8)+u_seed.yz;
      float crest = airCloud(q);
      float valley = smoothstep(0.0,0.84,abs(sun.x+0.19*z));
      float relief = height*(0.47+crest*1.43+0.73*valley);
      float top = lake ? relief*(1.0-0.77*z)-0.118*z : 0.76*relief-0.15-0.50*z;
      float forest = airNoise(q*165.0);
      float d = top-p.y+0.007*forest;
      if (d < -0.08) continue;
      float rock = airCloud(q*vec2(6.5,1.0)+vec2(p.y*8.0,p.y*5.8));
      float facets = airCloud(vec2(q.x*41.0,p.y*47.0)+u_seed.xy+1.6*rock);
      float shade = smoothstep(-0.28,0.27,rock+0.47*facets);
      float snow = alpine ? smoothstep(0.18,0.32,p.y-0.16*facets-0.21*rock) : 0.0;
      vec3 slope = mix(blue*0.035,peak*0.43,snow)*(0.27+shade)*exp(-2.2*z);
      vec3 air = mix(horizon,cold,0.54) + peak*scatter*glow*0.50;
      slope += air*(0.014+0.067*mist)*exp(-3.4*z);
      float aa = max(0.001,0.80/u_resolution.y);
      col = mix(col,slope,smoothstep(-aa,aa,d));
      vec2 gust = vec2(p.x*6.3,p.y*37.0)+q.y+wind*vec2(0.83,0.24);
      float fog = airCloud(gust);
      float layer = smoothstep(-0.077,0.0,d)*smoothstep(-0.077,0.12,d+fog*0.47);
      col += air*mist*layer*exp(-z*3.9)*0.092;
    }
    return col + peak*glow*exp(-dot(sun,sun)*14.0)*0.046;
  }

  vec3 ridgeLake(vec2 fn, bool alpine) {
    vec2 p = airFrame(fn);
    float waterline = alpine ? 0.385 : u_p.x;
    float relief = alpine ? u_p.x : 0.194;
    float pitch = alpine ? 21.0 : u_p.y;
    float shimmer = alpine ? u_p.z : u_p.z*0.68;
    float reflectance = alpine ? u_p.y : 0.71;
    vec2 wind = airWind(u_theta*u_wind);
    p.y = fn.y-waterline;
    float depth = max(0.0,-p.y);
    float ripple = 0.0;
    if (p.y<0.0) {
      // Map a horizontal plane into the reflected camera ray. Ripples
      // become smaller and the reflection steadier towards the far bank.
      float inv = 1.0/(depth+0.20);
      vec2 q = vec2(p.x,3.3)*inv*pitch*0.24+u_seed.zw;
      ripple = airCloud(q+wind*2.2)+0.47*airCloud(2.6*q-1.62*wind);
      p.x += 0.045*depth*shimmer*ripple;
      p.y = depth*(1.0+shimmer*1.03*ripple);
    }
    vec3 col = ridgeScene(p,wind,relief,alpine ? 2.34 : 1.66,u_p.w,
      alpine ? 0.54 : 1.0,true,alpine);
    if (depth>0.0) {
      float fresnel = mix(0.94,reflectance, smoothstep(0.0,0.22,depth));
      col *= fresnel*exp2(ripple*1.9*shimmer-depth*2.7);
      col += u_pal[1]*0.015;
    }
    return airExpose(col + 0.55*u_pal[0],fn);
  }
`;

export const MISTY_RIDGES = RIDGES + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec3 col = ridgeScene(p,airWind(u_theta*u_wind),u_p.x,u_p.z,u_p.y,u_p.w,false,false);
    return airExpose(col + u_pal[0]*0.52,fn);
  }
`;

export const MOUNTAIN_LAKE = RIDGES + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    return ridgeLake(fn,false);
  }
`;

export const ALPINE_LAKE = RIDGES + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    return ridgeLake(fn,true);
  }
`;
