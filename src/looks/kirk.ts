// SPDX-License-Identifier: Apache-2.0
import { auroraView } from './borealis.js';
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { LIGHT_MOTION } from './light-motion.js';

// A low view across snow, looking nearly due north. Hold the church to
// the right of centre in the narrow gate. In the widest gate the arc
// must be farther away to keep the roof and the lower edge in shot.
const CAMERA = LOCATION + LIGHT_MOTION + glsl`
  float skyTime(){
    return lightPhase()+0.413*(lightTravel(1.0)-1.0)*sin(u_theta);
  }
  vec2 pole(){
    float tilt=1.0+1.777*smoothstep(1.87,5.317,u_outputRes.x/u_outputRes.y);
    return vec2(-0.119*inversesqrt(tilt),0.627);
  }
  float skyline(){ return 0.893; }
  float height(){ return 0.471-0.973*u_p.y; }
  float spread(){ return 0.937; }
  float brightness(){ return 0.657*u_p.x; }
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
    float t=skyTime();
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
    land+=vec3(0.237,1.0,0.651)*ice*spill*0.101;
    // Broad secondary scatter is driven by the small incandescent
    // windows, including the light already falling on the snow.
    float warmth=max(0.0,village.r-0.917*village.b)*smoothstep(0.027,0.151,village.g);
    vec3 haze=landscapeAt(q,17.13+pixel*941.0);
    float glow=max(0.0,haze.r-haze.b*0.917);
    vec3 wide=landscapeAt(q-vec2(0.0,0.0093),41.73+pixel*941.0);
    float bloom=max(0.0,wide.r-0.761*wide.b);
    float bounce=(1.0-clear)*ground*(0.641+0.417*u_p.z);
    land+=amber*(1.269*warmth+(0.991*glow+0.691*bloom)*bounce);
    vec3 c=land;
    if(clear>0.0){
      vec3 current=currentLight(q,t)*vec3(0.813,1.109,0.911);
      float east=bell((q.x-0.887)*3.417);
      float low=bell((q.y-0.851)*6.37);
      float arc=luma709(current);
      vec3 base=mix(vec3(0.0031,0.0061,0.023),blue*0.019,0.277);
      base+=mix(jade,snow,0.771)*0.051*low;
      base+=amber*(0.0073+0.033*east)*low;
      vec3 stars=photographStars(p,t,pixel,24.73,0.751)
                +photographStars(p+vec2(-0.19,0.31),t,pixel,54.71,0.437);
      float transmission=exp(-4.01*arc)*smoothstep(0.057,0.299,skyline()-q.y);
      c+=clear*(base+stars*transmission+current);
    }
    c+=u_pal[0]*0.291+vec3(0.00061,0.00091,0.00113);
    float y=luma709(c);
    float knee=0.143+0.557*smoothstep(0.263,1.011,y);
    return c*inversesqrt(1.0+pow(y/knee,2.0));
  }
`;

export const KIRK = auroraView(1, [
  [-.21,.677, .107,.489, .267,.31, .533,.371, .781,.581, .599,.517, .883,.269, 1.131,.063],
  [-.173,.714, .121,.641, .177,.571, .36,.639, .481,.697, .691,.623, .814,.469, 1.17,.367],
], CAMERA, SNOW, 'skyTime()');
