// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { STARS } from './cosmos.js';

// Three banks of narrow LED battens. Each bank has independent focus and a
// regular physical pitch. Only the light sequence moves through the cells.
export const SIGNAL_RAIN = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec2 camera=0.037*orbit(t)*reach();
    vec3 violet=gel(u_pal[1]),blue=gel(u_pal[2]);
    float mist=billow(p*vec2(1.82,2.65)+u_seed.zw+0.17*orbit(t));
    vec3 c=u_pal[0]+dye(violet,blue,0.55+0.62*p.x)*0.019*exp2(1.69*mist);
    for(int i=0;i<3;i++){
      float k=float(i);
      float density=u_p.x*(0.64+0.71*u_complexity)*exp(-0.45*k);
      vec2 q=turn(u_p.z)*(p+camera*(0.36+0.52*k));
      float x=q.x*density*(1.0-0.19*q.y)+u_seed.y+0.34*k;
      float lane=floor(x);
      vec2 h=hash22(vec2(lane,u_seed.w+31.57*k));
      vec2 g=hash22(vec2(lane+3.71*k,u_seed.y));
      float w=0.048+0.079*g.y;
      float dx=fract(x)-0.5-0.37*(h.x-0.5);
      float y=q.y*mix(-1.0,1.0,step(0.51,g.x));
      float head=fract(h.y+drift())*2.66-1.33;
      float trail=(y-head)/u_p.y;
      float rising=smoothstep(-0.022,0.019,trail)*exp(-max(0.0,trail)*6.91);
      float fade=smoothstep(-1.3,-0.71,head)*(1.0-smoothstep(0.69,1.3,head));
      float flow=rising*fade;
      float shimmer=0.010+0.224*bell((y+0.73*sin(2.1*lane+t))*7.1);
      float pulse=flow*1.33+shimmer;
      float stripe=q.y*(96.4-21.6*k)+1.51*dx+9.43*h.x;
      float aa=0.6*density*opticalPixel();
      float defocus=abs(k-1.0)*(0.019+0.081*g.x)*u_p.w;
      float focus=1.0-smoothstep(0.12,0.96,fwidth(stripe)*(1.0+1.35*u_cameraSafe)+3.5*defocus);
      float duty=1.0-smoothstep(0.15,0.34,abs(fract(stripe)-0.5));
      float bars=mix(0.47,duty,focus);
      float foot=0.016+defocus+aa;
      float core=1.0-smoothstep(w-foot,w+foot,abs(dx));
      float profile=core*bars+0.11*bell(dx/(2.21*w))+0.037*bell(dx/0.29);
      float alive=smoothstep(0.36,0.73,h.x+0.12*u_complexity);
      float tint=0.5+0.5*sin(0.66*lane+0.93*k+3.9*g.y);
      vec3 light=dye(violet,blue,tint);
      light=mix(light,u_pal[3],0.32*bell(26.0*trail)*fade);
      float energy=pulse*profile*alive*(1.1-0.4*abs(k-1.0));
      energy*=1.0-smoothstep(0.26,0.31,abs(dx));
      c+=light*energy*1.74;
      c+=light*pulse*0.087*bell(dx*3.7)*alive;
    }
    return balanceGel(c,mix(violet,blue,0.45),fn)*0.64;
  }
`;

// A luminous arc is drawn as a projected circular strip. Every ring rotates
// and pitches about its own axis. Light travels independently along the rim.
export const ORBITAL = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    vec2 camera=orbit(t)*reach()*0.035;
    float nebula=stream(p*vec2(2.3,2.81)+u_seed.xy,vec2(2.11,0.74),drift()+0.21);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]);
    vec3 c=u_pal[0]+dye(a,b,0.51+0.78*p.x)*exp2(2.6*nebula)*0.035;
    vec3 motes=stars(p+camera,19.4,9.26,t,0.32+0.53*u_complexity,0.34,u_pal[3]);
    // Keep the tilted orbits circular in their own plane. Fit the whole
    // rig to the short side on portrait screens instead of squeezing X.
    float fit=min(1.0,aspect);
    float soft=0.71/(fit*u_resolution.y);
    // Share the light budget as more of the rig comes on at full density.
    float power=u_p.w*(1.0-0.13*smoothstep(0.50,1.0,u_complexity));
    for(int i=0;i<7;i++){
      float k=float(i);
      vec2 h=hash22(vec2(3.18*k,u_seed.x));
      float shift=1.137*k+u_seed.y;
      float r=(0.268+0.078*k)*u_p.x;
      vec2 q=p/fit-camera*0.57;
      q.x/=max(1.0,min(aspect,1.78)*0.62);
      q=turn(0.52*sin(t+shift)+2.4*h.y)*q;
      float tilt=u_p.y*(0.26+0.59*sin(t+2.56*k));
      q.y/=cos(tilt);
      float d=length(q)-r;
      vec2 u=q/max(0.001,length(q));
      vec2 axis=vec2(cos(t+shift),sin(t+shift));
      vec2 local=vec2(dot(u,axis),dot(u,vec2(-axis.y,axis.x)));
      float foreshorten=0.63+0.37*u.y*sin(tilt);
      float track=0.048+0.91*smoothstep(-0.64,0.59,local.x);
      float tail=smoothstep(-0.82,-0.16,local.y);
      float light=bell((local.y-0.07)*9.74)*smoothstep(0.61,0.98,local.x);
      float width=0.0042*u_p.z*(0.74+0.98*h.y);
      float blur=0.014*abs(0.58-foreshorten)+0.004*abs(k-2.79);
      float focus=sqrt(soft*soft+width*width+blur*blur);
      float line=bell(d/focus)*width/focus;
      float rail=bell((d+0.022)/(0.58*focus))*width/focus;
      float spill=exp(-abs(d)*31.3);
      float stepLight=0.36+0.73*smoothstep(0.11,0.53,h.x+0.21*u_complexity);
      vec3 gelColor=dye(a,b,0.5+0.48*sin(shift+1.74*local.x));
      vec3 white=mix(gelColor,u_pal[3],0.79);
      float energy=stepLight*track*(0.23+0.81*tail)*power;
      c+=gelColor*energy*(line*1.94+spill*0.154+rail*0.41);
      c+=white*energy*(line*light*6.72+0.18*spill*light);
      c+=white*spot(vec2(d*71.0,(local.y-0.07)*29.0))*light*energy;
    }
    c+=motes*exp2(1.38*nebula);
    return balanceGel(c*0.68,mix(a,b,0.78),fn);
  }
`;

