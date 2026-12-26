// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { NIGHT_GATE, NIGHT_LENS, nightAir } from './watchstar.js';

const FRAMING = glsl`
  vec2 viewCenter(vec2 size) {
    return vec2(1269.0,765.0)-vec2(0.147,0.311)*size;
  }
`;

export const HILLTOWN_AIR = nightAir(FRAMING);
export const HILLTOWN = FRAMING + NIGHT_GATE + NIGHT_LENS + glsl`
  // Smooth distance weights attach each oil lamp to its own stone
  // opening. Even the falloff on the surrounding walls is continuous.
  vec2 windowLight(vec2 p,vec2 source,float salt,float t,float span) {
    float w=spot((p-source)*vec2(0.041,0.057));
    float phase=TAU*hash22(u_seed.xy+salt).x;
    float power=0.411*swingAt(phase,t*3.0,span)+0.131*swingAt(salt,t*9.0,span);
    return w*vec2(power,1.0);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=max(1.0,aspect*941.0/1672.0);
    vec2 size=fieldSize();
    vec2 target=vec2(1269.0,765.0);
    vec2 p=nightPoint(fn);
    // Even a triple-wide crop retains the roofline below the star.
    float higher=0.041*smoothstep(1.87,4.31,aspect);
    vec2 star=vec2(0.5+(target.x-nightPoint(vec2(0.5)).x)/size.x,
      0.687+higher+(0.201-0.51*higher)*u_p.z);
    vec2 d=(fn-star)*vec2(aspect,1.0);
    float t=lightPhase();
    float span=min(1.0,lightTravel(1.0));
    float pixel=plateFootprint(scale);
    vec3 scene=negativeAt(p,pixel);
    vec3 air=texture(u_lightField,fn).rgb-0.5;
    vec3 over=texture(u_lightField,star).rgb-0.5;
    vec3 midnight=gel(u_pal[1]),bronze=gel(u_pal[2]),ivory=gel(u_pal[3]);
    vec3 cool=mix(vec3(0.357,0.583,1.31),midnight,0.51);
    vec3 warm=mix(vec3(1.0,0.441,0.113),bronze,0.393);
    float skyline=681.0+13.0*smoothstep(91.0,418.0,p.x)-13.0*smoothstep(918.0,1361.0,p.x);
    float sky=1.0-smoothstep(skyline-49.0,skyline+11.0,p.y);
    float horizon=bell((p.y-679.0)/102.0);
    float valley=bell((p.y-731.0)/63.0);
    float land=smoothstep(696.0,734.0,p.y);
    float lantern=land*smoothstep(0.0011,0.079,scene.r-scene.b);
    float flicker=1.0;
    if(lantern>0.0){
      vec2 fire=windowLight(p,vec2(1179,781),3.11,t,span)
        +windowLight(p,vec2(1246,746),7.23,t,span)
        +windowLight(p,vec2(1338,783),11.63,t,span)
        +windowLight(p,vec2(1363,775),29.11,t,span)
        +windowLight(p,vec2(1441,762),31.73,t,span);
      flicker=exp2(fire.x/(0.057+fire.y));
    }
    float rim=spot((p-target)*vec2(0.0031,0.0117));
    float town=negativeAt(p,pixel+24.0).r;
    vec3 rock=mix(scene,cool*luma709(scene),0.273)*1.37;
    vec3 lamp=mix(scene,scene.r*warm,0.467)*(1.29+1.17*flicker);
    vec3 c=mix(rock,lamp,lantern);
    c+=warm*rim*(0.187*town+0.0031)*exp2(air.g*1.13);
    float haze=exp2(air.g*4.37+air.b*0.79);
    c+=cool*valley*haze*0.0073*(1.0-rim*0.77);
    float veil=clamp(0.37+air.r*1.31+air.b*0.37,0.0,1.0);
    float transmission=exp(-veil*0.81);
    vec3 light=mix(ivory,vec3(1.0,0.907,0.791),0.377);
    float brightness=0.397+1.193*u_p.w;
    float clear=smoothstep(13.0,77.0,679.0-nightPoint(star).y);
    float seeing=clear*exp(-1.43*max(0.0,0.317+over.r+0.47*over.b));
    float frame=mix(0.743,1.0,smoothstep(0.56,1.7,aspect));
    float pool=spot(d*vec2(3.73,4.13)/frame)*brightness;
    float height=smoothstep(39.0,693.0,skyline-p.y);
    vec3 blue=mix(scene,cool*luma709(scene),0.51)*1.23;
    blue+=cool*(0.0019+0.0091*height)+mix(warm,ivory,0.153)*horizon*0.015*exp2(air.g*3.13);
    blue*=0.61+0.53*transmission;
    blue+=(cool*0.037+light*(0.113+0.051*u_p.y)*pool)*veil*veil;
    blue+=light*pool*(0.031+0.017*u_p.y);
    blue+=bronze*(0.0037+0.011*air.g)*smoothstep(0.33,0.71,p.y/941.0);
    vec2 point=skyPosition(fn);
    vec3 stars=nightStars(point,16.21,37.17,0.109+0.293*u_p.x,t,light);
    stars+=nightStars(point,39.7,4.33,0.047+0.47*u_p.x,t,mix(light,cool,0.11))*0.417;
    blue+=stars*transmission*smoothstep(53.0,491.0,skyline-p.y);
    c=mix(c,blue,sky);
    c+=0.397*u_pal[0]+vec3(0.00079,0.0011,0.0019);
    float shoulder=smoothstep(0.21,0.49,abs(fn.x-0.5));
    float knee=0.137+0.169*shoulder+0.327*lantern;
    float y=luma709(c)/knee;
    c=c/sqrt(1.0+y*y);
    vec3 beacon=guidingStar(d,brightness,seeing,u_p.x,u_p.y,light,frame);
    return c+sky*beacon/(vec3(1.0)+beacon);
  }
`;
