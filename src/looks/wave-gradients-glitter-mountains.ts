// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const COLOR_AND_MOTION = glsl`
  // The fragment wrapper supplies the engine uniforms and GLSL stdlib.
  // An integer harmonic preserves the same position and velocity at the loop cut.
  float waveCycle() {
    return u_speed == 0.0 ? 0.0 : fract(fract(u_phase) * max(u_osc, 1.0));
  }

  vec2 waveOrbit(float angle) {
    return vec2(cos(angle), sin(angle));
  }

  vec2 waveRotate(vec2 p, float angle) {
    vec2 axis = waveOrbit(angle);
    return vec2(dot(p, axis), dot(p, vec2(-axis.y, axis.x)));
  }

  vec2 waveFrameAxes(vec2 p, float angle) {
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 extent = abs(waveOrbit(angle));
    return waveRotate(p, angle) / vec2(dot(view, extent), dot(view, extent.yx));
  }

  float waveBell(float x) {
    return exp(-x*x);
  }

  float wavePixel() {
    return 1.0 / min(u_resolution.x, u_resolution.y);
  }

  vec3 waveLight(vec3 color, float energy, vec2 frame) {
    // A small neutral floor keeps the normalization defined for black palettes.
    color = max(color, vec3(0.0)) + vec3(0.0001);
    // The darkest-to-brightest transition anywhere stays below 0.10 linear Y.
    float target = 0.0011 + 0.0928 * pow(clamp(energy, 0.0, 1.0), 1.35);
    // Dither and 8-bit rounding need additional red headroom at low values.
    float redGuard = 0.34 + 0.24*waveBell(target / 0.014);
    color.gb += vec2(0.54, 0.46)*max(redGuard*color.r - color.g - color.b, 0.0);
    float y = luma709(color);
    float lightness = max(linearToOklab(color).x, 0.001);
    float darkGain = 0.240 / lightness;
    float darkLimit = y * darkGain * darkGain * darkGain;
    // Reserve at least 74% for dark coverage. Round the edge roll-off so it
    // follows a broad vignette instead of producing straight horizontal lines.
    float room = 0.37 + 0.02*waveBell((frame.x - 0.5)*3.5);
    float edge = smoothstep(room, 0.51, abs(frame.y - 0.5));
    float limit = mix(darkLimit, 0.125, edge);
    float load = target / limit;
    float luminance = target * pow(1.0 + load*load*load, -1.0/3.0);
    return color * (luminance / y);
  }

  vec3 wavePalette(float tone, float energy, float warmth, vec2 frame) {
    vec3 color = samplePalette(tone) * mix(vec3(1.0), vec3(1.28, 0.85, 0.51), warmth);
    return waveLight(color, energy, frame);
  }
`;

const LINEAR_DRIFT = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    vec2 p = waveFrameAxes(uv, radians(u_p.x));
    float wave = u_p.z * (0.085 * sin(5.4*p.y + theta + u_seed.x)
               + 0.038 * u_complexity * sin(11.0*p.y - theta));
    float stop = clamp(0.5 + (p.x + wave) / u_p.y, 0.0, 1.0);
    float glow = u_p.w * waveBell((stop - 0.76) / 0.19);
    float fold = waveBell((p.x - 0.18 + wave) / 0.15);
    return wavePalette(stop, 0.06 + 0.46*stop + 0.22*glow
                       + 0.16*u_complexity*fold, 0.55*glow, frame);
  }
`;

const LIQUID_MESH = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    vec2 p = frame - 0.5;
    p += u_complexity * 0.038 * sin(vec2(p.y, p.x)*8.0 + theta + u_seed.xy);
    vec3 color = vec3(0.0);
    float mass = 0.0;
    float weightedLight = 0.0;
    for (int i = 0; i < 4; ++i) {
      float n = float(i);
      vec2 site = vec2(i % 2 == 0 ? -0.34 : 0.34, i < 2 ? -0.30 : 0.30);
      vec2 drift = u_p.x * waveOrbit(theta + n*2.399 + u_seed.x);
      vec2 d = (p - site - drift) * vec2(1.0, 1.12);
      float weight = exp(-dot(d,d) / (u_p.y*u_p.y));
      float stop = (n + (i % 2 == 0 ? -u_p.w : u_p.w)) / 3.0;
      float light = mix(0.58, 0.13 + 0.24*n, u_p.z);
      color += weight * samplePalette(stop);
      weightedLight += weight * light;
      mass += weight;
    }
    float energy = weightedLight / max(mass, 0.0001);
    return waveLight(color / max(mass, 0.0001), 0.77*energy, frame);
  }
`;

const RADIAL_HALO = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 center = vec2(0.05*cos(theta + u_seed.x), (u_p.x - 0.5)*view.y);
    vec2 p = (uv - center) / vec2(0.72 + 0.28*view.x, 1.0);
    float radius = u_p.y * (1.0 + 0.18*u_p.w*sin(theta));
    float r = length(p) / radius;
    float core = exp(-pow(r, u_p.z));
    float rim = waveBell((r - 0.83 - 0.07*cos(theta)) / 0.20);
    float scatter = waveBell(r*0.56);
    return wavePalette(0.06 + 0.79*core + 0.14*u_complexity*rim,
                       0.04 + 0.58*core + 0.19*u_complexity*rim + 0.12*scatter, 0.03, frame);
  }
`;

const AURORA_SILK = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 p = waveFrameAxes(uv - vec2(0.0, 0.09*view.y), radians(u_p.x));
    float a = p.x*u_p.y*PI + u_seed.x;
    float path = 0.087*sin(a + theta) + 0.033*u_complexity*sin(2.0*a - theta);
    float d = (p.y - path) / u_p.z;
    float ribbon = waveBell(d);
    float fold = waveBell((d - 1.35 - 0.26*sin(a - theta))/0.60);
    float threads = 0.68 + 0.32*cos(1.8*a + 3.2*d - theta);
    float veil = waveBell(d*0.39);
    return wavePalette(0.07 + 0.62*ribbon + 0.20*u_complexity*fold,
                       0.035 + u_p.w*(0.49*ribbon*threads + 0.19*veil
                       + 0.23*u_complexity*fold), 0.0, frame);
  }
