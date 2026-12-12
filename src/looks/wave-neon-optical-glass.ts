// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

/**
 * Neon Creative Studio — Wave: Optical Prism, Frosted Glass & Architectural Light
 * Looks 313–320.
 *
 * Eight optical-physics Looks filling 100% of the canvas with rich, luminous,
 * high-chroma jewel atmospheres, OKLab perceptual color blending, chromatic
 * dispersion, and comfortable white-lyric contrast (>= 4.8:1).
 *
 * Loop contract:
 *   - Uses strictly periodic uniforms: u_theta, u_R, u_wind, u_osc.
 *   - Anchor-invariant at u_theta = 0 across all speeds.
 *   - Byte-exact loop closure (phase 0 === phase 1) and exact zero-speed freeze.
 */

import { ACRYLIC, BOKEH_CURTAIN, DICHROIC, NAVE } from './optics.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const OPTICAL_KIT = glsl`
  vec3 ogLab(vec3 c) {
    return linearToOklab(max(c, vec3(0.0)));
  }

  vec3 ogLin(vec3 lab) {
    return max(oklabToLinear(lab), vec3(0.0));
  }

  vec3 ogMixLab(vec3 a, vec3 b, float t) {
    return ogLin(mix(ogLab(a), ogLab(b), clamp(t, 0.0, 1.0)));
  }

  // Peak-normalized pure stage gel: keeps maximum chromaticity for every stop.
  vec3 ogGel(vec3 stop) {
    vec3 s = max(stop, vec3(0.0));
    float peak = max(s.r, max(s.g, s.b));
    return s / max(peak, 0.04);
  }

  // Re-light a palette stop to a target Oklab lightness with vivid chroma.
  vec3 ogTone(vec3 stop, float targetL, float satMul) {
    vec3 lab = ogLab(stop);
    float chromaScale = min(pow(clamp(targetL / max(lab.x, 0.03), 0.25, 6.0), 0.48), 1.55);
    return ogLin(vec3(clamp(targetL, 0.02, 0.94), lab.yz * (chromaScale * satMul)));
  }

  // Keep two jewel stops perceptually distinct even on narrow palettes.
  vec3 ogSplitHue(vec3 primary, vec3 secondary, float minSepRad) {
    vec3 la = ogLab(primary);
    vec3 lb = ogLab(secondary);
    float ca = length(la.yz), cb = length(lb.yz);
    if (ca > 0.02 && cb > 0.02) {
      float ha = atan(la.z, la.y), hb = atan(lb.z, lb.y);
      float dh = hb - ha;
      dh -= TAU * floor((dh + PI) / TAU);
      if (abs(dh) < minSepRad) {
        float sg = dh >= 0.0 ? 1.0 : -1.0;
        hb = ha + sg * minSepRad;
        lb.yz = cb * vec2(cos(hb), sin(hb));
      }
    }
    return ogLin(lb);
  }

  // Rich, deep jewel atmospheric velvet ground (never dead #000, never foggy grey).
  // Sits at linear luma ~0.015-0.032 so bright prism optics soar with 10:1+ depth!
  vec3 ogJewelGround(vec2 uv, float phaseAngle) {
    vec3 deep1 = ogTone(u_pal[1], 0.22, 1.30);
    vec3 deep2 = ogTone(ogSplitHue(u_pal[1], u_pal[2], 1.15), 0.20, 1.25);
    vec3 base0 = ogTone(u_pal[0], 0.13, 1.15);
    float g1 = smoothstep(-1.0, 1.0, uv.x * 0.72 - uv.y * 0.48 + 0.18 * sin(phaseAngle));
    float g2 = smoothstep(-0.9, 0.9, uv.y * 0.65 + uv.x * 0.35 + 0.15 * cos(phaseAngle));
    vec3 jewel = ogMixLab(deep1, deep2, g1);
    return ogMixLab(base0, jewel, 0.62 + 0.26 * g2);
  }

  // Chromaticity-preserving C1 exposure keeping 95th-percentile luma comfortably
  // readable behind white lyrics (>= 4.8:1 across whole & center) while letting
  // rich jewel colors stay saturated and pinpoint speculars sparkle!
  vec3 ogExpose(vec3 body, vec3 sparkle, vec2 fn, float centerCap, float edgeCap) {
    body = max(body, vec3(0.0));
    sparkle = max(sparkle, vec3(0.0));
    float y = luma709(body);
    float edge = smoothstep(0.28, 0.50, abs(fn.y - 0.5));
    float cap = mix(centerCap, edgeCap, edge);
    float knee = cap * 0.48;
    float yOut = y <= knee
      ? y
      : knee + (cap - knee) * (1.0 - exp(-(y - knee) / max(cap - knee, 1e-4)));
    vec3 res = body * (yOut / max(y, 1e-5));
    // Preserve & subtly enrich saturation under filmic shoulder roll-off.
    float comp = clamp((y - knee) / max(cap, 1e-4), 0.0, 1.0);
    float yr = luma709(res);
    res = max(mix(vec3(yr), res, 1.0 + 0.20 * comp), vec3(0.0));
    // Add pinpoint optical sparkle with a gentle ceiling, then apply a final
    // soft-knee lyric guard so p95 luminance always clears >= 4.8:1 effortlessly.
    float sy = luma709(sparkle);
    float sCap = 0.11;
    float sOut = sCap * (1.0 - exp(-sy / sCap));
    res += sparkle * (sOut / max(sy, 1e-5));
    float yFinal = luma709(res);
    float hardCeil = mix(0.156, 0.164, edge);
    if (yFinal > hardCeil * 0.72) {
      float k2 = hardCeil * 0.72;
      float yClamped = k2 + (hardCeil - k2) * (1.0 - exp(-(yFinal - k2) / max(hardCeil - k2, 1e-4)));
      res *= yClamped / max(yFinal, 1e-5);
    }
    // Static spatial IGN micro-dither (zero banding, frame-independent).
    float d = (wfIgn(gl_FragCoord.xy + u_seed.xy * 13.71) - 0.5) * (0.95 / 255.0);
    return max(res + d * smoothstep(0.002, 0.015, luma709(res)), vec3(0.0));
  }

  mat2 ogRot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }
