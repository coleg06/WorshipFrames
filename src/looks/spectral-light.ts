// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Project a gelled light onto a dark surface. Keep a broad source and
// its caustic separate until the last pass so a brightly lit surface can
// still show the bright line where the reflected rays converge.
export const SPECTRAL_LIGHT = RADIANCE + BOUNDED_LIGHT + glsl`
  vec2 gelPoint(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    // Compose for a larger stage without stretching a narrow frame.
    float gate=aspect/(1.0+0.71*max(0.0,aspect-1.79));
    return (fn-0.5)*vec2(gate,1.0);
  }
  vec2 lampOrbit(float angle,float phase,float travel) {
    return vec2(swingAt(angle,phase,travel),swingAt(angle+1.5707963,phase,travel));
  }
  float penumbra(float d,float width){
    float pixel=0.81*opticalPixel();
    float spread=inversesqrt(width*width+pixel*pixel);
    return width*spread*bell(d*spread);
  }
  float grazing(float d,float focus,float tail){
    // The side facing the reflector stays sharper than the falloff.
    float f=d<0.0?focus:tail;
    // Blur the two sides with a shared footprint so the peak does
    // not jump when its centre crosses a pixel.
    float pixel=0.91*opticalPixel();
    float gain=focus*inversesqrt(focus*focus+pixel*pixel);
    return gain*exp(-d*d/(f*f+pixel*pixel));
  }
  // Split the spectrum near the tangent of a rough glass surface.
  // Rotate the chroma vector so greys stay neutral and the chosen
  // palette, including a user's custom stops, remains authoritative.
  vec3 dispersed(vec3 gelColour,float angle){
    vec3 lab=linearToOklab(gel(gelColour));
    lab.yz=turn(angle)*lab.yz;
    return gel(max(vec3(0.0),oklabToLinear(lab)));
  }
  vec3 lampColour(){
    return mix(gel(u_pal[3]),vec3(1.0),0.371);
  }
  vec3 exposeGel(vec3 light,vec2 fn){
    // Meter the combined illumination once. Keep the same hue through
    // a soft shoulder and let the highlights open towards the edges.
    float d=length((fn-0.5)*vec2(0.697,1.631));
    float wing=smoothstep(0.293,0.893,d);
    float capacity=0.159+0.673*wing*wing*wing;
    float slope=luma709(light)/capacity;
    return light*inversesqrt(1.0+slope*slope);
  }
  // Isolated specular reflections can exceed diffuse white. Preserve
  // their colour, with a lower ceiling along the middle of the frame.
  vec3 glintExposure(vec3 light,vec2 fn){
    float r=length((fn-0.5)*vec2(0.739,1.491));
    float limit=0.097+0.417*smoothstep(0.163,0.719,r);
    float intensity=luma709(light)/limit;
    return light*inversesqrt(1.0+intensity*intensity);
  }
  // A compact point source must occupy a similar fraction of the
  // frame on a tall crop as on a wide screen.
  float sourceRadius(){
    return mix(0.573,1.0,smoothstep(0.53,1.71,u_resolution.x/u_resolution.y));
  }
  vec3 negativeLight(vec3 diffuse,vec3 caustic,vec2 fn){
    vec3 body=max(vec3(0.0),diffuse);
    float density=smoothstep(0.009,0.287,peak3(body));
    vec3 ground=body*(0.439+0.761*density)+u_pal[0]*0.503;
    vec3 key=max(vec3(0.0),caustic);
    float lamp=0.931+0.69*smoothstep(0.053,0.619,peak3(key));
    return exposeGel(ground+key*lamp,fn);
  }
`;

// A denser print for the silk and liquid projections. Separate coloured
// shadows with a toe on the film curve. Keep diffuse saturation independent
// of the brighter key. Both pass through the same final shoulder.
export const SILK_LIGHT = SPECTRAL_LIGHT + glsl`
  vec3 silkPrint(vec3 diffuse,vec3 caustic,vec2 fn){
    float density=peak3(diffuse);
    float key=peak3(caustic);
    vec3 ground=max(vec3(0.0),diffuse)*(0.239+0.869*smoothstep(0.021,0.341,density));
    vec3 lamp=max(vec3(0.0),caustic)*(0.653+1.719*smoothstep(0.039,0.377,key));
    return negativeLight(ground,lamp,fn);
  }
`;

