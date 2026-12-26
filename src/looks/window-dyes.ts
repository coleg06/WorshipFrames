// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Light through jewel glass is not a color wash over a photograph.
// Separate the clear component, tint the two colored families with
// the palette, and keep the luminance of the old, uneven enamel.
// The same transfer applies to reflected and scattered rays.
export const WINDOW_DYES = glsl`
  vec3 stainedGlass(vec3 pane) {
    float clear=min(pane.r,min(pane.g,pane.b));
    vec3 pigment=pane-clear;
    float level=peak3(pigment);
    vec3 normalized=pigment/max(level,0.0001);
    float warm=smoothstep(-0.079,0.439,normalized.r-normalized.b);
    float honey=warm*smoothstep(0.093,0.481,normalized.g);
    vec3 media=mix(gel(u_pal[1]),gel(u_pal[2]),warm);
    vec3 glass=mix(media,gel(u_pal[3]),0.87*honey);
    float mismatch=dot(glass-normalized,glass-normalized);
    float uptake=mix(0.479,0.957,smoothstep(0.091,0.957,mismatch));
    float density=luma709(pigment)/max(0.093,luma709(glass));
    return vec3(clear)+mix(pigment,glass*density,uptake);
  }
`;
