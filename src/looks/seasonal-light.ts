// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LENS } from './lens.js';

// Each depth layer wraps in a different integral number of rows. The
// pattern is taller than the picture. A flake crossing a cell boundary
// keeps its index, velocity, colour and focus until it is off screen.
export const SEASONAL = LENS + glsl`
  vec3 snowfall(vec2 p,float density,float softness,float breeze,bool foil){
    vec3 c=vec3(0);
    float t=TAU*drift();
    for(int i=0;i<6;i++){
      float k=float(i),z=k*0.2;
      float pitch=(22.0-19.0*z)*(0.64+0.68*u_complexity);
      float rows=ceil(pitch*1.22)+1.0;
      vec2 q=p*pitch+u_seed.wy+11.24*k;
      q.x+=breeze*(0.33+0.47*z)*sin(t+3.2*k+1.9*p.y);
      q.y+=rows*drift()+0.5*sin(t+1.31*k)+hash12(vec2(floor(q.x),k));
      vec2 cell=vec2(floor(q.x),mod(floor(q.y),rows));
      vec2 h=hash22(cell+k*6.2);
      vec2 v=fract(q)-0.5-(hash22(cell.yx+u_seed.wx)-0.5)*0.52;
      float alive=smoothstep(0.97,1.01,h.y+density*(0.18+0.42*u_complexity));
      float aa=0.59*pitch/u_resolution.y;
      float size=0.025+0.023*h.x;
      float blur=softness*(0.045*abs(k-2.0)+0.041*z);
      float r=sqrt(size*size+blur*blur+aa*aa);
      float intensity=spot(v/r)*size/r;
      float turnAngle=TAU*h.y+t*(1.0+floor(h.x*2.0));
      float sheen=0.73+0.25*sin(turnAngle);
      vec3 color=mix(u_pal[3],vec3(peak3(u_pal[3])),0.57);
      if(foil){
        vec2 a=turn(turnAngle)*v;
        float width=0.055+0.074*h.x;
        float tilt=abs(sin(turnAngle+TAU*h.x));
        float d=max(abs(a.y)-width,abs(a.x)-width*tilt*0.46);
        intensity=1.0-smoothstep(-aa-blur,aa+blur,d);
        sheen=(0.12+1.9*pow(tilt,7.0))*(0.48+0.52*step(0.0,a.x));
        color=mix(gel(u_pal[2]),gel(u_pal[3]),h.x);
      }
      c+=color*intensity*alive*sheen*(1.0-smoothstep(0.16,0.23,length(v)));
    }
    return c;
  }
  vec3 seasonalLight(vec3 c,vec2 fn){
    // Keep the centre of a veil or a snowstorm continuous. Grade the
    // overlapping lamps by brightness, leaving headroom for tiny sparks.
    c*=diffuseKey(fn)*(0.29+1.02*u_p.w);
    float shoulder=0.202;
    float x=luma709(c)/shoulder;
    return c*(0.24+0.76*inversesqrt(1.0+x*x));
  }
`;

export const LANTERNS = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec3 c=velvet(p,fn,u_p.z,0.73);
    c+=bulbs(p,fn,1.16,u_p.y,0.18+0.25*u_p.z,0.21,0.84,true);
    vec3 ice=mix(u_pal[3],vec3(peak3(u_pal[3])),0.48);
    c+=ice*0.112*spot((fn-vec2(0.82,0.07))*3.7);
    // Reduce exposure as the number of overlapping lamps increases.
    float crowd=1.0-0.47*smoothstep(0.53,1.0,u_complexity);
    c+=snowfall(p,u_p.x,u_p.y,0.83,false)*0.72;
    return seasonalLight(c*crowd,fn);
  }
