// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

/** Common optics, light falloff and loopable transport for the motion studies. */
export const RADIANCE = glsl`
  vec2 framePoint(vec2 fn) {
    return (fn - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0);
  }
  mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
  float bell(float d) { return exp(-d*d); }
  float spot(vec2 p) { return exp(-dot(p,p)); }
  float peak3(vec3 c) { return max(c.r,max(c.g,c.b)); }
  vec3 gel(vec3 c) { return c / max(0.075,peak3(c)); }
  // A neutral fill carries more luminance than a deeply coloured gel.
  // Meter the source across the frame, leaving small speculars intact.
  vec3 balanceGel(vec3 c,vec3 key,vec2 fn){
    float exposure=1.0-0.55*smoothstep(0.27,0.78,luma709(key));
    return c*exposure*(0.98+0.056*fn.y);
  }
  // A broad, oblique wash over flat artwork. Dedicated space for lyrics
  // and vignetting belong to the grade, after the optical finishes.
  float diffuseKey(vec2 fn){
    float tilt=dot(fn-vec2(0.43,0.36),vec2(0.51,0.86));
    return 0.59+0.26*smoothstep(-0.58,0.69,tilt);
  }
  vec3 dye(vec3 a, vec3 b, float t) {
    return max(vec3(0),oklabToLinear(mix(linearToOklab(a),linearToOklab(b),clamp(t,0.0,1.0))));
  }
  // A graded light source. Keep a saturated body and let only the very
  // brightest detail inherit the lamp colour.
  vec3 glow(vec3 tint, float intensity) {
    return intensity * mix(tint, u_pal[3], smoothstep(0.65, 2.0, intensity) * 0.55);
  }

  // Integer addressing, four gradient dot products evaluated in parallel.
  // Quintic interpolation keeps the first and second derivatives continuous.
  float brush(vec2 p) {
    ivec2 i=ivec2(floor(p));
    uvec4 h=(uint(i.x)+uvec4(0,1,0,1))*1597334677u
           +(uint(i.y)+uvec4(0,0,1,1))*3812015801u;
    h=(h^(h>>16))*2246822519u;
    h=(h^(h>>13))*3266489917u;
    h^=h>>16;
    vec4 gx=vec4(h&65535u)/32767.5-1.0;
    vec4 gy=vec4(h>>16)/32767.5-1.0;
    vec2 f=fract(p);
    vec4 g=(gx*(f.x-vec4(0,1,0,1))+gy*(f.y-vec4(0,0,1,1)))
           *inversesqrt(max(gx*gx+gy*gy,vec4(0.0001)));
    vec2 w=f*f*f*(f*(f*6.0-15.0)+10.0);
    vec2 rows=mix(g.xz,g.yw,w.x);
    return 1.52*mix(rows.x,rows.y,w.y);
  }
  // Keep detail attached to the art, irrespective of preview resolution.
  // Integrate unresolved grains toward their mean. A camera can alias a
  // feature that spans more than a screen pixel, so widen its footprint.
  float opticalPixel() {
    return (1.0+1.35*u_cameraSafe)/min(u_resolution.y,u_outputRes.y);
  }
  float grainField(vec2 p,float density) {
    float visible=1.0-smoothstep(0.42,1.66,density*opticalPixel());
    return visible*brush(p*density+u_seed.xw)*0.81;
  }
  float billow(vec2 p) {
    float s=0.0, amp=0.62;
    for(int i=0;i<5;i++){
      s+=amp*brush(p);
      p=mat2(1.63,1.275,-1.275,1.63)*p+vec2(9.1,5.7);
      amp*=0.47+0.13*u_complexity;
    }
    return s;
  }
  // Two staggered parcels are advected in one direction. A parcel resets
  // only at zero weight and zero slope. Unit variance avoids a breathing
  // contrast pulse. At frame zero the surviving parcel is undisplaced.
  float stream(vec2 p, vec2 travel, float phase) {
    vec2 age=fract(vec2(phase,phase+0.5))-0.5;
    float a=0.5-0.5*cos(TAU*phase);
    vec2 w=normalize(vec2(a,1.0-a));
    return dot(w,vec2(billow(p-age.x*travel+vec2(37,19)),billow(p-age.y*travel)));
  }
  // Exposure time changes travel per cycle even when short loops quantize
  // multiple speeds to the same integer winding.
  float reach() { return min(1.65,2.1*u_R/max(1.0,u_wind)); }
  float drift() { return u_phase*u_wind; }
  vec2 orbit(float t) { return vec2(sin(t),cos(t)-1.0); }
`;

// A soft shoulder for broad light sources. Let fine speculars exceed diffuse
// white. Give the directional key a little more latitude, independent of the
// lyric zone. Only the grade draws a scrim when a user requests one.
export const LIGHT_RESPONSE = glsl`
  vec3 exposeLight(vec3 c,vec2 fn){
    float key=smoothstep(-0.68,0.69,dot(fn-0.5,vec2(-0.44,0.78)));
    float knee=0.136+0.023*key;
    float y=luma709(c)/knee;
    return c*(1.0+0.044*y)/sqrt(1.0+y*y);
  }
`;
