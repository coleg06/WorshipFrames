// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARS } from './cosmos.js';

// A stack of bulbs at different focus distances. Projected radii grow
// towards the camera while radiance falls with pupil area. Both the housing
// and the aperture clip oblique rays, giving peripheral discs a cat's eye.
export const LENS = STARS + glsl`
  float pupil(vec2 v,vec2 field,float softness){
    vec2 clip=field*0.39;
    float r=max(length(v-clip),length(v+clip));
    vec2 blade=abs(v);
    float hex=max(blade.x*0.866+0.5*blade.y,blade.y);
    r=mix(r,hex,0.17);
    float rim=bell((r-0.89)/(0.054+0.46*softness));
    float disc=1.0-smoothstep(0.92-softness,1.0+softness,r);
    return (0.83+0.17*bell(r*1.3))*disc+0.39*rim;
  }
  vec3 bulbs(vec2 p,vec2 fn,float size,float soft,float density,float travel,float warmth,bool garland){
    float t=u_theta*max(u_wind,u_osc);
    vec3 sum=vec3(0);
    vec3 amber=gel(u_pal[3]);
    float side=0.49+0.28*sin(4.8*p.x+2.9*p.y+0.72*sin(t)+u_seed.x);
    for(int i=0;i<10;i++){
      float k=float(i),z=k/9.0;
      float pitch=14.15*exp(-z*2.83);
      vec2 camera=orbit(t+1.873*k)*(travel*(0.065+0.35*z));
      vec2 q=(p+camera)*pitch+u_seed.yz+9.837*k;
      // Random lane offsets break up the grid, including when lights
      // bunch together in a garland. Keep supports inside their cells.
      q.y+=hash12(vec2(floor(q.x),k+u_seed.w));
      vec2 cell=floor(q);
      vec2 h=hash22(cell+u_seed.xw+5.71*k);
      vec2 u=hash22(cell.yx+u_seed.zy+k*4.94);
      vec2 v=fract(q)-0.5-(u-0.5)*0.45;
      float r=(0.029+0.092*h.x)*size*(0.94+0.06*sin(t+7.1*u.x));
      float aa=0.6*pitch/u_resolution.y;
      float radius=sqrt(r*r+aa*aa);
      float blur=min(0.65,0.061+0.25*z*z+soft*(0.12+0.51*h.y)+aa/radius);
      float body=pupil(v/radius,fn-0.5,blur)*r/radius;
      float spill=spot(v/(0.056+radius))*0.132+0.016*spot(v*3.7);
      float level=0.79+0.21*cos(t+9.7*h.y+u_seed.x);
      float gate=smoothstep(0.95,1.03,h.y+density*(0.37+0.96*u_complexity));
      float within=1.0-smoothstep(0.171,0.272,length(v));
      float strand=garland
        ? bell((p.y-0.31*cos(4.2*p.x+0.77*k)-0.17*p.x)*5.2)
        : bell((fract(p.x*2.33+0.31*k)-0.5)*4.8);
      float radiance=(0.074+0.926*strand)*(0.088+side*1.19);
      vec3 lamp=u.x<0.29 ? gel(u_pal[1]) : (u.x<0.54 ? gel(u_pal[2]) : amber);
      lamp=mix(lamp,amber,warmth*(0.63+0.33*u.y));
      lamp=mix(lamp,vec3(peak3(lamp)),0.39*pow(h.y,5.0));
      float aperture=0.66+0.34*smoothstep(0.19,0.43,abs(fn.y-0.5));
      float light=(1.68-1.32*z)*level*gate*radiance*within*aperture;
      sum+=lamp*(body+spill)*light;
    }
    return sum;
  }
  vec3 velvet(vec2 p,vec2 fn,float spread,float value){
    float t=u_theta*max(u_wind,u_osc);
    vec2 q=p*vec2(2.3,3.1)+u_seed.xy;
    float cloud=billow(q+0.19*orbit(t));
    float side=0.47+0.38*sin(2.43*p.x+2.11*p.y+0.48*cloud+u_seed.y);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),smoothstep(0.44,1.24,fn.x+0.65*cloud));
    return u_pal[0]+tint*(0.008+(0.013+0.058*side)*spread)*exp2(2.61*cloud)*value;
  }
`;
