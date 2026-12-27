// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import type { FinishManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from '../looks/shared.js';

const ANAMORPHIC_STREAK_SOURCE = glsl`
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 base = texture(u_tex,fragNorm).rgb;
    vec2 split=vec2(0.097*u_fp.y*min(u_outputRes.x,u_outputRes.y)/u_outputRes.x,0.0);
    vec3 streak=texture(u_bloomTex,fragNorm).rgb;
    streak.r=texture(u_bloomTex,fragNorm-split).r;
    streak.b=texture(u_bloomTex,fragNorm+split).b;
    streak*=mix(vec3(0.79,0.94,1.19),vec3(1.26,0.81,0.56),u_fp.z);
    float peak=max(streak.r,max(streak.g,streak.b));
    // Extended sources produce veiling light. Let isolated points
    // throw a cleaner, stronger flare than a whole panel or a wall.
    float light=1.0/(1.0+3.87*peak+1.95*luma709(base));
    return base+u_fp.x*5.73*streak*light;
  }
`;

const SOFT_DIFFUSION_SOURCE = glsl`
  vec3 applyFinish(sampler2D u_tex, vec2 fragNorm, vec2 uv) {
    vec3 base=texture(u_tex,fragNorm).rgb;
    float radius=max(u_fp.y,mix(3.0,5.0,u_cameraSafe));
    vec2 stepSize=vec2(radius)/u_outputRes;
    // Two interleaved hexagons approximate the diffusion disc without
    // producing four phantom copies of small points and edges.
    vec3 blur=base*4.0;
    vec2 v=vec2(1.0,0.0);
    for(int i=0;i<6;i++){
      vec2 next=mat2(0.5,0.8660254,-0.8660254,0.5)*v;
      blur+=2.0*texture(u_tex,fragNorm+v*stepSize*0.43).rgb;
      blur+=texture(u_tex,fragNorm+(v+next)*stepSize*0.57).rgb;
      v=next;
    }
    vec3 bloom=texture(u_bloomTex,fragNorm).rgb;
    vec3 silk=bloom*vec3(1.0,0.966,0.928)/(1.0+1.8*luma709(bloom));
    // The diffuser redistributes contrast and lifts the blacks nearest
    // the source. It keeps a sharp central image beneath the veiling light.
    vec3 image=mix(base,blur/22.0,u_fp.z*4.43);
    vec3 veil=mix(silk,vec3(luma709(silk)),0.27);
    return image*(1.0-0.72*u_fp.x)+veil*u_fp.x*3.91;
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
    id: 6, slug: 'anamorphic-streak', name: 'Anamorphic Streak', version: 3,
    usesBloom: true, bloomShape: 'horizontal',
    params: [
      param('strength', 'Streak strength', 0, 0.3, 0.12, true),
      param('width', 'Streak width', 0.025, 0.15, 0.07, true),
      param('warmth', 'Lens warmth', 0, 1, 0.35, false),
    ],
    fragmentSource: ANAMORPHIC_STREAK_SOURCE, provenance: BEAM_SHADER_PROVENANCE,
  },
  {
    id: 7, slug: 'soft-diffusion', name: 'Pro-Mist Diffusion', version: 2,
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
