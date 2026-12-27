// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_LIGHT } from './spectral-light.js';

// A pair of windows, a hanging diffuser and practical lights in a
// workshop. The same angular field illuminates all the objects. Fade
// the last dark column and both poles to a neutral return.
export const FOUNDRY = LANTERN_LIGHT + glsl`
  vec3 shopWindow(vec3 ray,float roughness){
    float horizon=length(ray.xz);
    vec2 at=vec2(atan(ray.x,ray.z+0.00001)/TAU,asin(clamp(ray.y,-1.0,1.0))/PI);
    vec2 uv=0.5+vec2(at.x,-at.y);
    float size=float(textureSize(u_material,0).y);
    float blur=roughness*size/PI;
    float lod=log2(max(1.0,blur/max(0.27,horizon)));
    vec3 light=textureLod(u_material,uv,lod).rgb;
    float seam=smoothstep(0.0,0.043+0.11*roughness,0.5-abs(at.x));
    return light*seam*smoothstep(0.013,0.19,horizon);
  }
  vec3 workshopDye(vec3 light,vec3 cold,vec3 warm,vec3 white) {
    float amber=max(light.r-light.b,0.0);
    float blue=max(light.b-light.r,0.0);
    float grey=min(light.r,light.b);
    return cold*blue+warm*amber+white*grey;
  }
  float softTrace(float distance,float width,float aa) {
    float f=inversesqrt(width*width+aa*aa);
    return width*f*bell(distance*f);
  }
  float studioBox(vec3 ray,vec3 normal,float halfWidth,float blur){
    float square=max(0.0,2.0-2.0*dot(ray,normal));
    float energy=halfWidth*halfWidth/(halfWidth*halfWidth+blur*blur);
    return energy*exp(-square/(halfWidth*halfWidth+blur*blur));
  }
`;
