// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { telescope } from './star-map.js';

const FRAMING = glsl`
  vec2 viewCenter(vec2 size) { return vec2(836.0,470.5); }
`;

export const EMBER_GALAXY = telescope(FRAMING) + glsl`
  // Face-on emission map. The origin is the centroid of the nucleus,
  // slightly offset from the centre of the square photographic field.
  vec3 spiral(vec2 p,float px) {
    vec2 q=vec2(625.5,626.7)+vec2(571.0,-571.0)*p;
    float lod=log2(max(1.0,px));
    float edge=1.0-smoothstep(0.961,1.069,length(p));
    return textureLod(u_material,q/1254.0,lod).rgb*edge;
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float pano=smoothstep(1.93,5.19,aspect);
    float wide=smoothstep(0.53,1.691,aspect);
    float t=lightPhase();
    float travel=crossing();
    float cloud=u_p.z;
    vec2 base=baseline();
    vec2 center=vec2(0.509+0.171*wide+0.031*pano,0.249+0.093*wide+0.156*pano);
    float scale=min(1.0,aspect/1.273)*(1.0+0.493*pano);
    float radius=scale*(0.379+0.237*u_p.x)*(1.0+0.019*base.y);
    vec2 ray=(fn-center)*vec2(aspect,1.0)+0.00113*base*941.0/fieldSize().y;
    float angle=0.413-0.217*pano+0.013*base.y;
    float inclination=1.081+0.012*base.x;
    float cs=cos(inclination);
    float sn=sin(inclination);
    vec2 screen=turn(-angle)*ray/radius;
    vec2 face=vec2(screen.x,screen.y/cs);
    float r=length(face);
    vec3 cold=mix(vec3(0.193,0.471,1.0),gel(u_pal[1]),0.431);
    vec3 wine=mix(vec3(1.0,0.213,0.113),gel(u_pal[2]),0.491);
    vec3 gold=mix(vec3(1.0,0.617,0.217),gel(u_pal[3]),0.233);
    vec2 pin=skyPosition(fn);
    float px=opticalPixel()*fieldSize().y/941.0;
    float veil=billow(pin*vec2(2.37,3.17)+base*0.071+u_seed.zy);
    float haze=billow((pin+base*0.0271).yx*5.17+u_seed.xw+0.739*veil);
    float cloudlet=exp2(1.911*veil+1.13*haze);
    vec3 c=vec3(0.0013,0.0017,0.0039)+0.173*u_pal[0];
    c+=mix(cold,wine,smoothstep(-0.7,0.917,pin.x))*(0.00413+0.00913*cloud*cloudlet);
    vec3 light=vec3(0);
    float strength=u_p.w;
    if(r<1.53) {
      // Project the thin stellar disk and a foreground stratum of dust
      // at different heights. Integrate across the short axis to avoid
      // losing the fine material to an isotropic mip level at high tilt.
      float spin=0.417+0.012*base.x+0.007*base.y;
      mat2 rot=turn(-spin);
      vec2 p=rot*face;
      float pixel=filmPixel()/radius;
      float size=571.0*pixel;
      vec2 shortAxis=rot*vec2(0.0,1.0/cs);
      vec2 sampleStep=shortAxis*(0.337*pixel);
      vec3 stellar=spiral(p,size)*0.401+
                  (spiral(p-sampleStep,size)+spiral(p+sampleStep,size))*0.2995;
      vec3 middle=spiral(p,max(size,15.0));
      float lane=(0.0097+0.0213*cloud)*sn;
      vec2 nearPoint=p-shortAxis*lane;
      vec3 nearSide=spiral(nearPoint,max(size,3.1));
      vec3 mean=spiral(nearPoint,max(size,19.7));
      float deficit=max(0.0,luma709(mean-nearSide));
      float clump=brush(nearPoint*27.71+u_seed.zx+base*u_p.y*0.63);
      float column=cloud*deficit*exp2(1.11*u_p.y*clump);
      vec3 tau=exp(-column*vec3(5.137,8.17,12.71));
      float flash=swingAt(-9.19*r+2.371*clump,t,travel);
      float impact=max(0.0,stellar.r-stellar.g);
      float spark=max(0.0,min(stellar.b,stellar.r)-stellar.g);
      vec3 disk=stellar*(vec3(0.811)+mix(gold,cold,smoothstep(0.173,0.827,r))*0.413);
      disk+=middle*(0.091+0.29*cloud);
      disk+=wine*(impact*0.573+2.73*spark)*exp2(0.439*u_p.y*flash);
      // A thick spheroidal bulge projects to a rounder ellipse than
      // the arms. Near-side dust attenuates the blue component first.
      float flatten=sqrt(cs*cs+0.619*sn*sn);
      float d=length(vec2(screen.x,screen.y/flatten));
      float core=0.161*exp(-11.13*d)+1.971*exp(-d*49.31);
      light=tau*(disk+gold*core*(1.0-smoothstep(1.19,1.51,r)));
      light+=gold*0.037*exp(-d*4.37)*(1.0-smoothstep(1.017,1.51,r));
    }
    c+=light*(0.267+0.337*strength);
    float clarity=1.0-0.793*smoothstep(0.001,0.103,luma709(light));
    vec3 stars=sidereal(pin,base,px,0.337+0.137*strength,0.617,clarity);
    return c+(0.13+0.37*strength)*stars;
  }
`;
