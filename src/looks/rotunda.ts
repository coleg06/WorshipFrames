// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';

// On the ceiling the circular aperture is foreshortened to an
// ellipse. Measure distances in radii, independent of screen shape.
const ROTUNDA = STILL_LIFE + WINDOW_DYES + LIGHT_MOTION + glsl`
  const vec2 boss=vec2(997,294);
  vec2 ceiling(vec2 fn) {
    float ratio=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.61,1.09,ratio);
    vec2 frame=vec2(ratio,1.0);
    vec2 film=vec2(fn.x-0.5,0.5-fn.y);
    float wide=smoothstep(2.09,4.671,frame.x/frame.y);
    vec2 source=vec2(1672,941);
    float zoom=1.0+(0.617-0.339*wide-0.441*tall)*(u_p.y-0.7);
    // Along the length of the dome the camera looks slightly
    // farther from the axis, seeing a shallower ellipse.
    frame.y*=1.0+0.41*wide;
    frame.x*=1.0+0.207*tall;
    vec2 fit=source/frame;
    vec2 span=frame*min(fit.x,fit.y)/zoom;
    vec2 axis=vec2(0.113*(1.0-tall),-0.193)*(1.0-wide);
    vec2 pivot=clamp(boss-axis*span,0.5*span,source-0.5*span);
    return pivot+film*span;
  }
  vec2 vault(vec2 d) {
    return vec2(d.x+0.077*d.y,d.y+0.023*d.x)/vec2(267,146);
  }
  vec3 stratus() {
    float t=lightPhase(),seed=0.091*u_seed.z;
    float travel=lightTravel(1.0);
    float x=0.831*swingAt(seed,t,travel)+0.173*swingAt(0.8538,u_theta,travel);
    float y=0.77*swingAt(seed+1.8878,t,travel);
    return vec3(x,y,0.179+0.071*swingAt(seed+0.6578,t,min(1.0,travel)));
  }
  float opening(vec2 d,vec3 gap) {
    float u=d.x-0.367*d.y;
    float east=bell((u-gap.x)/gap.z);
    float west=bell((u+0.337-gap.y)/0.47);
    return 0.139+0.31*west+1.771*east+0.16*d.y*d.y;
  }
`;

export const OCULUS_AIR = ROTUNDA + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=ceiling(fn);
    vec2 q=vault(p-boss);
    float t=lightPhase(),travel=lightTravel(1.0);
    vec3 gap=stratus();
    vec2 sun=vec2(1661.0+101.0*swingAt(1.2008,t,travel),-897.0+39.0*swingAt(1.5708,u_theta,travel));
    vec2 path=sun-p;
    vec2 axis=vault(path);
    // Find the near and far intercepts of the viewing ray with the
    // cylinder of light coming through the roof. The cut stone lip
    // and leading interrupt the column before it reaches the nave.
    float a=max(0.001,dot(axis,axis));
    float b=dot(q,axis);
    float disc=b*b-a*(dot(q,q)-1.0);
    float root=sqrt(max(0.0,disc));
    float front=max(0.0,(-b-root)/a);
    float span=max(0.0,(-b+root)/a-front);
    vec3 sum=vec3(0);
    if(span>0.0) {
      float width=length(path)*span;
      for(int i=0;i<16;i++) {
        float h=front+(float(i)+0.5)*span/16.0;
        vec2 hit=q+h*axis;
        float depth=h*length(path);
        float side=1.0-length(hit);
        float shutter=smoothstep(0.003,0.113,side);
        float blur=2.03+0.043*width+0.019*depth;
        vec3 glass=textureLod(u_material,(p+path*h)/vec2(1672,941),log2(blur)).rgb;
        float pass=smoothstep(11.0,79.0,depth)*exp(-0.00183*depth);
        sum+=glass*(opening(hit,gap)*shutter*pass);
      }
      sum*=width/(16.0*197.0);
    }
    vec2 film=p*vec2(0.0041,0.0053)+u_seed.xz;
    float air=carry(film,vec2(-1.713,0.713),0.23);
    float roll=carry(film*3.17+air*0.661,vec2(-2.79,1.183),0.39);
    float angle=path.x/max(19.0,-path.y);
    float detail=brush(vec2(69.7*angle,u_seed.y+0.37*travel*sin(t)));
    float density=exp2(0.97*air+0.391*roll+0.773*detail);
    vec3 mist=vec3(0.0031,0.0047,0.0071)*exp2(air+0.41*roll);
    return sqrt(clamp(sum*density+mist,0.0,1.0));
  }
`;

export const SANCTUARY_OCULUS = ROTUNDA + FINE_DUST + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=ceiling(fn);
    float span=max(length(dFdx(p)),length(dFdy(p)))*u_resolution.y;
    float pixel=span*filmPixel();
    vec2 q=vault(p-boss);
    float radius=length(q);
    vec3 plate=negativeAt(p,pixel);
    vec3 broad=negativeAt(p,23.31+pixel);
    float t=lightPhase();
    vec3 cool=gel(u_pal[1]),mid=gel(u_pal[2]),sun=gel(u_pal[3]);
    vec3 pearl=mix(vec3(0.963,0.919,1.0),sun,0.211);
    float mask=1.0-smoothstep(0.967,1.039,radius);
    float lamp=opening(q,stratus());
    vec3 jewel=mix(plate,stainedGlass(plate),0.511);
    float aperture=smoothstep(0.041,0.217,plate.b)*mask;
    vec3 stone=roomLight(plate,0.193)*(0.397+0.51*cool+0.49*lamp);
    float reflection=bell((radius-1.197)/0.211);
    stone+=pearl*plate*reflection*lamp*(0.037+1.77*u_p.z);
    vec3 window=jewel*(0.317+1.417*lamp)*u_p.x;
    vec3 c=mix(stone,window,aperture);
    vec3 field=texture(u_lightField,fn).rgb;
    vec3 ray=mix(field*field,stainedGlass(field*field),0.597);
    ray=mix(ray,pearl*luma709(ray),0.221);
    float shaft=(0.103+1.171*u_p.z)*u_p.x;
    // Keep the iron ribs visible against the sky through
    // the shorter path of illuminated air inside the ring.
    c+=ray*shaft*(1.0-0.519*mask);
    c+=mid*u_p.x*(0.037+0.169*lamp)*luma709(broad);
    c+=u_pal[0]*0.391;
    float dust=dustAt(p/941.0,t+0.317*cos(u_theta),span*opticalPixel()/941.0,u_p.w);
    c+=pearl*dust*u_p.w*(0.053+7.13*peak3(ray)*shaft);
    float top=smoothstep(0.724,0.921,fn.y);
    float side=smoothstep(0.19,0.51,abs(fn.x-0.5));
    float knee=0.137+0.577*top+0.113*side;
    float y=luma709(c)/knee;
    vec3 diffuse=c/mix(1.0+y,sqrt(1.0+y*y),0.481);
    float reflectionPin=max(0.0,luma709(plate)-luma709(broad));
    return diffuse+pearl*aperture*reflectionPin*lamp*0.397*u_p.z;
  }
`;
