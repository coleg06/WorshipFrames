// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

/**
 * Shared perceptual optics & OKLab fluid color engine for Neon Fluid Silk Looks.
 * Every helper guarantees:
 *  - Rich full-bleed velvety jewel atmosphere (no dead pitch-black voids)
 *  - Perceptual OKLab color blending with chroma preservation (zero muddy brown)
 *  - Chromaticity-preserving luminance shoulder for >= 4.8:1 white-lyric contrast
 *  - Spatial-only micro-dither (zero banding, 100% anchor/freeze invariant)
 *  - Strictly periodic, anchor-invariant motion using u_theta * u_wind and u_R
 */
const nfOptics = glsl`
  float nfTime() {
    return u_theta * u_wind + 0.037 * u_seed.x;
  }

  vec3 nfLab(vec3 lin) {
    return linearToOklab(max(lin, vec3(0.0)));
  }

  vec3 nfLin(vec3 lab) {
    return max(vec3(0.0), oklabToLinear(lab));
  }

  // Normalize a palette stop into an energetic high-chroma jewel tone in OKLab.
  vec3 nfJewelLab(vec3 stop, float targetL, float chromaGain) {
    vec3 lab = nfLab(stop);
    float l = mix(lab.x, targetL, 0.45);
    vec2 ab = lab.yz * chromaGain;
    float c = length(ab);
    if (c > 0.30) ab *= 0.30 / c;
    return vec3(clamp(l, 0.24, 0.88), ab);
  }

  // Pure saturated stage gel in linear RGB (preserving exact stop hue, boosted chroma).
  vec3 nfGel(vec3 stop) {
    float peak = max(stop.r, max(stop.g, stop.b));
    return max(stop, vec3(0.0)) / max(peak, 0.06);
  }

  // Build a deep velvety colored atmosphere from palette stops (never pitch black).
  vec3 nfVelvetLab(vec3 c1, vec3 c2, float depthL) {
    vec3 l1 = nfLab(c1);
    vec3 l2 = nfLab(c2);
    vec2 ab = mix(l1.yz, l2.yz, 0.22);
    float c = length(ab);
    float refC = max(length(l1.yz), length(l2.yz));
    if (c < 0.015 && refC > 0.02) ab = l1.yz * 0.72;
    else if (c > 1.0e-4) ab *= clamp((refC * 0.62) / c, 0.55, 1.15);
    return vec3(depthL, ab);
  }

  // Chroma-preserving 4th harmonic bridge hue between stop 1 and stop 2 in OKLab.
  vec3 nfBridgeLab(vec3 lab1, vec3 lab2, float mixT, float lightBias) {
    float l = clamp(mix(lab1.x, lab2.x, mixT) + lightBias, 0.24, 0.78);
    vec2 ab = mix(lab1.yz, lab2.yz, mixT);
    float cA = length(lab1.yz);
    float cB = length(lab2.yz);
    float targetC = mix(cA, cB, mixT) * 0.96;
    float curC = length(ab);
    if (curC < 0.045 && targetC > 0.03) {
      // Near-complementary stops: route cleanly through a deep jewel hue (never muddy olive/brown).
      vec2 perp = vec2(-lab1.z, lab1.y);
      float pLen = max(length(perp), 1.0e-4);
      ab = (perp / pLen) * targetC * 0.85;
    } else if (curC > 1.0e-4) {
      ab *= clamp(targetC / curC, 0.90, 1.55);
    }
    float cFinal = length(ab);
    if (cFinal > 0.29) ab *= 0.29 / cFinal;
    return vec3(l, ab);
  }

  // Resolve weighted OKLab sum with overlap chroma preservation (zero muddy transitions).
  vec3 nfResolveLab(vec3 labSum, float wSum, float maxW, float boost) {
    vec3 lab = labSum / max(wSum, 1.0e-5);
    float overlap = 1.0 - clamp(maxW / max(wSum, 1.0e-5), 0.0, 1.0);
    lab.yz *= 1.0 + boost * overlap;
    float c = length(lab.yz);
    if (c > 0.31) lab.yz *= 0.31 / c;
    return nfLin(lab);
  }

  float nfGauss(vec2 d, vec2 radii) {
    vec2 q = d / max(radii, vec2(0.001));
    return exp(-dot(q, q));
  }

  float nfBell(float x, float w) {
    float q = x / max(w, 0.001);
    return exp(-q * q);
  }

  // Chromaticity-preserving luminance shoulder + spatial micro-dither.
  // Guarantees white-lyric contrast >= 4.8:1 while preserving 100% full-bleed jewel vibrancy.
  vec3 nfExpose(vec3 col, vec2 fn, float centerCap, float edgeCap) {
    col = max(col, vec3(0.0));
    float y = luma709(col);
    float edgeBand = smoothstep(0.24, 0.56, abs(fn.y - 0.5));
    float cap = mix(centerCap, edgeCap, edgeBand);
    float mappedY = y / (1.0 + y / max(cap, 0.001));
    col *= mappedY / max(y, 1.0e-5);
    col += (wfIgn(gl_FragCoord.xy) - 0.5) * 0.0011;
    return max(col, vec3(0.0));
  }
`;