`;

const CONIC_PRISM = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 p = uv - vec2(u_p.y, 0.14)*view;
    float r = length(p);
    vec2 direction = p / max(r, 0.0001);
    vec2 axis = waveOrbit(theta + u_seed.x);
    float opening = cos(0.5*radians(u_p.x));
    float swept = dot(direction, axis);
    float fan = smoothstep(opening - u_p.z, opening + u_p.z, swept);
    float second = smoothstep(0.32, 0.92, dot(direction, waveOrbit(theta + u_seed.x + 2.05)));
    float resolve = smoothstep(0.026, 0.15, r);
    float halo = waveBell(r / 0.30);
    float sheen = waveBell((swept - opening) / u_p.z);
    float energy = 0.11 + 0.46*resolve*fan + 0.22*halo
                 + resolve*(0.22*u_p.w*sheen + 0.14*u_complexity*second);
    return wavePalette(0.18 + resolve*(0.54*fan + 0.18*u_complexity*second),
                       energy, 0.10*u_p.w, frame);
  }
`;

const HORIZON_BAND = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    float x = frame.x - 0.5;
    float phase = 7.0*x + u_seed.x;
    float distance = frame.y - u_p.x - u_p.z*0.029*sin(phase + theta);
    float d = distance / u_p.y;
    float band = waveBell(d);
    float afterglow = waveBell((d - 0.60) * 0.44);
    float shimmer = 0.69 + 0.31*cos(phase - theta);
    float tier = waveBell((d + 1.65 + 0.15*sin(phase + theta))/0.62);
    float ground = exp(-u_p.w*max(frame.y - u_p.x, 0.0));
    return wavePalette(0.04 + 0.63*band + 0.25*afterglow,
                       0.055*ground + 0.40*band*mix(1.0, shimmer, u_p.z)
                       + 0.22*afterglow*ground + 0.17*u_complexity*tier, 0.43*band, frame);
  }
`;

const VELVET_VIGNETTE = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    vec2 p = 2.0*(frame - 0.5);
    float swell = 1.0 + 0.11*sin(theta + u_seed.x);
    vec2 shape = p * vec2(1.0, 1.28) / (u_p.y*swell);
    float center = exp(-dot(shape, shape));
    vec2 corner = vec2(u_p.z, 0.91);
    vec2 d = (p - corner) * vec2(1.05, 0.82);
    vec2 e = (p + corner) * vec2(0.83, 1.1);
    float ambient = exp(-dot(d,d)*2.2);
    float opposite = exp(-dot(e,e)*2.7);
    float edge = (1.0 - center) * (0.15 + 0.75*u_p.x);
    float energy = 0.16 + 0.30*center*(1.0 - 0.65*u_p.x)
                 + edge*(0.55*ambient + (0.24 + 0.40*u_complexity)*opposite);
    return wavePalette(0.11 + edge*(0.63*ambient + 0.55*opposite) + 0.12*center,
                       energy, u_p.w, frame);
  }
`;

const CHROMATIC_WAVE = COLOR_AND_MOTION + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU * waveCycle();
    vec2 p = waveFrameAxes(uv, radians(u_p.z));
    float bend = u_p.y * (sin(5.3*p.x + theta + u_seed.x)
               + 0.36*u_complexity*sin(10.6*p.x - theta));
    float a = TAU*u_p.x*(p.y + bend);
    float crest = 0.5 + 0.5*cos(a - theta);
    float counter = 0.5 + 0.5*cos(a*0.61 + 3.3*p.x + theta);
    float tone = 0.12 + 0.64*crest + 0.22*u_complexity*counter;
    float energy = 0.10 + u_p.w*(0.54*crest*crest + (0.12 + 0.14*u_complexity)*counter);
    return wavePalette(tone, energy, 0.0, frame);
  }
`;

const PARTICLE_FIELD = glsl`
  // Padded cells contain their entire footprint. Reindexing the repeating rows
  // makes the translating field continuous both at cell edges and at the cut.
  vec2 waveParticle(vec2 p, float pitch, float rows, float cycle, float angle,
                    float chance, float size, float softness, float shape,
                    float twinkle, float sway, float salt) {
    vec2 grid = p / max(pitch, 12.0*wavePixel()) - vec2(0.0, rows*cycle);
    vec2 index = floor(grid);
    vec2 key = vec2(index.x, rows == 0.0 ? index.y : mod(index.y, abs(rows)));
    key += u_seed.xy + vec2(salt, salt*2.19);
    vec2 center = (hash22(key) - 0.5) * 0.29;
    float random = hash12(key + 3.17);
    float a = angle + TAU*hash12(key + 8.9);
    center.x += sway * 0.084 * sin(a);
    center.y += sway * 0.048 * cos(a);
    vec2 d = fract(grid) - 0.5 - center;
    float radius = clamp(size * mix(0.54, 1.0, random), 0.045, 0.25);
    // Reduce subpixel contrast in proxies and on LED camera feeds.
    float pixel = wavePixel() / max(pitch, 12.0*wavePixel());
    float resolve = smoothstep(0.70, mix(1.55, 2.30, u_cameraSafe), radius / pixel);
    float fade = clamp((chance - hash12(key + 12.3))*6.0, 0.0, 1.0);
    vec2 q = waveRotate(d, 0.74*sin(a) + TAU*random) / radius;
    float r = length(q);
    float core = 1.0 - smoothstep(0.10, 1.0, r);
    float disc = 1.0 - smoothstep(0.52 - 0.39*softness, 1.0, r);
    float diamond = 1.0 - smoothstep(0.12, 1.0, abs(q.x) + abs(q.y));
    float ring = disc * waveBell((r - 0.57) / 0.22);
    float flake = 1.0 - smoothstep(0.28, 1.0, length(q * vec2(1.0, 1.9 + 0.8*cos(a))));
    float footprint = mix(core, disc, step(0.5, shape));
    footprint = mix(footprint, diamond, step(1.5, shape));
    footprint = mix(footprint, 0.63*ring + 0.37*core, step(2.5, shape));
    footprint = mix(footprint, flake, step(3.5, shape));
    float breath = 1.0 - 0.34*twinkle*(0.5 + 0.5*cos(a));
    float glint = footprint * (0.60 + 0.40*cos(a + 1.7*q.x));
    return fade * breath * mix(0.55, 1.0, resolve) * vec2(footprint, glint);
  }
