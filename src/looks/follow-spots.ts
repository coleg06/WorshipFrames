// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { STAGE_OPTICS } from './house-lights.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { STILL_LIFE, FINE_DUST } from './still-life.js';
import { glsl } from './shared.js';

// A pair of follow spots, one picked out through the other. The beams
// have finite length. The floor ellipse, scattered light and reflection
// in the boards follow the same lamp through its entire sweep.
export const CHIAROSCURO_SPOTS_SOURCE = STILL_LIFE + BOUNDED_LIGHT + FINE_DUST + STAGE_OPTICS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    // Use a wider horizontal angle of view on panoramic walls so
    // that the room contains the sweep as well as the floor marks.
    float wide=smoothstep(1.795,4.67,aspect);
    float scale=1.0+0.67*wide;
    float squeeze=max(1.0,aspect*941.0/(1672.0*scale));
    vec2 p=camera(fn,vec2(0.5,0.25+0.043*wide),vec2(836.0,705.0),scale);
    float aa=detailFootprint(scale);
    vec3 image=negativeAt(vec2(836.0+(p.x-836.0)/squeeze,p.y),plateFootprint(scale));
    float value=luma709(image);
    // Floorboards converge on the horizon 195 pixels above the
    // back seam. Work in a camera frame with Y increasing downwards.
    const float focal=1371.0;
    const float floorY=195.0;
    vec3 eye=normalize(vec3(p-vec2(836.0,510.0),focal));
    float back=focal/eye.z;
    float ground=floorY/max(0.001,eye.y);
    float stop=min(back,ground);
    vec3 hit=eye*stop;
    float floorMask=smoothstep(703.0-aa,709.0+aa,p.y);
    float time=lightPhase();
    float travel=boundedTravel(1.091,1.071);
    vec3 field=2.56*(texture(u_lightField,fn).rgb-0.5);
    float fog=exp2(dot(field,vec3(0.721,0.471,0.219)));
    float speck=fineDust(framePoint(fn),time,opticalPixel());
    vec3 shadow=gel(u_pal[1]),lit=gel(u_pal[2]);
    vec3 ivory=mix(gel(u_pal[3]),vec3(1.0),0.543);
    vec3 walnut=mix(shadow,ivory,0.29);
    vec3 c=mix(shadow,walnut,floorMask)*value*(0.873+0.231*fog)+0.21*u_pal[0];
    float aperture=u_p.x;
    float crop=clamp(aspect/1.771,0.31,1.0)*sqrt(squeeze);
    for(int i=0;i<2;i++){
      float side=i==0?-1.0:1.0;
      float seed=0.611*u_seed.w+2.743*float(i);
      float pan=swingAt(seed,time,travel);
      float depth=swingAt(seed+1.783,time,travel);
      float gain=0.781+side*0.373*swingAt(0.183+u_seed.y,time,travel);
      float slope=aperture*(0.891+0.108*side+0.13*u_complexity);
      // Set the landing point first. Its reflected image and the
      // intersections in the haze are derived from the line of aim.
      // Move a wider pool downstage so the far side of it rolls off
      // before the hem of the backdrop. Both lamps are in the room.
      float z=mix(979.0+61.0*side+47.0*depth,1013.0+49.0*side+27.0*depth,wide);
      z-=903.0*max(0.0,slope-0.127);
      float x=(side*257.0+393.0*pan*u_p.y)*crop;
      vec3 focus=vec3(x*z/focal,floorY,z);
      vec3 lamp=vec3(-side*427.0*crop,-734.0,977.0+105.0*side);
      vec3 axis=normalize(focus-lamp);
      Shaft cone=section(eye,lamp,axis,slope,stop);
      float glow=cone.path*cone.attenuation;
      float haze=0.171*fog+0.047+0.861*speck;
      float feather=bell((cone.spread-0.971)/0.107);
      vec3 delta=hit-lamp;
      float distanceAlong=dot(delta,axis);
      float radius=12.37+slope*distanceAlong;
      float falloff=length(delta-axis*distanceAlong)/max(1.0,radius);
      float blurred=length(vec2(0.139,0.781*fwidth(falloff)));
      float blade=1.0-smoothstep(0.937-blurred,0.937+blurred,falloff);
      float pool=floorMask*axis.y*(0.621*blade+0.499*bell(falloff*1.041));
      // The velvet absorbs the spot at the back. A little of the
      // reflected light returns from the floor to the gathered hem.
      vec3 wallHit=eye*back;
      vec3 toWall=wallHit-lamp;
      float width=12.37+slope*dot(toWall,axis);
      float edge=length(toWall-axis*dot(axis,toWall))/max(1.0,width);
      float wall=(1.0-floorMask)*bell(1.13*edge);
      float halo=spot((hit.xz-focus.xz)/(width*1.79))*bell((hit.y-floorY)/163.0);
      // Satin varnish spreads a reflection along the floorboards.
      vec3 halfRay=normalize(-eye-normalize(delta));
      float streak=bell(8.91*halfRay.x)*bell(1.43*halfRay.z);
      float polish=exp2(0.49*grainField(hit.xz/941.0,221.0));
      float sheen=streak*polish;
      float finish=(0.341+1.037*u_p.z)*value;
      vec3 gelLight=mix(lit,ivory,0.337+0.147*side);
      c+=gain*gelLight*(glow*haze*(1.0+0.27*feather)+0.019*fog*halo);
      c+=gain*mix(shadow,lit,0.679)*value*(1.271*halo+4.11*wall);
      c+=gain*gelLight*pool*finish*(6.71+2.71*sheen+0.371*field.y);
    }
    float skirt=smoothstep(0.241,0.483,abs(fn.y-0.5));
    float range=0.153+0.849*skirt*skirt;
    float peak=luma709(c)/range;
    return c*inversesqrt(1.0+peak*peak);
  }
`;