`;
export const SNOW = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 c=velvet(p,fn,0.76,0.84);
    vec2 q=p*vec2(2,4)+u_seed.yz;
    float wind=stream(q,vec2(0.87,-0.61),drift());
    float bank=bell((p.y+0.48+0.08*wind)*4.3);
    c+=gel(u_pal[1])*0.041*exp2(2.4*wind);
    c+=mix(gel(u_pal[2]),u_pal[3],0.34)*bank*0.14;
    c+=snowfall(p,1.32*u_p.x,u_p.y,1.6*u_p.z,false)*1.5;
    c+=stars(p+0.034*orbit(t),14.6,4.1,t,0.29,0.68,u_pal[3]);
    return seasonalLight(c,fn);
  }
`;
export const CONFETTI = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec3 c=velvet(p,fn,0.93,0.86);
    float rim=0.56+0.38*sin(3.7*p.x-1.91*p.y+0.58*sin(TAU*drift())+u_seed.y);
    c+=bulbs(p,fn,1.2,u_p.y,0.21,0.16,0.26,true)*0.42;
    c+=snowfall(p,u_p.x,u_p.y*0.68,1.42*u_p.z,true)*(0.12+1.02*rim);
    return seasonalLight(c,fn);
  }
`;

// Hanging sequins, velvet behind vertical strands, and sparks falling from
// the canopy share the same camera but use different spatial distributions.
const SHIMMER = glsl`
  vec3 shimmer(vec2 fn,int mode) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 gold=gel(u_pal[3]),amber=gel(u_pal[2]);
    float curtain=sin(p.x*14.4+u_seed.x+u_p.z*sin(t+p.y*3.4));
    float ridges=pow(abs(curtain),3.0);
    float edge=smoothstep(0.06,0.52,abs(fn.x-0.5));
    float weight=mode==1 ? edge*0.8+0.2 : 0.17+0.83*pow(fn.y,1.6);
    if(mode==2)weight=0.17+0.83*smoothstep(0.15,0.55,abs(fn.y-0.5)+0.15*edge);
    vec3 c=velvet(p,fn,0.61,0.73);
    c+=mix(gel(u_pal[1]),amber,0.26)*weight*ridges*(0.04+0.026*u_p.y);
    for(int i=0;i<5;i++){
      float k=float(i),z=0.25*k;
      float pitch=(5.7+7.6*k)*(0.64+0.66*u_complexity);
      vec2 q=p*pitch+u_seed.zy+5.7*k;
      q.x+=u_p.z*0.3*sin(4.13*p.y+k+t);
      if(mode==0)q.y+=p.x*p.x*0.34*pitch;
      float lane=floor(q.x);
      vec2 h=hash22(vec2(lane,k)+u_seed.zw);
      q.y+=h.x*7.0;
      if(mode!=0)q.y+=drift()*(2.0+2.0*k);
      float phase=mod(floor(q.y),2.0+2.0*k);
      float seed=hash12(vec2(lane,mode==0?floor(q.y):phase)+u_seed.xx);
      float gate=smoothstep(0.99,1.07,h.y+u_p.x*(0.38+0.33*z));
      vec2 v=fract(q)-0.5;
      v.x+=0.26*(h.x-0.5);
      float aa=pitch/u_resolution.y;
      float radius=0.043+0.116*seed+0.052*u_p.y;
      float gleam=0.5+0.5*sin(13.7*seed+t+3.7*h.x);
      float brightness=0.16+1.43*pow(gleam,5.0);
      float lamp=spot(v/(radius+aa))*radius/(radius+aa);
      float wire=bell(v.x/(0.015+aa))*0.016/(0.017+aa);
      if(mode==1)lamp=bell(v.x/(0.039+aa))*bell(v.y/0.31)*0.061/(0.062+aa);
      if(mode==2)lamp*=0.26;
      lamp*=1.0-smoothstep(0.34,0.50,abs(v.y));
      vec3 tint=mix(amber,gold,0.36+0.64*seed);
      c+=tint*gate*weight*(brightness*lamp+wire*0.038);
    }
    if(mode==1){
      float fall=bell((p.x+0.11*sin(t)+0.26*p.y)*3.5);
      c+=mix(gold,amber,0.32)*0.062*weight*fall;
      c+=bulbs(p,fn,0.81,u_p.y,0.18,0.19,0.81,false)*weight*0.67;
    }
    if(mode==2){
      c+=gold*stars(p+0.012*orbit(t),66.0,4.7,t,0.74*u_p.x,0.8,gold)*weight;
      c+=bulbs(p,fn,1.1,u_p.y,0.35,0.21,0.92,false)*weight*1.18;
    }
    return seasonalLight(c,fn);
  }
`;
export const CURTAIN = SHIMMER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return shimmer(fn,0);}
`;
export const TINSEL = SHIMMER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return shimmer(fn,1);}
`;
export const CHAMPAGNE = SHIMMER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return shimmer(fn,2);}
`;

