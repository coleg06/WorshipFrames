// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Diffraction-limited points with coloured halos. The footprint expands
// with the pixel but projected light stays finite on video walls.
export const STAR_LAYER = glsl`
  vec3 stars(vec2 p, float pitch, float seed, float t, float density, float flux, vec3 tint) {
    vec2 grid=p*pitch+u_seed.zy+seed;
    vec2 cell=floor(grid);
    vec2 h=hash22(cell+u_seed.wz);
    vec2 d=(fract(grid)-0.5-0.74*(hash22(cell.yx+seed)-0.5))/pitch;
    float f=pow(h.y,6.0);
    float eta=0.00054+f*0.00144;
    float px=0.68/u_resolution.y;
    float size=sqrt(eta*eta+px*px);
    float point=spot(d/size)*eta/size;
    float halo=spot(d/(0.0035+0.0045*f))*0.108;
    float peak=0.8+0.2*sin(t+h.y*TAU);
    float alive=smoothstep(0.965,1.025,h.x+density);
    return tint*flux*(point*2.4+halo)*(0.11+1.84*f)*alive*peak
           *(1.0-smoothstep(0.095,0.13,length(d)*pitch));
  }
  float starburst(vec2 p, float radius,float angle){
    vec2 q=turn(angle)*p/radius;
    float aa=0.58/(u_resolution.y*radius);
    float w=0.005+aa;
    float r=length(q);
    float rays=bell(q.x/w)*exp(-abs(q.y)*4.0)+bell(q.y/w)*exp(-abs(q.x)*6.0);
    vec2 s=turn(PI*0.25)*q;
    rays+=0.42*(bell(s.x/w)+bell(s.y/w))*exp(-r*9.0);
    return 3.2*bell(r/(0.023+aa))+0.34*exp(-r*9.0)+0.05*exp(-r*2.2)
           +rays*1.35*0.009/(w+0.002);
  }
`;

export const STARS = RADIANCE + STAR_LAYER;

export const NEBULA = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 wind=reach()*orbit(t);
    vec2 q=turn(u_p.x)*(p-vec2(0.04,0.21));
    vec2 v=q*vec2(2.4,4.9)+u_seed.xy;
    float a=stream(v,vec2(0.85,0.23),drift());
    float b=billow(2.4*v+1.32*a+wind*0.35);
    float dust=billow(q*vec2(15.0,33.0)+u_seed.wz+vec2(2.4*a,1.8*b)+0.35*wind);
    float ridge=q.y+0.096*a+0.024*b;
    float arms=bell(4.1*ridge)*(0.47+0.72*bell(5.7*(q.x+0.53)));
    float gas=arms*exp2(2.5*a+1.5*b+1.3*dust);
    float shadow=exp(-3.0*bell(16.0*(ridge+0.064*dust))*smoothstep(-0.18,0.46,b+0.73*dust));
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]);
    vec3 tint=dye(cool,warm,0.53+0.29*sin(3.6*q.x)+0.79*a+0.68*dust);
    vec3 c=u_pal[0]*(0.68+0.21*a)+cool*(0.008+0.027*arms);
    c+=tint*gas*u_p.y*(0.08+0.078*bell(13.0*ridge));
    c+=u_pal[3]*0.12*gas*bell(14.0*ridge)*u_p.y;
    c*=0.12+0.88*shadow;
    c=balanceGel(c,tint,fn);
    vec2 space=turn(0.013*wind.x)*(q+0.011*wind);
    float density=u_p.z*(0.42+u_complexity);
    vec3 star=mix(u_pal[3],vec3(luma709(u_pal[3])),0.45);
    c+=stars(space,107.0,13.8,t,0.56*density,0.15,star)*(0.11+1.9*arms)*shadow;
    c+=stars(space,46.2,32.5,t,0.31*density,0.48,mix(cool,u_pal[3],0.67));
    c+=stars(space,22.0,11.7,t,0.22*density,0.92,star);
    c+=stars(space,10.7,26.5,t,0.19*density,1.65,star);
    vec2 beacon=p-vec2(-0.27*u_resolution.x/u_resolution.y,0.245)-wind*0.016;
    c+=star*starburst(beacon,0.245,0.13)*u_p.w;
    return c;
  }
