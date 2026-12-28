// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

// An occluded source up in the cloud, with slow blooms of light on
// separate sides of the storm. No full-frame flash or visible bolt.
const PLUME = WIND_LOCATION + glsl`
  vec2 stormGate(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float relief=(u_p.x-0.72)/1.08;
    float lens=coverage(aspect)*(1.004+0.34*relief);
    vec2 halfView=0.5/lens*vec2(aspect/gate,1.0);
    vec2 center=vec2(0.735,0.489+0.109*relief);
    return filmGate(fn,lens,clamp(center,halfView,1.0-halfView));
  }
  float sheet(float phase,float hold){
    float age=sin(phase*0.5);
    return exp(-hold*age*age);
  }
  vec3 charge(float time) {
    return vec3(sheet(time-1.43,12.1)+0.361*sheet(time+1.27,5.91),
                sheet(time+3.39,8.43)+0.167*sheet(time-1.94,32.41),
                sheet(time+0.961,14.71));
  }
`;

export const STORM_FLOW = PLUME + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=stormGate(fn);
    vec2 p=metres(q);
    float drift=windAt(vec2(p.x*2.73,p.y*4.73),2.74);
    vec2 billow=p*vec2(4.94,7.73)+u_seed.xy+vec2(-0.31,0.81)*drift;
    float air=windAt(billow,4.69);
    vec2 turnWind=turn(-0.394)*(p*7.67)+air*0.43;
    float roll=windAt(turnWind,4.73);
    float depth=0.0,scatter=0.0;
    // Integrate the front of the cloud as it wraps around the top of
    // a downdraft. Advect the closer condensate a little more quickly.
    for(int i=0;i<4;i++) {
      float k=float(i);
      vec2 wind=turn(-0.129*k)*(billow*(1.17+0.41*k)+vec2(21.8,6.3)*k);
      float eddy=windAt(wind+vec2(roll*0.691,0.731*air),3.87+1.47*k);
      float amount=smoothstep(-0.336,0.37,0.57*drift+0.47*air+0.19*roll+0.731*eddy);
      float mass=amount*(0.151+0.081*k);
      scatter+=exp(-depth)*mass*(0.267+0.293*eddy+0.11*k);
      depth+=mass;
    }
    return clamp(vec3(1.0-exp(-depth),scatter,0.5+0.41*(0.72*drift+0.47*air)),0.0,1.0);
  }
`;

export const DISTANT_THUNDER_SOURCE = PLUME + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=stormGate(fn);
    float t=cycle()*TAU;
    float spread=u_p.y;
    vec3 cell=texture(u_lightField,fn).rgb;
    vec3 negative=landscapeAt(q,941.0*filmPixel()/coverage(u_resolution.x/u_resolution.y));
    vec3 dusk=mix(vec3(0.172,0.236,0.562),gel(u_pal[1]),0.197);
    vec3 indigo=mix(vec3(0.227,0.364,1.0),gel(u_pal[2]),0.18);
    vec3 pearl=mix(vec3(0.907,0.728,1.0),gel(u_pal[3]),0.221);
    vec3 mauve=vec3(0.781,0.391,0.593);
    float sky=smoothstep(0.006,0.033,negative.b);
    float after=spot((q-vec2(0.063,0.94))*vec2(7.1,12.2));
    float horizon=1.0-smoothstep(0.939,0.963,q.y);
    float blue=0.37+0.63*smoothstep(0.051,0.389,negative.b);
    float layer=bell((q.y-0.656+0.045*cell.r-0.076*cell.b)*5.72);
    float depth=cell.r*(0.336+0.681*layer);
    vec3 ambient=skylight(negative,0.251)*vec3(0.697,0.647,0.866);
    vec3 c=ambient*(0.526+0.643*cell.b+0.298*cell.g);
    c+=mauve*after*negative.r*0.31;
    c=mix(c,dusk*(0.062+0.339*cell.g),depth*sky*horizon*0.237);
    // Light winds through the clearing between the two banks. Sample
    // the same layer a few metres away to catch backlit edges.
    vec2 offset=vec2(0.011,-0.024)/u_p.x;
    float relief=texture(u_lightField,fn+offset).r-cell.r;
    float wall=exp(-2.67*cell.r);
    // Tie the strength of the discharges to the distance travelled
    // by the storm. A hovering cloud should not strobe through a whole
    // sequence of flashes during a short, slow loop.
    float start=0.12*u_seed.y;
    // Cells build and fade independently across the whole take. The
    // discharge interval changes a little on successive wind turns.
    float delay=0.0;
    vec3 strength=vec3(1.0);
    if (u_wind>=2.0 && u_phase>0.0) {
      delay=0.307*(cos(start)-cos(u_theta+start));
      vec3 age=start+vec3(0.31,2.47,4.19);
      strength+=0.127*(sin(age+u_theta)-sin(age));
    }
    vec3 flashes=charge(t+start+delay)*strength;
    float travel=windTravel();
    if (travel<1.0 && t>0.0) {
      vec3 resting=charge(start);
      flashes=resting+(flashes-resting)*travel;
    }
    float high=flashes.x,low=flashes.y,distant=flashes.z;
    float top=spot((q-vec2(0.667,0.23))*vec2(4.23,6.31)/spread);
    float window=spot((q-vec2(0.838,0.529))*vec2(4.86,7.79)/spread);
    // The pink channel is visible through gaps, while the deep blue
    // shelf in front stays nearly opaque. Preserve the undercut edge.
    float density=smoothstep(0.009,0.074,negative.r);
    float cavity=smoothstep(0.12,0.675,negative.r/(negative.b+0.009));
    float open=0.029+0.931*cavity*density+0.114*density;
    float mid=exp2(1.94*(cell.b-0.5)+0.47*cell.g);
    window*=open*mid;
    top*=0.18+0.83*smoothstep(0.031,0.279,negative.g);
    float far=spot((q-vec2(0.132,0.641))*vec2(4.83,7.47)/spread);
    vec3 light=pearl*high*top*2.17+mix(mauve,pearl,0.46)*low*window*4.79
              +indigo*far*distant;
    float warmth=smoothstep(-0.012,0.017,negative.r-negative.g);
    float holes=0.069+1.17*negative.g+0.173*warmth;
    float scatter=(0.71*wall+0.493*cell.g+0.583*max(0.0,relief))*holes;
    c+=light*sky*u_p.z*(0.034+0.157*blue+scatter*1.84);
    c+=indigo*cell.g*(0.039+0.096*max(0.0,relief))*horizon*sky;
    if(q.y>0.589) {
      // Wind shears a curtain of rain beneath the anvil. The higher
      // streaks are nearly vertical, the bottom fans to the west.
      vec2 streak=vec2(q.x+0.144*q.y*q.y,0.413*q.y-0.2*q.x);
      float wet=windAt(streak*vec2(15.7,3.7),-3.431);
      float fine=windAt(turn(1.479)*vec2(0.317*q.y,streak.x)*vec2(81.31,8.67),-8.09);
      float fall=smoothstep(0.701,0.853,q.y+0.076*wet)*smoothstep(0.087,0.391,q.x);
      float density=exp2(1.81*wet+0.49*fine);
      float rain=1.0-exp(-fall*density*0.456);
      c=mix(c,indigo*0.066+pearl*(0.017+0.036*low*window),rain*sky*horizon);
    }
    float peak=smoothstep(0.179,0.452,fn.y-0.5);
    float left=smoothstep(0.274,0.489,abs(fn.x-0.5));
    float limit=0.214+0.419*peak+0.137*left;
    return c/(1.0+luma709(c)/limit);
  }
`;
