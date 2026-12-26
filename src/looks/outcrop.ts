// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { NIGHT_GATE, NIGHT_LENS, nightAir } from './watchstar.js';

const FRAMING = glsl`
  vec2 viewCenter(vec2 size) {
    return vec2(241.0,641.0)+vec2(0.231,-0.161)*size;
  }
`;

export const JUNIPER_AIR = nightAir(FRAMING);
export const JUNIPER_TRACKS = FRAMING + NIGHT_GATE + NIGHT_LENS + glsl`
  // A long exposure gathers light along the daily circles of the
  // celestial sphere. Work in angular coordinates so the paths project
  // as conics through the lens, including when the pole is off centre.
  vec3 streaks(vec2 sky,float footprint,float pitch,float layer,vec3 starlight,vec3 copper) {
    float band=sky.x*pitch+layer;
    float index=floor(band);
    vec2 a=hash22(vec2(index+layer,u_seed.x));
    vec2 b=hash22(vec2(u_seed.y+layer,index));
    float width=0.00037+0.00041*pow(a.x,4.0);
    float sigma=sqrt(width*width+0.43*footprint*footprint);
    float dr=fract(band)-0.5+0.581*(b.x-0.5);
    float dist=dr/(pitch*sigma);
    float line=bell(dist)*width/sigma;
    line*=1.0-smoothstep(0.41,0.5,abs(dr-0.581*(b.x-0.5)));
    // Stars rotate at one angular speed. Each exposure has its own
    // shutter. The longest arc, travel and antialiasing footprint fit
    // entirely inside a sector even at maximum speed and trail length.
    float n=2.0+floor(2.0*a.x);
    float sector=sky.y*n/TAU+b.y;
    float slot=mod(floor(sector),n);
    vec2 seed=hash22(vec2(index+u_seed.z,slot+layer+u_seed.w));
    float start=fract(a.y+seed.y+0.311*seed.x);
    float age=fract(max(1.0,u_wind)*u_phase+start);
    float weight=smoothstep(0.0,0.201,min(age,1.0-age));
    float motion=(age-start)*lightTravel(1.0)*0.21;
    float x=(fract(sector)-0.5+0.191*(seed.y-0.5))*TAU/n-motion;
    float lengthRad=u_p.y*(0.673+0.143*a.x);
    float glare=0.013+0.417*pow(seed.x,7.13);
    float radius=max(sin(sky.x),0.013);
    float aa=min(0.061,(sigma+0.00037)/radius);
    float head=x-0.5*lengthRad;
    float end=x+0.5*lengthRad;
    float tail=(1.0-smoothstep(-aa,aa,head))*smoothstep(-aa,aa,end);
    float tip=tail*bell(head/aa);
    float brightness=0.647+0.353*smoothstep(0.0,lengthRad,end);
    vec3 tint=mix(starlight,copper,pow(fract(b.y+0.671*seed.y),1.97));
    return tint*weight*glare*line*(brightness*tail+0.19*tip);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=max(1.0,aspect*941.0/1672.0);
    vec2 p=nightPoint(fn);
    vec3 scene=negativeAt(p,plateFootprint(scale));
    vec3 air=texture(u_lightField,fn).rgb-0.5;
    // Needle shadows take on the colour of the sky. Use their much
    // lower exposure as a second matte through the windblown canopy.
    float horizon=708.0-0.018*p.x;
    float sky=1.0-smoothstep(horizon-63.0,horizon+1.0,p.y);
    float limb=smoothstep(396.0,447.0,p.y)*(1.0-smoothstep(451.0,492.0,p.x));
    float g=sqrt(scene.g);
    float skyLevel=0.141+0.049*smoothstep(451.0,629.0,p.y);
    float blue=smoothstep(0.011,0.061,g-sqrt(scene.r));
    float silhouette=blue*smoothstep(skyLevel-0.023,skyLevel+0.009,g);
    sky*=mix(1.0,silhouette,limb);
    sky*=mix(1.0,smoothstep(0.133,0.177,g),smoothstep(613.0,665.0,p.y));
    vec3 indigo=gel(u_pal[1]),rust=gel(u_pal[2]),ivory=gel(u_pal[3]);
    vec3 cool=mix(vec3(0.431,0.641,1.0),indigo,0.537);
    vec3 earth=mix(vec3(1.0,0.457,0.165),rust,0.41);
    vec3 warm=mix(vec3(1.0,0.517,0.239),rust,0.27);
    vec3 ice=mix(vec3(0.379,0.653,1.0),ivory,0.31);
    float clump=bell((p.y-671.0)/133.0);
    float airglow=exp2(air.g*2.97);
    float wind=clamp(0.41+air.r*1.51+air.b*0.3,0.0,1.0);
    vec3 c=mix(scene,scene.r*earth,0.319*smoothstep(0.001,0.019,scene.r-scene.b));
    c*=1.91;
    c=mix(c,mix(scene,cool*luma709(scene),0.631)*1.371,sky);
    c+=sky*(cool*(0.0073+0.031*wind*wind)+ice*wind*0.0071);
    float fog=smoothstep(341.0,567.0,p.x)*clump;
    c+=warm*(0.0093+0.0117*airglow)*fog;
    c+=cool*(0.0031+0.0123*airglow)*bell((p.y-739.0)/76.0)*smoothstep(473.0,519.0,p.x);
    c+=u_pal[0]*0.457+vec3(0.0011,0.0013,0.0019);
    float knee=0.127+0.163*smoothstep(0.21,0.49,abs(fn.x-0.5));
    float y=luma709(c)/knee;
    c=c/sqrt(1.0+y*y);
    vec2 center=vec2(u_p.z*aspect*0.893,0.177);
    float focal=max(1.117,aspect*0.503);
    vec3 view=normalize(vec3(framePoint(fn),focal));
    vec3 pole=normalize(vec3(center,focal));
    vec3 east=normalize(cross(vec3(0,1,0),pole));
    vec2 v=vec2(dot(view,east),dot(view,cross(pole,east)));
    float radius=atan(length(v),dot(view,pole));
    float theta=atan(v.y,v.x+0.0000001);
    float pixel=opticalPixel()*view.z/focal;
    vec2 arc=vec2(radius,theta);
    vec3 light=vec3(0);
    for(int i=0;i<5;i++){
      float layer=float(i);
      float pitch=(113.73+47.97*layer)*(0.69+0.63*u_complexity);
      light+=streaks(arc,pixel,pitch,29.73+layer*3.431,ice,warm);
    }
    // Scattering suppresses the very low stars before they reach the mesas.
    float visibility=sky*exp(-wind*0.697)*smoothstep(0.0,0.013,radius);
    light*=visibility*2.61*u_p.x;
    return c+light/(vec3(1.0)+light);
  }
`;