// A narrow diffraction core and a much broader atmospheric response.
// The star itself stays registered with the sky as the veil drifts across it.
const GUIDING_LIGHT = glsl`
  vec3 guidingLight(vec2 fn,bool compass){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float x=compass ? -0.36+0.22*u_p.z : 0.238;
    vec2 src=vec2(x*u_resolution.x/u_resolution.y,compass?0.169:0.05+0.37*u_p.z);
    float framing=mix(0.53,1.0,smoothstep(0.56,1.6,u_resolution.x/u_resolution.y));
    vec2 q=(p-src)/framing;
    float d=length(q);
    vec3 dark=gel(u_pal[1]),warm=gel(u_pal[2]),star=gel(u_pal[3]);
    vec3 c=u_pal[0]+dark*0.016;
    vec2 air=turn(compass?-0.37:0.23)*p;
    float cloud=stream(air*vec2(2.3,5.7)+u_seed.zy,vec2(1.47,0.19),drift());
    float field=bell((air.y+0.29+0.08*cloud)*5.2);
    c+=dye(dark,warm,clamp(0.53+cloud,0.0,1.0))*field*0.108*exp2(2.54*cloud);
    c+=stars(p,19.7,0.23,t,0.54*u_p.x,0.42,star);
    c+=stars(p,51.8,3.60,t,0.45*u_p.x,0.25,mix(star,dark,0.35));
    float angle=atan(q.y,q.x+0.00001);
    float rays=0.0;
    for(int i=0;i<3;i++){
      float k=float(i);
      float fan=cos(angle*(17.0+13.0*k)+k*2.36+t+0.81*u_seed.x);
      rays+=pow(0.5+0.5*fan,4.0)*0.25;
    }
    float halo=exp(-d*(8.3-2.8*u_p.y));
    c+=star*(0.063+0.35*rays*u_p.x)*halo;
    vec3 flare=star*starburst(q,0.48+0.39*u_p.x,compass?0.16:0.0);
    c+=flare*1.23;
    if(compass){
      float beam=bell(q.y*157.0)*exp(-abs(q.x)*4.3);
      float ghost=bell((q.y-0.016)*140.0)*exp(-abs(q.x)*3.9);
      c+=star*(0.33*beam+0.058*ghost);
      c+=bulbs(p,fn,0.84,0.46,0.12,0.11,0.47,false)*0.36;
    }else{
      float tower=bell(q.x/(0.003+0.035*d))*exp(-3.85*d);
      c+=star*tower*0.44*(1.0-smoothstep(-0.51,-0.039,q.y));
      for(int i=0;i<3;i++){
        float k=float(i);
        float ridge=-0.302-0.078*k+0.094*billow(vec2(2.3*p.x,k)+u_seed.yz);
        float inside=1.0-smoothstep(-0.006,0.0,p.y-ridge);
        vec3 slope=dark*(0.018+0.022*exp(-abs(p.y-ridge)*9.0))+u_pal[0]*0.6;
        c=mix(c,slope*exp(-0.45*k),inside);
      }
    }
    // The milky atmosphere rolls off before the diffraction spikes.
    float transmission=1.0-0.28*smoothstep(0.58,0.96,luma709(star));
    return seasonalLight(c*transmission,fn)+min(c,flare)*(0.095+0.41*u_p.w);
  }
`;
export const BETHLEHEM = GUIDING_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return guidingLight(fn,false);}
`;
export const EPIPHANY = GUIDING_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return guidingLight(fn,true);}
`;

