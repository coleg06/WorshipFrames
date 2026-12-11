// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Geometry is drawn in tile units measured against the short side. Each mask
// paints a separate gel; nearer strokes can occlude the ones behind them.
const BRUSH = glsl`
  float stroke(float distanceToSpine, float halfWidth) {
    float d = abs(distanceToSpine) - halfWidth * u_p.y * (1.0 - 0.16 * u_cameraSafe * u_complexity);
    float feather = mix(0.008, 0.010, u_cameraSafe);
    float core = 1.0 - smoothstep(-feather, feather, d);
    float spill = 1.0 - smoothstep(0.0, 0.12, d);
    return 0.976 * core + 0.024 * spill;
  }
  float repeatDist(float x) { return abs(fract(x + 0.5) - 0.5); }
  vec3 gel(vec3 color) {
    // Equal exposure makes saturated blue and green carry similar visual weight.
    // Limit channel gain for very deep blues and for custom, near-black stops.
    return color * min(0.149 / max(luma709(color), 0.0001),
                       0.78 / max(max(color.r, max(color.g, color.b)), 0.0001));
  }
  vec3 paint(vec3 masks) {
    vec3 c = mix(u_pal[0], gel(u_pal[1]), masks.x);
    c = mix(c, gel(u_pal[2]), masks.y);
    return mix(c, gel(u_pal[3]), masks.z);
  }
`;

const STAGE = glsl`
  vec3 renderLook(vec2 uv, vec2 fragNorm) {
    float angle = TAU * (u_speed == 0.0 ? 0.0 : fract(u_phase * u_osc));
    // The camera-safe output pass spreads light. Leave space between fine rails.
    float repeats = mix(0.68, mix(1.52, 1.22, u_cameraSafe), u_complexity);
    vec2 p = uv * u_p.x * repeats + fract(u_seed.xy * 0.1031);
    return paint(motif(p, angle + u_seed.z, u_complexity * (1.0 - 0.70 * u_cameraSafe)));
  }
`;

const BRAID = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    p.y += 0.16 * p.x;
    vec3 ribbons;
    for (int i = 0; i < 3; ++i) {
      float a = 2.9 * p.x + TAU * float(i) / 3.0 + 0.64 * sin(t + 0.28 * p.x);
      float strand = p.y - 0.31 * sin(a);
      float twist = 0.65 + 0.35 * cos(a);
      float edge = stroke(repeatDist(strand), 0.025 + 0.014 * twist);
      float piping = stroke(repeatDist(strand - 0.089), 0.007) * detail;
      ribbons[i] = max(edge, piping);
    }
    // A small ground-colored gap under the front strand clarifies the crossing.
    float under = 1.0 - 0.9 * smoothstep(0.01, 0.36, ribbons.z);
    ribbons.xy *= under;
    return ribbons;
  }
`;

const SHARDS = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    p.x += 0.32 * p.y;
    float col = floor(p.x);
    float drop = 0.08 * sin(t + col * 1.7) + 0.23 * col;
    vec2 q = fract(vec2(p.x, p.y + drop)) - 0.5;
    q.x *= mod(col, 2.0) < 1.0 ? 1.0 : -1.0;
    // Three facets share a tip. Their angular widths taper towards that tip.
    float h = clamp((q.y + 0.43) / 0.81, 0.0, 1.0);
    float body = smoothstep(-0.45, -0.40, q.y) * (1.0 - smoothstep(0.35, 0.42, q.y + 0.38 * q.x));
    float spine = q.x - (0.09 - 0.19 * h);
    vec3 faces = vec3(stroke(spine + 0.18*h, 0.094*h),
                      stroke(spine, 0.073*h), stroke(spine - 0.16*h, 0.073*h));
    float glint = stroke(spine - 0.34*h, 0.011) * smoothstep(0.22, 0.5, h);
    faces.z = max(faces.z, detail * glint);
    return body * faces;
  }
`;

const CASCADE = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    p.y += 0.22 * p.x;
    vec2 cell = floor(p);
    vec2 q = fract(p) - vec2(0.5, 0.02);
    // Arcs are inset from the boundaries, so neighboring fans turn independently.
    float a = 0.41 * sin(t + dot(cell, vec2(1.3, 2.1)));
    float r = length(q);
    float bearing = atan(q.x, max(0.0001, q.y));
    float fan = (1.0 - smoothstep(1.04, 1.28, abs(bearing - a))) * smoothstep(0.0, 0.04, q.y);
    vec3 rings = vec3(stroke(r - 0.24, 0.037), stroke(r - 0.49, 0.038), stroke(r - 0.72, 0.037));
    rings.x = max(rings.x, detail * stroke(r - 0.61, 0.009));
    return rings * fan * (1.0 - smoothstep(0.43, 0.50, abs(q.x)));
  }
