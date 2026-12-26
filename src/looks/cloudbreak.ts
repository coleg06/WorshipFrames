// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { SHALLOWS } from './shallows.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

const ATLANTIC = LOCATION + glsl`
  const vec2 opening=vec2(1323.0/1672.0,618.0/941.0);
  const float horizon=874.0/941.0;
  vec4 seaFrame() {
    float aspect=u_outputRes.x/u_outputRes.y;
    float aperture=coverage(aspect);
    // Give the sun headroom even on a wide wall. The sea continues
    // below the bottom of the negative, entirely from ray intersections.
    float height=(0.177+u_p.z)*clamp((0.91-aperture*(horizon-opening.y))/0.377,0.073,1.0);
    float width=aspect/(gate*aperture);
    float left=clamp(opening.x-0.727*width,0.0,max(0.0,1.0-width));
    return vec4(left,horizon+height/aperture,width,1.0/aperture);
  }
  vec4 cloudFrame(vec4 view) {
    float edge=min(view.y-view.w,2.0*horizon-view.y-0.233);
    return vec4(view.x-0.077,edge,view.z+0.154,horizon-edge+0.017);
  }
`;

// Low scud, distant rain and wind combed through a thin spray of mist.
export const CLOUD_SHADOWS = ATLANTIC + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 rect=cloudFrame(seaFrame());
    vec2 p=metres(rect.xy+fn*rect.zw-opening);
    vec2 wind=vec2(1.837,-0.189);
    float rain=carry(p*vec2(2.73,7.13)+u_seed.xy,wind,0.183);
    float scud=carry(p*vec2(7.23,21.39)+u_seed.zw+rain*0.51,wind*1.87,0.597);
    float streak=carry(p*vec2(18.31,9.19)+u_seed.xw+scud*0.317,wind*2.87,0.391);
    return clamp(0.5+vec3(streak,rain,scud)*0.537,0.0,1.0);
  }
`;

export const SUNBREAK = ATLANTIC + SHALLOWS + LIGHT_MOTION + glsl`
  // The luminous aperture is only a slit between two shelves of
  // cloud. Its nearer lip blocks most of the nearly vertical light.
  // Evaluate in angular space at the final pixel, including reflected
  // rays. Filtering near the opening accounts for the finite solar disk.
  float transmission(vec2 p,float r) {
    float t=lightPhase();
    float travel=lightTravel(0.743);
    float draft=swingAt(0.691,t,travel);
    float b=swingAt(3.371,t,travel);
    float a=atan(p.x,max(0.006,p.y));
    float sector=bell((a+0.781+0.137*b)/0.379)+0.471*bell((a-0.173-0.119*draft)/0.317);
    float gap=a*u_p.y*0.271;
    float shadow=brush(vec2(gap+0.719*draft,0.317*b)+u_seed.zx);
    float veil=brush(vec2(gap*2.319+1.237*draft+0.361*shadow,0.691*b)+u_seed.yw);
    float split=brush(vec2(gap*5.913+2.391*draft+0.173*veil,1.173*b)+u_seed.zw);
    float distance=r/(0.0037+1.319*opticalPixel());
    float detail=smoothstep(8.0,51.0,distance);
    float mask=0.539+0.493*shadow+detail*(0.213*veil+0.114*split);
    return sector*smoothstep(-0.13,1.31,mask);
  }
  vec3 weather(vec2 q,vec4 rect,float size,vec3 grey,vec3 straw,vec3 sunlight) {
    vec2 p=metres(q-opening);
    vec3 mist=textureLod(u_lightField,(q-rect.xy)/rect.zw,0.0).rgb;
    float humidity=mist.g+0.531*mist.b-0.7655;
    float rain=exp2(1.77*humidity);
    float r=length(p);
    float lobe=exp(-4.391*r);
    float veil=1.0-smoothstep(0.113,0.611,r);
    float beam=smoothstep(-0.017,0.093,p.y-0.057*abs(p.x));
    float fog=exp(-9.11*abs(q.y-horizon));
    float sun=u_p.x;
    q.y=min(q.y,horizon-(0.737+size*0.51)/941.0);
    vec3 plate=landscapeAt(q,size);
    float warmth=smoothstep(0.0017,0.374,plate.r-plate.b);
    vec3 tint=mix(grey,straw,warmth);
    vec3 c=mix(plate,tint*luma709(plate)*1.23,0.411);
    c*=mix(0.411,0.627,warmth)*exp2(1.117*humidity);
    c+=grey*(0.0091+0.017*fog)*rain;
    c+=straw*(0.0173+0.161*veil)*lobe*sun;
    // Damp air scatters forward. The thin bright edge of the gap
    // occludes the lamp, even where the source image has clipped.
    float window=smoothstep(0.14,0.73,plate.g);
    c+=sunlight*sun*bell(r/0.049)*(0.053+2.17*window);
    float shafts=transmission(p,r)*beam;
    float dust=exp2(1.97*(mist.r-0.5)+1.49*humidity);
    float air=0.193+dust*0.973;
    c+=mix(straw,sunlight,0.53)*sun*shafts*exp(-2.171*r)*air;
    return c;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 view=seaFrame();
    vec4 rect=cloudFrame(view);
    vec2 q=view.xy+view.zw*vec2(fn.x,-fn.y);
    float size=941.0*filmPixel()*view.w;
    vec3 grey=mix(vec3(0.127,0.519,0.919),gel(u_pal[1]),0.123);
    vec3 straw=mix(vec3(1.0,0.457,0.127),gel(u_pal[2]),0.343);
    vec3 sunlight=mix(vec3(1.0,0.791,0.439),gel(u_pal[3]),0.419);
    vec3 c;
    if(q.y<horizon) {
      c=weather(q,rect,size,grey,straw,sunlight);
    } else {
      MirrorRay ray=poolRay(q,horizon,0.077,9.13,1.811,0.771,0.357,1.437,true);
      vec2 hit=vec2(ray.hit.x,min(ray.hit.y,horizon-0.0027));
      float blur=size+1.0+ray.rough*(1.73+abs(ray.foam)*2.13);
      vec3 sky=weather(hit,rect,blur,grey,straw,sunlight);
      float wake=exp2(0.577*ray.foam);
      float chop=0.073+0.371*ray.fresnel;
      c=sky*chop*wake+grey*(0.0039+0.0089*wake);
      // The small bright aperture can be narrower than a wavelet.
      // Also integrate the unresolved solar glitter in its footprint.
      float broad=bell((hit.x-opening.x)/0.061);
      float hot=spot(metres(hit-opening)/vec2(0.031,0.087));
      c+=sunlight*u_p.x*wake*(broad*0.024+hot*0.417);
    }
    c+=0.119*u_pal[0]+vec3(0.00097,0.0013,0.0021);
    float y=luma709(c);
    float knee=0.143+0.631*smoothstep(0.281,1.297,y);
    return c*inversesqrt(1.0+pow(y/knee,2.0));
  }
`;