// Equally spaced arches in log depth. Each arch hands its place to the
// next after one winding, including the lighting and optical blur. The
// near and far clipping planes are outside the visible part of the fade.
export const LIGHT_VAULT = STARS + glsl`
  float trine(vec2 p,float s){
    // Signed distance to the perimeter of a rounded triangular extrusion.
    const float k=1.7320508;
    p.x=abs(p.x)-s;
    p.y+=s/k;
    if(p.x+k*p.y>0.0)p=vec2(p.x-k*p.y,-k*p.x-p.y)*0.5;
    p.x-=clamp(p.x,-2.0*s,0.0);
    return -length(p)*sign(p.y);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float t=TAU*drift();
    vec2 q=p-vec2(0.049*cos(t+u_seed.x),0.014*sin(t))+0.037*m;
    float aa=0.84/u_resolution.y;
    vec3 blue=gel(u_pal[1]),red=gel(u_pal[2]),cyan=gel(u_pal[3]);
    float mist=stream(p*vec2(3.18,4.21)+u_seed.yz,vec2(0.81,0.43),drift()+0.19);
    vec3 c=u_pal[0]+dye(blue,red,smoothstep(-0.68,0.67,p.x))*0.042*exp2(2.03*mist);
    for(int i=0;i<11;i++){
      float depth=fract((float(i)+drift()+0.36)/11.0);
      float r=0.069*exp(3.36*depth)*u_p.x;
      float on=smoothstep(0.04,0.42,depth)*(1.0-smoothstep(0.90,1.0,depth));
      float rotation=u_p.y*(depth-0.73)*3.04+0.083*sin(t+5.19*depth);
      vec2 v=turn(rotation)*q/r;
      float d=(trine(v,0.85)-0.091)*r;
      float focus=0.036*(depth-0.69)*(depth-0.69);
      float w=0.0072*u_p.z*r;
      float width=sqrt(w*w+aa*aa+focus*focus);
      float azimuth=atan(v.y,v.x+0.00001);
      float zone=sin(azimuth*2.0+depth*8.3-0.39*sin(t));
      float pulse=cos(azimuth*3.0+depth*15.13+t);
      float tip=pow(clamp(0.5+0.5*pulse,0.0,1.0),16.0);
      float cell=mix(smoothstep(-0.54,-0.31,cos(azimuth*45.0)),0.64,
                     smoothstep(0.16,0.48,7.16*opticalPixel()/r));
      float filament=bell(d/width)*w/width;
      float outer=bell((d-0.041*r)/(width*0.77+aa));
      float halo=(0.34*exp(-abs(d)/(0.026*r+0.002))+0.069*exp(-abs(d)/(0.109*r+0.009)));
      vec3 tube=mix(blue,red,0.5+0.48*zone);
      tube=mix(tube,cyan,0.79*smoothstep(0.68,0.97,cos(depth*23.54+azimuth)));
      float current=0.77+0.38*pulse;
      vec3 light=tube*current*(1.27*filament+halo*exp2(1.46*mist));
      light+=tube*u_complexity*outer*cell*0.65;
      light+=mix(cyan,vec3(1),0.63)*filament*(0.17+2.81*tip);
      c+=light*on*u_p.w;
    }
    c+=stars(q+0.038*orbit(t),16.4,4.72,t,0.27+0.31*u_complexity,0.83,cyan);
    c+=stars(q+0.091*orbit(t),9.38,14.9,t,0.23,0.91,red);
    c=balanceGel(c,mix(blue,red,0.5),fn)*(0.54+0.32*diffuseKey(fn));
    float knee=0.144;
    float y=luma709(c)/knee;
    return c*(1.0+0.081*y)/sqrt(1.0+y*y);
  }
`;
