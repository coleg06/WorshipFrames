// SPDX-License-Identifier: Apache-2.0
import { LENS } from './lens.js';
import { GLASS } from './glass.js';
import { FILIGREE } from './metalwork.js';
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { glsl } from './shared.js';

// A refracting film gate. Sample the same moving light at three positions
// along each warped ray, including the chromatic fringe along its bevel.
export const EDGE_LEAK = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),hot=gel(u_pal[3]);
    float grain=grainField(p,245.1);
    float dyeCloud=billow(vec2(1.91,2.71)*p+u_seed.xy+0.24*orbit(t));
    vec3 c=lamp(p)*0.074+a*0.019*exp2(dyeCloud*2.1);
    for(int i=0;i<2;i++){
      float k=float(i);
      float x=mix(fn.x,1.0-fn.x,k);
      float d=x+0.114*p.y+u_p.y*0.063*sin(t+2.84*p.y+3.11*k+u_seed.y);
      float inset=0.012+u_p.x*(0.13+0.093*cos(t+u_seed.x+2.13*k));
      float z=d-inset;
      float blur=0.026+0.163*u_p.w;
      vec2 ray=vec2(d-0.73+k+u_p.y*0.47*sin(z*11.4),p.y);
      vec3 smear=splitRay(ray,vec2(0.081,0.023)*u_p.z);
      float tint=0.49+0.46*sin(t+11.8*z+3.41*k);
      vec3 rim=mix(a,b,tint);
      float area=0.84*bell(z/blur)+0.34*bell((z-0.104)*8.28);
      float shine=bell((p.y+0.41*cos(t+k*1.94))*3.47);
      float fringe=bell((z-0.013-0.024*u_p.z)*131.2);
      c+=rim*(area*0.31+0.36*bell(z*42.27));
      c+=mix(a,b,k)*fringe*(0.057+0.76*shine);
      c+=area*smear*(0.44+1.18*shine);
      c+=hot*bell(z*105.24)*shine*u_p.w;
    }
    c*=exp2(0.39*dyeCloud+0.12*grain);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const CINEMATIC_HALOS = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift()+u_seed.z;
    vec2 center=vec2(0.48*sin(t),0.213+0.093*cos(t));
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=velvet(p,fn,1.16,1.31);
    vec2 source=p-center;
    float aa=opticalPixel();
    c+=warm*0.46*exp(-length(source)*11.47);
    c+=cool*0.118*bell(source.y*37.3)*bell(source.x*1.31);
    for(int i=0;i<8;i++){
      float k=float(i);
      float h=hash12(vec2(k,u_seed.w));
      vec2 q=p-center*(0.93-(1.3+1.41*u_p.y)*k/7.0);
      q.y*=0.67+0.36*h;
      float r=(0.053+0.34*h*h)*(0.73+0.71*u_p.x);
      float d=length(q)-r;
      float w=0.00136+0.052*u_p.w*h+aa;
      float split=0.017*u_p.z;
      float arc=0.28+0.48*bell((q.y+0.66*h*r)/max(0.01,r*0.47));
      vec3 ring=cool*bell((d+split)/w)+warm*bell((d-split)/w);
      float gate=0.34+0.61*bell((k-4.2)*0.72);
      c+=ring*0.152*arc*gate;
      c+=mix(cool,warm,h)*0.042*pupil(q/r,fn-0.5,0.16+u_p.w*0.34)*gate;
    }
    c+=bulbs(p,fn,0.68+0.56*u_p.x,0.41,0.39,0.27,0.61,false)*0.36;
    c+=stars(p+0.043*orbit(t),19.41,7.52,t,0.17+0.48*u_complexity,0.48,lamp);
    return u_pal[0]+exposeLight(c,fn)+lamp*starburst(source,0.142,0.0)*0.61;
  }
