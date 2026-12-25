// SPDX-License-Identifier: Apache-2.0
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

// Distance to the seam between two neighbours, local coordinates of the
// nearest site and its persistent ID. Coordinates are in tile widths.
export const INLAY = RADIANCE + LIGHT_RESPONSE + glsl`
  vec4 tessera(vec2 q,float jitter) {
    vec2 tile=floor(q);
    vec2 local=fract(q);
    float d=16.0,second=16.0;
    vec2 normal=vec2(0);
    float tint=0.0;
    for(int i=-1;i<=1;i++){
      for(int j=-1;j<=1;j++){
        vec2 off=vec2(float(i),float(j));
        vec2 h=hash22(tile+off+u_seed.yz);
        vec2 a=local-off-0.5-jitter*(h-0.5);
        float metric=dot(a,a);
        second=min(second,max(metric,d));
        if(metric<d){
          d=metric;
          normal=a;
          tint=fract(31.74*h.x+23.17*h.y);
        }
      }
    }
    return vec4(normal,0.5*(sqrt(second)-sqrt(d)),tint);
  }
`;
