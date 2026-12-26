// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WINDOW_DYES } from './window-dyes.js';
import { RADIANCE } from './radiance.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';

const TRANSEPT_FRAME = LIGHT_MOTION + glsl`
  vec2 flagsGate() {
    float a=u_outputRes.x/u_outputRes.y;
    return min(941.0,1672.0/a)*vec2(a,1.0);
  }
  vec2 floorStone(vec2 fn,vec2 size) {
    return vec2(836.0,470.5-min(49.0,0.5*max(0.0,941.0-size.y)))+
      (fn-0.5)*size*vec2(1,-1);
  }
  // Silhouette of the octagonal plinth and the farther pier.
  // The plane of the pavement ends at the foot of the stone.
  float pavement(vec2 p,float px) {
    float far=1.0-smoothstep(31.0,111.0,p.y);
    float h=1.0-smoothstep(114.0,487.0,p.x);
    float s=mix(1143.0,1138.0,smoothstep(139.0,216.0,p.y));
    float a=p.y-216.0-1.191*(p.x-1138.0);
    float b=p.y-275.0-0.339*(p.x-1188.0);
    float c=p.y-307.0-0.135*(p.x-1281.0);
    float d=p.y-335.0+0.109*(p.x-1481.0);
    float edge=max(s-p.x,max(max(a,b),max(c,d)));
    return smoothstep(-px,px+2.7,edge)*(1.0-far*h);
  }
`;

export const SOUTH_GLASS = RADIANCE + WINDOW_DYES + MOVING_AIR + TRANSEPT_FRAME + glsl`
  // A single atlas keeps the source and the flagstones resident
  // together. The camera does not see this glass directly. The
  // apparent size of the sun blurs leadwork and mixes adjacent dyes.
  vec3 lancetLight(vec2 p,float penumbra) {
    vec2 local=p*vec2(0.61,0.967)+vec2(0.493,0.397);
    // The rose is a single piece of tracery. The adjacent lights
    // spring independently from their own jambs. Keep their bars
    // out of the medallion and let the spandrels remain dark.
    vec2 circle=(local-vec2(0.291,0.453))*vec2(1.777,1.0);
    float frame=0.043*(u_p.z-0.103)-0.227*(u_p.w-0.051);
    float rose=0.471+frame-length(circle);
    float pitch=0.0643*u_p.y;
    float x=local.x-0.561;
    float cell=fract(x/pitch)-0.5;
    float width=pitch*(0.331+0.707*u_p.z);
    float point=length(vec2(abs(cell)*pitch+0.691*width,
                           max(0.0,(0.299-local.y)*0.637)))-1.691*width;
    float thick=0.293*u_p.w;
    float reveal=min(min(x,0.983-local.x),min(-point-thick,local.y-0.039));
    float sill=0.913-local.y;
    float edge=max(rose,min(sill,reveal));
    float valid=smoothstep(-0.91*penumbra,1.73*penumbra,edge);
    float pass=smoothstep(-0.019,0.057,min(min(local.x,1.0-local.x),min(local.y,1.0-local.y)));
    vec2 samplePoint=clamp(local,vec2(0.047,0.071),vec2(0.953,0.929));
    vec2 atlas=(vec2(0,960)+samplePoint*vec2(800,450))/vec2(1672,1424);
    float radius=clamp(417.0*penumbra,1.03,24.0);
    vec3 panel=textureLod(u_material,atlas,log2(radius)).rgb;
    vec3 soft=textureLod(u_material,atlas,log2(min(25.0,2.17*radius))).rgb;
    vec3 tint=mix(panel,soft,0.821-3.917*u_p.z);
    float lead=smoothstep(0.0037,0.079,luma709(tint));
    tint*=1.0+(0.051-u_p.w)*(4.21-3.87*lead);
    vec3 clear=stainedGlass(tint);
    vec3 pane=mix(tint,clear,0.403);
    return mix(pane,vec3(luma709(pane)),0.093)*pass*valid;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=flagsGate();
    vec2 p=floorStone(fn,size);
    // Inverse pinhole projection. All foreshortening, including the
    // footprint of the solar disc, is measured in this common plane.
    float depth=1013.0/(p.y+542.5);
    vec2 plane=(p-vec2(836,470.5))*vec2(1,1.793)*depth/941.0;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float angle=swingAt(4.13+u_seed.y*0.17,t,travel);
    float cross=swingAt(2.131,t,travel);
    vec2 light=turn(-u_p.x)*plane;
    // The pattern on the floor is nearly stationary. Most visible
    // travel belongs to the cloud shadows passing across it.
    vec2 glass=light-vec2(0.0187*cross,0.0091*angle);
    float cloud=carry(plane*vec2(1.937,1.71)+u_seed.xy,vec2(2.391,1.37),0.211);
    float cover=smoothstep(-0.339,0.241,cloud);
    float sun=0.147+0.837*cover;
    float uneven=brush(glass*13.17+u_seed.xw);
    glass+=vec2(0.0093,-0.0117)*uneven;
    float pixel=size.y*opticalPixel()/941.0;
    float disc=0.0113+0.026*smoothstep(-0.713,0.913,light.x);
    float blur=sqrt(disc*disc+pixel*pixel*depth*depth);
    vec3 color=lancetLight(glass,blur);
    float window=0.913+0.081*uneven;
    float near=smoothstep(-0.71,-0.391,plane.y);
    return color*(window*sun*near);
  }
`;

export const TRANSEPT = STILL_LIFE + TRANSEPT_FRAME + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=flagsGate();
    vec2 p=floorStone(fn,size);
    float px=size.y*filmPixel();
    float guard=min(8.0,0.93*px);
    vec2 atlas=vec2(p.x,min(p.y,941.0-guard))/vec2(1672,1424);
    vec3 chalk=textureLod(u_material,atlas,log2(clamp(px,1.0,8.0))).rgb;
    vec2 centre=clamp(p,vec2(12),vec2(1660,929));
    vec3 local=textureLod(u_material,centre/vec2(1672,1424),3.71).rgb;
    float y=luma709(chalk);
    float relief=y/(0.031+luma709(local));
    vec3 rays=textureLod(u_lightField,fn,0.0).rgb;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float dusk=0.871+0.167*swingAt(3.71,t,travel);
    vec3 shade=mix(vec3(0.227,0.461,1),gel(u_pal[1]),0.319);
    float wear=smoothstep(0.041,0.471,y);
    vec3 pigment=roomLight(chalk,0.29);
    vec3 c=pigment*(vec3(0.141)+0.091*shade)*dusk;
    float exposed=pavement(p,px);
    float rough=0.473+0.713*clamp(relief,0.0,1.17);
    c+=rays*exposed*rough*(0.387+1.373*chalk+0.114*wear);
    // The base receives indirect light from the adjoining stones,
    // never a continuation of the floor's projected image.
    float stone=(1.0-exposed)*smoothstep(1011.0,1191.0,p.x);
    float foot=bell((p.y-297.0)/137.0);
    vec2 nearStone=clamp((vec2(p.x,393.0)-floorStone(vec2(0.5),size))/size+0.5,0.0,1.0);
    vec3 bounce=textureLod(u_lightField,vec2(nearStone.x,1.0-nearStone.y),0.0).rgb;
    c+=stone*foot*chalk*(vec3(0.071,0.043,0.017)+0.371*bounce);
    c+=shade*(0.0019+0.0073*dusk);
    return c/(1.0+2.313*luma709(c));
  }
`;
