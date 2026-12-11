// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// The renderer supplies the standard uniforms and periodic noise functions.
// Canonical phase also makes the two endpoints identical in floating point.
const NATURE_GLSL = glsl`
  float naturePhase() {
    return u_speed == 0.0 ? 0.0 : TAU * fract(u_phase);
  }

  float natureWind() {
    return u_speed == 0.0 ? 0.0 : u_wind * naturePhase();
  }

  float natureRadius() {
    return u_speed == 0.0 ? 0.0 : u_R / (1.0 + 1.5 * u_R);
  }

  vec2 natureOrbit(float theta) {
    return vec2(cos(theta) - 1.0, sin(theta));
  }

  float natureBell(float x) {
    return exp(-x * x);
  }

  float naturePixel() {
    return mix(1.6, 2.8, u_cameraSafe) / min(u_resolution.x, u_resolution.y);
  }

  // Each particle comes in with the same seed. Complexity only fades in more.
  float natureLayer(float index, float minimum, float added) {
    return clamp(minimum + u_complexity * added - index, 0.0, 1.0);
  }

  // Periodic shortest displacement. Particle kernels and their slopes vanish
  // long before the half-period where the signed displacement changes sign.
  vec2 natureWrap(vec2 offset) {
    return fract(offset + 0.5) - 0.5;
  }

  float naturePuff(vec2 offset) {
    float d = dot(offset, offset);
    return exp(-d) * (1.0 - smoothstep(6.0, 9.0, d));
  }

  vec3 natureLight(vec2 frame, float light, float hue) {
    vec3 color = samplePalette(clamp(hue, 0.0, 1.0)) + vec3(0.0001);
    // Keep the middle 72% below L=0.24, including with custom palettes.
    // The wider luminance shoulder leaves space for highlights at the edges.
    float edge = smoothstep(0.36, 0.47, abs(frame.y - 0.5));
    float ceiling = mix(0.012, 0.066, edge);
    float ratio = max(light, 0.0) / ceiling;
    float luma = ceiling * ratio * inversesqrt(1.0 + ratio * ratio);
    color *= luma / luma709(color);
    float labL = linearToOklab(color).x;
    float gain = min(1.0, mix(0.239, 0.49, edge) / max(labL, 0.00001));
    return color * gain * gain * gain;
  }
`;

// 69 - Sun shafts and a shifting network of focused light beneath the surface.
const DEEP_WATER_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    float depth = 1.0 - frame.y;
    vec2 p = uv * u_p.x * vec2(1.0, 1.25);
    float swell = pfbm(p * 0.31, theta, radius, 2, 1.12, u_seed.xy);
    float bend = pnoise(p * 0.53, theta, radius, u_seed.zw);
    p += u_p.y * vec2(swell, bend) + 0.27 * radius * natureOrbit(theta);
    float a = 5.1 * p.x + 1.4 * sin(4.1 * p.y + 0.9 * bend);
    float b = 4.6 * p.y - 1.5 * sin(3.5 * p.x + u_seed.x);
    float c = 3.2 * (p.x - p.y) + 1.8 * swell;
    float focus = 0.56 * natureBell((cos(a) + 0.55 * cos(b)) / 0.28);
    float secondary = 0.46 * natureBell((cos(b) + 0.48 * cos(c)) / 0.29);
    float caustics = focus + u_complexity * secondary;
    float refraction = abs(sin(5.5 * uv.x + 1.5 * depth + 1.8 * swell));
    float shafts = exp(-3.6 * refraction) * exp(-2.6 * depth);
    float surface = natureBell(depth / 0.24);
    float light = 0.0015 + 0.008 * shafts + 0.011 * surface
                + u_p.z * (0.085 * surface + 0.017 * shafts) * caustics;
    return natureLight(frame, light, 0.43 + 0.29 * caustics + 0.12 * surface);
  }
`;

// 70 - Embers rise out of two low fire beds and cool as they spread.
const CAMPFIRE_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float wind = natureWind() / TAU;
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float smoke = pfbm(uv * vec2(2.0, 1.2), theta, natureRadius(), 2, 1.12, u_seed.xy);
    float hearth = natureBell((frame.x - 0.23) / 0.27)
                 + 0.49 * natureBell((frame.x - 0.86) / 0.20);
    float air = exp(-frame.y * 10.0) * hearth * clamp(0.74 + smoke, 0.0, 1.0);
    float embers = 0.0;
    for (int i = 0; i < 34; i++) {
      float index = float(i);
      float weight = natureLayer(index, 9.0, 25.0);
      if (weight <= 0.0) break;
      vec2 key = hash22(vec2(index + 21.0, u_seed.z));
      vec2 shape = hash22(vec2(index + 54.0, u_seed.w));
      float age = fract(key.y + wind * (1.0 + step(0.75, shape.x)));
      float envelope = sin(PI * age);
      envelope *= envelope;
      float bed = mix(0.24, 0.83, step(0.70, key.x));
      float x = bed + (key.x - 0.5) * 0.33 + (shape.x - 0.40) * age * 0.34;
      x += 0.032 * sin(5.1 * age + TAU * shape.y) * age;
      float y = -0.08 + u_p.x * mix(0.35, 0.95, shape.y) * age;
      vec2 d = (frame - vec2(x, y)) * view;
      float size = max(naturePixel(), mix(0.0035, 0.014, key.x * key.x) * u_p.y);
      float spark = naturePuff(d / (size * vec2(0.82, 1.0 + shape.x)));
      float tail = naturePuff((d + vec2(0.0, 2.1 * size)) / (size * vec2(1.2, 2.7)));
      embers += weight * envelope * envelope * (spark + 0.18 * tail);
    }
    float light = 0.001 + 0.036 * air + u_p.z * (0.024 * embers + 0.006 * (1.0 - exp(-embers)));
    return natureLight(frame, light, 0.41 + 0.44 * (1.0 - exp(-1.4 * embers)));
  }
`;

