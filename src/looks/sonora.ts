// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { MOVING_AIR } from './house-lights.js';

// Distinct wind and altitude for cirrus and the thin bank of lower
// cloud that is already in shadow above the western range.
export const DUSK_SKY = LOCATION + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(fn);
    vec2 slope=turn(0.397)*p;
    vec2 wind=vec2(2.671,0.187);
    float front=carry(slope*vec2(4.1,11.7)+u_seed.zw,wind,0.291);
    float veil=carry(slope*vec2(5.41,22.1)+0.753*front+u_seed.xy,wind*1.331,0.771);
    float lace=carry(slope*vec2(11.13,79.21)+0.89*front+0.61*veil,wind*3.21,0.517);
    vec2 low=turn(0.091)*p*vec2(4.37,29.71)+u_seed.wz;
    float cloud=carry(low,vec2(-1.793,0.271),0.137);
    float fall=carry(low*2.137+0.911*cloud+u_seed.yw,vec2(-3.79,0.513),0.479);
    float detail=0.073+0.39*u_complexity;
    vec3 v=vec3(veil+0.631*front+detail*lace,cloud+0.637*fall,lace)*0.479;
    return 0.5+v*inversesqrt(1.0+4.0*v*v);
  }
`;

export const SONORA = LOCATION + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect);
    float narrow=1.0-smoothstep(0.531,1.661,aspect);
    float halfView=0.5*aspect/(gate*aperture);
    float aim=clamp(0.897-0.513*halfView,halfView,1.0-halfView);
    vec2 center=vec2(aim,0.951-(0.5-u_p.x)/aperture);
    vec2 q=filmGate(fn,aperture,center);
    vec3 plate=landscapeAt(q,941.0*filmPixel()/aperture);
    float density=luma709(plate);
    float sky=smoothstep(0.006,0.047,density);
    float height=0.951-q.y;
    float twilight=u_p.y;
    vec3 ink=gel(u_pal[1]),rose=gel(u_pal[2]),honey=gel(u_pal[3]);
    vec3 blue=mix(vec3(0.153,0.279,0.617),ink,0.523);
    vec3 red=mix(vec3(1.0,0.243,0.153),rose,0.39);
    vec3 gold=mix(vec3(1.0,0.429,0.147),honey,0.211);
    vec3 air=texture(u_lightField,q).rgb-0.5;
    float high=clamp(0.281+1.417*air.r,0.0,1.0);
    float low=clamp(0.299+1.267*air.g,0.0,1.0);
    float east=mix(0.041,0.587,narrow);
    float distanceSun=length(metres(q-vec2(east,0.971)));
    float scatter=exp(-3.17*distanceSun);
    float light=twilight*exp(-abs(height)*5.19);
    float glow=light*(0.437+0.87*scatter);
    float orange=smoothstep(-0.21,0.47,plate.r-plate.b);
    vec3 dusk=mix(blue,red,orange);
    vec3 c=plate*(0.271+0.453*orange)*twilight;
    c+=dusk*(0.067+0.073*glow)*density;
    float clear=exp(-0.831*u_p.z*low*bell(height/0.177));
    c*=clear*(1.0-0.393*u_p.z*high);
    vec3 ice=mix(blue,red,0.17+0.611*light);
    float strand=high*high*exp2(2.17*air.b);
    c+=ice*u_p.z*(0.173+0.219*glow)*strand*sky;
    c+=red*0.047*low*u_p.z*light*sky;
    c+=gold*glow*sky*clear*(0.0117+0.311*scatter);
    c+=u_pal[0]*0.319+vec3(0.00073,0.00093,0.0017);
    // A raised foreground may extend below the sensor. The near scrub
    // falls to black long before a repeated pixel column could appear.
    c*=1.0-0.721*smoothstep(0.977,1.011,q.y);
    float edge=length((fn-0.5)*vec2(0.713,1.0));
    float knee=0.123+0.537*smoothstep(0.217,0.499,edge);
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