`;

// ---------------------------------------------------------------------------
// 313 · Chromatic Caustic Pool
// ---------------------------------------------------------------------------

const CHROMATIC_CAUSTIC_POOL_SOURCE = glsl`
  // Physically inspired cellular refractive water caustic network.
  // Returns x = sharp glowing caustic ridge, y = softer secondary convergence web.
  vec2 cpCausticField(vec2 p, float t, float focus, float detail) {
    vec2 q = p;
    vec2 swirl = pcurl(p * 0.32, u_theta, u_R * 0.95, u_seed.xy) * 0.22;
    q += swirl;

    // Iterative trigonometric refractive wave convergence (classic optical caustic web).
    float inten = 1.0;
    float minRidge = 10.0;
    vec2 acc = q;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float ang = fi * 0.82 + 0.35;
      acc = ogRot(ang) * acc;
      float harm = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
      vec2 wave = vec2(
        sin(acc.y * (1.65 + 0.22 * fi) + t * harm + cos(acc.x * 1.4 - t * harm)),
        cos(acc.x * (1.65 + 0.22 * fi) - t * harm + sin(acc.y * 1.4 + t * harm))
      );
      acc += wave * (0.48 + 0.16 * detail);
      float ridge = abs(sin(acc.x + wave.y * 0.8) + cos(acc.y - wave.x * 0.8));
      minRidge = min(minRidge, ridge);
      float w = (i == 3) ? mix(0.25, 1.0, detail) : 1.0;
      inten += w * (1.0 / (0.16 + ridge * ridge * (2.4 + 1.2 * focus)));
      acc *= 1.18 + 0.12 * detail;
    }
    // Crisp slender glowing caustic filaments over deep luminous sapphire water!
    float sharp = pow(clamp((inten - 4.8) / 8.5, 0.0, 1.15), 2.1 + 0.45 * focus);
    float crispCell = exp(-minRidge * minRidge * (11.0 + 6.5 * focus));
    float softWeb = clamp((inten - 2.8) / 7.5, 0.0, 1.0);
    return vec2(clamp(sharp * 0.65 + crispCell * 0.72, 0.0, 1.25), softWeb);
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float t = u_theta * u_osc;
    float scale = u_p.x;
    float disp = u_p.y;
    float focus = u_p.z;
    float depthGlow = u_p.w;

    vec2 p = uv * scale;

    // Deep luminous sapphire-teal water volume (rich jewel darks, NEVER muddy or washed!).
    float swellA = 0.5 + 0.5 * pfbm(uv * 1.45, u_theta, u_R, 3, 1.12, u_seed.xy);
    float swellB = 0.5 + 0.5 * pfbm(uv * 2.1 + vec2(3.1, -2.2), u_theta, u_R * 1.1, 3, 1.1, u_seed.zw);

    vec3 gelCyan = ogGel(u_pal[1]);
    vec3 gelMag  = ogGel(ogSplitHue(u_pal[1], u_pal[2], 1.2));
    vec3 gelGold = ogGel(u_pal[3]);

    // Deep sapphire/teal water bed with glowing emerald-sapphire depth swells.
    vec3 deepBed = ogTone(u_pal[0], 0.10, 1.25);
    vec3 deepSapphire = ogTone(u_pal[1], 0.21 + 0.09 * depthGlow, 1.38);
    vec3 deepPlum = ogTone(ogSplitHue(u_pal[1], u_pal[2], 1.2), 0.19 + 0.08 * depthGlow, 1.32);

    float zoneSplit = smoothstep(-0.75, 0.75, uv.x * 0.65 - uv.y * 0.45 + 0.35 * (swellB - 0.5));
    vec3 water = ogMixLab(deepSapphire, deepPlum, zoneSplit * 0.50);
    water = ogMixLab(deepBed, water, 0.50 + 0.46 * swellA);

    // Chromatic refractive dispersion direction driven by local wave slope.
    vec2 slope = pcurl(p * 0.5, u_theta, u_R, u_seed.zw);
    vec2 dispVec = normalize(slope + vec2(0.45, 0.28)) * disp;

    // Sample caustic network at 3 dispersed wavelengths (cyan / magenta / gold)!
    vec2 cCyan = cpCausticField(p - dispVec * 1.45, t, focus, u_complexity);
    vec2 cMag  = cpCausticField(p, t, focus, u_complexity);
    vec2 cGold = cpCausticField(p + dispVec * 1.45, t, focus * 1.08, u_complexity);

    // Soft glowing underwater sub-surface scatter from blurred caustics.
    vec3 subGlow = gelCyan * (cCyan.y * 0.055) + gelMag * (cMag.y * 0.040);
    vec3 body = water + subGlow * (0.45 + 0.75 * depthGlow);

    // Crisp luminous prismatic caustic webs!
    body += gelCyan * (cCyan.x * 0.19);
    body += gelMag  * (cMag.x  * 0.17);
    body += gelGold * (cGold.x * 0.10);

    // Pinpoint golden-prism caustic convergence diamonds where filaments cross!
    float hotNode = pow(clamp(cCyan.x * cMag.x * 1.15 + cMag.x * cGold.x * 1.15, 0.0, 1.2), 2.2);
    vec3 sparkle = gelGold * (hotNode * 0.22) + (gelCyan + gelMag) * (pow(max(cCyan.x, cMag.x), 3.4) * 0.08);

    return ogExpose(body, sparkle, fragNorm, 0.138, 0.152);
  }