// 71 - Fog fills the folds between distinct mountain silhouettes.
const VALLEY_MIST_SOURCE = glsl`
  float valleyRidge(float x, float width, float key) {
    float a = x * width + key;
    return 0.059 * cos(a) + 0.034 * cos(a * 2.19 + key)
         + 0.016 * sin(a * 4.17 - key);
  }

  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    vec2 air = uv * vec2(1.52, 5.20);
    float fog = pfbm(air + 0.53 * radius * natureOrbit(theta), theta, radius, 2, 1.12, u_seed.xy);
    float clouds = pnoise(uv * vec2(1.3, 2.1), theta, radius, u_seed.zw);
    float sky = natureBell((frame.y - 0.39) / 0.22);
    float light = 0.0016 + sky * (0.009 + 0.005 * clouds);
    float mist = 0.0;
    float softness = max(0.008, 1.8 * fwidth(frame.y));
    for (int i = 0; i < 4; i++) {
      float layer = float(i);
      float weight = natureLayer(layer, 2.0, 2.0);
      float crest = 0.39 - 0.086 * layer
                  + valleyRidge(uv.x, u_p.x * (2.2 + 0.42 * layer), u_seed.z + 1.6 * layer);
      float under = weight * (1.0 - smoothstep(-softness, softness, frame.y - crest));
      light = mix(light, 0.003 + 0.006 / (1.0 + layer), under);
      float drift = fog * (0.07 + 0.047 * u_complexity) + 0.028 * clouds * cos(layer + uv.x);
      float ribbon = natureBell((frame.y - crest + 0.025 - drift) / (u_p.y * (0.045 + 0.009 * layer)));
      float luminous = weight * ribbon * clamp(0.66 + 1.4 * fog, 0.0, 1.0);
      mist = mist * (1.0 - 0.77 * under) + luminous / (1.0 + 0.3 * layer);
    }
    return natureLight(frame, light + u_p.z * 0.027 * mist, 0.35 + 0.35 * clamp(mist, 0.0, 1.0));
  }
`;

// 72 - Perspective-compressed foreground swells under a violet sea horizon.
const TWILIGHT_SWELL_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float wind = natureWind();
    float radius = natureRadius();
    float horizon = u_p.x;
    float depth = max(horizon - frame.y, 0.0);
    float distance = log(1.0 + 12.0 * depth);
    vec2 p = vec2(uv.x / (0.68 + depth), distance);
    float swell = pnoise(p * vec2(1.2, 0.65), theta, radius, u_seed.xy);
    float a = 9.4 * p.y + 0.85 * sin(1.9 * p.x + u_seed.x) + 2.6 * swell + wind;
    float b = 1.63 * 9.4 * p.y - 1.7 * p.x + 3.5 * swell + wind;
    float crests = natureBell((1.0 - cos(a)) / 0.32);
    float chop = natureBell((1.0 - cos(b)) / 0.43);
    float wave = 0.52 * crests + 0.31 * u_complexity * chop;
    float moonRoad = natureBell((uv.x + 0.49 + 0.32 * swell) / (0.42 + depth * 0.65));
    float water = smoothstep(0.0, 0.055, depth);
    float sea = water * ((0.008 + 0.019 * moonRoad) * wave + 0.008 * (0.5 + 0.5 * sin(a)));
    float twilight = natureBell((frame.y - horizon) / 0.077);
    float light = 0.0021 + 0.013 * twilight + u_p.y * sea;
    return natureLight(frame, light, 0.35 + 0.16 * twilight + 0.32 * moonRoad * wave);
  }
