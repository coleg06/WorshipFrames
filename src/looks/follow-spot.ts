// SPDX-License-Identifier: Apache-2.0
import { CHAPEL_IRIS } from './brass.js';
import { STILL_LIFE } from './still-life.js';
import { glsl } from './shared.js';

// From the stage, looking up toward a single follow-spot. Coordinates
// on the image plane are in frame heights, with the lamp at z = 1.
// Integrate scatter at different distances from the stage camera. Each
// depth has its own pupil, current of air and incidence on the light.
export const SPOTLIGHT_MOTES = STILL_LIFE + CHAPEL_IRIS + glsl`
  vec3 flecks(vec2 plane,vec2 chief,float aa,float z,float k,float n,float span,float air) {
    float lead=fract(0.157+0.381966*k);
    float clock=u_phase*n+lead;
    float age=fract(clock);
    float pass=mod(floor(clock),n);
    float alive=smoothstep(0.0,0.171,min(age,1.0-age));
    vec2 velocity=vec2(0.713*sin(1.891*k+0.057*u_seed.z),-1.0+0.119*k);
    vec2 current=velocity*(age-lead)*span*0.193;
    float freq=2.371+21.73*z*z;
    vec2 offset=u_seed.wy+vec2(4.713*k,11.13*k)+vec2(27.31,31.79)*pass;
    vec2 q=turn(k*1.73)*(plane-current)*freq+offset;
    vec2 id=floor(q);
    vec2 h=hash22(id+u_seed.xy);
    vec2 a=hash22(id.yx+11.31*k+u_seed.zw);
    float life=alive*smoothstep(0.749-0.267*u_complexity,0.987,h.y);
    if(life<=0.0) return vec3(0);
    float t=u_theta*n+TAU*a.x;
    vec2 drift=vec2(sin(t+0.931*air),cos(t+0.727*h.x));
    vec2 center=vec2(0.5)+(a-0.5)*0.397+drift*0.0871;
    vec2 v=fract(q)-center;
    // The maximum centre offset is 0.286 per axis. Terminate
    // the pupil at 0.21 so no grain vanishes at a cell boundary.
    float d=dot(v,v);
    if(d>=0.0441) return vec3(0);
    float focus=abs(z-0.673+0.073*sin(t+3.11*h.x));
    float r=u_p.z*(0.0173+0.041*h.x*h.x+0.217*focus*focus);
    float pixel=aa*freq;
    float radius=length(vec2(r,0.673*pixel));
    float energy=r*r/(radius*radius);
    vec2 glass=turn(-1.73*k)*v/radius;
    vec3 body=aperture(glass,chief,pixel*0.333/radius,0.093+0.417*focus);
    float crisp=bell(focus/0.179);
    body+=vec3(0.931,0.793,0.53)*spot(glass*1.41)*crisp*0.77;
    float fade=1.0-smoothstep(0.0189,0.0441,d);
    float glint=0.577+0.423*sin(t+TAU*h.x+0.251*air);
    return body*(energy*fade*life*(0.31+0.773*glint)*(0.361+1.109*crisp+0.491*h.x));
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float phone=1.0-smoothstep(0.613,1.437,aspect);
    float wide=smoothstep(1.81,4.713,aspect);
    float zoom=1.013+0.193*wide;
    vec2 p=camera(fn,vec2(0.187+0.11*phone,0.807+0.041*phone-0.031*wide),vec2(327,227),zoom);
    float aa=detailFootprint(zoom);
    vec3 stage=negativeAt(p,plateFootprint(zoom));
    vec2 offset=p-vec2(327,227);
    vec2 film=(p-vec2(836.0,470.5))/941.0;
    vec3 lamp=vec3(-509.0/941.0,-243.5/941.0,1.0);
    vec3 haze=(texture(u_lightField,fn).rgb-0.5)*2.56;
    float air=0.93*haze.x+0.61*haze.y+0.417*haze.z;
    float n=max(1.0,u_wind);
    float span=u_loopSec*u_speed/(20.0*n);
    float t=u_theta*n;
    float bearing=0.573+0.057*sin(t+0.13*u_seed.x)+0.041*cos(u_theta)+0.227*phone;
    vec3 axis=normalize(vec3(1.071*cos(bearing),1.071*sin(bearing),-0.583));
    float dimmer=0.931+0.119*cos(t+0.3*u_seed.y)+0.057*sin(t*2.0+0.17*u_seed.w);
    vec3 honey=mix(vec3(1.0,0.429,0.093),gel(u_pal[2]),0.161);
    vec3 white=mix(vec3(1.0,0.863,0.577),gel(u_pal[3]),0.237);
    vec3 peacock=mix(vec3(0.017,0.239,0.381),gel(u_pal[1]),0.061);
    vec3 c=roomLight(stage,0.169)*(0.711+0.61*dimmer*u_p.x);
    float lampMask=spot(offset/vec2(79.0,83.0));
    c+=white*lampMask*(0.143+0.849*stage.r)*dimmer*u_p.x;
    c+=honey*dimmer*u_p.x*(0.219*spot(offset/143.0)+0.037*spot(offset/293.0));
    float bounce=spot((film-vec2(0.613,0.43))*vec2(1.491,2.247));
    c+=peacock*(0.007+0.053*bounce)*exp2(0.79*air);
    float scatter=0.0;
    vec3 dust=vec3(0.0);
    for(int i=0;i<10;i++){
      float k=float(i);
      float z=0.173+0.0871*k;
      vec3 r=vec3(film*z,z)-lamp;
      float run=dot(r,axis);
      if(run<=0.0) continue;
      float radius=0.049+run*0.147;
      vec3 crossRay=r-axis*run;
      float distance2=dot(crossRay,crossRay)/(radius*radius);
      float falloff=smoothstep(0.0,0.073,run)/(1.0+3.33*run*run);
      float beam=(0.731*exp(-distance2*1.13)+0.27*(1.0-smoothstep(0.137,1.27,distance2)))*falloff;
      scatter+=beam;
      float shaft=beam+0.041*falloff*exp(-0.577*distance2);
      vec3 tint=mix(honey,white,0.19+0.671*z);
      float energy=shaft*(0.71+2.397*u_p.x);
      dust+=tint*energy*flecks(film,film,aa/941.0,z,k,n,span,air);
    }
    // Even a foreground speck must be seen past the projecting
    // metal bezel before it can catch the unshaded beam.
    float forward=dot(film-lamp.xy,normalize(axis.xy));
    dust*=smoothstep(0.021,0.119,forward);
    float mist=exp2(1.347*air);
    c+=mix(honey,white,0.217)*scatter*dimmer*u_p.x*(0.071+0.111*mist);
    c+=dust*u_p.y*dimmer*3.73;
    float y=luma709(c);
    float knee=0.111+0.297*smoothstep(0.672,0.927,fn.y)+1.513*lampMask;
    knee+=0.43*min(1.0,luma709(dust));
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
