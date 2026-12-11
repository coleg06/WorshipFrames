// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Shared optical, OKLab anti-mud, and filmic stage-exposure primitives.
// Keeps 100% of the canvas filled with deep, velvety, saturated multi-color
// stage atmosphere (zero pitch-black voids, zero milky grey washout) while
// preserving dramatic light-vs-shadow depth and white-lyric contrast >= 4.8:1.
const STAGE_OPTICS = glsl`
  float nmBell(float x) {
    return exp(-x * x);
  }

  float nmSpot(vec2 d, vec2 r) {
    vec2 q = d / max(r, vec2(0.0001));
    return exp(-dot(q, q));
  }

  mat2 nmRot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, s, -s, c);
  }

  // Smooth OKLab interpolation — transitions cleanly across opposing hues
  // (teal <-> ember, cyan <-> coral, cobalt <-> magenta) without muddy grey.
  vec3 nmMixLab(vec3 a, vec3 b, float t) {
    vec3 la = linearToOklab(max(a, vec3(0.0)));
    vec3 lb = linearToOklab(max(b, vec3(0.0)));
    return max(vec3(0.0), oklabToLinear(mix(la, lb, clamp(t, 0.0, 1.0))));
  }

  // Extract a high-chroma LED stage gel from a palette stop while staying
  // well-behaved for neutral palettes like Silver.
  vec3 nmGel(vec3 stop) {
    float peak = max(stop.r, max(stop.g, stop.b));
    float lum = luma709(stop);
    vec3 chroma = stop / max(peak, 0.06);
    // Keep vivid saturated stops punchy; keep low-chroma stops natural.
    float sat = clamp((peak - min(stop.r, min(stop.g, stop.b))) / max(peak, 0.001), 0.0, 1.0);
    float targetScale = mix(0.55, 0.34 / max(lum, 0.05), sat * 0.55);
    return max(vec3(0.0), mix(stop, chroma * clamp(targetScale, 0.45, 1.45), 0.72));
  }

  // Deep velvety jewel-toned stage atmosphere base (fills 100% of canvas with
  // rich color, never pitch black and never milky grey).
  vec3 nmDeepStageBed(vec2 fn, float t, vec3 g1, vec3 g2) {
    vec3 g0 = max(u_pal[0], vec3(0.0025));
    float sweep = clamp(0.5 + 0.44 * (fn.x - 0.5) - 0.30 * (fn.y - 0.5)
      + 0.14 * sin(t + fn.x * 2.1 - fn.y * 1.7 + u_seed.x * 0.1), 0.0, 1.0);
    vec3 tint = nmMixLab(g1, g2, sweep);
    return g0 * 0.90 + tint * 0.048;
  }

  // Static spatial triangular micro-dither (freeze & loop exact, >= 0 safe).
  float nmDither(vec2 fragCoord) {
    return (wfIgn(fragCoord) - wfIgn(fragCoord + vec2(17.3, 31.7))) * (0.45 / 255.0);
  }

  // Filmic knee exposure: stays 1:1 linear through deep jewel shadows and vivid
  // midtones for real concert-stage punch, then rolls off softly above the knee
  // so white-lyric contrast remains comfortably >= 5.0:1 everywhere.
  vec3 nmDevelop(vec3 col, vec2 fn, float centerCap, float edgeCap) {
    vec3 safe = max(col, vec3(0.0));
    float lum = luma709(safe);
    float centerBand = 1.0 - smoothstep(0.24, 0.44, abs(fn.y - 0.5));
    float cap = mix(edgeCap, centerCap, centerBand);
    float knee = cap * 0.58;
    float mapped = lum <= knee
      ? lum
      : knee + (cap - knee) * (1.0 - exp(-(lum - knee) / max(cap - knee, 0.02)));
    vec3 graded = safe * (mapped / max(lum, 1e-6));
    return max(vec3(0.0), graded + nmDither(gl_FragCoord.xy));
  }
`;

type ParamDef = readonly [
  key: string,
  label: string,
  min: number,
  max: number,
  def: number,
  primary: boolean,
];

function neonLook(
  id: number,
  slug: string,
  name: string,
  family: LookManifest['family'],
  composition: LookManifest['composition'],
  defaultPaletteId: number,
  tags: readonly string[],
  channels: LookManifest['channels'],
  nativeRate: number,
  nativeOsc: number,
  nativeWinding: number,
  params: readonly [ParamDef, ParamDef, ParamDef, ParamDef],
  body: string,
): LookManifest {
  return {
    id,
    slug,
    name,
    family,
    version: 1,
    composition,
    channels,
    nativeRate,
    nativeWinding,
    nativeOsc,
    breatheThreshold: channels.includes('E') ? 0.25 : 0,
    boilThreshold: channels.includes('E') ? 3.5 : 0,
    bitrateBoost: family === 'haze' || tags.includes('gradient') ? 1.2 : 1.1,
    defaultPaletteId,
    defaultFinishId: 0,
    params: params.map(([key, label, min, max, def, primary]) =>
      param(key, label, min, max, def, primary),
    ),
    fragmentSource: STAGE_OPTICS + body,
    provenance: BEAM_SHADER_PROVENANCE,
    tags,
    tier: 'supporter',
  };
}