`;

// 73 - An undulating auroral edge with vertical fold lighting above it.
const NORTHERN_CURTAINS_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    float magnetic = pfbm(uv * vec2(1.4, 0.48), theta, radius, 2, 1.11, u_seed.xy);
    float curtains = 0.0;
    float fringes = 0.0;
    for (int i = 0; i < 3; i++) {
      float layer = float(i);
      float weight = natureLayer(layer, 1.0, 2.0);
      float x = uv.x * (u_p.x + 0.43 * layer) + u_seed.y + layer * 2.36;
      float sweep = 0.21 * radius * (sin(theta + layer) - sin(layer));
      float hem = 0.75 + 0.065 * layer + 0.085 * sin(x + sweep)
                + 0.036 * cos(2.25 * x - sweep) + 0.16 * magnetic;
      float height = frame.y - hem;
      float folds = 0.5 + 0.5 * cos(12.4 * x + 6.0 * magnetic + 1.6 * sin(x + sweep));
      float rays = (0.35 + 0.65 * folds * folds) * exp(-max(height, 0.0) / u_p.y);
      rays *= smoothstep(-0.042, 0.016, height);
      float hemLight = natureBell(height / 0.037);
      curtains += weight * (0.72 * rays + 0.40 * hemLight) / (1.0 + 0.72 * layer);
      fringes += weight * rays * smoothstep(0.035, 0.17, height);
    }
    float light = 0.0012 + u_p.z * (0.043 * curtains + 0.012 * fringes);
    return natureLight(frame, light, 0.38 + 0.43 * (1.0 - exp(-curtains)) + 0.095 * fringes);
  }
`;

// 74 - Three soft focal planes of drifting snow against a quiet blue field.
const SNOW_DRIFT_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float wind = natureWind() / TAU;
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float haze = pnoise(uv * vec2(0.88, 1.65), theta, natureRadius(), u_seed.xy);
    float underlight = natureBell((frame.y - 0.08 - 0.035 * haze) / 0.20);
    float flakes = 0.0;
    for (int i = 0; i < 36; i++) {
      float index = float(i);
      float weight = natureLayer(index, 10.0, 26.0);
      if (weight <= 0.0) break;
      vec2 key = hash22(vec2(index + 13.0, u_seed.w));
      vec2 shape = hash22(vec2(index + 68.0, u_seed.z));
      float plane = floor(3.0 * shape.x);
      float drift = 0.032 * u_p.x * sin(theta + TAU * shape.y);
      vec2 offset = natureWrap(frame - key + vec2(drift, (1.0 + step(1.5, plane)) * wind));
      float size = max(naturePixel(), u_p.y * (0.005 + 0.005 * plane));
      flakes += weight * naturePuff(offset * view / size) * (0.40 + 0.24 * plane);
    }
    float snowAir = 0.006 * u_complexity * smoothstep(-0.28, 0.25, haze);
    return natureLight(frame, 0.0015 + (0.009 + snowAir) * underlight + u_p.z * 0.026 * flakes,
                       0.44 + 0.38 * (1.0 - exp(-1.5 * flakes)));
  }
`;

// 75 - Lee slopes, warm crests and fine wind ripples at the foot of each dune.
const DUNE_WIND_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    float wind = pnoise(uv * vec2(1.05, 2.7), theta, radius, u_seed.xy);
    float dust = pfbm(uv * vec2(2.1, 6.0), theta, radius, 2, 1.10, u_seed.zw);
    float drift = radius * sin(theta);
    float sky = natureBell((frame.y - 0.33) / 0.17);
    float light = 0.0012 + 0.010 * sky;
    float gold = 0.0;
    float soft = max(0.009, fwidth(frame.y) * 1.7);
    for (int i = 0; i < 4; i++) {
      float layer = float(i);
      float weight = natureLayer(layer, 2.0, 2.0);
      float x = uv.x * u_p.x * (1.23 + 0.24 * layer) + u_seed.y + layer * 2.1;
      float crest = 0.35 - 0.079 * layer + 0.071 * sin(x) + 0.024 * sin(x * 2.2 + layer);
      float d = crest - frame.y;
      float dune = weight * smoothstep(-soft, soft, d);
      float lit = natureBell((d - 0.016 - 0.019 * drift) / (0.055 + 0.012 * layer));
      float slope = 0.44 + 0.56 * smoothstep(-0.70, 0.80, cos(x));
      float ripples = cos(110.0 * d + 8.0 * uv.x + 4.5 * dust + 5.8 * drift);
      float ripple = (0.5 + 0.5 * ripples) * (1.0 - smoothstep(0.8, 2.1, fwidth(110.0 * d + 8.0 * uv.x)));
      float sand = 0.0035 + u_p.y * slope * lit * (0.032 + mix(0.003, 0.022, u_complexity) * ripple);
      light = mix(light, sand, dune);
      gold = mix(gold, slope * lit, dune);
    }
    float dustBank = natureBell((frame.y - 0.12 - 0.08 * dust - 0.11 * drift) / 0.11);
    float veil = u_p.z * (0.009 * sky + 0.010 * dustBank) * clamp(0.48 + wind, 0.0, 1.0);
    return natureLight(frame, light + veil, 0.40 + 0.41 * gold);
  }
`;