`;

const CHRISTMAS_GOLD = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    float density = u_p.x * mix(0.56, 1.0, u_complexity);
    vec2 flecks = waveParticle(uv, 0.083, 0.0, cycle, theta,
                              density, 0.19, 0.4, 2.0, 1.0-u_p.y, 0.75, 17.0);
    vec2 glimmer = waveParticle(uv + vec2(0.045, 0.023), 0.156, 0.0, cycle, theta,
                                0.80*density, 0.23, u_p.y, 1.0, 1.0-u_p.y, 0.58, 19.0);
    vec2 orbs = waveParticle(uv, u_p.z, 3.0, cycle, theta,
                             0.51 + 0.30*u_complexity, 0.25, 0.83, 1.0, 0.21, 0.62, 33.0);
    vec2 d = (frame - vec2(0.64, 0.16)) / vec2(0.55, 0.38);
    float haze = exp(-dot(d,d));
    float scatter = 0.17*density*waveBell((frame.y - 0.32)/(0.12 + 0.19*u_p.y));
    float glow = mix(0.68 + 0.32*cos(8.0*uv.x + theta), 0.92, u_p.y);
    float glitter = 0.53*flecks.x + 0.31*glimmer.x + 0.13*flecks.y + scatter*glow;
    return wavePalette(0.12 + 0.35*haze + 0.37*orbs.x + 0.76*glitter,
                       0.09 + 0.23*u_p.w*haze + 0.54*orbs.x + glitter, 0.68*u_p.w, frame);
  }
`;

const SNOWFALL_LANTERNS = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 flow = waveRotate(uv, radians(u_p.y));
    vec2 snow = waveParticle(flow, 0.115, -6.0, cycle, theta,
                            u_p.x*mix(0.48, 1.0, u_complexity), 0.15, 0.65, 0.0, 0.0, 1.0, 53.0);
    vec2 flurry = waveParticle(flow, 0.071, -5.0, cycle, theta,
                              0.94*u_p.x*u_complexity, 0.18, 0.75, 0.0, 0.15, 0.8, 81.0);
    vec2 lamp = waveParticle(uv + vec2(0.13, 0.24), 0.34, 0.0, cycle, theta,
                            u_p.z, 0.25, 0.77, 1.0, 0.20, 0.60, 59.0);
    float horizon = waveBell((frame.y - 0.27 - 0.027*sin(theta))/0.22);
    float squall = u_complexity*u_p.x*waveBell((frame.y - 0.61 + 0.09*sin(4.0*flow.x - theta))/0.21);
    vec3 night = samplePalette(0.11 + 0.34*horizon*u_p.w + 0.50*(snow.x + flurry.x) + 0.14*squall);
    vec3 amber = samplePalette(0.74) * vec3(1.22, 0.88, 0.57);
    return waveLight(mix(night, amber, clamp(lamp.x, 0.0, 1.0)),
                     0.09 + 0.28*u_p.w*horizon + 0.63*lamp.x + 0.52*snow.x
                     + 0.40*flurry.x + 0.15*squall, frame);
  }
`;

const BETHLEHEM_STAR = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 p = uv - (vec2(0.54, u_p.y) - 0.5)*view;
    float r = length(p);
    // The two-argument atan is undefined when its second argument is zero.
    float angle = atan(p.y, abs(p.x) + 0.000001);
    angle = mix(PI - angle, angle, step(0.0, p.x));
    float rays = pow(0.5 + 0.5*cos(u_p.x*(angle - PI*0.5)), 8.0);
    float aa = wavePixel() * mix(1.3, 2.4, u_cameraSafe);
    float core = waveBell(r / max(0.032, 4.0*aa));
    float arms = waveBell(p.x/max(0.012 + 0.035*r, 2.0*aa))
               * waveBell(p.y/0.25)
               + 0.73*waveBell(p.y/max(0.010 + 0.045*r, 2.0*aa))*waveBell(p.x/0.22);
    float burst = rays * smoothstep(0.018, 0.067, r) * waveBell(r/0.22);
    float halo = waveBell(r/(0.14 + 0.16*u_p.w));
    float away = smoothstep(0.045, 0.18, r);
    vec2 stars = waveParticle(uv, 0.149, 0.0, cycle, theta,
                             u_p.z*mix(0.48, 1.0, u_complexity), 0.23, 0.55, 2.0, 0.54, 0.8, 63.0);
    float dust = stars.x * (0.26 + 0.74*waveBell(r/0.57)) * away;
    float rings = 0.54 + 0.46*cos(12.0*r + 2.0*angle - 0.65*sin(theta));
    float scatter = u_p.z*(0.10 + 0.21*u_complexity)*away*waveBell((r - 0.31)/0.36)*rings;
    float breath = 0.92 + 0.08*cos(theta);
    return wavePalette(0.10 + 0.86*core + 0.44*burst + 0.48*dust + 0.34*u_p.w*halo + scatter,
                       0.055 + 0.84*core + breath*(0.42*arms + 0.29*burst
                       + 0.29*u_p.w*halo + 0.52*dust) + scatter, 0.35, frame);
  }
`;

