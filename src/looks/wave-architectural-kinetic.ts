// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// Bodies are compiled individually with the engine's GLSL stdlib. All distances
// are in short-side units unless explicitly calculated from frame fractions.
const STAGE = glsl`
  float stageAngle() {
    return TAU * fract(u_speed == 0.0 ? 0.0 : u_phase) * u_osc + u_seed.z;
  }
  float pixelWidth() {
    return max(1.0 / min(u_resolution.x, u_resolution.y),
               mix(1.0, 2.5, u_cameraSafe) / min(u_outputRes.x, u_outputRes.y));
  }
  float band(float d, float halfWidth) {
    float aa = clamp(fwidth(d), pixelWidth(), 3.0*pixelWidth());
    return 1.0 - smoothstep(halfWidth - 0.5*aa, halfWidth + aa, abs(d));
  }
  float velvet(float d, float width) {
    float q = d / max(width, 1.5 * pixelWidth());
    return exp(-q*q);
  }
  float boxDistance(vec2 q, vec2 halfSize) {
    vec2 b = abs(q) - halfSize;
    return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
  }
  float solid(float d) {
    float aa = clamp(fwidth(d), pixelWidth(), 3.0*pixelWidth());
    return 1.0 - smoothstep(-aa, aa, d);
  }
  float edgeKey(float x) {
    // At least 72% of any frame stays under the dark-stock lightness.
    return smoothstep(0.36, 0.49, abs(x - 0.5));
  }
  vec3 enamel(float energy, float tint, float rim) {
    float light = clamp(energy * mix(0.68, 1.24, u_p.y), 0.0, 1.0);
    vec3 pigment = samplePalette(clamp(tint, 0.0, 1.0));
    float stockL = mix(0.075, mix(0.234, 0.51, rim), light);
    float gain = stockL / max(0.001, linearToOklab(pigment).x);
    vec3 c = pigment * (gain * gain * gain);
    return c * min(1.0, 0.136 / max(0.00001, luma709(c)));
  }
`;

function stage(
  id: number, slug: string, name: string, family: LookManifest['family'],
  composition: LookManifest['composition'], palette: number, control: string,
  label: string, tags: string[], body: string,
): LookManifest {
  return {
    id, slug, name, family, version: 1, composition, channels: ['O'],
    nativeRate: 0, nativeWinding: 0, nativeOsc: 1,
    breatheThreshold: 0.2, boilThreshold: 1.8, bitrateBoost: 1.1,
    defaultPaletteId: palette, defaultFinishId: 0,
    params: [
      param(control, label, 0, 1, 0.5, true),
      param('light', 'Key light', 0, 1, 0.6, true),
    ],
    fragmentSource: (STAGE + body).replace(
      /\b(stageAngle|pixelWidth|band|velvet|boxDistance|solid|edgeKey|enamel)\b/g,
      symbol => `wf${id}_${symbol}`,
    ),
    provenance: BEAM_SHADER_PROVENANCE, tags,
  };
}

