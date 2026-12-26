// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { glsl } from './shared.js';

// Wind shear spreads falling ice crystals into long tails. A pair of
// layers at different heights cross the sunset independently. The
// colour of the distant cirrus is metered against the clear blue sky.
export const CIRRUS_HORIZON_SOURCE = LOCATION + glsl`
  float streaks(vec2 p,float speed,float f,float offset) {
    // Each altitude changes air masses at a different time. Measure
    // both displacements from their own starting positions, so a speed
    // edit never moves the first frame.
    vec2 origin=fract(vec2(offset,offset+0.5));
    vec2 age=fract(origin+cycle())-origin;
    vec2 index=mod(floor(origin+cycle()),max(1.0,u_wind));
    float fade=0.5-0.5*cos(TAU*(cycle()+offset));
    vec2 weight=normalize(vec2(fade,1.0-fade));
    float duration=u_loopSec*u_speed/(20.0*max(1.0,u_wind));
    vec2 advection=vec2(6.519,0.611)*speed*duration*0.915;
    vec2 lane=p*vec2(4.113,32.11)*f+vec2(7.39,1.71)*offset;
    float eddy=airAt(p*vec2(2.43,6.11)*f+offset,1.03*speed);
    lane.y+=1.511*eddy+0.481*sin(lane.x+offset);
    float ice=dot(weight,vec2(billow(lane-age.x*advection+vec2(37,19)+index.x*vec2(13,11)),
                              billow(lane-age.y*advection+index.y*vec2(7,23))));
    float knot=airAt(p*vec2(2.73,8.31)+0.141*ice,speed);
    return smoothstep(-0.17,0.73,ice+0.61*knot+0.31*eddy);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float width=coverage(aspect);
    float view=width*1.067;
    float lift=(u_p.x-0.76)*4.31;
    float frame=clamp(0.514+0.037*lift+0.431*(1.0-1.0/width),0.5/view,1.0-0.5/view);
    float origin=0.397+0.103*min(1.0,aspect/gate);
    vec2 q=filmGate(fn,view,vec2(origin,frame));
    vec2 p=metres(q);
    float pixel=filmPixel()/view;
    vec3 plate=landscapeAt(q,941.0*pixel);
    float t=TAU*cycle();
    float far=smoothstep(0.0,0.169,0.941-q.y);
    float cloud=smoothstep(-0.014,0.159,plate.r+0.11*plate.b-0.83*plate.g)*far;
    // Trace each filament back towards the same low vanishing point.
    vec2 axis=vec2(p.x+0.39,0.867-p.y);
    float distance=length(axis);
    float angle=atan(axis.y,axis.x);
    vec2 air=vec2(log(0.36+distance),angle);
    float bank=0.263+0.137*p.x+0.127*lift;
    float height=angle-bank;
    float dispersion=u_p.y*(0.793+0.829*air.x);
    float sheet=bell(height/dispersion);
    float fibres=streaks(air,1.17,0.89,0.11);
    float fall=streaks(air+vec2(0.17,0.099),0.713,1.729,0.371);
    // Across the streaks a faster, finer front catches the light lower in
    // the sky. Each layer is optically thin, with its own velocity.
    float tail=bell((height+0.164+0.039*airAt(air*4.31,1.71))/(0.531*dispersion+0.021));
    float spindrift=streaks(air+0.57,1.71,1.29,0.218);
    float filaments=(sheet*(0.817*fibres+0.421*fall)+tail*spindrift*0.87)*(0.743+0.613*u_complexity);
    float gust=airAt(air*vec2(4.39,8.11),1.713);
    float shadow=airAt(air*vec2(2.74,4.73)+0.631*gust,1.193);
    float late=0.5+0.5*cos(t-1.17+0.47*p.x+0.117*u_seed.y);
    float aperture=0.213+0.277*late;
    float sun=exp2(0.847*shadow+0.53*gust);
    vec3 rim=mix(vec3(1.0,0.394,0.191),gel(u_pal[2]),0.203);
    vec3 blue=mix(vec3(0.143,0.306,0.99),gel(u_pal[1]),0.217);
    vec3 high=mix(vec3(1.0,0.841,0.781),gel(u_pal[3]),0.243);
    vec3 color=skylight(plate,0.179)*(0.257+0.089*late);
    color*=vec3(0.819,0.857,1.061);
    color*=1.0+cloud*(aperture*sun-0.369+0.179*gust);
    // Extinction at the foot of the jet stream, ice-lit edges higher up.
    float depth=(0.051+0.137*u_p.z)*filaments*far;
    vec3 ice=mix(rim,high,smoothstep(-0.096,0.186,height));
    color+=ice*depth*sun*(0.571+0.27*late);
    color+=cloud*rim*pow(max(0.0,plate.r),1.53)*u_p.z*0.297*sun;
    color+=blue*far*0.021*exp2(0.731*gust);
    float basin=bell((q.y-0.898+0.017*shadow)*27.43);
    color+=rim*basin*0.056*exp2(0.54*gust+0.37*shadow)*u_p.z;
    float edge=0.124+0.093*abs(fn.x-0.5);
    edge+=0.309*smoothstep(0.24,0.49,abs(fn.y-0.5));
    float light=luma709(color);
    float roll=edge+0.049*cloud*cloud;
    return color*roll*(1.0-exp(-1.04*light/roll))/max(light,0.00001);
  }
`;
