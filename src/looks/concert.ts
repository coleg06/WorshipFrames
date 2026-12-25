// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import { glsl } from './shared.js';

export const ARENA_HAZE = ATMOSPHERE + glsl`
  // Project a diverging cone at its closest approach to the camera ray.
  // Integrated brightness falls with the radius, not its square, because
  // the length of the illuminated path grows with the cone.
  float arenaSpot(vec3 ray, vec3 source, vec3 axis, float spread, float haze) {
    float c = dot(ray,axis);
    float sin2 = max(0.06,1.0-c*c);
    float s = (dot(source,ray)*c-dot(source,axis))/sin2;
    vec3 center = source+axis*max(0.0,s);
    vec3 offset = center-ray*dot(center,ray);
    float radius = 0.022+spread*max(0.0,s);
    float r2 = dot(offset,offset)/(radius*radius);
    float core = exp(-1.46*r2);
    float penumbra = exp(-0.42*r2);
    float halo = exp(-0.065*r2);
    float profile = 0.53*core + 0.18*(1.0-smoothstep(0.12,1.2,r2)) + 0.21*penumbra + (0.026+0.069*haze)*halo;
    float falloff = exp(-(0.29+0.24*haze)*max(0.0,s))/(radius+0.058);
    float scatter = inversesqrt(sin2)/(1.38+0.74*c);
    return profile*falloff*scatter*smoothstep(0.0,0.11,s);
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec3 ray = normalize(vec3(p,1.0));
    float t = u_osc*u_theta;
    vec2 wind = airWind(u_theta)*min(1.6,u_R);
    float haze = u_p.z;
    vec3 blue = airTint(u_pal[1]);
    vec3 rose = airTint(u_pal[2]);
    vec3 gold = airTint(u_pal[3]);
    vec3 violet = mix(blue,rose,0.44);

    // Two slowly advecting layers. Keep turbulent wisps local to the
    // light path, leaving the unlit parts of the room in shadow.
    float rear = airSmoke(p*vec2(1.6,3.1)+u_seed.xy,wind*0.43);
    float front = airSmoke(p*vec2(0.93,2.1)+u_seed.zw,-wind.yx*0.24);
    float bank = exp2(1.7*rear+1.1*front);
    float side = smoothstep(-0.83,0.83,p.x+0.24*front+0.14*sin(t));
    vec3 wash = mix(blue,rose,side);
    float bounce = exp(-5.8*(p.y+0.5))*(0.58+0.42*cos(4.2*p.x-t));
    vec3 col = 0.72*u_pal[0]+0.004*violet;
    col += u_p.w*wash*(0.018+0.052*haze*bank)*(0.78+0.58*p.y);
    col += u_p.w*mix(rose,gold,0.26)*bounce*(0.021+0.083*haze*bank);
    col += (violet+wash)*0.016*haze*haze*bank;

    // Frame the shafts between the overhead and floor rigs. The lamps
    // stay beyond the crop, as in a tight shot through a stage wash.
    float pan = u_p.x*sin(t-0.38+0.12*sin(u_seed.x));
    float fill = u_p.x*cos(t+0.16*sin(u_seed.z));
    for (int i=0; i<6; i++) {
      bool floorRig = i>=4;
      float n = float(i);
      float lane = floorRig ? (i==4 ? -0.72 : 0.78) : -0.71+0.47*n;
      float x = lane + 0.052*sin(u_seed.y+2.37*n);
      float y = floorRig ? -0.68 : 0.61+0.052*cos(u_seed.w+n);
      float z = floorRig ? 3.4 : 1.92+0.36*sin(n*2.5+u_seed.x);
      float tilt = i==0 ? 0.52+pan : i==1 ? -0.53+0.77*pan
                 : i==2 ? -0.41-0.56*fill : i==3 ? -0.34-pan
                 : i==4 ? 1.48+fill : -0.94+fill;
      vec3 axis = normalize(vec3(tilt,floorRig ? 1.0 : -1.0,-0.32+0.17*sin(n)));
      float focus = floorRig ? 1.08 : (i==1 || i==3 ? 0.46 : 0.73);
      float beam = arenaSpot(ray,vec3(x,y,1.0)*z,axis,u_p.y*focus,haze);
      vec3 gel = i==2 ? mix(rose,gold,0.66) : (i==1 || i==4 ? rose : blue);
      // The primary shafts are present even at minimum haze. Extra mist
      // adds scattered light, broadens the halo and softens distant beams.
      float dust = mix(front,rear,smoothstep(1.6,3.4,z)) + 0.35*rear;
      float scatter = 0.52+haze*(0.09+0.65*exp2(4.4*dust));
      float dimmer = 0.83+0.17*cos(t+1.76*n);
      if (floorRig) dimmer *= 1.66*u_complexity;
      col += (gel+0.042*gold)*beam*scatter*dimmer*0.112;
    }
    return airShaftExposure(col,fn);
  }
`;