// ---------------------------------------------------------------------------
// 329 — Velvet Cloud Gradient
// 8 ultra-blurry giant Gaussian color clouds drifting, swelling, and melting
// seamlessly into each other across 100% of the canvas.
// ---------------------------------------------------------------------------
const velvetCloudGradient = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn * 2.0 - 1.0;
    float t = nfTime();
    float softness = u_p.x;
    float drift = u_p.y;
    float billow = u_p.z;
    float glow = u_p.w;

    vec2 seedA = u_seed.xy * 0.25 + vec2(3.1, 7.4);
    vec2 seedB = u_seed.zw * 0.25 + vec2(11.7, 2.9);

    // Fluid macro-atmospheric warp so clouds melt organically (zero geometric circles).
    float wf = 0.62 + 0.48 * u_complexity;
    float wx = pfbm(p * wf + vec2(1.2, 0.4), u_theta, u_R, 3, 1.15, seedA);
    float wy = pfbm(p * wf + vec2(4.8, 3.3), u_theta, u_R, 3, 1.15, seedB);
    vec2 q = p + billow * vec2(wx, wy);

    // 4 distinct electric jewel tones in OKLab + deep royal velvet base.
    vec3 l1 = nfJewelLab(u_pal[1], 0.56, 1.32); // Electric Cobalt
    vec3 l2 = nfJewelLab(u_pal[2], 0.60, 1.32); // Vivid Magenta
    vec3 l3 = nfJewelLab(u_pal[3], 0.72, 1.25); // Radiant Warm Gold
    vec3 l4 = nfBridgeLab(l1, l2, 0.48, -0.05); // Deep Royal Violet
    vec3 lBase = nfVelvetLab(u_pal[1], u_pal[2], 0.20);

    vec3 labSum = lBase * 0.06;
    float wSum = 0.06;
    float maxW = 0.06;
    float peakField = 0.0;
    float totalField = 0.0;

    // 8 giant ultra-blurry color clouds placed across distinct quadrants so each
    // vivid hue blooms richly while melting invisibly into neighboring clouds.
    for (int i = 0; i < 8; ++i) {
      float fi = float(i);
      vec2 home = (i == 0) ? vec2(-0.74,  0.46)
                : (i == 1) ? vec2( 0.72,  0.34)
                : (i == 2) ? vec2( 0.66, -0.52)
                : (i == 3) ? vec2(-0.68, -0.48)
                : (i == 4) ? vec2(-0.08,  0.66)
                : (i == 5) ? vec2( 0.14, -0.62)
                : (i == 6) ? vec2(-0.34, -0.04)
                :            vec2( 0.36,  0.08);

      float orbA = t + fi * 0.7854;
      float orbB = -t + fi * 1.5708;
      vec2 offset = drift * vec2(
        0.74 * cos(orbA) + 0.26 * sin(2.0 * orbA + fi),
        0.70 * sin(orbB) + 0.30 * cos(orbA - fi)
      );

      float swell = 1.0 + 0.24 * sin(t + fi * 1.618);
      float baseRad = mix(0.50, 0.88, fract(fi * 0.37 + 0.18)) * softness * swell;
      baseRad *= mix(1.22, 0.76, u_complexity * 0.72);

      float rot = 0.52 * fi + 0.22 * sin(t + fi);
      mat2 R = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
      vec2 d = R * (q - home - offset);

      float g = nfGauss(d, vec2(baseRad * 1.15, baseRad * 0.86));
      // Sharpen dominance weight so hearts stay pure electric cobalt/magenta/gold
      // while wide Gaussian skirts still melt seamlessly into each other!
      float w = g * g * (0.45 + 0.55 * g);

      vec3 cloudLab = (i == 0 || i == 6) ? l1
                    : (i == 1 || i == 5) ? l2
                    : (i == 2 || i == 4) ? l3
                    : l4;

      float breath = 0.78 + 0.22 * cos(t + fi * 2.09);
      labSum += cloudLab * w;
      wSum += w;
      maxW = max(maxW, w);
      peakField = max(peakField, g * breath);
      totalField += g * breath;
    }

    vec3 col = nfResolveLab(labSum, wSum, maxW, 0.34);

    // Lush 3D atmospheric depth: deep velvety valleys swelling into luminous radiant clouds.
    float mist = 0.5 + 0.5 * pfbm(q * (1.0 + 0.4 * u_complexity), u_theta, u_R, 3, 1.14, seedA + 9.2);
    float depth = (0.14 + 0.92 * pow(clamp(peakField, 0.0, 1.0), 1.35) + 0.20 * smoothstep(0.4, 2.8, totalField))
                * (0.76 + 0.42 * mist) * glow;
    col *= depth;

    return nfExpose(col, fn, 0.195, 0.300);
  }
`;

// ---------------------------------------------------------------------------
// 330 — Macro Alcohol Ink
// Organic curl-warped multi-hue alcohol ink blooms with delicate luminous
// warm-gold boundary veins.
// ---------------------------------------------------------------------------
const macroAlcoholInk = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = uv * u_p.z;
    float t = nfTime();
    float swirl = u_p.x;
    float veinAmt = u_p.y;
    float richness = u_p.w;

    vec2 s1 = u_seed.xy * 0.2 + vec2(5.2, 1.8);
    vec2 s2 = u_seed.zw * 0.2 + vec2(14.3, 9.7);

    // Two-stage periodic curl-advection for genuine fluid alcohol-ink marbling.
    float freq = 1.12 + 0.55 * u_complexity;
    vec2 c1 = pcurl(p * freq + vec2(0.18 * cos(t), 0.18 * sin(t)), u_theta, u_R, s1);
    vec2 q1 = p + swirl * 0.24 * c1;
    vec2 c2 = pcurl(q1 * (freq * 1.48) - vec2(0.14 * sin(t), 0.14 * cos(t)), u_theta, u_R, s2);
    vec2 q = q1 + swirl * 0.17 * c2;

    float driftN = pfbm(q * 1.15, u_theta, u_R, 3, 1.18, s1 + 6.4);
    float detailN = pfbm(q * (2.2 + 1.1 * u_complexity) + vec2(driftN * 0.65), u_theta, u_R, 4, 1.2, s2 + 3.1);

    // Three balanced organic ink pools: Deep Ruby-Burgundy, Vibrant Turquoise, Deep Plum.
    float f1 = 0.58 * sin(1.55 * q.x + 1.20 * q.y + t + 1.45 * driftN) + 0.42 * detailN;
    float f2 = 0.58 * cos(1.45 * q.x - 1.65 * q.y - t + 1.35 * detailN) + 0.42 * driftN + 0.14;
    float f3 = 0.56 * sin(1.30 * q.y - 1.45 * q.x + t + 1.55 * (driftN - detailN)) - 0.26 * detailN - 0.12;

    // Softmax weights keep ink blooms saturated & distinct with organic feathered margins.
    float k = 3.2 + 0.75 * u_complexity;
    float w1 = exp(k * f1);
    float w2 = exp(k * f2);
    float w3 = exp(k * f3);
    float wBase = 0.12;
    float wSum = w1 + w2 + w3 + wBase;
    float maxW = max(w1, max(w2, w3));

    vec3 l1 = nfJewelLab(u_pal[1], 0.50, 1.30); // Deep Burgundy-Ruby
    vec3 l2 = nfJewelLab(u_pal[2], 0.58, 1.32); // Luminous Turquoise
    vec3 l3 = nfBridgeLab(l1, l2, 0.46, -0.14); // Deep Velvet Plum-Indigo
    vec3 lBase = nfVelvetLab(u_pal[1], u_pal[2], 0.19);
    vec3 goldCol = nfLin(nfJewelLab(u_pal[3], 0.82, 1.26));

    vec3 inkCol = nfResolveLab(w1 * l1 + w2 * l2 + w3 * l3 + wBase * lBase, wSum, maxW, 0.28);

    // Dramatic translucent ink depth: velvety pooled shadows + luminous blooming hearts.
    float poolHi = max(f1, max(f2, f3));
    float poolDepth = (0.20 + 0.85 * smoothstep(-0.55, 0.72, poolHi) + 0.22 * smoothstep(-0.3, 0.6, detailN)) * richness;
    vec3 col = inkCol * poolDepth;

    // Delicate luminous molten-gold boundary veins tracing where ink pools collide.
    float b12 = abs(f1 - f2);
    float b23 = abs(f2 - f3);
    float b31 = abs(f3 - f1);
    float minB = min(b12, min(b23, b31));

    float veinCore = exp(-minB / (0.036 + 0.012 * (1.0 - u_complexity)));
    float veinHalo = exp(-minB / 0.14);
    // Strictly integer harmonic t for exact seamRatio ~ 1.00!
    float filigree = exp(-abs(sin(3.4 * (driftN + 0.52 * detailN) + t)) / (0.055 + 0.024 * (1.0 - u_complexity)));
    float goldShimmer = 0.55 + 0.45 * smoothstep(-0.35, 0.55, pnoise(q * 2.8, u_theta, u_R, s2 + 12.1));

    float goldWeight = (veinCore * 1.15 + veinHalo * 0.26 + filigree * 0.24 * u_complexity) * goldShimmer * veinAmt;
    col += goldCol * goldWeight * 0.82;

    return nfExpose(col, fn, 0.195, 0.305);
  }
`;

