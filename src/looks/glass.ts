// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// A shared moving set of softboxes, flags and strips. The glass passes sample
// it at different angles. The empty border lets a bent ray travel past frame.
export const STUDIO_LIGHT = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn)*1.62;
    float t=u_theta*max(u_wind,u_osc);
    vec2 m=orbit(t)*min(u_R,1.4);
    vec2 q=turn(0.46+0.065*sin(t))*(p-0.13*m);
    float a=sin(u_seed.x+0.6)*0.13;
    float b=sin(2.0*t+u_seed.w)*0.135;
    float flag=q.x+0.35*q.y+0.14*sin(t+1.65*q.y);
    vec3 body=gel(u_pal[1]), key=gel(u_pal[2]);
    vec3 c=u_pal[0]+0.008*body;
    c+=body*0.29*spot((q-vec2(-0.54+a,0.32+b))*vec2(1.6,2.5));
    c+=key*0.38*spot((q-vec2(0.51+b,-0.27+a))*vec2(1.6,3.4));
    c+=key*0.18*spot((q+vec2(0.75+b,0.49))*vec2(1.25,3.1));
    c*=0.18+0.82*smoothstep(-0.45,0.15,abs(flag)-0.31);
    float beam=q.y-0.14*q.x-0.06*sin(2.0*p.x+t);
    float box=bell((beam-0.33-a)*15.0)*bell((q.x+0.59+b)*1.7);
    float blade=bell((beam+0.41+b)*30.0)*bell((q.x-0.42)*2.35);
    c+=mix(body,u_pal[3],0.68)*box*0.84;
    c+=mix(key,u_pal[3],0.61)*blade*1.36;
    c+=body*bell((flag+0.68-b)*9.0)*0.18;
    c+=key*bell((flag-0.61+a)*18.0)*0.21;
    return wfPackRadiance(c);
  }
`;

export const GLASS = RADIANCE + glsl`
  vec3 lamp(vec2 p){
    return wfUnpackRadiance(texture(u_lightField,0.5+p*vec2(u_resolution.y/u_resolution.x,1)/1.62).rgb);
  }
  // Sample the near and far ends of the spectral spread. The tint of the
  // split follows the selected palette, including fully neutral palettes.
  vec3 splitRay(vec2 p,vec2 delta){
    vec3 cold=lamp(p-delta),warm=lamp(p+delta);
    vec3 difference=gel(u_pal[2])-gel(u_pal[1]);
    return 0.46*lamp(p)+0.27*(cold+warm+0.85*difference*(warm-cold));
  }
  vec3 glassLight(vec3 c,vec2 fn){
    // Glass transmits the key through the entire pane. Vary the angle of
    // incidence very gently and compress only bright softbox reflections.
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),fn.x);
    c=balanceGel(c,tint,fn)*(0.63+0.23*dot(fn-0.5,vec2(-0.61,0.79)));
    float y=luma709(c)/0.149;
    return c*(1.0+0.096*y)/sqrt(1.0+y*y);
  }
`;

export const DICHROIC = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    vec2 q=turn(u_p.x+0.045*sin(t))*p;
    vec3 c=u_pal[0]+0.56*lamp(p);
    float aa=1.1/u_resolution.y;
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 dir=vec2(cos(0.145*k),sin(0.145*k));
      float z=0.043*sin(u_seed.y+k)+0.065*cos(t+k);
      float x=dot(q,dir)+(k-2.0)*(0.385-0.14*u_complexity)+z;
      float dist=0.194-abs(x);
      float w=aa+u_p.y*(0.006+0.039*abs(k-2.0));
      float mask=smoothstep(-w,w,dist);
      float facing=0.5+0.5*sin(3.4*k+q.y*2.3+t+u_seed.y);
      vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),facing);
      vec2 ray=p+dir*(x*0.72+0.14*cos(k*7.1))+0.11*orbit(t)*min(1.2,u_R);
      vec3 light=splitRay(ray,u_p.w*dir*0.045);
      vec3 film=light*mix(vec3(1),0.22+tint,0.62*u_p.w);
      film+=tint*(0.024+0.165*bell((x-0.162)/(0.038+w)));
      float shine=bell((dist-0.014)/(w+0.0015))+0.68*bell(dist/(w+0.002));
      c=mix(c,film,mask*0.87);
      c+=u_p.z*mix(tint,u_pal[3],0.53)*shine*(0.19+1.2*facing)*0.004/(w+0.004);
    }
    return glassLight(c,fn);
  }
`;

// A frosted face is lit by a broad cone of rays. A short equal-area spiral
// estimates the cone over the moving softbox field. No frame history needed.
export const ACRYLIC = GLASS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),pitch=u_p.y*(0.54+0.3*u_complexity);
    float angle=u_p.z+0.11*sin(t+u_seed.y);
    vec2 q=turn(angle)*p;
    float cell=q.x*pitch+0.21*sin(t)+fract(u_seed.y);
    float blade=floor(cell);
    float v=fract(cell);
    float d=min(v,1.0-v);
    float h=hash12(vec2(blade,u_seed.x));
    float aa=0.78*pitch/u_resolution.y;
    float wobble=sin(t+4.5*h);
    float grain=grainField(p,750.0);
    float blur=u_p.x*(0.38+0.52*h+0.38*d);
    vec2 shift=vec2(0.078*(h-0.5)+0.026*wobble,0.33*(h-0.5)+0.078*wobble);
    vec2 from=turn(-angle)*(q+shift)+grain*blur*0.22;
    float edge=1.0-smoothstep(0.0,0.081,d);
    float bevel=bell((v-0.017)/(0.009+aa));
    from+=turn(-angle)*vec2(0.12*edge*(v-0.5),0);
    vec2 dir=vec2(0.35,0);
    vec3 c=lamp(from);
    for(int i=1;i<=14;i++){
      dir=mat2(-0.73737,0.67549,-0.67549,-0.73737)*dir;
      c+=lamp(from+dir*sqrt(float(i))*blur);
    }
    c*=1.0/15.0;
    vec3 under=lamp(p);
    vec3 color=mix(c,under,0.22*edge);
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),h);
    float glint=bell((q.y+0.47*wobble)*3.9);
    color+=tint*(0.024+0.047*glint)*u_p.w;
    color*=0.99-0.54*bell((1.0-v)*12.8);
    color+=mix(tint,u_pal[3],0.66)*bevel*(0.052+0.36*glint)*0.015/(0.015+aa);
    color+=u_pal[3]*0.022*u_p.w;
    float frost=exp2((0.21+0.17*u_complexity)*grain);
    return u_pal[0]+glassLight(color*frost,fn);
  }
`;