const SHIMMER_CURTAIN = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    float x = frame.x*u_p.x;
    float weave = x + 0.13*sin(5.9*frame.y + theta + u_seed.x);
    float folds = pow(0.5 + 0.5*cos(TAU*weave), 4.0);
    float sheer = pow(0.5 + 0.5*cos(TAU*(weave*1.61 + 0.13)), 3.0);
    // Blend two loopable travel rates so every speed setting closes.
    float fall = TAU*2.0*frame.y + 0.44*weave;
    float cascade = 0.5 + 0.5*mix(cos(fall + theta), cos(fall + 2.0*theta), u_p.z);
    float chance = 0.56 + 0.40*u_complexity;
    vec2 slow = waveParticle(uv, 0.123, -4.0, cycle, theta,
                            chance, 0.16, 0.65, 2.0, u_p.y, 0.46, 71.0);
    vec2 fast = waveParticle(uv, 0.123, -7.0, cycle, theta,
                            chance, 0.16, 0.65, 2.0, u_p.y, 0.46, 71.0);
    vec2 lights = mix(slow, fast, u_p.z);
    float ribbon = folds * mix(1.0, 0.42 + 0.58*cascade, u_p.y);
    float drape = (0.42 + 0.58*frame.y) * (ribbon + 0.38*u_complexity*sheer);
    return wavePalette(0.09 + 0.55*drape + 0.39*lights.x*folds,
                       0.065 + u_p.w*(0.68*drape + 0.58*lights.x*(0.28 + 0.72*folds)), 0.18, frame);
  }
`;

const CHAMPAGNE_SPARKLE = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 flow = uv;
    flow.x += 0.10*u_p.y*sin(6.8*uv.y - theta + u_seed.x);
    float density = u_p.x * mix(0.56, 1.0, u_complexity);
    vec2 nearBubbles = waveParticle(flow, mix(0.18, 0.35, u_p.z), 4.0, cycle, theta,
                                    density, 0.23, 0.85, 3.0, u_p.w, u_p.y, 89.0);
    vec2 distant = waveParticle(flow + vec2(0.046, 0.131), mix(0.155, 0.089, u_p.z),
                                6.0, cycle, theta, density*(0.45 + 0.55*u_complexity),
                                0.18, 0.78, 3.0, 0.45*u_p.w, u_p.y, 107.0);
    float glow = waveBell((frame.y - 0.17) / 0.33);
    float iridescence = glow*(0.52 + 0.48*cos(8.0*frame.x - 0.86*sin(theta) + u_seed.x));
    float glint = u_p.w*(nearBubbles.y + 0.53*distant.y + 0.31*iridescence);
    return wavePalette(0.16 + 0.31*glow + 0.41*nearBubbles.x + 0.48*glint,
                       0.10 + 0.20*glow + 0.67*nearBubbles.x + 0.34*distant.x + 0.47*glint,
                       0.35 - 0.29*clamp(glint, 0.0, 1.0), frame);
  }
`;

const FROSTED_CRYSTAL = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 ice = waveRotate(uv + 0.026*waveOrbit(theta), 0.70);
    vec2 facets = waveParticle(ice, u_p.x, 0.0, cycle, theta,
                              0.62 + 0.33*u_complexity, 0.25, 0.8, 2.0, 0.18, 0.42, 113.0);
    vec2 shards = waveParticle(ice, 0.091, 0.0, cycle, theta,
                              u_p.y*mix(0.49, 1.0, u_complexity), 0.21, 0.52, 2.0, 0.62, 0.72, 127.0);
    vec2 p = 2.0*(frame - 0.5);
    float rim = smoothstep(0.34, 1.32, length(p));
    float pane = 0.5 + 0.5*cos(12.0*ice.x + 0.58*cos(7.1*ice.y));
    float frost = rim*u_p.z*(0.20 + 0.32*pane);
    return wavePalette(0.08 + 0.38*frost + 0.50*facets.x + 0.30*shards.x,
                       0.05 + u_p.w*(frost + 0.43*facets.x + (0.18 + 0.42*rim)*shards.x), 0.0, frame);
  }
`;

const GILDED_CONFETTI = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 flow = waveRotate(uv, -0.28);
    flow.x += 0.046*sin(6.0*flow.y + theta + u_seed.x);
    float coverage = mix(0.32, 1.04, u_p.z);
    float fan = waveBell((frame.x - 0.50 - 0.12*(frame.y - 0.5))/coverage);
    float density = u_p.x*fan*mix(0.55, 1.0, u_complexity);
    vec2 foil = waveParticle(flow, 0.164, -5.0, cycle, theta,
                             density, 0.24, 0.5, 4.0, 0.8*u_p.y, 0.95, 131.0);
    vec2 flakes = waveParticle(flow + vec2(0.067, 0.08), 0.105, -4.0, cycle, theta,
                               density*(0.28 + 0.72*u_complexity), 0.22, 0.55, 4.0, u_p.y, 0.85, 149.0);
    float spill = fan*waveBell((frame.y - 0.21)/0.46);
    float key = 0.5 + 0.5*cos(12.0*flow.x + 4.0*flow.y - theta);
    float glint = u_p.y*(foil.y + 0.74*flakes.y + 0.22*spill*key);
    float scatter = 0.17*u_complexity*spill*(0.38 + 0.62*key);
    return wavePalette(0.12 + 0.22*spill + 0.48*foil.x + 0.56*glint + scatter,
                       0.06 + u_p.w*(0.27*spill + 0.54*foil.x + 0.45*flakes.x
                       + 0.50*glint + scatter), 0.41, frame);
  }
`;

const CANDLELIGHT_VEIL = COLOR_AND_MOTION + PARTICLE_FIELD + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float cycle = waveCycle();
    float theta = TAU*cycle;
    vec2 flow = uv;
    flow.x += u_p.z*0.19*sin(4.0*uv.y - theta + u_seed.x);
    float density = u_p.x * mix(0.58, 1.0, u_complexity);
    vec2 orbs = waveParticle(flow, 0.38, 3.0, cycle, theta,
                             density, 0.25, u_p.y, 1.0, 0.27, u_p.z, 157.0);
    vec2 veil = waveParticle(flow + vec2(0.16, 0.06), 0.23, 4.0, cycle, theta,
                             density*(0.32 + 0.65*u_complexity), 0.22, u_p.y, 1.0, 0.28, u_p.z, 163.0);
    float pool = waveBell((frame.y - 0.17)/0.39);
    float incense = waveBell((frame.x - 0.64 + 0.062*cos(5.5*frame.y - theta))/0.46);
    return wavePalette(0.06 + 0.36*pool*incense + 0.54*orbs.x + 0.26*veil.x,
                       0.062 + 0.26*pool*incense + 0.66*orbs.x + 0.35*veil.x, u_p.w, frame);
  }