`;

// ---------------------------------------------------------------------------
// 314 · Reeded Cathedral Glass
// ---------------------------------------------------------------------------

const REEDED_CATHEDRAL_GLASS_SOURCE = glsl`
  // Lush, jewel-saturated multi-color light clouds drifting behind fluted glass.
  // Spatially separated pure jewel lobes prevent muddy brown overlap; analytic
  // Gaussian blur spreading avoids redundant 9-tap 4D noise loops while
  // keeping identical optical chromatic dispersion and frosted satin softness.
  vec3 rcgLightLobes(vec2 p, float wClock, float blurSpread, vec3 gel1, vec3 gel2, vec3 gel3) {
    vec3 light = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float ang = wClock + fi * 1.256637;
      vec2 ctr = vec2(
        0.74 * cos(ang + fi * 0.35),
        0.42 * sin(ang * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) + fi * 1.1)
      );
      vec2 d = (p - ctr) * vec2(0.82, 1.15);
      float billow = 0.14 * sin(p.x * 2.3 + wClock + fi * 1.9 + u_seed.x * 0.17)
                          * cos(p.y * 2.0 - wClock + fi * 1.3 + u_seed.y * 0.13);
      float rad = 0.38 + 0.09 * cos(wClock + fi * 1.9) + blurSpread;
      float lobe = exp(-(dot(d, d) + billow * 0.18) / max(rad * rad, 0.04));
      float w = lobe * lobe;
      if (i == 0 || i == 3) light += gel1 * (w * 0.24);
      else if (i == 1 || i == 4) light += gel2 * (w * 0.24);
      else light += gel3 * (w * 0.19);
    }

    float arcY = 0.24 * sin(p.x * 1.7 + wClock) + 0.12 * cos(p.x * 0.9 - wClock);
    float arcW = 0.20 + blurSpread * 0.65;
    float arc = exp(-pow((p.y - arcY) / arcW, 2.0));
    float arcHue = smoothstep(-0.9, 0.9, p.x + 0.25 * sin(wClock));
    light += ogMixLab(gel1, gel2, arcHue) * (arc * 0.12) + gel3 * (arc * arc * 0.08);
    return light;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float wClock = u_theta * u_wind;
    float fluteCount = u_p.x * mix(0.65, 1.48, u_complexity);
    float maxFlutes = mix(48.0, 28.0, step(0.5, u_cameraSafe));
    fluteCount = min(fluteCount, maxFlutes);

    float refractAmt = u_p.y;
    float frostAmt = u_p.z;
    float sheenAmt = u_p.w;

    float fluteCoord = (fragNorm.x - 0.5) * fluteCount;
    float fluteIdx = floor(fluteCoord);
    float xl = fract(fluteCoord) * 2.0 - 1.0; // -1..1 across cylindrical reed
    float nz = sqrt(max(1.0 - xl * xl * 0.94, 0.06));
    float bend = xl * nz;

    // Dramatic physical lens-rod magnification + organic vertical hand-cast glass wave.
    float flutePhase = hash12(vec2(fluteIdx, 19.3)) * TAU;
    float yCurve = 0.032 * sin(uv.y * 2.8 + flutePhase) * refractAmt;
    float fluteWidthUv = (u_resolution.x / min(u_resolution.x, u_resolution.y)) / fluteCount;
    vec2 baseSample = uv + vec2(-bend * refractAmt * fluteWidthUv * 3.8, yCurve);

    // Chromatic dispersion + frosted vertical internal blur inside each glass rod.
    float disp = bend * 0.028 * refractAmt;
    float blurSpread = (0.012 + 0.075 * frostAmt) * (0.7 + 0.3 * abs(xl)) * 1.45;

    vec3 gel1 = ogGel(u_pal[1]);
    vec3 gel2 = ogGel(ogSplitHue(u_pal[1], u_pal[2], 1.2));
    vec3 gel3 = ogGel(u_pal[3]);
    vec3 base = ogJewelGround(baseSample, wClock);

    vec3 colR = base + rcgLightLobes(baseSample - vec2(disp, 0.0), wClock, blurSpread, gel1, gel2, gel3);
    vec3 colG = base + rcgLightLobes(baseSample, wClock, blurSpread, gel1, gel2, gel3);
    vec3 colB = base + rcgLightLobes(baseSample + vec2(disp, 0.0), wClock, blurSpread, gel1, gel2, gel3);

    vec3 refracted = vec3(colR.r, colG.g, colB.b);

    // Tactile glass rod optics: deep jewel groove refraction (ZERO black lead lines!)
    // + gleaming cylindrical glass specular ribbons.
    float grooveShade = 1.0 - 0.42 * pow(abs(xl), 3.6);
    float sd1 = (xl + 0.46) / mix(0.11, 0.22, frostAmt);
    float sd2 = (xl - 0.54) / mix(0.18, 0.30, frostAmt);
    float spec1 = exp(-sd1 * sd1) * (0.70 + 0.30 * sin(uv.y * 2.2 - wClock + fluteIdx * 0.37));
    float spec2 = exp(-sd2 * sd2) * 0.32;

    vec3 gelLight = ogGel(u_pal[3]);
    vec3 body = refracted * grooveShade;
    // Frosted milky subsurface scattering softens deep glass into luminous satin.
    vec3 milky = mix(body, ogTone(body, max(ogLab(body).x, 0.26), 0.92), frostAmt * 0.42);
    body = milky + refracted * (spec2 * sheenAmt * 0.55);

    // Gleaming specular glass ridge highlight!
    vec3 sparkle = (gelLight * 0.14 + refracted * 0.85) * (spec1 * sheenAmt * 0.55);

    return ogExpose(body, sparkle, fragNorm, 0.144, 0.160);
  }
