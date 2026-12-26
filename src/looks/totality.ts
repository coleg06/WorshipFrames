// SPDX-License-Identifier: Apache-2.0
import { MOVING_AIR } from './house-lights.js';
import { glsl } from './shared.js';
import { ORBITAL_LENS } from './orbital-optics.js';

export const ECLIPSE = ORBITAL_LENS + MOVING_AIR + glsl`
  // Sample the K-corona in solar radii. The edge fitted to the source
  // has semiaxes 187.2 and 193.4 pixels. The near disc has its own
  // centre and occultation is evaluated after sampling the corona.
  vec3 streamer(vec2 q,float pixel) {
    vec2 st=vec2(625.77,626.14)+vec2(187.23,-193.39)*q;
    return negativeAt(st,pixel);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(0.57,1.57,aspect);
    float banner=smoothstep(2.3,5.33,aspect);
    float scale=mix(0.611,1.0,wide)*(1.0-0.081*banner);
    float radius=u_p.z*scale;
    vec2 target=mix(vec2(0.641,0.739),vec2(0.804,0.641-0.049*banner),wide);
    vec2 location=min(target,1.0-radius*vec2(1.851/aspect,1.979));
    vec2 q=(fn-location)*vec2(aspect,1.0)/radius;
    float t=lightPhase();
    float span=min(1.0,lightTravel(1.0));
    float along=swingAt(0.171,t,span);
    vec2 path=normalize(vec2(0.847,0.532));
    vec2 perpendicular=vec2(-path.y,path.x);
    vec2 solarOffset=(0.017+0.0113*along)*path+0.0093*perpendicular;
    float aa=opticalPixel()/radius;
    float pixel=190.3*filmPixel()/radius;
    vec2 sun=(q-solarOffset)/0.979;
    float distanceMoon=length(q);
    float distanceSun=length(sun);
    vec2 n=q/max(0.0001,distanceMoon);
    vec3 air=texture(u_lightField,fn).rgb-0.5;
    vec3 shadow=gel(u_pal[1]),rose=gel(u_pal[2]),day=gel(u_pal[3]);
    vec3 total=mix(vec3(0.21,0.487,1.0),shadow,0.289);
    vec3 pearl=mix(vec3(0.711,0.833,1.0),day,0.343);
    vec3 blush=mix(vec3(1.0,0.027,0.097),rose,0.117);
    float fog=clamp(0.331+air.r*1.411+air.b*0.237,0.0,1.0);
    float transmission=exp(-1.197*fog);
    float shell=max(0.0,distanceSun-1.0);
    float reach=u_p.y;
    float gain=0.193+1.57*u_p.x;
    float aureole=exp(-1.671*shell/reach);
    vec3 deep=total*(0.0073+0.0171*fog*fog)+0.33*u_pal[0];
    deep+=mix(total,pearl,0.13)*0.0037*exp2(air.g*3.17)*bell((fn.y+0.171)/0.471);
    vec3 skyStars=nightStars(skyPosition(fn),19.17,13.31,0.101+0.179*u_complexity,t,day);
    deep+=skyStars*transmission*0.417*smoothstep(1.13,3.23,distanceMoon);
    // Plasma moves radially outwards between fixed streamers. Attach
    // the bright edge to the source so the corona cannot expand and
    // contract as a single rigid ring.
    float vane=brush(n*12.97+u_seed.yw);
    float filaments=brush(n*47.31+u_seed.xz+vane);
    float lane=dot(n,vec2(1.731,0.317))+vane+0.43*filaments;
    float flow=carry(vec2(lane*4.973,shell*3.137)+u_seed.zw,vec2(0.0,2.961),0.347);
    float stream=flow*smoothstep(0.0,0.739,shell)*0.439;
    vec3 plate=streamer(sun,pixel);
    vec3 scatter=streamer(sun,pixel+17.0);
    float edge=exp(-shell*12.17);
    float radiance=luma709(plate);
    float hydrogen=max(0.0,plate.r-plate.b);
    vec3 gas=pearl*(0.043*aureole+0.33*edge);
    float altitude=1.0-exp(-2.417*shell);
    float falloff=exp2(2.31*(reach-0.891)*altitude);
    gas+=pearl*falloff*(2.05*radiance*exp2(2.173*stream)+0.249*luma709(scatter));
    gas+=blush*hydrogen*3.91;
    // The lunar limb screens the photosphere, leaving beads where a
    // low valley briefly exposes a few thousandths of a solar radius.
    float craters=brush(n*81.7+u_seed.xy)+0.39*brush(n*41.1+u_seed.zw);
    float depth=distanceMoon-1.0-0.0043*craters;
    float exterior=smoothstep(-0.71*aa,0.71*aa,depth);
    float sunlight=1.0-smoothstep(1.0-aa*0.73,1.0+aa*0.73,distanceSun);
    vec3 fire=mix(pearl,day,0.313);
    vec3 hot=gas+fire*7.31*sunlight;
    vec3 c=(deep+hot*transmission*gain)*exterior;
    // Forward scatter into the line of sight is in front of both discs.
    float a=abs(depth);
    float diffusion=exp(-21.7*a)+0.179*exterior*exp(-a/(0.37*reach));
    c+=gain*pearl*(0.013+0.079*fog*fog*exterior)*diffusion;
    c+=total*(0.00049+0.0017*fog*exterior)+vec3(0.00031,0.00047,0.00071);
    vec2 bead=normalize(solarOffset);
    float glimmer=smoothstep(0.0157,0.03,length(solarOffset));
    float seeing=exp(-1.373*(0.089+texture(u_lightField,location+bead*radius/vec2(aspect,1.0)).r));
    float intensity=glimmer*gain;
    vec3 sparkle=glintAt((q-bead)*radius,0.0043*scale,fire);
    c+=intensity*seeing*sparkle*(0.163+0.837*exterior);
    float knee=0.711+0.917*glimmer*exp(-length(q-bead)*4.739);
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