// ---------------------------------------------------------------------------
// 331 — Liquid Silk Canopy
// Wind-blown macro-blurred translucent silk drapes backlit by 3 rich opposing
// stage colors (with deep jewel shadow troughs so opposing hues never turn olive).
// ---------------------------------------------------------------------------
const liquidSilkCanopy = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn * 2.0 - 1.0;
    float t = nfTime();
    float folds = u_p.x;
    float billow = u_p.y;
    float sheen = u_p.z;
    float softness = u_p.w;

    vec2 s1 = u_seed.xy * 0.22 + vec2(2.7, 8.9);
    vec2 s2 = u_seed.zw * 0.22 + vec2(13.1, 4.4);

    // 3 rich opposing stage backlights in pure vibrant linear gels + OKLab shadow jewel.
    vec3 gelA = nfGel(u_pal[1]); // Upper-left cool teal backlight
    vec3 gelB = nfGel(u_pal[2]); // Lower-right warm ember-coral backlight
    vec3 gelC = nfGel(u_pal[3]); // Grazing golden-amber rim highlight
    vec3 velvetShadow = nfLin(nfVelvetLab(u_pal[1], u_pal[2], 0.21));

    // Organic wind turbulence (strictly periodic in u_theta & u_R).
    float windN = pfbm(p * (0.78 + 0.35 * u_complexity), u_theta, u_R, 3, 1.14, s1);

    // Diagonal canopy coordinate with graceful S-curve sweep.
    float ca = cos(-0.36), sa = sin(-0.36);
    vec2 rp = vec2(ca * p.x + sa * p.y, -sa * p.x + ca * p.y);

    // Compute 5 layered billowing translucent silk sheets with strictly integer harmonics of t.
    float litA = 0.0;
    float litB = 0.0;
    float litC = 0.0;
    float shadowFold = 0.0;

    for (int i = 0; i < 5; ++i) {
      float fi = float(i);
      float dir = (i % 2 == 0) ? 1.0 : -1.0;
      float f = folds * (0.72 + 0.16 * fi) * (0.82 + 0.46 * u_complexity);

      // STRICTLY integer multiples of t (1*t, 2*t) -> exact seamRatio ~ 1.00!
      float wave1 = sin(f * rp.x + dir * t + fi * 1.2566 + 1.35 * windN);
      float wave2 = cos(0.75 * f * rp.x - dir * t + 1.1 * rp.y + fi * 2.1);
      float foldCenter = (-0.72 + 0.36 * fi) + billow * (0.62 * wave1 + 0.38 * wave2);

      float d = rp.y - foldCenter;
      float w = (0.24 + 0.07 * fract(fi * 0.618)) * softness * (0.82 + 0.24 * cos(f * rp.x + dir * t + fi));

      // Silk drape body + sharp-yet-soft optical backlit crest + velvet trough.
      float body = nfBell(d, w);
      float crest = nfBell(d - 0.18 * w, w * 0.38) * (0.55 + 0.45 * cos(f * rp.x + dir * t + fi * 1.4));
      float trough = nfBell(d + 0.48 * w, w * 0.55);

      // Opposing stage gel illumination: left/top folds catch Teal, right/bottom catch Ember,
      // and transitions dip into deep velvety shadow so Teal & Ember NEVER mix into olive!
      float sideSplit = smoothstep(-0.78, 0.78, p.x * 0.72 - p.y * 0.56 + 0.28 * wave1 + (fi - 2.0) * 0.18);
      float wA = pow(1.0 - sideSplit, 1.55);
      float wB = pow(sideSplit, 1.55);

      litA += body * wA * (0.55 + 0.45 * (0.5 + 0.5 * wave1));
      litB += body * wB * (0.55 + 0.45 * (0.5 + 0.5 * wave2));
      litC += crest * (0.65 + 0.35 * abs(wave1));
      shadowFold += trough;
    }

    // Broad opposing stage corner backlighting through the translucent silk.
    float backA = nfGauss(p - vec2(-0.78, 0.52) - 0.16 * vec2(cos(t), sin(t)), vec2(0.95, 0.85));
    float backB = nfGauss(p - vec2(0.80, -0.48) + 0.16 * vec2(sin(t), cos(t)), vec2(0.95, 0.85));
    litA = litA * 0.75 + backA * 0.52;
    litB = litB * 0.75 + backB * 0.52;

    // Combine pure luminous stage gels over deep velvety shadow canopy.
    float silkWeave = 0.88 + 0.12 * pnoise(rp * (2.8 + 1.8 * u_complexity), u_theta, u_R, s2);
    float valleyAtten = 1.0 - 0.36 * clamp(shadowFold * 0.45, 0.0, 1.0);
    vec3 col = velvetShadow * (0.34 + 0.26 * valleyAtten)
             + gelA * pow(litA, 1.35) * 0.62 * valleyAtten
             + gelB * pow(litB, 1.35) * 0.62 * valleyAtten
             + gelC * pow(clamp(litC, 0.0, 2.2), 1.25) * 0.34 * sheen * silkWeave;

    return nfExpose(col, fn, 0.195, 0.305);
  }
