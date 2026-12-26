// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';

export const CATHEDRAL_DAWN = STARS + LIGHT_RESPONSE + glsl`
  float lancet(vec2 p,float width,float point){
    return length(vec2(abs(p.x)+point,max(p.y,0.0)))-width-point;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float aa=0.72/u_resolution.y;
    float horizon=u_p.x-0.41;
    float fit=mix(0.52,1.0,smoothstep(0.52,1.35,u_resolution.x/u_resolution.y));
    vec2 q=vec2(p.x/fit,p.y-horizon);
    float reflection=max(-q.y,0.0);
    float floorLight=brush(vec2(4.21*p.x,166.0*q.y)+u_seed.zw);
    q.y=abs(q.y)+reflection*floorLight*0.27;
    vec3 indigo=gel(u_pal[1]),rose=gel(u_pal[2]),amber=gel(u_pal[3]);
    float cloud=stream(q*vec2(2.15,5.11)+u_seed.xy,vec2(1.21,0.11),u_phase*u_osc+0.26);
    vec2 ray=q-vec2(-0.073+0.042*sin(t+u_seed.y),0.071+0.017*cos(t));
    float d=length(ray);
    float glow=exp(-4.9*d/u_p.y);
    float a=atan(ray.y,ray.x+0.0001);
    float air=brush(vec2(12.7*cos(a),12.7*sin(a))+0.34*orbit(t)+u_seed.wz);
    float shafts=(0.61+0.51*air)*exp2(1.13*cloud);
    vec3 c=u_pal[0]+indigo*(0.029+0.23*bell((q.y-0.46)*5.21))*exp2(1.76*cloud);
    c+=rose*(0.085+0.29*bell(q.y*6.63))*exp2(0.93*cloud);
    c+=amber*(1.1*glow+0.14*shafts);
    // Clustered lancets against the dawn. Mullions thin with distance.
    float back=abs(q.x);
    float window=lancet(vec2(back-0.117,q.y-0.232),0.104,0.052+u_p.w);
    float bar=abs(fract(q.x*17.1)-0.5)-0.052;
    float seam=min(abs(window),min(abs(q.y-0.124),abs(q.y-0.249)));
    c*=mix(0.12+0.24*glow,1.0,smoothstep(-0.002,0.004,-window));
    float lead=1.0-smoothstep(-0.061,0.082,bar);
    c*=1.0-0.78*lead*(1.0-smoothstep(-aa,aa,window));
    c*=1.0-0.79*bell(seam/(aa+0.0028))*(1.0-smoothstep(0.0,0.021,window));
    c+=rose*0.24*glow*bell((q.x+0.32)*13.5);
    for(int i=0;i<4;i++){
      float k=float(i);
      float width=0.231*exp(k*0.41);
      vec2 aisle=q-vec2(0,0.221+0.051*k);
      float arch=lancet(aisle,width,width*u_p.w*2.27);
      float span=width*0.22;
      float offset=arch/span;
      float stone=1.0-smoothstep(0.49-aa/span,0.51+aa/span,abs(offset-0.5));
      float faces=0.31+0.69*cos(19.62*offset);
      float light=0.63+0.36*sin(3.1*q.y+1.2*k+0.44*cos(t));
      vec3 wall=indigo*0.039+rose*0.017;
      vec3 column=wall*(0.53+0.41*faces)+amber*(0.018+0.13*glow)*bell(offset*6.14);
      float edge=bell((arch-0.014*width)/(aa+0.0031*width));
      c=mix(c,column,stone);
      c+=amber*(0.016+0.16*light)*(0.62*edge+0.24*bell(offset*4.51));
      c+=rose*0.076*bell((offset-1.53)*1.92)*exp2(1.18*cloud);
    }
    c+=amber*(0.37+0.44*u_p.z)*glow*shafts;
    c+=amber*2.6*starburst(ray,0.36,0.21);
    c+=mix(amber,vec3(1),0.48)*0.87*bell(d*36.0);
    float planks=0.81+0.18*floorLight;
    float floorMix=1.0-smoothstep(-0.067,0.042,p.y-horizon-0.014*floorLight);
    vec3 stone=mix(c,vec3(luma709(c)),0.39)*planks*0.23;
    stone+=indigo*0.021+amber*0.061*bell((q.x+0.071)*9.2)*(0.73+0.42*floorLight);
    c=mix(c,stone,floorMix);
    c+=stars(p+0.071*orbit(t),17.4,3.91,t,0.37*u_complexity,0.57*u_p.z,amber);
    c*=0.77+0.32*smoothstep(0.11,0.49,abs(fn.y-0.5));
    return exposeLight(balanceGel(c,mix(indigo,rose,0.43),fn),fn);
  }
`;