export const EASTER = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 q=p-vec2(0.22*u_resolution.x/u_resolution.y,-0.4+0.29*u_p.z);
    vec3 sun=gel(u_pal[3]),rose=gel(u_pal[2]),sky=gel(u_pal[1]);
    float t=TAU*drift();
    float a=atan(q.x,max(0.013,q.y));
    float cloud=stream(p*vec2(3.1,12.8)+u_seed.wx,vec2(1.3,0.09),drift());
    float shine=brush(vec2(7.3*a,u_seed.y)+0.27*orbit(t));
    shine+=0.53*brush(vec2(18.6*a,u_seed.x)-0.23*orbit(t));
    float glow=0.094+0.11*u_p.x*shine;
    float horizon=bell(q.y*(3.6-1.8*u_p.y));
    vec3 c=u_pal[0]+sky*(0.058+0.044*cloud);
    c+=rose*(0.081+0.046*cloud)*horizon;
    float fit=mix(0.56,1.0,smoothstep(0.56,1.67,u_resolution.x/u_resolution.y));
    vec2 disk=q/fit;
    c+=sun*(max(0.0,glow)*bell(length(disk)*2.6)+0.84*bell(length(disk)*15.3));
    vec3 core=sun*(0.71*bell(length(disk)*38.0)+starburst(disk,0.23,0.1));
    c+=core;
    for(int i=0;i<5;i++){
      float k=float(i);
      float hill=-0.325+0.09*billow(vec2(2.9*p.x,u_seed.y+k*4.31))-0.047*k;
      hill+=0.067*bell(q.x*4.6)+0.128*bell((p.x+0.74)*2.4);
      float vapour=bell((p.y-hill+0.038+cloud*0.046)*25.0);
      vec3 land=u_pal[0]+(sky*0.04+rose*0.14+sun*0.14*vapour)*exp(-0.87*k);
      c=mix(c,land,1.0-smoothstep(-0.004,0.001,p.y-hill));
      c+=rose*0.051*vapour*exp(-0.57*k);
    }
    return seasonalLight(balanceGel(c,sky,fn),fn)+min(c,core)*(0.13+0.52*u_p.w);
  }
`;

// Sixfold dendrites. Repeated side branches meet a single central spine,
// all drawn with the same screen-space filter width.
export const GLINT = glsl`
  float crystal(vec2 v,float r,float softness) {
    float angle=atan(v.y,v.x+0.00001);
    float a=angle-round(angle*3.0/PI)*PI/3.0;
    vec2 q=length(v)*vec2(cos(a),abs(sin(a)))/r;
    float d=length(q-vec2(min(q.x,1.0),0.0));
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 u=q-vec2(0.19+0.156*k,0);
      vec2 branch=vec2(0.56,0.829);
      float len=0.095+0.16*sin(k*0.91+0.33);
      d=min(d,length(u-branch*clamp(dot(u,branch),0.0,max(0.045,len))));
    }
    float w=0.015+0.48/(r*u_resolution.y)+softness;
    return bell(d/w)*0.023/w+0.16*bell(d/(0.076+softness));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 key=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 c=velvet(p,fn,0.61,1.0)+key*0.013;
    float edge=0.50+0.41*sin(3.51*p.x+4.2*p.y+u_seed.x);
    c+=bulbs(p,fn,0.74,u_p.y,0.17,0.11,0.62,true)*edge;
    float format=mix(0.50,1.0,smoothstep(0.54,1.53,u_resolution.x/u_resolution.y));
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k,u_seed.y));
      float side=mod(k,2.0)*2.0-1.0;
      vec2 center=vec2((0.27+0.22*h.x)*side,0.85*(h.y-0.5));
      if(i==0)center=vec2(-0.38,0.298);
      if(i==1)center=vec2(0.39,-0.31);
      if(i==2)center=vec2(-0.44,-0.167);
      if(i==3)center=vec2(0.30,0.35);
      if(i==4)center=vec2(-0.26,-0.37);
      vec2 v=p-center*vec2(u_resolution.x/u_resolution.y,1.0)+0.036*u_p.z*orbit(t+k);
      float size=(i<=1?0.143+0.085*u_p.z:0.038+0.069*h.x)*format;
      float crystalLight=crystal(turn(k+0.18*sin(t+h.y*TAU))*v,size,u_p.y*(i<=1?0.01:0.08));
      float glow=0.73+0.38*cos(5.2*h.x+t);
      c+=mix(key,white,0.50)*crystalLight*glow*0.74*smoothstep(k-1.0,k+1.0,1.0+u_p.x*7.0);
    }
    c+=snowfall(p,u_p.x*0.49,u_p.y,0.27,false)*0.43;
    return seasonalLight(c,fn);
  }
