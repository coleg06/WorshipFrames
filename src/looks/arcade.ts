// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { WINDOW_DYES } from './window-dyes.js';
import { MOVING_AIR } from './house-lights.js';

// Five hand-set bays. A wide wall sees additional lights beyond
// the timber dividers. Adjacent panels receive different colours
// and incident angles from the same moving sky.
export const ARCADE = STILL_LIFE + WINDOW_DYES + MOVING_AIR + glsl`
  vec3 glassAt(vec2 p,float pixel) {
    vec3 image=negativeAt(p,pixel);
    // Widen the lead into the glass without scaling the drawing.
    // Use the darkest neighbouring sample only where it is metal.
    float radius=0.71+4.91*clamp((u_p.y-0.85)/0.18,0.0,1.0);
    vec2 d=vec2(radius,0.0);
    float coat=max(1.0,0.713*pixel);
    float thin=min(peak3(negativeAt(p+d,coat)),peak3(negativeAt(p-d,coat)));
    float tall=min(peak3(negativeAt(p+d.yx,coat)),peak3(negativeAt(p-d.yx,coat)));
    float opacity=1.0-smoothstep(0.0047,0.023,min(thin,tall));
    return image*(1.0-0.873*opacity);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.87,4.717,aspect);
    float span=(671.0-119.0*wide)*u_p.x/3.4*(0.93+0.14*u_complexity);
    float height=clamp(439.0-91.0*wide,0.5*span,min(941.0-0.5*span,131.0+0.5*span));
    vec2 q=vec2(832.0,height)+span*framePoint(fn)*vec2(1,-1);
    float x=mod(q.x,1672.0);
    float bay=floor(q.x/1672.0);
    float distance=min(x,1672.0-x);
    float wing=abs(bay);
    float room=min(141.0-height+0.5*span,941.0-height-0.5*span);
    vec2 p=vec2(x,q.y+wing*min(room,0.039*abs(q.x-836.0)));
    float pixel=span*filmPixel();
    float t=u_theta*max(1.0,u_osc);
    vec3 pane=glassAt(p,pixel);
    vec3 broad=negativeAt(p,0.719*pixel+17.91);
    float crown=smoothstep(0.073,0.471,min(pane.r,pane.g))*
                smoothstep(-0.031,0.251,pane.r-pane.b);
    float tide=0.41*sin(t+1.91)+0.37*cos(u_theta-0.73);
    float circle=mod(p.x+1.0,333.0)-166.5;
    float n=length(vec2(circle,p.y-461.0));
    float ruby=1.0-smoothstep(39.0,57.0,n);
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),honey=gel(u_pal[3]);
    vec3 glass=stainedGlass(pane);
    float stone=0.377+0.393*sin(2.39*bay+0.0037*p.x);
    glass=mix(glass,vec3(luma709(glass)),0.113+0.413*stone*wing);
    vec3 foil=mix(vec3(1.0,0.633,0.293),honey,0.531);
    glass=mix(glass,foil*luma709(pane),0.573*crown);
    glass=mix(glass,warm*luma709(pane)*3.41,0.573*ruby);
    vec2 a=vec2(q.x*0.00217,q.y*0.00393);
    float light=carry(a+u_seed.xy,vec2(1.973,-0.779),0.317);
    float wind=carry(2.31*a+0.49*light+u_seed.wz,vec2(3.137,0.493),0.127);
    float castX=q.x-0.317*q.y-753.0-887.0*sin(t-0.91);
    float path=bell(castX/287.0)+0.91*bell((castX+1211.0)/413.0);
    float sky=exp2(1.713*light+0.831*wind);
    float key=(0.181+1.41*path)*sky*(1.0-0.39*wing);
    vec3 field=glass*(0.931-0.513*crown);
    // A ring of hammered amber sits proud of each ruby glass cabochon.
    float angle=dot(vec2(circle,p.y-461.0),vec2(cos(t-0.317),sin(t)));
    float glint=bell((angle-31.0-27.0*tide)/17.31)*bell((n-67.0)/26.0);
    float relief=max(0.0,luma709(pane)-0.79*luma709(broad));
    float bevel=bell((p.y+0.19*q.x-471.0-391.0*tide)/113.0);
    vec3 silver=mix(vec3(1,0.933,0.823),foil,crown);
    vec3 c=field*key+silver*relief*(0.371*bevel+1.67*glint)*key;
    c+=stainedGlass(broad)*0.079*key;
    float aa=span*opticalPixel();
    float bar=1.0-smoothstep(13.0-aa,13.0+aa,distance);
    vec3 timber=vec3(0.0027,0.0017,0.0013)+foil*(0.031*bell((distance-9.0)/1.53))*key;
    c=mix(c,timber,bar);
    c+=cool*0.00213+u_pal[0]*0.27;
    float edge=smoothstep(0.173,0.471,abs(fn.x-0.5));
    float top=smoothstep(0.591,0.973,fn.y);
    float knee=0.113+0.151*edge+0.171*top;
    float y=luma709(c)/knee;
    return c/mix(1.0+y,sqrt(1.0+y*y),0.371);
  }
`;
