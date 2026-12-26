// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION } from './light-motion.js';
import { STILL_LIFE } from './still-life.js';
import { NIGHT_GATE } from './watchstar.js';

// A closed baseline through the star field. The perspective displacement
// at a given depth is proportional to inverse distance from the observer.
const TRACK = LIGHT_MOTION + glsl`
  // Bound the orbit and the two endpoints of each exposure. Keep
  // the speed response continuous up to the next winding change.
  float crossing() {
    float k=lightTravel(1.0)/1.5;
    return k*(2.0-k);
  }
  vec2 baseline() {
    float t=lightPhase();
    vec2 xy=vec2(sin(t),0.583*(1.0-cos(t)));
    return crossing()*turn(-0.389)*xy;
  }
`;

export const telescope = (framing: string) => STILL_LIFE + framing + NIGHT_GATE + TRACK + glsl`
  // A distribution of stellar temperatures and fluxes seen through a
  // small aperture. Conserve core energy as the pixel footprint grows.
  // The sky above the atmosphere has no scintillation.
  float starFootprint(float px) {
    // Preserve a camera-safe footprint without convolving these already
    // integrated point sources with the full procedural grain filter.
    return px*(1.0+0.471*u_cameraSafe)/(1.0+1.35*u_cameraSafe);
  }
  vec3 starLayer(vec2 p,float cells,float salt,float density,float px) {
    vec2 grid=p*cells+u_seed.zy+salt;
    vec2 tile=floor(grid);
    vec2 u=fract(grid)-0.5;
    vec2 position=hash22(tile+vec2(salt,19.77));
    vec2 flux=hash22(tile.yx+u_seed.xw+salt);
    float visible=smoothstep(0.0,0.081,density-flux.x);
    float scatter=pow(flux.y,9.0);
    vec2 q=(u-(position-0.5)*0.649)/cells;
    float d2=dot(q,q);
    // A point source takes its size from the optical response on the
    // sensor, even in a narrow panoramic crop or under magnification.
    float sigma=(0.00051+scatter*0.000937)*min(1.0,px/opticalPixel());
    float r2=sigma*sigma;
    px=starFootprint(px);
    float area=r2+0.391*px*px;
    float image=r2/area*exp(-d2/area);
    float spread=9.0*r2;
    float halo=spread+0.391*px*px;
    float skirt=1.0+d2/halo;
    image+=(0.019+0.021*scatter)*spread/halo/(skirt*skirt);
    vec3 hot=vec3(0.593,0.711,1.0),cool=vec3(1.0,0.633,0.461);
    float temp=hash22(tile+vec2(73.7,salt)).y;
    vec3 hue=mix(hot,cool,smoothstep(0.139,0.963,temp));
    hue=mix(hue,vec3(1.0),0.409*scatter);
    float energy=0.034+0.197*flux.y*flux.y+1.917*scatter;
    float edge=1.0-smoothstep(0.417,0.5,max(abs(u.x),abs(u.y)));
    return hue*visible*(image*energy*edge);
  }

  vec3 sidereal(vec2 ray,vec2 base,float px,float stars,float depth,float clarity) {
    float count=1.323*stars;
    // Small, distant associations follow the background dust lanes.
    float fine=(0.237+0.579*u_complexity)*(0.47+1.17*clarity);
    vec3 horizon=starLayer(ray+0.0019*base,51.13,13.31,count*fine,px);
    vec3 mid=starLayer(ray+0.0093*base,26.17,4.71,count*(0.71+0.51*clarity),px);
    vec3 close=starLayer(ray+0.0321*base,9.771,35.5,count,px);
    return clarity*horizon*0.457+mid*(0.529*clarity+0.173)+close*(0.519+depth);
  }
`;

// Integrate emitting and absorbing layers along the ray. One band of
// light propagates through the volume. Delay depends on the extra path
// from the outburst through the scatterer to the observer.
export const lightEcho = (framing: string) => RADIANCE + framing + NIGHT_GATE + TRACK + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 scene=echoScene(skyPosition(fn));
    vec2 ray=scene.xy;
    vec2 b=baseline();
    float t=lightPhase();
    float travel=crossing();
    float transmission=1.0;
    float emission=0.0;
    float rear=0.0;
    for(int i=0;i<6;i++) {
      float z=float(i)/5.0;
      vec2 p=ray+b*mix(0.037,0.003,z);
      // Each cloud has its own filament direction. The smaller eddies
      // break across those strands, including between adjacent slices.
      vec2 v=turn(0.31+z*7.173)*p;
      vec2 scale=mix(vec2(2.31,3.971),vec2(3.577,2.619),z);
      vec2 q=scale*v+u_seed.xw+z*vec2(2.31,3.93);
      float w=brush(q);
      float gas=w+0.611*brush(turn(0.793)*q*2.71+1.119*w)
                 +0.231*brush(turn(2.39)*q*6.31+2.71*w);
      float opacity=1.0-exp2(-0.099*exp2(gas*2.517));
      vec3 d=vec3(p-scene.zw,0.729*(z-0.361));
      float delay=7.13*(length(d)+d.z);
      float lit=swingAt(-delay,t,travel);
      float pulse=exp2((0.517+0.589*smoothstep(0.043,0.173,opacity))*lit);
      float line=transmission*opacity*pulse;
      emission+=line;
      rear+=z*line;
      transmission*=1.0-opacity;
    }
    return vec3(transmission,emission/(1.0+emission),rear/(1.0+rear));
  }
`;
