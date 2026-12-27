// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// A fixed plane of inclusions or polish. Texture coordinates run down
// from the top of the plate, ray coordinates up from its centre.
export const MINERAL = LANTERN_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  struct Stone {
    vec2 st;
    vec2 p;
    float px;
    float lod;
  };
  Stone stoneAt(vec2 fn,vec2 anchor,vec2 target,float zoom){
    vec2 size=vec2(textureSize(u_material,0));
    float aspect=u_resolution.x/u_resolution.y;
    float height=min(size.y,size.x/aspect)*zoom;
    vec2 span=height*vec2(aspect,1);
    vec2 start=clamp(size*anchor-span*target,vec2(0),size-span);
    vec2 point=start+span*vec2(fn.x,1.0-fn.y);
    float px=height*filmPixel();
    return Stone(point/size,(point-0.5*size)*vec2(1,-1)/size.y,px,log2(max(1.0,px)));
  }
  float strata(vec2 st,float lod){
    return log2(0.007+luma709(textureLod(u_material,st,lod).rgb));
  }
  vec2 cleavage(Stone stone,float radius,float lod){
    vec2 stepSize=max(radius,0.63*stone.px)/vec2(textureSize(u_material,0));
    vec2 x=vec2(stepSize.x,0),y=vec2(0,stepSize.y);
    float level=max(lod,stone.lod);
    return vec2(strata(stone.st+x,level)-strata(stone.st-x,level),
                strata(stone.st-y,level)-strata(stone.st+y,level));
  }
  // A pin reflection can be much brighter than the diffuse face.
  // Keep the core soft and reserve the extra headroom for the edges.
  vec3 facetReturn(vec3 body,vec3 glare,vec3 point,vec2 fn,float richness){
    vec3 base=lanternExposure(body,glintExposure(glare,fn),fn,richness);
    float edge=length((fn-0.5)*vec2(1.11,1.51));
    float room=smoothstep(0.271,0.521,edge);
    vec3 pin=max(vec3(0),point);
    float gain=room*smoothstep(0.093,0.441,peak3(pin));
    vec3 space=max(vec3(0),vec3(1)-base);
    return base+gain*space*pin*inversesqrt(vec3(1)+pin*pin);
  }
`;