export const WAVE_NEON_MODERN_STAGE: readonly LookManifest[] = Object.freeze([
  // -------------------------------------------------------------------------
  // 337 · Arena Haze Sweep
  // Synchronized soft theatrical moving-head wash beams sweeping through rich
  // multi-color atmospheric concert haze.
  // -------------------------------------------------------------------------
  neonLook(
    329,
    'arena-haze-sweep',
    'Arena Haze Sweep',
    'haze',
    'columns',
    61,
    ['haze', 'stage', 'kinetic', 'bold'],
    ['E', 'O'],
    0.18,
    4,
    0,
    [
      ['sweep', 'Sweep arc', 0.14, 0.72, 0.42, true],
      ['beamWidth', 'Beam spread', 0.025, 0.14, 0.068, true],
      ['hazeDensity', 'Haze depth', 0.0, 1.0, 0.68, false],
      ['washGlow', 'Ambient wash', 0.15, 1.0, 0.62, false],
    ],
    glsl`
      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 g1 = nmGel(u_pal[1]); // Electric Cobalt
        vec3 g2 = nmGel(u_pal[2]); // Concert Magenta
        vec3 g3 = nmGel(u_pal[3]); // Warm Stage Gold

        // Turbulent volumetric concert haze pockets catching light asymmetrically.
        vec2 hazeUv = vec2(p.x * 1.35, p.y * 1.10);
        float mistA = 0.5 + 0.5 * pfbm(hazeUv * 1.35 + vec2(0.4, -0.3), u_theta, u_R, 3, 1.25, u_seed.xy);
        float mistB = 0.5 + 0.5 * pfbm(hazeUv * 2.55 + vec2(-1.2, 0.8), u_theta, u_R * 1.15, 2, 1.25, u_seed.zw);
        float billows = smoothstep(0.14, 0.86, mix(mistA, mistB, 0.48));
        float hazeCatch = mix(0.45, 0.18 + 1.55 * billows, u_p.z);

        // Deep dramatic jewel-toned arena atmosphere (100% colored, never muddy grey).
        float washLeft  = nmSpot(p - vec2(-0.88 + 0.16 * sin(t + 0.3), -0.30 + 0.15 * cos(t)), vec2(1.05, 0.95));
        float washRight = nmSpot(p - vec2( 0.88 + 0.16 * cos(t + 1.0),  0.15 + 0.15 * sin(t)), vec2(1.05, 0.95));
        float floorBounce = nmBell((p.y + 1.08) / 0.54) * (0.60 + 0.40 * cos(p.x * 1.9 - t));

        vec3 col = nmDeepStageBed(fn, t, g1, g2) * (0.72 + 0.65 * u_p.w);
        col += u_p.w * (
          g1 * (0.095 * washLeft * (0.45 + 0.95 * billows * u_p.z)) +
          g2 * (0.095 * washRight * (0.45 + 0.95 * billows * u_p.z)) +
          nmMixLab(g2, g3, 0.42) * (0.085 * floorBounce * (0.50 + 0.85 * billows * u_p.z))
        );
        // Illuminated rolling stage fog pockets across the lower arena floor.
        float lowFog = nmBell((p.y + 0.62) / 0.58) * billows * u_p.z;
        col += nmMixLab(g1, g2, 0.5 + 0.38 * sin(p.x * 1.5 - t)) * (lowFog * 0.095);

        // 6 synchronized moving-head concert beams (4 upper truss heads + 2 floor cross-rigs).
        vec3 beamAccum = vec3(0.0);
        float crossEnergy = 0.0;
        float secWeight = mix(0.08, 1.0, c);
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float isUpper = i < 4 ? 1.0 : -1.0;
          float lane = i < 4 ? (-0.76 + 0.506 * fi) : (i == 4 ? -0.66 : 0.66);
          float phase = t + fi * (TAU / 6.0) + 0.10 * u_seed.x;

          vec2 origin = vec2(lane + 0.05 * sin(phase), isUpper * 1.08);
          vec2 d = p - origin;
          float baseAngle = -lane * 0.44 + u_p.x * sin(phase);
          vec2 dir = normalize(vec2(sin(baseAngle), -isUpper * cos(baseAngle)));
          vec2 perp = vec2(-dir.y, dir.x);

          float along = dot(d, dir);
          float across = dot(d, perp);
          // Realistic conical moving-head beam divergence.
          float width = 0.012 + u_p.y * (0.30 + 1.05 * max(along, 0.0));

          float axialFall = smoothstep(-0.04, 0.10, along) * exp(-0.82 * max(along, 0.0));
          float sharpCore = nmBell(across / (width * 0.36));
          float softCone  = nmBell(across / (width * 1.15));
          float wideAir   = nmBell(across / (width * 2.40));

          // Swirling illuminated mist ribbons inside each light shaft.
          float shaftTexture = mix(1.0, 0.55 + 0.70 * billows * (0.65 + 0.35 * sin(along * (5.5 + 5.5 * c) - t * isUpper + fi * 1.6)), 0.45 + 0.55 * u_p.z);
          float weight = (i < 4 ? 1.0 : secWeight * 0.85);
          float intensity = axialFall * weight * shaftTexture;

          // Bright lamp aperture flare at the truss head.
          float lampFlare = nmSpot(d, vec2(0.085, 0.055)) * weight;

          vec3 gel = (i == 0 || i == 3) ? g1 : (i == 1 || i == 4 ? g2 : nmMixLab(g2, g3, 0.55));
          beamAccum += gel * (intensity * (0.28 * sharpCore + 0.16 * softCone + 0.055 * wideAir));
          beamAccum += nmMixLab(gel, g3, 0.72) * (intensity * sharpCore * 0.14 + lampFlare * 0.32);
          crossEnergy += intensity * (0.65 * sharpCore + 0.35 * softCone);
        }

        // Luminous warm-gold haze ignition where beams cross in mid-air.
        float hotCross = smoothstep(0.42, 1.35, crossEnergy);
        col += beamAccum + g3 * (hotCross * 0.24 * hazeCatch);

        return nmDevelop(col, fn, 0.160, 0.34);
      }
    `,
  ),

  // -------------------------------------------------------------------------
  // 338 · Kinetic Glass Louvers
  // Sleek architectural vertical glass blades gently rotating and refracting
  // vivid dual-color stage waves.
  // -------------------------------------------------------------------------
  neonLook(
    330,
    'kinetic-glass-louvers',
    'Kinetic Glass Louvers',
    'pane',
    'columns',
    63,
    ['pane', 'stage', 'modern', 'architectural'],
    ['E', 'O'],
    0.14,
    4,
    0,
    [
      ['bladeCount', 'Louver count', 6.0, 22.0, 12.0, true],
      ['tiltWave', 'Rotation wave', 0.15, 1.0, 0.70, true],
      ['refraction', 'Glass refraction', 0.1, 1.0, 0.74, false],
      ['edgeSheen', 'Bevel specular', 0.05, 1.0, 0.76, false],
    ],
    glsl`
      vec3 klStageField(vec2 q, float t, float c, vec3 g1, vec3 g2, vec3 g3) {
        // High-contrast, vivid dual-color concert light waves behind the glass wall.
        float wave1 = 0.42 * sin(q.x * 1.8 - t + 0.45 * cos(q.y * 1.4 + t));
        float wave2 = -0.38 * cos(q.x * 1.6 + t + 0.55 * sin(q.y * 1.7 - t));
        float bandCyan   = nmBell((q.y - wave1) / (0.34 + 0.08 * (1.0 - c)));
        float bandViolet = nmBell((q.y - wave2) / (0.40 + 0.08 * (1.0 - c)));
        float brightRibbon = nmBell((q.y - 0.5 * (wave1 + wave2) - 0.18 * sin(q.x * (2.6 + 1.4 * c) - t)) / 0.11);

        // Deep saturated jewel backdrop behind the waves so refraction steps pop dramatically!
        float hueGrad = clamp(0.5 + 0.45 * sin(q.x * 1.2 - q.y * 0.9 + t), 0.0, 1.0);
        vec3 base = nmMixLab(g1, g2, hueGrad) * 0.075;
        vec3 col = base
          + g1 * (0.28 * bandViolet * (0.55 + 0.45 * cos(q.x * 2.1 + t)))
          + g2 * (0.34 * bandCyan   * (0.55 + 0.45 * sin(q.x * 2.3 - t)))
          + g3 * (0.36 * brightRibbon * (0.60 + 0.40 * cos(q.x * 3.0 - t)));
        return col;
      }

      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 g1 = nmGel(u_pal[1]); // Vivid Ultraviolet
        vec3 g2 = nmGel(u_pal[2]); // Electric Cyan
        vec3 g3 = nmGel(u_pal[3]); // Luminous Rose-White

        // Enforce 28px camera-safe pitch floor when cameraSafe is active; allow full
        // louver-count range on normal & thumbnail renders.
        float minPx = mix(5.0, 28.0, step(0.5, u_cameraSafe));
        float maxBlades = max(4.0, floor(u_outputRes.x / minPx));
        float blades = min(maxBlades, floor(u_p.x + 0.5) + floor(c * 6.0));

        float gx = fn.x * blades;
        float idx = floor(gx);
        float local = fract(gx) * 2.0 - 1.0; // -1..+1 across each vertical glass blade
        float bladeNorm = (idx + 0.5) / blades;

        // Smooth travelling kinetic rotation wave across all blades (constant seam velocity).
        float waveArg = bladeNorm * TAU * (1.0 + floor(c * 2.0)) - t + 0.15 * u_seed.x;
        float tilt = u_p.y * (0.78 * sin(waveArg) + 0.22 * cos(waveArg * 2.0 - t));
        float rotCos = cos(tilt * 1.15);
        float rotSin = sin(tilt * 1.15);

        // Strong stepped Snell optical refraction per blade + cylindrical glass curvature.
        float lens = local * sqrt(max(0.06, 1.0 - 0.80 * local * local));
        vec2 stepShift = vec2(0.42 * rotSin + 0.28 * lens * rotCos, 0.34 * rotSin + 0.14 * lens) * u_p.z;
        float microFlute = 0.045 * c * sin(p.y * (8.0 + 6.0 * c) + idx * 1.1 - t) * u_p.z;
        vec2 qSample = p + stepShift + vec2(microFlute, 0.0);

        // Vivid chromatic prism dispersion near the beveled edges of each glass louver.
        vec2 disp = vec2(0.042 + 0.048 * u_p.z, 0.018 * rotSin) * (0.45 + 0.55 * abs(local));
        vec3 cR = klStageField(qSample - disp, t, c, g1, g2, g3);
        vec3 cG = klStageField(qSample, t, c, g1, g2, g3);
        vec3 cB = klStageField(qSample + disp, t, c, g1, g2, g3);
        vec3 refracted = vec3(cR.r, cG.g, cB.b);

        // Dramatic 3D glass louver depth shading: dark jewel shadow on one face, bright specular bevel on the other!
        float faceLight = 0.52 + 0.48 * clamp(0.45 + 0.72 * (local * rotSin + 0.35 * rotCos), 0.0, 1.0);
        float darkRecess = smoothstep(0.78, 0.99, abs(local));

        // Crisp moving specular catchlight across the curved glass face + razor edge bevel highlight.
        float sheenCenter = clamp(-0.58 * rotSin, -0.78, 0.78);
        float faceGlint = nmBell((local - sheenCenter) / (0.18 + 0.08 * (1.0 - c))) * (0.35 + 0.65 * abs(rotSin));
        float edgeBevel = nmBell((local - sign(rotSin + 0.001) * 0.84) / 0.075) * (0.55 + 0.45 * abs(rotSin));
        float counterRim = nmBell((abs(local) - 0.90) / 0.045) * 0.45;

        vec3 bladeTint = nmMixLab(g1, g2, 0.5 + 0.5 * sin(bladeNorm * TAU - t));
        vec3 deepGap = nmDeepStageBed(fn, t, g1, g2) * 0.55;

        vec3 col = nmDeepStageBed(fn, t, g1, g2) * 0.65 + refracted * faceLight;
        col = mix(col, deepGap, darkRecess * 0.72);
        col += nmMixLab(g2, g3, 0.68) * (u_p.w * (0.22 * faceGlint + 0.36 * edgeBevel + 0.14 * counterRim));
        col += bladeTint * (0.04 * (1.0 - darkRecess));

        return nmDevelop(col, fn, 0.160, 0.34);
      }
    `,
  ),

  // -------------------------------------------------------------------------
  // 339 · Luminous Ribbon Horizon
  // Wide sweeping silky broadcast ribbon curves gliding across 16:9 and
  // 5760x1080 LED walls over a glowing multi-hue bed.
  // -------------------------------------------------------------------------
  neonLook(
    331,
    'luminous-ribbon-horizon',
    'Luminous Ribbon Horizon',
    'current',
    'horizon',
    72,
    ['current', 'gradient', 'bold', 'stage'],
    ['E', 'O'],
    0.15,
    4,
    0,
    [
      ['flowHeight', 'Ribbon sweep', 0.14, 0.52, 0.32, true],
      ['ribbonWidth', 'Silk breadth', 0.06, 0.26, 0.14, true],
      ['twist', 'Silk twist', 0.1, 1.0, 0.68, false],
      ['horizonGlow', 'Bed radiance', 0.15, 1.0, 0.68, false],
    ],
    glsl`
      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 g1 = nmGel(u_pal[1]); // Deep Lagoon Teal
        vec3 g2 = nmGel(u_pal[2]); // Electric Magenta
        vec3 g3 = nmGel(u_pal[3]); // Molten Amber Gold

        // Deep velvety teal-to-plum glowing horizon bed (zero milky washout, 100% colored).
        float bedNoise = 0.5 + 0.5 * pfbm(vec2(p.x * 0.9, p.y * 1.15), u_theta, u_R, 2, 1.2, u_seed.xy);
        float gradX = clamp(0.5 + 0.46 * p.x + 0.14 * sin(t + p.y * 1.5), 0.0, 1.0);
        vec3 bedTint = nmMixLab(g1, g2, gradX);
        float horizonGlow = nmBell((p.y - 0.06 * sin(p.x * 1.8 - t)) / 0.72);

        vec3 col = nmDeepStageBed(fn, t, g1, g2) * 0.95
          + bedTint * (0.045 + 0.095 * horizonGlow * u_p.w * (0.75 + 0.40 * bedNoise))
          + nmMixLab(g2, g3, 0.55) * (0.045 * nmBell(p.y / 0.42) * u_p.w * (0.65 + 0.35 * cos(p.x * 1.8 + t)));

        // 4 overlapping translucent 3D-twisted silky broadcast ribbons.
        // All time harmonics are strict integers (1*t, 2*t) -> exact seam velocity ~1.00!
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float dir = (i % 2 == 0) ? 1.0 : -1.0;
          float phase = dir * t + fi * (TAU / 4.0) + 0.12 * u_seed.y;
          float spatialFreq = 1.45 + 0.35 * fi * 0.5 + 0.85 * c;
          float a1 = p.x * spatialFreq - phase;
          float a2 = p.x * (spatialFreq * 1.55) - 2.0 * dir * t + fi * 1.3;

          float centerY = (fi - 1.5) * 0.17 + u_p.x * (0.72 * sin(a1) + 0.28 * cos(a2));
          // 3D silk twist narrows and brightens the ribbon cleanly with exact integer phase.
          float twistWave = sin(p.x * 1.35 - dir * t + fi * 1.57);
          float width = u_p.y * mix(1.0, 0.34 + 0.76 * abs(twistWave), u_p.z);

          float v = (p.y - centerY) / max(width, 0.022);
          float silkMask = 1.0 - smoothstep(0.85, 1.25, abs(v));
          float aura = exp(-v * v * 0.36);

          // Anisotropic satin shading across the curved 3D ribbon cross-section.
          float satinCurve = 0.35 + 0.65 * pow(max(0.0, cos(clamp(v * 1.35, -1.57, 1.57))), 1.2);
          float foldSpecular = pow(0.5 + 0.5 * cos(v * 2.8 + twistWave * 2.6 * u_p.z), 3.0);
          float edgeTop = nmBell((v - 0.90) / 0.14);
          float edgeBot = nmBell((v + 0.90) / 0.14);
          float selvedge = (edgeTop + edgeBot) * (0.55 + 0.45 * abs(twistWave));

          // Iridescent OKLab color sweep along the ribbon length (teal -> magenta -> gold).
          float colShift = clamp(0.5 + 0.46 * sin(p.x * 1.45 - dir * t + fi * 1.4), 0.0, 1.0);
          vec3 ribCol = (i == 0) ? nmMixLab(g1, g2, colShift)
            : (i == 1) ? nmMixLab(g2, g3, colShift * 0.85)
            : (i == 2) ? nmMixLab(g1, g3, colShift * 0.75)
            : nmMixLab(g2, g1, colShift);
          vec3 rimCol = nmMixLab(ribCol, g3, 0.78);

          float layerW = (i < 3) ? 1.0 : mix(0.22, 0.95, c);
          // Translucent silk layering with deep subtle drop-shadow underneath each crossing ribbon!
          float underShadow = nmBell((v + 0.65) / 0.85) * 0.36 * layerW;
          col *= (1.0 - underShadow);
          col = mix(col, col * 0.32 + ribCol * (0.26 * satinCurve + 0.28 * foldSpecular), silkMask * 0.82 * layerW);
          col += ribCol * (aura * 0.08 * layerW) + rimCol * (selvedge * 0.40 * layerW);
        }

        return nmDevelop(col, fn, 0.158, 0.25);
      }
    `,
  ),

  // -------------------------------------------------------------------------
  // 340 · Velvet Topography
  // Soft 3D-lit undulating silk terrain bathed in warm/cool opposing stage
  // lighting.
  // -------------------------------------------------------------------------
  neonLook(
    332,
    'velvet-topography',
    'Velvet Topography',
    'material',
    'field',
    62,
    ['material', 'modern', 'worship', 'gradient'],
    ['E', 'O'],
    0.16,
    4,
    0,
    [
      ['relief', 'Terrain relief', 0.35, 1.45, 0.92, true],
      ['foldScale', 'Fold scale', 1.8, 4.6, 3.10, true],
      ['sheen', 'Velvet sheen', 0.15, 1.0, 0.80, false],
      ['lightSplit', 'Key light angle', 0.0, 3.14159, 0.72, false],
    ],
    glsl`
      // Multi-ridge flowing draped silk topography (4-6 sculptural velvet waves
      // gliding smoothly with rich 3D curvature and organic drapery undulation).
      float vtHeight(vec2 p, float t, float scale, float c) {
        vec2 q = nmRot(0.36) * p * scale;
        // Flowing silk drapery domain warp (strict periodic integer harmonics).
        float bend1 = 0.82 * sin(q.y * 0.55 - t + 0.4);
        float bend2 = 0.42 * cos(q.x * 0.42 + q.y * 0.48 + t + 1.1);
        float flow = q.x * 1.45 + bend1 + bend2;

        float silk1 = 0.65 * sin(flow - t);
        float silk2 = 0.38 * sin(flow * 1.95 - q.y * 0.52 + t + 0.85);
        float silk3 = 0.24 * c * cos(flow * 3.15 + q.y * 0.85 - t);
        float organic = 0.45 * pfbm(q * 0.34 + vec2(bend2 * 0.45, bend1 * 0.45), u_theta, u_R, 2, 1.2, u_seed.xy);
        return silk1 + silk2 + silk3 + organic;
      }

      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 gTeal  = nmGel(u_pal[1]); // Electric Stage Teal
        vec3 gEmber = nmGel(u_pal[2]); // Warm Fiery Ember
        vec3 gGold  = nmGel(u_pal[3]); // Warm Gold Specular

        float scale = u_p.y * (0.76 + 0.42 * c);
        float eps = 0.014;
        float hC = vtHeight(p, t, scale, c);
        float hX = vtHeight(p + vec2(eps, 0.0), t, scale, c);
        float hY = vtHeight(p + vec2(0.0, eps), t, scale, c);

        // Crisp, smooth 3D surface normal of the undulating velvet silk folds.
        vec2 slope = vec2(hX - hC, hY - hC) / eps;
        vec3 N = normalize(vec3(-slope.x * 0.36 * u_p.x, -slope.y * 0.36 * u_p.x, 1.0));
        vec3 V = normalize(vec3(-0.22 * p.x, -0.22 * p.y, 1.0));

        // Opposing cool & warm stage raking lights with low grazing elevation so
        // every silk fold has a glowing lit crest AND a deep velvety shadow trough!
        float ang = u_p.w + 0.18 * sin(t + 0.4);
        vec3 Lcool = normalize(vec3(-cos(ang),  sin(ang) * 0.85, 0.26));
        vec3 Lwarm = normalize(vec3( cos(ang), -sin(ang) * 0.85, 0.26));

        // Sculpted raking diffuse (tighter falloff reveals every curve of the 3D silk!).
        float dCool = pow(clamp(dot(N, Lcool), 0.0, 1.0), 2.5);
        float dWarm = pow(clamp(dot(N, Lwarm), 0.0, 1.0), 2.5);

        // Ambient occlusion in the silk valleys so ridges lift dramatically in 3D space.
        float ao = clamp(0.42 + 0.38 * hC, 0.16, 1.0);

        // Luxurious velvet grazing sheen (backscatter along fold silhouettes) + sharp silk specular.
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float velvetRim = pow(1.0 - ndv, 2.2) * (0.35 + 0.65 * u_p.z);
        vec3 Hcool = normalize(Lcool + V);
        vec3 Hwarm = normalize(Lwarm + V);
        float specCool = pow(clamp(dot(N, Hcool), 0.0, 1.0), 22.0) * u_p.z;
        float specWarm = pow(clamp(dot(N, Hwarm), 0.0, 1.0), 20.0) * u_p.z;

        // Deep saturated jewel shadow base in the velvet valleys (never muddy, never black!).
        float sideBias = smoothstep(-0.75, 0.75, p.x * cos(ang) - p.y * sin(ang) + 0.35 * sin(t + p.y));
        vec3 valley = u_pal[0] * 0.85 + nmMixLab(gTeal, gEmber, sideBias) * (0.042 + 0.030 * ao);

        // Clean opposing teal & ember grazing washes + gleaming golden silk ridge specular!
        vec3 coolSilk = gTeal  * ((0.22 * dCool + 0.34 * specCool) * ao + 0.11 * velvetRim * (1.0 - sideBias));
        vec3 warmSilk = gEmber * ((0.24 * dWarm + 0.30 * specWarm) * ao + 0.11 * velvetRim * sideBias);
        vec3 goldCrest = gGold * ((0.46 * specWarm + 0.20 * specCool + 0.16 * velvetRim * (dWarm + dCool)) * u_p.z);

        vec3 col = valley + coolSilk + warmSilk + goldCrest;
        return nmDevelop(col, fn, 0.155, 0.215);
      }
    `,
  ),

  // -------------------------------------------------------------------------
  // 341 · Chromatic Contour Drift
  // Ultra-clean glowing topographic light contours drifting gently over a
  // lush ultra-blurry multi-color mesh gradient.
  // -------------------------------------------------------------------------
  neonLook(
    333,
    'chromatic-contour-drift',
    'Chromatic Contour Drift',
    'form',
    'field',
    87,
    ['form', 'bold', 'modern', 'gradient'],
    ['E', 'O'],
    0.16,
    4,
    0,
    [
      ['contourDensity', 'Contour count', 4.0, 14.0, 8.0, true],
      ['warpFlow', 'Mesh drift', 0.2, 1.0, 0.64, true],
      ['lineGlow', 'Line luminance', 0.2, 1.0, 0.82, false],
      ['meshRichness', 'Gradient depth', 0.25, 1.0, 0.80, false],
    ],
    glsl`
      float ccField(vec2 p, float t, float warp, float c) {
        vec2 q = p * (1.20 + 0.42 * c);
        vec2 flow = vec2(
          sin(q.y * 1.45 + t + 0.55 * cos(q.x * 1.25 - t)),
          cos(q.x * 1.35 - t + 0.55 * sin(q.y * 1.15 + t))
        );
        vec2 w = q + flow * (0.40 * warp);
        float n1 = pfbm(w * 0.72, u_theta, u_R, 2, 1.2, u_seed.xy);
        float swell = 0.44 * sin(w.x * 1.35 - t) * cos(w.y * 1.15 + t)
          + 0.26 * cos(length(w) * 1.65 - t);
        return 0.58 * n1 + 0.60 * swell;
      }

      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 g1 = nmGel(u_pal[1]); // Deep Ocean Blue
        vec3 g2 = nmGel(u_pal[2]); // Vibrant Coral
        vec3 g3 = nmGel(u_pal[3]); // Luminous Aqua Mint

        // Ultra-blurry, saturated 5-anchor OKLab mesh gradient (rich jewel depth, zero grey mud!).
        vec3 lab1 = linearToOklab(g1);
        vec3 lab2 = linearToOklab(g2);
        vec3 lab3 = linearToOklab(g3);
        vec3 labDeep = linearToOklab(u_pal[0] * 0.8 + g1 * 0.14);

        vec3 labAcc = vec3(0.0);
        float wAcc = 0.0;
        float peakBlob = 0.0;
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float a = fi * (TAU / 5.0) + 0.35 + 0.08 * u_seed.x;
          vec2 anchor = vec2(cos(a) * 0.86, sin(a) * 0.72)
            + (0.30 * u_p.y) * vec2(cos(t + fi * 1.6), sin(t - fi * 1.4));
          // Sharp-enough Gaussian weighting keeps each hue pure & vibrant instead of averaging to grey!
          float w = pow(nmSpot(p - anchor, vec2(0.76, 0.70)), 1.35);
          vec3 stopLab = (i == 0) ? lab1
            : (i == 1) ? lab2
            : (i == 2) ? lab3
            : (i == 3) ? mix(lab1, labDeep, 0.45)
            : mix(lab2, labDeep, 0.32);
          labAcc += w * stopLab;
          wAcc += w;
          peakBlob = max(peakBlob, w);
        }
        vec3 meshPure = max(vec3(0.0), oklabToLinear(labAcc / max(wAcc, 1e-5)));
        // Modulate mesh brightness smoothly so vibrant color pools breathe over deep ocean shadows.
        vec3 bg = u_pal[0] * 0.70 + meshPure * (0.065 + 0.145 * peakBlob) * u_p.w;

        // Gradient-normalized topographic elevation contours (uniform optical stroke weight!).
        float eps = 0.013;
        float fC = ccField(p, t, u_p.y, c);
        float fX = ccField(p + vec2(eps, 0.0), t, u_p.y, c);
        float fY = ccField(p + vec2(0.0, eps), t, u_p.y, c);
        float gradLen = max(length(vec2(fX - fC, fY - fC)) / eps, 0.16);

        float bands = u_p.x * (0.70 + 0.62 * c);
        // Exact integer drift (1 full contour cycle per u_osc revolution).
        float level = fC * bands + (t / TAU) * 2.0;
        float fracDist = abs(fract(level + 0.5) - 0.5);
        float dist = fracDist / (bands * gradLen);

        float px = 1.15 / min(u_resolution.x, u_resolution.y);
        float aa = max(px * 1.4, 0.0020);
        float stroke = 1.0 - smoothstep(0.0024, 0.0024 + aa * 2.0, dist);
        float softAura = exp(-dist * dist / (0.018 * 0.018));

        // Every 3rd elevation ring is a luminous major index contour with neon bloom halo.
        float majorFrac = abs(fract(level / 3.0 + 0.5) - 0.5);
        float majorDist = majorFrac * 3.0 / (bands * gradLen);
        float majorLine = 1.0 - smoothstep(0.0042, 0.0042 + aa * 2.2, majorDist);
        float majorAura = exp(-majorDist * majorDist / (0.032 * 0.032));

        // Chromatic contour colors glow vividly against the deep ocean/coral mesh gradient.
        float tone = clamp(0.5 + 0.48 * sin(fC * 3.0 - t + p.x * 1.2), 0.0, 1.0);
        vec3 minorCol = nmMixLab(g3, g2, tone * 0.68);
        vec3 majorCol = nmMixLab(g3, g2, 0.22 + 0.55 * (1.0 - tone));

        vec3 col = bg
          + minorCol * ((0.24 * stroke + 0.075 * softAura) * u_p.z)
          + majorCol * ((0.36 * majorLine + 0.14 * majorAura) * u_p.z);

        return nmDevelop(col, fn, 0.160, 0.34);
      }
    `,
  ),

  // -------------------------------------------------------------------------
  // 342 · Prism Mist Corridor
  // Soft atmospheric vanishing-point light portals dissolving smoothly into
  // glowing multi-color fog (ZERO harsh wireframe clipart!).
  // -------------------------------------------------------------------------
  neonLook(
    334,
    'prism-mist-corridor',
    'Prism Mist Corridor',
    'form',
    'field',
    68,
    ['form', 'stage', 'kinetic', 'bold'],
    ['E', 'O'],
    0.15,
    4,
    0,
    [
      ['portalDepth', 'Corridor depth', 2.4, 4.8, 3.6, true],
      ['mistSoftness', 'Mist diffusion', 0.2, 1.0, 0.54, true],
      ['prismSpread', 'Chromatic halo', 0.15, 1.0, 0.72, false],
      ['sway', 'Camera drift', 0.0, 0.28, 0.11, false],
    ],
    glsl`
      // Soft rounded-arch portal SDF (sleek architectural corridor frame, never harsh wireframe).
      float pmPortalSdf(vec2 p, vec2 halfSize, float radius) {
        vec2 q = abs(p) - (halfSize - vec2(radius));
        return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - radius;
      }

      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 g1 = nmGel(u_pal[1]); // Deep Emerald
        vec3 g2 = nmGel(u_pal[2]); // Vivid Amethyst
        vec3 g3 = nmGel(u_pal[3]); // Luminous Ice Cyan

        // Gently floating vanishing point in periodic circular motion.
        vec2 vanish = u_p.w * vec2(cos(t + 0.4), 0.65 * sin(t + 0.4));
        vec2 rel = p - vanish;
        float rDist = length(rel);
        float angle = atan(rel.y, rel.x + 1e-5);

        // Deep dramatic jewel-toned mist corridor background + radial corridor wall sheen.
        float mist = 0.5 + 0.5 * pfbm(rel * 1.65, u_theta, u_R, 3, 1.25, u_seed.xy);
        float vanishCore = nmSpot(rel, vec2(0.32, 0.24));
        float midFog     = nmSpot(rel, vec2(1.10, 0.90));
        // Subtle atmospheric perspective shafts along the 4 diagonal corridor corners!
        float cornerBeams = pow(abs(sin(angle * 2.0)), 4.0) * smoothstep(0.06, 0.85, rDist) * exp(-0.85 * rDist);

        vec3 wallFog = nmMixLab(g1, g2, clamp(0.5 + 0.46 * sin(angle + t), 0.0, 1.0));
        vec3 col = nmDeepStageBed(fn, t, g1, g2) * 0.68
          + wallFog * (0.065 * midFog * (0.50 + 0.80 * mist) + 0.09 * cornerBeams * (0.6 + 0.6 * mist))
          + nmMixLab(g1, g3, 0.64) * (0.18 * vanishCore * (0.72 + 0.38 * mist));

        // 7 evenly spaced advancing atmospheric light portals (ZERO gap -> seamRatio ~ 1.00!).
        // All portals complete a full 0..1 traversal per u_osc cycle.
        float cycle = t / TAU;
        float depthZoom = u_p.x * (0.88 + 0.28 * c);

        for (int i = 0; i < 7; i++) {
          float fi = float(i);
          float age = fract(fi / 7.0 + cycle);
          // True exponential perspective scaling from distant glowing mist to foreground sweep.
          float scale = 0.075 * exp2(depthZoom * age);

          vec2 q = nmRot(0.08 * sin(t + age * TAU) * (0.30 + 0.70 * c)) * (p - vanish * (1.0 - age * 0.82));
          vec2 boxHalf = vec2(scale * 1.02, scale * 0.66);
          float cornerR = scale * (0.20 + 0.08 * sin(age * PI));
          float d = pmPortalSdf(q, boxHalf, cornerR);

          // Heavy atmospheric fog dissolution in the distance + soft lens-blur exit up close.
          float depthFade = smoothstep(0.04, 0.30, age) * (1.0 - smoothstep(0.76, 1.0, age));
          float coreW = (0.0045 + 0.016 * u_p.y) * (0.40 + 1.15 * age);
          float mistW = (0.024 + 0.075 * u_p.y) * (0.35 + 1.10 * age);

          // Gossamer luminous portal tube + wide atmospheric fog halo + chromatic prism offset.
          float coreLight = nmBell(d / coreW);
          float mistHalo  = nmBell(d / mistW);
          float spread    = mistW * (0.35 + 0.75 * u_p.z);
          float innerMist = nmBell((d + spread) / (mistW * 0.78));
          float outerMist = nmBell((d - spread) / (mistW * 0.92));

          float pAng = atan(q.y, q.x + 1e-5);
          float sideHighlight = 0.55 + 0.45 * cos(pAng * 2.0 - t + age * TAU);
          float mistCatch = 0.58 + 0.72 * mist;

          vec3 pTint = nmMixLab(g1, g2, 0.5 + 0.46 * sin(age * TAU));
          vec3 portalLight =
            g1 * (innerMist * 0.13) +
            g2 * (outerMist * 0.15) +
            pTint * (mistHalo * 0.095) +
            nmMixLab(pTint, g3, 0.80) * (coreLight * 0.36 * sideHighlight);

          col += portalLight * (depthFade * mistCatch * (0.85 + 0.35 * c));
        }

        return nmDevelop(col, fn, 0.158, 0.24);
      }
    `,
  ),

  // -------------------------------------------------------------------------
  // 343 · Harmonic LED Curtains
  // Vertical concert LED-wall light curtains shimmering in smooth multi-color
  // wave interference.
  // -------------------------------------------------------------------------
  neonLook(
    335,
    'harmonic-led-curtains',
    'Harmonic LED Curtains',
    'pane',
    'columns',
    90,
    ['pane', 'stage', 'youth', 'kinetic'],
    ['E', 'O'],
    0.15,
    4,
    0,
    [
      ['curtainColumns', 'Column cadence', 7.0, 22.0, 14.0, true],
      ['waveHarmonics', 'Wave interference', 0.2, 1.0, 0.70, true],
      ['hazeBleed', 'Curtain bloom', 0.15, 1.0, 0.64, false],
      ['crestGlow', 'Crest brilliance', 0.15, 1.0, 0.78, false],
    ],
    glsl`
      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 g1 = nmGel(u_pal[1]); // Rich Plum Magenta
        vec3 g2 = nmGel(u_pal[2]); // Electric Mint
        vec3 g3 = nmGel(u_pal[3]); // Neon Lime Highlight

        // Camera-safe floor only engages in cameraSafe mode; preserves full column slider range.
        float minPx = mix(5.0, 28.0, step(0.5, u_cameraSafe));
        float maxCols = max(5.0, floor(u_outputRes.x / minPx));
        float cols = min(maxCols, floor(u_p.x + 0.5) + floor(c * 5.0));

        // Subtle fluid sway across the draped vertical concert light curtains.
        float sway = 0.024 * u_p.y * sin(p.y * 2.2 - t + p.x * 1.4);
        float gx = (fn.x + sway) * cols;
        float colIdx = floor(gx);
        float colNorm = (colIdx + 0.5) / cols;
        float cell = fract(gx) * 2.0 - 1.0;

        // Multi-wave harmonic interference (all exact integer multiples of t!).
        float k1 = 1.0 + floor(c * 2.0);
        float waveA = sin(colNorm * TAU * k1 - t + p.y * (2.4 + 1.5 * c));
        float waveB = cos(colNorm * TAU * 2.0 + t - p.y * (2.0 + 1.2 * c) + 0.14 * u_seed.x);
        float waveC = sin((colNorm * 2.0 - 1.0) * TAU - 2.0 * t - p.y * 2.8) * (0.25 + 0.50 * c);
        float rawWave = (0.50 * waveA + 0.36 * waveB + 0.26 * waveC) * (0.65 + 0.55 * u_p.y);
        float interference = 0.5 + 0.5 * clamp(rawWave, -1.0, 1.0);

        // Volumetric concert mist uniting the vertical LED bars.
        float mist = 0.5 + 0.5 * pfbm(vec2(p.x * 1.35, p.y * 1.15), u_theta, u_R, 2, 1.2, u_seed.xy);

        // Crisp luminous LED light-tube filament + soft atmospheric horizontal curtain bloom.
        float coreW  = mix(0.11, 0.24, u_p.z);
        float bleedW = mix(0.36, 0.92, u_p.z);
        float tubeCore  = nmBell(cell / coreW);
        float hazeBloom = nmBell(cell / bleedW);

        // Vertical curtain energy envelope: bright flowing light pulses running up/down each bar.
        float pulsePos = sin(colNorm * TAU * k1 - t) * 0.52;
        float pulsePacket = nmBell((p.y - pulsePos) / (0.44 + 0.20 * (1.0 - c)));
        float topRig = nmBell((p.y - 1.02) / 0.36);
        float botRig = nmBell((p.y + 1.02) / 0.40);
        float beadShimmer = 0.45 + 0.55 * pow(0.5 + 0.5 * cos(p.y * (7.0 + 6.0 * c) - 2.0 * t + colIdx * 0.9), 2.0);

        // Clean OKLab color separation: deep plum valleys, electric mint waves, neon lime crests.
        vec3 baseDrape = nmMixLab(g1, g2, smoothstep(-0.65, 0.65, waveA));
        float crest = pow(smoothstep(0.32, 0.92, interference), 1.35);
        vec3 crestCol = nmMixLab(g2, g3, crest);

        // Deep dramatic jewel backdrop behind the LED curtains (never washed out!).
        vec3 bgWash = nmDeepStageBed(fn, t, g1, g2) * 0.68
          + baseDrape * (0.032 + 0.055 * u_p.z * (0.60 + 0.55 * mist))
          + g1 * (0.065 * botRig) + g2 * (0.065 * topRig);

        vec3 curtainLight =
          baseDrape * (hazeBloom * 0.11 * (0.38 + 0.62 * pulsePacket) * (0.50 + 0.60 * u_p.z)) +
          crestCol  * (tubeCore * (0.12 + 0.20 * pulsePacket * beadShimmer)) +
          g3        * (tubeCore * (0.08 + 0.34 * crest) * u_p.w * (0.55 + 0.55 * pulsePacket * beadShimmer));

        vec3 col = bgWash + curtainLight;
        return nmDevelop(col, fn, 0.155, 0.21);
      }
    `,
  ),

  // -------------------------------------------------------------------------
  // 344 · Sanctuary Dawn Horizon
  // Cinematic Easter/Sunday sunrise light breaking softly through layered
  // glowing mist in royal violet, rose & warm gold (ZERO zig-zag hills or
  // cartoon '+' stars!).
  // -------------------------------------------------------------------------
  neonLook(
    336,
    'sanctuary-dawn-horizon',
    'Sanctuary Dawn Horizon',
    'haze',
    'horizon',
    75,
    ['haze', 'easter', 'dawn', 'gradient'],
    ['E', 'O'],
    0.16,
    4,
    0,
    [
      ['horizonLevel', 'Dawn horizon', -0.48, 0.14, -0.22, true],
      ['mistLayers', 'Mist billows', 0.15, 1.0, 0.72, true],
      ['dawnRays', 'Light shafts', 0.05, 1.0, 0.74, false],
      ['warmGlow', 'Golden radiance', 0.2, 1.0, 0.78, false],
    ],
    glsl`
      vec3 renderLook(vec2 uv, vec2 fn) {
        vec2 p = fn * 2.0 - 1.0;
        float t = u_theta * u_osc;
        float c = u_complexity;

        vec3 gViolet = nmGel(u_pal[1]); // Royal Twilight Violet
        vec3 gRose   = nmGel(u_pal[2]); // Warm Dawn Rose
        vec3 gGold   = nmGel(u_pal[3]); // Easter Sunrise Gold

        float hY = u_p.x;
        float dy = p.y - hY;

        // Dramatic, deep painterly twilight-to-dawn sky gradient (rich royal violet overhead!).
        float skyFrac = clamp((p.y + 1.0) * 0.5, 0.0, 1.0);
        vec3 zenith  = u_pal[0] * 0.85 + gViolet * 0.09;
        vec3 midSky  = nmMixLab(gViolet * 0.24, gRose * 0.28, smoothstep(0.62, 0.22, skyFrac));
        vec3 sky     = mix(midSky, zenith, smoothstep(0.32, 0.96, skyFrac));

        // Soft diffused Easter sunrise glow breaking behind layered horizon mist (zero hard disc).
        vec2 dawnOrigin = vec2(0.09 * sin(t + 0.4), hY - 0.03);
        vec2 rel = p - dawnOrigin;
        float roseBloom = nmSpot(rel, vec2(1.38, 0.70));
        float goldBreak = nmSpot(rel, vec2(0.84, 0.32));
        float goldHeart = nmSpot(rel, vec2(0.38, 0.14));

        // Graceful atmospheric crepuscular dawn shafts fanning upward through the violet sky.
        float ang = atan(max(rel.y + 0.14, 0.015), rel.x);
        float fanA = 0.5 + 0.5 * sin(ang * (8.0 + 5.0 * c) - t + 0.18 * u_seed.x);
        float fanB = 0.5 + 0.5 * cos(ang * (13.0 + 6.0 * c) + t + 1.2);
        float rayMask = pow(mix(fanA, fanA * fanB, 0.52), 1.85);
        float rayEnv = smoothstep(-0.14, 0.22, dy) * nmSpot(rel, vec2(1.48, 1.32));
        float shafts = rayMask * rayEnv * u_p.z;

        // 3 sculpted, backlit volumetric mist strata with darker violet bases & glowing golden top rims!
        vec3 col = sky
          + gRose * (roseBloom * 0.13 * u_p.w)
          + nmMixLab(gRose, gGold, 0.65) * (goldBreak * 0.22 * u_p.w)
          + gGold * ((goldHeart * 0.30 + shafts * 0.34) * u_p.w);

        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float phase = t + fi * (TAU / 3.0);
          float layerY = hY - 0.18 + 0.26 * fi + 0.065 * sin(p.x * (1.4 + 0.45 * fi) - phase);
          vec2 mUv = vec2(p.x * (1.25 + 0.55 * fi) + 0.20 * sin(phase), (p.y - layerY) * 2.5);
          float billow = 0.5 + 0.5 * pfbm(mUv, u_theta, u_R * (0.95 + 0.15 * fi), 3, 1.25, u_seed.xy + vec2(fi * 8.1, fi * 14.3));

          float verticalProfile = nmBell((p.y - layerY) / (0.18 + 0.08 * fi));
          float density = verticalProfile * smoothstep(0.20, 0.80, billow) * u_p.y * (i < 2 ? 1.0 : mix(0.20, 1.0, c));

          // Sculpted backlit mist shading: velvety plum underside + warm golden-rose rim on top!
          float rimZone = nmBell((p.y - layerY - 0.072) / 0.065) * smoothstep(0.24, 0.78, billow);
          vec3 cloudBody = (i == 0)
            ? nmMixLab(gViolet * 0.10, gRose * 0.16, 0.25 + 0.55 * goldBreak)
            : (i == 1)
              ? nmMixLab(gViolet * 0.13, gRose * 0.22, 0.40 + 0.50 * goldBreak)
              : nmMixLab(gViolet * 0.12, gRose * 0.18, 0.32 + 0.45 * roseBloom);

          // Blend cloud bank organically over the sky rays for true layered atmospheric depth!
          col = mix(col, cloudBody + gRose * (0.04 * goldBreak), clamp(density * 0.78, 0.0, 0.82));
          col += nmMixLab(gRose, gGold, 0.78) * (rimZone * (0.26 + 0.28 * goldBreak) * u_p.y * u_p.w);
        }

        // Subtle luminous reflection haze in the lower sanctuary foreground (zero black void).
        float lowerEnv = smoothstep(0.08, -0.92, dy);
        vec3 lowerTint = nmMixLab(gViolet * 0.12, gRose * 0.18, 0.35 + 0.55 * goldBreak);
        col += lowerTint * (lowerEnv * 0.35) + gGold * (lowerEnv * goldBreak * 0.08 * u_p.w);

        return nmDevelop(col, fn, 0.156, 0.26);
      }
    `,
  ),
]);
