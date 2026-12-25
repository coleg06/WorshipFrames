// SPDX-License-Identifier: Apache-2.0
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

// A bolt of double-faced silk folded back on itself. Each layer traces its
// own curved hem. Integrate the two broad softboxes on either side using
// the projected weave direction and the analytic slope of the pleats.
export const SILK_CANOPY = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 uvw=turn(u_p.x)*p;
    vec2 move=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 front=gel(u_pal[1]),back=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=u_pal[0]+front*0.031*exp2(1.98*brush(uvw*2.18+u_seed.yz+0.14*move));
    float vignette=diffuseKey(fn);
    float aa=0.68/u_resolution.y;
    for(int i=0;i<6;i++){
      float side=i%2==0?-1.0:1.0;
      float k=floor(float(i)*0.5);
      float a=0.83*k+0.63*side+t+0.076*u_seed.y;
      vec2 q=uvw*side+move*(0.043+0.021*k);
      float u=q.x+(0.064*cos(a)+0.17)*q.y;
      float broad=sin(2.42*u+a)+0.29*sin(6.89*u-0.641*k+t);
      float hem=0.059+0.141*k+u_p.y*broad;
      float x=1.62*u+0.19*sin(3.13*q.y+a)+0.15*k;
      float span=q.y-hem;
      float angle=13.51*span+3.82*x+0.83*sin(2.74*x+1.13*k+t);
      float taper=0.46+0.43*cos(1.87*x-a);
      float bend=sin(angle)+0.39*sin(1.21*x+2.0*angle+k);
      float v=span+0.038*taper*bend;
      float width=aa+0.00071+0.0035*abs(k-1.26);
      float cover=smoothstep(-width,width,v);
      float high=angle+0.59*bend+0.29*sin(2.0*angle-1.35*x);
      float wave=cos(high);
      float fine=cos(2.0*angle+2.19*x+1.41*bend);
      float slope=wave*(0.96+0.48*taper)+fine*0.36*u_complexity;
      float face=0.5+0.47*sin(2.1*x+2.82*q.y+0.71*k+a);
      vec3 hue=dye(front,back,face);
      float sheen=bell((slope-0.67)*2.91)+0.17*bell((slope+0.44)*8.13);
      float rough=0.076+0.161*(1.0-u_p.z);
      float crease=bell((slope-0.91)/rough)*taper;
      float valley=0.48+0.44*sin(high-0.46);
      float weave=sin(v*1642.4+2.1*sin(x*1.77));
      float thread=1.0+0.061*weave*u_complexity*smoothstep(272.0,780.0,u_resolution.y);
      float light=0.49+0.49*cos(3.24*x+1.43*k+1.82*q.y+t);
      float trim=bell((v-0.0037)/(width+0.0014));
      float shadow=1.0-0.79*exp(min(0.0,v)*27.51);
      vec3 material=hue*(0.043+0.68*valley*valley+0.29*sheen*u_p.z)*thread;
      material+=dye(hue,key,0.46)*sheen*u_p.z*0.31+key*crease*0.18;
      material*=0.26+0.71*light;
      material+=hue*0.24*bell(v*61.3);
      c=mix(c*shadow,material,cover);
      c+=mix(hue,key,0.57)*u_p.w*(0.23+0.56*light)*trim;
    }
    return exposeLight(c*vignette,fn);
  }
`;
