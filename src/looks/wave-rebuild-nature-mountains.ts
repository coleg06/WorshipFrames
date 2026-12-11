// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/**
 * Shared photorealistic landscape, water, sky, and aurora GLSL library.
 *
 * Design pillars:
 *  - Zero cartoon cutouts: analytical-derivative hybrid-ridged alpine FBM,
 *    sculpted flat-topped sandstone mesas & steep canyons, organic boreal
 *    timberlines, and perspective analytical-normal water reflections.
 *  - Full-bleed multi-color twilight & polar atmosphere using all four palette
 *    stops u_pal[0..3] via perceptual OKLab mixing and exponential aerial fog.
 *  - Tall, shimmering, vertically-striated multi-hue aurora curtains.
 *  - Chromaticity-preserving luminance shoulder for effortless white-lyric
 *    readability (>= 4.5:1 contrast, <= 0.22 mean luma) across 16:9, 32:9,
 *    9:16, default palettes, and Silver.
 *  - Strictly periodic seamless motion via spatially-tiled gradient FBM
 *    (natTileFbm / natTileFbmD) + circular-orbit evolution (natOrbNoise)
 *    with constant frame-to-frame velocity and exact speed = 0 freeze.
 */
const NAT_LIB = glsl`
  float natHash1(int x, int s) {
    return float(wfHash4(ivec4(x, s, 37, 97)) >> 8) / 16777216.0;
  }

  float natHash2(ivec2 c, int s) {
    return float(wfHash4(ivec4(c.x, c.y, s, 71)) >> 8) / 16777216.0;
  }

  vec2 natGrad2(ivec2 c, int s) {
    uint h = wfHash4(ivec4(c.x, c.y, s, 131));
    float a = float(h & 65535u) * (TAU / 65536.0);
    return vec2(cos(a), sin(a));
  }

  // Fast 1D quintic gradient noise returning vec2(value, dValue/dx).
  vec2 natNoise1D(float x, int s) {
    int i = int(floor(x));
    float f = fract(x);
    float u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
    float g0 = natHash1(i, s) * 2.0 - 1.0;
    float g1 = natHash1(i + 1, s) * 2.0 - 1.0;
    float a = g0 * f;
    float b = g1 * (f - 1.0);
    float val = a + u * (b - a);
    float dval = g0 + u * (g1 - g0) + du * (b - a);
    return vec2(val, dval) * 1.45;
  }

  float natGradNoise(vec2 p, int s) {
    ivec2 i = ivec2(floor(p));
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(natGrad2(i + ivec2(0, 0), s), f - vec2(0.0, 0.0));
    float b = dot(natGrad2(i + ivec2(1, 0), s), f - vec2(1.0, 0.0));
    float c = dot(natGrad2(i + ivec2(0, 1), s), f - vec2(0.0, 1.0));
    float d = dot(natGrad2(i + ivec2(1, 1), s), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Fast periodic circular-orbit 2D evolution noise (anchored at theta = 0, exact speed = 0 freeze).
  float natOrbNoise(vec2 p, float rMul, int s) {
    vec2 orbit = (u_R * rMul) * vec2(cos(u_theta) - 1.0, sin(u_theta));
    return natGradNoise(p + orbit, s);
  }

  ivec2 natWrap(ivec2 c, ivec2 per) {
    ivec2 m = c % per;
    return m + ivec2(lessThan(m, ivec2(0))) * per;
  }

  // Analytical-derivative spatially tiled gradient noise: vec3(val, dVal/dx, dVal/dy).
  vec3 natTileNoiseD(vec2 p, ivec2 per, int s) {
    ivec2 i = ivec2(floor(p));
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
    vec2 g00 = natGrad2(natWrap(i, per), s);
    vec2 g10 = natGrad2(natWrap(i + ivec2(1, 0), per), s);
    vec2 g01 = natGrad2(natWrap(i + ivec2(0, 1), per), s);
    vec2 g11 = natGrad2(natWrap(i + ivec2(1, 1), per), s);
    float a = dot(g00, f);
    float b = dot(g10, f - vec2(1.0, 0.0));
    float c = dot(g01, f - vec2(0.0, 1.0));
    float d = dot(g11, f - vec2(1.0, 1.0));
    float k1 = b - a;
    float k2 = c - a;
    float k3 = a - b - c + d;
    float val = a + k1 * u.x + k2 * u.y + k3 * u.x * u.y;
    vec2 grad = g00 + (g10 - g00) * u.x + (g01 - g00) * u.y
              + (g00 - g10 - g01 + g11) * (u.x * u.y)
              + du * vec2(k1 + k3 * u.y, k2 + k3 * u.x);
    return vec3(val, grad);
  }

  float natTileFbm(vec2 p, ivec2 basePer, vec2 driftCycles, int octs, int s) {
    float sum = 0.0;
    float amp = 0.54;
    float freq = 1.0;
    float persist = mix(0.40, 0.56, u_complexity);
    vec2 flow = driftCycles * vec2(basePer) * (u_phase * u_wind);
    for (int i = 0; i < 4; i++) {
      if (i >= octs) break;
      ivec2 per = basePer * int(freq);
      vec2 q = p * freq + flow * freq + vec2(float(i) * 1.73, float(i) * 2.41);
      sum += amp * natTileNoiseD(q, per, s + i * 19).x;
      freq *= 2.0;
      amp *= persist;
    }
    return sum;
  }

  vec3 natTileFbmD(vec2 p, ivec2 basePer, vec2 driftCycles, int octs, int s) {
    vec3 sum = vec3(0.0);
    float amp = 0.54;
    float freq = 1.0;
    float persist = mix(0.40, 0.56, u_complexity);
    vec2 flow = driftCycles * vec2(basePer) * (u_phase * u_wind);
    for (int i = 0; i < 4; i++) {
      if (i >= octs) break;
      ivec2 per = basePer * int(freq);
      vec2 q = p * freq + flow * freq + vec2(float(i) * 1.73, float(i) * 2.41);
      vec3 nd = natTileNoiseD(q, per, s + i * 19);
      sum.x += amp * nd.x;
      sum.yz += amp * freq * nd.yz;
      freq *= 2.0;
      amp *= persist;
    }
    return sum;
  }

  float natFbm(vec2 p, int octs, int s) {
    const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);
    float sum = 0.0;
    float amp = 0.52;
    float persist = mix(0.42, 0.56, u_complexity);
    for (int i = 0; i < 4; i++) {
      if (i >= octs) break;
      sum += amp * natGradNoise(p, s + i * 23);
      p = ROT * p * 2.03 + vec2(13.7, 7.9);
      amp *= persist;
    }
    return sum;
  }

  // Sweeping geological alpine mountain profile returning vec2(height [0..1], crestSlope).
  // Broad majestic massif envelope + smooth rounded ridged detail (ZERO sawtooth!).
  vec2 natAlpineRidgeD(float x, float detail, int s) {
    vec2 m1 = natNoise1D(x * 0.52 + 2.3, s);
    float macro = 0.5 + 0.5 * m1.x;
    float sum = macro * 0.54;
    float dsum = m1.y * 0.52 * 0.27;
    float amp = 0.36;
    float freq = 1.22;
    float weight = clamp(0.45 + macro * 0.85, 0.35, 1.0);
    float total = 0.54;
    float rough = mix(0.36, 0.52, detail);
    for (int i = 0; i < 4; i++) {
      vec2 nd = natNoise1D(x * freq + float(i) * 7.13, s + (i + 1) * 31);
      float root = sqrt(nd.x * nd.x + 0.032);
      float base = 1.0 - root;
      float r = base * base;
      float dr = -2.0 * base * (nd.x / root) * nd.y * freq;
      sum += r * weight * amp;
      dsum += dr * weight * amp;
      total += amp;
      weight = clamp(0.35 + r * 0.95, 0.25, 1.0);
      freq *= 2.08;
      amp *= rough;
    }
    float invT = 1.0 / max(total, 0.001);
    return vec2(clamp(sum * invT, 0.0, 1.0), dsum * invT);
  }

  // Authentic Monument Valley / Grand Canyon flat-topped sandstone mesa & steep cliff profile.
  vec2 natMesaProfileD(float x, float terraces, float detail, int s) {
    vec2 n1 = natNoise1D(x * 0.68 + 1.9, s);
    vec2 n2 = natNoise1D(x * 1.48 + 6.4, s + 29);
    float raw = clamp(0.5 + 0.42 * n1.x + 0.22 * n2.x, 0.0, 1.0);
    float dRaw = 0.42 * 0.68 * n1.y + 0.22 * 1.48 * n2.y;
    // Sculpt unmistakable flat-topped horizontal mesas with steep bevelled canyon cliff drops
    float k = max(terraces * 0.32, 2.5);
    float scaled = raw * k;
    float fl = floor(scaled);
    float fr = fract(scaled);
    float steepWall = smoothstep(0.10, 0.28, fr);
    float stepped = (fl + steepWall) / k;
    float plateau = mix(raw, stepped, 0.88);
    // Crisp rocky cliff-edge weathering without turning plateaus back into hills
    vec2 rock = natNoise1D(x * 4.4 + 11.7, s + 197);
    vec2 fine = natNoise1D(x * 9.5 + 4.2, s + 251);
    float edgeMask = smoothstep(0.08, 0.22, fr) * (1.0 - smoothstep(0.24, 0.42, fr));
    float h = clamp(plateau + rock.x * (0.014 + 0.032 * edgeMask) * (0.6 + 0.6 * detail) + fine.x * 0.010 * detail, 0.0, 1.0);
    return vec2(h, dRaw + rock.y * 0.16);
  }

  // Crisp multi-magnitude night sky starfield.
  float natStars(vec2 uv, float density, float twinklePhase) {
    float acc = 0.0;
    float scale1 = mix(22.0, 38.0, u_complexity);
    vec2 g1 = uv * scale1 + u_seed.xy * 1.7;
    ivec2 id1 = ivec2(floor(g1));
    vec2 f1 = fract(g1) - 0.5;
    float r1 = natHash2(id1, 401);
    float thresh1 = mix(0.995, 0.860, clamp(density, 0.0, 1.0));
    if (r1 > thresh1) {
      vec2 ofs = (vec2(natHash2(id1, 409), natHash2(id1, 419)) - 0.5) * 0.56;
      float d = length(f1 - ofs);
      float sz = mix(0.075, 0.165, fract(r1 * 73.1));
      float core = exp(-(d * d) / max(sz * sz * 0.28, 0.0008));
      float halo = exp(-d * 9.0) * 0.34;
      float tw = 0.72 + 0.28 * cos(twinklePhase + r1 * TAU * 7.0);
      float br = smoothstep(thresh1, 1.0, r1);
      acc += (core + halo) * tw * (0.45 + 0.55 * br);
    }
    vec2 g2 = uv * (scale1 * 1.85) + u_seed.zw * 2.3 + vec2(17.3, 9.1);
    ivec2 id2 = ivec2(floor(g2));
    vec2 f2 = fract(g2) - 0.5;
    float r2 = natHash2(id2, 463);
    float thresh2 = mix(0.997, 0.890, clamp(density, 0.0, 1.0));
    if (r2 > thresh2) {
      vec2 ofs = (vec2(natHash2(id2, 479), natHash2(id2, 487)) - 0.5) * 0.56;
      float d = length(f2 - ofs);
      float core = exp(-(d * d) / 0.0038);
      float tw = 0.76 + 0.24 * sin(twinklePhase + r2 * TAU * 11.0);
      acc += core * tw * 0.70 * smoothstep(thresh2, 1.0, r2);
    }
    return acc;
  }

  vec3 natMixLab(vec3 a, vec3 b, float t) {
    vec3 la = linearToOklab(max(a, vec3(0.0)));
    vec3 lb = linearToOklab(max(b, vec3(0.0)));
    return max(vec3(0.0), oklabToLinear(mix(la, lb, clamp(t, 0.0, 1.0))));
  }

  vec3 natLiftStop(vec3 stop, float targetL, float chromaGain) {
    vec3 lab = linearToOklab(max(stop, vec3(0.0)));
    float l = mix(lab.x, targetL, 0.65);
    vec2 ab = lab.yz * chromaGain;
    float c = length(ab);
    if (c > 0.24) ab *= 0.24 / c;
    return max(vec3(0.0), oklabToLinear(vec3(clamp(l, 0.08, 0.82), ab)));
  }

  vec3 natFinish(vec3 col, float knee, float ceilY) {
    col = max(col, vec3(0.0));
    float y = luma709(col);
    if (y > knee && y > 1e-6) {
      float span = max(ceilY - knee, 0.01);
      float yOut = knee + span * (1.0 - exp(-(y - knee) / span));
      col *= yOut / y;
    }
    float peak = max(col.r, max(col.g, col.b));
    if (peak > 0.78) {
      float pOut = 0.78 + 0.14 * (1.0 - exp(-(peak - 0.78) / 0.14));
      col *= pOut / peak;
    }
    return max(col, vec3(0.0));
  }

  // 4-stop lush twilight sky gradient with sculpted backlit drifting clouds.
  // Uses compact periodic tiles (basePer 4x4) spanning most of the viewport so
  // frame-to-frame motion velocity stays uniform across the entire loop seam.
  vec3 natTwilightSky(
    vec2 uv,
    float skyY,
    vec2 sunPos,
    float glowStrength,
    float cloudAmount,
    vec3 cZenith,
    vec3 cMidSky,
    vec3 cHorizon,
    vec3 cGlow,
    int seedOffset
  ) {
    float h = clamp(skyY, 0.0, 1.0);
    vec3 sky = natMixLab(cHorizon, cMidSky, smoothstep(0.0, 0.42, h));
    sky = natMixLab(sky, cZenith, smoothstep(0.30, 0.94, h));

    vec2 dSun = vec2((uv.x - sunPos.x) * 0.60, (h - sunPos.y) * 1.75);
    float sunHalo = exp(-dot(dSun, dSun) * 2.6);
    float sunCore = exp(-dot(dSun, dSun) * 15.0);
    float bandGlow = exp(-abs(h - max(sunPos.y, 0.02)) * 5.8);
    sky += cGlow * (0.24 * sunHalo + 0.22 * sunCore + 0.10 * bandGlow) * glowStrength;

    float persp = 1.0 / (h + 0.24);
    vec2 cp = vec2(uv.x * persp * 0.52, persp * 0.44) + u_seed.xy * 0.25;
    float evol = 0.14 * natOrbNoise(cp * 0.45, 0.65, 31 + seedOffset);
    float c1 = natTileFbm(cp * vec2(0.85, 1.10) + vec2(evol, 0.0), ivec2(4, 4), vec2(1.0, 0.0), 3, 51 + seedOffset);
    float c2 = natTileFbm(cp * vec2(1.70, 2.20) + vec2(c1 * 0.75, evol * 0.45), ivec2(6, 4), vec2(1.0, 0.0), 3, 109 + seedOffset);
    float rawCloud = c1 * 0.66 + c2 * 0.48;
    float cloudMask = smoothstep(-0.04, 0.34, rawCloud) * smoothstep(0.03, 0.24, h) * smoothstep(1.02, 0.50, h);
    cloudMask *= cloudAmount;

    float rimLit = smoothstep(-0.06, 0.24, c2) * (0.35 + 0.65 * sunHalo);
    vec3 cloudShadow = natMixLab(cZenith, cMidSky, 0.48) * 0.72;
    vec3 cloudBright = natMixLab(cHorizon, cGlow, 0.45 + 0.45 * sunHalo);
    vec3 cloudCol = mix(cloudShadow, cloudBright, clamp(0.22 + 0.78 * rimLit, 0.0, 1.0));
    sky = mix(sky, cloudCol, cloudMask * 0.78);
    sky += cGlow * cloudMask * rimLit * sunHalo * 0.18 * glowStrength;
    return sky;
  }

  // Tall, gossamer, vertically-curtained northern lights with dramatic shimmering
  // magnetic-field rays. Strictly 2*PI periodic on every sine & tiled noise term!
  vec3 natAuroraCurtains(
    vec2 uv,
    float skyY,
    float curtainH,
    float folds,
    float intensity,
    vec3 cLow,
    vec3 cMid,
    vec3 cHigh
  ) {
    vec3 acc = vec3(0.0);
    float h = clamp(skyY, 0.0, 1.0);
    float windPhase = u_theta * u_wind;

    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float scaleX = 0.82 + 0.30 * fi;
      float diagTilt = (fi == 0.0 ? 0.19 : (fi == 1.0 ? -0.14 : 0.14));
      float x = uv.x * scaleX + u_seed.x * 0.27 + fi * 1.91;

      float warp = 0.20 * natOrbNoise(vec2(x * 0.65, fi * 2.1 + u_seed.y * 0.15), 0.90, 173 + i * 29);
      float ribbonBase = 0.10 + 0.14 * fi + uv.x * diagTilt
        + 0.12 * sin(x * 1.60 - windPhase + fi * 2.2 + warp * 2.2)
        + 0.055 * cos(x * 2.95 + windPhase - fi * 1.4 + warp * 2.5);

      float dy = h - ribbonBase;
      // Tall gossamer vertical reach soaring up toward the starry zenith
      float tallH = max(0.24, curtainH * (2.25 - 0.26 * fi));
      float bottomSharp = smoothstep(-0.022, 0.014, dy);
      float topTail = exp(-max(dy, 0.0) / tallH);
      float envelope = bottomSharp * topTail;
      if (envelope < 0.002) continue;

      // Crisp high-contrast vertical magnetic-field light pillars converging slightly upward
      float rayTilt = x - dy * (0.24 * uv.x + 0.10 * (fi - 1.0));
      float fScale = folds * (0.62 + 0.16 * fi) + 4.0 * u_complexity;
      float r1 = natTileFbm(vec2(rayTilt * fScale * 0.26, fi * 0.8 + dy * 0.10), ivec2(6, 4), vec2(1.0, 0.0), 3, 211 + i * 31);
      float r2 = natTileFbm(vec2(rayTilt * fScale * 0.72 + r1 * 1.1, dy * 0.14 + fi), ivec2(8, 4), vec2(1.0, 0.0), 2, 277 + i * 23);
      float pillarWave = 0.5 + 0.5 * sin(rayTilt * fScale * 1.75 - windPhase + r1 * 3.4);
      float pillarWave2 = 0.5 + 0.5 * cos(rayTilt * fScale * 3.10 + windPhase * 2.0 + r2 * 2.8);
      float rayField = clamp((0.5 + 0.58 * r1 + 0.42 * r2) * 0.52 + pillarWave * 0.30 + pillarWave2 * 0.18, 0.0, 1.0);
      float rays = pow(rayField, 1.95);
      // Strong dark-to-bright vertical curtain striations!
      float striations = mix(0.10, 1.0, rays);

      // Strictly 2*PI periodic horizontal breathing waves along each curtain
      float spanMask = 0.46 + 0.54 * smoothstep(-0.42, 0.55, sin(x * 1.05 - windPhase + fi * 2.3));

      // Luminous atmospheric emission spectrum: bright cyan-emerald lower edge -> vivid mid -> violet upper shafts
      float altT = clamp(dy / (tallH * 1.18), 0.0, 1.0);
      vec3 col = natMixLab(cLow, cMid, smoothstep(0.03, 0.28, altT));
      col = natMixLab(col, cHigh, smoothstep(0.24, 0.80, altT));
      float lowerEdge = exp(-abs(dy - 0.010) * 44.0) * (0.28 + 0.72 * rays);
      col += cLow * lowerEdge * 0.62;
      // Add vertical violet shimmer tips in upper curtains
      col += cHigh * smoothstep(0.25, 0.78, altT) * rays * 0.34;

      float weight = (1.0 - 0.18 * fi) * smoothstep(0.99, 0.64, h) * spanMask;
      acc += col * envelope * striations * weight * (0.76 + 0.32 * lowerEdge);
    }
    return acc * intensity;
  }
`;