// 76 - Streaks cross warm ambient light on their way down through humid air.
const SUMMER_RAIN_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float wind = natureWind() / TAU;
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float haze = pfbm(uv * vec2(1.1, 2.2), theta, natureRadius(), 2, 1.11, u_seed.xy);
    float sky = natureBell((frame.y - 0.88) / 0.26);
    float lantern = sky * (0.28 + 0.72 * natureBell((uv.x + 0.48 + 0.12 * haze) / 0.68));
    float rain = 0.0;
    for (int i = 0; i < 36; i++) {
      float index = float(i);
      float weight = natureLayer(index, 9.0, 27.0);
      if (weight <= 0.0) break;
      vec2 key = hash22(vec2(index + 8.0, u_seed.w));
      vec2 shape = hash22(vec2(index + 52.0, u_seed.z));
      float speed = mix(2.0, 3.0, step(0.67, shape.x));
      vec2 shift = vec2(0.018 * sin(theta + TAU * key.y), wind * speed);
      vec2 d = natureWrap(frame - key + shift) * view;
      d.x -= u_p.x * d.y;
      float width = max(naturePixel(), 0.0035 + 0.004 * shape.y);
      float length = u_p.y * (0.69 + 0.73 * shape.x);
      rain += weight * (0.55 + 0.45 * key.x) * naturePuff(d / vec2(width, length));
    }
    float light = 0.0016 + 0.030 * lantern * clamp(0.8 + 0.9 * haze, 0.0, 1.0);
    light += u_p.z * rain * (0.010 + 0.020 * lantern);
    return natureLight(frame, light, 0.36 + 0.33 * lantern + 0.18 * (1.0 - exp(-rain)));
  }
`;

// 77 - Broad sheet light behind cloud banks, shaped as a soft continuous swell.
const DISTANT_THUNDER_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    vec2 p = uv * u_p.x * vec2(1.2, 2.7);
    float bank = pfbm(p, theta, radius, 2, 1.13, u_seed.xy);
    float anvil = pnoise(p * 0.52 + vec2(2.5, -0.8), theta, radius, u_seed.zw);
    float deck = smoothstep(-0.22, 0.29, 0.85 * bank + 0.51 * anvil);
    float rain = smoothstep(0.21, 0.76, frame.y)
               * (1.0 - smoothstep(0.74, 1.0, frame.y));
    float under = natureBell((frame.y - 0.81 + 0.14 * anvil) / 0.22);
    float storm = natureBell((uv.x - 0.34 - 0.22 * radius * sin(theta)) / u_p.y);
    float sheet = 0.64 + 0.32 * radius * (cos(theta + u_seed.x) - cos(u_seed.x));
    float light = 0.0014 + 0.0085 * deck * under + 0.006 * rain * max(anvil, 0.0);
    light += u_p.z * 0.064 * under * storm * sheet * (0.37 + 0.63 * deck);
    return natureLight(frame, light, 0.35 + 0.31 * under * storm + 0.16 * deck);
  }
`;

// 78 - Drifting seed heads with luminous cores and soft radial filaments.
const DANDELION_AIR_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float air = pnoise(uv * vec2(1.3, 2.2), theta, radius, u_seed.xy);
    float halo = natureBell((frame.y - 0.87 + 0.058 * air) / 0.25);
    float clouds = 0.0;
    float hearts = 0.0;
    for (int i = 0; i < 25; i++) {
      float index = float(i);
      float weight = natureLayer(index, 6.0, 19.0);
      if (weight <= 0.0) break;
      vec2 key = hash22(vec2(index + 32.0, u_seed.z));
      vec2 shape = hash22(vec2(index + 71.0, u_seed.w));
      float angle = theta + TAU * shape.x;
      vec2 orbit = natureOrbit(angle) - natureOrbit(TAU * shape.x);
      vec2 center = vec2(0.06 + 0.88 * key.x, 0.17 + 0.79 * key.y);
      vec2 d = (frame - center) * view - radius * u_p.x * vec2(0.53, 0.37) * orbit;
      float size = max(1.4 * naturePixel(), u_p.y * mix(0.013, 0.037, shape.y * shape.y));
      vec2 q = d / size;
      float a = TAU * shape.y + 0.72 * radius * (sin(angle) - sin(TAU * shape.x));
      vec2 axis = vec2(cos(a), sin(a));
      vec2 tangent = vec2(-axis.y, axis.x);
      q = vec2(dot(q, axis), dot(q, tangent));
      float filaments = naturePuff(q * vec2(0.82, 2.4))
                      + 0.60 * naturePuff(vec2(q.x + q.y, q.x - q.y) * vec2(0.7, 1.4));
      clouds += weight * (0.29 * naturePuff(q * 0.61) + 0.55 * filaments);
      hearts += weight * naturePuff(q * 2.35);
    }
    float pollen = u_complexity * 0.005 * halo * smoothstep(-0.24, 0.35, air);
    float light = 0.0016 + 0.010 * halo * clamp(0.72 + air, 0.0, 1.0)
                + u_p.z * (0.015 * clouds + 0.021 * hearts + pollen);
    return natureLight(frame, light, 0.40 + 0.36 * (1.0 - exp(-clouds - hearts)));
  }
