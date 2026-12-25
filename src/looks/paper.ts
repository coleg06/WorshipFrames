// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

export const PAPER_SHORES = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float aa=1.0/u_resolution.y;
    vec2 q=turn(u_p.x+0.032*sin(t+u_seed.z))*p;
    vec2 wind=reach()*orbit(t);
    vec3 body=gel(u_pal[1]), key=gel(u_pal[2]);
    vec3 c=u_pal[0]*0.99+body*0.025;
    // Small fibres stay attached to the sheets. Blend to their average on
    // a small display, independent of the requested export resolution.
    vec2 grain=q+u_seed.zw;
    float pulp=0.45*brush(grain*82.0)+0.68*brush(grain*340.0)
              +0.45*brush(grain*vec2(620.0,170.0));
    float tooth=0.5+0.5*brush(grain*204.0);
    float arc=0.124*sin(q.x*2.84+0.77+0.38*sin(t))+0.084*cos(q.x*5.9+0.19*cos(t));
    float distance=q.y-arc;
    float base=brush(q*1.45+u_seed.xy+0.18*wind);
    float edge=brush(q*4.74+u_seed.xy+0.27*wind);
    c+=body*0.035*bell((distance+0.18)*3.45);
    for(int i=0;i<12;i++){
      float k=floor(float(i)/2.0);
      float side=mod(float(i),2.0)*2.0-1.0;
      float phase=1.42*k+side+0.04*u_seed.y;
      float spacing=0.075+0.025*cos(phase);
      float contour=0.10+k*(0.093-0.036*u_complexity)+0.025*side;
      float wave=0.028*sin(3.87*q.x+phase+t)+0.017*cos(8.25*q.x-0.5*k-t);
      contour+=u_p.y*(wave+spacing*base+0.012*edge+0.014*cos(phase+2.0*t));
      float d=side*distance-contour+0.00061*pulp;
      float cover=smoothstep(-aa,aa,d);
      // Offset, soft cast shadow plus tight contact at the paper edge.
      float castShade=exp(min(d,0.0)/(0.011+u_p.z*0.031))*u_p.z;
      float contact=exp(-abs(d)*175.0);
      c*=max(0.09,1.0-0.62*castShade-0.54*contact);
      float ramp=clamp(0.09+0.167*k+0.1*side,0.0,1.0);
      vec3 ink=dye(body,key,ramp);
      float light=0.042+0.139*ramp+0.022*sin(phase+q.x*3.0);
      light*=0.73+0.48*bell((q.x+0.41*side+0.17*sin(t+phase))*2.5);
      vec3 sheet=ink*light+u_pal[0]*0.22;
      sheet+=ink*0.046*exp(-abs(d)*42.0);
      float leaf=0.14+0.86*step(0.35,cos(k*1.95+side));
      float glint=bell((q.x+0.51*cos(t+phase))*5.8);
      float gild=bell((d-0.0032)/(0.0016+aa))*0.0024/(0.0019+aa);
      vec3 foil=mix(key,u_pal[3],0.55+0.36*tooth);
      sheet+=foil*(0.16+glint*2.2)*gild*leaf*u_p.w*(0.36+tooth);
      sheet+=u_pal[3]*0.084*bell(d/(0.001+aa));
      c=mix(c,sheet,cover);
    }
    float edgeLight=0.55+0.58*smoothstep(0.11,0.52,abs(fn.y-0.5));
    return balanceGel(c,key,fn)*max(0.0,1.0+0.19*pulp)*edgeLight;
  }