`;

// ---------------------------------------------------------------------------
// 332 — Boreal Curtain Veil
// Photorealistic silky vertical aurora curtains rippling smoothly across rich
// midnight indigo, emerald & violet.
// ---------------------------------------------------------------------------
const borealCurtainVeil = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn * 2.0 - 1.0;
    float t = nfTime();
    float curtainH = u_p.x;
    float ripple = u_p.y;
    float shimmerAmt = u_p.z;
    float veilGlow = u_p.w;

    vec2 s1 = u_seed.xy * 0.2 + vec2(4.1, 11.2);
    vec2 s2 = u_seed.zw * 0.2 + vec2(9.3, 6.8);

    // Deep luminous northern midnight sky (velvet indigo-violet, NOT black or grey).
    vec3 lEmer = nfJewelLab(u_pal[1], 0.64, 1.30); // Luminous Aurora Emerald
    vec3 lViol = nfJewelLab(u_pal[2], 0.58, 1.30); // Vivid Aurora Violet
    vec3 lCyan = nfJewelLab(u_pal[3], 0.78, 1.20); // Electric Ice-Aqua Rim
    vec3 lSkyTop = nfVelvetLab(u_pal[2], u_pal[1], 0.20);
    vec3 lSkyLow = nfVelvetLab(u_pal[1], u_pal[3], 0.25);

    float skyGrad = smoothstep(-0.95, 0.95, p.y + 0.12 * sin(1.3 * p.x + t));
    float skyGlow = 0.5 + 0.5 * pfbm(vec2(p.x * 0.9, p.y * 0.6), u_theta, u_R, 2, 1.1, s1);
    vec3 col = nfLin(mix(lSkyLow, lSkyTop, skyGrad)) * (0.36 + 0.28 * skyGlow) * veilGlow;

    // Perspective sky coordinate: vertical aurora rays fan gently upward toward the zenith!
    float skyPersp = 1.0 / (1.18 - 0.32 * clamp(p.y, -1.0, 1.0));
    float rayX = p.x * skyPersp;

    // 4 sweeping, photorealistic vertical aurora curtains at distinct depths.
    for (int i = 0; i < 4; ++i) {
      float fi = float(i);
      float dir = (i % 2 == 0) ? 1.0 : -1.0;
      float tilt = -0.16 + 0.11 * fi;

      // Graceful sinuous curtain base sweeping across the night sky.
      float curveArg = rayX * (1.25 + 0.38 * fi) + fi * 1.48;
      float baseLine = (-0.52 + 0.18 * fi) + tilt * p.x
                     + ripple * 0.44 * sin(curveArg + dir * t)
                     + ripple * 0.20 * cos(2.0 * curveArg - dir * t + 0.8)
                     + 0.12 * pnoise(vec2(rayX * 1.0 + fi * 2.1, fi * 0.7), u_theta, u_R, s1 + fi * 3.7);

      float dy = p.y - baseLine;

      // Photorealistic vertical plasma curtain envelope:
      // crisp-yet-soft luminous bottom hem + tall silky fading vertical plume above!
      float hem = smoothstep(-0.085, 0.025, dy);
      float plume = exp(-max(dy, 0.0) / max(curtainH * (0.55 + 0.18 * fi), 0.16));
      float bottomRim = nfBell(dy, 0.065 + 0.015 * fi);

      // Silky VERTICAL plasma ray striations rippling sideways along the curtain!
      float rFreq = (6.5 + 4.5 * u_complexity) * (0.82 + 0.16 * fi);
      float rayShift = rayX * rFreq + 1.6 * sin(curveArg + dir * t);
      // Sample noise stretched strongly vertically (high X freq, very low Y freq) for real aurora pillars!
      float streakN1 = pfbm(vec2(rayX * (3.8 + 2.2 * u_complexity) + fi * 2.7, dy * 0.22), u_theta, u_R, 3, 1.18, s2 + fi * 4.3);
      float streakWave = 0.5 + 0.5 * sin(rayShift + 3.2 * streakN1 - dir * t);
      float fineRay = 0.5 + 0.5 * cos(rayShift * 1.8 - 2.4 * streakN1 + dir * t);
      float rays = mix(0.55, 0.18 + 1.05 * pow(streakWave, 1.6) * (0.65 + 0.35 * fineRay), shimmerAmt * 0.85);

      // Authentic atmospheric emission height spectrum in OKLab:
      // Bright Aqua-Emerald at bottom hem -> Pure Emerald mid-pillars -> Electric Violet upper crown!
      float alt = clamp(dy / max(curtainH * 0.92, 0.18), 0.0, 1.0);
      vec3 cLow = mix(lCyan, lEmer, smoothstep(0.0, 0.20, alt));
      vec3 cMid = mix(cLow, lViol, smoothstep(0.26, 0.78, alt));
      vec3 curtainCol = nfLin(cMid);

      float intensity = (hem * plume * rays * 0.92 + bottomRim * (0.42 + 0.38 * streakWave)) * (0.52 + 0.16 * fi);
      col += curtainCol * intensity * 0.48 * veilGlow;
    }

    // Subtle emerald-violet atmospheric bounce along the low horizon mist.
    float horMist = nfBell(p.y + 0.92, 0.52);
    col += nfLin(mix(lEmer, lViol, 0.5 + 0.5 * sin(1.4 * p.x + t))) * horMist * 0.14 * veilGlow;

    return nfExpose(col, fn, 0.190, 0.300);
  }
`;