`;

// 79 - Out-of-focus foliage opens irregular pockets of backlit canopy light.
const CANOPY_BOKEH_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    vec2 p = uv * vec2(2.6, 2.2);
    float leaves = pfbm(p, theta, radius, 2, 1.11, u_seed.xy);
    float crown = smoothstep(0.43, 0.96, frame.y);
    float light = 0.0;
    float rims = 0.0;
    for (int i = 0; i < 20; i++) {
      float index = float(i);
      float weight = natureLayer(index, 5.0, 15.0);
      if (weight <= 0.0) break;
      vec2 key = hash22(vec2(index + 6.0, u_seed.z));
      vec2 shape = hash22(vec2(index + 39.0, u_seed.w));
      float angle = theta + TAU * shape.x;
      vec2 sway = radius * 0.13 * (natureOrbit(angle) - natureOrbit(TAU * shape.x));
      vec2 position = vec2(key.x, 0.50 + 0.53 * key.y);
      vec2 d = (frame - position) * view - sway;
      float size = u_p.x * mix(0.033, 0.159, shape.y * shape.y);
      float r = length(d * vec2(0.93, 1.15)) / size;
      float disc = 1.0 - smoothstep(0.47, 1.38, r);
      light += weight * disc * (0.42 + 0.58 * shape.x);
      rims += weight * natureBell((r - 0.84) / 0.23) * (1.0 - smoothstep(1.0, 1.5, r));
    }
    float opening = clamp(0.53 + 1.43 * leaves, 0.09, 1.0);
    float filtered = light * opening;
    float glow = 0.0015 + 0.016 * crown * opening
               + u_p.y * (0.040 * filtered + u_p.z * 0.006 * rims * opening);
    return natureLight(frame, glow, 0.38 + 0.45 * (1.0 - exp(-filtered)));
  }
`;

// 80 - Anisotropic ice facets, with soft refraction across their beveled seams.
const GLACIAL_PRISM_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    vec2 p = uv * u_p.x;
    float relief = pnoise(p * 0.82, theta, radius, u_seed.xy);
    float fracture = pnoise(p * 1.75, theta, radius, u_seed.zw);
    p += u_p.y * vec2(relief, 0.58 * fracture);
    float a = 5.5 * dot(p, vec2(0.96, 0.28)) + u_seed.x;
    float b = 6.4 * dot(p, vec2(-0.31, 0.95)) + u_seed.y;
    float c = a + b + 0.85 * fracture;
    float bevel = natureBell(sin(a) / 0.19) + 0.66 * natureBell(sin(b) / 0.20);
    bevel += u_complexity * 0.59 * natureBell(sin(c) / 0.24);
    float planes = (0.5 + 0.5 * cos(a + 0.37 * cos(b))) * (0.54 + 0.46 * cos(b));
    float splinters = 0.5 + 0.5 * cos(2.3 * c + 2.1 * relief);
    float halo = natureBell((frame.y - 0.92 + 0.07 * relief) / 0.23);
    float glaze = (0.18 + 0.82 * halo) * (0.31 + 0.69 * natureBell((uv.x - 0.3 - uv.y * 0.64) / 0.86));
    float facets = 0.022 * planes + 0.013 * u_complexity * splinters * planes;
    float light = 0.0016 + glaze * (facets + u_p.z * 0.036 * bevel);
    return natureLight(frame, light, 0.35 + 0.25 * planes + 0.24 * clamp(bevel, 0.0, 1.0));
  }
`;

// 81 - A widening channel with long bands of light broken into moving wakes.
const RIVER_REFLECTIONS_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    float wind = natureWind();
    float depth = max(0.78 - frame.y, 0.0);
    float s = log(1.0 + 6.0 * depth);
    float bank = 0.52 + 0.17 * sin(0.92 + 5.0 * frame.y) - 0.12 * depth;
    float width = u_p.x * (0.16 + 1.12 * depth);
    float channel = (frame.x - bank) / width;
    float edge = 1.0 - smoothstep(0.64, 1.04, abs(channel));
    float water = edge * smoothstep(0.00, 0.12, depth);
    vec2 p = vec2(uv.x * 2.1, s * 2.0);
    float eddies = pfbm(p, theta, radius, 2, 1.12, u_seed.xy);
    float reflection = natureBell((channel + 0.21 + 0.53 * eddies) / 0.37);
    float bands = 0.5 + 0.5 * cos(17.2 * s + 4.4 * eddies + 0.37 * channel + wind);
    float detail = 0.5 + 0.5 * cos(32.3 * s - 3.5 * channel - 4.2 * eddies + wind);
    float runs = bands * bands + u_complexity * 0.38 * detail * bands;
    float canopy = natureBell((frame.y - 0.71) / 0.11);
    float light = 0.0013 + 0.005 * canopy + water * (0.005 + 0.009 * edge + u_p.y * 0.055 * reflection * runs);
    return natureLight(frame, light, 0.36 + 0.42 * reflection * water);
  }
`;

