// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { RADIANCE } from './radiance.js';

const TRIBUNE = LIGHT_MOTION + glsl`
  vec2 gallerySize() {
    float a=u_outputRes.x/u_outputRes.y;
    return vec2(a,1)*min(941.0,1672.0/a);
  }
  vec2 galleryPoint(vec2 fn,vec2 size) {
    float left=clamp(221.0-0.189*size.x,0.0,max(0.0,1672.0-size.x));
    return vec2(left,0.341*(941.0-size.y))+size*vec2(fn.x,1.0-fn.y);
  }
  float noon(float t,float travel) {
    return swingAt(0.97+0.137*u_seed.x,t,travel);
  }
  float sunlight(float t,float travel) {
    return 13.7*noon(t,travel)+5.1*swingAt(4.13,t*2.0,travel);
  }
`;

export const BASILICA_AIR = RADIANCE + TRIBUNE + MOVING_AIR + glsl`
  // Back-project a ray to three different depths. The slanted sills
  // and lintels clip the sun. Iron bars soften with distance along
  // the ray and the illuminated section gets wider in the haze.
  float alabaster(vec2 p,vec2 pane,float scale,float slope,float shift,float px) {
    float dx=p.x-pane.x;
    if(dx<=0.0) return 0.0;
    float distance=dx/scale;
    float y=(p.y-pane.y-dx*slope)/scale;
    float blur=5.937+0.029*distance+(2.91+px)/scale;
    // The exposed patch crosses more than one pane as the cloud
    // edge uncovers the sun. Its level is distinct from air density.
    float width=941.0*u_p.y;
    // Grille shadows begin at the real bars. The mullion control
    // changes the divergence of their projected shadows in the air.
    // A straight ray leaving a grille bar of height h has height
    // h * (1 + divergence * dx) at the sample plane.
    float spacing=1.0+(u_p.z-0.24)*0.0043*dx;
    float hit=y/spacing;
    float k=1.0-smoothstep(147.0,203.0,abs(hit));
    if(k<=0.0) return 0.0;
    float level=pane.y+scale*hit;
    float measure=log2(max(4.0,0.813*blur*scale));
    vec3 paneLight=textureLod(u_material,vec2(pane.x,level)/vec2(1672,941),measure).rgb;
    float trans=smoothstep(0.081,0.419,paneLight.r);
    float gap=1.0-0.579*(1.0-trans)/(1.0+0.037*blur);
    float source=width+0.023*distance;
    float opening=bell((hit+57.0-shift)/(1.11*source));
    opening+=0.211*bell((hit-91.0-0.417*shift)/source);
    float baffle=0.89+0.319*brush(vec2(y*0.021,pane.x));
    float beam=k*gap*baffle*opening;
    float sill=smoothstep(-127.0,139.0,hit);
    float edge=smoothstep(23.0+51.0*sill,131.0+31.0*sill,distance);
    return edge*beam*exp(-0.00143*distance);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=gallerySize();
    vec2 p=galleryPoint(fn,size);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float move=noon(t,travel);
    float rake=u_p.x+0.0037*move;
    float drift=sunlight(t,travel);
    float px=size.y*opticalPixel();
    // One vanishing point for the three projected sunbeams.
    vec2 vanishing=vec2(3730,307.0+3513.0*rake);
    float second=(vanishing.y-446.0)/(vanishing.x-566.0);
    float third=(vanishing.y-501.0)/(vanishing.x-711.0);
    float ray=alabaster(p,vec2(217,307),1.0,rake,drift,px);
    ray+=0.611*alabaster(p,vec2(566,446),0.571,second,drift-13.0,px);
    ray+=0.473*alabaster(p,vec2(711,501),0.361,third,drift-25.0,px);
    vec2 q=p/941.0;
    float air=carry(q*vec2(3.711,5.19)+u_seed.xy,vec2(1.39,-1.13),0.391);
    float veil=carry(q*vec2(9.31,12.11)+air*0.79+u_seed.zw,vec2(3.711,-2.47),0.071);
    return clamp(vec3(ray*0.73,0.5+0.431*air,0.5+0.431*veil),0.0,1.0);
  }
`;

export const BASILICA = STILL_LIFE + FINE_DUST + TRIBUNE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=gallerySize();
    vec2 p=galleryPoint(fn,size);
    vec2 q=p/941.0;
    vec3 tiles=negativeAt(p,size.y*filmPixel());
    vec3 field=textureLod(u_lightField,fn,0.0).rgb;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float cloud=noon(t,travel);
    float sun=0.897+0.37*cloud+0.131*swingAt(1.73,2.0*t,travel);
    float haze=exp2(2.27*(field.g-0.5)+1.13*(field.b-0.5));
    // Dust below the pixel footprint still scatters light along the ray.
    float beam=field.r*haze*sun*(0.611+0.533*u_p.w);
    vec3 room=mix(vec3(0.117,0.343,0.671),gel(u_pal[1]),0.219);
    vec3 ochre=mix(vec3(1.0,0.637,0.159),gel(u_pal[2]),0.237);
    vec3 key=mix(vec3(1.0,0.707,0.329),gel(u_pal[3]),0.173);
    float stone=smoothstep(0.031,0.531,tiles.r);
    float window=smoothstep(0.727,0.973,tiles.r);
    float edge=bell((q.x-0.229)*5.73)*bell((q.y-0.327)*2.871);
    float portrait=1.0-smoothstep(573.0,1503.0,size.x);
    float meter=1.0-0.329*portrait-0.217*(1.0-smoothstep(307.0,773.0,size.y));
    vec3 c=roomLight(tiles,0.231)*(0.133+0.171*sun+0.187*window*sun);
    c+=room*(0.0063+0.0073*(1.0-stone)*haze);
    c+=ochre*(0.039*edge+tiles.r*0.037)*sun;
    // The sun strikes bright veins in the alabaster. Carry a broad,
    // weak halo into the reveal, keeping the ironwork silhouetted.
    float drift=sunlight(t,travel);
    float ray=spot((p-vec2(223,250.0+drift))/vec2(49,67));
    ray+=spot((p-vec2(567,406.0+drift*0.571))/vec2(22,34));
    ray+=spot((p-vec2(711,471.0+drift*0.361))/vec2(11,25));
    float patchLight=sun*ray*(0.083+window*1.619);
    c+=key*(patchLight+beam*(0.231+0.117*window));
    float dust=fineDust(q*1.531,t,1.531*size.y*opticalPixel()/941.0);
    c+=key*u_p.w*dust*(1.913*beam);
    c*=meter;
    return c/(1.0+(1.337+0.917*portrait)*luma709(c));
  }
`;
