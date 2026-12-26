// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { NIGHT_GATE, NIGHT_LENS, nightAir } from './watchstar.js';

// An aperture looking over the snow. The canopy is a silhouette, not
// a second layer of stars. Key it on the local blue excess of the sky.
const FRAMING = glsl`
  vec2 viewCenter(vec2 size) {
    return vec2(151.0,779.0)+vec2(0.327,-0.317)*size;
  }
`;

export const SNOW_AIR = nightAir(FRAMING);
export const SNOW_FIELD = FRAMING + NIGHT_GATE + NIGHT_LENS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=max(1.0,aspect*941.0/1672.0);
    vec2 p=nightPoint(fn);
    float pixel=plateFootprint(scale);
    vec3 scene=negativeAt(p,pixel);
    vec3 air=texture(u_lightField,fn).rgb-0.5;
    vec3 cobalt=gel(u_pal[1]),azure=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 blue=mix(vec3(0.471,0.679,1.21),cobalt,0.439);
    vec3 ice=mix(vec3(0.769,0.909,1.0),azure,0.439);
    float key=smoothstep(0.027,0.139,sqrt(scene.b)-sqrt(scene.r));
    float edge=smoothstep(291.0,329.0,p.y)*(1.0-smoothstep(376.0,427.0,p.x));
    float branches=mix(1.0,key,edge);
    float sky=(1.0-smoothstep(694.0,769.0,p.y))*branches;
    float bank=819.0+28.0*smoothstep(117.0,1621.0,p.x)-41.0*(1.0-smoothstep(0.0,316.0,p.x));
    float snow=smoothstep(bank-19.0,bank+14.0,p.y)*smoothstep(0.011,0.051,luma709(scene));
    float veil=clamp(0.31+air.r*1.37+air.b*0.41,0.0,1.0);
    float transmission=exp(-veil*0.873);
    float frost=bell((p.y-757.0)/65.0);
    vec3 c=mix(scene,blue*luma709(scene),0.237+0.213*sky);
    float moon=exp2(air.g*3.17+air.b*0.59);
    // Wind drives a low mist along the distant tree line. A passing
    // cloud dims the reflected moonlight and keeps highlights in relief.
    c*=1.051+0.43*snow*transmission+0.27*snow*moon;
    c+=ice*frost*branches*(0.0073+0.0123*moon);
    float height=1.0-smoothstep(131.0,731.0,p.y);
    vec2 view=skyPosition(fn);
    float t=lightPhase();
    float density=u_p.x*(0.47+u_complexity);
    vec3 tint=mix(white,vec3(1.0,0.937,0.859),0.57);
    vec3 stars=nightStars(view,15.13,13.11,0.519*density,t,tint)*1.73;
    stars+=nightStars(view,35.71,8.79,0.473*density,t,tint);
    stars+=nightStars(view,71.9,54.11,0.327*density,t,ice)*0.31;
    float gain=u_p.y*2.43;
    // Track the clear part of the sky above the distant pines.
    vec2 size=fieldSize();
    vec2 anchor=nightPoint(vec2(0.5));
    vec2 center=vec2(0.5)+(vec2(1276.0,238.0)-anchor)*vec2(1.0,-1.0)/size;
    center=clamp(center,vec2(0.657,0.677),vec2(0.773,0.813));
    vec2 d=(fn-center)*vec2(aspect,1.0);
    float polar=spot(d*4.59);
    c+=sky*(blue*(0.0049+0.027*veil*veil)+ice*(0.0037+0.013*height)*veil);
    c+=sky*ice*polar*gain*(0.013+0.013*veil);
    c+=0.437*u_pal[0]+vec3(0.00093,0.0013,0.0023);
    float knee=0.137+0.149*smoothstep(0.21,0.49,abs(fn.x-0.5))+0.221*snow;
    float y=luma709(c)/knee;
    c=c/sqrt(1.0+y*y);
    float front=max(0.0,0.37+texture(u_lightField,center).r-0.5);
    vec3 beacon=guidingStar(d,0.573*gain,exp(-1.49*front),0.47,0.11,ice,0.547+0.187*smoothstep(0.713,3.21,aspect));
    vec3 light=beacon+stars*transmission*gain*smoothstep(0.0,481.0,753.0-p.y);
    return c+sky*light/(vec3(1.0)+light);
  }
`;