`;

const TERRAIN = glsl`
  float waveNoise1(float x, float seed) {
    float cell = floor(x);
    float t = fract(x);
    float blend = t*t*t*(t*(6.0*t-15.0)+10.0);
    return mix(hash12(vec2(cell, seed)), hash12(vec2(cell + 1.0, seed)), blend);
  }

  float waveRidge(float x, float seed) {
    float foothills = waveNoise1(x, seed);
    float summits = 1.0 - abs(2.0*waveNoise1(2.17*x + 4.6, seed + 7.3) - 1.0);
    float scree = waveNoise1(5.8*x + 2.9, seed + 12.0) - 0.5;
    return 0.62*foothills + 0.30*summits + (0.05 + 0.12*u_complexity)*scree;
  }

  float waveMesa(float x, float seed) {
    float bedrock = waveNoise1(x, seed);
    float plateau = smoothstep(0.33, 0.67, bedrock);
    float ledges = waveNoise1(2.9*x + 3.6, seed + 8.1);
    float talus = waveNoise1(6.2*x + 6.2, seed + 4.0);
    return (0.13 + 0.59*plateau) + 0.20*bedrock + 0.12*ledges
           + 0.10*u_complexity*(talus - 0.5)*(1.0 - plateau);
  }

  float waveSilhouette(float dy) {
    float aa = max(mix(0.7, 1.2, u_cameraSafe)*fwidth(dy),
                   0.60 / u_resolution.y);
    return 1.0 - smoothstep(-aa, aa, dy);
  }

  float waveStars(vec2 uv, float opacity) {
    float pitch = max(0.088, 11.0*wavePixel());
    vec2 p = uv / pitch;
    vec2 key = floor(p) + u_seed.zw;
    vec2 d = fract(p) - 0.5 - (hash22(key) - 0.5)*0.58;
    float size = max(mix(0.033, 0.091, hash12(key + 4.7)),
                     mix(1.2, 2.2, u_cameraSafe)*wavePixel()/pitch);
    float star = 1.0 - smoothstep(0.0, size, length(d));
    return star*clamp((opacity - hash12(key + 9.8))*5.0, 0.0, 1.0);
  }
`;

const MISTY_MOUNTAIN_RIDGES = COLOR_AND_MOTION + TERRAIN + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    float x = uv.x;
    float y = frame.y;
    float glow = waveBell((y - 0.61)/0.31) * waveBell((frame.x - 0.66)/0.66);
    float stars = waveStars(uv, 0.26 + 0.42*u_complexity) * smoothstep(0.55, 0.93, y);
    float tone = 0.17 + 0.45*u_p.w*glow + 0.32*stars;
    float energy = 0.10 + 0.53*u_p.w*glow + 0.32*stars;
    for (int layer = 0; layer < 4; ++layer) {
      float depth = float(layer);
      float offset = (0.022 + 0.018*depth) * sin(theta + 0.69*depth);
      float terrain = waveRidge((x + offset)*u_p.z*(0.91 + 0.17*depth) + 10.7*depth,
                               u_seed.x + 6.1*depth);
      float crest = 0.49 - 0.079*depth + u_p.x*(terrain - 0.35);
      float dy = y - crest;
      float ridge = waveSilhouette(dy);
      float width = 0.044 + 0.010*depth;
      float fog = waveBell((dy + 0.055)/width);
      float wind = 0.58 + 0.42*waveNoise1(x*2.7 - 0.37*cos(theta + depth), u_seed.y + depth);
      float mist = u_p.y * fog * wind;
      tone = mix(tone, 0.29 - 0.065*depth + 0.25*mist, ridge);
      energy = mix(energy, 0.33 - 0.081*depth, ridge)
             + mist*(0.11 + 0.14*u_complexity);
    }
    return wavePalette(tone, energy, 0.05, frame);
  }
`;

const MOUNTAIN_LAKE_REFLECTION = COLOR_AND_MOTION + TERRAIN + glsl`
  // The reflected scene uses the same peaks and sky at the mirrored coordinate.
  vec2 waveLakeScene(float x, float y, float waterline, float theta, vec2 view) {
    float above = y - waterline;
    vec2 moon = vec2(x - 0.24*view.x, (above - 0.32)*view.y);
    float r = length(moon);
    float core = 1.0 - smoothstep(0.043, 0.049 + wavePixel(), r);
    float aura = waveBell(r/0.19);
    float dusk = waveBell((above - 0.13)/0.25);
    vec2 color = vec2(0.15 + 0.32*dusk + 0.23*aura + 0.30*core,
                      0.083 + 0.37*dusk + 0.24*aura + 0.35*core);
    for (int layer = 0; layer < 3; ++layer) {
      float depth = float(layer);
      float land = waveRidge((x + 0.014*depth*sin(theta))* (2.20 + 0.66*depth) + 9.1*depth,
                            u_seed.x + 4.3*depth);
      float base = 0.127 - 0.046*depth;
      float dy = above - base - (0.18 - 0.027*depth)*(land - 0.46);
      float ridge = waveSilhouette(dy);
      float rim = waveBell((dy + 0.012)/0.045);
      color = mix(color, vec2(0.26 - 0.066*depth, 0.26 - 0.095*depth), ridge);
      color += u_p.w*rim*vec2(0.064, 0.083 + 0.081*u_complexity);
    }
    return color;
  }

  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float delta = frame.y - u_p.x;
    float depth = max(-delta, 0.0);
    float q = u_p.y*log(1.0 + 10.0*depth) + 2.2*uv.x;
    float ripple = sin(q + theta + 0.56*cos(3.7*uv.x - theta));
    float chop = sin(1.88*q - theta + u_seed.y);
    float cross = smoothstep(0.0, 0.048, depth);
    float shift = cross*u_p.z*(0.023*ripple + 0.015*u_complexity*chop);
    vec2 scene = waveLakeScene(uv.x + shift, u_p.x + abs(delta), u_p.x, theta, view);
    float sheen = cross*u_p.z*(0.5 + 0.5*ripple)*waveBell((uv.x - 0.24*view.x)/0.44);
    float reflection = smoothstep(0.0, 0.065, depth);
    float mist = u_p.w*waveBell(delta/(0.035 + 0.02*u_p.w))
               * (0.75 + 0.25*sin(5.0*uv.x + theta));
    float tone = scene.x*(1.0 - 0.37*reflection) + 0.22*sheen + 0.26*mist;
    float energy = scene.y*(1.0 - 0.38*reflection) + 0.20*sheen
                 + 0.18*mist + 0.060*u_complexity*cross*(0.5 + 0.5*chop);
    return wavePalette(tone, energy, 0.06, frame);
  }
`;