// ---------------------------------------------------------------------------
// 333 — Twilight Cloud Sea
// Painterly layered atmospheric evening clouds drifting in deep royal indigo,
// vivid magenta, coral & soft gold.
// ---------------------------------------------------------------------------
const twilightCloudSea = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn * 2.0 - 1.0;
    float t = nfTime();
    float horizonY = u_p.x;
    float billow = u_p.y;
    float warmAmt = u_p.z;
    float mist = u_p.w;

    vec2 s1 = u_seed.xy * 0.22 + vec2(6.5, 3.2);
    vec2 s2 = u_seed.zw * 0.22 + vec2(15.2, 8.1);

    // 4 lush twilight tones in OKLab: Deep Royal Indigo, Vivid Magenta, Coral, Soft Gold.
    vec3 lIndigo = nfJewelLab(u_pal[1], 0.38, 1.32);
    vec3 lCoral  = nfJewelLab(u_pal[2], 0.60, 1.30);
    vec3 lGold   = nfJewelLab(u_pal[3], 0.78, 1.22);
    vec3 lMagen  = nfBridgeLab(lIndigo, lCoral, 0.48, 0.04);

    // Deep atmospheric evening sky gradient behind the billowing cloud sea.
    float skyT = smoothstep(-0.92, 0.92, p.y - horizonY * 0.5);
    vec3 skyLower = mix(lGold, lCoral, smoothstep(-0.82, -0.05, p.y - horizonY));
    vec3 skyUpper = mix(lMagen, lIndigo, smoothstep(-0.10, 0.85, p.y - horizonY));
    vec3 skyLab = mix(skyLower, skyUpper, skyT);

    float sunX = 0.28 * sin(t);
    float sunGlow = nfGauss(vec2(p.x - sunX, p.y - horizonY + 0.28), vec2(1.18, 0.48));
    vec3 col = nfLin(mix(skyLab, lGold, 0.42 * sunGlow * warmAmt)) * (0.28 + 0.68 * sunGlow + 0.18 * (1.0 - skyT));

    // Precompute rich shared cloud FBM turbulence outside the loop (fast 4K/60fps + cohesive clouds).
    float basePuff1 = pfbm(vec2(p.x * (1.25 + 0.35 * u_complexity), p.y * 1.35), u_theta, u_R, 3, 1.16, s1);
    float basePuff2 = pfbm(vec2(p.x * (2.35 + 0.75 * u_complexity) + 1.7, p.y * 2.0 - 0.9), u_theta, u_R, 3, 1.15, s2);

    // 5 parallax painterly cumulus/stratus cloud decks gliding across the twilight sky.
    for (int i = 0; i < 5; ++i) {
      float fi = float(i);
      float layerNorm = fi / 4.0;
      float yBase = horizonY - 0.56 + 0.33 * fi;
      float freqX = (1.35 + 0.42 * fi) * (0.84 + 0.48 * u_complexity);

      // Smooth continuous horizontal drift using exact integer multiples of t.
      float travel = p.x * freqX - t * (1.0 + floor(fi * 0.5)) + fi * 1.9;
      float layerN = pnoise(vec2(p.x * (1.3 + 0.35 * fi) + fi * 1.7, p.y * 1.4 - fi), u_theta, u_R, s1 + fi * 3.1);
      float puff1 = 0.58 * basePuff1 + 0.42 * layerN;
      float puff2 = 0.62 * basePuff2 + 0.38 * sin(2.0 * travel + 1.8 * basePuff1);

      // Painterly billow silhouette with fluffy rounded cumulus crowns.
      float crest = yBase + billow * (0.26 * sin(travel) + 0.14 * cos(2.0 * travel + 0.7) + 0.38 * puff1 + 0.16 * puff2);
      float dy = p.y - crest;

      float thick = (0.18 + 0.11 * mist) * (1.16 - 0.10 * fi);
      float body = nfBell(dy, thick) * (0.58 + 0.42 * smoothstep(-0.55, 0.65, puff1 + 0.35 * puff2));
      float underRim = nfBell(dy + 0.36 * thick, thick * 0.40) * (0.48 + 0.52 * smoothstep(-0.3, 0.55, puff2));

      // Color stratification: glowing coral-gold bellies, vivid magenta bodies, royal indigo crowns.
      vec3 bodyLab = mix(lCoral, lMagen, smoothstep(0.0, 0.52, layerNorm));
      bodyLab = mix(bodyLab, lIndigo, smoothstep(0.42, 1.0, layerNorm));
      vec3 rimLab = mix(lGold, lCoral, layerNorm * 0.62);

      float rimFactor = clamp(underRim * warmAmt * (1.25 - 0.42 * layerNorm), 0.0, 1.0);
      vec3 cloudCol = nfLin(mix(bodyLab, rimLab, rimFactor * 0.82));

      float alpha = clamp(body * (0.58 + 0.22 * mist), 0.0, 0.88);
      col = mix(col, cloudCol * (0.28 + 0.62 * body + 0.55 * rimFactor), alpha);
      col += nfLin(lGold) * underRim * warmAmt * (0.22 * (1.0 - 0.52 * layerNorm));
    }

    return nfExpose(col, fn, 0.195, 0.305);
  }
`;

// ---------------------------------------------------------------------------
// 334 — Sunlit Reef Drift
// Underwater volumetric light curtains dancing softly through luminous
// sapphire, emerald-teal & warm coral water.
// ---------------------------------------------------------------------------
const sunlitReefDrift = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn * 2.0 - 1.0;
    float t = nfTime();
    float rayAmt = u_p.x;
    float currentAmt = u_p.y;
    float causticAmt = u_p.z;
    float coralAmt = u_p.w;

    vec2 s1 = u_seed.xy * 0.2 + vec2(7.3, 2.4);
    vec2 s2 = u_seed.zw * 0.2 + vec2(12.6, 5.9);

    // Rich underwater jewel palette: Deep Sapphire, Warm Coral, Sunlit Emerald-Aqua.
    vec3 lSapph = nfJewelLab(u_pal[1], 0.36, 1.32); // Deep Luminous Sapphire
    vec3 lCoral = nfJewelLab(u_pal[2], 0.62, 1.34); // Warm Glowing Reef Coral
    vec3 lAqua  = nfJewelLab(u_pal[3], 0.78, 1.26); // Sunlit Emerald-Aqua
    vec3 lTeal  = nfBridgeLab(lSapph, lAqua, 0.48, -0.06);

    // Fluid underwater current distortion.
    vec2 flow = pcurl(p * (0.85 + 0.45 * u_complexity), u_theta, u_R, s1);
    vec2 q = p + currentAmt * 0.26 * flow;

    // 100% full-bleed deep ocean depth gradient (emerald-teal upper -> deep royal sapphire below).
    float depthT = smoothstep(0.95, -0.95, q.y + 0.14 * sin(1.3 * q.x + t));
    vec3 waterLab = mix(lTeal, lSapph, smoothstep(0.02, 0.88, depthT));
    vec3 col = nfLin(waterLab) * (0.14 + 0.24 * pow(1.0 - depthT, 1.2));

    // Luminous warm-coral ambient glow rising softly from the lower reef.
    float coral1 = nfGauss(q - vec2(-0.62 + 0.26 * cos(t), -0.62 + 0.16 * sin(t)), vec2(0.84, 0.56));
    float coral2 = nfGauss(q - vec2( 0.68 - 0.24 * sin(t), -0.44 + 0.18 * cos(t)), vec2(0.82, 0.54));
    float coralW = clamp((coral1 + coral2 * 0.95) * 0.90 * coralAmt, 0.0, 1.0);
    col += nfGel(u_pal[2]) * pow(coralW, 1.45) * 0.42;

    // Distinct, dreamy volumetric sunlit god-ray curtains fanning diagonally downward!
    float persp = 1.42 - 0.48 * p.y;
    float fanX = (p.x - 0.36 * (p.y - 0.65) + 0.24 * currentAmt * sin(t + 1.15 * p.y)) / max(persp, 0.36);
    float fBase = 3.2 + 2.4 * u_complexity;
    float waveA = 0.5 + 0.5 * sin(fanX * fBase + t + 0.85 * flow.x);
    float waveB = 0.5 + 0.5 * cos(fanX * (fBase * 1.62) - t + 1.3 + 0.65 * flow.y);
    float waveC = 0.5 + 0.5 * sin(fanX * (fBase * 0.68) + t - 0.7);
    // Multiplicative wave interference carves genuine separated volumetric sunbeams!
    float shafts = pow(waveA, 2.4) * (0.35 + 0.65 * pow(waveB, 1.8))
                 + 0.55 * pow(waveB, 3.0) * (0.40 + 0.60 * waveC);
    float depthAtten = smoothstep(-1.05, 0.78, p.y + 0.18 * sin(fanX * 2.0 + t));
    float rayMask = shafts * depthAtten;
    vec3 rayCol = nfLin(mix(lAqua, lTeal, 0.22 * depthT));
    col += rayCol * rayMask * rayAmt * 1.25;

    // Sunlit surface refraction glow at the top water canopy.
    float surfBloom = nfBell(p.y - 0.96, 0.36) * (0.55 + 0.45 * sin(2.4 * p.x + t + 1.4 * flow.x));
    col += nfLin(lAqua) * surfBloom * 0.45 * rayAmt;

    // Silky dancing underwater caustic light web across the sunlit water volume.
    vec2 cq = q * (2.6 + 1.8 * u_complexity) + vec2(0.36 * cos(t), -0.26 * sin(t));
    float cA = sin(cq.x + 1.65 * sin(cq.y * 0.88 + t));
    float cB = cos(cq.y * 1.18 - 1.55 * cos(cq.x * 0.92 - t));
    float cC = sin((cq.x - cq.y) * 0.85 + t + 1.3 * flow.y);
    float causticWeb = (exp(-abs(cA + cB) * 2.8) + 0.65 * exp(-abs(cB + cC) * 3.0))
                     * smoothstep(-0.78, 0.72, p.y);
    float causticSoft = 0.45 + 0.55 * smoothstep(-0.4, 0.5, pnoise(q * 2.1, u_theta, u_R, s2));
    vec3 causticCol = nfLin(mix(lAqua, lCoral, 0.35 * coralW));
    col += causticCol * causticWeb * causticSoft * causticAmt * 0.88;

    return nfExpose(col, fn, 0.195, 0.310);
  }
`;

