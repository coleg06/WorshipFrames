// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';

// A grazing view over the night side of a sphere. The same surface normal
// drives the cloud projection, ocean glint and the illuminated terminator.
export const ORBITAL_DAWN = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 move=orbit(u_theta*max(u_wind,u_osc))*reach();
    float aspect=u_resolution.x/u_resolution.y;
    float radius=u_p.y;
    float roll=u_p.x+0.031*sin(t+u_seed.z);
    vec2 q=turn(roll)*p+vec2(0.0,radius+0.083)+0.031*move;
    float angle=asin(clamp(u_p.z*min(2.0,aspect)/radius,-0.83,0.83));
    vec2 axis=vec2(sin(angle),cos(angle));
    float sunVisibility=sin(t+u_seed.w);
    vec2 sun=(radius+0.0163+0.017*sunVisibility)*axis;
    vec2 ray=q-sun;
    float d=length(ray);
    float height=length(q)-radius;
    float aa=0.76/u_resolution.y;
    vec3 ocean=gel(u_pal[1]),aqua=gel(u_pal[2]),fire=gel(u_pal[3]);
    vec3 white=mix(fire,vec3(1.0),0.74);
    vec2 sky=turn(0.024*cos(t))*p+0.009*move;
    float gas=billow(sky*vec2(1.87,4.37)+u_seed.xz);
    vec3 c=u_pal[0]+ocean*(0.014+0.056*bell((sky.y-0.206+0.31*sky.x+0.19*gas)*11.2))*exp2(2.6*gas);
    c+=stars(sky,19.6,0.72,t,0.58+0.19*u_complexity,0.47,white);
    c+=stars(sky*1.23,10.2,5.34,t,0.43,0.78,aqua);
    c+=aqua*exp(-9.68*abs(height))*(0.041+0.33*exp(-4.2*d));
    float surface=1.0-smoothstep(-aa,aa,height);
    if(height<aa){
      vec2 xy=q/radius;
      vec3 normal=vec3(xy,sqrt(max(0.0,1.0-dot(xy,xy))));
      vec3 light=normalize(vec3(axis*0.55,-1.0));
      float diffuse=clamp(dot(normal,light),0.0,1.0);
      float water=pow(max(0.0,dot(normal,normalize(light+vec3(0,0,1)))),123.0);
      vec2 coord=vec2(atan(normal.x,normal.y),normal.z)*radius;
      coord+=u_seed.xy+0.038*move;
      float front=stream(coord*vec2(4.4,6.1),vec2(1.24,0.39),drift()+0.18);
      float cirrus=billow(coord*vec2(13.28,28.7)+2.3*front+0.19*move);
      float weather=billow(coord*vec2(49.12,51.4)+2.1*cirrus+0.16*move);
      float clouds=smoothstep(-0.05,0.58,front+0.46*cirrus+0.24*weather);
      float glimmer=exp(-4.27*d);
      vec3 land=ocean*(0.021+0.14*diffuse);
      land+=aqua*(0.064+0.64*glimmer)*diffuse;
      float specular=clamp(0.63+0.41*cirrus+0.67*weather,0.02,1.41);
      land+=fire*water*specular*(1.0-clouds);
      land+=mix(ocean,white,0.19+0.78*glimmer)*clouds*(0.071+1.73*diffuse)*(0.71+0.46*cirrus);
      land*=0.38+0.61*smoothstep(0.0,0.23,diffuse+glimmer*0.17);
      c=mix(c,u_pal[0]+land,surface);
    }
    // Resolve the atmosphere wider than a pixel, even in a small thumbnail.
    float halo=bell(height/(0.0059+aa))+0.44*bell(height/0.023);
    float edge=0.089+1.57*exp(-4.67*d);
    c+=aqua*halo*edge;
    c+=fire*edge*(0.36*exp(-12.6*d)+0.36*bell(height/(0.00152+aa)));
    float horizon=0.41+0.59*smoothstep(-0.014,0.017,height);
    float orbitLight=0.73+0.27*sunVisibility;
    c+=fire*u_p.w*horizon*orbitLight*(0.132*exp(-3.7*d)+1.37*exp(-31.4*d));
    c+=white*starburst(ray,0.257,roll+0.037)*orbitLight*u_p.w;
    c+=white*3.82*spot(ray*82.4)*horizon*u_p.w;
    // In a tall crop the bright limb spans most of the frame. Stop
    // down the atmosphere slightly while preserving the small solar core.
    float aperture=mix(0.84,1.0,smoothstep(0.58,1.48,aspect));
    return aperture*exposeLight(balanceGel(c,aqua,fn),fn)+c*0.082*smoothstep(1.63,3.71,luma709(c));
  }
`;
