// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { MOVING_AIR } from './house-lights.js';
import { ORBITAL_LENS } from './orbital-optics.js';

const SUN = glsl`
  float solarRadius(float aspect) {
    return u_p.x*mix(0.551,1.0,smoothstep(0.57,1.37,aspect));
  }
  vec2 solarPoint(vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    float wide=smoothstep(0.57,1.37,aspect);
    float radius=solarRadius(aspect);
    vec2 center=mix(vec2(0.473,0.681),vec2(0.221,0.509),wide);
    center.x=max(center.x,1.17*radius/aspect);
    return (fn-center)*vec2(aspect,1.0)/radius;
  }
`;

// Follow the two active regions in the source. Hot knots climb the
// western leg and return along the eastern one. The position along each
// field line is a transport coordinate, never a visible wire or arc.
export const SOLAR_FIELD = RADIANCE + MOVING_AIR + SUN + glsl`
  float activeRegion(vec2 q,vec2 site,float w,float lead) {
    vec2 delta=q-site;
    float along=dot(vec2(-site.y,site.x),delta);
    float altitude=length(q)-1.0;
    altitude=0.5*(altitude+sqrt(altitude*altitude+0.00013));
    vec2 local=vec2(along,altitude*0.793)/w;
    float angle=atan(local.x,local.y);
    float shell=length(local);
    vec2 arc=vec2(1.751*angle,3.73*shell)+u_seed.yw;
    float plasma=carry(arc,vec2(4.771,0.387),lead);
    float strand=carry(arc*vec2(1.413+u_complexity,2.379+1.59*u_complexity)+0.31*plasma,vec2(8.319,0.13),lead+0.31);
    return (plasma+(0.163+0.813*u_complexity)*strand)*(1.0-smoothstep(1.23,2.27,shell));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=solarPoint(fn);
    float r=length(q);
    vec2 n=q/max(0.0001,r);
    // Convection cells follow the local foreshortening toward the limb.
    vec2 cells=q*(1.0+0.241*r*r);
    float granules=carry(cells*(11.91+21.47*u_complexity)+u_seed.zw,vec2(1.371,0.517),0.137);
    float plasma=0.0;
    if(r>0.791) {
      plasma=activeRegion(q,vec2(-0.419,0.908),0.173,0.317);
      plasma+=activeRegion(q,vec2(-0.723,0.691),0.127,0.791);
    }
    vec2 stream=n+max(0.0,r-1.0)*0.117*vec2(-n.y,n.x)*n.x;
    vec2 lane=stream*(7.37+1.171*r)+u_seed.xy;
    float fan=carry(lane,1.179*n,0.471);
    float ion=carry(stream*66.31+fan+7.71*q+u_seed.yz,4.91*n,0.671);
    vec3 v=vec3(fan+(0.053+0.513*u_complexity)*ion,granules,plasma)*0.537;
    return 0.5+v*inversesqrt(1.0+4.0*v*v);
  }
`;

export const SOLAR_CROWN = ORBITAL_LENS + SUN + glsl`
  // Inside the limb the plate measures radiance. Outside it measures
  // the luminous filaments, with small bright knots suspended over a
  // faint radial outflow. Integrate the light across a pixel footprint.
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=solarPoint(fn);
    float r=length(q);
    float h=r-1.0;
    float radius=solarRadius(u_outputRes.x/u_outputRes.y);
    float pixel=447.9*filmPixel()/radius;
    vec3 field=texture(u_lightField,fn).rgb-0.5;
    float fan=field.r;
    float cell=field.g;
    float knot=field.b;
    vec2 direction=q/max(0.0001,r);
    float belt=exp2(13.71*(dot(direction,vec2(-0.519,0.855))-1.0));
    float outer=smoothstep(-0.013,0.059,h);
    float rise=1.0+(u_p.y-0.39)*1.713;
    float plasmaHeight=max(0.0,h);
    float stretch=1.0+belt*(rise-1.0+0.171*knot);
    vec2 source=q-direction*max(0.0,h)*(1.0-1.0/stretch);
    vec2 uvSun=vec2(611.1,635.7)+source*vec2(448.1,-447.3);
    vec3 plate=negativeAt(uvSun,pixel);
    vec3 coarse=negativeAt(uvSun,pixel+16.3);
    vec3 ash=gel(u_pal[1]),amber=gel(u_pal[2]),fire=gel(u_pal[3]);
    vec3 rust=mix(vec3(1.0,0.071,0.013),ash,0.139);
    vec3 gold=mix(vec3(1.0,0.283,0.036),amber,0.347);
    vec3 white=mix(vec3(1.0,0.69,0.331),fire,0.337);
    float limb=bell(h/0.053);
    float val=u_p.w;
    float haze=exp(-abs(h)*radius/u_p.z);
    float surge=exp2(2.71*knot+0.91*fan);
    float spicules=exp2(1.731*fan+1.13*cell);
    float hot=exp2((0.23+1.0*u_complexity)*cell+0.169*limb*fan);
    float convection=(0.891+0.73*val)*hot;
    float strength=mix(convection,surge*1.373,outer);
    float spatial=mix(coarse.r,plate.r,0.539+0.461*smoothstep(0.0,0.637,u_complexity));
    float body=spatial*strength;
    vec3 c=mix(rust,gold,smoothstep(0.027,0.791,body))*body*1.133;
    c+=white*plate.g*strength*1.517;
    c+=gold*val*(0.197*coarse.r+0.029*limb)*spicules;
    c+=mix(gold,white,0.339)*val*0.473*limb*plate.r;
    float wind=exp2((0.391+1.13*u_complexity)*fan+0.797*belt);
    c+=rust*(0.0093+0.101*val)*wind*haze*smoothstep(-0.259,0.053,h);
    c+=gold*belt*outer*0.079*surge*exp(-13.17*plasmaHeight);
    c+=rust*0.0041+ash*0.0027+0.33*u_pal[0]+vec3(0.0007,0.0008,0.0013);
    const float knee=0.771;
    return c*inversesqrt(vec3(1.0)+pow(c/(knee*vec3(2.39,1.19,1.0)),vec3(2.0)));
  }
`;
