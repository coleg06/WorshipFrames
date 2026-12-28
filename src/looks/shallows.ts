// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Camera at the origin, the base of the far bank one focal length away.
// Surface slopes come from a spectrum of travelling waves. The ray from
// the eye meets the horizontal water plane, reflects around the local
// normal, and hits the vertical bank. A flat surface projects exactly to
// (x, 2*bank - y). Displacement vanishes at the waterline.
const BANK = glsl`
  struct MirrorRay {
    vec2 hit;
    float fresnel;
    float foam;
    float rough;
  };
`;

const FETCH = glsl`
  // Wind moves in one direction. Two staggered patches exchange
  // weight when the older patch has travelled through the frame.
  float catspaw(vec2 p,vec2 velocity,vec2 ages,vec2 weights){
    return dot(weights,vec2(brush(p-velocity*ages.x+vec2(17.4,2.8)),
                            brush(p-velocity*ages.y)));
  }
`;

const SHELTERED_FETCH = glsl`
  // Oil-smooth patches between capillary waves follow the same wind as
  // the mist above the water. Keep the swell frequency independent.
  float catspaw(vec2 p,vec2 velocity,vec2 ages,vec2 weights){
    vec4 path=windPath(cycle());
    vec2 flow=velocity*windTravel();
    return dot(windWeights(path),vec2(brush(p-flow*path.x+vec2(17.4,2.8)),
                                      brush(p-downwind(flow,path))));
  }
`;

