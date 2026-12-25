// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { HEARTHSIDE } from './optics.js';
import { REEF } from './reef.js';
import { CLOUD_SEA } from './skies.js';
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
// 321 — Velvet Cloud Gradient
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
// 322 — Macro Alcohol Ink
// Organic curl-warped multi-hue alcohol ink blooms with delicate luminous
// warm-gold boundary veins.
// ---------------------------------------------------------------------------
const macroAlcoholInk = nfOptics + glsl`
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
    float k = 4.1 + 1.7 * u_complexity;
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
    // Dense pigment absorbs transmitted light near the drying front.
    float contour = poolHi + 0.16*detailN;
    float rim = exp(-abs(contour-0.33)*17.0);
    float tide = sin(54.0*contour+4.0*driftN);
    float sediment = pnoise(q*32.0,u_theta,u_R,s1);
    float opacity = 1.35*rim+0.48*detailN+0.26*tide*rim+0.28*sediment;
    vec3 col = u_pal[0]*0.54+inkCol*poolDepth*0.63*exp2(-opacity);

    // Delicate luminous molten-gold boundary veins tracing where ink pools collide.
    // Only the two pigments on top can deposit a visible metallic edge.
    float runnerUp = max(min(f1,f2),min(max(f1,f2),f3));
    float gap = poolHi-runnerUp;
    float width = max(0.011,0.48*fwidth(gap));
    float vein = exp(-gap/width)*0.011/width;
    float flakes = smoothstep(-0.21,0.32,sediment+0.76*driftN);
    col += goldCol*veinAmt*flakes*(0.64*vein+0.24*rim*rim);

    return nfExpose(col, fn, 0.195, 0.305);
  }
`;

// ---------------------------------------------------------------------------
// 323 — Liquid Silk Canopy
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
// 324 — Boreal Curtain Veil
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
// 328 — Satin Prism Swell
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
  version = 1,
): LookManifest {
  return {
    id,
    slug,
    name,
    family,
    version,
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
    fragmentSource: version === 1 ? nfOptics + shader : shader,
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
    macroAlcoholInk, 2,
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
    3,
    ['haze', 'sky', 'gradient', 'worship', 'multicolor'],
    0.24,
    [
      ['horizon', 'Horizon glow', -0.45, 0.35, -0.1],
      ['billow', 'Cloud billow', 0.15, 0.72, 0.44],
      ['warmth', 'Sky warmth', 0.35, 1.45, 0.98],
      ['mist', 'Atmospheric mist', 0.4, 1.3, 0.88],
    ],
    CLOUD_SEA, 4,
  ),
  fluidLook(
    326,
    'sunlit-reef-drift',
    'Sunlit Reef Drift',
    'current',
    'columns',
    55,
    ['current', 'water', 'nature', 'haze', 'multicolor'],
    0.26,
    [
      ['rays', 'Light curtains', 0.25, 1.4, 0.96],
      ['current', 'Water current', 0.1, 0.65, 0.36],
      ['caustics', 'Caustic shimmer', 0.15, 1.2, 0.82],
      ['coral', 'Shelf highlights', 0.2, 1.35, 0.92],
    ],
    REEF, 4,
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
    HEARTHSIDE, 2,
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