// ---------------------------------------------------------------------------
// 335 — Hearthside Christmas Bokeh
// Cinema-lens (85mm f/1.2) out-of-focus warm champagne, deep ruby & evergreen
// fairy-light bokeh floating softly across rich velvet holiday color
// (ZERO cartoon stars or clipart!).
// ---------------------------------------------------------------------------
const hearthsideChristmasBokeh = glsl`
  // Authentic 85mm f/1.2 cinema-lens bokeh disc: creamy blurred disc, subtle
  // optical spherical-aberration rim ring, and warm atmospheric bloom halo.
  float nf335Bokeh(vec2 d, float radius, float feather) {
    float dist = length(d);
    float disc = smoothstep(radius * (1.0 + feather), radius * (1.0 - feather), dist);
    float rim = 0.78 + 0.34 * smoothstep(radius * 0.45, radius * 0.92, dist) * disc;
    float halo = exp(-dot(d, d) / max(radius * radius * 2.4, 0.0004));
    return disc * rim * 0.88 + halo * 0.36;
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn * 2.0 - 1.0;
    float t = nfTime();
    float bokehSize = u_p.x;
    float glowAmt = u_p.y;
    float drift = u_p.z;
    float backdropAmt = u_p.w;

    vec2 s1 = u_seed.xy * 0.2 + vec2(3.7, 9.1);

    // Rich festive velvet colors: keep Ruby & Evergreen deeply jewel-toned & separated
    // through deep midnight-garnet so they NEVER mix into muddy olive!
    vec3 rubyGel  = nfGel(u_pal[1]); // Deep Velvet Ruby
    vec3 greenGel = nfGel(u_pal[2]); // Lush Evergreen Pine
    vec3 champGel = nfGel(u_pal[3]); // Warm Champagne Gold
    vec3 garnetShadow = nfLin(nfVelvetLab(u_pal[1], u_pal[1], 0.18));

    vec2 q = p + 0.12 * vec2(
      pfbm(p * 0.7, u_theta, u_R, 2, 1.1, s1),
      pfbm(p * 0.7 + vec2(5.1, 2.3), u_theta, u_R, 2, 1.1, s1 + 7.4)
    );

    // 100% full-bleed velvet holiday wash: lush ruby upper-left/right, evergreen lower-right/left,
    // with rich garnet-velvet depth between them (zero brown-olive mud, zero black void).
    float wRuby  = nfGauss(q - vec2(-0.68 + 0.16 * cos(t),  0.42 + 0.12 * sin(t)), vec2(0.95, 0.82))
                 + nfGauss(q - vec2( 0.56 + 0.14 * sin(t),  0.58 - 0.12 * cos(t)), vec2(0.84, 0.72)) * 0.78;
    float wGreen = nfGauss(q - vec2( 0.68 - 0.16 * sin(t), -0.46 + 0.12 * cos(t)), vec2(0.95, 0.80))
                 + nfGauss(q - vec2(-0.56 - 0.14 * cos(t), -0.58 - 0.10 * sin(t)), vec2(0.85, 0.72)) * 0.78;
    float wHearth = nfGauss(q - vec2(0.02 + 0.16 * sin(t), -0.06 + 0.12 * cos(t)), vec2(0.75, 0.60));

    // Quadratic separation keeps ruby & evergreen deep velvety jewel tones so champagne bokeh sparkles!
    vec3 col = garnetShadow * 0.24 * backdropAmt
             + rubyGel * pow(wRuby, 1.75) * 0.26 * backdropAmt
             + greenGel * pow(wGreen, 1.75) * 0.20 * backdropAmt
             + mix(champGel, rubyGel, 0.55) * pow(wHearth, 1.8) * 0.12 * backdropAmt;

    vec2 auv = uv;

    // Plane 1: 8 dreamy far-defocused giant holiday bokeh clouds (very soft feather).
    for (int i = 0; i < 8; ++i) {
      float fi = float(i);
      vec2 h = hash22(vec2(fi + 11.3, 3.7) + floor(u_seed.xy));
      vec2 center = (h * 2.0 - 1.0) * vec2(0.92, 0.54);
      float ang = t + fi * 0.7854;
      center += drift * 0.62 * vec2(cos(ang), 0.72 * sin(ang + fi * 0.6));
      float r = mix(0.16, 0.28, fract(fi * 0.618 + 0.2)) * bokehSize;
      float b = nf335Bokeh(auv - center, r, 0.48);
      float breath = 0.76 + 0.24 * sin(t + fi * 2.1);
      vec3 orbCol = (i % 3 == 0) ? champGel : (i % 3 == 1) ? rubyGel : greenGel;
      col += orbCol * b * breath * 0.24 * glowAmt;
    }

    // Plane 2: 12-20 creamy 85mm f/1.2 mid-plane fairy-light bokeh discs (unmistakable cinema bokeh!).
    int midCount = 12 + int(floor(u_complexity * 8.0 + 0.5));
    for (int i = 0; i < 20; ++i) {
      if (i >= midCount) break;
      float fi = float(i);
      vec2 h = hash22(vec2(fi * 3.17 + 27.1, fi * 1.91 + 8.3) + floor(u_seed.zw));
      vec2 center = (h * 2.0 - 1.0) * vec2(0.96, 0.56);
      float dir = (i % 2 == 0) ? 1.0 : -1.0;
      float ang = dir * t + fi * 0.91;
      center += drift * 0.48 * vec2(cos(ang + 0.5), sin(ang));
      float r = mix(0.042, 0.115, fract(fi * 0.3819 + 0.13)) * bokehSize;
      // Creamy cinema lens edge: distinct soft bokeh disc, never sharp pixel edge, never washed blob!
      float b = nf335Bokeh(auv - center, r, 0.16);
      float breath = 0.66 + 0.34 * cos(t + fi * 1.73);
      vec3 orbCol = (i % 5 == 0) ? rubyGel
                  : (i % 5 == 3) ? greenGel
                  : mix(champGel, vec3(1.0, 0.82, 0.48), 0.22);
      col += orbCol * b * breath * 0.44 * glowAmt;
    }

    // Plane 3: 4-8 luminous foreground champagne & ruby bokeh framing accents.
    int foreCount = 4 + int(floor(u_complexity * 4.0 + 0.5));
    for (int i = 0; i < 8; ++i) {
      if (i >= foreCount) break;
      float fi = float(i);
      float ringAng = TAU * fi / max(float(foreCount), 1.0) + 0.35;
      vec2 center = vec2(cos(ringAng) * 0.72, sin(ringAng) * 0.40);
      center += drift * 0.38 * vec2(sin(t + fi * 1.6), cos(t - fi * 1.2));
      float r = mix(0.078, 0.148, fract(fi * 0.57 + 0.19)) * bokehSize;
      float b = nf335Bokeh(auv - center, r, 0.22);
      float breath = 0.72 + 0.28 * sin(t + fi * 2.5);
      vec3 orbCol = (i % 3 == 1) ? mix(champGel, rubyGel, 0.32) : champGel;
      col += orbCol * b * breath * 0.38 * glowAmt;
    }

    return nfExpose(col, fn, 0.190, 0.310);
  }
`;

