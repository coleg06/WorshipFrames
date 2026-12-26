// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { FINE_DUST } from './still-life.js';
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

const WEST_WALL = RADIANCE + glsl`
  vec2 westWall(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.59,1.49,aspect);
    float wide=smoothstep(1.83,4.117,aspect);
    vec2 center=vec2(0.243+0.061*portrait-0.107*wide,0.717+0.083*portrait);
    return (fn-center)*vec2(aspect,1.0)/(1.0+0.129*max(aspect-1.87,0.0)-0.313*portrait);
  }
`;

// The moving silhouette of a tree is cast on the wall by a distant
// source. Each bough carries a number of finer, faster-moving sprays.
export const CLOISTER_GARDEN = WEST_WALL + glsl`
  float crown(vec2 p,float t,float mass,float wind) {
    vec2 sway=turn(0.67*p.y+mass)*orbit(t)*vec2(1.0,0.57);
    vec2 leaf=turn(mass-0.53*p.x)*vec2(sin(t*3.0),cos(t*2.0)-1.0);
    p+=wind*(0.21*sway+0.063*leaf);
    float branch=brush(p*vec2(1.13,1.79)+u_seed.xz+mass);
    vec2 spray=p*vec2(3.17,3.93)-wind*0.53*leaf;
    float leaves=brush(turn(0.93)*spray+u_seed.zy);
    vec2 tip=spray*vec2(2.47,1.93)+vec2(1.59*leaves,0.83*branch);
    float body=brush(turn(-0.41)*tip+0.171*wind*sway);
    return smoothstep(-0.231,0.513,0.87*branch+0.55*leaves+0.347*body);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=westWall(fn);
    float n=max(1.0,u_osc);
    float wind=1.0-exp(-0.077*u_loopSec*u_speed/n);
    float t=u_theta*n;
    float bow=crown(turn(0.317)*p*3.319,t+0.43*sin(u_theta),1.733,wind);
    float veil=crown(turn(-0.791)*p*2.37,t+0.21*(cos(u_theta)-1.0),11.19,wind);
    float cloud=stream(p*1.913+u_seed.xw,vec2(-1.797,-0.637)*wind,u_phase*n);
    return vec3(bow,veil,clamp(0.5+cloud*0.57,0.0,1.0));
  }
`;

export const LANCET_SHADOWS = WEST_WALL + FILM_PIXEL + FINE_DUST + glsl`
  // Arch and twin lights. The central small round opening is above
  // the cusps. The iron saddle bars are thin relative to the tracery.
  float ogive(vec2 p,float r) {
    return length(vec2(abs(p.x)+r*0.683,max(p.y,0.0)))-1.683*r;
  }
  float aperture(vec2 p,float w) {
    float arch=ogive(p,w);
    vec2 pair=vec2(abs(p.x)-0.531*w,p.y+w*0.071);
    float lights=ogive(pair,0.419*w);
    float oculus=length(p-vec2(0.0,0.753*w))-w*0.271;
    float mask=max(arch,min(lights,oculus));
    float pitch=1.719*w;
    float bar=abs(mod(p.y+1.539*w,pitch)-0.5*pitch);
    float rail=min(0.043*w-bar,0.291*w-p.y);
    return max(max(mask,rail),-p.y-0.539);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=vec2(textureSize(u_material,0));
    float aspect=u_resolution.x/u_resolution.y;
    float fit=aspect*size.y/size.x;
    vec2 crop=min(vec2(1.0),vec2(fit,1.0/fit))*vec2(0.979,-0.979);
    vec2 wall=(fn-0.5)*crop+0.5;
    float pixel=opticalPixel();
    float aa=max(1.0,filmPixel()*abs(crop.y)*size.y);
    vec3 rock=textureLod(u_material,wall,log2(aa)).rgb;
    vec2 p=westWall(fn),q=p;
    float age=u_theta*max(1.0,u_osc);
    vec3 canopy=texture(u_lightField,fn).rgb;
    float sun=0.581+0.773*canopy.z;
    // Oblique projection of three lancets on the opposite wall.
    q.x+=u_p.z*p.y;
    q.y+=0.317*p.x;
    float spacing=0.111+2.031*u_p.y;
    float bay=clamp(floor(q.x/spacing+0.5),-1.0,1.0);
    vec2 window=vec2(q.x-bay*spacing,q.y+0.053*abs(bay));
    float relief=luma709(rock)-0.531;
    window+=vec2(0.003,-0.006)*relief;
    float soft=0.0047+0.0091*smoothstep(-0.3,0.83,q.x)+pixel;
    float field=aperture(window,u_p.y);
    float mask=1.0-smoothstep(-soft,soft,field);
    float bounce=exp(-14.31*abs(field));
    float gather=spot((q-vec2(-0.037,0.019))*vec2(1.713,1.731));
    float leaves=(1.0-0.783*canopy.x)*(1.0-0.539*canopy.y);
    float key=(0.173+0.827*gather)*sun*u_p.x;
    vec3 gold=mix(vec3(1.0,0.537,0.217),gel(u_pal[2]),0.137);
    vec3 silk=mix(vec3(1.0,0.857,0.591),gel(u_pal[3]),0.15);
    vec3 shade=mix(vec3(0.113,0.31,0.591),gel(u_pal[1]),0.31);
    vec3 albedo=max(vec3(0.0),rock*1.47-0.231);
    float ambient=0.027+0.073*gather+0.031*canopy.z+0.027*fn.y;
    vec3 c=albedo*shade*ambient;
    float glass=0.633+0.369*canopy.x+0.091*brush(window*vec2(23.91,19.47)+u_seed.yx);
    float beam=key*leaves*(1.691*glass*mask+0.143*bounce);
    c+=albedo*mix(gold,silk,0.23+0.73*beam)*beam;
    c+=gold*key*(0.043+0.083*leaves)*gather*(0.347+albedo);
    c+=shade*0.007;
    float dust=fineDust(p,age+0.3*sin(u_theta),pixel);
    c+=silk*dust*(0.013+0.763*beam);
    float y=luma709(c);
    // Compression follows the projected sunlight, preserving texture
    // on the shaded wall and more headroom in the tops of the arches.
    float head=smoothstep(-0.513,0.147,q.y);
    float knee=0.143+0.149*gather*head+0.457*smoothstep(0.709,0.913,fn.y);
    return c/(1.0+y/knee);
  }
`;
