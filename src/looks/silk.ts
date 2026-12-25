// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Softbox reflections on dyed cloth. The viewing direction is +Z. Treating
// the folds as a height field gives us a continuous normal across each roll.
const CLOTH = RADIANCE + glsl`
  vec3 clothNormal(float h){
    return normalize(vec3(-vec2(dFdx(h),dFdy(h))*u_resolution.y,1.0));
  }
  vec3 fabricPrint(vec3 c,vec2 fn){
    float drop=spot((fn-0.5)*vec2(3.12,4.04));
    vec3 exposed=c*(1.0-0.62*drop);
    float y=luma709(exposed);
    float knee=0.123+0.76*smoothstep(0.215,0.503,abs(fn.y-0.5));
    // Retain the contrast of the nap and micro-reflections above the knee.
    return u_pal[0]*0.38+exposed*(1.0+0.14*y/knee)/sqrt(1.0+y*y/(knee*knee));
  }
`;

export const VELVET = CLOTH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=u_theta,flutter=u_osc*t;
    vec2 p=framePoint(fn),q=turn(-0.52+0.11*sin(u_seed.x))*p;
    vec2 m=orbit(t+u_seed.y);
    q+=0.118*m+0.04*min(u_R,1.4)*orbit(flutter);
    // These two diagonally gathered sets of folds don't have a common
    // pitch. Broad compression pockets fold back into the key light.
    float x=q.x,y=q.y,scale=u_p.y*(0.73+0.54*u_complexity);
    float pinch=sin(1.71*x+2.4*y+t)+0.41*sin(-3.34*x+2.61*y+u_seed.z-t);
    float crease=brush(q*vec2(1.35,2.62)+0.23*m+u_seed.zy);
    float a=(y+0.17*pinch+0.137*crease)*scale*4.3+0.74*sin(2.64*x+t+u_seed.x);
    float b=1.76*a-3.25*x+2.34*crease+sin(t+1.6*x);
    float drape=0.58*sin(a+0.29*sin(b))+0.247*sin(b)+(0.037+0.122*u_complexity)*cos(2.74*a+3.44*x);
    drape+=0.32*crease+0.44*pinch;
    float h=0.22*u_p.x*drape/scale;
    vec3 n=clothNormal(h);
    vec2 axis=turn(u_p.w+0.27*sin(t+u_seed.z))*vec2(0.64,0.77);
    float lean=dot(n.xy,axis);
    float fresnel=pow(max(0.0,1.0-n.z),1.40);
    float edge=smoothstep(-0.68,0.72,x-0.37*y+0.28*pinch+0.21*m.y);
    float key=bell((lean-0.47)*4.4),fill=bell((lean+0.53)*3.05);
    float side=0.22+0.78*smoothstep(-0.9,0.61,drape-0.27*lean);
    float skim=bell((lean-0.29)*14.0)*bell(1.6*(x+0.4*m.x));
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]);
    vec3 c=cool*(0.009+0.079*side+u_p.z*(0.26*fill+0.24*fresnel))*(1.13-edge);
    c+=warm*(0.019+0.17*key+u_p.z*(0.12*fill+0.49*fresnel))*(0.04+edge);
    c+=mix(cool,u_pal[3],0.32+0.63*edge)*u_p.z*(0.33*skim+0.064*key);
    // A nap, stretched along the material, attenuates at preview sizes.
    float pitch=min(345.0,0.38*u_resolution.y);
    float pile=brush((q+vec2(0,h))*vec2(0.36,1.0)*pitch+u_seed.xy);
    return fabricPrint(c*side*exp2(0.24*pile+0.59*drape),fn);
  }