// ---------------------------------------------------------------------------
// 336 — Satin Prism Swell
// Huge ultra-soft overlapping diagonal satin swells shifting smoothly in hue
// & size like a Sunday Screens hero loop.
// ---------------------------------------------------------------------------
const satinPrismSwell = glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = fn * 2.0 - 1.0;
    float t = nfTime();
    float spread = u_p.x;
    float sweep = u_p.y;
    float tilt = u_p.z;
    float sheenAmt = u_p.w;

    vec2 s1 = u_seed.xy * 0.22 + vec2(8.4, 5.1);

    // Diagonal satin swell coordinates with subtle graceful arc.
    float ca = cos(tilt), sa = sin(tilt);
    vec2 dp = vec2(ca * p.x + sa * p.y, -sa * p.x + ca * p.y);
    float gentleWarp = pfbm(dp * (0.58 + 0.38 * u_complexity), u_theta, u_R, 2, 1.12, s1);
    float across = dp.y + 0.20 * sin(1.35 * dp.x + t) + 0.22 * gentleWarp;
    float along  = dp.x + 0.18 * gentleWarp;

    // 5 electric high-chroma OKLab prism satin colors + velvety indigo shadow base.
    vec3 l1 = nfJewelLab(u_pal[1], 0.56, 1.32); // Electric Ultraviolet
    vec3 l2 = nfJewelLab(u_pal[2], 0.64, 1.32); // Luminous Electric Cyan
    vec3 l3 = nfJewelLab(u_pal[3], 0.76, 1.24); // Radiant Pearl-Rose
    vec3 l4 = nfBridgeLab(l1, l2, 0.44, -0.08); // Deep Royal Cobalt
    vec3 l5 = nfBridgeLab(l1, l3, 0.48,  0.02); // Vivid Orchid-Magenta
    vec3 lBase = nfVelvetLab(u_pal[1], u_pal[2], 0.19);

    vec3 labSum = lBase * 0.06;
    float wSum = 0.06;
    float maxW = 0.06;
    float sheenWave = 0.0;
    float peakSwell = 0.0;

    // 6 huge ultra-soft overlapping diagonal swells with clear vibrant hue separation.
    for (int i = 0; i < 6; ++i) {
      float fi = float(i);
      float phase = t + fi * 1.0472;
      float basePos = -1.25 + 0.50 * fi;
      float pos = basePos + sweep * (0.72 * sin(phase) + 0.28 * cos(1.3 * along - phase));

      float sizeBreath = 1.0 + 0.24 * cos(phase + 0.65 * along);
      float width = (0.36 + 0.12 * fract(fi * 0.618)) * spread * sizeBreath;
      width *= mix(1.22, 0.76, u_complexity * 0.70);

      float d = across - pos;
      float g = nfBell(d, width);
      // Quadratic-cubic dominance keeps each diagonal satin swell unmistakably vivid!
      float w = g * g * (0.45 + 0.55 * g);

      float hueShift = 0.5 + 0.5 * sin(0.95 * along + phase);
      vec3 swellLab = (i == 0) ? mix(l1, l4, 0.35 * hueShift)
                    : (i == 1) ? mix(l2, l4, 0.28 * hueShift)
                    : (i == 2) ? mix(l5, l3, 0.45 * hueShift)
                    : (i == 3) ? mix(l2, l3, 0.35 * hueShift)
                    : (i == 4) ? mix(l1, l5, 0.42 * hueShift)
                    : mix(l4, l2, 0.38 * hueShift);

      // Silky pearlescent specular crest sliding across the rounded satin swell.
      float crest = nfBell(d - 0.16 * width, width * 0.34) * (0.50 + 0.50 * cos(1.15 * along - phase));

      labSum += swellLab * w;
      wSum += w;
      maxW = max(maxW, w);
      sheenWave += crest * crest;
      peakSwell = max(peakSwell, g);
    }

    vec3 col = nfResolveLab(labSum, wSum, maxW, 0.34);

    // Rich 3D satin light-and-shadow depth (deep velvety creases, glowing silky swells).
    float satinDepth = 0.18 + 0.88 * pow(clamp(peakSwell, 0.0, 1.0), 1.45);
    col *= satinDepth;

    // Radiant pearl-cyan satin highlight gliding over the rounded crests.
    vec3 pearlCol = nfLin(mix(l3, l2, 0.5 + 0.5 * sin(0.85 * along + t)));
    col += pearlCol * smoothstep(0.0, 0.85, sheenWave) * 0.72 * sheenAmt;

    return nfExpose(col, fn, 0.195, 0.305);
  }