const AURORA_OVER_PEAKS = COLOR_AND_MOTION + TERRAIN + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    float x = uv.x;
    float y = frame.y;
    float fold = 3.7*x + 0.7*sin(1.9*x - theta + u_seed.x);
    float curtain = 0.62 + 0.087*sin(fold + theta)
                  + 0.032*u_complexity*sin(2.35*fold - theta);
    float h = y - curtain;
    float hem = waveBell(h/0.031);
    float veil = smoothstep(-0.045, 0.012, h)*waveBell(h/u_p.x);
    float pleats = 0.49 + 0.51*pow(0.5 + 0.5*cos(3.9*fold + 6.0*y - theta), 2.0);
    float strands = mix(1.0, 0.40 + 0.60*cos(7.7*fold - 3.4*y + theta), 0.33*u_complexity);
    float light = u_p.z*(0.32*hem + 0.55*veil*pleats*strands);
    float starCover = smoothstep(0.48, 0.87, y);
    float stars = starCover*(waveStars(0.60*uv, u_p.w*mix(0.62, 1.0, u_complexity))
                + 0.48*u_complexity*waveStars(uv + vec2(0.15, 0.26), u_p.w));
    float starGlow = u_p.w*starCover*waveBell((frame.x - 0.30)/0.45);
    float tone = 0.16 + 0.86*light + 0.56*stars + 0.12*starGlow;
    float energy = 0.095 + light + 0.54*stars + 0.11*starGlow;
    for (int layer = 0; layer < 3; ++layer) {
      float depth = float(layer);
      float terrain = waveRidge((x + 0.027*depth*sin(theta + depth))*u_p.y*(0.96 + 0.23*depth)
                                + 7.9*depth, u_seed.z + 5.9*depth);
      float dy = y - (0.36 - 0.088*depth) - 0.28*(terrain - 0.46);
      float ridge = waveSilhouette(dy);
      float mist = waveBell((dy + 0.018)/0.054);
      tone = mix(tone, 0.34 - 0.105*depth + 0.13*mist, ridge);
      energy = mix(energy, 0.30 - 0.10*depth + 0.076*mist, ridge);
    }
    return wavePalette(tone, energy, 0.0, frame);
  }
`;

const DAWN_CANYON_HORIZON = COLOR_AND_MOTION + TERRAIN + glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = TAU*waveCycle();
    float x = uv.x;
    float y = frame.y;
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 sunPoint = (frame - vec2(0.68, 0.55))*view;
    float r = length(sunPoint);
    float disc = 1.0 - smoothstep(0.057, 0.059 + 1.6*wavePixel(), r);
    float dawn = waveBell((y - 0.49)/0.28);
    float halo = waveBell(r/0.30);
    float air = waveBell((y - 0.53 - 0.025*sin(4.3*x + theta))/0.105);
    float tone = 0.11 + u_p.y*(0.44*dawn + 0.29*halo + 0.19*disc);
    float energy = 0.093 + u_p.y*(0.37*dawn + 0.22*halo + 0.26*disc) + 0.11*u_p.z*air;
    for (int layer = 0; layer < 4; ++layer) {
      float depth = float(layer);
      float drift = 0.024*depth*sin(theta + 1.1*depth);
      float mesa = waveMesa((x + drift)*u_p.x*(0.80 + 0.24*depth) + 12.7*depth,
                            u_seed.y + 6.2*depth);
      float dy = y - (0.40 - 0.080*depth) - (0.12 + 0.026*depth)*(mesa - 0.42);
      float rock = waveSilhouette(dy);
      float haze = u_p.z*waveBell((dy + 0.057)/(0.065 + 0.019*depth));
      float strata = 0.5 + 0.5*cos(56.0*dy + 2.1*x + depth);
      tone = mix(tone, 0.35 - 0.066*depth + 0.19*haze + 0.07*strata*u_complexity, rock);
      energy = mix(energy, 0.32 - 0.087*depth + 0.13*haze + 0.07*strata*u_complexity, rock);
      energy += 0.08*haze*(1.0 - rock)*(0.65 + 0.35*cos(2.9*x - theta));
    }
    return wavePalette(tone, energy, u_p.w, frame);
  }
`;

const OSCILLATING_LOOK = {
  version: 1,
  channels: ['O'],
  nativeRate: 0,
  nativeWinding: 0,
  nativeOsc: 1,
  breatheThreshold: 0.2,
  boilThreshold: 1.8,
  bitrateBoost: 1.2,
  defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
} as const;