`;

// ---------------------------------------------------------------------------
// 316 · Anamorphic Prism Bloom
// ---------------------------------------------------------------------------

const ANAMORPHIC_PRISM_BLOOM_SOURCE = glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float t = u_theta * u_osc;
    float spread = u_p.x;
    float chromaAmt = u_p.y;
    float bokehAmt = u_p.z;
    float bloomWash = u_p.w;

    vec3 gelTeal  = ogGel(u_pal[1]);
    vec3 gelEmber = ogGel(ogSplitHue(u_pal[1], u_pal[2], 1.2));
    vec3 gelGold  = ogGel(u_pal[3]);

    // Deep cinema teal-midnight atmosphere (strictly periodic in t — NEVER t * 0.5!).
    vec3 deepTeal = ogTone(u_pal[1], 0.21, 1.32);
    vec3 deepEmber = ogTone(ogSplitHue(u_pal[1], u_pal[2], 1.2), 0.18, 1.25);
    vec3 deepZero = ogTone(u_pal[0], 0.11, 1.15);

    float haze = 0.5 + 0.5 * pfbm(uv * vec2(1.0, 1.8), u_theta, u_R, 3, 1.12, u_seed.xy);
    float sideSplit = smoothstep(-0.95, 0.95, uv.x * 0.8 + 0.25 * sin(t));
    vec3 stageBg = ogMixLab(deepTeal, deepEmber, sideSplit * 0.62);
    vec3 body = ogMixLab(deepZero, stageBg, 0.58 + 0.34 * haze);

    // Rich cinema horizon atmospheric glow.
    float horiz = exp(-pow(uv.y / (0.36 + 0.16 * bloomWash), 2.0));
    body += ogMixLab(gelTeal, gelEmber, smoothstep(-0.85, 0.85, uv.x - 0.2 * cos(t))) * (0.065 * horiz * bloomWash);

    vec3 sparkle = vec3(0.0);

    // Layer 1: Authentic 2x-anamorphic tall vertical-oval cinema bokeh!
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float bw = i < 7 ? 1.0 : clamp((u_complexity * 5.0) - float(i - 7), 0.0, 1.0);
      if (bw <= 0.001) continue;

      vec2 h = hash22(vec2(fi + 3.1, 14.7) + u_seed.xy * 0.1);
      vec2 ctr = vec2(
        (h.x - 0.5) * 1.72 + 0.14 * sin(t + fi * 1.37),
        (h.y - 0.5) * 0.78 + 0.08 * cos(t + fi * 1.93)
      );
      float rad = mix(0.075, 0.175, fract(h.x * 5.71 + h.y * 3.13));
      // 2x Panavision squeeze turns circles into soft creamy tall vertical ovals!
      vec2 d = (uv - ctr) * vec2(1.95, 0.90);
      float r = length(d) / rad;
      float disk = 1.0 - smoothstep(0.48, 1.18, r);
      float rim  = exp(-pow((r - 0.86) / 0.22, 2.0)) * 0.55;
      float halo = exp(-r * r * 1.5) * 0.35;
      float sel = mod(fi, 3.0);
      vec3 bCol = sel < 0.5 ? gelTeal : (sel < 1.5 ? gelEmber : gelGold);
      float pulse = 0.72 + 0.28 * sin(t + fi * 2.17);
      body += bCol * ((disk * 0.12 + rim * 0.065 + halo * 0.05) * bokehAmt * pulse * bw);
      sparkle += bCol * (rim * 0.045 * bokehAmt * pulse * bw);
    }

    // Layer 2: Razor-silky Panavision horizontal anamorphic prism light streaks!
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float sw = i < 5 ? 1.0 : clamp((u_complexity * 3.0) - float(i - 5), 0.0, 1.0);
      if (sw <= 0.001) continue;

      float lane = (fi - 3.5) / 4.1;
      float y0 = lane * 0.58 + 0.038 * sin(t + fi * 1.61 + uv.x * 1.1);
      float x0 = 0.62 * sin(t + fi * 2.07 + 0.5 * u_seed.z);
      float dy = uv.y - y0;
      float dx = uv.x - x0;

      // Crisp cinema anamorphic core + chromatic spectral upper/lower wings!
      float vCore = 0.009 + 0.012 * fract(fi * 0.618);
      float hLen  = (0.68 + 0.55 * fract(fi * 0.382)) * spread;

      float xEnv = exp(-pow(dx / max(hLen, 0.1), 2.0));
      float coreLine = exp(-pow(dy / vCore, 2.0)) * exp(-pow(dx / (hLen * 0.72), 2.0));
      float dispY = vCore * (1.2 + 3.6 * chromaAmt);
      float wingA = exp(-pow((dy - dispY) / (vCore * 2.4), 2.0)) * xEnv;
      float wingB = exp(-pow((dy + dispY) / (vCore * 2.4), 2.0)) * xEnv;
      float softHalo = exp(-pow(dy / (vCore * 7.5), 2.0)) * exp(-pow(dx / (hLen * 1.35), 2.0));

      // Bright optical lens flare hotspot source.
      vec2 orbD = vec2(dx * 2.4, dy * 8.5) / (0.28 + 0.22 * spread);
      float hotspot = exp(-dot(orbD, orbD));

      float breath = 0.68 + 0.32 * cos(t + fi * 1.83);
      vec3 tintA = mod(fi, 2.0) < 0.5 ? gelTeal : gelEmber;
      vec3 tintB = mod(fi, 2.0) < 0.5 ? gelEmber : gelTeal;

      body += (tintA * (wingA * 0.16 + softHalo * 0.055 * bloomWash)
             + tintB * (wingB * 0.14 + softHalo * 0.045 * bloomWash)
             + gelGold * (coreLine * 0.10)) * (breath * sw);
      sparkle += (gelGold * (coreLine * 0.28 + hotspot * 0.24)
                + tintA * (coreLine * 0.12)) * (breath * sw);
    }

    return ogExpose(body, sparkle, fragNorm, 0.140, 0.158);
  }
`;

