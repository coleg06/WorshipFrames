// SPDX-License-Identifier: Apache-2.0
import { STILL_LIFE, FINE_DUST } from './still-life.js';
import { glsl } from './shared.js';

// A point off the focal plane illuminates only the overlap of the
// entrance and exit pupils at a grazing angle. Their separation gives
// the highlights near the edge of the lens a slight cat-eye shape.
export const CHAPEL_IRIS = glsl`
  vec3 aperture(vec2 v,vec2 chief,float aa,float diffusion) {
    float shift=min(0.267,0.159*length(chief));
    vec2 offset=chief*shift/max(length(chief),0.01);
    float r=max(length(v-offset),length(v+offset));
    vec3 ring=vec3(0.983,0.971,0.957)-r;
    float blur=diffusion+aa;
    vec3 area=smoothstep(vec3(-blur),vec3(blur),ring);
    float skirt=bell((r-0.831)/(0.091+blur))*0.127;
    float glass=1.0/(1.0+dot(v,v)*0.719);
    float halo=0.21*glass*glass+0.049*spot(v*0.396);
    return area*(0.626+skirt-0.063*v.y)+vec3(halo,halo*0.83,halo*0.572);
  }
`;

export const ALTAR_BRASS = STILL_LIFE + FINE_DUST + CHAPEL_IRIS + glsl`
  // Light from a bank of candles behind the communion rail. Blend out
  // the recorded highlights before integrating the changing aperture.
  vec3 candleBank(vec2 p,vec2 center,float aa,float t) {
    vec2 local=p-center;
    if(abs(local.y)>397.0 || abs(local.x)>583.0) return vec3(0);
    vec3 sum=vec3(0);
    for(int i=0;i<9;i++){
      float k=float(i);
      vec2 g=hash22(u_seed.xw+vec2(3.13*k,17.51));
      vec2 rn=hash22(vec2(k+13.51,3.9)+u_seed.yz);
      float scale=0.51+0.93*rn.x;
      float phase=13.3*g.x+0.14*u_seed.x;
      float rate=max(1.0,floor(u_loopSec*u_speed*(0.131+0.29*g.y)+0.5));
      float sway=sin(t*max(1.0,u_osc)+phase);
      float glint=sin(t*rate+4.61*phase+0.63*sway);
      vec2 place=vec2((k-4.0)*39.3+57.0*(g.x-0.5),97.0*(rn.y-0.51)-k*4.6);
      place+=scale*vec2(0.39*sway,1.213*glint);
      float rad=(13.1+u_p.y*579.0)*scale*(1.0+0.019*glint);
      vec2 d=(local-place)/rad;
      vec3 light=mix(vec3(1.0,0.261,0.031),fireLight(),0.329+0.421*g.y);
      float intensity=0.127+0.163*rn.x+0.413*g.y*g.y;
      float flux=(1.0+0.31*glint+0.17*sway)*intensity;
      light+=vec3(0.0,0.11,0.061)*max(0.0,glint);
      sum+=light*aperture(d,vec2(0.73+0.002*place.x,0.53),aa/rad,0.113+0.151*rn.y)*flux;
    }
    return sum*(1.0-smoothstep(311.0,397.0,abs(local.y)))*(1.0-smoothstep(471.0,583.0,abs(local.x)));
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float narrow=1.0-smoothstep(0.62,1.61,aspect);
    float wide=smoothstep(1.79,4.91,aspect);
    float scale=1.041+0.089*narrow+1.109*wide;
    float aa=detailFootprint(scale);
    float left=mix(0.191,0.32,narrow);
    float margin=min(left,316.0*scale/(941.0*aspect));
    vec2 p=camera(fn,vec2(margin,0.193+0.023*wide-0.041*narrow),vec2(318,493),scale);
    float edge=max(0.0,p.x-1663.0);
    // Perspective carries the rail into shadow beyond the film gate.
    // Reduce its apparent diameter with distance to the vanishing point.
    float depth=1.0+edge*0.0019;
    vec2 back=vec2(p.x-edge,633.0+(p.y-633.0)*depth-0.067*edge);
    float loft=max(0.0,-back.y);
    float blur=max(plateFootprint(scale),0.31*loft+min(0.213*edge,51.0));
    vec2 wall=vec2(back.x,back.y+loft*1.23);
    vec3 raw=negativeAt(wall,blur);
    float recovery=smoothstep(1197.0,1355.0,back.x)*(1.0-smoothstep(217.0,315.0,back.y));
    vec3 dark=negativeAt(vec2(947.0+0.163*(back.x-1321.0),wall.y),max(blur,19.0));
    vec3 material=mix(raw,dark,recovery)*exp(-loft*0.0031-edge*0.0047);
    float t=u_theta;
    float osc=max(1.0,u_osc);
    float phase=u_seed.x*0.317;
    // Even if a short loop quantizes two requested rates to the
    // same harmonic, their beams must cover different distances.
    float duration=u_loopSec*u_speed/osc;
    float arc=0.14+0.91*(1.0-exp(-0.173*duration));
    float sweep=sin(phase)+arc*(sin(t*osc+phase+0.391*sin(t))-sin(phase));
    float sky=stream(p*vec2(0.0029,0.0037)+u_seed.xz,vec2(1.97,0.31)*arc,u_phase*osc);
    float key=0.49+smoothstep(-0.317,0.564,sky)*0.67;
    float x=p.x;
    float y=p.y-(475.0+0.092*x);
    float defocus=smoothstep(631.0,1410.0,x);
    // Fresnel return is strongest along the tangent of the round rail.
    // Small differences in polish break up its highlight. The wider
    // portion is brass lit by the room, the narrow lobe catches the sun.
    float score=brush(p*vec2(0.143,0.461)+u_seed.xz)*(1.0-smoothstep(0.83,3.1,aa));
    float angle=y-7.3*sweep-2.41*score;
    float lamp=bell((x-513.0-534.0*sweep)/(249.0+178.0*defocus));
    float lobe=bell(angle/(6.1+31.0*defocus+aa));
    float polished=smoothstep(0.019,0.257,material.r);
    float metal=smoothstep(0.017,0.147,material.r-material.b);
    // The raised brass collar has three curved flutes. Its local
    // normal turns the long highlight into narrow broken arcs.
    float collar=x-348.0-0.287*(p.y-504.0)+0.00271*(p.y-504.0)*(p.y-504.0);
    float facing=bell((collar-17.0-17.1*sin(2.0*t*osc+phase))/61.0);
    float socket=bell((p.y-509.0)/81.0)*facing;
    lobe*=1.0-0.73*bell((collar-14.0)/61.0);
    socket*=0.417+0.719*bell(1.87*sin(collar*0.097-0.719*sweep));
    vec3 warm=mix(vec3(1,0.481,0.151),gel(u_pal[2]),0.19);
    vec3 light=mix(vec3(1.0,0.763,0.43),gel(u_pal[3]),0.113);
    vec3 color=roomLight(material,0.374)*(0.42+0.38*key+0.21*sky);
    float gloss=polished*(0.19+0.43*lamp+0.31*socket);
    color+=material*metal*(0.31+1.47*gloss)*u_p.x;
    float spark=gloss*(0.371+lamp*1.217)*(0.83+0.46*score);
    color+=light*key*u_p.z*(spark*lobe+0.87*socket*gloss);
    color+=warm*metal*bell(y/61.0)*gloss*(0.11+0.331*u_p.z);
    // The distant bank is above the brass, at the back of the room.
    vec2 bank=vec2(mix(0.851,0.779,narrow)+0.041*wide,0.811+0.019*narrow-0.079*wide);
    vec2 window=(fn-bank)*vec2(aspect,-1.0)*941.0/max(1.0,scale*0.87);
    float range=1.059+1.747*narrow+0.294*wide;
    color+=candleBank(window*range,vec2(0),aa*range,t)*(0.47+0.931*u_p.x);
    float air=fineDust(p/941.0,t*osc+0.27*sin(t),aa/941.0);
    color+=warm*air*key*(0.119+0.096*u_complexity)*bell((p.y-311.0)/310.0);
    return color;
  }
`;