// The free-running ocean and sheltered banks share projection and
// filtering. Only sheltered water couples its swell to the local wind.
function surface(sheltered: boolean) {
  return glsl`
  MirrorRay poolRay(vec2 q,float bank,float rise,float pitch,float strength,float speed,
                    float reach,float worldScale,bool fullPeriod) {
    float horizon=bank-rise;
    vec3 eye=vec3((q.x-0.5)*gate,horizon-q.y,1.0);
    vec3 p=eye*min(1.0,rise/max(0.0001,-eye.y));
    float run=max(0.0,1.0-p.z);
    float pixel=opticalPixel()*p.z*p.z/rise;
    vec2 slope=vec2(0.0);
    float foam=0.0;
    float phase=cycle()*TAU;
    // A long fetch can contain several wind passages. On a still pond
    // the swells keep travelling between gusts. Quantize each frequency
    // over the complete recording so the trains drift out of phase.
    float turns=max(1.0,max(u_wind,u_osc));
    float lengthSec=u_loopSec*u_speed/(fullPeriod?1.0:turns);
    float swellPhase=fullPeriod?u_phase*TAU:phase;
    // Short wind waves on a long unobstructed reach share a crest
    // direction. Breaking water in a fall pool remains almost isotropic.
    // A receding bank changes its projected height above the water.
    // Recover the same horizontal world scale across adjacent headlands.
    vec2 view=p.xz*worldScale*mix(vec2(1.0),vec2(1.21,3.74),reach);
    pixel*=worldScale*(1.0+2.46*reach);
    // Large ripples refract the short capillary waves behind them.
    // Cross two schools of waves with separate bearings. The peaks
    // break up before they can resemble a rigid diffraction grating.
    vec2 ages=fract(vec2(cycle(),cycle()+0.5))-0.5;
    float fadeIn=0.5-0.5*cos(phase);
    vec2 weights=normalize(vec2(fadeIn,1.0-fadeIn));
    vec2 shift=vec2(0.43,1.0)*speed;
    vec2 eddy=vec2(catspaw(view*6.37+u_seed.zx,shift,ages,weights),
                   catspaw(view*9.17+u_seed.wy,1.23*shift,ages,weights));
    if(fullPeriod){
      vec2 breeze=orbit(TAU*u_phase+u_seed.y)-orbit(u_seed.y);
      // Very short loops still have a one-cycle carrier. Vary the
      // shorter capillary response continuously with available travel.
      float impulse=lengthSec/(lengthSec+3.7);
${sheltered ? '      breeze*=min(1.0,lengthSec/3.7);\n' : ''}      eddy+=(0.039+0.219*impulse)*breeze;
    }
    for(int i=0;i<7;i++) {
      float k=float(i);
      float bearing=sin(k*2.39+u_seed.y)+0.387*cos(k*5.72+u_seed.w);
      float heading=1.68+(1.36-0.619*reach)*bearing;
      vec2 direction=vec2(cos(heading),sin(heading));
      float freq=pitch*exp2(0.443*k-0.381+0.166*sin(k*4.31));
      float filterWidth=freq*pixel;
      float amplitude=inversesqrt(1.0+2.32*filterWidth*filterWidth);
      float rate=sqrt(freq)*speed*0.088*lengthSec;
      float wave=TAU*freq*dot(view+eddy*(0.0191-0.0081*reach),direction)+u_seed.w*(k+0.236);
${sheltered ? `      float still=wave+0.81*sin(1.29*freq*dot(view,direction.yx)+k);
` : ''}      wave+=0.81*sin(1.29*freq*dot(view,direction.yx)+phase+k);
      wave-=swellPhase*max(1.0,floor(rate+0.5));
      float height=sin(wave);
      amplitude*=0.846+0.258*dot(direction,eddy);
${sheltered ? `      // Long gravity waves must keep their opening tilt when the
      // take is too short for even one crest to pass.
      float tilt=cos(wave);
      float change=min(0.0,max(rate,lengthSec/20.0)-1.0);
      if (change<0.0 && u_phase!=0.0) {
        tilt+=change*(tilt-cos(still));
        height+=change*(height-sin(still));
      }
      slope+=direction*amplitude*tilt;` : '      slope+=direction*amplitude*cos(wave);'}
      foam+=amplitude*height;
    }
    // Independent wind patches break the ordered wave train into
    // short, overlapping wavelets. Rotate the lattice at each scale and
    // integrate capillary detail over its projected pixel footprint.
    vec2 v=turn(1.131)*(view*vec2(2.16,3.15)*pitch+0.63*eddy);
    float freq=pitch*2.36;
    vec2 fine=vec2(0.0);
    float swell=0.0;
    for(int i=0;i<4;i++) {
      float k=float(i);
      vec2 drift=turn(k*1.67+1.131)*shift*(2.0+1.785*k);
      float fade=inversesqrt(1.0+1.47*pixel*pixel*freq*freq);
      float ax=catspaw(v+u_seed.zx,drift,ages,weights);
      float ay=catspaw(v+u_seed.xy,drift,ages,weights);
      fine+=fade*vec2(ax,ay);
      swell+=ay*fade;
      v=turn(1.163)*v*1.961+0.42*vec2(ay,ax);
      freq*=1.961;
    }
    vec2 longWave=(0.0054-0.0024*smoothstep(6.0,12.0,pitch))*slope;
    vec2 capillary=mix(vec2(0.043,0.054),vec2(0.023,0.034),reach)*fine;
    slope=strength*(longWave+capillary);
    foam=0.291*foam+1.82*swell;
    vec3 normal=normalize(vec3(slope.x,1.0,slope.y));
    vec3 reflected=reflect(eye,normal);
    vec3 shore=p+reflected*(run/max(0.34,reflected.z));
    vec2 hit=vec2(0.5+shore.x/gate,horizon-shore.y);
    // Grazing views return the sky. From above we also see through
    // shallow water, especially between wave crests.
    float fresnel=0.023+0.977*pow(1.0-clamp(dot(normalize(-eye),normal),0.0,1.0),5.0);
    return MirrorRay(hit,fresnel,foam,run*strength);
  }
  MirrorRay poolRay(vec2 q,float bank,float rise,float pitch,float strength,float speed,float reach,float worldScale) {
    return poolRay(q,bank,rise,pitch,strength,speed,reach,worldScale,false);
  }
`;
}

export const SHALLOWS = BANK + FETCH + surface(false);
export const WIND_SHALLOWS = BANK + SHELTERED_FETCH + surface(true);