`;
export const WINTER = glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 blue=gel(u_pal[1]),ice=gel(u_pal[2]),silver=gel(u_pal[3]);
    vec2 q=turn(0.47)*(p+0.019*orbit(t));
    float fuzz=billow(q*6.2+u_seed.xy+orbit(t)*0.21);
    // Crystals grow in uneven shelves that follow the fracture field.
    float edge=0.14+0.86*smoothstep(-0.49,0.71,0.73*sin(2.4*q.x+4.1*q.y)+1.18*fuzz);
    vec3 c=u_pal[0]+blue*(0.026+0.021*fuzz)+ice*0.023*edge;
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 grid=turn(k*1.62)*q*(2.6+k*1.46)*(0.74+0.51*u_complexity);
      grid.x+=grid.y*0.58;
      vec2 cell=floor(grid);
      vec2 v=fract(grid);
      float diagonal=v.x-v.y;
      float seam=min(min(v.x,v.y),min(1.0-v.x,1.0-v.y));
      float h=hash12(cell+u_seed.xy+step(0.0,diagonal));
      float r=min(abs(diagonal),seam);
      float beam=bell(2.2*(sin(5.1*h+t)+q.x+q.y*0.56));
      float crack=bell(r/(0.012+0.038*u_p.y));
      float highlight=exp(-r*5.1)*(0.025+0.15*beam);
      vec3 tint=mix(blue,ice,smoothstep(0.22,0.83,h));
      c+=tint*edge*u_p.x*(0.057*h+highlight);
      c+=silver*crack*edge*(0.016+0.21*beam)*u_p.z;
    }
    c+=silver*(0.021+0.082*fuzz)*edge;
    c+=snowfall(p,0.49*u_p.x,u_p.y,0.21,false)*0.72;
    return seasonalLight(max(vec3(0),c),fn)*0.71;
  }
`;

export const ORNAMENT = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 c=velvet(p,fn,0.86,0.72);
    c+=bulbs(p,fn,1.19,u_p.y,0.15+0.29*u_p.x,0.19*u_p.z,0.52,true)*(0.71-0.21*smoothstep(0.51,1.0,u_complexity));
    for(int i=0;i<4;i++){
      float k=float(i);
      float fit=mix(0.56,1.0,smoothstep(0.54,1.55,u_resolution.x/u_resolution.y));
      float radius=(i==0?0.146:(i==1?0.098:0.057))*fit;
      float side=mod(k,2.0)*2.0-1.0;
      float height=i==0?0.229:(i==1?0.081:(i==2?0.392:0.296));
      float lane=(i<2?0.37:0.224)*side;
      vec2 q=p-vec2(lane*u_resolution.x/u_resolution.y,0.5);
      q=turn(0.053*sin(t+k*1.94)*u_p.z)*q;
      q.y+=0.5-height;
      q/=radius;
      float aa=0.81/(u_resolution.y*radius);
      float wire=bell(q.x/(aa+0.012))*smoothstep(0.95,1.0,q.y);
      float cap=max(abs(q.x)-0.14,abs(q.y-1.023)-0.085);
      vec3 metal=gel(u_pal[3]);
      vec3 brass=metal*(0.19+0.15*cos(45.0*q.x)+0.036*cos(180.0*q.x));
      c=mix(c,metal*0.24,wire);
      c=mix(c,brass,1.0-smoothstep(-aa,aa,cap));
      float r2=dot(q,q);
      vec3 normal=vec3(q,sqrt(max(0.0,1.0-r2)));
      vec3 base=i==0||i==3?gel(u_pal[1]):gel(u_pal[2]);
      vec3 refl=reflect(vec3(0,0,-1),normal);
      float key=spot((refl.xy-vec2(-0.56,0.71))*vec2(4.8,11.0));
      float rim=pow(max(0.0,1.0-normal.z),2.2);
      float sparkle=clamp(0.5+0.76*brush(q*67.1+u_seed.xw),0.0,1.0);
      float fill=bell((refl.y+0.62)*3.5);
      vec3 bauble=base*(0.044+0.26*fill+0.082*normal.z);
      bauble+=metal*(0.83*key+0.42*rim+0.11*mix(pow(sparkle,7.0),0.12,smoothstep(0.39,1.14,aa*102.0)));
      bauble+=metal*0.44*spot((refl.xy+vec2(0.49,0.24))*10.0)*max(0.0,refl.z);
      bauble+=metal*0.28*spot((q-vec2(-0.26,0.43))*vec2(3.1,2.3));
      c=mix(c,bauble,1.0-smoothstep(1.0-aa,1.0+aa,sqrt(r2)));
    }
    return seasonalLight(c,fn);
  }
`;