`;

// Screen-printed sky and torn ridgelines. Offset the ink on the edge facing
// the sun. The paper stays still while the drawn layers move in parallax.
export const PRINTED_DAWN = RADIANCE + glsl`
  float swallow(vec2 q,float flap,float aa){
    float x=abs(q.x);
    float height=x*(0.36+0.46*flap)+0.156*sin(3.1*x);
    float wing=max(abs(q.y-height)-0.074*(1.0-x),x-1.0);
    return 1.0-smoothstep(-aa,aa,wing);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float aspect=u_resolution.x/u_resolution.y;
    vec2 wind=orbit(u_theta*max(u_wind,u_osc))*reach();
    float aa=0.63/u_resolution.y;
    vec3 paper=gel(u_pal[3]),red=gel(u_pal[2]),blue=gel(u_pal[1]);
    vec2 g=p+u_seed.yz;
    float pulp=0.56*brush(g*341.2)+0.47*brush(g*168.4)+0.38*brush(g*vec2(212,591));
    float fibre=brush(g*vec2(18.4,513.2));
    vec2 sun=vec2(u_p.x*aspect,0.186+0.036*sin(t+u_seed.w));
    vec2 q=p-sun;
    float radius=u_p.y*mix(0.63,1.0,smoothstep(0.48,1.24,aspect));
    float d=length(q)-radius+0.00074*pulp;
    float orbitAngle=atan(q.y,q.x+0.00001);
    float sky=0.57+0.43*smoothstep(0.19,0.79,fn.y);
    vec3 c=u_pal[0]+dye(red,blue,sky)*(0.035+0.067*fn.y);
    float air=stream(p*vec2(2.56,18.6)+u_seed.xw,vec2(2.7,0.14),drift()+0.28);
    float haze=smoothstep(0.063,0.68,air);
    c+=red*(0.117*bell(p.y*5.36)+0.028*haze)+paper*0.034*bell(d*12.73);
    float line=bell((d-0.029)/(aa+0.001))+bell((d-0.039)/(aa+0.00082));
    float rays=smoothstep(0.976,1.0,cos(72.0*orbitAngle+0.43*sin(t)));
    c+=paper*(0.42*line+0.69*rays*bell((d-0.069)*31.61))*u_complexity;
    float mask=1.0-smoothstep(-aa,aa,d);
    vec3 face=dye(red,paper,0.24+0.39*q.y/radius);
    c=mix(c,face*(0.51+0.39*q.y/radius),mask);
    float cloud=stream(p*vec2(3.61,31.7)+u_seed.wx,vec2(1.66,0.12),drift()+0.14);
    c=mix(c,red*0.48,0.69*smoothstep(0.043,0.67,cloud)*bell((p.y-0.05)*7.8));
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0;
      float phase=u_seed.z+1.92*k;
      float x=p.x+0.079*k*wind.x+0.062*sin(t+phase);
      float range=brush(vec2(x*2.74,7.8*k)+u_seed.yz);
      float rag=brush(vec2(x*27.3,phase))+0.51*brush(vec2(x*71.73,phase));
      float edge=p.y+0.094+0.067*k-0.183*abs(x);
      edge+=u_p.z*(0.166*range+0.053*sin(2.37*x+phase)+0.011*rag);
      edge+=0.00106*pulp;
      float cover=1.0-smoothstep(-aa,aa,edge);
      vec3 stripe=dye(red,blue,z)*(0.319*exp(-2.99*z));
      float printValue=0.86+0.12*sin(7.6*z+3.14*x)+0.11*fibre;
      stripe*=printValue;
      c*=1.0-0.66*exp(-86.91*max(edge,0.0));
      c=mix(c,stripe+u_pal[0],cover);
      c+=paper*bell((edge+0.0014)/(0.0009+aa))*(0.068+0.41*bell((p.x-sun.x)*3.87));
    }
    for(int i=0;i<6;i++){
      float k=float(i);
      vec2 offset=vec2(0.22*cos(t+0.29)+0.062*k-0.32,0.24+0.063*sin(t+1.61*k));
      vec2 v=p-vec2(offset.x*aspect,offset.y);
      float size=0.017+0.007*sin(3.48*k+u_seed.y);
      float flap=sin(4.0*t+4.13*k);
      c=mix(c,u_pal[0],0.93*swallow(v/size,flap,aa/size));
    }
    c*=max(0.34,1.0+u_p.w*(0.21*pulp+0.086*fibre));
    // A second ink pass on the sun fades towards the lower rim. The
    // brightest highlight is local to the printed disc and its outline.
    float width=smoothstep(0.69,1.62,aspect);
    float gilding=(0.31*mask+0.14*line)*smoothstep(0.22-0.14*width,0.86,q.y/radius);
    gilding*=0.26+0.74*width;
    float knee=0.152;
    float y=luma709(c)/knee;
    return c*(1.0+0.041*y)/sqrt(1.0+y*y)+paper*gilding;
  }
`;