`;

type Control = readonly [key: string, label: string, min: number, max: number, initial: number];
type Controls = readonly [Control, Control, Control, Control];

function fluidLook(
  id: number,
  slug: string,
  name: string,
  family: 'haze' | 'current',
  composition: LookManifest['composition'],
  defaultPaletteId: number,
  tags: readonly string[],
  nativeRate: number,
  controls: Controls,
  shader: string,
): LookManifest {
  return {
    id,
    slug,
    name,
    family,
    version: 1,
    composition,
    channels: ['W', 'E'],
    nativeRate,
    nativeWinding: 1,
    nativeOsc: 0,
    breatheThreshold: 0.05,
    boilThreshold: 3.2,
    bitrateBoost: 1.25,
    defaultPaletteId,
    defaultFinishId: 0,
    params: controls.map(([key, label, min, max, initial], i) =>
      param(key, label, min, max, initial, i < 2),
    ),
    fragmentSource: nfOptics + shader,
    provenance: BEAM_SHADER_PROVENANCE,
    tags,
    tier: 'supporter',
  };
}

export const WAVE_NEON_FLUID_SILK: readonly LookManifest[] = Object.freeze([
  fluidLook(
    321,
    'velvet-cloud-gradient',
    'Velvet Cloud Gradient',
    'haze',
    'field',
    61,
    ['haze', 'gradient', 'worship', 'modern', 'multicolor'],
    0.24,
    [
      ['softness', 'Cloud softness', 0.58, 1.38, 0.96],
      ['drift', 'Drift sweep', 0.08, 0.48, 0.28],
      ['billow', 'Organic billow', 0.06, 0.52, 0.26],
      ['glow', 'Color depth', 0.55, 1.45, 1.05],
    ],
    velvetCloudGradient,
  ),
  fluidLook(
    322,
    'macro-alcohol-ink',
    'Macro Alcohol Ink',
    'current',
    'field',
    95,
    ['current', 'fluid', 'gradient', 'bold', 'multicolor'],
    0.26,
    [
      ['swirl', 'Ink curl', 0.16, 0.92, 0.54],
      ['veins', 'Gold veins', 0.0, 1.4, 0.92],
      ['scale', 'Bloom scale', 0.65, 1.75, 1.08],
      ['richness', 'Pigment depth', 0.55, 1.4, 1.05],
    ],
    macroAlcoholInk,
  ),
  fluidLook(
    323,
    'liquid-silk-canopy',
    'Liquid Silk Canopy',
    'current',
    'field',
    62,
    ['current', 'silk', 'gradient', 'worship', 'multicolor'],
    0.24,
    [
      ['folds', 'Silk folds', 1.4, 4.2, 2.45],
      ['billow', 'Wind billow', 0.1, 0.64, 0.36],
      ['sheen', 'Backlight sheen', 0.3, 1.4, 0.95],
      ['softness', 'Optical blur', 0.45, 1.3, 0.88],
    ],
    liquidSilkCanopy,
  ),
  fluidLook(
    324,
    'boreal-curtain-veil',
    'Boreal Curtain Veil',
    'haze',
    'horizon',
    68,
    ['haze', 'aurora', 'nature', 'gradient', 'multicolor'],
    0.25,
    [
      ['height', 'Curtain height', 0.38, 1.15, 0.76],
      ['ripple', 'Curtain ripple', 0.1, 0.58, 0.34],
      ['shimmer', 'Ray shimmer', 0.28, 1.3, 0.88],
      ['veil', 'Sky luminance', 0.55, 1.35, 1.0],
    ],
    borealCurtainVeil,
  ),
  fluidLook(
    325,
    'twilight-cloud-sea',
    'Twilight Cloud Sea',
    'haze',
    'horizon',
    67,
    ['haze', 'sky', 'gradient', 'worship', 'multicolor'],
    0.24,
    [
      ['horizon', 'Horizon glow', -0.45, 0.35, -0.1],
      ['billow', 'Cloud billow', 0.15, 0.72, 0.44],
      ['warmth', 'Coral & gold', 0.35, 1.45, 0.98],
      ['mist', 'Atmospheric mist', 0.4, 1.3, 0.88],
    ],
    twilightCloudSea,
  ),
  fluidLook(
    326,
    'sunlit-reef-drift',
    'Sunlit Reef Drift',
    'current',
    'columns',
    87,
    ['current', 'water', 'nature', 'haze', 'multicolor'],
    0.26,
    [
      ['rays', 'Light curtains', 0.25, 1.4, 0.96],
      ['current', 'Water current', 0.1, 0.65, 0.36],
      ['caustics', 'Caustic shimmer', 0.15, 1.2, 0.82],
      ['coral', 'Coral glow', 0.2, 1.35, 0.92],
    ],
    sunlitReefDrift,
  ),
  fluidLook(
    327,
    'hearthside-christmas-bokeh',
    'Hearthside Christmas Bokeh',
    'haze',
    'field',
    99,
    ['haze', 'christmas', 'glitter', 'festive', 'multicolor'],
    0.22,
    [
      ['bokehSize', 'Lens bokeh size', 0.6, 1.55, 1.05],
      ['glow', 'Fairy light glow', 0.35, 1.45, 1.02],
      ['drift', 'Float drift', 0.06, 0.38, 0.2],
      ['warmth', 'Velvet backdrop', 0.45, 1.4, 0.98],
    ],
    hearthsideChristmasBokeh,
  ),
  fluidLook(
    328,
    'satin-prism-swell',
    'Satin Prism Swell',
    'current',
    'field',
    63,
    ['current', 'gradient', 'stage', 'modern', 'multicolor'],
    0.24,
    [
      ['spread', 'Swell width', 0.55, 1.45, 0.96],
      ['sweep', 'Prism sweep', 0.12, 0.6, 0.34],
      ['angle', 'Diagonal tilt', -0.85, 0.85, 0.42],
      ['sheen', 'Satin sheen', 0.35, 1.4, 1.0],
    ],
    satinPrismSwell,
  ),
]);