// ---------------------------------------------------------------------------
// 117 — Misty Mountain Ridges
// ---------------------------------------------------------------------------
const MISTY_MOUNTAIN_RIDGES = glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float peakH = u_p.x;
    float fogDens = u_p.y;
    float ridgeScale = u_p.z;
    float skyGlow = u_p.w;

    vec3 cZenith = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.34), 0.19, 1.08);
    vec3 cMidSky = natLiftStop(u_pal[1], 0.34, 1.14);
    vec3 cHorizon = natLiftStop(u_pal[2], 0.47, 1.14);
    vec3 cGlow = natLiftStop(u_pal[3], 0.64, 1.06);

    vec2 sunPos = vec2(0.16 * sin(u_seed.z * 0.5) + 0.14, 0.30);
    float skyY = clamp((fragNorm.y - 0.16) / 0.84, 0.0, 1.0);
    vec3 col = natTwilightSky(uv, skyY, sunPos, skyGlow, 0.90, cZenith, cMidSky, cHorizon, cGlow, 0);

    float stars = natStars(uv, 0.52, u_theta * u_wind);
    col += cGlow * stars * smoothstep(0.56, 0.94, fragNorm.y) * 0.28;

    float px = max(1.5 / u_resolution.y, 0.0022);
    vec3 valleyMistBase = natMixLab(cMidSky, cHorizon, 0.54);
    vec3 valleyMistWarm = natMixLab(cHorizon, cGlow, 0.52);
    float sunAlign = exp(-pow((uv.x - sunPos.x) * 1.35, 2.0));

    // 6 receding dramatic alpine mountain ranges wrapped in volumetric valley mist
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 5.0;
      float freq = ridgeScale * mix(0.26, 0.58, depth);
      float x = uv.x * freq + u_seed.x * 0.35 + fi * 4.73;

      vec2 rd = natAlpineRidgeD(x, u_complexity, 701 + i * 53);
      // Grand framing: soaring left & right alpine massifs with a misty central valley pass
      float wings = smoothstep(0.14, 0.94, abs(uv.x - sunPos.x * 0.5)) * (0.12 - 0.05 * depth);
      float valleyPass = 0.08 * depth * sunAlign;
      float baseLine = mix(0.05, 0.36, depth) + wings - valleyPass;
      float ridgeY = baseLine + peakH * mix(0.48, 1.04, depth) * (rd.x - 0.12);

      vec3 mistCol = mix(valleyMistBase, valleyMistWarm, 0.32 + 0.58 * sunAlign * depth);

      float distCrest = abs(fragNorm.y - (ridgeY + 0.018));
      if (distCrest < 0.20 && fogDens > 0.005) {
        vec2 mp = vec2(uv.x * (1.2 + 0.55 * depth), fragNorm.y * 4.2) + vec2(fi * 2.3, u_seed.y * 0.3);
        float mistN = 0.5 + 0.5 * natTileFbm(mp, ivec2(4, 4), vec2(1.0, 0.0), 2, 911 + i * 37);
        float mistCloud = exp(-distCrest * mix(14.0, 24.0, 1.0 - depth)) * (0.42 + 0.58 * mistN) * fogDens;
        col += mistCol * mistCloud * (0.14 + 0.16 * depth) * (0.65 + 0.35 * skyGlow);
      }

      if (fragNorm.y < ridgeY + px) {
        float mask = 1.0 - smoothstep(ridgeY - px, ridgeY + px, fragNorm.y);
        float below = max(ridgeY - fragNorm.y, 0.0);

        vec2 flankP = vec2(uv.x * (4.5 + 3.5 * u_complexity) + below * 3.8 + fi * 3.1, fragNorm.y * 9.5);
        float flank = 0.5 + 0.5 * natFbm(flankP, 3, 1201 + i * 19);
        float shoulder = exp(-below * 34.0) * clamp(0.5 + rd.y * 0.55, 0.0, 1.0);

        vec3 nearRock = natMixLab(u_pal[0], cZenith, 0.24 + 0.22 * flank);
        vec3 midRock = natMixLab(cZenith, cMidSky, 0.30 + 0.34 * flank);
        vec3 rockCol = mix(nearRock, midRock, smoothstep(0.0, 0.85, depth));
        rockCol = natMixLab(rockCol, cHorizon, shoulder * 0.30 * (0.4 + 0.6 * depth));

        float aerial = clamp((1.0 - exp(-depth * (1.05 + 1.45 * fogDens))) * 0.80, 0.0, 0.85);
        float valleyFog = exp(-below * (7.5 + 7.0 * (1.0 - depth))) * (0.24 + 0.34 * fogDens);
        vec3 mtnCol = natMixLab(rockCol, mistCol, clamp(aerial + valleyFog * 0.42, 0.0, 0.88));

        float rim = exp(-below * 135.0) * (0.35 + 0.65 * sunAlign) * (0.30 + 0.70 * depth);
        mtnCol += cGlow * rim * 0.25 * skyGlow;
        col = mix(col, mtnCol, mask);
      }
    }

    if (fragNorm.y < 0.32) {
      float lowMist = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.4, fragNorm.y * 5.0) + u_seed.xy * 0.2, ivec2(4, 4), vec2(1.0, 0.0), 2, 1501);
      float lowBand = exp(-fragNorm.y * 9.0) * fogDens * (0.35 + 0.65 * lowMist);
      col = mix(col, natMixLab(cMidSky, cHorizon, 0.48) * 0.64, clamp(lowBand * 0.54, 0.0, 0.56));
    }

    return natFinish(col, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 118 — Mountain Lake Reflection
// ---------------------------------------------------------------------------
const MOUNTAIN_LAKE_REFLECTION = glsl`
  vec3 mlrUpperScene(vec2 uv, float hNorm, vec2 sunPos, float mistAmt, vec3 cZenith, vec3 cMidSky, vec3 cHorizon, vec3 cGlow) {
    vec3 col = natTwilightSky(uv, hNorm, sunPos, 0.95, 0.88, cZenith, cMidSky, cHorizon, cGlow, 40);
    float px = max(1.6 / u_resolution.y, 0.0024);
    vec3 hazeCol = natMixLab(cMidSky, cHorizon, 0.52);
    float sunAlign = exp(-pow((uv.x - sunPos.x) * 1.45, 2.0));

    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 3.0;
      float freq = mix(0.52, 1.05, depth);
      float x = uv.x * freq + u_seed.x * 0.29 + fi * 4.31;

      vec2 rd = natAlpineRidgeD(x, u_complexity, 1601 + i * 47);
      float passDip = 0.24 * sunAlign * (0.45 + 0.55 * (1.0 - depth));
      float wings = smoothstep(0.15, 0.95, abs(uv.x - sunPos.x)) * (0.18 - 0.10 * depth);
      float baseH = mix(0.0, 0.14, depth) + wings - passDip;
      float ridgeH = max(0.0, baseH + mix(0.30, 0.52, depth) * rd.x);

      if (hNorm < ridgeH + px) {
        float mask = 1.0 - smoothstep(ridgeH - px, ridgeH + px, hNorm);
        float below = max(ridgeH - hNorm, 0.0);

        vec2 flankP = vec2(uv.x * (4.2 + 3.0 * u_complexity) - below * 3.5 + fi * 2.7, hNorm * 10.0);
        float flank = 0.5 + 0.5 * natFbm(flankP, 2, 1801 + i * 29);
        float shoulder = exp(-below * 30.0) * clamp(0.5 - rd.y * 0.55, 0.0, 1.0);

        vec3 baseRock = natMixLab(u_pal[0], cMidSky, 0.15 + 0.20 * depth + 0.14 * flank);
        baseRock = natMixLab(baseRock, cHorizon, shoulder * 0.34 * (0.35 + 0.65 * depth));

        float fogF = clamp((1.0 - exp(-depth * (1.05 + 1.15 * mistAmt))) * 0.72, 0.0, 0.78);
        vec3 mtnCol = natMixLab(baseRock, hazeCol, fogF);

        float rim = exp(-below * 95.0) * sunAlign * (0.3 + 0.7 * depth);
        mtnCol += cGlow * rim * 0.18;
        col = mix(col, mtnCol, mask);
      }
    }

    if (hNorm < 0.28) {
      float shoreN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.5, hNorm * 5.5) + u_seed.xy * 0.2, ivec2(4, 4), vec2(1.0, 0.0), 2, 2111);
      float shoreFog = exp(-hNorm * 12.0) * mistAmt * (0.45 + 0.55 * shoreN);
      col = mix(col, natMixLab(cHorizon, cGlow, 0.42), clamp(shoreFog * 0.52, 0.0, 0.56));
    }
    return col;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float waterline = u_p.x;
    float rippleScale = u_p.y;
    float shimmer = u_p.z;
    float mistAmt = u_p.w;

    vec3 cZenith = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.34), 0.18, 1.08);
    vec3 cMidSky = natLiftStop(u_pal[1], 0.36, 1.14);
    vec3 cHorizon = natLiftStop(u_pal[2], 0.47, 1.16);
    vec3 cGlow = natLiftStop(u_pal[3], 0.66, 1.06);

    vec2 sunPos = vec2(0.06 * sin(u_seed.z), 0.15);
    float yRel = fragNorm.y - waterline;

    if (yRel >= 0.0) {
      float hNorm = clamp(yRel / max(1.0 - waterline, 0.05), 0.0, 1.0);
      vec3 sky = mlrUpperScene(uv, hNorm, sunPos, mistAmt, cZenith, cMidSky, cHorizon, cGlow);
      float stars = natStars(uv, 0.38, u_theta * u_wind);
      sky += cGlow * stars * smoothstep(0.55, 0.94, hNorm) * 0.24;
      return natFinish(sky, 0.105, 0.174);
    }

    float dist = max(-yRel / max(waterline, 0.05), 0.002);
    float zPersp = 1.0 / (dist + 0.12);
    vec2 wp = vec2(uv.x * zPersp * 0.48, zPersp * 0.52) * (rippleScale * 0.075);

    vec3 wd = natTileFbmD(wp, ivec2(6, 6), vec2(1.0, 1.0), 3, 2201);
    vec2 grad = wd.yz;

    float rippleAmp = (0.014 + 0.042 * dist) * mix(0.65, 1.25, u_complexity);
    vec2 reflUv = uv + vec2(grad.x * rippleAmp * 0.72, 0.0);
    float reflH = clamp(dist * 1.06 + grad.y * rippleAmp * 0.88, 0.0, 1.0);
    vec3 refl = mlrUpperScene(reflUv, reflH, sunPos, mistAmt, cZenith, cMidSky, cHorizon, cGlow);

    float fresnel = clamp(0.36 + 0.58 * pow(1.0 - dist, 2.0), 0.24, 0.94);
    vec3 deepWater = natMixLab(u_pal[0], cMidSky, 0.30 + 0.16 * (1.0 - dist));
    vec3 water = mix(deepWater, refl * 0.86, fresnel);

    float pathWidth = mix(0.28, 0.46, dist);
    float sunCorridor = exp(-pow((uv.x - sunPos.x) / pathWidth, 2.0));
    float facetTilt = smoothstep(0.08, 0.58, abs(grad.y) * 0.85 + 0.35 * wd.x);
    float glint = pow(clamp(0.45 + 0.55 * grad.y + 0.35 * wd.x, 0.0, 1.0), mix(3.2, 5.5, u_complexity));
    float broadGlow = sunCorridor * (0.28 + 0.72 * smoothstep(0.0, 0.18, dist));
    water += natMixLab(cHorizon, cGlow, 0.65) * broadGlow * (0.14 + 0.32 * facetTilt + 0.46 * glint) * shimmer;

    float seamMist = exp(-dist * 16.0) * (0.25 + 0.40 * mistAmt);
    water = mix(water, natMixLab(cHorizon, cGlow, 0.36) * 0.72, seamMist * 0.45);

    return natFinish(water, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 119 — Aurora Over Peaks
// ---------------------------------------------------------------------------
const AURORA_OVER_PEAKS = glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float curtainH = u_p.x;
    float peakScale = u_p.y;
    float auroraGlow = u_p.z;
    float starAmt = u_p.w;

    vec3 cSkyTop = natLiftStop(natMixLab(u_pal[0], u_pal[2], 0.22), 0.14, 1.06);
    vec3 cSkyMid = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.28), 0.19, 1.08);
    vec3 cSkyHor = natLiftStop(natMixLab(u_pal[1], u_pal[3], 0.28), 0.29, 1.06);

    vec3 cAurLow = natLiftStop(u_pal[3], 0.68, 1.14);
    vec3 cAurMid = natLiftStop(u_pal[1], 0.56, 1.22);
    vec3 cAurHigh = natLiftStop(u_pal[2], 0.52, 1.22);

    float skyY = clamp((fragNorm.y - 0.14) / 0.86, 0.0, 1.0);
    vec3 col = natMixLab(cSkyHor, cSkyMid, smoothstep(0.0, 0.40, skyY));
    col = natMixLab(col, cSkyTop, smoothstep(0.32, 0.96, skyY));

    // Faint Milky Way / cosmic polar star-dust band modulated by starAmt
    float mwCoord = (uv.x * 0.55 - (skyY - 0.55) * 0.85);
    float mwBand = exp(-mwCoord * mwCoord * 5.2) * smoothstep(0.18, 0.82, skyY);
    float mwDust = 0.5 + 0.5 * natFbm(vec2(uv.x * 3.8, skyY * 4.5) + u_seed.xy * 0.2, 3, 2411);
    col += natMixLab(cAurHigh, cAurLow, 0.45) * mwBand * mwDust * 0.085 * starAmt;

    // Crisp twinkling Arctic starfield (strong response to stars param!)
    float stars = natStars(uv, starAmt, u_theta * u_wind);
    col += natMixLab(cAurLow, vec3(0.92), 0.50) * stars * smoothstep(0.06, 0.36, skyY) * (0.12 + 1.05 * starAmt);

    // Tall, gossamer, vertically-rayed emerald/cyan/violet northern lights curtains
    vec3 aurora = natAuroraCurtains(uv, skyY, curtainH, 8.5 + 3.5 * u_complexity, auroraGlow, cAurLow, cAurMid, cAurHigh);
    col += aurora;

    // 4 dramatic soaring alpine/Lofoten mountain peaks (grand snowy dark-indigo silhouettes!)
    float px = max(1.5 / u_resolution.y, 0.0022);
    vec3 glacialFog = natMixLab(cSkyHor, cAurMid, 0.34);

    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 3.0;
      float freq = peakScale * mix(0.28, 0.60, depth);
      float x = uv.x * freq + u_seed.x * 0.31 + fi * 4.23;

      vec2 rd = natAlpineRidgeD(x, u_complexity, 2601 + i * 59);
      // Soaring alpine pyramid profile: steeper peaks on flanks + iconic peak near left-center
      float accentPeak = 0.16 * exp(-pow((uv.x + 0.44 - 0.18 * fi) * 2.4, 2.0)) * (0.55 + 0.45 * depth);
      float rightPeak = 0.15 * exp(-pow((uv.x - 0.52 + 0.14 * fi) * 2.2, 2.0)) * (0.45 + 0.55 * (1.0 - depth));
      float baseLine = mix(0.01, 0.14, depth);
      float ridgeY = baseLine + accentPeak + rightPeak + mix(0.18, 0.34, depth) * pow(rd.x, 1.15);

      if (fragNorm.y < ridgeY + px) {
        float mask = 1.0 - smoothstep(ridgeY - px, ridgeY + px, fragNorm.y);
        float below = max(ridgeY - fragNorm.y, 0.0);

        // Diagonal snow-ribbed alpine flanks catching overhead aurora light
        vec2 flankP = vec2(uv.x * (5.2 + 4.0 * u_complexity) + below * 4.4 + fi * 3.1, fragNorm.y * 12.0);
        float flank = 0.5 + 0.5 * natFbm(flankP, 2, 2901 + i * 23);
        float snowRib = smoothstep(0.42, 0.76, flank) * exp(-below * 9.5);
        float shoulder = exp(-below * 28.0) * clamp(0.5 + rd.y * 0.55, 0.0, 1.0);

        vec3 rock = natMixLab(u_pal[0], cSkyTop, 0.24 + 0.26 * depth + 0.08 * flank);
        rock += natMixLab(cAurLow, cAurMid, 0.42) * (snowRib * 0.14 + shoulder * 0.10) * auroraGlow;

        float mistF = clamp((1.0 - exp(-depth * 1.35)) * 0.58 + exp(-below * 14.0) * 0.14, 0.0, 0.72);
        vec3 mtnCol = natMixLab(rock, glacialFog, mistF);

        float rim = exp(-below * 130.0) * (0.35 + 0.65 * depth);
        mtnCol += natMixLab(cAurLow, cAurHigh, 0.25) * rim * 0.26 * auroraGlow;
        col = mix(col, mtnCol, mask);
      }
    }

    if (fragNorm.y < 0.24) {
      float lowN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.4, fragNorm.y * 5.0) + u_seed.zw * 0.2, ivec2(4, 4), vec2(1.0, 0.0), 2, 3109);
      float lowMist = exp(-fragNorm.y * 11.0) * (0.35 + 0.65 * lowN);
      col = mix(col, glacialFog * 0.56, lowMist * 0.42);
    }

    return natFinish(col, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 120 — Dawn Canyon Horizon
// ---------------------------------------------------------------------------
const DAWN_CANYON_HORIZON = glsl`
  // Sculpted flat-topped Monument Valley butte/mesa feature (0..1)
  float dchButte(float x, float center, float halfW, float bevel) {
    float d = abs(x - center);
    return 1.0 - smoothstep(halfW - bevel, halfW + bevel, d);
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float mesaScale = u_p.x;
    float horGlow = u_p.y;
    float hazeDepth = u_p.z;
    float warmth = u_p.w;

    vec3 cZenith = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.36), 0.18, 1.08);
    vec3 cMidSky = natLiftStop(u_pal[1], 0.34, 1.14);
    vec3 cHorizon = natLiftStop(natMixLab(u_pal[2], u_pal[3], 0.24 * warmth), 0.47, 1.14);
    vec3 cGlow = natLiftStop(u_pal[3], 0.66, 1.06);

    vec2 sunPos = vec2(0.05 * cos(u_seed.z), 0.24);
    float skyY = clamp((fragNorm.y - 0.16) / 0.84, 0.0, 1.0);
    vec3 col = natTwilightSky(uv, skyY, sunPos, horGlow, 0.90, cZenith, cMidSky, cHorizon, cGlow, 80);

    // Volumetric golden crepuscular dawn sunbeams fanning upward from behind the mesas
    vec2 rayV = vec2(uv.x - sunPos.x, max(fragNorm.y - 0.18, 0.001));
    float rayAng = atan(rayV.x, rayV.y);
    float rayDist = length(rayV);
    float rayBand = 0.5 + 0.5 * natTileFbm(vec2(rayAng * 2.8, rayDist * 0.9) + u_seed.xy * 0.15, ivec2(4, 4), vec2(1.0, 0.0), 2, 3301);
    float rayBeams = pow(clamp(rayBand, 0.0, 1.0), 1.65);
    float rayMask = exp(-rayDist * 1.8) * smoothstep(0.0, 0.18, fragNorm.y - 0.14) * smoothstep(0.98, 0.34, fragNorm.y);
    col += cGlow * rayBeams * rayMask * 0.26 * horGlow * (0.55 + 0.45 * warmth);

    float px = max(1.5 / u_resolution.y, 0.0022);
    vec3 canyonMist = natMixLab(cHorizon, cGlow, 0.38 + 0.24 * warmth);
    float sunAlign = exp(-pow((uv.x - sunPos.x) * 1.5, 2.0));

    // 5 authentic flat-topped Monument Valley mesas & steep terraced canyon walls
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 4.0;
      float freq = mesaScale * mix(0.24, 0.52, depth);
      float x = uv.x * freq + u_seed.x * 0.31 + fi * 4.53;

      vec2 md = natMesaProfileD(x, 7.0 + 2.5 * u_complexity, u_complexity, 3401 + i * 67);
      // Iconic flat-topped Monument Valley buttes flanking the glowing dawn canyon pass
      float butte = 0.0;
      if (i == 1) butte = 0.17 * dchButte(uv.x, -0.46, 0.18, 0.065) + 0.13 * dchButte(uv.x, 0.48, 0.15, 0.055);
      if (i == 2) butte = 0.16 * dchButte(uv.x, 0.56, 0.22, 0.070) + 0.12 * dchButte(uv.x, -0.64, 0.17, 0.060);
      if (i == 3) butte = 0.15 * dchButte(uv.x, -0.58, 0.26, 0.075);

      float canyonWall = smoothstep(0.14, 0.88, abs(uv.x - sunPos.x)) * (0.12 - 0.06 * depth);
      float baseLine = mix(0.03, 0.27, depth) + canyonWall - 0.07 * sunAlign * (1.0 - depth);
      float mesaY = baseLine + butte + mix(0.16, 0.28, depth) * md.x;

      float distCrest = abs(fragNorm.y - (mesaY + 0.014));
      if (distCrest < 0.18 && hazeDepth > 0.005) {
        vec2 hp = vec2(uv.x * (1.2 + 0.5 * depth), fragNorm.y * 4.2) + vec2(fi * 1.9, u_seed.z * 0.2);
        float hazeN = 0.5 + 0.5 * natTileFbm(hp, ivec2(4, 4), vec2(1.0, 0.0), 2, 3907 + i * 31);
        float bank = exp(-distCrest * 20.0) * hazeDepth * (0.45 + 0.55 * hazeN);
        col += canyonMist * bank * (0.12 + 0.15 * depth) * horGlow;
      }

      if (fragNorm.y < mesaY + px) {
        float mask = 1.0 - smoothstep(mesaY - px, mesaY + px, fragNorm.y);
        float below = max(mesaY - fragNorm.y, 0.0);

        float rockW = natFbm(vec2(uv.x * (3.5 + 2.5 * u_complexity) + fi * 2.1, fragNorm.y * 6.0), 2, 3701 + i * 17);
        float strata = 0.5 + 0.5 * sin(fragNorm.y * (46.0 + 26.0 * u_complexity) + 1.8 * rockW);
        float cliffLit = exp(-below * 16.0) * clamp(0.45 - md.y * 0.55, 0.0, 1.0);

        vec3 shadowRock = natMixLab(u_pal[0], cMidSky, 0.18 + 0.15 * depth + 0.10 * strata);
        vec3 sunlitRock = natMixLab(cMidSky, cHorizon, 0.42 + 0.35 * warmth);
        vec3 rockCol = mix(shadowRock, sunlitRock, clamp(0.16 + 0.22 * strata + 0.46 * cliffLit, 0.0, 0.85));

        float aerial = clamp((1.0 - exp(-depth * (1.0 + 1.30 * hazeDepth))) * 0.78, 0.0, 0.84);
        vec3 finalMesa = natMixLab(rockCol, canyonMist, aerial);

        float rim = exp(-below * 120.0) * (0.4 + 0.6 * sunAlign);
        finalMesa += cGlow * rim * 0.25 * horGlow;
        col = mix(col, finalMesa, mask);
      }
    }

    if (fragNorm.y < 0.28) {
      float floorN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.5, fragNorm.y * 5.0), ivec2(4, 4), vec2(1.0, 0.0), 2, 4111);
      col = mix(col, canyonMist * 0.56, exp(-fragNorm.y * 9.0) * hazeDepth * (0.3 + 0.5 * floorN) * 0.46);
    }

    return natFinish(col, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 186 — Alpine Lake Mirror
// ---------------------------------------------------------------------------
const ALPINE_LAKE_MIRROR = glsl`
  vec3 almUpperScene(vec2 uv, float hNorm, float relief, float mistAmt, vec3 cZenith, vec3 cCobalt, vec3 cEmerald, vec3 cMint) {
    vec2 glowPos = vec2(0.0, 0.22);
    vec3 col = natTwilightSky(uv, hNorm, glowPos, 0.82, 0.78, cZenith, cCobalt, cEmerald, cMint, 120);
    float px = max(1.6 / u_resolution.y, 0.0024);
    vec3 tarnMist = natMixLab(cCobalt, cMint, 0.48);
    float absX = abs(uv.x);
    float centerBell = exp(-uv.x * uv.x * 2.8);

    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 3.0;
      float x = uv.x * mix(0.65, 1.25, depth) + u_seed.x * 0.27 + fi * 3.73;

      vec2 rd = natAlpineRidgeD(x, u_complexity, 4301 + i * 53);
      float wings = smoothstep(0.14, 0.92, absX) * (0.30 - 0.18 * depth);
      float centralMassif = centerBell * 0.26 * depth;
      float ridgeH = max(0.0, wings + centralMassif + relief * mix(0.75, 1.38, depth) * rd.x);

      if (hNorm < ridgeH + px) {
        float mask = 1.0 - smoothstep(ridgeH - px, ridgeH + px, hNorm);
        float below = max(ridgeH - hNorm, 0.0);

        vec2 flankP = vec2(uv.x * (4.8 + 3.5 * u_complexity) + below * 4.0 + fi * 2.3, hNorm * 12.0);
        float flank = 0.5 + 0.5 * natFbm(flankP, 2, 4507 + i * 19);
        float snowPatch = smoothstep(0.45, 0.78, flank) * exp(-below * 10.0) * (0.4 + 0.6 * depth);

        vec3 rock = natMixLab(u_pal[0], cCobalt, 0.16 + 0.22 * depth + 0.12 * flank);
        rock = natMixLab(rock, cEmerald, 0.16 * (1.0 - depth));
        rock += cMint * snowPatch * 0.14;

        float aerial = clamp((1.0 - exp(-depth * (1.0 + 1.25 * mistAmt))) * 0.72, 0.0, 0.78);
        vec3 mtnCol = natMixLab(rock, tarnMist, aerial);

        float rim = exp(-below * 115.0) * (0.4 + 0.6 * depth);
        mtnCol += cMint * rim * 0.22;
        col = mix(col, mtnCol, mask);
      }
    }

    if (hNorm < 0.28) {
      float mN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.45, hNorm * 5.5) + u_seed.xy * 0.2, ivec2(4, 4), vec2(1.0, 0.0), 2, 4703);
      float coveMist = exp(-hNorm * 12.0) * mistAmt * (0.42 + 0.58 * mN);
      col = mix(col, tarnMist, clamp(coveMist * 0.52, 0.0, 0.55));
    }
    return col;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float relief = u_p.x;
    float reflStr = u_p.y;
    float rippleAmt = u_p.z;
    float mistAmt = u_p.w;

    vec3 cZenith = natLiftStop(natMixLab(u_pal[0], u_pal[2], 0.34), 0.18, 1.08);
    vec3 cCobalt = natLiftStop(u_pal[2], 0.38, 1.14);
    vec3 cEmerald = natLiftStop(u_pal[1], 0.42, 1.14);
    vec3 cMint = natLiftStop(u_pal[3], 0.66, 1.06);

    float waterline = 0.44;
    float yRel = fragNorm.y - waterline;

    if (yRel >= 0.0) {
      float hNorm = clamp(yRel / (1.0 - waterline), 0.0, 1.0);
      vec3 upper = almUpperScene(uv, hNorm, relief, mistAmt, cZenith, cCobalt, cEmerald, cMint);
      float stars = natStars(uv, 0.48, u_theta * u_wind);
      upper += cMint * stars * smoothstep(0.46, 0.92, hNorm) * 0.26;
      return natFinish(upper, 0.105, 0.174);
    }

    float dist = max(-yRel / waterline, 0.002);
    float zPersp = 1.0 / (dist + 0.13);
    vec2 wp = vec2(uv.x * zPersp * 0.45, zPersp * 0.46);

    vec3 wd = natTileFbmD(wp, ivec2(6, 6), vec2(1.0, 1.0), 3, 4801);
    vec2 grad = wd.yz;

    float amp = rippleAmt * (0.018 + 0.068 * dist) * mix(0.65, 1.25, u_complexity);
    vec2 rUv = uv + vec2(grad.x * amp * 0.85, 0.0);
    float rH = clamp(dist * 1.05 + grad.y * amp * 1.10, 0.0, 1.0);
    vec3 refl = almUpperScene(rUv, rH, relief, mistAmt, cZenith, cCobalt, cEmerald, cMint);

    vec3 deepTarn = natMixLab(u_pal[0], cEmerald, 0.30 + 0.18 * (1.0 - dist));
    float fresnel = clamp(reflStr * (0.46 + 0.50 * pow(1.0 - dist, 1.7)), 0.15, 0.94);
    vec3 water = mix(deepTarn, refl * 0.88, fresnel);

    float waveGlint = smoothstep(0.05, 0.55, abs(grad.y) * 0.8 + 0.3 * wd.x) * smoothstep(0.0, 0.22, dist);
    water += natMixLab(cCobalt, cMint, 0.65) * waveGlint * rippleAmt * (0.14 + 0.18 * exp(-uv.x * uv.x * 1.8));

    if (dist < 0.32) {
      float wMistN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.6, dist * 4.0) + u_seed.xy * 0.15, ivec2(4, 4), vec2(1.0, 0.0), 2, 4931);
      float shoreMist = exp(-dist * 14.0) * mistAmt * (0.4 + 0.6 * wMistN);
      water = mix(water, natMixLab(cCobalt, cMint, 0.44) * 0.72, shoreMist * 0.46);
    }

    return natFinish(water, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 187 — Moonlit Canyon Mist
// ---------------------------------------------------------------------------
const MOONLIT_CANYON_MIST = glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float canyonDepth = u_p.x;
    float mistBanks = u_p.y;
    float terraces = u_p.z;
    float rimStr = u_p.w;

    vec3 cZenith = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.28), 0.14, 1.08);
    vec3 cAmethyst = natLiftStop(u_pal[1], 0.30, 1.14);
    vec3 cCopper = natLiftStop(u_pal[2], 0.40, 1.12);
    vec3 cMoon = natLiftStop(u_pal[3], 0.64, 1.02);

    vec2 moonPos = vec2(0.05 * sin(u_seed.z), 0.76);
    float skyY = clamp((fragNorm.y - 0.14) / 0.86, 0.0, 1.0);
    vec3 col = natTwilightSky(uv, skyY, vec2(moonPos.x, 0.22), 0.46, 0.76, cZenith, cAmethyst, natMixLab(cAmethyst, cCopper, 0.46), cMoon, 160);

    vec2 dMoon = vec2(uv.x - moonPos.x, fragNorm.y - moonPos.y);
    float rMoon = length(dMoon);
    float corona = exp(-rMoon * 5.8) * 0.18 + exp(-rMoon * 16.0) * 0.26;
    float disc = smoothstep(0.040, 0.026, rMoon) * 0.48;
    col += cMoon * (corona + disc) * (0.48 + 0.52 * rimStr);

    float stars = natStars(uv, 0.65, u_theta * u_wind);
    col += cMoon * stars * smoothstep(0.36, 0.88, fragNorm.y) * smoothstep(0.06, 0.20, rMoon) * 0.34;

    float px = max(1.5 / u_resolution.y, 0.0022);
    vec3 mistTint = natMixLab(cAmethyst, cMoon, 0.44);
    float absGorge = abs(uv.x - moonPos.x * 0.35);
    float moonAlign = exp(-pow(uv.x - moonPos.x, 2.0) * 1.9);

    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 4.0;
      float x = uv.x * mix(0.88, 1.60, depth) + u_seed.x * 0.33 + fi * 3.91;

      vec2 md = natMesaProfileD(x, terraces * 0.75, u_complexity, 5101 + i * 59);
      float gorgeWall = smoothstep(0.08, 0.84, absGorge) * (0.34 - 0.15 * depth);
      float baseLine = mix(0.04, 0.26, depth) + gorgeWall;
      float cliffY = baseLine + canyonDepth * mix(0.85, 1.35, depth) * (md.x - 0.30);

      float distCrest = abs(fragNorm.y - (cliffY + 0.018));
      if (distCrest < 0.19 && mistBanks > 0.005) {
        vec2 mp = vec2(uv.x * (1.25 + 0.5 * depth), fragNorm.y * 4.4) + vec2(fi * 2.3, u_seed.x * 0.1);
        float mFlow = 0.5 + 0.5 * natTileFbm(mp, ivec2(4, 4), vec2(1.0, 0.0), 2, 5303 + i * 41);
        float bankEnv = exp(-distCrest * mix(14.0, 24.0, 1.0 - depth));
        col += mistTint * bankEnv * (0.38 + 0.62 * mFlow) * mistBanks * (0.12 + 0.13 * depth);
      }

      if (fragNorm.y < cliffY + px) {
        float mask = 1.0 - smoothstep(cliffY - px, cliffY + px, fragNorm.y);
        float below = max(cliffY - fragNorm.y, 0.0);

        float rockW = natFbm(vec2(uv.x * (4.0 + 3.0 * u_complexity) + fi * 2.7, fragNorm.y * 7.5), 2, 5441 + i * 19);
        float strata = 0.5 + 0.5 * sin(fragNorm.y * (terraces * 4.4 + 16.0 * u_complexity) + 1.8 * rockW);
        float ledgeLit = exp(-below * 22.0) * clamp(0.45 + abs(md.y) * 0.38, 0.0, 1.0);

        vec3 rockDark = natMixLab(u_pal[0], cAmethyst, 0.17 + 0.18 * depth + 0.08 * strata);
        vec3 rockLit = natMixLab(cAmethyst, cCopper, 0.48 + 0.22 * depth);
        vec3 cliffCol = mix(rockDark, rockLit, clamp(0.16 + 0.24 * strata + 0.38 * ledgeLit, 0.0, 0.82));

        float aerial = clamp((1.0 - exp(-depth * (1.0 + 1.35 * mistBanks))) * 0.72, 0.0, 0.78);
        cliffCol = natMixLab(cliffCol, mistTint, aerial);

        float rim = exp(-below * 115.0) * (0.38 + 0.62 * moonAlign);
        cliffCol += cMoon * rim * 0.26 * rimStr;
        col = mix(col, cliffCol, mask);
      }
    }

    if (fragNorm.y < 0.34) {
      vec2 floorP = vec2(uv.x * 1.5, fragNorm.y * 5.2) + u_seed.xy * 0.2;
      float floorN = 0.5 + 0.5 * natTileFbm(floorP, ivec2(4, 4), vec2(1.0, 0.0), 3, 5609);
      float floorRiver = exp(-fragNorm.y * 7.2) * mistBanks * (0.38 + 0.62 * floorN);
      col = mix(col, natMixLab(cAmethyst, cMoon, 0.48) * 0.68, clamp(floorRiver * 0.60, 0.0, 0.62));
    }

    return natFinish(col, 0.098, 0.166);
  }
`;

// ---------------------------------------------------------------------------
// 188 — Ocean Bioluminescence
// ---------------------------------------------------------------------------
const OCEAN_BIOLUMINESCENCE = glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float swellH = u_p.x;
    float plankton = u_p.y;
    float waveSpacing = u_p.z;
    float foamAmt = u_p.w;

    vec3 cSkyTop = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.28), 0.15, 1.08);
    vec3 cViolet = natLiftStop(u_pal[1], 0.32, 1.14);
    vec3 cBio = natLiftStop(u_pal[2], 0.60, 1.26);
    vec3 cFoam = natLiftStop(u_pal[3], 0.68, 1.10);

    float horizon = 0.60;
    vec2 glowPos = vec2(0.08 * sin(u_seed.z), 0.16);

    if (fragNorm.y >= horizon) {
      float skyY = clamp((fragNorm.y - horizon) / (1.0 - horizon), 0.0, 1.0);
      vec3 sky = natTwilightSky(uv, skyY, glowPos, 0.72, 0.78, cSkyTop, cViolet, natMixLab(cViolet, cBio, 0.48), cFoam, 200);
      float stars = natStars(uv, 0.68, u_theta * u_wind);
      sky += cFoam * stars * smoothstep(0.16, 0.80, skyY) * 0.32;
      return natFinish(sky, 0.105, 0.174);
    }

    float dist = max((horizon - fragNorm.y) / horizon, 0.002);
    float z = 1.0 / (dist + 0.085);
    vec2 wp = vec2(uv.x * z * 0.62, z * 0.55) + u_seed.xy * 0.2;
    vec2 p = wp * (waveSpacing * 0.19);

    vec3 s1 = natTileFbmD(p * vec2(0.85, 1.35), ivec2(6, 6), vec2(0.0, 1.0), 3, 6007);
    vec3 s2 = natTileFbmD(p * vec2(1.45, 0.95) + vec2(0.35 * s1.x, 0.0), ivec2(8, 6), vec2(1.0, 1.0), 2, 6101);

    float amp = swellH * 14.0;
    vec2 grad = (s1.yz * vec2(0.85, 1.35) * 0.65 + s2.yz * vec2(1.45, 0.95) * 0.35) * amp;
    vec3 nrm = normalize(vec3(-grad.x * 1.1, 1.0, -grad.y * 1.1));
    float crest = smoothstep(-0.20, 0.40, s1.x * 0.72 + s2.x * 0.42);

    float nearFade = smoothstep(0.0, 0.10, dist);
    float farFade = exp(-z * 0.055);

    // Deep glossy midnight-indigo sea swells so electric cyan bioluminescence pops!
    vec3 viewDir = normalize(vec3(-uv.x * 0.35, 0.28 + 0.72 * dist, 1.0));
    float fresnel = pow(1.0 - max(dot(nrm, viewDir), 0.0), 3.2);
    vec3 skyRefl = natMixLab(cViolet, cBio, 0.32 + 0.28 * exp(-pow((uv.x - glowPos.x) * 1.8, 2.0)));
    vec3 deepSea = natMixLab(u_pal[0], cSkyTop, 0.32 + 0.18 * (1.0 - dist));
    vec3 col = mix(deepSea, skyRefl * 0.52, clamp(0.12 + 0.58 * fresnel, 0.0, 0.72));

    // Luminous swirling electric-cyan subsurface bioluminescent currents
    vec2 bp = wp * vec2(0.46, 0.54) + nrm.xz * 0.42;
    float bWarp = 0.42 * natTileFbm(bp * 0.62, ivec2(6, 6), vec2(0.0, 1.0), 2, 6221);
    float colony = 0.5 + 0.5 * natTileFbm(bp * (0.95 + 0.55 * u_complexity) + vec2(bWarp, -bWarp * 0.7), ivec2(8, 8), vec2(0.0, 1.0), 3, 6317);
    float bioSwirl = smoothstep(0.20, 0.72, colony);
    float crestGlow = smoothstep(0.22, 0.78, crest);

    col += cBio * bioSwirl * (0.28 + 0.78 * crestGlow) * plankton * (0.35 + 0.65 * farFade) * nearFade;
    col += natMixLab(cBio, cFoam, 0.28) * pow(crestGlow, 1.85) * (0.38 + 0.62 * bioSwirl) * plankton * 0.58 * farFade * nearFade;

    // Crisp lacy sea-foam & bioluminescent spray along wave ridges
    float lace = 0.5 + 0.5 * natTileFbm(wp * (2.2 + 1.4 * u_complexity) + nrm.xz * 0.75, ivec2(10, 10), vec2(0.0, 1.0), 2, 6421);
    float foamRibbon = smoothstep(0.36, 0.78, crest * 0.65 + lace * 0.52) * (0.32 + 0.68 * bioSwirl);
    col += natMixLab(cBio, cFoam, 0.56) * foamRibbon * foamAmt * 0.56 * (0.35 + 0.65 * farFade) * nearFade;

    vec3 lightDir = normalize(vec3(glowPos.x - uv.x * 0.35, 0.22, 1.0));
    float spec = pow(max(dot(nrm, normalize(viewDir + lightDir)), 0.0), 26.0);
    col += cFoam * spec * exp(-pow((uv.x - glowPos.x) * 2.0, 2.0)) * 0.26;

    float horMist = exp(-dist * 16.0);
    col = mix(col, natMixLab(cViolet, cBio, 0.58) * 0.66, horMist * 0.66);

    return natFinish(col, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 189 — Waterfall Silk Veil
// ---------------------------------------------------------------------------
const WATERFALL_SILK_VEIL = glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float veilW = u_p.x;
    float silkStr = u_p.y;
    float plumeAmt = u_p.z;
    float glints = u_p.w;

    // Cyan & Rose default: wet dark basalt canyon walls, soft misty rose canyon glow, luminous cyan-pearl silk
    vec3 cGorge = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.28), 0.14, 1.06);
    vec3 cTeal = natLiftStop(u_pal[1], 0.44, 1.16);
    vec3 cRose = natLiftStop(u_pal[2], 0.45, 1.14);
    vec3 cPearl = natLiftStop(u_pal[3], 0.70, 1.05);

    // Full-bleed misty recessed gorge background (NO flat pink top bar!)
    float topGrad = smoothstep(0.18, 0.98, fragNorm.y);
    float centerGap = exp(-uv.x * uv.x * 2.2);
    vec3 col = natMixLab(cGorge, natMixLab(cTeal, cRose, 0.56), topGrad * (0.32 + 0.46 * centerGap));

    // Soft glowing twilight sky mist filtering down through the central upper canyon cleft
    float cleftLight = exp(-uv.x * uv.x * 2.8) * smoothstep(0.45, 0.98, fragNorm.y);
    col += natMixLab(cRose, cPearl, 0.42) * cleftLight * 0.22;

    // Towering wet terraced basalt cliff walls rising all the way to the top on left & right
    float rockN1 = natFbm(vec2(uv.x * 3.2 + u_seed.x * 0.3, fragNorm.y * 4.5 + u_seed.y * 0.2), 3, 7001);
    float rockN2 = natFbm(vec2(uv.x * (7.5 + 4.5 * u_complexity), fragNorm.y * 12.0), 2, 7057);
    float basaltStrata = 0.5 + 0.5 * sin(fragNorm.y * 30.0 + rockN1 * 4.2);
    float cliffDist = abs(uv.x + 0.04 * sin(fragNorm.y * 4.0 + u_seed.z)) + 0.14 * rockN1;
    // Cliffs narrow slightly near top corners creating a dramatic natural gorge amphitheater
    float gorgeWalls = smoothstep(0.18, 0.62 - 0.14 * fragNorm.y, cliffDist);

    float wetSheen = smoothstep(0.20, 0.76, rockN2 * 0.65 + basaltStrata * 0.35);
    vec3 cliffCol = natMixLab(u_pal[0], cGorge, 0.22 + 0.28 * basaltStrata);
    cliffCol += natMixLab(cTeal, cRose, 0.44) * wetSheen * (0.06 + 0.12 * topGrad);
    col = mix(col, cliffCol, gorgeWalls * 0.86 * smoothstep(0.12, 0.28, fragNorm.y));

    // Drifting ambient canyon mist behind the waterfall
    float bgMistN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.4, fragNorm.y * 2.4) + u_seed.xy * 0.15, ivec2(4, 4), vec2(1.0, 0.0), 2, 7109);
    col += natMixLab(cTeal, cRose, 0.46) * bgMistN * 0.10 * (0.4 + 0.6 * plumeAmt);

    // Multi-tiered crisp long-exposure cascading silk waterfall ribbons spilling naturally out of the upper mist
    float poolY = 0.20;
    float fallTop = smoothstep(1.02, 0.80, fragNorm.y + 0.06 * rockN1);
    float fallMaskY = smoothstep(poolY - 0.03, poolY + 0.10, fragNorm.y) * (0.55 + 0.45 * fallTop);
    vec3 waterAcc = vec3(0.0);

    if (fallMaskY > 0.002) {
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float xCenter = (fi == 0.0) ? -0.02 : (fi == 1.0 ? -0.24 : 0.23);
        float wScale = (fi == 0.0) ? 1.0 : (fi == 1.0 ? 0.52 : 0.46);
        float w = veilW * wScale * (1.28 - 0.38 * fragNorm.y);

        float sway = 0.022 * sin(fragNorm.y * 5.4 + fi * 2.4 + u_seed.z);
        float dx = uv.x - xCenter - sway;
        float ribbonEnv = exp(-(dx * dx) / max(w * w * 0.65, 0.0005)) * fallMaskY;
        if (ribbonEnv < 0.003) continue;

        vec2 fp1 = vec2(dx * (18.0 + 10.0 * u_complexity) + fi * 2.3, fragNorm.y * 2.2);
        float f1 = natTileFbm(fp1, ivec2(8, 6), vec2(0.0, 1.0), 3, 7211 + i * 43);
        vec2 fp2 = vec2(dx * (30.0 + 16.0 * u_complexity) + 0.45 * f1, fragNorm.y * 3.8);
        float f2 = natTileFbm(fp2, ivec2(10, 6), vec2(0.0, 2.0), 2, 7331 + i * 37);

        float strands = smoothstep(-0.28, 0.42, f1 * 0.62 + f2 * 0.48);
        float silkyFold = pow(clamp(0.28 + 0.72 * strands, 0.0, 1.0), 1.45);

        // Luminous tumbling mist steps where cascade breaks over mid-cliff ledges
        float ledge = exp(-pow((fragNorm.y - (0.64 - 0.14 * fi)) * 8.5, 2.0))
                    + exp(-pow((fragNorm.y - 0.86) * 7.5, 2.0)) * 0.7;
        float sparkle = smoothstep(0.32, 0.84, strands + 0.30 * ledge) * (0.45 + 0.55 * (0.5 + 0.5 * f2));

        vec3 strandCol = natMixLab(cTeal, cPearl, 0.42 + 0.46 * silkyFold);
        strandCol = natMixLab(strandCol, cRose, 0.18 * smoothstep(0.42, 0.94, fragNorm.y));
        float layerW = (fi == 0.0) ? 1.0 : 0.68;
        waterAcc += strandCol * ribbonEnv * (0.22 + 0.56 * silkyFold * silkStr) * layerW;
        waterAcc += cPearl * ribbonEnv * sparkle * glints * 0.62 * layerW;
      }
    }
    col += waterAcc;

    // Dark glossy rippling plunge pool reflecting the cascading silk & sparkling catchlights
    if (fragNorm.y < poolY + 0.05) {
      float poolBlend = 1.0 - smoothstep(poolY - 0.02, poolY + 0.04, fragNorm.y);
      float pDist = max((poolY + 0.03 - fragNorm.y) / (poolY + 0.03), 0.005);
      float zP = 1.0 / (pDist + 0.16);
      vec2 pp = vec2(uv.x * zP * 0.52, zP * 0.48);
      vec3 ripD = natTileFbmD(pp, ivec2(6, 6), vec2(0.0, -1.0), 3, 7507);
      vec3 poolCol = natMixLab(u_pal[0], cTeal, 0.28 + 0.24 * (0.5 + 0.5 * ripD.x));
      float reflBand = exp(-uv.x * uv.x * 4.4) * (0.40 + 0.60 * smoothstep(-0.2, 0.45, ripD.x));
      poolCol += natMixLab(cTeal, cPearl, 0.58) * reflBand * (0.22 + 0.24 * silkStr);
      float pGlint = smoothstep(0.18, 0.68, abs(ripD.z) * 0.8 + 0.3 * ripD.x) * exp(-uv.x * uv.x * 2.2);
      poolCol += cPearl * pGlint * glints * 0.34;
      col = mix(col, poolCol, poolBlend * 0.90);
    }

    // Billowing backlit volumetric mist cloud rising from the plunge pool
    float plumeEnv = exp(-pow((fragNorm.y - (poolY + 0.05)) * 4.8, 2.0)) * exp(-uv.x * uv.x * 1.15);
    if (plumeEnv > 0.01) {
      vec2 mp = vec2(uv.x * 1.75, (fragNorm.y - poolY) * 3.4) + u_seed.zw * 0.15;
      float plumeN = 0.5 + 0.5 * natTileFbm(mp, ivec2(6, 6), vec2(0.0, -1.0), 3, 7603);
      vec3 plumeCol = natMixLab(cTeal, natMixLab(cRose, cPearl, 0.58), 0.42 + 0.38 * plumeN);
      col = mix(col, plumeCol * 0.82, clamp(plumeEnv * (0.34 + 0.66 * plumeN) * plumeAmt * 0.74, 0.0, 0.76));
    }

    return natFinish(col, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 190 — Northern Pines Aurora
// ---------------------------------------------------------------------------
const NORTHERN_PINES_AURORA = glsl`
  // Organic natural boreal conifer ridge profile (NO cartoon picket-fence triangles!)
  float npaForestSkyline(float x, float detail, int s) {
    float hill = 0.5 + 0.5 * (0.65 * natNoise1D(x * 0.58, s).x + 0.35 * natNoise1D(x * 1.25 + 3.1, s + 17).x);
    float c1 = natNoise1D(x * 4.8 + 1.7, s + 41).x;
    float c2 = natNoise1D(x * 11.5 + 4.3, s + 83).x;
    float c3 = natNoise1D(x * 23.0 + 8.9, s + 127).x;
    float tufts = 0.036 * smoothstep(-0.35, 0.75, c1)
                + 0.022 * smoothstep(-0.25, 0.85, c2) * (0.55 + 0.45 * detail)
                + 0.011 * smoothstep(-0.15, 0.85, c3) * detail;
    return hill * 0.14 + tufts;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float curtainH = u_p.x;
    float forestH = u_p.y;
    float folds = u_p.z;
    float polarLight = u_p.w;

    vec3 cSkyTop = natLiftStop(natMixLab(u_pal[0], u_pal[2], 0.24), 0.14, 1.06);
    vec3 cSkyMid = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.32), 0.20, 1.08);
    vec3 cSkyHor = natLiftStop(natMixLab(u_pal[1], u_pal[3], 0.30), 0.30, 1.06);

    vec3 cAurLow = natLiftStop(u_pal[3], 0.68, 1.12);
    vec3 cAurMid = natLiftStop(u_pal[1], 0.54, 1.22);
    vec3 cAurHigh = natLiftStop(u_pal[2], 0.54, 1.22);

    float skyY = clamp((fragNorm.y - 0.14) / 0.86, 0.0, 1.0);
    vec3 col = natMixLab(cSkyHor, cSkyMid, smoothstep(0.0, 0.40, skyY));
    col = natMixLab(col, cSkyTop, smoothstep(0.32, 0.96, skyY));

    float skyMist = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.15, skyY * 2.2) + u_seed.xy * 0.2, ivec2(4, 4), vec2(1.0, 0.0), 2, 8009);
    col += natMixLab(cAurMid, cAurHigh, 0.45) * skyMist * 0.055 * polarLight;

    float stars = natStars(uv, 0.68, u_theta * u_wind);
    col += cAurLow * stars * smoothstep(0.08, 0.46, skyY) * 0.40;

    // Sweeping tall vertically-striated polar aurora ribbons arcing over the boreal forest
    vec2 aurUv = vec2(uv.x + (skyY - 0.38) * 0.18, uv.y);
    vec3 aurora = natAuroraCurtains(aurUv, skyY, curtainH * 1.15, folds, polarLight, cAurLow, cAurMid, cAurHigh);
    col += aurora;

    float px = max(1.8 / u_resolution.y, 0.0028);
    vec3 timberMist = natMixLab(cAurMid, cAurHigh, 0.38);
    float centerOpen = exp(-uv.x * uv.x * 1.65);

    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 3.0;
      float scale = mix(1.05, 1.95, depth);
      float x = uv.x * scale + u_seed.x * 0.35 + fi * 4.41;

      float canopy = npaForestSkyline(x, u_complexity, 8101 + i * 53);
      float valleyDip = 0.065 * centerOpen * (0.4 + 0.6 * (1.0 - depth));
      float ridgeY = forestH * mix(0.42, 1.04, depth) - valleyDip + canopy * mix(0.95, 0.70, depth);
      float edgeSoft = px * (1.2 + 2.2 * depth);

      float distCrest = abs(fragNorm.y - (ridgeY + 0.015));
      if (distCrest < 0.16) {
        vec2 mp = vec2(uv.x * (1.3 + 0.5 * depth), fragNorm.y * 4.8) + vec2(fi * 2.1, u_seed.z * 0.2);
        float mistN = 0.5 + 0.5 * natTileFbm(mp, ivec2(4, 4), vec2(1.0, 0.0), 2, 8353 + i * 37);
        float mistBand = exp(-distCrest * mix(16.0, 26.0, 1.0 - depth));
        col += natMixLab(cAurMid, cAurLow, 0.42) * mistBand * (0.4 + 0.6 * mistN) * (0.12 + 0.14 * depth) * polarLight;
      }

      if (fragNorm.y < ridgeY + edgeSoft) {
        float mask = 1.0 - smoothstep(ridgeY - edgeSoft, ridgeY + edgeSoft, fragNorm.y);
        float below = max(ridgeY - fragNorm.y, 0.0);

        float foliageTex = 0.5 + 0.5 * natFbm(vec2(uv.x * (10.0 + 6.0 * u_complexity) + fi * 3.0, fragNorm.y * 22.0), 2, 8501 + i * 29);
        vec3 pineDark = natMixLab(u_pal[0], cSkyMid, 0.16 + 0.22 * depth + 0.08 * foliageTex);
        float aerial = clamp((1.0 - exp(-depth * 1.55)) * 0.70, 0.0, 0.74);
        vec3 ridgeCol = natMixLab(pineDark, timberMist, aerial);

        float rim = exp(-below * 90.0) * (0.35 + 0.65 * depth);
        ridgeCol += natMixLab(cAurLow, cAurHigh, 0.35) * rim * 0.20 * polarLight;
        col = mix(col, ridgeCol, mask);
      }
    }

    if (fragNorm.y < 0.26) {
      float lowN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.5, fragNorm.y * 5.0), ivec2(4, 4), vec2(1.0, 0.0), 2, 8713);
      col = mix(col, timberMist * 0.56, exp(-fragNorm.y * 10.0) * (0.35 + 0.65 * lowN) * 0.42);
    }

    return natFinish(col, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// 237 — Glacier Fjord Glow
// ---------------------------------------------------------------------------
const GLACIER_FJORD_GLOW = glsl`
  vec3 gfgUpperScene(
    vec2 uv,
    float hNorm,
    float summitH,
    float polarGlow,
    float iceFacets,
    vec3 cZenith,
    vec3 cCobalt,
    vec3 cGlacier,
    vec3 cPeach
  ) {
    vec2 sunPos = vec2(0.04, 0.16);
    vec3 col = natTwilightSky(uv, hNorm, sunPos, polarGlow, 0.84, cZenith, cCobalt, natMixLab(cGlacier, cPeach, 0.46), cPeach, 240);
    float px = max(1.6 / u_resolution.y, 0.0024);
    vec3 fjordHaze = natMixLab(cGlacier, cPeach, 0.44);

    // Distant backlit snowy glacier peaks rising in the fjord mouth
    float farX = uv.x * 1.15 + u_seed.x * 0.29;
    float farR = natAlpineRidgeD(farX, u_complexity, 9001).x;
    float farH = 0.08 + summitH * 0.92 * farR;
    if (hNorm < farH + px) {
      float farMask = 1.0 - smoothstep(farH - px, farH + px, hNorm);
      vec3 farWall = natMixLab(cCobalt, fjordHaze, 0.56);
      farWall += cPeach * exp(-max(farH - hNorm, 0.0) * 105.0) * 0.26 * polarGlow;
      col = mix(col, farWall, farMask);
    }

    // 4 staggered asymmetric monumental Norwegian fjord headlands plunging into the water
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float depth = 1.0 - fi / 3.0;
      float side = (mod(fi, 2.0) < 0.5) ? -1.0 : 1.0;

      // Staggered interlocking promontories (asymmetric left/right fjord depth!)
      float channelHalf = mix(0.04, 0.26, 1.0 - depth) + (side > 0.0 ? 0.06 : -0.02);
      float edgeCoord = side * uv.x - channelHalf;
      float cliffRamp = smoothstep(-0.04, 0.36, edgeCoord);
      if (cliffRamp < 0.002) continue;

      float x = uv.x * mix(0.88, 1.48, depth) + u_seed.x * 0.31 + fi * 4.27;
      vec2 rd = natAlpineRidgeD(x, u_complexity, 9109 + i * 59);
      float ridgeH = cliffRamp * (0.20 + summitH * mix(1.18, 1.72, depth) * (0.30 + 0.70 * rd.x));

      if (hNorm < ridgeH + px) {
        float mask = 1.0 - smoothstep(ridgeH - px, ridgeH + px, hNorm);
        float below = max(ridgeH - hNorm, 0.0);

        // Clean sculpted diagonal glacial snowfields & deep translucent blue-teal ice faces
        vec2 iceP = vec2(uv.x * (3.2 + 2.5 * u_complexity) - side * below * 3.6 + fi * 2.7, hNorm * 6.5);
        float f1 = natFbm(iceP, 3, 9311 + i * 31);
        float f2 = natFbm(iceP * 2.1 + vec2(f1 * 0.9, 0.0), 2, 9419 + i * 23);
        float glacierSheet = smoothstep(-0.08, 0.38, f1 * 0.70 + f2 * 0.35);
        float snowCrest = smoothstep(-0.05, 0.35, f2) * exp(-below * 5.8);
        float ridgeSun = exp(-below * 26.0) * clamp(0.5 - side * rd.y * 0.55, 0.0, 1.0);

        vec3 cliffDark = natMixLab(u_pal[0], cCobalt, 0.18 + 0.22 * depth);
        vec3 glacierBlue = natMixLab(cCobalt, cGlacier, 0.52 + 0.38 * glacierSheet);
        vec3 headCol = mix(cliffDark, glacierBlue, glacierSheet * (0.16 + 0.60 * iceFacets));
        headCol += natMixLab(cGlacier, cPeach, 0.55) * (snowCrest * 0.24 + ridgeSun * 0.18) * (0.35 + 0.65 * iceFacets);

        float aerial = clamp((1.0 - exp(-depth * 1.35)) * 0.64, 0.0, 0.70);
        headCol = natMixLab(headCol, fjordHaze, aerial);

        float rim = exp(-below * 120.0) * (0.45 + 0.55 * ridgeSun) * cliffRamp;
        headCol += cPeach * rim * 0.28 * polarGlow;
        col = mix(col, headCol, mask);
      }
    }

    if (hNorm < 0.28) {
      float mistN = 0.5 + 0.5 * natTileFbm(vec2(uv.x * 1.4, hNorm * 5.0) + u_seed.xy * 0.2, ivec2(4, 4), vec2(1.0, 0.0), 2, 9511);
      float mouthMist = exp(-hNorm * 11.5) * (0.4 + 0.6 * mistN) * exp(-uv.x * uv.x * 1.2);
      col = mix(col, fjordHaze, clamp(mouthMist * 0.50 * polarGlow, 0.0, 0.55));
    }
    return col;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float summitH = u_p.x;
    float rippleAmt = u_p.y;
    float polarGlow = u_p.z;
    float iceFacets = u_p.w;

    vec3 cZenith = natLiftStop(natMixLab(u_pal[0], u_pal[1], 0.34), 0.18, 1.08);
    vec3 cCobalt = natLiftStop(u_pal[1], 0.36, 1.14);
    vec3 cGlacier = natLiftStop(u_pal[2], 0.50, 1.14);
    vec3 cPeach = natLiftStop(u_pal[3], 0.66, 1.06);

    float waterline = 0.40;
    float yRel = fragNorm.y - waterline;

    if (yRel >= 0.0) {
      float hNorm = clamp(yRel / (1.0 - waterline), 0.0, 1.0);
      vec3 upper = gfgUpperScene(uv, hNorm, summitH, polarGlow, iceFacets, cZenith, cCobalt, cGlacier, cPeach);
      float stars = natStars(uv, 0.50, u_theta * u_wind);
      upper += cPeach * stars * smoothstep(0.48, 0.92, hNorm) * 0.26;
      return natFinish(upper, 0.105, 0.174);
    }

    float dist = max(-yRel / waterline, 0.002);
    float zPersp = 1.0 / (dist + 0.12);
    vec2 wp = vec2(uv.x * zPersp * 0.50, zPersp * 0.46);

    vec3 wd = natTileFbmD(wp, ivec2(6, 6), vec2(1.0, 1.0), 3, 9613);
    vec2 grad = wd.yz;

    float amp = rippleAmt * (0.015 + 0.048 * dist) * mix(0.65, 1.25, u_complexity);
    vec2 rUv = uv + vec2(grad.x * amp * 0.78, 0.0);
    float rH = clamp(dist * 1.08 + grad.y * amp * 1.02, 0.0, 1.0);
    vec3 refl = gfgUpperScene(rUv, rH, summitH, polarGlow, iceFacets, cZenith, cCobalt, cGlacier, cPeach);

    float fresnel = clamp(0.38 + 0.56 * pow(1.0 - dist, 1.9), 0.24, 0.94);
    vec3 deepFjord = natMixLab(u_pal[0], natMixLab(cCobalt, cGlacier, 0.48), 0.28 + 0.18 * (1.0 - dist));
    vec3 water = mix(deepFjord, refl * 0.86, fresnel);

    float chanMask = exp(-uv.x * uv.x * 2.2) * smoothstep(0.0, 0.18, dist);
    float waveGlint = smoothstep(0.06, 0.56, abs(grad.y) * 0.85 + 0.32 * wd.x);
    water += natMixLab(cGlacier, cPeach, 0.62) * chanMask * (0.12 + 0.34 * waveGlint) * polarGlow * (0.4 + 0.6 * rippleAmt);

    float wMist = exp(-dist * 16.0);
    water = mix(water, natMixLab(cGlacier, cPeach, 0.42) * 0.72, wMist * 0.44);

    return natFinish(water, 0.105, 0.174);
  }