`;

export const HAZE_BEAMS = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 gelA=gel(u_pal[1]),gelB=gel(u_pal[2]),hot=gel(u_pal[3]);
    float haze=stream(p*vec2(2.64,3.66)+u_seed.xz,vec2(1.37,0.28),drift()+0.23);
    float smoke=brush(17.1*p+u_seed.yx+0.71*orbit(t)+haze);
    float textureAmount=exp2((1.4*haze+0.44*smoke)*(0.39+1.37*u_p.z));
    vec3 c=gelA*(0.019+0.046*bell(p.y*2.77))*textureAmount;
    float height=0.47-p.y;
    vec3 sparks=vec3(0);
    for(int i=0;i<8;i++){
      float k=float(i);
      float side=2.0*mod(k,2.0)-1.0;
      float z=floor(k*0.5);
      float spread=0.077+0.68*u_p.y;
      float angle=0.11+0.63*u_p.x+0.42*cos(t+0.84*side+0.21*z+u_seed.w);
      float x=side*p.x-(0.26+0.091*z);
      float beam=x+height*(angle-0.46*z*spread);
      float w=0.011+0.081*max(0.0,height);
      float light=bell(beam/w)+0.31*bell(beam/(w*2.81));
      float focus=smoothstep(-0.009,0.037,height)*exp(-1.71*height);
      float gain=smoothstep(z-1.0,z,0.84+2.32*u_complexity);
      float strength=(0.27+1.42*u_p.w)*gain;
      vec3 tint=mix(gelA,gelB,0.5+side*0.46*cos(t+0.18*z));
      float lens=spot(vec2(x,height)*18.31);
      c+=tint*strength*(0.72*lens+light*focus*0.41*textureAmount);
      sparks+=hot*spot(vec2(x,height)*86.0)*strength;
    }
    c+=stars(p+0.062*orbit(t),24.1,1.19,t,0.29+u_complexity*0.31,0.46,hot);
    return u_pal[0]+exposeLight(c,fn)+sparks*1.36;
  }
`;

export const FLARE_HORIZON = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    // Keep the lamp in shot on tall screens. Its halo covers a
    // larger share of the picture as the horizontal field narrows.
    float aspect=u_resolution.x/u_resolution.y;
    float span=min(0.59,0.37*aspect);
    float aperture=mix(0.85,1.0,smoothstep(0.59,1.56,aspect));
    vec2 q=p-vec2(span*sin(t+u_seed.w),0.43*u_p.x-0.309);
    vec3 warm=gel(u_pal[1]),ember=gel(u_pal[2]),core=gel(u_pal[3]);
    float clouds=stream(p*vec2(2.81,7.41)+u_seed.xy,vec2(1.22,0.34),drift()+0.16);
    float fog=exp2(1.74*clouds);
    float blade=bell(q.y/(0.00129+opticalPixel()));
    float lengthX=bell(q.x/(0.19+1.27*u_p.y));
    float source=exp(-length(q)*10.26);
    float after=exp(-abs(q.y)*(14.43-8.11*u_p.w));
    vec3 c=warm*(0.026+0.19*after)*fog;
    c+=ember*(0.71*source+0.16*lengthX*bell(q.y*47.46));
    c+=core*(0.41*blade*lengthX+0.35*source);
    c+=bulbs(p,fn,0.83,0.36,0.42,0.14,0.83,true)*0.61*after;
    c+=stars(p+vec2(0.041*sin(t),0.193*cos(t)*u_p.z),19.1,2.4,t,0.31+0.56*u_complexity,0.91,core);
    return u_pal[0]+aperture*exposeLight(c,fn)+core*starburst(q,0.23,0.0)*0.71;
  }
`;

export const LASER_GRID = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float aa=opticalPixel();
    float x=p.x-(u_p.x-0.5)*0.69+0.073*sin(t+u_seed.x);
    float y=p.y+0.048+0.058*sin(3.44*x+t);
    float d=abs(y)+0.041;
    float pitch=(0.28+0.74*u_p.y)*(1.17-0.39*u_complexity);
    float z=log2(d)*3.31/pitch+drift()*2.0;
    float u=x/(d*pitch)+0.27*cos(t);
    float side=(fract(u)-0.5)*pitch*d;
    float width=0.00043+u_p.w*0.0034;
    float row=(fract(z)-0.5)*pitch*d/4.74;
    float gridAA=aa*sqrt(1.0+x*x/(d*d));
    float v=wire(side,width,gridAA);
    v*=1.0-smoothstep(0.19,0.81,gridAA/(d*pitch));
    float h=wire(row,width,aa);
    h*=1.0-smoothstep(0.19,0.91,aa*4.74/(d*pitch));
    // Pulse duration spans a short point flash through a long
    // travelling crest, independent of grid pitch.
    float angle=z*PI+1.47*u_seed.x;
    float pulse=bell((1.0-cos(angle))/(0.078+1.31*u_p.z*u_p.z));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),core=gel(u_pal[3]);
    vec3 c=litSilk(p,0.38);
    vec3 tint=mix(a,b,smoothstep(-0.71,0.62,x+0.33*cos(t)));
    float valid=smoothstep(0.008,0.11,abs(y));
    c+=tint*(0.131*exp(-abs(y)*9.21)+0.041*bell(row*54.71));
    c+=tint*(0.21*v+0.39*h)*(0.39+1.56*pulse)*valid;
    float node=v*h*pulse*valid;
    c+=core*node*0.72;
    return exposeLight(c,fn)+core*node*0.287;
  }
`;