// 82 - High, stretched filaments peel away from an illuminated cirrus band.
const CIRRUS_HORIZON_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    float height = frame.y - u_p.x;
    float shear = uv.x + 1.45 * height;
    vec2 p = vec2(0.75 * shear, 11.2 * height - 0.42 * uv.x);
    p += 0.61 * radius * natureOrbit(theta);
    float ribbon = pnoise(p * 0.68, theta, radius, u_seed.xy);
    float wisps = pfbm(p + vec2(0.1, 2.8 * ribbon), theta, radius, 2, 1.09, u_seed.zw);
    float bank = natureBell((height - 0.11 * ribbon) / u_p.y);
    float strands = smoothstep(-0.15, 0.36, wisps + 0.74 * ribbon);
    float fringe = natureBell((height - 0.116 - 0.14 * ribbon) / (u_p.y * 0.45));
    float hairs = smoothstep(-0.05, 0.27, wisps - 0.26 * ribbon);
    float warmLine = natureBell((frame.y - 0.14) / 0.11);
    float light = 0.0014 + 0.009 * warmLine
                + u_p.z * (0.042 * bank * strands + 0.039 * u_complexity * fringe * hairs);
    return natureLight(frame, light, 0.39 + 0.34 * strands * bank + 0.21 * warmLine);
  }
`;

// 83 - Overlapping circular wavefronts catch light over a rocky tide pool.
const TIDE_POOL_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float wind = natureWind();
    float radius = natureRadius();
    vec2 view = u_resolution / min(u_resolution.x, u_resolution.y);
    float rock = pfbm(uv * 2.3, theta, radius, 2, 1.12, u_seed.xy);
    float wakes = 0.0;
    float shallow = 0.0;
    for (int i = 0; i < 4; i++) {
      float layer = float(i);
      float weight = natureLayer(layer, 1.0, 3.0);
      vec2 key = hash22(vec2(layer + 33.0, u_seed.z));
      vec2 point = vec2((layer + 0.52) / 4.0, mix(0.07, 0.30, key.y));
      vec2 d = (frame - point) * view * vec2(0.77, 1.08);
      float r = length(d);
      float a = u_p.x * r + 1.1 * rock - wind + TAU * key.x;
      float wave = 0.5 + 0.5 * cos(a);
      float sheen = wave * wave * wave;
      float broad = natureBell(r / u_p.y) * smoothstep(0.008, 0.10, r);
      wakes += weight * broad * sheen;
      shallow += weight * broad;
    }
    float stone = smoothstep(-0.09, 0.29, rock + 0.14 * cos(7.2 * uv.x + 4.4 * uv.y));
    float water = 0.11 + 0.89 * (1.0 - exp(-0.76 * shallow));
    float light = 0.0015 + 0.010 * water * stone + u_p.z * 0.056 * water * wakes;
    return natureLight(frame, light, 0.40 + 0.42 * (1.0 - exp(-wakes)));
  }
`;

// 84 - Charcoal plates with glowing fractures and a low convection haze.
const VOLCANIC_HEARTH_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 frame) {
    float theta = naturePhase();
    float radius = natureRadius();
    vec2 p = uv * u_p.x * vec2(1.0, 1.35);
    float stone = pfbm(p, theta, radius * 0.37, 2, 1.10, u_seed.xy);
    float heat = pnoise(p * vec2(0.49, 1.4), theta, radius, u_seed.zw);
    float a = 5.8 * p.x + 3.6 * p.y + 6.8 * stone;
    float b = 2.5 * p.x - 8.2 * p.y + 3.1 * heat + 4.0 * stone;
    float mainCrack = natureBell(sin(a) / 0.16) * smoothstep(-0.18, 0.39, heat + 0.52 * cos(b));
    float forks = natureBell(sin(b) / 0.19) * smoothstep(0.05, 0.77, cos(a));
    float fissures = 0.77 * mainCrack + 0.49 * u_complexity * forks;
    float bottom = exp(-frame.y * 7.6);
    float convection = natureBell((frame.y - 0.12 - 0.11 * heat) / 0.19);
    float light = 0.0013 + bottom * (0.011 + 0.011 * clamp(0.55 + stone, 0.0, 1.0));
    light += u_p.y * bottom * 0.091 * fissures + u_p.z * 0.012 * convection * clamp(0.52 + heat, 0.0, 1.0);
    return natureLight(frame, light, 0.39 + 0.46 * clamp(fissures + 0.24 * bottom, 0.0, 1.0));
  }
