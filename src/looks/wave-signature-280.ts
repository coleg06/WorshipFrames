// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const optics = glsl`
  // Oscillation count is an integer per loop and becomes zero on Freeze.
  float signatureClock() {
    return TAU * fract(u_phase * u_osc) + 0.031 * u_seed.x;
  }
  vec2 signatureOrbit(float a) {
    return vec2(cos(a), sin(a));
  }
  float signatureGlow(float distance, float width) {
    float q = distance / width;
    return exp2(-q * q);
  }
  float signatureRepeat(float x) {
    return fract(x + 0.5) - 0.5;
  }
  float signatureLens(vec2 p) {
    return exp2(-dot(p, p));
  }
  float signaturePulse(float a) {
    return 0.58 + 0.42 * cos(a);
  }
  vec3 signatureGel(vec3 stop) {
    return stop * min(3.0, 0.152 / max(luma709(stop), 0.001));
  }
  vec3 signatureLight(vec3 masks) {
    vec3 light = signatureGel(u_pal[1]) * masks.x + signatureGel(u_pal[2]) * masks.y
               + signatureGel(u_pal[3]) * masks.z;
    return 0.32 * u_pal[0] + light / (1.0 + 3.2 * luma709(light));
  }
`;

type SignatureLook = Pick<LookManifest, 'id' | 'slug' | 'name' | 'family' | 'composition' |
  'defaultPaletteId' | 'params' | 'tags'>;

function look(spec: SignatureLook, source: string): LookManifest {
  return {
    ...spec, version: 1, channels: ['O'], nativeRate: 0, nativeWinding: 0, nativeOsc: 4,
    breatheThreshold: 0, boilThreshold: 1,
    bitrateBoost: spec.tags.includes('gradient') ? 1.2 : 1,
    defaultFinishId: 0, provenance: BEAM_SHADER_PROVENANCE, tier: 'supporter',
    fragmentSource: optics + source,
  };
}

export const WAVE_SIGNATURE_280_LOOKS: readonly LookManifest[] = Object.freeze([
  look({
    id: 261, slug: 'cathedral-dawn-wash', name: 'Cathedral Dawn Wash',
    family: 'haze', composition: 'horizon', defaultPaletteId: 67,
    tags: ['haze', 'gradient', 'dawn'],
    params: [
      param('horizon', 'Horizon height', 0.06, 0.24, 0.135, true),
      param('bloom', 'Dawn spread', 0.58, 1.42, 1, true),
      param('shimmer', 'Mist shimmer', 0.12, 0.86, 0.5, false),
      param('arch', 'Horizon curve', 0, 0.33, 0.16, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = vec2(2.0 * fragNorm.x - 1.0, fragNorm.y);
      float t = signatureClock();
      float y = p.y - u_p.x + u_p.w * (0.32 - p.x * p.x);
      float breadth = u_p.y * mix(0.83, 1.17, u_complexity);
      float indigo = signatureLens(vec2((p.x + 0.76) / 0.44, (y - 0.025) / (0.105 * breadth)));
      float rose = signatureLens(vec2((p.x - 0.74) / 0.34, (y + 0.029) / (0.066 * breadth)));
      indigo *= 0.80 + 0.20 * cos(t + 5.4 * p.x);
      rose *= 0.78 + 0.22 * sin(t + 5.0 * p.x);
      float mist = y - 0.013 * sin(11.0 * p.x + t) - 0.049;
      float shimmer = 0.57 + u_p.z * 0.38 * cos(15.0 * p.x - t + 18.0 * y);
      float gold = signatureGlow(mist, 0.021 * breadth) * signatureGlow(p.x, 0.40) * shimmer;
      return signatureLight(vec3(indigo, rose, gold));
    }
  `),
  look({
    id: 262, slug: 'velvet-aurora-curves', name: 'Velvet Aurora Curves',
    family: 'current', composition: 'field', defaultPaletteId: 68,
    tags: ['current', 'gradient', 'aurora'],
    params: [
      param('bend', 'Ribbon curvature', 0.025, 0.15, 0.085, true),
      param('velvet', 'Ribbon softness', 0.012, 0.06, 0.031, true),
      param('fold', 'Fold depth', 0.01, 0.085, 0.045, false),
      param('light', 'Silk glint', 0.18, 1.18, 0.76, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      float x = p.x * mix(2.2, 3.7, u_complexity);
      float curve = 0.79 - u_p.x * cos(x + t) - u_p.z * sin(2.3 * x - t);
      float upper = p.y - curve;
      float lower = p.y + curve + 0.12 * sin(2.2 * p.x);
      float ribbon = signatureGlow(upper, u_p.y * 2.7) * (0.42 + 0.58 * signaturePulse(x - t));
      float fold = signatureGlow(lower, u_p.y * 2.0) * signaturePulse(1.65 * x + t);
      float rim = signatureGlow(upper - 0.095 - 0.025 * sin(x - t), u_p.y * 0.62)
                * signaturePulse(1.5 * x - t) * u_p.w;
      return signatureLight(vec3(ribbon, fold, rim));
    }
  `),
  look({
    id: 263, slug: 'prism-corner-bloom', name: 'Prism Corner Bloom',
    family: 'haze', composition: 'field', defaultPaletteId: 61,
    tags: ['haze', 'gradient', 'modern'],
    params: [
      param('reach', 'Corner reach', 0.7, 1.42, 1, true),
      param('angle', 'Prism angle', 0.32, 1.18, 0.71, true),
      param('split', 'Refraction width', 0.038, 0.15, 0.086, false),
      param('breath', 'Bloom motion', 0.04, 0.27, 0.17, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      vec2 axis = signatureOrbit(u_p.y);
      vec2 normal = vec2(-axis.y, axis.x);
      vec2 corner = vec2(-1.03, 1.03);
      float t = signatureClock();
      float reach = u_p.x * mix(0.76, 1.12, u_complexity);
      vec2 a = p - corner + 0.78 * u_p.w * signatureOrbit(t);
      vec2 b = p + corner + 0.78 * u_p.w * signatureOrbit(t + PI * 0.88);
      vec2 prismA = vec2(dot(a, axis), dot(a, normal));
      vec2 prismB = vec2(dot(b, axis), dot(b, normal));
      vec2 blueRadius = prismA / (vec2(0.177, 0.40) * reach);
      vec2 roseRadius = prismB / (vec2(0.193, 0.39) * reach);
      float blue = signatureLens(blueRadius) + 0.034 * signatureLens(blueRadius * 0.5);
      float rose = signatureLens(roseRadius) + 0.034 * signatureLens(roseRadius * 0.5);
      float fracture = dot(p - corner, axis) + 0.33 + 0.057 * cos(t + p.y * 7.0);
      float gold = signatureGlow(fracture, u_p.z) * signatureGlow(dot(p - corner, normal), 0.41 * reach);
      return signatureLight(vec3(1.1 * blue, 1.05 * rose, 0.67 * gold));
    }
  `),
  look({
    id: 264, slug: 'liquid-satin-bands', name: 'Liquid Satin Bands',
    family: 'current', composition: 'horizon', defaultPaletteId: 72,
    tags: ['current', 'gradient', 'stage'],
    params: [
      param('tilt', 'Satin tilt', -0.34, 0.34, 0.21, true),
      param('swell', 'Silk swell', 0.035, 0.19, 0.12, true),
      param('width', 'Band width', 0.018, 0.064, 0.038, false),
      param('spacing', 'Band spacing', 0.09, 0.33, 0.21, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      float x = p.x * mix(2.5, 4.1, u_complexity);
      float satin = p.y + u_p.x * p.x - u_p.y * sin(x - t) - 0.38;
      float fold = sin(1.7 * x + t);
      float under = signatureGlow(satin + u_p.w, u_p.z * 2.0) * signaturePulse(x + t);
      float ridge = signatureGlow(satin, u_p.z * (1.15 + 0.30 * fold))
                  * (0.77 + 0.23 * cos(x - t));
      float top = signatureGlow(satin - u_p.w * (0.64 + 0.11 * fold), u_p.z * 0.64)
                * signaturePulse(2.0 * x - t);
      return signatureLight(vec3(0.92 * under, ridge, 0.83 * top));
    }
  `),
  look({
    id: 265, slug: 'halo-mesh-field', name: 'Halo Mesh Field',
    family: 'haze', composition: 'field', defaultPaletteId: 61,
    tags: ['haze', 'gradient', 'worship'],
    params: [
      param('aperture', 'Lyric aperture', 0.35, 0.72, 0.55, true),
      param('mesh', 'Mesh diffusion', 0.65, 1.32, 1, true),
      param('drift', 'Node drift', 0.04, 0.31, 0.19, false),
      param('skew', 'Mesh skew', -0.3, 0.3, 0.16, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      p.x += u_p.w * p.y;
      float t = signatureClock();
      vec3 field = vec3(0.0);
      for (int i = 0; i < 4; ++i) {
        float angle = float(i) * PI * 0.5 + PI * 0.25;
        vec2 anchor = vec2(1.06, 1.12) * signatureOrbit(angle);
        vec2 node = anchor + 0.49 * u_p.z * signatureOrbit(t + angle);
        vec2 radius = vec2(0.163, 0.116) * u_p.y * mix(0.79, 1.17, u_complexity);
        vec2 delta = (p - node) / radius;
        float bloom = (signatureLens(delta) + 0.031 * signatureLens(delta * 0.53))
                    * (0.88 + 0.12 * cos(t - angle));
        field[i % 3] += bloom;
      }
      float lyrics = smoothstep(u_p.x, u_p.x + 0.35, length(p * vec2(0.9, 1.0)));
      return signatureLight(field * lyrics);
    }
  `),
  look({
    id: 266, slug: 'chronometer-arcs', name: 'Chronometer Arcs',
    family: 'form', composition: 'field', defaultPaletteId: 69,
    tags: ['form', 'bold', 'kinetic'],
    params: [
      param('dial', 'Dial radius', 0.32, 0.57, 0.46, true),
      param('gauge', 'Arc thickness', 0.007, 0.022, 0.012, true),
      param('ticks', 'Tick count', 8, 28, 16, false, { integer: true }),
      param('nodes', 'Node glow', 0.2, 1.6, 0.9, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = uv + vec2(0.035, -0.03);
      float r = length(p);
      float a = atan(p.y, p.x + 0.000001);
      float t = signatureClock();
      float gap = mix(0.049, 0.094, u_complexity);
      float outer = signatureGlow(r - u_p.x, u_p.y)
                  * smoothstep(-0.72, -0.43, cos(2.0 * a - t));
      float inner = signatureGlow(r - u_p.x + gap, u_p.y * 0.76)
                  * smoothstep(-0.64, -0.40, cos(3.0 * a + t));
      float graduations = signatureGlow(signatureRepeat((a + t) * u_p.z / TAU), 0.095)
                        * signatureGlow(r - u_p.x - 0.025, 0.014);
      float point = signatureGlow(r - u_p.x + gap * 0.5, 0.029)
                  * pow(0.5 + 0.5 * cos(4.0 * a + t), 36.0);
      return signatureLight(vec3(outer, inner + 0.75 * graduations, point * u_p.w));
    }
  `),
  look({
    id: 267, slug: 'tri-wave-lattice', name: 'Tri-Wave Lattice',
    family: 'form', composition: 'field', defaultPaletteId: 72,
    tags: ['form', 'bold', 'geometric'],
    params: [
      param('pitch', 'Triangle pitch', 0.18, 0.46, 0.29, true),
      param('wave', 'Lattice shear', 0.035, 0.25, 0.105, true),
      param('thread', 'Lattice width', 0.012, 0.05, 0.029, false),
      param('angle', 'Lattice angle', -0.54, 0.54, 0.14, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t = signatureClock();
      vec2 axis = signatureOrbit(u_p.w);
      vec2 p = vec2(dot(uv, axis), dot(uv, vec2(-axis.y, axis.x)));
      vec2 wave = vec2(sin(6.0 * p.y + t), sin(5.0 * p.x - t));
      p = (p + u_p.y * wave) * mix(0.80, 1.20, u_complexity) / u_p.x;
      float a = p.y;
      float b = dot(p, vec2(0.8660254, -0.5));
      float c = -a - b;
      vec3 mesh = vec3(
        signatureGlow(signatureRepeat(a), u_p.z) * signaturePulse(1.8 * b + t),
        signatureGlow(signatureRepeat(b), u_p.z) * signaturePulse(1.8 * c + t + TAU / 3.0),
        signatureGlow(signatureRepeat(c), u_p.z) * signaturePulse(1.8 * a + t + 2.0 * TAU / 3.0));
      float edge = 0.26 + 0.74 * smoothstep(0.24, 0.52, length(fragNorm - 0.5));
      return signatureLight(mesh * edge);
    }
  `),
  look({
    id: 268, slug: 'orbital-prism-spokes', name: 'Orbital Prism Spokes',
    family: 'form', composition: 'field', defaultPaletteId: 61,
    tags: ['form', 'bold', 'stage'],
    params: [
      param('spokes', 'Spoke count', 6, 18, 10, true, { integer: true }),
      param('radius', 'Halo radius', 0.33, 0.59, 0.45, true),
      param('trail', 'Trail separation', 0.08, 0.37, 0.23, false),
      param('warp', 'Spoke curvature', 0.0, 2.5, 1.4, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t = signatureClock();
      float r = length(uv);
      float a = atan(uv.y, uv.x + 0.000001);
      float arc = (a - t) * u_p.x / TAU + u_p.w * (r - u_p.y);
      float d = signatureRepeat(arc);
      float reach = mix(0.09, 0.21, u_complexity);
      float flare = signatureGlow(r - u_p.y + reach * 0.48, reach * 0.65)
                  * smoothstep(0.16, 0.32, r);
      float blade = signatureGlow(d, 0.062) * flare;
      float echo = signatureGlow(signatureRepeat(arc + u_p.z), 0.075) * flare
                 * signaturePulse(a * 3.0 + t);
      float halo = signatureGlow(r - u_p.y, 0.016) * signaturePulse(a * 4.0 - t);
      float tail = signatureGlow(signatureRepeat(arc + 1.72 * u_p.z), 0.033)
                 * signatureGlow(r - u_p.y + reach * 0.18, reach * 0.41);
      return signatureLight(vec3(blade, echo, 0.71 * halo + 0.37 * tail));
    }
  `),
  look({
    id: 269, slug: 'chevron-cathedral-tunnel', name: 'Chevron Cathedral Tunnel',
    family: 'form', composition: 'field', defaultPaletteId: 69,
    tags: ['form', 'bold', 'architectural'],
    params: [
      param('rise', 'Arch rise', 0.42, 1.15, 0.73, true),
      param('depth', 'Arch spacing', 1.8, 4.5, 2.83, true),
      param('height', 'Vanishing point height', -0.24, 0.20, -0.05, false),
      param('gold', 'Edge glints', 0.18, 1.22, 0.83, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - vec2(1.0, 1.0 + u_p.z);
      float t = signatureClock();
      float x = abs(p.x);
      float roof = p.y + u_p.x * x;
      float distance = max(x * 0.96, max(roof, -p.y * 0.9));
      float depth = log2(1.0 + 2.6 * distance) * u_p.y * mix(0.84, 1.16, u_complexity) - t / TAU;
      float ridge = signatureRepeat(depth);
      float span = smoothstep(0.12, 0.45, distance);
      float wall = smoothstep(-0.12, 0.15, roof - x);
      float blue = signatureGlow(ridge, 0.034) * (1.0 - 0.75 * wall);
      float rose = signatureGlow(ridge - 0.14, 0.041) * (0.34 + 0.66 * wall);
      float gold = signatureGlow(ridge + 0.082, 0.022)
                 * signatureLens(vec2((roof - x) * 3.5, 0.0)) * signaturePulse(t + 6.0 * p.y);
      return signatureLight(span * vec3(blue, rose, gold * u_p.w));
    }
  `),
  look({
    id: 270, slug: 'harmonic-ring-braid', name: 'Harmonic Ring Braid',
    family: 'form', composition: 'horizon', defaultPaletteId: 72,
    tags: ['form', 'bold', 'kinetic'],
    params: [
      param('span', 'Ring span', 0.48, 0.91, 0.75, true),
      param('braid', 'Braid amplitude', 0.08, 0.34, 0.19, true),
      param('ribbon', 'Ribbon width', 0.011, 0.032, 0.019, false),
      param('height', 'Ring height', 0.29, 0.68, 0.47, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      vec3 ribbon = vec3(0.0);
      vec3 occlusion = vec3(0.0);
      for (int i = 0; i < 3; ++i) {
        float phase = TAU * float(i) / 3.0;
        vec2 center = vec2(0.15 * sin(t + phase), u_p.y * sin(t + phase + p.x * 4.2));
        vec2 radii = vec2(u_p.x * (1.0 - 0.08 * float(i)),
                          u_p.w * (1.0 + 0.13 * cos(t + phase)));
        vec2 q = (p - center) / radii;
        float crest = (length(q) - 1.0) * min(radii.x, radii.y)
                    - mix(0.012, 0.066, u_complexity) * sin(6.0 * p.x - t + phase);
        ribbon[i] = signatureGlow(crest, u_p.z) * signaturePulse(4.0 * p.x - t + phase);
        occlusion[i] = 0.5 + 0.5 * sin(4.0 * p.x - t + phase);
      }
      vec3 rear = 1.0 - 0.63 * ribbon.yzx * occlusion.yzx;
      return signatureLight(ribbon * rear);
    }
  `),
  look({
    id: 271, slug: 'basilica-sun-shafts', name: 'Basilica Sun Shafts',
    family: 'pane', composition: 'columns', defaultPaletteId: 69,
    tags: ['pane', 'stained-glass', 'sacred'],
    params: [
      param('rake', 'Sunbeam rake', 0.36, 1.25, 0.73, true),
      param('width', 'Shaft width', 0.023, 0.09, 0.049, true),
      param('mullions', 'Mullion spacing', 0.13, 0.38, 0.24, false),
      param('dust', 'Dust brilliance', 0.18, 1.2, 0.73, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      float ray = p.x + (p.y - 0.72) * u_p.x;
      float elevation = smoothstep(-0.73, 0.49, p.y);
      float stone = smoothstep(0.08, 0.21, abs(signatureRepeat(ray / u_p.z)));
      float melt = 0.034 * sin(6.0 * p.y + t);
      float width = u_p.y * mix(0.82, 1.23, u_complexity);
      float sapphire = signatureGlow(ray + 0.68 - melt, width * 1.8) * signaturePulse(5.0 * p.y - t);
      float ruby = signatureGlow(ray - 0.58 + melt, width * 2.0) * signaturePulse(4.0 * p.y + t);
      vec2 scatter = p * vec2(23.0, 16.0);
      vec2 key = floor(scatter);
      vec2 mote = hash22(key + u_seed.xy) * 0.58 + 0.21
                + 0.105 * signatureOrbit(t + TAU * hash12(key));
      float dust = signatureGlow(length(fract(scatter) - mote), 0.095);
      float amber = signatureGlow(ray - 0.29, width * 0.8) * (0.33 + 0.9 * dust * u_p.w)
                  + 0.48 * dust * u_p.w * max(sapphire, ruby);
      return signatureLight(vec3(sapphire, ruby, amber) * elevation * (0.22 + 0.78 * stone));
    }
  `),
  look({
    id: 272, slug: 'opal-leadlight-rings', name: 'Opal Leadlight Rings',
    family: 'pane', composition: 'field', defaultPaletteId: 72,
    tags: ['pane', 'stained-glass', 'sacred'],
    params: [
      param('ring', 'Rose window radius', 0.29, 0.56, 0.43, true),
      param('lead', 'Lead came width', 0.015, 0.15, 0.068, true),
      param('facets', 'Facets per ring', 8, 24, 14, false, { integer: true }),
      param('opal', 'Opal shimmer', 0.14, 0.72, 0.45, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = uv - vec2(0.0, 0.065);
      float t = signatureClock();
      float r = length(p);
      float a = atan(p.y, p.x + 0.000001);
      vec3 rings = vec3(0.0);
      for (int i = 0; i < 3; ++i) {
        float band = float(i);
        float sector = a * u_p.z / TAU + 0.5 * band;
        float tile = signatureRepeat(sector);
        float pane = 1.0 - smoothstep(0.5 - u_p.y * 1.8, 0.5 - u_p.y * 0.3, abs(tile));
        float radius = u_p.x - band * mix(0.067, 0.113, u_complexity);
        radius += 0.010 * cos(a * u_p.z + band * PI);
        float window = signatureGlow(r - radius, 0.016 + 0.002 * band);
        float glimmer = 0.50 + u_p.w * 0.69 * cos(5.0 * a + t + band * TAU / 3.0);
        rings[i] = window * pane * (0.27 + glimmer + 0.24 * cos(TAU * tile));
      }
      return signatureLight(rings);
    }
  `),
  look({
    id: 273, slug: 'vesper-lantern-drift', name: 'Vesper Lantern Drift',
    family: 'haze', composition: 'field', defaultPaletteId: 67,
    tags: ['haze', 'prayer', 'worship'],
    params: [
      param('rise', 'Lantern rise', 0.09, 0.29, 0.20, true),
      param('radius', 'Lantern size', 0.62, 1.4, 1.02, true),
      param('halo', 'Halo diffusion', 0.15, 1.0, 0.55, false),
      param('sway', 'Lantern sway', 0.0, 0.14, 0.047, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      float scale = u_p.y * mix(0.79, 1.16, u_complexity);
      vec3 lanterns = vec3(0.0);
      // A lamp fades at the top before its loop repeats below.
      for (int i = 0; i < 12; ++i) {
        float k = float(i);
        vec2 seed = hash22(vec2(k + 2.0, u_seed.z));
        float flight = fract(t / TAU + k / 12.0);
        float x = (0.33 + 0.61 * seed.x) * (mod(k, 2.0) * 2.0 - 1.0);
        float y = mix(-0.95, 0.67, seed.y) + u_p.x * (2.0 * flight - 1.0);
        vec2 q = (p - vec2(x + u_p.w * sin(TAU * flight), y)) / scale;
        float life = sin(PI * flight);
        float wall = abs(q.x) + 0.18 * abs(q.y);
        float body = (1.0 - smoothstep(0.020, 0.030, wall))
                   * (1.0 - smoothstep(0.028, 0.043, abs(q.y)));
        float hood = signatureGlow(q.y - 0.037, 0.008) * signatureGlow(q.x, 0.026);
        float halo = signatureLens(q / vec2(0.084, 0.105));
        float flame = signatureLens((q - vec2(0.0, -0.010)) / vec2(0.010, 0.016));
        lanterns[(i / 2) % 2] += life * life * (body * 0.53 + halo * u_p.z * 0.26);
        lanterns.z += life * life * (flame * 0.71 + hood * 0.28);
      }
      return signatureLight(lanterns);
    }
  `),
  look({
    id: 274, slug: 'stained-chevron-glass', name: 'Stained Chevron Glass',
    family: 'pane', composition: 'columns', defaultPaletteId: 72,
    tags: ['pane', 'stained-glass', 'modern'],
    params: [
      param('width', 'Panel width', 0.19, 0.48, 0.31, true),
      param('rise', 'Chevron slope', 0.32, 1.54, 0.95, true),
      param('lead', 'Lead joint width', 0.022, 0.14, 0.071, false),
      param('wash', 'Backlight sweep', 0.2, 1.0, 0.76, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      float t = signatureClock();
      float x = uv.x / u_p.x;
      float flank = signatureRepeat(x);
      float h = uv.y * mix(0.82, 1.16, u_complexity) / u_p.x - u_p.y * abs(flank);
      float ridge = signatureRepeat(h);
      float bars = 1.0 - smoothstep(0.49 - u_p.z, 0.5, abs(flank));
      float joints = 1.0 - smoothstep(0.49 - u_p.z, 0.5, abs(ridge));
      float glass = bars * joints;
      float panel = floor(x + 0.5);
      float pass = signaturePulse(0.93 * panel + 6.0 * uv.y - t);
      float opposite = signaturePulse(0.93 * panel + 6.0 * uv.y - t + PI);
      float cool = signatureGlow(ridge + 0.26, 0.055) * (0.16 + u_p.w * pass);
      float warm = signatureGlow(ridge - 0.24, 0.054) * (0.18 + u_p.w * opposite);
      float bevel = signatureGlow(ridge, 0.024) * (0.2 + 0.8 * abs(pass - opposite));
      float backlight = 0.09 + 0.91 * smoothstep(0.43, 0.76, abs(2.0 * fragNorm.x - 1.0));
      return signatureLight(glass * backlight * vec3(cool, warm, bevel));
    }
  `),
  look({
    id: 275, slug: 'sanctuary-light-pillars', name: 'Sanctuary Light Pillars',
    family: 'pane', composition: 'columns', defaultPaletteId: 69,
    tags: ['pane', 'sacred', 'stage'],
    params: [
      param('aisle', 'Aisle width', 0.42, 0.70, 0.54, true),
      param('column', 'Pillar width', 0.014, 0.067, 0.034, true),
      param('fluting', 'Fluting depth', 0.045, 0.18, 0.108, false),
      param('shimmer', 'Pillar shimmer', 0.15, 0.9, 0.61, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      float y = p.y;
      float arch = u_p.z * (y * y - 0.20);
      float x = abs(p.x) - u_p.x - arch;
      float stepSize = mix(0.12, 0.19, u_complexity);
      float breath = 0.68 + 0.32 * cos(8.5 * y + 2.6 * p.x - t);
      float left = signatureGlow(x, u_p.y) * (0.52 + u_p.w * breath);
      float right = signatureGlow(x - stepSize, u_p.y * 1.06) * (0.48 + u_p.w * (1.0 - breath));
      float crown = signatureGlow(x - stepSize * 2.0, u_p.y * 0.55)
                  * signaturePulse(5.3 * y + 2.0 * p.x + t);
      float fade = 1.0 - 0.41 * smoothstep(0.65, 1.0, abs(y));
      return signatureLight(fade * vec3(left, right, crown));
    }
  `),
  look({
    id: 276, slug: 'starlit-alpine-peaks', name: 'Starlit Alpine Peaks',
    family: 'haze', composition: 'horizon', defaultPaletteId: 68,
    tags: ['haze', 'mountain', 'nature'],
    params: [
      param('ridge', 'Summit height', 0.09, 0.30, 0.19, true),
      param('aurora', 'Aurora altitude', 0.49, 0.78, 0.64, true),
      param('sweep', 'Aurora sweep', 0.04, 0.21, 0.13, false),
      param('stars', 'Starlight', 0.2, 1.4, 0.81, false),
    ],
  }, glsl`
    float alpineRidge(float x, float offset, float detail) {
      return 0.64 * (1.0 - abs(signatureRepeat(x * 1.7 + offset)) * 2.0)
           + 0.25 * (1.0 - abs(signatureRepeat(x * 3.1 - offset)) * 2.0)
           + 0.11 * (1.0 - abs(signatureRepeat(x * detail + offset)) * 2.0);
    }
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = vec2(fragNorm.x * 2.0 - 1.0, fragNorm.y);
      float t = signatureClock();
      float detail = mix(6.0, 10.0, u_complexity);
      float rear = 0.15 + u_p.x * alpineRidge(p.x, 0.67, detail);
      float front = 0.068 + u_p.x * 0.75 * alpineRidge(p.x, 0.21, detail);
      float sky = smoothstep(rear - 0.006, rear + 0.007, p.y);
      float foothill = smoothstep(front - 0.004, front + 0.005, p.y) * (1.0 - sky);
      float y = p.y - u_p.y - u_p.z * (sin(2.7 * p.x + t) + 0.30 * sin(4.8 * p.x - t));
      float green = signatureGlow(y, 0.029) * signatureGlow(p.x + 0.39, 0.80)
                  * signaturePulse(5.0 * p.x - t);
      float violet = signatureGlow(y - 0.091, 0.020) * signatureGlow(p.x - 0.30, 1.0)
                   * signaturePulse(4.0 * p.x + t);
      vec2 grid = p * vec2(43.0, 24.0);
      vec2 tile = floor(grid);
      vec2 center = 0.22 + 0.56 * hash22(tile + u_seed.xy);
      float stars = signatureGlow(length(fract(grid) - center), 0.085)
                  * smoothstep(0.63, 0.93, hash12(tile + u_seed.z))
                  * signaturePulse(t + TAU * hash12(tile + 2.7));
      float snow = signatureGlow(p.y - rear, 0.008) * (0.18 + 0.32 * signaturePulse(t + p.x * 7.0));
      return signatureLight(vec3(green * sky + 0.047 * foothill,
        violet * sky + 0.073 * foothill, u_p.w * stars * sky + snow));
    }
  `),
  look({
    id: 277, slug: 'moonbeam-lake-ripples', name: 'Moonbeam Lake Ripples',
    family: 'current', composition: 'horizon', defaultPaletteId: 65,
    tags: ['current', 'water', 'nature'],
    params: [
      param('shore', 'Shoreline height', 0.27, 0.51, 0.39, true),
      param('pitch', 'Ripple pitch', 6.0, 19.0, 12.0, true),
      param('spread', 'Moonbeam spread', 0.15, 0.64, 0.40, false),
      param('drift', 'Water drift', 0.04, 0.31, 0.18, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = vec2(fragNorm.x * 2.0 - 1.0, fragNorm.y);
      float t = signatureClock();
      float d = max(0.0, u_p.x - p.y);
      float water = smoothstep(0.0, 0.043, d);
      float x = p.x + u_p.w * sin(20.0 * d + t);
      float wave = sqrt(d + 0.027) * u_p.y * mix(0.84, 1.22, u_complexity)
                 + t / TAU + 0.20 * sin(9.0 * x - 7.0 * d);
      float ripple = signatureRepeat(wave);
      float halo = u_p.z * (0.43 + 1.44 * d);
      float jade = signatureGlow(ripple - 0.26, 0.083) * signatureGlow(x + 0.40, halo)
                 * signaturePulse(13.0 * x - t + 15.0 * d);
      float blue = signatureGlow(ripple + 0.23, 0.084) * signatureGlow(x - 0.42, halo)
                 * signaturePulse(11.0 * x + t + 13.0 * d);
      float silver = signatureGlow(ripple, 0.065) * signatureGlow(x, halo * 0.81)
                   * (0.58 + 0.42 * cos(9.0 * x - t));
      return signatureLight(water * vec3(jade, blue, 0.91 * silver));
    }
  `),
  look({
    id: 278, slug: 'winter-frost-prism', name: 'Winter Frost Prism',
    family: 'pane', composition: 'field', defaultPaletteId: 68,
    tags: ['pane', 'christmas', 'glitter', 'festive'],
    params: [
      param('pitch', 'Fern spacing', 0.23, 0.46, 0.35, true),
      param('spread', 'Fern spread', 0.63, 1.31, 1.01, true),
      param('cut', 'Crystal thickness', 0.008, 0.029, 0.017, false),
      param('spark', 'Prism sparkle', 0.13, 1.25, 0.87, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      float depth = 1.0 - abs(p.y);
      float stem = p.x + (0.09 + 0.32 * depth) * p.y + 0.019 * sin(12.0 * depth + t);
      float x = signatureRepeat(stem / u_p.x);
      float tier = depth * mix(12.0, 19.0, u_complexity);
      float branch = signatureRepeat(tier + abs(x) * 1.40);
      float span = min(0.45, u_p.y * mix(0.40, 0.06, smoothstep(0.0, 0.40, depth)));
      float taper = 1.0 - smoothstep(span * 0.7, span, abs(x));
      float frond = signatureGlow(branch, u_p.z * 3.8) * taper;
      float barb = signatureGlow(signatureRepeat(2.0 * tier + 1.4 * abs(x) - 0.28), u_p.z * 3.3)
                 * (1.0 - smoothstep(span * 0.28, span * 0.62, abs(x)));
      float frame = 1.0 - smoothstep(0.19, 0.43, depth);
      float gleam = signaturePulse(8.0 * p.x + 6.0 * p.y + t);
      float jade = signatureGlow(x, u_p.z * 2.4) * (0.36 + 0.64 * gleam);
      float violet = frond * (0.78 - 0.47 * gleam);
      float prism = (barb * 0.6 + frond * smoothstep(0.0, span * 0.8, abs(x)))
                  * u_p.w * gleam;
      return signatureLight(frame * vec3(jade, violet, prism));
    }
  `),
  look({
    id: 279, slug: 'festival-spark-curtain', name: 'Festival Spark Curtain',
    family: 'haze', composition: 'columns', defaultPaletteId: 72,
    tags: ['haze', 'glitter', 'sparkle', 'festive'],
    params: [
      param('curtain', 'Curtain opening', 0.23, 0.78, 0.51, true),
      param('size', 'Spark size', 0.7, 1.5, 1.06, true),
      param('sway', 'Curtain sway', 0.025, 0.23, 0.13, false),
      param('metal', 'Metallic glints', 0.25, 1.4, 0.94, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = fragNorm * 2.0 - 1.0;
      float t = signatureClock();
      vec2 grid = p * vec2(mix(12.0, 19.0, u_complexity), 11.0);
      vec2 tile = floor(grid);
      vec2 seed = hash22(tile + u_seed.xy);
      float age = t + TAU * seed.x;
      vec2 center = 0.5 + (seed - 0.5) * 0.35
                  + vec2(u_p.z * cos(age), 0.24 * sin(age));
      vec2 q = (fract(grid) - center) / u_p.y;
      float bead = signatureLens(q / vec2(0.132, 0.074));
      float bar = signatureLens(q / vec2(0.026, 0.19));
      float glint = pow(signaturePulse(age), 3.0) * bar * u_p.w;
      float curtains = smoothstep(u_p.x - 0.10, u_p.x + 0.25, abs(p.x));
      float festoon = signatureGlow(p.y - 0.88 + 0.26 * (1.0 - p.x * p.x), 0.13);
      float split = smoothstep(0.35, 0.66, seed.y);
      float taper = 0.75 * max(curtains, festoon);
      return signatureLight(taper * vec3(bead * split, bead * (1.0 - split), glint));
    }
  `),
  look({
    id: 280, slug: 'jubilee-crown-burst', name: 'Jubilee Crown Burst',
    family: 'form', composition: 'field', defaultPaletteId: 61,
    tags: ['form', 'easter', 'celebration', 'bold'],
    params: [
      param('opening', 'Crown opening', 0.56, 0.94, 0.75, true),
      param('points', 'Crown points', 4, 13, 8, true, { integer: true }),
      param('flare', 'Crown flare', 0.055, 0.22, 0.13, false),
      param('fillet', 'Ring width', 0.009, 0.042, 0.021, false),
    ],
  }, glsl`
    vec3 renderLook(vec2 uv, vec2 fragNorm) {
      vec2 p = (fragNorm * 2.0 - 1.0) * vec2(0.92, 1.12);
      float t = signatureClock();
      float a = atan(p.y, p.x + 0.000001);
      float r = length(p);
      float course = u_p.x + u_p.z * pow(0.5 + 0.5 * cos(u_p.y * a), 2.5);
      float spacing = mix(0.073, 0.134, u_complexity);
      float burst = (r - course) / spacing - t / TAU;
      float crown = smoothstep(0.04, 0.15, r - u_p.x + 0.15)
                  * (1.0 - smoothstep(0.10, 0.30, r - course));
      float blue = signatureGlow(signatureRepeat(burst + 0.34), u_p.w * 3.9)
                 * signaturePulse(3.0 * a - t);
      float rose = signatureGlow(signatureRepeat(burst - 0.31), u_p.w * 3.3)
                 * signaturePulse(3.0 * a - t + TAU / 3.0);
      float gold = signatureGlow(signatureRepeat(burst), u_p.w * 2.65)
                 * (0.36 + 0.64 * pow(0.5 + 0.5 * cos(u_p.y * a), 4.0));
      return signatureLight(crown * vec3(blue, rose, gold));
    }
  `),
]);
