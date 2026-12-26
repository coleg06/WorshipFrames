// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { SHALLOWS } from './shallows.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { CINDERS } from './cinders.js';

// Frame the firelit pines and cabin on opposite banks of the lake.
const SHORE = LOCATION + LIGHT_MOTION + glsl`
  vec2 campView(vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    float span=1.0/coverage(aspect);
    vec2 size=vec2(aspect/gate,1.0)*span;
    vec2 center=vec2(0.203,0.569);
    vec2 offset=clamp(center-0.5*size,vec2(0),max(vec2(0),1.0-size));
    return offset+size*vec2(fn.x,1.0-fn.y);
  }
`;

export const VESPER_AIR = SHORE + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(campView(fn));
    vec2 wind=vec2(1.113+u_p.y,0.17);
    float air=carry(p*vec2(2.691,7.13)+u_seed.xw,wind,0.719);
    float mist=carry(p*vec2(5.871,31.73)+u_seed.zy+0.871*air,wind*1.723,0.071);
    float column=carry(p*vec2(7.13,4.91)+u_seed.yx+air*0.37,vec2(9.317*u_p.y,-7.21),0.471);
    vec3 field=vec3(air,mist,column)*0.617;
    return 0.5+field*inversesqrt(1.0+4.0*field*field);
  }
`;

export const AFTER_VESPERS = SHORE + SHALLOWS + CINDERS + glsl`
  const float bank=612.0/941.0;
  // The two banks, foreground rocks and the cabin use the same lens.
  // Keep the water from sliding over the silhouette of the stones.
  float lake(vec2 p,vec3 film) {
    float edge=664.0+0.249*p.x;
    float border=smoothstep(23.0,63.0,edge-p.y);
    float stone=smoothstep(0.0039,0.0113,film.b);
    float openWater=mix(stone,1.0,border);
    openWater*=smoothstep(-49.0,-3.0,edge-p.y);
    float pool=max(openWater,smoothstep(1083.0,1191.0,p.x));
    float trunk=smoothstep(193.0,293.0,p.x);
    return pool*trunk*smoothstep(612.0,619.0,p.y);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=campView(fn);
    vec2 p=q*vec2(1672,941);
    float span=1.0/coverage(u_outputRes.x/u_outputRes.y);
    float px=opticalPixel()*span;
    vec3 film=landscapeAt(q,941.0*span*filmPixel());
    vec3 air=textureLod(u_lightField,fn,0.0).rgb-0.5;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float drift=u_p.y;
    float dark=u_p.w;
    float trails=u_p.z;
    vec3 blue=mix(vec3(0.237,0.289,0.739),gel(u_pal[1]),0.293);
    vec3 rose=mix(vec3(0.739,0.237,0.239),gel(u_pal[2]),0.317);
    vec3 warm=mix(vec3(1,0.371,0.093),gel(u_pal[3]),0.211);
    float cloud=exp2(1.219*air.r+0.413*air.g);
    float evening=(1.239-0.771*dark)*(0.489+0.379*cloud);
    float dusk=smoothstep(0.001,0.069,film.r-film.b);
    float light=exp2(0.591*air.b+0.397*swingAt(0.771,7.0*t,travel)
                    +0.171*swingAt(3.73,19.0*t,travel)+0.137*swingAt(1.37,11.0*t,travel));
    float trees=1.0-smoothstep(0.087,0.347,q.x);
    float shore=smoothstep(0.731,0.931,q.y);
    float fire=max(shore,trees)*smoothstep(0.003,0.071,film.r-film.b);
    vec3 sky=mix(film,film*blue,0.227)+0.13*rose*film.r*dusk;
    vec3 c=sky*evening;
    c=mix(c,film*vec3(1.0,0.951,0.679)*(1.231*light),fire);
    float fog=exp2(2.19*air.g+0.931*air.r);
    float ravine=bell((q.y-0.529-0.023*air.g)*27.3);
    float distance=smoothstep(0.0009,0.026,film.b);
    c+=mix(blue,rose,0.31)*fog*ravine*distance*0.057*(1.0-0.573*dark);
    // Ray trace the far trees and the small lit windows. Do not
    // double the static reflection in the photographic material.
    float water=lake(p,film);
    if(water>0.0) {
      MirrorRay ray=poolRay(q,bank,0.131,9.77,0.371+0.171*drift,0.613,0.941,1.039,true);
      vec2 hit=ray.hit;
      float limit=bank-0.00131;
      hit.y=min(hit.y,limit);
      hit.x=max(hit.x,0.189);
      // At a grazing angle each pixel sees a range of surface slopes.
      // Integrate that range vertically so the bright horizon breaks
      // into softened wavelets. Keep narrow window reflections distinct.
      float fetch=ray.rough;
      float pixel=941.0*span*filmPixel();
      float size=pixel+fetch*(15.71+3.19*abs(ray.foam));
      vec2 spread=vec2(0,fetch*(46.1+2.7*abs(ray.foam))/941.0);
      vec3 center=landscapeAt(hit,size);
      vec2 close=vec2(hit.x,min(limit,hit.y+spread.y*0.53));
      vec2 farEdge=vec2(hit.x,min(limit,hit.y+spread.y));
      vec3 slopeA=landscapeAt(close,size)+landscapeAt(hit-spread*0.53,size);
      vec3 slopeB=landscapeAt(farEdge,size)+landscapeAt(hit-spread,size);
      vec3 mirror=center*0.293+slopeA*0.239+slopeB*0.1145;
      float slope=0.193+0.717*sqrt(ray.fresnel);
      vec3 pond=blue*0.013*(1.0-slope)*(1.0+0.13*ray.foam);
      vec3 surface=pond+mirror*vec3(0.891,0.937,1)*slope*evening;
      c=mix(c,surface,water);
    }
    float windows=smoothstep(0.791,0.849,q.x)*bell((q.y-0.633)*89.1);
    c+=warm*windows*film.r*0.371;
    // The unseen fire lies below and left of the camera. Its hot
    // particles rise on this side of the lake, in front of the trees.
    vec2 plume=vec2((p.x-153.0)/941.0,1.037-q.y);
    float wind=0.117+0.671*drift;
    float plumeAxis=plume.x-wind*plume.y*0.809;
    float scatter=bell(plumeAxis/(0.311+0.417*plume.y));
    float smoke=exp2(2.37*air.b+0.69*air.r);
    smoke/=1.0+0.319*smoke;
    float near=exp(-plume.y*3.93);
    float blow=trails*scatter*light*smoke/(1.0+0.53*trails*light);
    c+=warm*near*blow*(0.079+0.109*air.b);
    c+=rose*scatter*smoke*trails*0.0071;
    vec3 sparks=ash(plume,px,0.317+0.397*trails,wind,0.713+1.219*u_p.x,0.137+1.171*trails);
    c+=sparks*(1.11+1.173*light)*scatter*smoothstep(0.009,0.173,plume.y);
    return c+0.173*u_pal[0]+0.00171*blue;
  }
`;