// ---------------------------------------------------------------------------
// 319 · Opaline Silk Prism
// ---------------------------------------------------------------------------

const OPALINE_SILK_PRISM_SOURCE = glsl`
  // Long, sculptural, sweeping Apple-Keynote-grade liquid silk drapery waves!
  // Staggered phase offsets keep circular velocity uniform across the seam!
  float ospHeight(vec2 p, float t, float folds, float curlAmt, float detail) {
    vec2 q = ogRot(-0.34) * (p * folds);
    vec2 flow = vec2(
      sin(q.y * 1.15 + t + 0.7) * 0.42 + cos(q.x * 0.75 - t + 1.9) * 0.24,
      cos(q.x * 1.05 - t + 2.6) * 0.36 + sin(q.y * 0.85 + t + 4.1) * 0.20
    ) * curlAmt;
    vec2 w = q + flow + pcurl(q * 0.28, u_theta, u_R * 0.7, u_seed.xy) * (0.14 * curlAmt);

    float h = 0.0;
    // Primary sweeping S-curve silk billows with staggered phases
    h += 0.62 * sin(w.y * 1.75 + 0.55 * sin(w.x * 1.1 + t + 1.3) + t + 0.5);
    // Secondary braided satin fold
    h += 0.34 * cos(w.y * 2.95 - w.x * 0.85 - t + 2.4 + 0.45 * cos(w.x * 1.5 - t + 0.9));
    // Complexity-driven harmonic micro-pleats
    h += mix(0.03, 0.22, detail) * sin(w.y * 4.8 + w.x * 1.6 + t * 2.0 + 3.1);
    return h;
  }

  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float t = u_theta * u_osc;
    float folds = u_p.x;
    float filmShift = u_p.y;
    float curlAmt = u_p.z;
    float luster = u_p.w;

    // Smooth analytic-like central difference normal on the sculptural silk sheet.
    float eps = 0.009;
    float h0 = ospHeight(uv, t, folds, curlAmt, u_complexity);
    float hx = ospHeight(uv + vec2(eps, 0.0), t, folds, curlAmt, u_complexity);
    float hy = ospHeight(uv + vec2(0.0, eps), t, folds, curlAmt, u_complexity);
    vec3 N = normalize(vec3(-(hx - h0) / eps * 0.52, -(hy - h0) / eps * 0.52, 1.0));

    vec3 V = normalize(vec3(-uv * 0.28, 1.0));
    vec3 L1 = normalize(vec3(0.42 * cos(t + 1.15) + 0.22, 0.58 + 0.16 * sin(t + 1.15), 0.76));
    vec3 L2 = normalize(vec3(-0.52 + 0.18 * cos(t + 3.4), -0.40 + 0.18 * sin(t + 3.4), 0.72));

    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.2);

    vec3 gelCyan  = ogGel(u_pal[1]);
    vec3 gelRose  = ogGel(ogSplitHue(u_pal[1], u_pal[2], 1.2));
    vec3 gelPearl = ogGel(u_pal[3]);

    // Real thin-film mother-of-pearl interference phase along the 3D silk contours!
    float opd = (1.0 - ndv) * 2.4 * filmShift + h0 * 0.65 * filmShift + 0.28 * uv.x;
    // Smooth 2-stop cyclical opaline transition (keeps high chroma — never grey!).
    float ph = fract(opd * 0.36);
    vec3 iridCol = ph < 0.38
      ? ogMixLab(gelCyan, gelRose, ph / 0.38)
      : (ph < 0.72 ? ogMixLab(gelRose, gelPearl, (ph - 0.38) / 0.34)
                   : ogMixLab(gelPearl, gelCyan, (ph - 0.72) / 0.28));

    // Deep velvet jewel troughs -> gleaming opaline silk crests!
    float crest = smoothstep(-0.85, 0.85, h0);
    float diffuse = clamp(dot(N, L1) * 0.5 + 0.5, 0.0, 1.0);
    float keyLight = pow(diffuse, 1.85);

    vec3 deepTrough = ogMixLab(ogTone(u_pal[0], 0.12, 1.2), ogTone(u_pal[1], 0.20, 1.35), 0.55);
    vec3 litSilk = iridCol * (0.045 + 0.145 * keyLight * (0.45 + 0.55 * crest));
    vec3 body = ogMixLab(deepTrough, litSilk, 0.32 + 0.68 * crest) + iridCol * (fresnel * 0.11);

    // Silky anisotropic-like liquid satin specular ribbons along the fold crests!
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 18.0);
    float spec2 = pow(clamp(dot(N, H2), 0.0, 1.0), 11.0);
    vec3 sparkle = ogMixLab(gelPearl, gelRose, 0.35) * (spec1 * 0.32 * luster)
                 + ogMixLab(gelCyan, gelPearl, 0.5) * (spec2 * 0.18 * luster);

    return ogExpose(body, sparkle, fragNorm, 0.142, 0.158);
  }
`;