`;

// Thin film on gently buckled silk. Interference varies with the orientation
// of the surface as well as film thickness, as on the inside of a pearl.
export const OPAL = CLOTH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    vec2 m=turn(u_seed.y)*orbit(t)*u_p.z;
    vec2 q=turn(0.34)*(p+0.24*m+0.023*min(u_R,1.7)*orbit(t))*u_p.x;
    float n1=brush(0.81*q+u_seed.xy+0.23*m);
    float n2=brush(vec2(1.22,0.87)*q+u_seed.wz+0.51*n1-0.29*m);
    float h=(n1+0.64*n2+0.31*sin(4.3*q.y+2.2*n2+q.x))*0.29/u_p.x;
    vec3 n=clothNormal(h);
    float film=(n.z+0.42*h+0.19*n1+0.065*n2)*8.5*u_p.y;
    float shine=dot(n,normalize(vec3(0.59,0.72,0.47)));
    float rim=pow(1.0-clamp(n.z,0.0,1.0),1.6);
    float window=bell((shine-0.88)*9.5);
    float band=bell((shine+0.02)*7.6);
    float glint=bell((shine-0.75)*28.0)*smoothstep(-0.23,0.63,p.x+n1);
    float tint=0.50+0.45*sin(film+0.21*sin(t+u_seed.z));
    vec3 dyeColor=dye(gel(u_pal[1]),gel(u_pal[2]),tint);
    float shell=0.5+0.5*cos(1.52*film-1.14);
    vec3 c=dyeColor*(0.022+0.15*shell+0.134*rim);
    c+=u_pal[3]*(0.018+0.046*shell+0.39*window+0.13*band+0.19*glint)*u_p.w;
    c+=dyeColor*window*0.28;
    float ridges=cos(207.0*h+4.61*n2);
    c=mix(c,balanceGel(c,dyeColor,fn),0.34);
    return fabricPrint(c*exp2(0.59*n2+0.71*n1+0.057*ridges*u_complexity),fn);
  }
`;

// A canopy hangs in scallops from a point just beyond the upper right.
// The folds fan out as they approach the camera.
export const CANOPY = CLOTH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=turn(-0.27)*framePoint(fn);
    vec2 m=turn(u_seed.y)*orbit(t);
    vec2 q=p+0.055*m+0.011*reach()*orbit(t);
    float x=q.x;
    float width=0.31+0.95*smoothstep(-0.58,1.19,0.25-x);
    float wind=sin(2.88*x+t+u_seed.y)+0.38*sin(5.99*x+2.33*q.y-t+u_seed.x);
    float sag=0.37*wind*u_p.y+0.11*x-0.41*(x*x)/(1.0+0.62*x*x);
    float v=(q.y-sag+0.25)*u_p.x*5.94/width;
    float crease=0.86*sin(0.63*v-2.73*x+0.63*wind)+0.63*sin(1.28*v+3.9*x-0.77*wind);
    float wave=v+0.42*sin(1.87*v+0.5*x)+crease;
    float face=0.5+0.5*cos(wave);
    float rim=bell((sin(wave+0.29)-0.1)*5.7/u_p.w)*face;
    float lamp=bell((x+0.36+0.35*sin(0.31*v+t))*1.78);
    float occlusion=0.32+0.64*smoothstep(0.01,0.84,face);
    float tint=smoothstep(-0.67,0.67,-q.x-0.58*sag+q.y+0.29*sin(0.36*v));
    vec3 c=dye(gel(u_pal[2]),gel(u_pal[1]),tint);
    vec3 thread=mix(c,gel(u_pal[3]),0.26+0.33*lamp);
    vec3 color=c*(0.021+0.16*face*lamp+0.058*face);
    color+=thread*u_p.z*(0.046*face*face+0.34*rim)*(0.38+0.7*lamp);
    color+=c*0.14*bell((wave-2.1*sin(x+t))*0.33);
    float fiber=brush(vec2(5.31*x,v*3.8)+u_seed.xw);
    return fabricPrint(color*occlusion*exp2(0.53*crease+0.16*wind+0.30*u_complexity*fiber),fn);
  }
