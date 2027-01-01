// SPDX-License-Identifier: Apache-2.0
import { auroraView } from './borealis.js';
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// A low view across snow, looking nearly due north. Hold the church to
// the right of centre in the narrow gate. In the widest gate the arc
// must be farther away to keep the roof and the lower edge in shot.
const CAMERA = LOCATION + BOUNDED_LIGHT + glsl`
  float skyTravel(){
    return u_phase==0.0?0.0:boundedTravel(1.23,1.087);
  }
  vec2 skyWind(float t,float start){
    float travel=skyTravel();
    vec2 initial=orbit(start);
    return initial+travel*(orbit(t+start)-initial);
  }
  vec2 pole(){
    float tilt=1.0+1.777*smoothstep(1.87,5.317,u_outputRes.x/u_outputRes.y);
    return vec2(-0.119*inversesqrt(tilt),0.627);
  }
  float skyline(){ return 0.893; }
  float height(){ return 0.471-0.973*u_p.y; }
  float spread(){ return 0.937; }
  float brightness(){ return 0.831*u_p.x; }
  float lens(float aspect){ return coverage(aspect)*(1.0+0.117*u_p.z); }
  vec2 axis(float aspect){
    float scale=lens(aspect);
    float halfWidth=0.5*aspect/(gate*scale);
    float x=clamp(0.857-0.479*halfWidth,halfWidth,1.0-halfWidth);
    float level=0.889-0.127*u_p.z-0.084*smoothstep(1.97,4.91,aspect);
    float y=min(1.0-0.5/scale,0.846-(level-0.5)/scale);
    return vec2(x,y);
  }
  float rise(float aspect){
    return 1.0+2.097*smoothstep(1.87,5.317,aspect);
  }
`;

const SNOW = glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=lens(aspect);
    float t=lightPhase();
    float pixel=filmPixel()/scale;
    vec2 q=filmGate(fn,scale,axis(aspect));
    vec2 p=metres(q-0.5);
    vec3 photo=landscapeAt(q,pixel*941.0);
    // The original sky is a clean blue. Recover fractional coverage
    // along the roofs and the cross. Snow can be nearly the same blue,
    // so the key stops just below the crest, above the near field.
    vec3 key=vec3(0.031,0.116,0.319);
    float delta=length((photo-key)*vec3(1.731,1.217,0.911));
    float clear=1.0-smoothstep(0.019,0.121,delta);
    // Along a dark roof edge the uncovered fraction may be too
    // small to pass the full-sky test. Estimate it from excess blue
    // above a snow-neutral line. Limit the estimate by green so lit
    // windows and the dark timber cannot turn into holes in the sky.
    float excess=(photo.b-1.537*photo.g)/(key.b-1.537*key.g);
    float coverageSky=clamp(min(excess,photo.g/key.g),0.0,1.0);
    clear=max(clear,coverageSky*(1.0-smoothstep(0.809,0.847,q.y)));
    float ridge=0.827+0.034*smoothstep(0.169,0.561,q.x)
                      -0.019*smoothstep(0.609,0.749,q.x);
    clear*=1.0-smoothstep(ridge+0.011,ridge+0.029,q.y);
    vec3 village=max(vec3(0.0),photo-clear*key);
    vec3 blue=gel(u_pal[1]),jade=gel(u_pal[2]),fire=gel(u_pal[3]);
    vec3 snow=mix(vec3(0.381,0.681,1.0),blue,0.339);
    vec3 amber=mix(vec3(1.0,0.477,0.159),fire,0.137);
    float reflected=texture(u_lightField,vec2(fn.x,0.5/rows)).g;
    float spill=reflected*brightness();
    float ground=smoothstep(0.783,0.839,q.y);
    float ice=smoothstep(0.023,0.193,village.b)*ground;
    vec3 land=mix(village,snow*luma709(village),0.337)*(0.209+0.377*u_p.z);
    land+=vec3(0.191,0.967,0.617)*ice*spill*0.133;
    // Snow facing the church picks up the window light. Long
    // shadows from the fence and exposed rocks stay in blue shade.
    float pool=spot((q-vec2(0.861,0.843))*vec2(16.93,26.39));
    land+=amber*(ice*0.119*pool);
    // Broad secondary scatter is driven by the small incandescent
    // windows, including the light already falling on the snow.
    float warmth=max(0.0,village.r-0.917*village.b)*smoothstep(0.027,0.151,village.g);
    vec3 haze=landscapeAt(q,17.13+pixel*941.0);
    float glow=max(0.0,haze.r-haze.b*0.917);
    vec3 wide=landscapeAt(q-vec2(0.0,0.0093),41.73+pixel*941.0);
    float bloom=max(0.0,wide.r-0.761*wide.b);
    float bounce=(1.0-clear)*ground*(0.641+0.417*u_p.z);
    land+=amber*(1.707*warmth+(1.731*glow+0.879*bloom)*bounce);
    vec3 c=land;
    if(clear>0.0){
      vec3 current=currentLight(q,t)*vec3(0.589,1.191,0.843);
      vec2 wind=skyWind(t,0.0)*vec2(0.567,0.119);
      float cloud=hazePatch(p*vec2(2.57,11.79)+u_seed.xw+wind);
      float vapour=hazePatch(p*vec2(4.93,31.03)+u_seed.zy+0.731*wind);
      float fog=exp2(1.491*cloud+0.779*vapour);
      float altitude=skyline()-q.y;
      float mist=bell((altitude-0.117+0.017*cloud)*9.71)*fog;
      float east=bell((q.x-0.887)*3.417);
      float low=bell((q.y-0.851)*6.37);
      float arc=luma709(current);
      vec3 base=mix(vec3(0.0031,0.0061,0.023),blue*0.019,0.277);
      base+=mix(jade,snow,0.863)*0.043*low;
      base+=amber*(0.0031+0.079*east)*low*low*(0.717+0.393*mist);
      base+=vec3(0.121,0.419,0.309)*(0.019+0.037*spill)*mist;
      base+=amber*(0.021*mist*east+0.029*pool);
      vec3 stars=photographStars(p,t,pixel,24.73,0.751)
                +photographStars(p+vec2(-0.19,0.31),t,pixel,54.71,0.437);
      float transmission=exp(-4.01*arc)*smoothstep(0.057,0.299,skyline()-q.y);
      stars+=photographStars(p-vec2(0.59,0.17),t,pixel,38.21,0.671);
      c+=clear*(base+stars*transmission*exp(-1.71*mist-2.81*low)+current*exp(-0.191*mist));
    }
    c+=u_pal[0]*0.291+vec3(0.00061,0.00091,0.00113);
    float y=luma709(c);
    float knee=0.111+0.497*warmth+0.033*smoothstep(0.13,0.479,abs(fn.x-0.5))+0.173*smoothstep(0.239,1.317,y);
    float d=y/knee;
    return c*inversesqrt(1.0+d*d);
  }
`;

export const KIRK = auroraView(1, [
  [-.211,.159, .052,.263, .221,.371, .363,.321, .541,.476, .737,.693, .909,.501, 1.247,.097],
  [-.167,.341, .057,.531, .223,.547, .419,.637, .637,.717, .811,.611, .94,.407, 1.241,.193],
], CAMERA, SNOW, 'lightPhase()', {});
