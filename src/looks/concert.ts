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
    float radius = 0.018+spread*max(0.0,s);
    float r2 = dot(offset,offset)/(radius*radius);
    float core = exp(-1.46*r2);
    float penumbra = exp(-0.42*r2);
    float halo = exp(-0.065*r2);
    float profile = 0.48*core + 0.39*(1.0-smoothstep(0.34,1.09,r2)) + 0.108*penumbra + (0.018+0.049*haze)*halo;
    float falloff = exp(-(0.29+0.24*haze)*max(0.0,s))/(radius+0.058);
    float scatter = inversesqrt(sin2)/(1.38+0.74*c);
    return profile*falloff*scatter*smoothstep(-0.015,0.052,s);
  }

  // Physical lens, collar and a small two-axis diffraction spike. Integrate
  // the filament over a pixel on wall previews and when Camera Safe is on.
  vec3 arenaLamp(vec2 q,vec3 gel,float tilt,float focus,float dimmer){
    float aa=(0.68+u_cameraSafe)/min(u_outputRes.y,u_resolution.y);
    float d=length(q);
    float w=0.0086*focus;
    float core=1.0-smoothstep(w-aa,w+aa,d);
    float rim=exp(-abs(d-w*1.52)/(0.0013+aa));
    float h=sqrt(0.0011*0.0011+aa*aa);
    float diffraction=exp(-abs(q.y)/h-abs(q.x)*17.0);
    diffraction+=0.44*exp(-abs(q.x-tilt*q.y)/h-abs(q.y)*31.0);
    vec3 lens=mix(gel,vec3(1),0.62);
    vec3 glow=gel*(0.159*exp(-9.6*d)+0.84*exp(-49.7*d));
    glow+=lens*(1.94*core+0.18*rim+0.0016*diffraction/h);
    return glow*dimmer;
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec3 ray = normalize(vec3(p,1.0));
    float t = u_osc*u_theta;
    vec2 wind = airWind(t)*min(1.6,u_R/max(1.0,u_osc));
    float haze = u_p.z;
    vec3 blue = airTint(u_pal[1]);
    vec3 rose = airTint(u_pal[2]);
    vec3 gold = airTint(u_pal[3]);
    vec3 violet = mix(blue,rose,0.44);

    // Two slowly advecting layers. Keep turbulent wisps local to the
    // light path, leaving the unlit parts of the room in shadow.
    float rear = airSmoke(p*vec2(1.6,3.1)+u_seed.xy,wind*0.43);
    float front = airSmoke(p*vec2(0.93,2.1)+u_seed.zw,-wind.yx*0.24);
    float swirls = airNoise(p*vec2(7.3,18.91)+wind.yx+rear+u_seed.wx);
    float bank = exp2(2.3*rear+1.4*front+0.71*(swirls-0.5));
    float side = smoothstep(-0.83,0.83,p.x+0.24*front+0.14*sin(t));
    vec3 wash = mix(blue,rose,side);
    float bounce = exp(-5.8*(p.y+0.5))*(0.58+0.42*cos(4.2*p.x-t));
    vec3 col = 0.72*u_pal[0]+0.004*violet;
    col += u_p.w*wash*(0.011+0.041*haze*bank)*(0.78+0.58*p.y);
    col += u_p.w*mix(rose,gold,0.26)*bounce*(0.014+0.074*haze*bank);
    col += (violet+wash)*0.012*haze*haze*bank;

    // The overhead spots have independent pan, tilt and throw. The two
    // floor-mounted kickers rake across the haze just above the apron.
    float span=clamp(0.563*u_resolution.x/u_resolution.y,0.33,1.62);
    vec3 lamps=vec3(0);
    float flux=0.0;
    float pan = u_p.x*sin(t-0.38+0.12*sin(u_seed.x));
    float fill = u_p.x*cos(t+0.16*sin(u_seed.z));
    for (int i=0; i<6; i++) {
      bool floorRig = i>=4;
      float n = float(i);
      float lane = floorRig ? (i==4 ? -0.72 : 0.78) : -0.71+0.47*n;
      float x = (lane + 0.046*sin(u_seed.y+2.37*n))*span;
      float y = floorRig ? -0.463 : 0.433+0.016*cos(u_seed.w+n);
      float z = floorRig ? 3.4 : 1.92+0.36*sin(n*2.5+u_seed.x);
      float tilt = i==0 ? 0.52+pan : i==1 ? -0.53+0.77*pan
                 : i==2 ? -0.41-0.56*fill : i==3 ? -0.34-pan
                 : i==4 ? 1.48+fill : -0.94+fill;
      tilt*=mix(0.51,1.0,smoothstep(0.33,1.0,span));
      vec3 axis = normalize(vec3(tilt,floorRig ? 1.0 : -1.0,-0.32+0.17*sin(n)));
      float focus = floorRig ? 1.08 : (i==1 || i==3 ? 0.46 : 0.73);
      float beam = arenaSpot(ray,vec3(x,y,1.0)*z,axis,u_p.y*focus,haze);
      vec3 gel = i==2 ? mix(rose,gold,0.66) : (i==1 || i==4 ? rose : blue);
      // The primary shafts are present even at minimum haze. Extra mist
      // adds scattered light, broadens the halo and softens distant beams.
      float dust = mix(front,rear,smoothstep(1.6,3.4,z)) + 0.35*rear;
      float scatter = 0.49+haze*(0.032+0.72*exp2(5.04*dust+0.82*(swirls-0.5)));
      float dimmer = 0.83+0.17*cos(t+1.76*n);
      if (floorRig) dimmer *= 1.66*u_complexity;
      float light = beam*scatter*dimmer*0.124;
      col += (gel+0.052*gold)*light;
      flux += light;
      lamps += arenaLamp(p-vec2(x,y),gel,tilt,0.81+0.34*focus,dimmer);
    }
    // Dust becomes visible only where it crosses an active light cone.
    vec2 q=(p+0.078*wind)*28.0+u_seed.yx;
    vec2 cell=floor(q);
    vec2 particle=hash22(cell);
    vec2 b=fract(q)-0.5-0.74*(particle-0.5);
    float size=0.033+0.59*28.0/u_resolution.y;
    float spec=exp(-dot(b,b)/(size*size))*(0.036/size);
    spec*=smoothstep(0.81,0.98,hash12(cell+31.4))*haze*min(1.0,flux);
    vec3 light=airShaftExposure(col,fn);
    return light+lamps+gold*spec;
  }
`;
