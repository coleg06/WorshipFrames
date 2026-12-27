// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A square metre of woven cloth, seen from above. Resolve individual
// threads where the surface faces us, and integrate more of the swatch
// where it rolls away from the camera. The two swatch positions overlap
// near the cut edges without a mirrored join.
export const WOVEN_LIGHT = SPECTRAL_LIGHT + glsl`
  vec3 textile(vec2 uv,float softness){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 st=uv*size.y/size;
    vec2 a=dFdx(uv),b=dFdy(uv);
    float area=max(length(a),length(b))*size.y*u_resolution.y*opticalPixel();
    float level=log2(max(1.0,area*softness));
    vec2 at=fract(st+0.5);
    vec2 edge=min(at,1.0-at);
    vec2 overlap=1.0-smoothstep(vec2(0.011),vec2(0.113),edge);
    vec2 offset=fract(at+0.5);
    vec3 warp=textureLod(u_material,at,level).rgb;
    if(overlap.x>0.0){
      vec3 across=textureLod(u_material,vec2(offset.x,at.y),level).rgb;
      warp=mix(warp,across,overlap.x);
    }
    if(overlap.y>0.0){
      vec3 weft=textureLod(u_material,vec2(at.x,offset.y),level).rgb;
      if(overlap.x>0.0)weft=mix(weft,textureLod(u_material,offset,level).rgb,overlap.x);
      warp=mix(warp,weft,overlap.y);
    }
    return warp;
  }
  // The span of a reflection is different along and across the yarn.
  float silkLobe(vec3 normal,vec3 strand,vec3 halfWay,vec2 roughness){
    vec3 across=cross(normal,strand);
    float cone=0.41*length(fwidth(normal));
    vec2 effective=sqrt(roughness*roughness+cone*cone);
    vec2 skew=vec2(dot(halfWay,strand),dot(halfWay,across))/effective;
    float angle=max(0.0,dot(normal,halfWay));
    float weight=angle*angle+dot(skew,skew);
    float coverage=roughness.x*roughness.y/(effective.x*effective.y);
    return coverage*angle/max(0.031,weight*weight);
  }
  // Carry the height and both partial derivatives together. Lighting
  // from the analytic slope avoids the stair steps of a normal shared
  // between neighbours at a steep fold or a narrow specular streak.
  vec3 weaveWave(vec3 p,float phase){
    float a=p.x+phase;
    return vec3(sin(a),p.yz*cos(a));
  }
  vec3 yarnTangent(vec3 normal,vec2 axis){
    return normalize(vec3(axis*normal.z,-dot(axis,normal.xy)));
  }
  float clothExposure(vec2 fn){
    float radius=length((fn-0.5)*vec2(1.31,1.79));
    return 0.239+0.991*smoothstep(0.117,0.791,radius);
  }
  // The horizontal lyric area may extend into the outer folds. Keep
  // their highlights under a soft shoulder there, reserving the bright
  // shine of the lamp for the top and bottom margins.
  vec3 dyedCloth(vec3 radiance,vec2 fn){
    float border=smoothstep(0.187,0.487,abs(fn.y-0.5));
    float edge=smoothstep(0.207,0.513,abs(fn.x-0.5));
    float shoulder=0.109+0.031*edge+0.413*border*border;
    float roll=luma709(radiance)/shoulder;
    return 0.419*u_pal[0]+radiance*inversesqrt(1.0+1.091*roll+0.713*roll*roll);
  }
`;