`;

// ---------------------------------------------------------------------------
// Manifest Factory & Export
// ---------------------------------------------------------------------------
const BASE_NATURE_LOOK = {
  version: 1,
  channels: ['E', 'W'] as const,
  nativeRate: 0.38,
  nativeWinding: 2,
  nativeOsc: 0,
  breatheThreshold: 0.25,
  boilThreshold: 3.5,
  bitrateBoost: 1.2,
  defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
  tier: 'supporter' as const,
};

export const WAVE_REBUILD_NATURE_MOUNTAINS_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    ...BASE_NATURE_LOOK,
    id: 117,
    slug: 'misty-mountain-ridges',
    name: 'Misty Mountain Ridges',
    family: 'form',
    composition: 'horizon',
    defaultPaletteId: 67,
    params: [
      param('peak-height', 'Peak Height', 0.16, 0.62, 0.40, true),
      param('fog-density', 'Fog Density', 0, 1, 0.68, true),
      param('ridge-scale', 'Ridge Scale', 1.3, 5.5, 2.6, false),
      param('sky-glow', 'Sky Glow', 0.14, 1, 0.76, false),
    ],
    fragmentSource: NAT_LIB + MISTY_MOUNTAIN_RIDGES,
    tags: ['landscape', 'mountains', 'fog', 'stars', 'nature'],
  },
  {
    ...BASE_NATURE_LOOK,
    id: 118,
    slug: 'mountain-lake-reflection',
    name: 'Mountain Lake Reflection',
    family: 'form',
    composition: 'horizon',
    defaultPaletteId: 62,
    params: [
      param('waterline', 'Waterline', 0.24, 0.56, 0.42, true),
      param('ripple-scale', 'Ripple Scale', 5, 31, 15, true),
      param('shimmer', 'Shimmer', 0, 1, 0.76, false),
      param('mist', 'Mist', 0, 1, 0.58, false),
    ],
    fragmentSource: NAT_LIB + MOUNTAIN_LAKE_REFLECTION,
    tags: ['landscape', 'mountains', 'lake', 'reflection', 'nature'],
  },
  {
    ...BASE_NATURE_LOOK,
    id: 119,
    slug: 'aurora-over-peaks',
    name: 'Aurora Over Peaks',
    family: 'form',
    composition: 'horizon',
    defaultPaletteId: 68,
    params: [
      param('curtain-height', 'Curtain Height', 0.12, 0.45, 0.30, true),
      param('peak-scale', 'Peak Scale', 1.1, 5.8, 2.5, true),
      param('aurora-glow', 'Aurora Glow', 0.20, 1, 0.88, false),
      param('stars', 'Stars', 0, 1, 0.72, false),
    ],
    fragmentSource: NAT_LIB + AURORA_OVER_PEAKS,
    tags: ['landscape', 'mountains', 'aurora', 'night', 'nature'],
  },
  {
    ...BASE_NATURE_LOOK,
    id: 120,
    slug: 'dawn-canyon-horizon',
    name: 'Dawn Canyon Horizon',
    family: 'form',
    composition: 'horizon',
    defaultPaletteId: 66,
    params: [
      param('mesa-scale', 'Mesa Scale', 1.4, 5.6, 2.6, true),
      param('horizon-glow', 'Horizon Glow', 0.18, 1, 0.82, true),
      param('haze-depth', 'Haze Depth', 0, 1, 0.68, false),
      param('warmth', 'Warmth', 0, 1, 0.66, false),
    ],
    fragmentSource: NAT_LIB + DAWN_CANYON_HORIZON,
    tags: ['landscape', 'canyon', 'dawn', 'desert', 'nature'],
  },
  {
    ...BASE_NATURE_LOOK,
    id: 186,
    slug: 'alpine-lake-mirror',
    name: 'Alpine Lake Mirror',
    family: 'form',
    composition: 'horizon',
    defaultPaletteId: 65,
    params: [
      param('relief', 'Peak height', 0.10, 0.36, 0.24, true),
      param('reflection', 'Reflection', 0.2, 1, 0.78, true),
      param('ripple', 'Surface ripple', 0.1, 1, 0.52, false),
      param('mist', 'Shore mist', 0.15, 1, 0.65, false),
    ],
    fragmentSource: NAT_LIB + ALPINE_LAKE_MIRROR,
    tags: ['nature', 'mountains', 'water', 'lake'],
  },
  {
    ...BASE_NATURE_LOOK,
    id: 187,
    slug: 'moonlit-canyon-mist',
    name: 'Moonlit Canyon Mist',
    family: 'haze',
    composition: 'horizon',
    defaultPaletteId: 70,
    params: [
      param('depth', 'Canyon depth', 0.12, 0.36, 0.25, true),
      param('mist', 'Mist banks', 0.2, 1, 0.70, true),
      param('terraces', 'Terrace spacing', 6, 15, 10, false),
      param('rim', 'Moonlit rim', 0.1, 1, 0.68, false),
    ],
    fragmentSource: NAT_LIB + MOONLIT_CANYON_MIST,
    tags: ['nature', 'canyon', 'moonlight', 'haze'],
  },
  {
    ...BASE_NATURE_LOOK,
    nativeWinding: 4,
    id: 188,
    slug: 'ocean-bioluminescence',
    name: 'Ocean Bioluminescence',
    family: 'current',
    composition: 'horizon',
    defaultPaletteId: 63,
    params: [
      param('swell', 'Swell height', 0.015, 0.085, 0.052, true),
      param('plankton', 'Plankton glow', 0.25, 1, 0.86, true),
      param('length', 'Wave spacing', 3.0, 8.0, 5.2, false),
      param('foam', 'Sea foam', 0.05, 1, 0.64, false),
    ],
    fragmentSource: NAT_LIB + OCEAN_BIOLUMINESCENCE,
    tags: ['nature', 'ocean', 'bioluminescence', 'water'],
  },
  {
    ...BASE_NATURE_LOOK,
    nativeWinding: 4,
    id: 189,
    slug: 'waterfall-silk-veil',
    name: 'Waterfall Silk Veil',
    family: 'current',
    composition: 'columns',
    defaultPaletteId: 71,
    params: [
      param('veil', 'Veil width', 0.08, 0.30, 0.18, true),
      param('silk', 'Silk strands', 0.3, 1, 0.84, true),
      param('plume', 'Mist plume', 0.1, 1, 0.72, false),
      param('glints', 'Catchlights', 0.15, 1, 0.72, false),
    ],
    fragmentSource: NAT_LIB + WATERFALL_SILK_VEIL,
    tags: ['nature', 'water', 'waterfall'],
  },
  {
    ...BASE_NATURE_LOOK,
    id: 190,
    slug: 'northern-pines-aurora',
    name: 'Northern Pines Aurora',
    family: 'haze',
    composition: 'horizon',
    defaultPaletteId: 78,
    params: [
      param('curtain', 'Curtain height', 0.08, 0.36, 0.26, true),
      param('ridge', 'Forest height', 0.14, 0.40, 0.26, true),
      param('folds', 'Aurora folds', 4, 14, 8, false),
      param('light', 'Polar light', 0.25, 1, 0.88, false),
    ],
    fragmentSource: NAT_LIB + NORTHERN_PINES_AURORA,
    tags: ['nature', 'evergreen', 'aurora', 'night'],
  },
  {
    ...BASE_NATURE_LOOK,
    id: 237,
    slug: 'glacier-fjord-glow',
    name: 'Glacier Fjord Glow',
    family: 'pane',
    composition: 'horizon',
    defaultPaletteId: 91,
    params: [
      param('summit', 'Summit height', 0.14, 0.42, 0.30, true),
      param('ripple', 'Water ripple', 0.1, 1, 0.50, true),
      param('glow', 'Polar glow', 0.15, 1, 0.78, false),
      param('facets', 'Ice facets', 0.15, 1, 0.72, false),
    ],
    fragmentSource: NAT_LIB + GLACIER_FJORD_GLOW,
    tags: ['mountain', 'water', 'nature', 'glacier'],
  },
] satisfies LookManifest[]);