// ---------------------------------------------------------------------------
export const WAVE_NEON_OPTICAL_GLASS: readonly LookManifest[] = Object.freeze([
  {
    id: 313,
    slug: 'chromatic-caustic-pool',
    name: 'Chromatic Caustic Pool',
    family: 'current',
    version: 1,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.20,
    nativeWinding: 0,
    nativeOsc: 2,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.0,
    defaultPaletteId: 72,
    defaultFinishId: 0,
    params: [
      param('scale', 'Wave scale', 1.8, 5.2, 3.0, true),
      param('dispersion', 'Prism split', 0.02, 0.28, 0.14, true),
      param('sharpness', 'Caustic focus', 1.2, 4.8, 2.8, false),
      param('depth', 'Water glow', 0.2, 1.0, 0.74, false),
    ],
    fragmentSource: OPTICAL_KIT + CHROMATIC_CAUSTIC_POOL_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['current', 'water', 'caustics', 'prism'],
    tier: 'supporter',
  },
  {
    id: 314,
    slug: 'reeded-cathedral-glass',
    name: 'Reeded Cathedral Glass',
    family: 'pane',
    version: 1,
    composition: 'columns',
    channels: ['E', 'W'],
    nativeRate: 0.16,
    nativeWinding: 2,
    nativeOsc: 0,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.0,
    defaultPaletteId: 99,
    defaultFinishId: 0,
    params: [
      param('flutes', 'Flute count', 12, 42, 24, true),
      param('refract', 'Refraction', 0.15, 1.25, 0.78, true),
      param('frost', 'Glass frost', 0.0, 1.0, 0.32, false),
      param('sheen', 'Flute sheen', 0.05, 0.95, 0.56, false),
    ],
    fragmentSource: OPTICAL_KIT + REEDED_CATHEDRAL_GLASS_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['pane', 'stained-glass', 'glass', 'modern'],
    tier: 'supporter',
  },
  {
    id: 315,
    slug: 'dichroic-light-planes',
    name: 'Dichroic Light Planes',
    family: 'pane',
    version: 2,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.15,
    nativeWinding: 0,
    nativeOsc: 2,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.0,
    defaultPaletteId: 63,
    defaultFinishId: 0,
    params: [
      param('angle', 'Plane tilt', -0.75, 0.75, 0.34, true),
      param('defocus', 'Optical blur', 0.025, 0.20, 0.078, true),
      param('prismEdge', 'Prism edge', 0.15, 1.35, 0.86, false),
      param('iridescence', 'Color shift', 0.2, 1.0, 0.72, false),
    ],
    fragmentSource: DICHROIC,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['pane', 'prism', 'modern', 'bold'],
    tier: 'supporter',
  },
  {
    id: 316,
    slug: 'anamorphic-prism-bloom',
    name: 'Anamorphic Prism Bloom',
    family: 'haze',
    version: 1,
    composition: 'horizon',
    channels: ['E', 'O'],
    nativeRate: 0.18,
    nativeWinding: 0,
    nativeOsc: 2,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.2,
    defaultPaletteId: 62,
    defaultFinishId: 0,
    params: [
      param('streakWidth', 'Streak spread', 0.35, 1.45, 0.92, true),
      param('chroma', 'Lens prism', 0.05, 0.55, 0.30, true),
      param('bokehMix', 'Oval bokeh', 0.0, 1.0, 0.74, false),
      param('glow', 'Bloom wash', 0.25, 1.25, 0.78, false),
    ],
    fragmentSource: OPTICAL_KIT + ANAMORPHIC_PRISM_BLOOM_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['haze', 'stage', 'cinematic', 'gradient'],
    tier: 'supporter',
  },
  {
    id: 317,
    slug: 'frosted-acrylic-lightbox',
    name: 'Frosted Acrylic Lightbox',
    family: 'pane',
    version: 2,
    composition: 'columns',
    channels: ['E', 'W'],
    nativeRate: 0.15,
    nativeWinding: 2,
    nativeOsc: 0,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.0,
    defaultPaletteId: 100,
    defaultFinishId: 0,
    params: [
      param('diffusion', 'Acrylic frost', 0.06, 0.36, 0.17, true),
      param('bars', 'Light bars', 3, 9, 5, true, { integer: true }),
      param('tilt', 'Bar angle', -0.8, 0.8, 0.28, false),
      param('milkiness', 'Milky scatter', 0.1, 0.85, 0.44, false),
    ],
    fragmentSource: ACRYLIC,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['pane', 'stage', 'modern', 'gradient'],
    tier: 'supporter',
  },
  {
    id: 318,
    slug: 'nave-sunbeam-caustics',
    name: 'Nave Sunbeam Caustics',
    family: 'haze',
    version: 2,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.16,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.2,
    defaultPaletteId: 77,
    defaultFinishId: 0,
    params: [
      param('beamAngle', 'Sun angle', -0.55, 0.55, -0.30, true),
      param('mist', 'Cathedral mist', 0.2, 1.0, 0.68, true),
      param('dust', 'Bokeh dust', 0.0, 1.0, 0.78, false),
      param('spread', 'Beam softness', 0.2, 1.0, 0.52, false),
    ],
    fragmentSource: NAVE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['haze', 'stained-glass', 'sacred', 'cathedral'],
    tier: 'supporter',
  },
  {
    id: 319,
    slug: 'opaline-silk-prism',
    name: 'Opaline Silk Prism',
    family: 'material',
    version: 1,
    composition: 'field',
    channels: ['E', 'O'],
    nativeRate: 0.16,
    nativeWinding: 0,
    nativeOsc: 2,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.0,
    defaultPaletteId: 71,
    defaultFinishId: 0,
    params: [
      param('folds', 'Silk folds', 1.2, 4.2, 2.2, true),
      param('filmShift', 'Opaline sheen', 0.4, 2.4, 1.45, true),
      param('flow', 'Drapery curl', 0.15, 0.95, 0.58, false),
      param('luster', 'Pearl luster', 0.2, 1.0, 0.78, false),
    ],
    fragmentSource: OPTICAL_KIT + OPALINE_SILK_PRISM_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['material', 'gradient', 'prism', 'worship'],
    tier: 'supporter',
  },
  {
    id: 320,
    slug: 'optical-bokeh-curtain',
    name: 'Optical Bokeh Curtain',
    family: 'haze',
    version: 2,
    composition: 'field',
    channels: ['E', 'W', 'O'],
    nativeRate: 0.15,
    nativeWinding: 1,
    nativeOsc: 1,
    breatheThreshold: 0.12,
    boilThreshold: 2.2,
    bitrateBoost: 1.2,
    defaultPaletteId: 83,
    defaultFinishId: 0,
    params: [
      param('size', 'Bokeh size', 0.55, 1.6, 1.08, true),
      param('softness', 'Lens blur', 0.05, 0.85, 0.28, true),
      param('fringe', 'Rim warmth', 0.0, 1.0, 0.68, false),
      param('wash', 'Stage haze', 0.2, 1.0, 0.62, false),
    ],
    fragmentSource: BOKEH_CURTAIN,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['haze', 'bokeh', 'worship', 'modern'],
    tier: 'supporter',
  },
]);