export const WAVE_ARCHITECTURAL_KINETIC_LOOKS: readonly LookManifest[] = Object.freeze([
  stage(53, 'chevron-relay', 'Chevron Relay', 'form', 'columns', 37,
    'rake', 'Chevron rake', ['chevron', 'kinetic', 'stage'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle();
      float spine = sqrt(uv.y*uv.y + 0.001);
      float pitch = mix(0.67, 0.24, u_complexity);
      float x = uv.x - spine * mix(0.54, 1.38, u_p.x);
      float tile = x / pitch + 0.12*sin(a) + u_seed.x/64.0;
      float d = (fract(tile + 0.5) - 0.5) * pitch;
      float plate = band(d, 0.135*pitch);
      float lip = band(d + 0.115*pitch, 0.026*pitch);
      float relay = 0.67 + 0.33*cos(3.1*x - a);
      return enamel(relay*(0.58*plate + 0.43*lip + 0.15*velvet(d, 0.21*pitch)),
                    0.37 + 0.43*plate + 0.18*lip, edgeKey(fn.x));
    }
  `),
  stage(54, 'processional-portal', 'Processional Portal', 'form', 'columns', 26,
    'depth', 'Hall depth', ['perspective', 'colonnade', 'architecture'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      vec2 p = (fn - vec2(0.5 + 0.023*sin(stageAngle()), 0.56)) * 2.0;
      float energy = 0.0, brass = 0.0;
      for (int i=0; i<7; i++) {
        float k = float(i), size = 1.19 * exp(-k * mix(0.20, 0.33, u_p.x));
        float layer = clamp(2.0 + 5.0*u_complexity - k, 0.0, 1.0);
        // Receding piers meet a lintel with a chamfered inside corner.
        float upright = abs(p.x)/0.94;
        float q = max(max(upright, p.y/0.77), (upright + p.y/0.77) * 0.54);
        float relief = velvet(q-size, 0.050*size);
        float foot = smoothstep(-0.86*size - 0.04, -0.86*size, p.y);
        float side = 0.72 + 0.22*sin(stageAngle() + k*0.79 + 1.9*p.x);
        energy += layer*foot*side*(0.73*relief + 0.22*velvet(q-size,0.13*size));
        brass += layer*foot*relief;
      }
      return enamel(energy, 0.35 + 0.60*min(brass, 1.0), edgeKey(fn.x));
    }
  `),
  stage(55, 'mercury-blades', 'Mercury Blades', 'material', 'columns', 36,
    'warp', 'Reflection bend', ['liquid', 'chrome', 'prism'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), pitch = mix(0.52, 0.19, u_complexity);
      float tile = (uv.x + 0.08*uv.y)/pitch + u_seed.x/64.0;
      float s = fract(tile + 0.5) - 0.5;
      float mask = band(s*pitch, 0.40*pitch);
      float bend = (0.08 + 0.21*u_p.x)*sin(uv.y*4.8 + 1.1*uv.x + a);
      float stripe = velvet((s - bend)*pitch, 0.086*pitch);
      float bevel = velvet((s + 0.31)*pitch, 0.063*pitch);
      float face = 0.19 + 0.19*sin(s*5.0 + 2.1*uv.y - 0.42*cos(a));
      return enamel(mask*(face + 0.65*stripe + 0.41*bevel),
                    0.40 + 0.56*max(stripe, bevel), edgeKey(fn.y));
    }
  `),
  stage(56, 'cymatic-basin', 'Cymatic Basin', 'form', 'field', 47,
    'resonance', 'Resonance', ['cymatics', 'resonance', 'rings'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle();
      vec2 p = uv - vec2(0.26*sin(u_seed.y), -0.19);
      float r = length(p);
      vec2 n = p / max(r, 0.001);
      float petal = (n.x*n.x - n.y*n.y)*(2.0*n.x*n.y);
      float mode = petal * (0.15 + 0.19*u_p.x) * sin(1.8*r + a);
      float pitch = mix(0.32, 0.14, u_complexity);
      float phase = TAU*r*(1.0 + mode)/pitch;
      float nodes = exp(-3.8*(1.0 - cos(phase)));
      float damping = smoothstep(0.015, 0.10, r)/(1.0 + 0.75*r);
      float lobe = 0.67 + 0.28*(n.x*n.x - n.y*n.y)*cos(a + r);
      return enamel(damping*lobe*(nodes + 0.17*exp(-0.8*(1.0-cos(phase)))),
                    0.34 + 0.59*nodes, edgeKey(fn.y));
    }
  `),
  stage(57, 'hinged-paper', 'Hinged Paper', 'material', 'field', 31,
    'fold', 'Fold relief', ['origami', 'panels', 'folds'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), pitch = mix(0.77, 0.31, u_complexity);
      vec2 p = vec2(uv.x + 0.44*uv.y, 1.18*uv.y)/pitch + u_seed.xy/64.0;
      // Three intersecting valley folds produce triangular, hinged facets.
      float f = TAU*p.x, g = TAU*p.y, h = f-g;
      float rounding = mix(0.25, 0.085, u_p.x);
      vec3 planes = sin(vec3(f,g,h));
      planes /= sqrt(planes*planes + rounding*rounding);
      vec3 normal = normalize(vec3(planes.x + 0.64*planes.z, planes.y - 0.72*planes.z, 1.3));
      vec3 lamp = normalize(vec3(-0.58 + 0.28*sin(a), 0.45 + 0.24*cos(a), 0.7));
      float face = max(dot(normal, lamp), 0.0);
      float crease = exp(-8.0*(1.0 - cos(h)));
      return enamel(0.08 + 0.74*face*face + 0.14*crease,
                    0.28 + 0.44*face + 0.20*crease, edgeKey(fn.y));
    }
  `),
  stage(58, 'silk-flytower', 'Silk Flytower', 'current', 'columns', 39,
    'draw', 'Curtain sweep', ['curtain', 'sweep', 'led'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), drop = 1.0-fn.y;
      float drape = drop*drop*(0.16 + 0.24*u_p.x)*sin(2.2*uv.x + a);
      float pitch = mix(0.46, 0.16, u_complexity);
      float fold = TAU*(uv.x + drape + 0.06*drop)/pitch + u_seed.x;
      float silk = exp(-2.7*(1.0 - cos(fold + 0.44*sin(fold))));
      float scallop = 0.26 + 0.14*cos(2.8*uv.x - 0.55*sin(a));
      float hem = smoothstep(scallop - 0.08, scallop + 0.10, fn.y);
      float light = hem*(0.24 + 0.71*silk)*(0.48 + 0.52*fn.y);
      return enamel(light, 0.30 + 0.56*silk, edgeKey(fn.y));
    }
  `),
  stage(59, 'counterpoint-ribbons', 'Counterpoint Ribbons', 'current', 'horizon', 43,
    'span', 'Ribbon span', ['harmonic', 'ribbon', 'lattice'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), energy = 0.0, silk = 0.0;
      for (int i=0; i<7; i++) {
        float k = float(i), layer = clamp(2.0 + 5.0*u_complexity - k, 0.0, 1.0);
        float s = 3.6*uv.x + 0.96*k + 0.47*sin(a);
        float y = 0.29*cos(s) * mix(0.56, 1.15, u_p.x)
                + 0.043*sin(2.0*s - a) - 0.13;
        float width = 0.011 + 0.019*(0.5 + 0.5*sin(s));
        float ribbon = band(uv.y-y, width);
        float sheen = velvet(uv.y-y-0.46*width, 0.45*width);
        float weave = 0.53 + 0.30*cos(s + 0.6*k);
        energy = mix(energy, weave + 0.22*sheen, layer*ribbon);
        silk = mix(silk, 0.55 + 0.29*cos(k*1.45), layer*ribbon);
      }
      return enamel(energy, 0.24 + 0.73*silk, edgeKey(fn.y));
    }
  `),
  stage(60, 'fan-vault', 'Fan Vault', 'form', 'columns', 32,
    'rise', 'Vault rise', ['cathedral', 'stone', 'vault'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), light = 0.0, ridge = 0.0;
      vec2 p = (fn-0.5)*2.0;
      for (int side=0; side<2; side++) {
        float signX = float(side)*2.0 - 1.0;
        float reach = 1.0 - signX*p.x;
        for (int i=0; i<6; i++) {
          float k = float(i), layer = clamp(2.0 + 4.0*u_complexity - k, 0.0, 1.0);
          float height = 0.48 + 0.13*k + 0.32*u_p.x;
          float rib = -0.62 + height*(1.0-exp(-3.3*reach)) - 0.23*reach*reach;
          float d = p.y-rib;
          float key = 0.65 + 0.22*cos(2.4*reach + k*0.6 - signX*a);
          float sculpt = velvet(d, 0.026) + 0.29*velvet(d+0.028, 0.060);
          light = max(light, layer*key*sculpt);
          ridge = max(ridge, layer*velvet(d, 0.023));
        }
      }
      return enamel(light, 0.28 + 0.68*ridge, edgeKey(fn.x));
    }
  `),
  stage(61, 'suspended-stelae', 'Suspended Stelae', 'form', 'columns', 38,
    'lift', 'Suspension travel', ['monolith', 'floating', 'pillars'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), pitch = mix(0.66, 0.25, u_complexity);
      float cell = floor(uv.x/pitch + 0.5);
      float seed = hash12(vec2(cell, u_seed.x));
      float lift = (0.038 + 0.07*u_p.x)*sin(a + TAU*seed);
      float height = 0.13 + 0.19*seed;
      vec2 p = vec2(uv.x - cell*pitch, uv.y + 0.12 - height - lift);
      p.y -= 0.19*p.x;
      float d = boxDistance(p, vec2(0.22*pitch, height));
      float face = solid(d);
      float chamfer = smoothstep(-0.07*pitch, -0.05*pitch + pixelWidth(), p.x);
      float rim = velvet(d, 0.010);
      float reflection = velvet(p.x, 0.20*pitch)*velvet(uv.y+0.32, 0.054);
      float key = 0.71 + 0.23*cos(a - TAU*seed);
      return enamel(face*(0.19 + 0.35*chamfer) + key*(0.55*rim + 0.32*reflection),
                    0.33 + 0.26*chamfer + 0.33*rim, edgeKey(fn.x));
    }
  `),
  stage(62, 'lenticular-gallery', 'Lenticular Gallery', 'pane', 'columns', 30,
    'lens', 'Lens curvature', ['optical', 'fluted', 'glass'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), pitch = mix(0.46, 0.18, u_complexity);
      float groove = TAU*uv.x/pitch + u_seed.x;
      float lens = sin(groove)*(0.04 + 0.13*u_p.x);
      vec2 p = uv + vec2(lens, 0.46*lens);
      // A pair of continuous diagonal light cards is optically displaced by glass.
      float field = p.y - 0.32*p.x + 0.058*sin(a);
      float card = velvet(field+0.18, 0.072);
      float second = velvet(field-0.20, 0.12);
      float grazing = exp(-4.5*(1.0 - cos(groove)));
      return enamel(0.08 + 0.78*card + 0.39*second + 0.20*grazing,
                    0.32 + 0.46*card + 0.22*grazing, edgeKey(fn.x));
    }
  `),
  stage(63, 'rangefinder-halos', 'Rangefinder Halos', 'form', 'field', 41,
    'aperture', 'Sweep aperture', ['radar', 'halos', 'pulse'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle();
      vec2 p = uv + vec2(0.28 + 0.06*sin(u_seed.x), 0.22);
      float r = length(p);
      vec2 normal = p/max(r, 0.001), pointer = vec2(cos(a), sin(a));
      float scan = exp((dot(normal, pointer)-1.0)*mix(1.8, 6.0, u_p.x));
      float pitch = mix(0.29, 0.13, u_complexity);
      float q = r/pitch - 0.22;
      float ring = velvet((fract(q+0.5)-0.5)*pitch, 0.012);
      float echo = velvet(r-0.54-0.08*sin(a), 0.063);
      float margin = smoothstep(0.03, 0.13, r);
      return enamel(margin*((0.30 + 0.56*scan)*ring + scan*(0.17 + 0.35*echo)),
                    0.35 + 0.34*ring + 0.26*scan, edgeKey(fn.y));
    }
  `),
  stage(64, 'crossfade-gantry', 'Crossfade Gantry', 'haze', 'horizon', 40,
    'tilt', 'Beam tilt', ['diagonal', 'wash', 'beams'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), down = 1.0-fn.y;
      float pitch = mix(0.83, 0.34, u_complexity);
      float rail = uv.x - (0.32 + 0.40*u_p.x)*uv.y;
      float arc = down*0.075*sin(a);
      float q = (rail + arc)/pitch + u_seed.x/64.0;
      float cone = (fract(q+0.5)-0.5)*pitch;
      float width = pitch*(0.052 + 0.19*down);
      float lamp = velvet(cone, width);
      float opposite = TAU*(uv.x + 0.52*uv.y - arc)/(1.6*pitch);
      float back = exp(-5.2*(1.0-cos(opposite)))*down;
      float fog = 0.66 + 0.34*fn.y;
      return enamel(fog*(lamp + 0.31*back) + 0.08*down,
                    0.32 + 0.53*lamp + 0.11*back, edgeKey(fn.y));
    }
  `),
  stage(65, 'contour-amphitheatre', 'Contour Amphitheatre', 'form', 'horizon', 27,
    'bowl', 'Terrace curve', ['terraces', 'contours', 'steps'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), x = uv.x + 0.13*sin(a);
      float bowl = (sqrt(1.0+x*x)-1.0)*mix(0.31, 0.71, u_p.x);
      float pitch = mix(0.21, 0.091, u_complexity);
      float height = uv.y + 0.15 - bowl + 0.052*sin(2.1*x + 0.4*cos(a));
      float t = height/pitch;
      float riser = fract(t + 0.5) - 0.5;
      float lip = velvet(riser*pitch, 0.012);
      float tread = 0.5 + 0.5*sin(TAU*riser);
      float tiers = 1.0 - smoothstep(0.052, 0.085, height);
      float key = 0.69 + 0.27*cos(2.8*x - a + 0.9*height);
      return enamel(tiers*key*(0.18 + 0.31*tread + 0.56*lip),
                    0.32 + 0.32*tread + 0.30*lip, edgeKey(fn.y));
    }
  `),
  stage(66, 'crystal-cleavage', 'Crystal Cleavage', 'pane', 'field', 48,
    'cut', 'Facet cut', ['crystal', 'facets', 'refraction'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), scale = mix(1.65, 4.0, u_complexity);
      vec2 p = uv*scale + u_seed.xy/64.0;
      // Soft Voronoi bisectors retain broad crystal faces without crawling seams.
      vec2 cell = floor(p), local = fract(p);
      float d1 = 8.0, d2 = 8.0, g1 = 0.0, g2 = 0.0;
      for (int j=-1; j<=1; j++) for (int i=-1; i<=1; i++) {
        vec2 stepCell = vec2(i,j);
        vec2 h = hash22(cell + stepCell + vec2(29.0, 17.0));
        vec2 site = stepCell + 0.5 + (h-0.5)*0.46 - local;
        float d = dot(site, site);
        float pane = 0.47 + 0.38*cos(TAU*h.y + 0.48*sin(a) + site.x*(0.6+u_p.x));
        if (d < d1) {
          d2=d1; g2=g1; d1=d; g1=pane;
        } else if (d < d2) {
          d2=d; g2=pane;
        }
      }
      float gap = max(0.0,d2-d1);
      float bevel = exp(-gap*mix(8.0, 21.0, u_p.x));
      float pane = mix(0.5*(g1+g2), g1, smoothstep(0.0, max(0.045, 2.0*scale*pixelWidth()), gap));
      return enamel(0.74*pane + 0.35*bevel,
                    0.25 + 0.45*pane + 0.22*bevel, edgeKey(fn.x));
    }
  `),
  stage(67, 'arc-mobile', 'Arc Mobile', 'form', 'field', 44,
    'opening', 'Arc opening', ['bauhaus', 'arcs', 'mobile'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), tone = 0.0, tint = 0.30;
      for (int i=0; i<6; i++) {
        float k=float(i), bank=mod(k,2.0)*2.0-1.0;
        float layer = clamp(2.0 + 4.0*u_complexity - k, 0.0, 1.0);
        vec2 center = vec2(bank*0.31, bank*0.23);
        vec2 p = uv-center;
        float r = 0.185 + 0.075*floor(k/2.0);
        float angle = 1.6*k + 0.42*sin(a+1.5*k);
        vec2 dir = vec2(cos(angle), sin(angle));
        float cut = dot(p,dir) - mix(-0.46,0.34,u_p.x)*r;
        float arc = band(length(p)-r, 0.028)*solid(-cut);
        float pivot = solid(length(p) - 0.042);
        float ink = max(arc,pivot)*layer;
        tone = mix(tone, 0.66 + 0.21*cos(k+0.38*sin(a)), ink);
        tint = mix(tint, 0.39 + 0.50*fract((k+1.0)*0.618), ink);
      }
      return enamel(tone, tint, edgeKey(fn.x));
    }
  `),
  stage(68, 'vertical-cadence', 'Vertical Cadence', 'form', 'columns', 45,
    'throw', 'Fader travel', ['equalizer', 'vertical', 'kinetic'], glsl`
    vec3 renderLook(vec2 uv, vec2 fn) {
      float a = stageAngle(), pitch = mix(0.32, 0.095, u_complexity);
      float tile = uv.x/pitch + u_seed.x/64.0;
      float cell = floor(tile + 0.5), x = (fract(tile+0.5)-0.5)*pitch;
      float envelope = 0.5 + 0.32*sin(0.83*cell+a) + 0.18*cos(0.47*cell-a);
      float base = 0.08;
      float top = base + 0.10 + (0.33+0.31*u_p.x)*envelope;
      float column = band(x, 0.28*pitch);
      float aa = max(fwidth(fn.y), 0.002);
      float body = smoothstep(base-aa, base+aa, fn.y)*(1.0-smoothstep(top-aa, top+aa, fn.y));
      float peak = velvet(fn.y-top-0.032, 0.009);
      float groove = 0.66 + 0.34*cos(TAU*(fn.y-base)/0.073);
      return enamel(column*(body*groove*(0.42+0.48*fn.y) + 0.94*peak),
                    0.32 + 0.47*fn.y + 0.35*peak, edgeKey(fn.x));
    }
  `),
]);