// Allow narrow, bright sources over a deep ground. Compress the
// combined exposure once, after saturation. Meter a wider range
// at the periphery so scattered light retains a luminous core.
export const LANTERN_LIGHT = SPECTRAL_LIGHT + glsl`
  vec3 lanternExposure(vec3 c,vec3 key,vec2 fn,float richness){
    vec3 body=max(c,vec3(0.0));
    float density=smoothstep(0.009,0.279,peak3(body));
    vec3 positive=body*(0.323+0.791*density)+max(vec3(0.0),key)+0.391*u_pal[0];
    float grey=luma709(positive);
    vec3 ink=max(vec3(0.0),mix(vec3(grey),positive,richness));
    return exposeGel(ink,fn);
  }
`;

// The key can cross the frame several times in one loop. Let its
// reflection lag behind through a single slower cycle. Displacement
// and its derivative vanish at both ends, preserving the splice.
export const RETURN_LIGHT = glsl`
  float returnPhase(float key){
    float multi=smoothstep(1.0,2.0,max(u_wind,u_osc));
    float lag=(1.0-cos(u_theta))*(0.617+0.173*sin(u_theta));
    return -key+multi*lag;
  }
`;

// Attach derivative-based filters only to the projected surfaces that need them.
export const EDGE_FILTER = glsl`
  // Filter a curved edge perpendicular to the fold. Measuring the
  // projected distance here includes the bend, surface noise and the
  // display aspect. opticalPixel handles camera mode and super-sampling.
  float surfaceScale(float d){
    vec2 gradient=vec2(dFdx(d),dFdy(d))*u_resolution.y;
    return inversesqrt(max(0.281,dot(gradient,gradient)));
  }
  float edgeBloom(float d,float focus,float tail,float scale){
    // Preserve integrated light on both sides of the crest. When
    // the narrow lip is smaller than a pixel, the resolved tail
    // still carries its share of the light (and the occlusion).
    float pixel=0.91*opticalPixel()/scale;
    vec2 widths=vec2(focus,tail);
    vec2 spread=widths*widths+pixel*pixel;
    vec2 filtered=sqrt(spread);
    float gain=(focus+tail)/(filtered.x+filtered.y);
    return gain*exp(-d*d/(d<0.0?spread.x:spread.y));
  }
  // Offset fringes of the same edge have a common footprint.
  float edgeBloom(float d,float focus,float tail){
    return edgeBloom(d,focus,tail,surfaceScale(d));
  }
  float edgeCore(float d,float width,float scale){
    return penumbra(d*scale,width*scale);
  }
  float edgeCore(float d,float width){
    return edgeCore(d,width,surfaceScale(d));
  }
  float groundDetail(vec2 p,float frequency){
    // Project the actual coordinate field. A shaft that looks broad
    // at the foot can cover many threads per pixel at the aperture.
    float area=max(length(dFdx(p)),length(dFdy(p)))*u_resolution.y;
    return 1.0-smoothstep(0.42,1.66,frequency*area*opticalPixel());
  }
  float projectedBrush(vec2 p){
    return groundDetail(p,1.0)*brush(p);
  }
  float projectedGrain(vec2 p,float frequency){
    return groundDetail(p,frequency)*brush(p*frequency+u_seed.xw)*0.81;
  }
`;

// Give the source and its reflection a common shoulder on the
// negative. Avoid flattening the whole wash when a caustic becomes
// very bright. Leave room for highlights above and below the lyric band.
export const PROJECTED_LIGHT = LANTERN_LIGHT + glsl`
  vec3 projectGlint(vec3 wash,vec3 glint,vec2 fn){
    vec3 c=wash+glintExposure(glint,fn);
    float high=smoothstep(0.287,0.493,abs(fn.y-0.5));
    float latitude=0.059+0.851*high;
    float y=luma709(c);
    float extra=max(0.0,y-0.117);
    float slope=extra/latitude;
    float density=extra*(1.0-inversesqrt(1.0+slope*slope));
    return c*(1.0-density/max(0.0001,y));
  }
`;