`;

const LATTICE = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    vec2 d = vec2(p.x + 0.76*p.y, p.x - 0.76*p.y);
    d += 0.08 * vec2(sin(t + p.y), cos(t + 0.7*p.x));
    vec2 edge = abs(fract(d + 0.5) - 0.5);
    float rails = stroke(edge.x, 0.037);
    float reverse = stroke(edge.y, 0.034);
    // The keystone is itself a smaller diamond in each open lattice panel.
    float diamond = abs(fract(p.x + 0.5*d.y) - 0.5);
    float bezel = stroke(max(abs(edge.x - 0.5), abs(edge.y - 0.5)) - 0.20, mix(0.022, 0.018, u_cameraSafe));
    float pin = stroke(edge.x - 0.125, 0.011) * smoothstep(0.16, 0.30, diamond);
    return vec3(max(rails, detail * (1.0 - u_cameraSafe) * pin), reverse, bezel);
  }
`;

const TRUSS = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    p.y += 0.24 * p.x + 0.065 * sin(t + p.x);
    float beam = fract(p.y + 0.5) - 0.5;
    float bay = p.x + 0.09 * cos(t + floor(p.y + 0.5));
    float brace = 0.50 * (4.0 * repeatDist(bay) - 1.0);
    float frame = 1.0 - smoothstep(0.205, 0.235, abs(beam));
    float strut = stroke(beam - 0.4 * brace, 0.048) * frame;
    float tie = detail * stroke(repeatDist(bay * 2.0), 0.026) * frame;
    return vec3(stroke(beam + 0.21, 0.035), stroke(beam - 0.21, 0.035), max(strut, tie));
  }
`;

const BAUHAUS = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    p += 0.070 * vec2(cos(t), sin(t));
    vec2 tile = floor(p);
    vec2 q = fract(p);
    if (mod(tile.x + tile.y, 2.0) > 0.5) q.x = 1.0 - q.x;
    // Paired quarter-circles turn through adjacent tiles like a Truchet path.
    float radius = length(q);
    float opposite = length(1.0 - q);
    float gutter = smoothstep(0.015, 0.050, min(min(q.x, q.y), min(1.0-q.x, 1.0-q.y)));
    float trim = detail * stroke(opposite - 0.67, 0.013);
    return gutter * vec3(stroke(radius - 0.52, 0.061),
                         max(stroke(opposite - 0.48, 0.054), trim),
                         stroke(radius - 0.25, 0.053));
  }
`;

const VORTEX = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    // Repeat the medallions on the wall. Fade the arms inside the central eye.
    vec2 grid = p / 2.0;
    grid.x += 0.5 * mod(floor(grid.y), 2.0);
    vec2 q = fract(grid) - 0.5;
    float radius = length(q);
    float eye = smoothstep(0.044, 0.10, radius);
    float rim = 1.0 - smoothstep(0.44, 0.49, radius);
    float theta = (abs(q.x) < 0.00001) ? sign(q.y) * 0.5 * PI : atan(q.y, q.x);
    float turn = t + dot(floor(grid), vec2(1.7, 2.2));
    float spiral = 2.0 * theta / TAU + 1.62 * radius + 0.094 * sin(turn + 4.0*radius);
    vec3 arm = vec3(stroke(repeatDist(spiral), 0.053), stroke(repeatDist(spiral - 0.3333), 0.053),
                    stroke(repeatDist(spiral + 0.3333), 0.053));
    arm.z = max(arm.z, detail * stroke(repeatDist(spiral + 0.21), 0.011));
    return arm * eye * rim;
  }
`;

const STAINED = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    float x = fract(p.x) - 0.5;
    float y = fract(p.y + 0.11 * sin(t + floor(p.x))) - 0.40;
    // The two shoulders intersect at a pointed crown like a lancet window.
    float arch = length(vec2(abs(x) + 0.28, max(y, 0.0)));
    float rail = stroke(arch - 0.67, 0.019);
    float inset = stroke(arch - 0.51, 0.021);
    float sill = smoothstep(-0.31, -0.21, y) * (1.0 - smoothstep(0.54, 0.60, y));
    float rose = stroke(length(vec2(x, y - 0.24)) - 0.098, 0.023);
    float mullion = stroke(x, 0.022) * (1.0 - smoothstep(0.09, 0.14, y));
    float lead = detail * stroke(arch - 0.59, 0.007);
    return sill * vec3(rail, max(inset, lead), max(rose, mullion));
  }
`;

