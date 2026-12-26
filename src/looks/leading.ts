// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Cross section of a raised solder joint. The rounded foil reflects
// a moving strip of light at a different angle to the neighbouring
// glass. Keep a sharp metallic return even on a small projection.
export const LEADING = glsl`
  vec3 joint(vec3 pane,vec2 p,float d,vec2 across,float radius,vec3 sun,float key) {
    float pixel=opticalPixel();
    vec3 halfway=normalize(sun+vec3(0,0,1));
    float along=dot(across,sun.xy);
    // Project the half vector onto the foil cylinder. Integrate its
    // specular lobe over a pixel; point samples look like stitches
    // when the returned highlight narrows below one pixel.
    float projected=dot(across,halfway.xy);
    float direction=projected*inversesqrt(projected*projected+halfway.z*halfway.z);
    float peak=radius*direction;
    float sigma=0.29*radius;
    float footprint=sqrt(sigma*sigma+pixel*pixel*0.793);
    float parallel=dot(vec2(across.y,-across.x),halfway.xy);
    float focus=bell((d-peak)/footprint)*(sigma/footprint)*bell(4.73*parallel);
    float polish=0.73+0.29*grainField(p,217.0);
    vec3 brass=mix(vec3(1,0.719,0.43),gel(u_pal[3]),0.271);
    float highlight=key*polish*(0.008+0.411*focus);
    vec3 lead=vec3(0.0037,0.0023,0.0019)+brass*highlight;
    float edge=0.81*pixel;
    float metal=1.0-smoothstep(radius-edge,radius+edge,d);
    float glint=bell((d-radius-0.0017)/(0.0011+edge));
    float lip=glint*0.0019/(0.0011+edge);
    float shade=1.0-0.713*bell((d-radius)/0.0043);
    vec3 bevel=brass*lip*key*(0.033+0.51*pow(max(0.0,-along),4.0));
    return mix(pane*shade+bevel,lead,metal);
  }
`;
