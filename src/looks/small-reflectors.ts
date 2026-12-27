// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Native millimetre-scale highlights and their neighbourhoods respond to
// the same moving source. Neither the substrate nor the camera moves.
export const SMALL_REFLECTORS = STILL_LIFE + BOUNDED_LIGHT + glsl`
  // Keep a consistent aspect and a complete frame. On a tall output
  // frame around the chosen feature. On a wide one follow its horizon.
  vec3 closeUp(vec2 fn,vec2 centre,float framing) {
    vec2 size=vec2(textureSize(u_material,0));
    vec2 frame=vec2(u_resolution.x/u_resolution.y,1.0);
    float magnification=max(1.0,frame.x*size.y/size.x)*framing;
    vec2 radius=0.5*frame*size.y/magnification;
    vec2 gate=clamp(centre,radius,size-radius);
    return vec3(gate+(fn-0.5)*2.0*radius*vec2(1.0,-1.0),plateFootprint(magnification));
  }
  // Long hanging subjects sit at the two edges of a dark room.
  // Preserve their full drop on a panoramic screen by moving the two
  // planes apart. Fade their unlit margins into the same ambient fill.
  vec4 strands(vec2 fn,float centre,float framing) {
    float aspect=u_resolution.x/u_resolution.y;
    float height=941.0/framing;
    float width=height*aspect;
    float left=clamp(centre-0.5*width,5.0,max(5.0,1667.0-width));
    float gap=max(0.0,width-1662.0);
    float x=left+fn.x*width;
    float y=470.5+(0.5-fn.y)*height;
    // The defocused background extends behind both objects. Only
    // its visibility, never the subjects' size, changes at the join.
    float room=smoothstep(0.0,839.0,gap);
    float shade=smoothstep(641.0-319.0*room,819.0,x);
    shade*=1.0-smoothstep(853.0,1017.0+101.0*room,x-gap);
    // Preserve the original negative until the gate needs extra
    // width. Expand its dark centre continuously at narrow joins.
    // Once there is a wide gap this interval is fully occluded.
    shade*=smoothstep(0.0,113.0,gap);
    float sampleX=x-gap*clamp((x-819.0)/(34.0+gap),0.0,1.0);
    // The joint is completely inside the unlit region. Its colour
    // stays continuous even if only a few extra pixels are available.
    return vec4(clamp(sampleX,1.0,1671.0),y,filmPixel()*height,shade);
  }
  vec3 distantRoom(vec2 fn,vec2 centre,float light) {
    // Meter the out-of-focus room from a second plane at a much
    // greater distance. The artwork stays stationary as the light turns.
    vec2 ray=framePoint(fn);
    vec3 wall=negativeAt(centre+vec2(129.0,-269.0)*ray,97.0);
    float distance=1.0/(1.0+0.163*ray.x*ray.x);
    float depth=brush(ray*vec2(1.317,0.893)+u_seed.zy);
    return roomLight(wall,0.317)*(0.79+0.231*distance+0.313*depth+0.191*light);
  }
  // The difference between a reflection and the surrounding material
  // isolates the bevel. Estimate its slope over several source pixels to
  // keep the highlight continuous as the source crosses a facet.
  vec2 bevel(vec2 p,float spacing,float footprint) {
    vec2 e=vec2(spacing,0.0);
    float f=max(1.29*spacing,footprint);
    vec3 x=negativeAt(p+e,f)-negativeAt(p-e,f);
    vec3 y=negativeAt(p+e.yx,f)-negativeAt(p-e.yx,f);
    return vec2(luma709(x),luma709(y));
  }
  float glintMask(vec3 surface,vec3 base,float density) {
    float light=luma709(surface);
    float local=luma709(base);
    float contrast=(light-0.63*local)/(0.071+local);
    float low=0.851-0.741*density;
    return smoothstep(low,low+0.731,contrast)*smoothstep(0.009,0.139,light);
  }
  vec3 reflectedLight(vec3 sampleColour,vec3 lamp,float tint) {
    vec3 body=sampleColour/max(0.023,peak3(sampleColour));
    return lamp*mix(body,vec3(1.0),tint);
  }
  // Soft highlight rolloff in the title area, retaining small bright
  // reflections and the original hue out at the edges of the screen.
  vec3 closeExposure(vec3 light,vec2 fn,float area) {
    float outside=smoothstep(0.291,0.49,area*abs(fn.y-0.5));
    float side=smoothstep(0.437,0.529,abs(fn.x-0.5));
    float shoulder=0.109+0.551*outside+0.319*side;
    float signal=luma709(light)/shoulder;
    // Leave separation between a bright facet and its still brighter
    // bevel. A hard knee would turn the high end into solid grey patches.
    float gain=pow(1.0+signal,-0.791);
    // Retain the tiny specular images of the source. This rolloff
    // keeps a moving glint distinct from lower, diffuse reflections.
    float highlight=smoothstep(0.677,2.113,luma709(light));
    return light*gain+gel(light)*highlight*0.177;
  }
`;