`;

// Softly intersecting sweeps of folded satin. The foreground edges stay
// sharp while broad reflections on the far folds go out of focus.
export const SATIN = CLOTH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=turn(-u_p.z)*framePoint(fn),m=orbit(t)*u_p.y;
    p+=0.021*reach()*m;
    vec3 c=gel(u_pal[1])*0.024;
    for(int i=0;i<6;i++){
      float k=float(i);
      float phase=t+u_seed.y+k*1.947;
      float x=p.x+0.42*cos(phase);
      float shape=0.17*sin(1.67*x+0.48*k+0.76*sin(phase))+0.095*sin(2.95*x+1.61*k+0.36*m.y);
      float roll=p.y+0.138*k-0.36+shape*u_p.x+0.18*m.x;
      float y=roll/u_p.x;
      float center=0.091+0.042*cos(2.6*x-0.74*k+phase);
      float w=0.047+0.036*sin(0.8*x+1.28*k);
      float soft=0.005+0.038*abs(k-3.1)+0.021*bell(1.5*x-0.45);
      float lit=bell((x-0.64*sin(1.49*k+t))*1.86);
      float lobe=bell((y+center)/w);
      float edge=bell(y/(0.005+0.18*soft));
      vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),0.44+0.62*cos(1.86*k-1.97*x+u_seed.w));
      vec3 silk=tint*(0.021+0.098*bell(y*5.0)+0.40*lobe*(0.31+0.85*lit)*u_p.w);
      silk+=u_pal[3]*lit*u_p.w*(0.41*edge+0.15*bell((y+center*0.79)/(0.46*w)));
      float mask=1.0-smoothstep(-soft,0.14*soft,y);
      c=mix(c*(1.0-0.37*bell(14.0*y)),silk,mask);
    }
    return fabricPrint(c*exp2((0.12+0.55*u_complexity)*brush(3.2*p+u_seed.xy+m)),fn);
  }
`;

// Project the near and far edges of each twisted foil strip separately.
// Front/back crossings swap the bright selvedge and reveal a cooler reverse.
export const RIBBONS = CLOTH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=u_theta;
    vec2 p=framePoint(fn);
    vec3 blue=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    float t2=u_theta*u_osc;
    float smoke=billow(3.2*p+u_seed.xy+0.49*orbit(t));
    float sun=spot((p-vec2(0.35*cos(t),-0.36))*vec2(2.73,9.8));
    vec3 c=u_pal[0]+blue*0.022*exp2(smoke*2.1);
    c+=u_p.w*(gold*sun*0.24+rose*bell((p.y+0.27)*4.4)*0.083);
    for(int i=0;i<4;i++){
      float k=float(i),phase=1.53*k+t+u_seed.w;
      float x=p.x+0.21*sin(phase);
      float y=p.y+0.28-0.12*k;
      float flutter=sin(3.4*x+phase)*0.32+cos(1.83*x-t+1.86*k)*0.53;
      y+=u_p.x*(flutter+(0.04+0.10*u_complexity)*sin(t2-1.2*k+4.1*x));
      float twist=(2.37*x+0.62*sin(2.64*x+t))*u_p.z+phase;
      float roll=cos(twist);
      float width=u_p.y*(0.46+0.18*k)*sqrt(0.013+roll*roll);
      float s=y/width;
      float focus=abs(k-2.3);
      float soft=0.76/u_resolution.y+0.007*focus*focus;
      float mask=1.0-smoothstep(width-soft,width+soft,abs(y));
      float curl=s*roll;
      float key=bell((curl-0.52+0.24*sin(x+phase))*4.1);
      float edge=bell((abs(y)-width)/(0.0016+soft));
      float glint=bell((x-0.58*sin(phase))*3.29);
      vec3 dyeColor=dye(blue,rose,0.5+0.54*cos(1.37*k+0.45*x));
      vec3 front=mix(dyeColor,gold,0.52*glint);
      vec3 back=dye(dyeColor,blue,0.51)*0.44;
      vec3 side=mix(back,front,smoothstep(-0.26,0.23,roll));
      float beam=0.62+0.44*glint+0.18*cos(2.56*x+phase);
      vec3 ribbon=side*(0.055+0.284*key+0.209*pow(min(1.0,abs(curl)),4.0))*beam;
      ribbon+=front*0.17*key*glint;
      float thread=0.49+0.48*sin(135.0*s+4.81*x);
      float extent=1.0-smoothstep(0.003,0.023,fwidth(s));
      ribbon+=front*0.073*u_complexity*thread*extent;
      c*=1.0-0.46*bell((y+0.74*width)/(0.062+width));
      c=mix(c,0.16*c+ribbon,mask*0.92);
      c+=front*edge*(0.082+0.43*glint);
      c+=gold*edge*glint*0.52*smoothstep(0.12,0.91,curl);
      c+=dyeColor*bell((abs(y)-width)*21.5)*glint*0.059;
    }
    return fabricPrint(c,fn);
  }
`;
