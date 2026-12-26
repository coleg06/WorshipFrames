// SPDX-License-Identifier: Apache-2.0
import { CHAPEL_IRIS } from './brass.js';
import { RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

// Focus at the front of a sheer curtain. Small moving glints on
// its folds catch different parts of a long, out-of-focus flame.
// Resolve their angular size through the same pupil as the rail.
export const CANDLELIGHT_VEIL = RADIANCE + CHAPEL_IRIS + glsl`
  vec3 emitters(vec2 p,vec2 chief,float depth,float t,float rate,float aa,
                vec3 gold,vec3 cream,float density,float bend,float travel) {
    float focal=abs(depth-0.637);
    float freq=mix(2.031,49.37,depth*depth);
    float k=depth*39.51;
    vec2 offset=u_seed.zx+vec2(k,0.731*k);
    float breathe=sin(t+0.87*k);
    mat2 grid=turn(-0.31+1.631*depth);
    vec2 q=grid*p*freq+offset;
    vec2 tangent=normalize(grid*vec2(1.0,0.391-0.41*p.x));
    vec2 first=floor(q-0.5);
    float pixel=aa*freq;
    vec3 total=vec3(0);
    // A centre can leave its cell midpoint by at most 0.38, and
    // light goes to zero by 0.59. The four closest sites therefore
    // cover the whole pupil even when its halo crosses a grid line.
    for(int i=0;i<4;i++) {
      vec2 id=first+vec2(float(i%2),float(i/2));
      vec2 h=hash22(id+19.17+u_seed.zw);
      vec2 a=hash22(id.yx+7.51*k+u_seed.xy);
      float phase=TAU*a.y+1.79*k;
      float e=sin(rate*t+phase+0.39*breathe);
      float glow=sin(floor(rate*1.17+1.0+4.0*h.y)*t+13.17*h.x+0.73*e);
      float life=smoothstep(0.87,1.07,h.x+(0.43+0.39*density)*u_p.x+0.21*u_complexity);
      float size=0.029+0.173*focal+0.063*h.y*h.y;
      float radius=(0.673+0.41*a.x+0.147*e)*size*(0.537+0.589*u_p.y);
      float width=length(vec2(radius,0.659*pixel));
      // Each speck crosses a fold, fades at its far edge, and is
      // replaced while completely dark. The offset at time zero is
      // independent of the distance it travels over a short take.
      float rise=fract(a.y+u_phase*rate);
      float visible=smoothstep(0.0,0.19,min(rise,1.0-rise));
      vec2 current=tangent*(rise-a.y)+0.074*vec2(-tangent.y,tangent.x)*(e-sin(phase+0.39*sin(0.87*k)));
      vec2 center=0.5+(a-0.5)*0.399+current*(0.149*travel*u_p.z);
      vec2 delta=q-id-center;
      float radius2=dot(delta,delta);
      if(radius2>=0.3481 || life<=0.0) continue;
      vec2 v=delta/max(0.001,width);
      float d=dot(v,v);
      float blur=0.033+u_p.y*(0.214+focal*0.391);
      vec3 point=aperture(v,chief,0.57*pixel/width,blur);
      float edge=1.0-smoothstep(0.101,0.3481,radius2);
      float amount=radius*radius/(width*width);
      float fire=(0.621+0.31*glow+0.107*e)*(0.127+2.77*h.y*h.y*h.y);
      float reflectLight=0.167+0.833*smoothstep(-0.361,1.0,sin(phase+bend*3.719+0.43*glow));
      float pin=exp(-d*(3.71-1.57*u_p.y))*(1.671-0.529*u_p.y);
      float spark=smoothstep(0.63,0.973,glow)*smoothstep(0.79,0.91,h.y);
      // A six-bladed iris gives each small, sharply focused
      // reflection the same faint diffraction pattern.
      // Undo both plane and grid rotations before orienting the lens.
      vec2 w=turn(-0.12-0.147*depth)*transpose(grid)*v;
      float star=spot(w*vec2(0.493,2.89));
      w=turn(1.0472)*w;
      star+=spot(w*vec2(0.493,2.89));
      w=turn(1.0472)*w;
      star+=spot(w*vec2(0.493,2.89));
      pin+=spark*star*0.361*(1.0-smoothstep(0.104,0.373,focal));
      vec3 amber=mix(gold,cream,a.x*a.x);
      total+=life*visible*edge*amount*amber*fire*(0.019+1.497*density)*reflectLight*(point+pin);
    }
    return total;
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float t=u_theta;
    float rate=max(1.0,u_osc);
    float aa=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 diagonal=turn(-0.423)*vec2(p.x*(1.0-0.511*smoothstep(1.91,5.31,aspect)),p.y);
    float span=u_loopSec*u_speed/rate;
    float travel=1.0-exp(-0.129*span);
    // Air changes pressure along the folds. The two axes peak at
    // different times, so all five layers do not surge at the join.
    float angle=t*rate+0.137*(1.0-cos(t));
    vec2 wind=vec2(sin(angle),cos(angle)-1.0)*u_p.z*travel;
    vec2 seed=u_seed.xy;
    float flow=brush(diagonal*vec2(1.07,1.37)+seed+wind*0.47);
    float fold=diagonal.y+0.109*flow+0.271*diagonal.x*diagonal.x-0.023*wind.x;
    float crease=brush(vec2(2.173*diagonal.x+wind.x,fold*13.11)+seed);
    float bright=bell((fold+0.417+0.01*crease)/0.141);
    float thin=bell((fold+0.438-0.015*crease)/0.057);
    float ridge=bell((fold-0.393-0.013*crease)/0.217);
    float lamp=bell((diagonal.x+0.421-0.137*wind.y)/0.473);
    float fall=bell((diagonal.x-0.693+0.131*wind.x)/0.597);
    float low=bright*(0.263+0.731*lamp);
    float high=ridge*(0.139+1.081*fall);
    float fringe=thin*(0.21+0.791*lamp);
    float exposure=exp2(0.473*flow+0.729*crease);
    float density=min(1.0,(low+high+0.311*fringe)*exposure);
    vec3 back=mix(vec3(0.034,0.037,0.237),gel(u_pal[1]),0.184);
    vec3 amber=mix(vec3(0.471,0.611,1.0),vec3(1.0,0.187,0.019),smoothstep(0.015,0.871,u_p.w));
    vec3 gold=mix(amber,gel(u_pal[2]),0.39);
    vec3 pearl=mix(vec3(1.0,0.861,0.579),gel(u_pal[3]),0.429);
    vec3 plum=mix(vec3(0.194,0.039,0.339),gel(u_pal[1]),0.263);
    vec3 c=u_pal[0]*0.297+back*(0.007+0.014*exp2(2.13*flow));
    c+=plum*exp2(1.199*crease)*(0.007+0.019*lamp+0.036*high);
    c+=gold*exposure*(0.091*low+0.077*high+0.071*fringe);
    c+=pearl*exposure*(0.013*low+0.067*high)*smoothstep(0.07,0.639,crease);
    vec2 chief=(fn-0.5)*1.73;
    vec3 bloom=vec3(0);
    for(int i=0;i<5;i++){
      float depth=0.083+0.213*float(i);
      vec2 plane=turn(0.147*depth)*p;
      plane.y+=flow*(0.021+0.023*depth);
      bloom+=emitters(plane,chief,depth,t,rate,aa,gold,pearl,density,fold+0.091*crease,travel);
    }
    c+=bloom;
    float knee=0.157+0.73*density+0.41*smoothstep(0.24,0.47,abs(fn.y-0.5));
    float y=luma709(c);
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
