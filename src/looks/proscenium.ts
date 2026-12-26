// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';

const STAGE = LIGHT_MOTION + glsl`
  float curtainHeight() {
    return clamp(1672.0*u_outputRes.y/u_outputRes.x,459.0,940.0);
  }
  vec2 prosceniumGate(vec2 fn) {
    float a=u_outputRes.x/u_outputRes.y;
    float h=curtainHeight();
    // Follow the footlights on a shallow stage. On very wide walls
    // include the black masking legs beside the red velour.
    float wing=1.0-smoothstep(0.71,1.34,a);
    float top=0.931*(940.0-h);
    vec2 origin=vec2(836.0+wing*(836.0-h*a*0.5),top+h*0.5);
    return origin+h*vec2(a,-1.0)*(fn-0.5);
  }
`;

// Two soft front specials illuminate the folds at different angles.
export const FOOTLIGHTS = STAGE + RADIANCE + MOVING_AIR + glsl`
  float special(vec3 eye,vec3 focus,vec3 point,vec3 normal,float aperture) {
    vec3 ray=point-eye;
    vec3 axis=normalize(focus-eye);
    float along=max(0.1,dot(axis,ray));
    float radial=length(ray-along*axis)/(along*aperture);
    float edge=0.691*bell(radial)+0.309*bell(0.49*radial);
    float falloff=3.17/(0.79+dot(ray,ray));
    return edge*falloff*max(0.0,dot(normal,normalize(-ray)));
  }
  float pile(vec2 p) {
    float red=textureLod(u_material,p/vec2(1672,941),3.91).r;
    return red/(0.081+red);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=prosceniumGate(fn);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.13));
    vec2 q=(p-vec2(836,866))/940.0;
    float x=q.x;
    float y=abs(q.y);
    float wing=1.0-smoothstep(0.71,1.67,u_outputRes.x/u_outputRes.y);
    float phase=0.571+0.137*u_seed.y;
    float sweep=0.119*swingAt(phase,t,travel)+0.071*swingAt(phase+1.271,2.0*t,travel);
    // The image of a ridge sits closer to the camera than the
    // trough beside it. Use the local pile to tip its diffuse normal.
    vec2 hem=vec2(p.x,866.0-940.0*y);
    float height=pile(hem);
    float turnOfCloth=pile(hem-vec2(13,0))-pile(hem+vec2(13,0));
    vec3 normal=normalize(vec3(1.87*turnOfCloth,0.073,1.0));
    vec3 point=vec3(x,y,0.063*height);
    float pan=swingAt(1.13+phase,t,travel);
    float reply=swingAt(2.137,2.0*t,travel);
    float width=0.093+1.419*u_p.z;
    float rise=u_p.x+0.741*sweep-0.071*wing;
    float bow=u_p.y-0.711;
    vec3 westAim=vec3(mix(-0.243-0.437*bow,0.411,wing)+0.247*pan,rise,0);
    vec3 eastAim=vec3(0.311+0.339*bow+0.173*reply,0.183+0.429*rise-0.133*pan,0);
    float first=special(vec3(-1.01,0.97,1.393),westAim,point,normal,width);
    float second=special(vec3(0.91,0.23,1.417),eastAim,point,normal,1.27*width);
    float key=0.823*first*(0.713+0.261*reply)+1.271*second*u_p.w*(0.813-0.37*sweep);
    float side=0.581+0.231*swingAt(4.291,t,travel);
    float lamp=0.213+0.419*swingAt(0.937,2.0*t,travel);
    vec2 left=vec2(x+side,y-0.711+lamp*0.271);
    vec2 right=vec2(x-0.91+side*0.419,y-0.291-lamp*0.319);
    float west=spot(left*vec2(3.51,1.811));
    float east=spot(right*vec2(4.11,1.737));
    float eddy=carry(vec2(q.x,0.913-y)*vec2(2.17,3.71)+u_seed.xz,vec2(1.137,-2.39),0.31);
    return vec3(key,0.769*west+(0.861-0.329*wing)*east,0.5+0.341*eddy);
  }
`;

export const PROSCENIUM = STILL_LIFE + STAGE + FINE_DUST + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=prosceniumGate(fn);
    float pixel=curtainHeight()*filmPixel();
    vec2 q=(p-vec2(836,866))/940.0;
    float outside=abs(p.x-836.0)-836.0;
    float opening=1.0-smoothstep(-19.0,-3.0,outside);
    vec3 cloth=negativeAt(p,pixel);
    if(opening<1.0) {
      vec2 side=p-vec2(sign(p.x-836.0)*737.0,0);
      vec3 curtain=negativeAt(side,pixel);
      float value=0.097*curtain.r*exp(-max(outside,0.0)/259.0);
      cloth=mix(vec3(0.63,0.39,0.51)*value,cloth,opening);
    }
    vec3 lights=textureLod(u_lightField,fn,0.0).rgb;
    float floorMask=smoothstep(862.0-pixel,871.0+pixel,p.y);
    float braid=smoothstep(0.0013,0.024,cloth.g-cloth.b)*(1.0-floorMask)*opening;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float cue=0.5+0.449*swingAt(0.931+0.11*u_seed.y,2.0*t,travel);
    float fill=0.287+0.27*cue+0.189*lights.z;
    float veil=0.329+0.713*lights.z;
    vec3 key=mix(vec3(1,0.739,0.337),gel(u_pal[3]),0.227);
    vec3 foot=mix(vec3(1,0.193,0.061),gel(u_pal[2]),0.239);
    vec3 cool=mix(vec3(0.091,0.189,0.911),gel(u_pal[1]),0.331);
    float up=bell((q.y+0.131)/(0.241+0.091*cue));
    float side=0.5+0.5*smoothstep(0.47,0.83,abs(q.x));
    float lip=up*side*(0.49+0.81*lights.g);
    // The nap at each ridge catches directional light at a grazing
    // angle. The warm braid responds like polished metal instead.
    float ridge=textureLod(u_material,p/vec2(1672,941),4.81).r;
    float nap=clamp((cloth.r-ridge)/(ridge+0.017),0.0,1.0);
    float gleam=0.63+0.331*nap;
    float visible=smoothstep(0.001,0.091,cloth.r);
    float shadow=mix(0.397,1.0,sqrt(visible));
    vec3 silk=cloth+0.171*cloth.r*(0.71*cool+0.213*key);
    vec3 beam=key*(lights.r*3.713)+foot*(lip*1.591)+cool*(lights.g*5.91);
    vec3 lit=silk*(fill+beam*shadow)+0.111*cloth.r*beam*gleam;
    lit+=key*gleam*lights.r*lights.r*cloth.r*0.617;
    vec3 gold=cloth*(0.71+key*(1.37+2.73*lights.g+0.79*cue));
    vec3 stage=cloth*(vec3(0.431)+1.21*beam+key*lip);
    vec3 c=mix(mix(lit,gold,braid),stage,floorMask);
    float path=(lights.r+lights.g)*(1.0-floorMask);
    c+=veil*(0.0037*beam*shadow+0.0019*cool);
    c+=fineDust(q*1.637,t,pixel/217.0)*path*key*0.097;
    return c/(1.0+1.297*luma709(c)+0.361*peak3(c));
  }
`;