export const DIAMOND_TUNNEL = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p-vec2(0.071*cos(t+u_seed.z),0.038*sin(t));
    float zStep=mix(0.421,0.211,u_p.x);
    float fog=stream(q*vec2(2.91,3.42)+u_seed.xy,vec2(1.16,0.41),drift()+0.137);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 c=a*(0.011+0.023*exp2(1.58*fog));
    for(int i=0;i<19;i++){
      float k=float(i);
      float z=(k-3.0+fract(0.23-drift()))*zStep;
      float scale=0.71*exp2(-z);
      float theta=0.41*sin(t+u_seed.w)-z*u_p.y*0.87;
      vec2 v=turn(theta)*q;
      float d=(abs(v.x)+abs(v.y)-scale)*0.7071;
      float fade=smoothstep(-0.39,0.18,z)*(1.0-smoothstep(1.27,3.01,z));
      float facet=0.003+u_p.z*0.019*scale;
      float line=wire(d,facet*0.26,aa);
      float rail=wire(d-1.31*facet,0.13*facet,aa);
      float edge=bell((d-0.52*facet)/facet);
      float glow=exp(-abs(d)*33.6);
      float sweep=bell((v.x+0.44*sin(2.76*z-t))/scale*7.47);
      float bright=0.63+0.33*sin(3.32*z-t+u_seed.z);
      vec3 gelTint=mix(a,b,smoothstep(-0.51,0.51,v.x/scale-0.36*sin(t-z)));
      c+=fade*exp(-0.54*u_p.w*z)*(gelTint*(0.16*glow+0.19*edge+0.74*line+0.38*rail)*bright
          +lamp*(0.094+0.96*sweep)*line);
    }
    c+=stars(p+0.073*orbit(t),21.7,2.3,t,0.18+0.58*u_complexity,0.91,lamp);
    return u_pal[0]+exposeLight(c*exp2(0.71*fog),fn);
  }
