// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import { glsl } from './shared.js';

export const ARENA_HAZE = ATMOSPHERE + glsl`
  // Approximate the integrated scattering through a diverging spot by its
  // chord at closest approach. This avoids marching every ray for every lamp.
  vec3 arenaSpot(vec3 ray, vec3 source, vec3 axis, float spread, float haze, vec3 gel) {
    float cosA = dot(ray, axis);
    float sin2 = max(0.045, 1.0-cosA*cosA);
    float s = (dot(source,ray)*cosA - dot(source,axis)) / sin2;
    vec3 center = source + axis*max(s,0.0);
    vec3 offset = center - ray*dot(center,ray);
    float radius = 0.016 + spread*max(s,0.0);
    float r2 = dot(offset,offset)/(radius*radius);
    // A softly focused field stop with a much wider halo of scattered light.
    float chord = sqrt(max(0.0,1.0-min(r2,1.0))) * (1.0-smoothstep(0.68,1.12,r2));
    float beam = 0.37*chord + 0.59*exp(-1.25*r2) + 0.17*exp(-0.19*r2);
    float extinction = exp(-0.52*max(s,0.0));
    float energy = smoothstep(-0.01,0.025,s)*extinction/(radius+0.038);
    float scatter = inversesqrt(sin2) / (1.32+0.92*cosA);
    vec3 light = gel * (beam*energy*scatter*haze*0.085);

    // Lens seen obliquely, with a small white-hot pupil and veiling glare.
    vec2 d = ray.xy/ray.z - source.xy/source.z;
    float d2 = dot(d,d);
    float glare = 0.00012/(0.00011+d2) + 0.034*exp(-d2*26.0);
    vec2 tilt = normalize(axis.xy);
    // The head pivots inside its yoke. Foreshorten the aperture in the
    // direction of pan and let the snoot shade its far lip.
    vec2 lens = vec2(dot(d,vec2(-tilt.y,tilt.x)),dot(d,tilt)/max(0.42,abs(cosA)));
    float pupil = 1.0 - smoothstep(0.005,0.013,length(lens));
    float lip = 1.0-smoothstep(0.001,0.005,abs(length(lens)-0.015));
    float streak = exp(-abs(d.y)*490.0-abs(d.x)*8.0);
    return light + scatter*(gel*(glare+0.093*streak+0.092*lip) + vec3(4.5*pupil + 0.12*exp(-d2*2500.0)));
  }

  // Out-of-focus tungsten bulbs along the back of the stage. Work in
  // lamp-local coordinates so the cost stays constant on wide LED walls.
  vec3 arenaPracticals(vec2 p, float scale, float seed, vec3 tint) {
    vec2 q = p * scale;
    float i = floor(q.x);
    vec2 h = hash22(vec2(i, seed));
    vec2 d = vec2(fract(q.x)-0.5, q.y) + (h-0.5)*vec2(0.44, 0.38);
    float r = length(d);
    float bokeh = (1.0-smoothstep(0.080,0.152,r))*(0.6+0.4*smoothstep(0.03,0.10,r));
    float spill = 0.16*exp(-r*r*24.0);
    return tint * (bokeh + spill) * smoothstep(0.40,1.0,h.y);
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec3 view = normalize(vec3(p,1.0));
    vec2 wind = airWind(u_theta)*min(1.6,u_R);
    float t = u_osc*u_theta;
    // Keep the authored balance at the original default (173/255).
    // At zero only direct light, lens glare and the stage wash remain.
    float haze = u_p.z;
    float clearToShow = min(1.0,haze*(255.0/173.0));
    float bank = smoothstep(173.0/255.0,1.0,haze);
    vec3 blue = airTint(u_pal[1]);
    vec3 rose = airTint(u_pal[2]);
    vec3 ice = mix(blue,airTint(u_pal[3]),0.38);
    float back = airSmoke(p*vec2(2.6,3.8)+u_seed.xy,0.9*wind);
    float front = airSmoke(p*vec2(1.3,1.85)+u_seed.zw,-0.45*wind.yx);
    // In a hazer the droplets are dispersed through the room. Only the
    // freshly lit portion of a plume shows distinct turbulent structure.
    float fog = exp2(2.6*back + 1.7*front);
    float height = p.y+0.40 + 0.046*p.x;
    vec3 tungsten = mix(airTint(u_pal[3]),vec3(1.0),0.32);
    vec3 col = u_pal[0]*0.40 + vec3(0.0006);
    vec3 wash = mix(blue,rose,smoothstep(-0.85,0.91,p.x+0.27*front*clearToShow));
    col += wash * u_p.w * (0.005 + 0.016*haze*fog) * (0.7+0.6*p.y);

    // Multiple scattering lifts the shadows in dense air. Distant lights
    // lose contrast first, while close lamps retain their specular cores.
    float depth = bank*fog;
    col += (0.81*wash+0.19*ice)*(1.0-exp(-0.68*depth))*0.16;
    float wings = smoothstep(0.12,0.65,abs(p.x));
    col += u_complexity*wings*exp(-0.6*haze*fog-1.7*depth)*(
      arenaPracticals(vec2(p.x+0.1,height),13.0,u_seed.y,tungsten) +
      arenaPracticals(vec2(p.x+0.5,height-0.062),19.0,u_seed.z,ice*0.7));

    // Two staggered fixed pipes. The nearer heads tilt together, the rear
    // pair sweeps in opposition. Their cones cross at different depths.
    float pan = u_p.x * sin(t + 0.14*u_seed.z);
    float fill = u_p.x * sin(t + 2.4 + 0.09*u_seed.y);
    // Seeded pipe spacing and tilt are fixed across time, unlike pan.
    vec2 rig = sin(u_seed.zx);
    for (int i = 0; i < 7; i++) {
      float n = float(i);
      bool rear = i >= 4;
      float x = rear ? 0.18 + 0.29*(n-4.0) : -0.77 + n*0.245;
      float y = rear ? 0.428 + 0.044*(n-4.0) : 0.398 + n*0.062;
      x += (rear ? rig.y : rig.x)*0.056 + (rear ? n-5.0 : n-1.5)*rig.x*0.024;
      y += (rear ? rig.x : rig.y)*0.024;
      float z = rear ? 3.45 : 2.0;
      vec3 source = vec3(x,y,1.0)*z;
      vec3 dir = normalize(rear ? vec3(-0.67+fill+0.08*(n-5.0),-1.0,-0.21)
                                : vec3(0.69+pan-0.08*n,-1.0,-0.55+0.08*n));
      vec3 gel = rear ? mix(rose,blue,0.17) : mix(blue,ice,i == 1 ? 0.92 : 0.24);
      float focus = (i == 1 || i == 5) ? 1.65 : 0.80;
      float density = rear ? 3.6*back+1.4*front : 3.7*front+1.2*back;
      float smoke = clearToShow*mix(0.16,0.11+min(3.5,exp2(density)),haze);
      float dimmer = 0.73+0.27*cos(t+1.75*n);
      if (i == 2 || i == 3 || i == 6) dimmer *= 1.4*u_complexity;
      float transmission = exp(-depth*(rear ? 0.85 : 0.32));
      col += transmission*dimmer*arenaSpot(view,source,dir,u_p.y*focus,smoke,gel);
    }
    // A wide backlight grazes the near smoke. Keep the source off camera.
    col += arenaSpot(view,vec3(1.17,0.61,1.0)*1.65,
      normalize(vec3(-1.28+0.38*fill,-0.8,-0.32)),u_p.y*2.8,
      haze*exp2(4.9*front)*0.63,ice);
    // Footlights through dense low fog, just beyond the focal plane.
    float floorFog = exp(-9.0*(p.y+0.50))*fog;
    col += (wash+0.22*ice)*floorFog*(0.012+0.084*u_p.w)*haze;
    return airExpose(col, fn);
  }
`;