const CHEVRONS = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    float left = repeatDist(p.x * 0.76 + 0.085 * sin(t));
    float right = repeatDist(p.x * 0.76 + 0.5 + 0.075 * cos(t));
    float wave = p.y - 0.94 * left + 0.05 * sin(t + p.x);
    float counter = p.y + 0.74 * right + 0.13;
    float echo = detail * stroke(repeatDist(counter + 0.087), 0.008);
    return vec3(stroke(repeatDist(wave), 0.038),
                stroke(repeatDist(wave - 0.18), 0.035),
                max(stroke(repeatDist(counter), 0.038), echo));
  }
`;

const PLANES = glsl`
  vec3 motif(vec2 p, float t, float detail) {
    vec3 planes;
    for (int i = 0; i < 3; ++i) {
      float layer = float(i);
      vec2 q = p * (0.74 + layer * 0.21);
      q += vec2(0.13 + 0.065*layer, 0.08) * vec2(sin(t + layer*2.1), cos(t + layer*2.1));
      q.y += (0.55 - 0.44*layer) * q.x + layer * 0.31;
      float row = floor(q.y + 0.5);
      float x = fract(q.x / 1.6 + 0.36*row + 0.22*layer);
      float y = fract(q.y + 0.5) - 0.5;
      // Skew-cut end caps and a taper distinguish the floating light planes.
      float ends = smoothstep(0.06, 0.13, x + 0.4*y) * (1.0 - smoothstep(0.78, 0.85, x + 0.4*y));
      float slab = stroke(y, mix(0.070, 0.026, x));
      planes[i] = ends * max(slab, detail * stroke(y - 0.115, 0.010));
    }
    return planes;
  }
`;

function stageLook(
  id: number, slug: string, name: string, motif: string, defaultPaletteId: number, scale: number,
  tags: readonly string[],
): LookManifest {
  return {
    id, slug, name, family: 'form', version: 1, composition: 'field', channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1, breatheThreshold: 0.25, boilThreshold: 1.8,
    bitrateBoost: 1.1, defaultPaletteId, defaultFinishId: 0, tier: 'supporter',
    params: [
      param('scale', 'Repeats per short side', scale * 0.8, scale * 1.25, scale, true),
      param('weight', 'Stroke weight', 0.85, 1.03, 1, true),
    ],
    fragmentSource: BRUSH + motif + STAGE, provenance: BEAM_SHADER_PROVENANCE,
    tags: ['geometry', 'multicolor', 'ultrawide', ...tags],
  };
}

export const WAVE_BOLD_ARC_B_LOOKS: readonly LookManifest[] = Object.freeze([
  stageLook(131, 'braided-helix-ribbons', 'Braided Helix Ribbons', BRAID, 61, 2.7, ['ribbon', 'braid']),
  stageLook(132, 'prism-shard-cascade', 'Prism Shard Cascade', SHARDS, 66, 3.6, ['facets', 'prism']),
  stageLook(133, 'kinetic-arc-cascade', 'Kinetic Arc Cascade', CASCADE, 63, 3.2, ['arc', 'fan']),
  stageLook(134, 'diamond-lattice-pulse', 'Diamond Lattice Pulse', LATTICE, 65, 2.9, ['lattice', 'diamond']),
  stageLook(135, 'dual-hue-stage-trusses', 'Dual-Hue Stage Trusses', TRUSS, 62, 2.8, ['truss', 'architectural']),
  stageLook(136, 'interlocking-bauhaus-curves', 'Interlocking Bauhaus Curves', BAUHAUS, 72, 3.0, ['curve', 'tile']),
  stageLook(137, 'chromatic-ribbon-vortex', 'Chromatic Ribbon Vortex', VORTEX, 68, 3.9, ['ribbon', 'spiral']),
  stageLook(138, 'vaulted-stained-arcs', 'Vaulted Stained Arcs', STAINED, 69, 3.4, ['vault', 'stained-glass']),
  stageLook(139, 'chevron-wave-interference', 'Chevron Wave Interference', CHEVRONS, 67, 2.8, ['chevron', 'wave']),
  stageLook(140, 'parallax-light-planes', 'Parallax Light Planes', PLANES, 70, 3.0, ['parallax', 'planes']),
]);