`;

// Tilt a logarithmic spiral towards the viewer. Two dusty arms break up
// into bright clusters. Keep the bulge and the most active dust off axis.
export const EMBER_GALAXY = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    // A tall frame needs enough sky for the outer dust lanes. Pull
    // the camera back and lift the core clear of the middle of the crop.
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.55,1.68,aspect);
    vec2 shift=vec2(-0.232*aspect,0.157+0.054*portrait);
    float size=(0.57+0.51*u_p.x)*(1.0-0.33*portrait);
    vec2 q=turn(0.46+0.047*sin(t+u_seed.y))*(p-shift+0.032*orbit(t))/size;
    q.y*=2.23;
    float r=length(q);
    float twist=3.7*log(1.12+3.8*r)+0.35*sin(t+u_seed.x);
    vec2 v=turn(twist)*q;
    float a=billow(q*vec2(6.34,4.97)+u_seed.wz+0.63*orbit(t));
    float b=billow(v*vec2(18.97,11.38)+u_seed.yz+a*1.2+0.54*orbit(t+u_seed.w));
    float cloud=stream(q*vec2(7.42,5.13)+a*0.47+u_seed.xy,vec2(1.72,0.54),drift()+0.23);
    float lane=v.y+(0.077*a+0.032*b)*u_p.y;
    float arm=bell(lane/(0.044+0.23*r));
    float gap=bell((lane+0.049-0.029*cloud)/(0.032+0.013*r));
    float halo=exp(-r*2.84);
    float dust=(1.0-0.86*gap*smoothstep(-0.74,0.34,cloud+b))*exp2(1.83*a+1.22*b+1.31*cloud);
    float hub=exp(-r*13.5);
    vec3 hot=gel(u_pal[3]),blue=gel(u_pal[1]),rose=gel(u_pal[2]);
    vec3 dyeColor=dye(rose,blue,0.16+0.84*r+0.43*cloud);
    vec3 c=u_pal[0]+blue*0.031*exp2(1.84*a);
    c+=dyeColor*halo*(0.115+0.81*arm)*dust*u_p.z;
    c+=hot*(0.038*halo+0.57*hub)*dust;
    c+=hot*(hub*0.47+2.04*exp(-91.0*r))*u_p.w;
    vec2 spin=turn(0.12*sin(t))*q;
    float density=u_complexity*0.64+0.26;
    c+=stars(spin,91.6,4.93,t,0.87*density,0.23,hot)*arm*halo*dust*u_p.w;
    c+=stars(p+0.018*orbit(t),32.8,3.57,t,0.64*density,0.59,hot)*u_p.w;
    c+=stars(p+0.051*orbit(t),15.6,0.79,t,0.53*density,1.26,mix(blue,hot,0.73))*u_p.w;
    float latitude=diffuseKey(fn);
    return balanceGel(c*latitude,dyeColor,fn);
  }
`;

// A cloud complex with an ionised front, broken dust columns and a belt
// of three young stars. Coloured light is strongest just inside the front.
export const ORION = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.52)*(p+0.026*orbit(t+u_seed.z));
    vec2 v=q*(1.26+1.68*u_p.x)+u_seed.wz;
    float a=stream(v,vec2(0.93,0.26)*u_p.y,drift()+0.29);
    float b=billow(v*3.76+1.34*a+0.28*orbit(t));
    vec2 pillar=q*vec2(6.4,2.4)+vec2(a+0.42*b,a)+0.23*orbit(t+1.72);
    float gas=billow(pillar*3.17+u_seed.xy);
    float curtain=q.y+0.35+0.34*a+0.14*b+0.071*gas;
    float front=bell(curtain*12.0);
    float nebula=bell(curtain*3.71);
    float shadow=smoothstep(-0.24,0.34,a-0.76*b+0.91*gas);
    vec3 cyan=gel(u_pal[2]),blue=gel(u_pal[1]),amber=gel(u_pal[3]);
    vec3 c=u_pal[0]+blue*(0.016+0.077*nebula)*exp2(a*2.04);
    vec3 body=mix(cyan,blue,0.54+0.44*sin(2.36*q.x+1.14*a));
    c+=body*exp2(1.76*gas+2.31*a)*(0.096*nebula+0.29*front)*u_p.z;
    c+=amber*front*(0.073+0.16*shadow)*exp2(1.26*b)*u_p.z;
    // Reserve sky above the pillars for the three stars on a phone.
    float portrait=1.0-smoothstep(0.56,1.56,u_resolution.x/u_resolution.y);
    c*=(0.24+0.76*shadow)*(1.0-0.24*portrait);
    float density=(0.94*u_complexity+0.23)*u_p.w;
    c+=stars(q+0.007*orbit(t),95.1,5.6,t,0.78*density,0.19,amber)*(0.27+1.21*nebula)*shadow;
    c+=stars(q+0.023*orbit(t),36.7,4.13,t,0.45*density,0.67,mix(cyan,amber,0.71));
    c+=stars(q+0.064*orbit(t),13.4,2.7,t,0.39*density,1.31,amber);
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 center=vec2(-0.312*u_resolution.x/u_resolution.y+0.103*k,0.137+0.054*k+0.087*portrait);
      center+=vec2(0.004,0.009)*sin(k*3.91+1.76)+0.023*orbit(t);
      vec2 d=p-center;
      float flash=0.84+0.14*cos(t+2.17*k);
      c+=mix(cyan,amber,0.44)*spot(d*(13.7+3.4*portrait))*0.21;
      c+=amber*starburst(d,0.23-0.037*k,0.12)*flash*u_p.w;
    }
    return balanceGel(c,body,fn)*diffuseKey(fn);
  }
`;
