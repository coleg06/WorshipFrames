// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import type { FinishManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from '../looks/shared.js';

const ANAMORPHIC_STREAK_SOURCE = glsl`
  vec3 wff6_tap(vec2 p) {
    return texture(u_bloomTex, clamp(p, vec2(0.0), vec2(1.0))).rgb;
  }
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 base = texture(u_tex, fragNorm).rgb;
    float outWidth = max(u_fp.y*min(u_outputRes.x,u_outputRes.y), mix(16.0,24.0,u_cameraSafe));
    vec2 dx = vec2(outWidth / (max(u_pxScale,0.001)*u_resolution.x), 0.0);
    // Wide symmetric five-tap streak: weights sum to one.
    vec3 streak = 0.375*wff6_tap(fragNorm)
      + 0.25*(wff6_tap(fragNorm-dx) + wff6_tap(fragNorm+dx))
      + 0.0625*(wff6_tap(fragNorm-2.0*dx) + wff6_tap(fragNorm+2.0*dx));
    streak *= mix(vec3(1.0),vec3(1.0,0.88,0.73),u_fp.z);
    streak *= min(u_fp.x,0.3);
    // Smooth, bounded addition, at most 0.018 linear per channel.
    return base + vec3(0.018)*(vec3(1.0)-exp(-streak/0.018));
  }
`;

const SOFT_DIFFUSION_SOURCE = glsl`
  vec3 wff7_sample(sampler2D image, vec2 p) {
    return texture(image, clamp(p,vec2(0.0),vec2(1.0))).rgb;
  }
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 base = wff7_sample(u_tex,fragNorm);
    float radiusOut = max(u_fp.y,mix(3.0,5.0,u_cameraSafe));
    vec2 d = vec2(radiusOut)/(max(u_pxScale,0.001)*u_resolution);
    vec3 blur = 0.5*base + 0.125*(wff7_sample(u_tex,fragNorm+vec2(d.x,0.0))
      + wff7_sample(u_tex,fragNorm-vec2(d.x,0.0))
      + wff7_sample(u_tex,fragNorm+vec2(0.0,d.y))
      + wff7_sample(u_tex,fragNorm-vec2(0.0,d.y)));
    vec3 bloom = wff7_sample(u_bloomTex,fragNorm);
    vec3 halo = min(u_fp.x,0.25)*bloom*vec3(1.0,0.96,0.9);
    halo = vec3(0.012)*(vec3(1.0)-exp(-halo/0.012));
    // A quarter-strength diffusion keeps black level and large structure intact.
    return mix(base,blur,min(u_fp.z,0.16)) + halo;
  }
`;

const WARM_DUOTONE_SOURCE = glsl`
  vec3 wff8_tint(vec3 stop, float y) {
    // Luminance-normalized color contributes no shadow lift, including black.
    vec3 chroma = stop/max(luma709(stop),0.00001);
    chroma = mix(vec3(1.0),chroma,0.35);
    return chroma*y;
  }
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 base = texture(u_tex,fragNorm).rgb;
    float y = max(luma709(base),0.0);
    float split = smoothstep(0.015,0.25,y);
    vec3 shadow = wff8_tint(u_pal[0],y);
    vec3 highlight = wff8_tint(u_pal[3],y);
    vec3 wash = mix(shadow,highlight,split);
    return max(mix(base,wash,min(u_fp.x,0.35)),vec3(0.0));
  }
`;

const LINEN_WEAVE_SOURCE = glsl`
  float wff9_weave(vec2 p) {
    float warp = cos(TAU*p.x);
    float weft = cos(TAU*p.y);
    // Smooth over/under weave, mean zero, strictly within [-1,1].
    return 0.4*warp + 0.4*weft + 0.2*warp*weft;
  }
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 base = texture(u_tex,fragNorm).rgb;
    float pitchOut = max(u_fp.x,mix(8.0,12.0,u_cameraSafe));
    vec2 p = fragNorm*u_outputRes/pitchOut;
    float resolve = smoothstep(2.5,5.0,pitchOut/max(u_pxScale,0.001));
    float weave = wff9_weave(p + u_seed.xy/64.0);
    float amp = min(u_fp.y,0.05)*resolve;
    return base*(1.0+amp*weave);
  }
`;

/** Additional optical finishes. IDs 6..9 are immutable. */
export const WAVE_EXTRA_FINISHES: readonly FinishManifest[] = Object.freeze([
  {
    id: 6, slug: 'anamorphic-streak', name: 'Anamorphic Streak', version: 1,
    usesBloom: true,
    params: [
      param('strength', 'Streak strength', 0, 0.3, 0.12, true),
      param('width', 'Streak width', 0.025, 0.15, 0.07, true),
      param('warmth', 'Lens warmth', 0, 1, 0.35, false),
    ],
    fragmentSource: ANAMORPHIC_STREAK_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 7, slug: 'soft-diffusion', name: 'Pro-Mist Diffusion', version: 1,
    usesBloom: true,
    params: [
      param('halation', 'Highlight silk', 0, 0.25, 0.1, true),
      param('radius', 'Diffusion radius', 3, 12, 5, false, { unit: 'px' }),
      param('softness', 'Micro-contrast', 0, 0.16, 0.08, true),
    ],
    fragmentSource: SOFT_DIFFUSION_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 8, slug: 'warm-duotone', name: 'Editorial Wash', version: 1,
    usesBloom: false,
    params: [param('strength', 'Palette wash', 0, 0.35, 0.16, true)],
    fragmentSource: WARM_DUOTONE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 9, slug: 'linen-weave', name: 'Canvas Texture', version: 1,
    usesBloom: false, minPitchPx: 8,
    params: [
      param('pitch', 'Weave pitch', 8, 24, 12, true, { unit: 'px' }),
      param('strength', 'Canvas relief', 0, 0.05, 0.025, true),
    ],
    fragmentSource: LINEN_WEAVE_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
  },
] satisfies FinishManifest[]);