export const WAVE_GRADIENTS_GLITTER_MOUNTAINS_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    ...OSCILLATING_LOOK,
    id: 101, slug: 'linear-drift-gradient', name: 'Linear Drift Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 48,
    params: [
      param('angle', 'Angle', -180, 180, 38, true, { unit: '°' }),
      param('spread', 'Spread', 0.28, 1.62, 0.86, true),
      param('wave-drift', 'Wave Drift', 0, 1, 0.54, false),
      param('warm-glow', 'Warm Glow', 0, 1, 0.44, false),
    ],
    fragmentSource: LINEAR_DRIFT,
    tags: ['gradient', 'linear', 'wash', 'minimal'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 102, slug: 'liquid-mesh-gradient', name: 'Liquid Mesh Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 46,
    params: [
      param('drift-radius', 'Drift Radius', 0, 0.24, 0.135, true),
      param('blend-softness', 'Blend Softness', 0.18, 0.62, 0.33, true),
      param('contrast', 'Contrast', 0, 1, 0.68, false),
      param('color-balance', 'Color Balance', -0.7, 0.7, 0.19, false),
    ],
    fragmentSource: LIQUID_MESH,
    tags: ['gradient', 'mesh', 'organic', 'modern'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 103, slug: 'radial-halo-gradient', name: 'Radial Halo Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 43,
    params: [
      param('center-height', 'Center Height', 0.12, 0.88, 0.62, true),
      param('radius', 'Radius', 0.19, 0.74, 0.43, true),
      param('falloff', 'Falloff', 1.15, 4.6, 2.2, false),
      param('pulse', 'Pulse', 0, 1, 0.54, false),
    ],
    fragmentSource: RADIAL_HALO,
    tags: ['gradient', 'radial', 'halo', 'prayer'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 104, slug: 'aurora-silk-gradient', name: 'Aurora Silk Gradient',
    family: 'current', composition: 'field', defaultPaletteId: 47,
    params: [
      param('tilt-angle', 'Tilt Angle', -65, 65, 20, true, { unit: '°' }),
      param('wave-count', 'Wave Count', 1, 6, 3, false, { integer: true }),
      param('ribbon-width', 'Ribbon Width', 0.035, 0.24, 0.109, true),
      param('glow', 'Glow', 0.22, 1, 0.82, false),
    ],
    fragmentSource: AURORA_SILK,
    tags: ['gradient', 'aurora', 'silk', 'ribbon'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 105, slug: 'conic-prism-gradient', name: 'Conic Prism Gradient',
    family: 'pane', composition: 'field', defaultPaletteId: 38,
    params: [
      param('sweep-spread', 'Sweep Spread', 34, 224, 128, true, { unit: '°' }),
      param('focus-offset', 'Focus Offset', -0.32, 0.32, 0.15, true),
      param('softness', 'Softness', 0.09, 0.44, 0.23, false),
      param('sheen', 'Sheen', 0, 1, 0.53, false),
    ],
    fragmentSource: CONIC_PRISM,
    tags: ['gradient', 'conic', 'prism', 'modern'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 106, slug: 'horizon-band-gradient', name: 'Horizon Band Gradient',
    family: 'haze', composition: 'horizon', defaultPaletteId: 42,
    params: [
      param('horizon-height', 'Horizon Height', 0.14, 0.74, 0.24, true),
      param('band-spread', 'Band Spread', 0.035, 0.27, 0.12, true),
      param('shimmer', 'Shimmer', 0, 1, 0.56, false),
      param('depth', 'Depth', 0.6, 7, 3.4, false),
    ],
    fragmentSource: HORIZON_BAND,
    tags: ['gradient', 'horizon', 'sunset', 'warm'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 107, slug: 'velvet-vignette-gradient', name: 'Velvet Vignette Gradient',
    family: 'haze', composition: 'field', defaultPaletteId: 39,
    params: [
      param('vignette-depth', 'Vignette Depth', 0.10, 1, 0.75, true),
      param('swell-scale', 'Swell Scale', 0.55, 1.80, 1.11, true),
      param('corner-balance', 'Corner Balance', -0.93, 0.93, -0.62, false),
      param('warmth', 'Warmth', 0, 1, 0.30, false),
    ],
    fragmentSource: VELVET_VIGNETTE,
    tags: ['gradient', 'vignette', 'stage', 'quiet'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 108, slug: 'chromatic-wave-gradient', name: 'Chromatic Wave Gradient',
    family: 'current', composition: 'field', defaultPaletteId: 48,
    params: [
      param('band-count', 'Band Count', 1, 8, 4, true, { integer: true }),
      param('wave-height', 'Wave Height', 0.017, 0.25, 0.095, true),
      param('angle', 'Angle', -85, 85, -16, false, { unit: '°' }),
      param('energy', 'Energy', 0.22, 1, 0.86, false),
    ],
    fragmentSource: CHROMATIC_WAVE,
    tags: ['gradient', 'waves', 'chromatic', 'celebration'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 109, slug: 'christmas-gold-glitter', name: 'Christmas Gold Glitter',
    family: 'material', composition: 'field', defaultPaletteId: 44,
    params: [
      param('glitter-density', 'Glitter Density', 0.22, 1, 0.83, true),
      param('twinkle-softness', 'Twinkle Softness', 0.10, 1, 0.73, false),
      param('bokeh-size', 'Bokeh Size', 0.19, 0.57, 0.34, true),
      param('warm-glow', 'Warm Glow', 0.15, 1, 0.80, false),
    ],
    fragmentSource: CHRISTMAS_GOLD,
    tags: ['christmas', 'glitter', 'bokeh', 'gold'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 110, slug: 'snowfall-lantern-bokeh', name: 'Snowfall Lantern Bokeh',
    family: 'haze', composition: 'field', defaultPaletteId: 24,
    params: [
      param('snow-density', 'Snow Density', 0.19, 1, 0.77, true),
      param('drift-angle', 'Drift Angle', -55, 55, -16, false, { unit: '°' }),
      param('bokeh-count', 'Bokeh Count', 0.19, 1, 0.72, true),
      param('haze', 'Haze', 0, 1, 0.63, false),
    ],
    fragmentSource: SNOWFALL_LANTERNS,
    tags: ['christmas', 'snow', 'bokeh', 'winter'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 111, slug: 'star-of-bethlehem-burst', name: 'Star of Bethlehem Burst',
    family: 'form', composition: 'field', defaultPaletteId: 24,
    params: [
      param('ray-count', 'Ray Count', 4, 12, 8, true, { integer: true }),
      param('star-height', 'Star Height', 0.52, 0.92, 0.88, true),
      param('sparkle-density', 'Sparkle Density', 0.16, 1, 0.73, false),
      param('halo', 'Halo', 0.15, 1, 0.77, false),
    ],
    fragmentSource: BETHLEHEM_STAR,
    tags: ['christmas', 'advent', 'star', 'sparkle'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 112, slug: 'festive-shimmer-curtain', name: 'Festive Shimmer Curtain',
    family: 'material', composition: 'columns', defaultPaletteId: 44,
    params: [
      param('strand-count', 'Strand Count', 3, 22, 11, true, { integer: true }),
      param('shimmer-depth', 'Shimmer Depth', 0, 1, 0.67, true),
      param('cascade-speed', 'Cascade Speed', 0, 1, 0.64, false),
      param('glow', 'Glow', 0.22, 1, 0.82, false),
    ],
    fragmentSource: SHIMMER_CURTAIN,
    tags: ['christmas', 'glitter', 'curtain', 'stage'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 113, slug: 'champagne-sparkle-drift', name: 'Champagne Sparkle Drift',
    family: 'current', composition: 'field', defaultPaletteId: 13,
    params: [
      param('bubble-density', 'Bubble Density', 0.22, 1, 0.81, true),
      param('rise-sway', 'Rise Sway', 0, 1, 0.58, true),
      param('size-spread', 'Size Spread', 0, 1, 0.58, false),
      param('shimmer', 'Shimmer', 0, 1, 0.62, false),
    ],
    fragmentSource: CHAMPAGNE_SPARKLE,
    tags: ['champagne', 'bokeh', 'celebration', 'gold'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 114, slug: 'frosted-crystal-glint', name: 'Frosted Crystal Glint',
    family: 'pane', composition: 'field', defaultPaletteId: 37,
    params: [
      param('facet-scale', 'Facet Scale', 0.16, 0.56, 0.30, true),
      param('glint-density', 'Glint Density', 0.20, 1, 0.78, true),
      param('frost-vignette', 'Frost Vignette', 0, 1, 0.66, false),
      param('glow', 'Glow', 0.24, 1, 0.80, false),
    ],
    fragmentSource: FROSTED_CRYSTAL,
    tags: ['christmas', 'winter', 'ice', 'crystal'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 115, slug: 'gilded-confetti-glow', name: 'Gilded Confetti Glow',
    family: 'material', composition: 'field', defaultPaletteId: 40,
    params: [
      param('flake-density', 'Flake Density', 0.23, 1, 0.82, true),
      param('tumbling-sheen', 'Tumbling Sheen', 0, 1, 0.68, true),
      param('spread', 'Spread', 0, 1, 0.63, false),
      param('glow', 'Glow', 0.24, 1, 0.81, false),
    ],
    fragmentSource: GILDED_CONFETTI,
    tags: ['christmas', 'easter', 'celebration', 'foil'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 116, slug: 'candlelight-sparkle-veil', name: 'Candlelight Sparkle Veil',
    family: 'haze', composition: 'field', defaultPaletteId: 18,
    params: [
      param('orb-count', 'Orb Count', 0.21, 1, 0.77, true),
      param('softness', 'Softness', 0.15, 1, 0.80, true),
      param('drift-width', 'Drift Width', 0, 1, 0.60, false),
      param('warmth', 'Warmth', 0, 1, 0.69, false),
    ],
    fragmentSource: CANDLELIGHT_VEIL,
    tags: ['christmas-eve', 'candlelight', 'haze', 'bokeh'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 117, slug: 'misty-mountain-ridges', name: 'Misty Mountain Ridges',
    family: 'form', composition: 'horizon', defaultPaletteId: 19,
    params: [
      param('peak-height', 'Peak Height', 0.16, 0.62, 0.37, true),
      param('fog-density', 'Fog Density', 0, 1, 0.63, true),
      param('ridge-scale', 'Ridge Scale', 1.3, 5.5, 2.65, false),
      param('sky-glow', 'Sky Glow', 0.14, 1, 0.68, false),
    ],
    fragmentSource: MISTY_MOUNTAIN_RIDGES,
    tags: ['landscape', 'mountains', 'fog', 'stars'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 118, slug: 'mountain-lake-reflection', name: 'Mountain Lake Reflection',
    family: 'form', composition: 'horizon', defaultPaletteId: 24,
    params: [
      param('waterline', 'Waterline', 0.21, 0.62, 0.37, true),
      param('ripple-scale', 'Ripple Scale', 5, 31, 15, true),
      param('shimmer', 'Shimmer', 0, 1, 0.65, false),
      param('mist', 'Mist', 0, 1, 0.55, false),
    ],
    fragmentSource: MOUNTAIN_LAKE_REFLECTION,
    tags: ['landscape', 'mountains', 'lake', 'reflection'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 119, slug: 'aurora-over-peaks', name: 'Aurora Over Peaks',
    family: 'form', composition: 'horizon', defaultPaletteId: 41,
    params: [
      param('curtain-height', 'Curtain Height', 0.07, 0.38, 0.21, true),
      param('peak-scale', 'Peak Scale', 1.1, 5.8, 2.68, true),
      param('aurora-glow', 'Aurora Glow', 0.20, 1, 0.82, false),
      param('stars', 'Stars', 0, 1, 0.59, false),
    ],
    fragmentSource: AURORA_OVER_PEAKS,
    tags: ['landscape', 'mountains', 'aurora', 'night'],
  },
  {
    ...OSCILLATING_LOOK,
    id: 120, slug: 'dawn-canyon-horizon', name: 'Dawn Canyon Horizon',
    family: 'form', composition: 'horizon', defaultPaletteId: 40,
    params: [
      param('mesa-scale', 'Mesa Scale', 1.4, 5.6, 2.55, true),
      param('horizon-glow', 'Horizon Glow', 0.18, 1, 0.77, true),
      param('haze-depth', 'Haze Depth', 0, 1, 0.66, false),
      param('warmth', 'Warmth', 0, 1, 0.55, false),
    ],
    fragmentSource: DAWN_CANYON_HORIZON,
    tags: ['landscape', 'canyon', 'dawn', 'desert'],
  },
] satisfies LookManifest[]);