`;

type NatureStudy = Pick<LookManifest,
  'id' | 'slug' | 'name' | 'family' | 'composition' | 'defaultPaletteId' | 'params' | 'tags'
> & {
  readonly source: string;
  readonly rate: number;
  readonly winding?: number;
};

function natureLook({ source, rate, winding = 0, ...study }: NatureStudy): LookManifest {
  return {
    ...study,
    version: 1,
    channels: winding > 0 ? ['E', 'W'] : ['E'],
    nativeRate: rate,
    nativeWinding: winding,
    nativeOsc: 0,
    breatheThreshold: 0.025,
    boilThreshold: 2.4,
    bitrateBoost: 1.2,
    defaultFinishId: 0,
    fragmentSource: NATURE_GLSL + source,
    provenance: BEAM_SHADER_PROVENANCE,
  };
}

/** IDs 69–84 are permanent. Array position is not serialized. */
export const WAVE_ELEMENTS_NATURE_LOOKS: readonly LookManifest[] = Object.freeze([
  natureLook({
    id: 69, slug: 'deep-water-caustics', name: 'Deepwater Sun', family: 'current',
    composition: 'field', defaultPaletteId: 43, rate: 0.11,
    params: [
      param('scale', 'Caustic scale', 0.8, 2.3, 1.43, true),
      param('bend', 'Water distortion', 0.14, 0.62, 0.40, true),
      param('light', 'Focused light', 0.45, 1.25, 0.94, false),
    ],
    source: DEEP_WATER_SOURCE, tags: ['water', 'underwater', 'caustics', 'sunlight'],
  }),
  natureLook({
    id: 70, slug: 'campfire-embers', name: 'Campfire Embers', family: 'haze',
    composition: 'field', defaultPaletteId: 40, rate: 0.08, winding: 1,
    params: [
      param('rise', 'Ember lift', 0.75, 1.28, 0.99, true),
      param('size', 'Spark softness', 0.65, 1.45, 1.06, true),
      param('light', 'Ember light', 0.45, 1.25, 0.97, false),
    ],
    source: CAMPFIRE_SOURCE, tags: ['fire', 'embers', 'smoke', 'warm'],
  }),
  natureLook({
    id: 71, slug: 'rolling-valley-mist', name: 'Valley Mist', family: 'haze',
    composition: 'horizon', defaultPaletteId: 28, rate: 0.11,
    params: [
      param('ridges', 'Ridge scale', 0.68, 1.65, 1.04, true),
      param('depth', 'Mist depth', 0.56, 1.42, 0.95, true),
      param('light', 'Mist light', 0.38, 1.25, 0.88, false),
    ],
    source: VALLEY_MIST_SOURCE, tags: ['mountains', 'valley', 'fog', 'landscape'],
  }),
  natureLook({
    id: 72, slug: 'twilight-ocean-swell', name: 'Twilight Swell', family: 'current',
    composition: 'horizon', defaultPaletteId: 3, rate: 0.067, winding: 0.75,
    params: [
      param('horizon', 'Sea horizon', 0.40, 0.66, 0.51, true),
      param('light', 'Swell light', 0.45, 1.25, 0.96, true),
    ],
    source: TWILIGHT_SWELL_SOURCE, tags: ['ocean', 'waves', 'twilight', 'horizon'],
  }),
  natureLook({
    id: 73, slug: 'northern-curtains', name: 'Northern Curtains', family: 'current',
    composition: 'horizon', defaultPaletteId: 41, rate: 0.12,
    params: [
      param('folds', 'Curtain scale', 1.08, 3.05, 1.82, true),
      param('falloff', 'Curtain height', 0.054, 0.20, 0.113, true),
      param('light', 'Aurora light', 0.42, 1.25, 0.93, false),
    ],
    source: NORTHERN_CURTAINS_SOURCE, tags: ['aurora', 'ribbons', 'night', 'sky'],
  }),
  natureLook({
    id: 74, slug: 'gentle-snowfall', name: 'Gentle Snowfall', family: 'haze',
    composition: 'field', defaultPaletteId: 22, rate: 0.075, winding: 0.65,
    params: [
      param('drift', 'Crosswind', 0.38, 1.48, 0.88, true),
      param('size', 'Flake softness', 0.76, 1.48, 1.09, true),
      param('light', 'Snow light', 0.42, 1.25, 0.95, false),
    ],
    source: SNOW_DRIFT_SOURCE, tags: ['snow', 'winter', 'drift', 'particles'],
  }),
  natureLook({
    id: 75, slug: 'wind-carved-dunes', name: 'Wind-Carved Dunes', family: 'material',
    composition: 'horizon', defaultPaletteId: 44, rate: 0.105,
    params: [
      param('scale', 'Dune spacing', 0.68, 1.83, 1.07, true),
      param('light', 'Sand light', 0.46, 1.26, 0.98, true),
      param('dust', 'Windblown dust', 0.25, 1.27, 0.81, false),
    ],
    source: DUNE_WIND_SOURCE, tags: ['sand', 'desert', 'dunes', 'ripples'],
  }),
  natureLook({
    id: 76, slug: 'summer-rainfall', name: 'Summer Rainfall', family: 'current',
    composition: 'field', defaultPaletteId: 24, rate: 0.083, winding: 0.65,
    params: [
      param('slant', 'Rain slant', -0.32, 0.42, 0.18, true),
      param('length', 'Streak length', 0.027, 0.090, 0.056, true),
      param('light', 'Rain light', 0.42, 1.25, 0.99, false),
    ],
    source: SUMMER_RAIN_SOURCE, tags: ['rain', 'summer', 'streaks', 'warm'],
  }),
  natureLook({
    id: 77, slug: 'distant-thunder', name: 'Distant Thunder', family: 'haze',
    composition: 'horizon', defaultPaletteId: 46, rate: 0.077,
    params: [
      param('clouds', 'Cloud scale', 0.72, 1.8, 1.06, true),
      param('spread', 'Glow spread', 0.39, 1.20, 0.76, true),
      param('light', 'Sheet glow', 0.42, 1.12, 0.90, false),
    ],
    source: DISTANT_THUNDER_SOURCE, tags: ['storm', 'clouds', 'midnight', 'sheet-glow'],
  }),
  natureLook({
    id: 78, slug: 'dandelion-air', name: 'Dandelion Air', family: 'haze',
    composition: 'field', defaultPaletteId: 21, rate: 0.10,
    params: [
      param('drift', 'Seed drift', 0.24, 0.83, 0.55, true),
      param('size', 'Seed head size', 0.68, 1.38, 1.02, true),
      param('light', 'Pollen light', 0.40, 1.24, 0.92, false),
    ],
    source: DANDELION_AIR_SOURCE, tags: ['dandelion', 'pollen', 'motes', 'meadow'],
  }),
  natureLook({
    id: 79, slug: 'sunlit-canopy-bokeh', name: 'Canopy Bokeh', family: 'haze',
    composition: 'field', defaultPaletteId: 14, rate: 0.10,
    params: [
      param('size', 'Bokeh scale', 0.66, 1.39, 0.98, true),
      param('light', 'Canopy light', 0.42, 1.25, 0.93, true),
      param('rims', 'Bokeh rims', 0.18, 1.25, 0.70, false),
    ],
    source: CANOPY_BOKEH_SOURCE, tags: ['forest', 'canopy', 'bokeh', 'sunlight'],
  }),
  natureLook({
    id: 80, slug: 'glacial-prism', name: 'Glacial Prism', family: 'pane',
    composition: 'field', defaultPaletteId: 19, rate: 0.085,
    params: [
      param('scale', 'Crystal scale', 1.0, 2.6, 1.63, true),
      param('relief', 'Refraction', 0.14, 0.57, 0.31, true),
      param('light', 'Crystal light', 0.43, 1.25, 0.94, false),
    ],
    source: GLACIAL_PRISM_SOURCE, tags: ['ice', 'crystal', 'refraction', 'glacier'],
  }),
  natureLook({
    id: 81, slug: 'slow-river-reflections', name: 'River Reflections', family: 'current',
    composition: 'horizon', defaultPaletteId: 8, rate: 0.082, winding: 0.65,
    params: [
      param('width', 'Channel width', 0.28, 0.59, 0.43, true),
      param('light', 'Reflection light', 0.42, 1.25, 0.92, true),
    ],
    source: RIVER_REFLECTIONS_SOURCE, tags: ['river', 'reflections', 'water', 'current'],
  }),
  natureLook({
    id: 82, slug: 'cirrus-horizon', name: 'Cirrus Horizon', family: 'haze',
    composition: 'horizon', defaultPaletteId: 15, rate: 0.11,
    params: [
      param('height', 'Cloud height', 0.66, 0.87, 0.76, true),
      param('width', 'Cloud layer depth', 0.074, 0.20, 0.127, true),
      param('light', 'Cirrus light', 0.42, 1.25, 0.93, false),
    ],
    source: CIRRUS_HORIZON_SOURCE, tags: ['cirrus', 'clouds', 'sky', 'horizon'],
  }),
  natureLook({
    id: 83, slug: 'tide-pool-ripples', name: 'Tide Pool Ripples', family: 'current',
    composition: 'field', defaultPaletteId: 47, rate: 0.092, winding: 0.65,
    params: [
      param('spacing', 'Ring scale', 19.0, 38.0, 27.0, true),
      param('reach', 'Ripple reach', 0.27, 0.68, 0.46, true),
      param('light', 'Pool light', 0.44, 1.25, 0.92, false),
    ],
    source: TIDE_POOL_SOURCE, tags: ['tide-pool', 'ripples', 'water', 'coast'],
  }),
  natureLook({
    id: 84, slug: 'volcanic-hearth', name: 'Volcanic Hearth', family: 'material',
    composition: 'horizon', defaultPaletteId: 45, rate: 0.084,
    params: [
      param('scale', 'Fissure scale', 0.80, 2.02, 1.32, true),
      param('light', 'Fissure light', 0.42, 1.24, 0.94, true),
      param('haze', 'Heat haze', 0.20, 1.26, 0.80, false),
    ],
    source: VOLCANIC_HEARTH_SOURCE, tags: ['volcanic', 'lava', 'fire', 'stone'],
  }),
]);
