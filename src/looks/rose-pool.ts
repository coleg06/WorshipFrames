// SPDX-License-Identifier: Apache-2.0
import { RADIANCE } from './radiance.js';
import { WINDOW_DYES } from './window-dyes.js';
import { glsl } from './shared.js';

// Look down into a shallow dark reflecting pool beneath the west
// window. The same surface bends both the view of the glass and the
// transmitted sunlight converging on the stone below.
export const ROSE_POOL = RADIANCE + WINDOW_DYES + glsl`
  struct Ripples {
    vec3 normal;
    float irradiance;
  };
  Ripples surface(vec2 position,float pixel) {
    vec2 slope=vec2(0);
    vec3 curvature=vec3(0);
    float seconds=u_loopSec*u_speed;
    // Gravity and capillary waves obey a finite-depth dispersion
    // relation. Round each phase advance to whole turns for a loop.
    for(int i=0;i<19;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k,0.913*k)+u_seed.yz);
      float cycles=(0.713+0.287*k+0.123*k*k+0.31*h.y)/u_p.z;
      float wavenumber=TAU*cycles;
      float omega=sqrt(wavenumber*(9.81+0.000073*wavenumber*wavenumber)*tanh(wavenumber*0.137));
      float turns=max(1.0,floor(0.137*seconds*omega/TAU+0.5));
      // Stratify directions about the prevailing breeze. A pair of
      // perpendicular trains makes a regular lattice on the floor.
      float lane=fract(0.61803399*k+0.49)-0.5;
      float angle=1.697+2.491*lane+0.291*(h.x-0.5);
      vec2 direction=vec2(cos(angle),sin(angle));
      if(i%3==2)direction=-direction;
      // Reflected trains from the far end of the pool have a
      // cylindrical wavefront. Its direction varies across the shot.
      float path=dot(position,direction);
      if(i%3==2) {
        vec2 radius=position+(3.91+0.71*h.x)*direction;
        path=length(radius);
        direction=radius/max(0.001,path);
      }
      // A wave group drifts relative to the others. Advancing every
      // component in phase made the whole reflection surge at once.
      float swell=0.361*sin(u_theta+TAU*h.x+0.093*u_seed.z);
      float phase=TAU*h.y+path*wavenumber-u_theta*turns-swell;
      float resolved=1.0-smoothstep(0.171,0.497,pixel*cycles);
      float amp=resolved*(0.011+0.013*h.x)*(0.717+0.421*u_complexity)/(1.0+0.026*k*k);
      slope+=direction*amp*cos(phase);
      vec3 tensor=vec3(direction*direction,direction.x*direction.y);
      curvature-=tensor*amp*wavenumber*sin(phase);
    }
    vec3 n=normalize(vec3(-slope,1.0));
    // The two principal curvatures give the footprint of a refracted
    // pencil on the floor. A finite solar disk limits its peak flux.
    vec3 projection=vec3(1,1,0)-curvature*0.517;
    float area=abs(projection.x*projection.y-projection.z*projection.z);
    float blur=0.113+0.437*smoothstep(0.003,0.047,pixel);
    return Ripples(n,inversesqrt(blur*blur+area*area));
  }
  vec3 panes(vec2 q,float width) {
    float rim=1.0-smoothstep(0.969,1.051,length(q));
    vec2 uv=(vec2(626,621)+q*vec2(534,537))/1254.0;
    return stainedGlass(textureLod(u_material,uv,log2(max(1.0,width))).rgb)*rim;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 film=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float phone=1.0-smoothstep(0.583,1.421,aspect);
    float wide=smoothstep(1.917,4.91,aspect);
    vec3 eye=vec3(0,-1.33,0.609);
    vec3 forward=normalize(vec3(0,1.33,-0.609));
    vec3 up=vec3(0,-forward.z,forward.y);
    vec3 incident=normalize((1.93-0.237*phone)*forward+up*film.y+vec3(film.x,0,0));
    vec3 p=eye-incident*(eye.z/incident.z);
    float pixel=max(length(dFdx(p)),length(dFdy(p)));
    Ripples water=surface(p.xy,pixel);
    vec3 mirror=reflect(incident,water.normal);
    float v=clamp(dot(-incident,water.normal),0.0,1.0);
    float fresnel=0.021+0.979*pow(1.0-v,5.0);
    // Reflect into the vertical plane of the window. Its top appears
    // closest to the camera in the water and the bottom furthest away.
    float toWall=(5.719-p.y)/max(0.073,mirror.y);
    vec3 hit=p+mirror*toWall;
    vec2 center=vec2(mix(-1.591,0.097,phone)-2.497*wide,2.737);
    float radius=(2.071-0.731*phone+0.239*wide)*u_p.y;
    vec2 q=(hit.xz-center)*vec2(1,-1)/radius;
    float width=max(length(dFdx(q)),length(dFdy(q)))*534.0;
    float depth=1.0-smoothstep(0.193,1.317,abs(p.y-0.143));
    vec3 reflected=panes(q,0.87*width+1.27+5.13*(1.0-depth));
    vec3 scattered=panes(q,23.0+0.91*width);
    // View the submerged floor along the refracted camera direction.
    vec3 ray=refract(incident,water.normal,1.0/1.333);
    vec2 bed=p.xy-ray.xy*(0.137/ray.z);
    float n=max(1.0,u_osc);
    float travel=1.0-exp(-0.119*u_loopSec*u_speed/n);
    float cloud=stream(bed*0.931+u_seed.xw,vec2(1.913,-0.73)*travel,u_phase*n);
    float key=exp2(0.971*cloud)*u_p.x;
    vec3 blue=mix(vec3(0.093,0.181,0.351),gel(u_pal[1]),0.331);
    vec3 gold=mix(vec3(1.0,0.639,0.231),gel(u_pal[3]),0.587);
    vec3 cool=mix(vec3(0.17,0.473,0.91),gel(u_pal[1]),0.571);
    float rock=0.577+0.31*brush(bed*17.31)+0.193*grainField(bed,171.0);
    vec2 projection=turn(0.173)*(bed-vec2(0.193*center.x,0.117))*vec2(0.91,1.17)/u_p.y;
    vec3 glass=panes(projection,29.17);
    float disk=spot(projection*0.917);
    vec3 under=blue*0.009+0.017*glass;
    vec3 tint=mix(cool,gold,smoothstep(0.0,0.523,glass.r));
    float focus=max(0.0,water.irradiance-0.71);
    under+=(tint*0.013+glass*0.083)*focus*(0.241+0.81*disk);
    vec3 c=under*rock*(1.0-fresnel)*(0.21+1.79*u_p.w)*key;
    float path=smoothstep(0.0,0.17,mirror.y)*smoothstep(0.0,0.271,toWall);
    float high=peak3(reflected);
    vec3 flash=mix(gold,vec3(1),smoothstep(0.21,0.91,high));
    vec3 sun=reflected*mix(vec3(1),gel(u_pal[2]),0.231);
    sun+=scattered*(0.013+0.31*u_p.w);
    c+=sun*(4.37*fresnel+0.137*high)*path*key;
    c+=flash*pow(reflected.r,3.0)*key*path*0.691;
    // Broken reflections of a single pair of side lights. Each rail
    // contains pieces of the same glass behind horizontal saddle bars.
    float rail=hit.x-3.971;
    float strip=bell((abs(rail)-0.193)/0.097);
    float height=hit.z-2.491;
    float reveal=1.0-smoothstep(0.67,1.39,abs(height));
    float bar=1.0-bell((fract(height*1.31)-0.5)*9.137);
    vec2 inset=vec2(0.323+0.613*rail,0.51*height);
    vec3 side=panes(inset,17.17+0.71*width);
    c+=side*strip*bar*reveal*fresnel*key*0.57*path;
    c+=blue*(0.013+0.057*fresnel);
    float y=luma709(c);
    float edge=smoothstep(0.193,0.513,abs(fn.y-0.5));
    float knee=0.131+0.433*edge+0.177*smoothstep(0.097,0.471,high);
    return c/(1.0+y/knee);
  }
`;
