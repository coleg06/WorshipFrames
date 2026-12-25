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
export const BOKEH_CURTAIN = LENS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float flare=brush(p*vec2(12.0,0.74)+u_seed.xy+0.25*orbit(t));
    vec3 c=velvet(p,fn,0.86,u_p.w);
    c+=gel(u_pal[1])*u_p.w*0.031*exp2(2.4*flare);
    float beam=fract(p.x*3.1+0.21*flare+0.031*sin(t))-0.5;
    c+=mix(gel(u_pal[2]),gel(u_pal[1]),fn.x)*0.042*bell(beam*6.8)*fn.y;
    c+=bulbs(p,fn,u_p.x,u_p.y,0.326,0.23,0.12*u_p.z,false)*0.87;
    c+=stars(p+0.034*orbit(t),19.8,1.18,t,0.31,0.36,u_pal[3]);
    return c;
  }
`;
export const HEARTHSIDE = LENS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float fire=spot((fn-vec2(0.111,0.025))*vec2(4.2,3.6));
    vec3 c=velvet(p,fn,0.57,0.58*u_p.w);
    c+=gel(u_pal[1])*0.056*spot((fn-vec2(0.11,0.72))*vec2(2.8,3.2));
    c+=gel(u_pal[3])*0.05*spot((fn-vec2(0.90,0.79))*vec2(3.3,2.93));
    c+=gel(u_pal[3])*fire*0.112*(0.99+0.15*sin(3.0*t));
    c+=bulbs(p,fn,u_p.x,0.23,0.368,u_p.z,0.74,true)*u_p.y*(1.0-0.22*smoothstep(0.54,1.0,u_complexity));
    c+=stars(p+0.047*orbit(t),21.4,6.32,t,0.29,0.51,u_pal[3]);
    return c;
  }
`;

// The internal reflections lie on the line from the off-axis source to the
// optical centre. A cylindrical element stretches the point horizontally.
export const ANAMORPHIC = LENS + glsl`
  vec3 anamorphic(vec2 p,vec2 pos,vec3 hue,float energy){
    vec2 q=p-pos;
    float r=length(q);
    float px=0.71/u_resolution.y;
    float width=0.0013+px;
    vec3 white=mix(hue,u_pal[3],0.72);
    float core=spot(q*vec2(52.0,113.0));
    float x=q.x/u_p.x;
    float flare=bell(q.y/width)*0.0031/width*exp(-3.6*abs(x));
    float bleed=bell(q.y*67.0)*bell(x*2.56);
    float corona=exp(-13.8*r)+0.18*exp(-3.4*r);
    vec3 c=hue*(0.47*corona+0.18*bleed+0.68*flare);
    c+=white*(3.65*core+0.45*starburst(q,0.26,0.11)+0.33*flare);
    c+=gel(u_pal[2])*(u_p.y*0.19*bell((q.y+0.017)*248.0)*bell((x-0.12)*3.14));
    for(int i=0;i<9;i++){
      float k=float(i);
      vec2 rand=hash22(u_seed.xy+2.371*k);
      float z=mix(-1.14,0.75,rand.x);
      float radius=0.018+0.13*rand.y*rand.y;
      vec2 v=(p-pos*z)*vec2(0.96,1.39)/radius;
      float soft=0.051+0.44*rand.y;
      float s=pupil(v,vec2(0),soft);
      vec3 ghost=mix(hue,gel(u_pal[2]),rand.y);
      float rainbow=pupil(v+pos*0.71*u_p.y,vec2(0),soft);
      c+=(s*ghost+rainbow*gel(u_pal[1]))*(0.074-0.048*rand.y)*u_p.z;
    }
    return c*energy;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    float fit=min(1.86,u_resolution.x/u_resolution.y)*0.54;
    vec2 center=vec2(fit*(-0.56+0.38*sin(t+u_seed.x)),0.27+0.076*cos(t+u_seed.y));
    vec2 fill=vec2(fit*(0.63+0.29*cos(t+u_seed.y)),-0.33+0.061*sin(2.0*t));
    center+=0.042*min(u_R,1.5)*orbit(t);
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]);
    float mist=billow(p*vec2(2.4,6.9)+0.37*orbit(t)+u_seed.xy);
    vec3 c=left*(0.014+0.063*spot((p-center)*vec2(1.74,3.31)));
    c+=right*0.085*spot((p-fill)*vec2(1.74,3.31));
    c*=exp2(1.97*mist);
    c+=anamorphic(p,center,left,0.94+0.32*sin(t+u_seed.w));
    c+=anamorphic(p,fill,right,0.55+0.21*cos(t+u_seed.x));
    c+=stars(p+0.083*orbit(t),15.8,3.43,t,0.46*u_complexity,0.72*u_p.z,u_pal[3]);
    float portrait=1.0-smoothstep(0.57,1.71,u_resolution.x/u_resolution.y);
    c*=1.0-0.29*portrait*bell(2.47*p.y);
    return u_pal[0]+c*u_p.w*diffuseKey(fn);
  }
`;