`;

export const PULSE_ARCS = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p-vec2(0.236*u_resolution.x/u_resolution.y,0.014)-0.079*orbit(t+u_seed.x);
    float r=length(q);
    float a=atan(q.y,q.x+0.0001);
    vec3 red=gel(u_pal[1]),amber=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=red*(0.019+0.046*bell((r-0.34)*4.71));
    float pitch=0.027+0.044*u_p.x;
    float width=0.0021+u_p.z*0.17*pitch;
    for(int i=0;i<16;i++){
      float k=float(i);
      float radius=0.079+k*pitch;
      float phase=t+0.311*k+0.081*sin(t*2.0+k)+u_seed.z;
      vec2 tail=turn(phase)*q;
      float cut=0.74-1.54*u_p.y;
      float gate=smoothstep(cut-0.31,cut+0.039,tail.x/radius);
      float d=r-radius;
      float glow=bell(d/(0.41*pitch));
      float front=bell((tail.x/radius-cut)*14.1)*smoothstep(0.0,0.04,tail.y);
      float stripe=wire(d,width,aa);
      float gain=smoothstep(k-1.0,k,5.11+9.91*u_complexity);
      vec3 arc=mix(red,amber,0.49+0.47*sin(phase*2.0+a));
      c+=arc*gain*(0.19*glow+0.43*stripe)*gate;
      c+=tip*gain*u_p.w*front*(0.81*stripe+0.33*glow);
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const PRISM_GRID = GLASS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=turn(0.91*(u_p.y-0.5)+0.051*cos(t+u_seed.y))*p;
    float side=(0.071+0.24*u_p.x)*(1.21-0.54*u_complexity);
    vec2 grid=q/side+u_seed.yw+0.41*orbit(t);
    vec2 tile=floor(grid);
    vec2 v=fract(grid)-0.5;
    float phase=dot(tile,vec2(0.29,0.54))+t;
    float rise=sin(phase);
    float bend=(0.096+0.36*u_p.z)*rise;
    vec2 normal=vec2(smoothstep(-0.06,0.06,v.x),smoothstep(-0.06,0.06,v.y))-0.5;
    vec2 slope=mix(v,normal,0.67);
    vec2 ray=p+bend*slope+vec2(0.091*rise,0.081*cos(phase));
    vec3 c=splitRay(ray,0.021*slope);
    float border=0.5-max(abs(v.x),abs(v.y));
    float edge=bell((border-0.05)*22.4);
    float shine=bell((v.x+v.y-0.51*rise)*7.6);
    vec3 gem=mix(gel(u_pal[1]),gel(u_pal[2]),0.54+0.44*rise);
    c=c*(0.26+0.81*u_p.w)+gem*(0.029+0.081*edge);
    c+=gel(u_pal[3])*u_p.w*shine*(0.071+0.29*edge);
    c*=0.53+0.47*smoothstep(0.0,0.061,border);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

export const INCENSE_PLUME = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 st=p*vec2(3.71,2.8)+u_seed.zy;
    float smoke=stream(st,vec2(0.47,3.21),drift()+0.19);
    float eddy=stream(2.21*st+0.71*smoke,vec2(0.0,2.57),drift()+0.31);
    float y=fn.y;
    vec3 night=gel(u_pal[1]),smalt=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=night*(0.018+0.026*exp2(2.11*smoke));
    for(int i=0;i<6;i++){
      float k=float(i),signX=mod(k,2.0)*2.0-1.0;
      float base=0.151+0.481*u_p.z+0.018*k;
      float curl=(0.037+u_p.x*0.23)*y;
      float path=sin(5.19*y-t+0.61*k)+0.71*cos(7.31*y-2.0*t+0.29*k);
      float d=signX*p.x-base+curl*(path+1.63*smoke+0.56*eddy);
      float width=(0.019+0.084*u_p.y)*(0.39+1.48*y);
      float core=bell(d/width);
      float fine=bell((d-0.61*width)/(0.0041+0.16*width));
      float density=smoothstep(k-1.0,k,1.73+3.29*u_complexity)*exp2(0.91*eddy);
      vec3 tint=mix(night,smalt,k*0.2);
      c+=tint*(0.116*core+0.066*fine)*density;
      c+=tip*0.091*fine*density*u_p.w;
    }
    c+=stars(p+0.056*orbit(t),15.86,3.47,t,0.33,0.41,tip);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const LINEN_FOLD = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=turn(0.682+0.046*cos(t+u_seed.x))*p;
    float sweep=sin(2.41*q.y+t+u_seed.z)+0.39*cos(4.71*q.y-t);
    q.x+=(0.052+0.26*u_p.x)*sweep;
    float count=14.81+u_p.y*23.19;
    float phase=q.x*count+0.63*sin(7.1*q.x-t)+0.83*cos(5.41*q.y+t);
    float fold=sin(phase)+0.23*sin(1.91*phase);
    float seam=bell((sin(0.5*phase)-0.13)*12.71);
    float velvet=0.5+0.41*cos(phase+0.24);
    float grain=grainField(q,476.2);
    float fibre=brush(q*vec2(113.4,6.35)+u_seed.xy);
    float flax=1.0+u_p.w*(0.24*fibre+0.24*grain);
    vec3 cloth=mix(gel(u_pal[1]),gel(u_pal[2]),0.47+0.33*fold);
    vec3 c=cloth*(0.031+0.17*velvet)*flax;
    float sheen=bell((q.y+0.4*sin(t+q.x*3.6))*3.84);
    c+=gel(u_pal[3])*u_p.z*(0.161*seam+0.081*velvet)*sheen;
    c*=1.0+u_complexity*0.31*cos(phase*3.17+1.91*q.y);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const VESPER_EMBERS = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float dusk=exp(-3.73*(fn.y+0.31*u_p.w));
    float flow=stream(p*vec2(3.1,3.91)+u_seed.yx,vec2(0.63,1.83),drift()+0.23);
    vec3 red=gel(u_pal[1]),amber=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=red*(0.016+0.23*dusk)*exp2(2.71*flow);
    c+=amber*(0.041+0.23*dusk)*bell((p.x+0.37*sin(t))*2.78);
    c+=bulbs(p,fn,1.31,0.26,0.36,0.18,0.71,true)*dusk;
    for(int i=0;i<6;i++){
      float k=float(i),z=k/5.0;
      float pitch=21.71*exp(-z*2.1);
      float count=11.0-k;
      vec2 coord=p*pitch+u_seed.xy+7.12*k;
      coord.x+=u_p.y*(0.47*flow+0.72*sin(4.67*p.y-t+k));
      coord.y-=count*drift()+hash12(vec2(floor(coord.x),k));
      vec2 id=vec2(floor(coord.x),mod(floor(coord.y),count));
      vec2 h=hash22(id+u_seed.zy);
      vec2 d=fract(coord)-0.5-0.56*(h-0.5);
      float aa=0.53*opticalPixel()*pitch;
      float w=(0.018+0.056*u_p.x)*(0.53+0.72*h.x+0.37*z);
      float fire=spot(d/(w+aa))*w/(w+aa);
      float ash=spot((d+vec2(0,0.067))/vec2(w*0.71+aa,0.089))*u_p.z;
      float strength=smoothstep(0.96,1.03,0.166+0.44*u_complexity+h.y);
      float gate=1.0-smoothstep(0.16,0.209,length(d));
      c+=mix(amber,tip,h.x)*strength*gate*(fire+0.26*ash)*(0.34+0.67*dusk);
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const BROADCAST_SILK = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float aa=opticalPixel();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),foil=gel(u_pal[3]);
    vec3 c=a*(0.021+0.078*spot((p-vec2(0.43,-0.16))*2.31));
    vec2 q=turn(-0.21+0.034*sin(t+u_seed.x))*p;
    for(int i=0;i<8;i++){
      float k=float(i),z=k/7.0;
      float phase=q.x*(1.31+u_p.z*2.54)+z*2.73+t;
      float y=q.y+(z-0.49)*0.53+(0.061+0.291*u_p.x)*sin(phase);
      float width=0.021+(0.036+0.146*u_p.y)*(0.55+0.45*cos(1.47*q.x-2.0*t+k));
      float edge=abs(y)-width;
      float mask=(1.0-smoothstep(-aa,aa,edge))*smoothstep(k-1.0,k,2.42+4.67*u_complexity);
      float u=clamp(y/width,-1.0,1.0);
      float light=bell((u-0.46*sin(t+k+q.x*3.5))*2.16);
      float spec=bell((q.x+0.44*cos(t+2.71*z))*3.2);
      vec3 sheet=mix(a,b,z)*(0.039+0.141*light+0.091*spec);
      c=mix(c,sheet,mask*0.91);
      c+=foil*mask*bell(edge/(0.00186+aa))*u_p.w*(0.21+0.82*spec);
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const SCULPTED_WAVES = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 q=turn(-0.39)*p;
    vec2 st=q*vec2(1.74,2.64)+u_seed.xy;
    float cloud=brush(st+0.29*orbit(t));
    float surface=q.y+u_p.y*0.49*cloud+0.087*sin(q.x*4.3+t);
    float pitch=(0.042+0.103*u_p.x)*(1.12-0.33*u_complexity);
    float v=surface/pitch+0.31*cos(t);
    float band=fract(v);
    float y=floor(v)*pitch;
    float edge=band*pitch;
    float aa=opticalPixel();
    float key=bell((q.x+0.039*y+0.47*cos(t+u_seed.y))*2.31);
    vec3 up=gel(u_pal[1]),down=gel(u_pal[2]),shine=gel(u_pal[3]);
    vec3 paper=dye(up,down,smoothstep(-0.67,0.57,y+0.31*cloud));
    vec3 c=paper*(0.041+0.094*band+0.097*key);
    c*=1.0-u_p.w*0.78*exp(-edge*68.4);
    c+=shine*bell((edge-0.003)/(aa+0.0041*u_p.z))*(0.016+0.29*key)*u_p.z;
    c*=1.0+0.131*grainField(p,381.1);
    return u_pal[0]+exposeLight(c,fn);
  }
`;
