// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { LIGHT_MOTION } from './light-motion.js';
import { RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

// A wave traced by the tips of optical filaments. Each row of the
// array follows the same signal with a short delay, falling out of
// focus in front of and behind the plane of the lens.
export const EQUALIZER = RADIANCE + LIGHT_MOTION + glsl`
  float profile(float d,float width,float blur) {
    float w=length(vec2(width,blur));
    return bell(d/w)*width/w;
  }
  // Resolve a row of lights with a Gaussian point spread function.
  // Beyond the focus plane integrate the row toward its mean power.
  float rowProfile(float d,float width,float blur,float pitch) {
    float w=length(vec2(width,blur));
    float gap=abs(d);
    float middle=profile(gap,width,blur);
    float sides=profile(pitch-gap,width,blur)+profile(pitch+gap,width,blur);
    float dense=smoothstep(0.41,0.73,w/pitch);
    return mix(middle+sides,1.772454*width/pitch,dense);
  }

  float amplitude(float x,float phase,float span,float offset) {
    float f=x+0.031*offset;
    float fundamental=swingAt(7.31*f+offset,phase,span);
    float swell=swingAt(3.31*f-0.617*offset,-phase,span);
    float detail=swingAt(23.7*f+offset,2.0*phase,span);
    float overtone=swingAt(56.1*f+2.311*offset,-3.0*phase,span);
    float crest=0.41+0.21*fundamental+0.193*swell;
    float level=0.143*detail+0.113*overtone+0.083*detail*overtone;
    return 0.019+(0.179+0.449*u_p.x)*max(0.031,crest+u_p.y*level);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase();
    float span=min(1.091,lightTravel(1.97));
    vec2 p=framePoint(fn);
    float px=opticalPixel();
    float sweep=swingAt(0.279,t,span);
    float gust=swingAt(-1.31,t,span);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 mist=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(mist,vec3(3.751,1.391,1.479)));
    vec3 c=u_pal[0]*0.493;
    float curve=0.079*cos(p.x*3.73+0.83*gust)-0.171;
    vec3 wash=dye(a,b,0.5+0.499*sin(2.317*p.x-0.97*gust+u_seed.x));
    c+=wash*(0.0037+0.013*bell((p.y-curve)*4.83))*air;
    float bright=0.0;
    for(int i=0;i<9;i++){
      float layer=float(i);
      float delta=layer-6.0;
      float z=1.0-delta*0.077;
      float depth=delta*(0.021+0.049*u_p.w);
      float spacing=0.0227/(0.59+0.731*u_complexity);
      float x=p.x*z+0.017*sweep+0.0137*layer;
      float lane=floor(x/spacing);
      float center=(lane+0.5)*spacing;
      float local=x-center;
      float focus=delta+0.411*cos(x*4.91)+0.637*gust;
      float blur=px*0.639*z+0.0011*abs(focus)+0.00117*focus*focus;
      float resolved=1.0-smoothstep(0.071,0.337,blur/spacing);
      float lock=resolved*(1.0-smoothstep(0.27,0.493,abs(local)/spacing));
      float at=x-0.0137*layer-local*lock;
      vec2 seed=mix(vec2(0.5),hash22(vec2(lane,layer)+u_seed.xz),lock);
      float phase=0.137*u_seed.y-2.713*depth;
      float aspect=cos(4.13*at+0.73*gust-3.71*depth);
      float horizon=0.089*aspect-0.213-depth;
      float amp=amplitude(at,t,span,phase);
      float distance=p.y-horizon;
      float height=(0.049+0.79*amp)*(0.93+0.071*seed.y);
      float start=0.057+0.137*amp;
      float tip=distance-height;
      float radius=spacing*(0.017+0.207*u_p.z);
      float width=0.0021+0.00271*seed.y;
      float bead=rowProfile(local,width,blur,spacing)*profile(tip,width,blur);
      float taper=rowProfile(local,radius,blur,spacing);
      float filament=exp(-abs(tip)*33.1)*(1.0-smoothstep(-blur,blur,tip));
      float halo=rowProfile(local,0.0071,blur,spacing)*profile(tip,0.0137,blur);
      float end=1.0-smoothstep(-0.019,0.0,tip);
      float body=smoothstep(-start,0.033,distance)*end;
      float trace=body*taper*(0.136+0.313*bell(13.71*tip));
      float rhythm=0.5+0.5*swingAt(7.13*at+phase,-t,span);
      float level=exp(-0.439*abs(delta))*(0.537+0.61*rhythm)*(0.49+0.71*seed.x);
      float tide=0.5+0.5*sin(2.73*at+4.37*depth+0.917*gust+u_seed.y);
      vec3 color=mix(a,b,smoothstep(0.081,0.973,tide));
      vec3 lamp=mix(color,gold,0.079+0.171*rhythm);
      vec3 white=mix(lamp,vec3(1),0.491);
      float sparkle=bead*(0.57+0.43*seed.y);
      c+=color*level*(trace+0.363*halo+0.591*taper*filament)*(0.753+0.37*air);
      c+=lamp*level*(0.079*profile(tip,0.051,blur)*air);
      c+=white*level*2.477*sparkle;
      bright+=level*sparkle;
    }
    float knee=0.159+1.131*bright;
    float exposed=luma709(c)/knee;
    return c*inversesqrt(1.0+exposed*exposed);
  }
`;
