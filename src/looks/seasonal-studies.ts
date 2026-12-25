// SPDX-License-Identifier: Apache-2.0
import { RADIANCE, LIGHT_RESPONSE } from './radiance.js';
import { STARS } from './cosmos.js';
import { TERRAIN } from './highlands.js';
import { LENS } from './lens.js';
import { glsl } from './shared.js';

// A tapered, bent rachis with the leaflets diverging on either side. The
// nearest and most distant fronds cast shadows with different penumbras.
export const PALM_SHADOWS = STARS + LIGHT_RESPONSE + glsl`
  float palmFrond(vec2 p,float angle,float bend,float seed,float blur){
    float t=TAU*drift();
    vec2 q=turn(angle+u_p.x*0.086*cos(t+seed))*p;
    float x=q.x-bend*q.y*q.y;
    float w=0.008*clamp(1.08-q.y,0.11,1.0);
    float stem=1.0-smoothstep(w-blur,w+blur,abs(x));
    float lateral=abs(x);
    float u=q.y-lateral*(0.41+q.y*0.29)+0.41*lateral*lateral;
    u+=0.017*sign(x)+0.018*u_p.x*sin(9.21*u-t+seed)*lateral;
    float pitch=0.069-0.031*u_complexity;
    float id=floor(u/pitch);
    float h=hash12(vec2(id,seed)+u_seed.xy);
    float v=fract(u/pitch)-0.5;
    float span=(0.23+0.23*h)*(0.51+u_p.y)*bell((u-0.38)*1.64);
    float rel=clamp(lateral/max(0.01,span),0.0,1.0);
    float width=(0.16+0.21*h)*(1.0-rel*rel);
    float leaf=(abs(v)-width)*pitch;
    float mask=(1.0-smoothstep(-blur,blur,leaf))*(1.0-smoothstep(span-blur,span+blur,lateral));
    return max(stem,mask)*smoothstep(-0.029,0.065,u)*(1.0-smoothstep(0.82,1.01,u));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    float aspect=u_resolution.x/u_resolution.y;
    float spray=billow(4.2*p+u_seed.xy+0.26*orbit(t));
    float chalk=1.0+0.23*grainField(p,398.7)+0.14*brush(p*42.13);
    float left=palmFrond(p-vec2(-0.53*aspect,-0.42),0.63,0.15,0.71,aa+0.0037);
    float right=palmFrond(p-vec2(0.54*aspect,-0.48),-0.51,-0.21,3.11,aa+0.0081);
    float frieze=palmFrond(p-vec2(-0.28*aspect,0.61),2.01,0.11,6.61,aa+0.011);
    float light=bell((p.x-0.42*p.y+0.21*cos(t+u_seed.y))/(0.24+0.57*u_p.z));
    float gap=(1.0-0.76*left)*(1.0-0.63*right)*(1.0-0.56*frieze);
    vec3 umber=gel(u_pal[1]),gold=gel(u_pal[2]),day=gel(u_pal[3]);
    vec3 c=umber*(0.046+0.071*gap)*chalk;
    c+=gold*(0.141+0.129*light)*gap*chalk*exp2(0.71*spray);
    c+=day*(0.066+0.084*gap)*light*u_p.w;
    c+=stars(p+0.046*orbit(t),14.14,3.71,t,0.28,0.39,day);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

export { HARVEST } from './wheat.js';

// Each lane has a fixed phase offset. Its ID repeats after an integer
// number of rows so particles travel in one direction through the wrap.
const PROCESSION = LENS + glsl`
  vec2 lane(vec2 q,float rows,float seed,out vec2 h){
    q.y+=hash12(vec2(floor(q.x),seed)+u_seed.xy);
    vec2 id=vec2(floor(q.x),mod(floor(q.y),rows));
    h=hash22(id+u_seed.zy+seed);
    return fract(q)-0.5-0.47*(hash22(id.yx+u_seed.yw+seed)-0.5);
  }
`;

export const SPARK_DRIFT = PROCESSION + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 c=velvet(p,fn,0.91,0.94);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),gold=gel(u_pal[3]);
    for(int i=0;i<6;i++){
      float k=float(i),z=k*0.2;
      float pitch=19.41*exp(-1.96*z);
      float count=13.0-k;
      vec2 q=p*pitch+u_seed.wz+1.82*k;
      q.y+=count*drift();
      q.x+=u_p.x*(0.84*sin(3.17*p.y+t+1.24*k)+0.26*cos(2.0*t+1.86*p.y));
      vec2 h;
      vec2 d=lane(q,count,k,h);
      float spin=t*(1.0+mod(k,2.0))+5.42*h.x;
      vec2 v=turn(spin+0.45*sin(t+8.21*h.y))*d;
      float fold=cos(2.0*spin+u_p.w*4.11*sin(t+h.y)+0.86*v.y);
      float size=(0.047+0.094*u_p.y)*(0.63+0.47*h.y);
      vec2 rect=abs(v)-size*vec2(0.079+0.33*abs(fold),1.0);
      float aa=(0.69+z*z)*opticalPixel()*pitch+0.024*z*z;
      float tile=1.0-smoothstep(-aa,aa,max(rect.x,rect.y));
      float activePaper=smoothstep(0.93,1.07,h.x+0.094+0.47*u_complexity);
      float gate=1.0-smoothstep(0.19,0.26,length(d));
      float flash=bell((fold-0.36)*4.41)*u_p.z;
      vec3 foil=mix(a,b,h.y)*(0.14+0.13*fold)+gold*flash*0.74;
      c+=activePaper*(foil*tile+gold*flash*0.19*spot(v*8.23))*gate;
    }
    c+=stars(p+0.036*orbit(t),16.9,8.41,t,0.61,0.64,gold);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const BUBBLES = PROCESSION + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 c=velvet(p,fn,1.63,1.28);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),lamp=gel(u_pal[3]);
    c+=bulbs(p,fn,1.26,0.81,0.56,0.19,0.41,false)*0.56;
    for(int i=0;i<5;i++){
      float k=float(i),z=k*0.25;
      float pitch=7.69*exp(-1.64*z);
      float count=6.0-k;
      vec2 q=p*pitch+u_seed.yw+5.27*k;
      q.y-=count*drift();
      q.x+=u_p.y*0.43*cos(2.43*p.y+t+2.31*k);
      vec2 h;
      vec2 d=lane(q,count,k,h);
      float size=(0.077+0.137*u_p.x)*(0.48+0.64*h.y);
      vec2 uvw=d/size;
      float aa=0.57*opticalPixel()*pitch/size;
      float radius=length(uvw);
      vec2 axis=uvw/max(0.001,radius);
      float edge=radius-0.92;
      float rim=bell(edge/(0.031+aa))*0.071/(0.071+aa);
      float split=u_p.z*0.086;
      float iridescence=0.5+0.47*cos(dot(axis,vec2(4.61,1.35))+t+8.73*h.x);
      vec3 tint=mix(a,b,iridescence);
      float shine=spot((uvw-vec2(-0.39,0.66))*vec2(3.41,6.31));
      float spark=spot((uvw-vec2(0.54,-0.42))*8.7);
      vec3 shell=tint*(0.28*rim+0.061*bell(edge*4.28));
      shell+=a*0.177*bell((edge+split)/(0.044+aa));
      shell+=lamp*(0.56*shine+0.29*spark+0.16*rim)*u_p.w;
      float visible=smoothstep(0.96,1.03,h.x+0.18+0.62*u_complexity);
      c+=shell*visible*(1.0-smoothstep(0.206,0.261,length(d)));
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const STREAMERS = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 c=velvet(p,fn,0.76,0.96);
    float aa=opticalPixel();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),tip=gel(u_pal[3]);
    for(int i=0;i<11;i++){
      float k=float(i),z=k/10.0;
      float h=hash12(vec2(k,u_seed.y));
      float phase=p.y*(4.46+8.83*u_p.z)+t+5.6*h;
      float wave=cos(phase);
      float base=(h-0.5)*u_resolution.x/u_resolution.y;
      float swing=0.34*u_p.y*sin(t+2.3*p.y+4.28*k);
      float x=p.x-base+swing+0.034*sin(phase);
      float w=(0.012+0.077*u_p.x)*(0.61+0.59*z);
      float d=abs(x)-w*(0.053+0.947*abs(wave));
      float mask=1.0-smoothstep(-aa,aa,d);
      float face=0.51+0.46*wave;
      float spec=bell((x/w+0.43*sin(phase))*4.61);
      float edge=bell(d/(0.00123+aa));
      float visible=smoothstep(k-1.0,k,3.61+6.46*u_complexity);
      vec3 satin=mix(a,b,h)*(0.041+0.26*face+0.13*spec);
      c*=1.0-0.43*visible*exp(-abs(d)*39.32);
      c=mix(c,satin,mask*visible);
      c+=tip*(0.117+0.43*face)*u_p.w*edge*visible;
    }
    c+=stars(p+0.041*orbit(t),17.2,2.14,t,0.37,0.87,tip);
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const ARCADE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float width=0.099+0.31*u_p.x;
    float id=floor(p.x/width+0.5);
    float u=fract(p.x/width+0.5)-0.5;
    float pitch=(0.081+0.158*u_p.y)*(1.16-0.57*u_complexity);
    float y=p.y+abs(u)*pitch*(0.42+0.91*u_p.y);
    float z=y/pitch+u_seed.y+1.73*id-drift()*2.0;
    float v=fract(z)-0.5;
    float aa=opticalPixel();
    float d=abs(v)*pitch;
    float w=(0.019+0.151*u_p.z)*pitch;
    float tube=1.0-smoothstep(w-aa,w+aa,d);
    float fade=1.0-smoothstep(0.34,0.48,abs(u));
    float pulse=bell((sin(3.71*p.y+t+2.63*id)-0.66)*2.37);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 tint=mix(a,b,0.5+0.49*cos(id*1.62+u_seed.z));
    vec3 c=tint*(0.014+0.041*fade*bell(v*3.5));
    c+=tint*fade*tube*(0.097+0.44*pulse);
    c+=light*fade*bell(d/(0.00162+aa))*u_p.w*pulse*0.67;
    c+=tint*0.149*bell(d*38.2)*fade*pulse;
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const FIREFLIES = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 grass=gel(u_pal[1]),sky=gel(u_pal[2]),spark=gel(u_pal[3]);
    float cloud=stream(p*vec2(2.64,7.33)+u_seed.yw,vec2(1.93,0.32),drift()+0.27);
    vec3 c=grass*(0.019+0.081*bell((p.y+0.19)*5.29))*exp2(1.61*cloud);
    c+=sky*(0.22*bell((p.y+0.26)*5.12)+0.014)*exp2(1.24*cloud);
    c+=stars(p+0.014*orbit(t),17.41,1.68,t,0.47,0.47,spark);
    for(int i=0;i<4;i++){
      float k=float(i);
      float y=p.y+0.163+0.079*k-(0.062+u_p.x*0.081)*sin(2.97*p.x+k*1.69+u_seed.y);
      float blade=brush(vec2(143.61*p.x,u_seed.z+3.16*k)+0.83*orbit(t));
      float edge=1.0-smoothstep(-0.011,0.024,y-0.032*blade);
      c=mix(c,grass*(0.059-0.014*k),edge);
    }
    c+=bulbs(p,fn,0.94,0.61,0.41,0.31,0.87,true)*bell((p.y+0.19)*5.73);
    vec3 glow=vec3(0);
    for(int i=0;i<5;i++){
      float k=float(i);
      float pitch=7.91-1.37*k;
      vec2 move=orbit(t+1.73*k)*vec2(0.073,0.051)*(0.22+1.19*u_p.y);
      vec2 q=(p+move)*pitch+u_seed.xw+8.39*k;
      vec2 h=hash22(floor(q));
      vec2 v=fract(q)-0.5-0.51*(h-0.5);
      float life=0.52+0.47*sin(t*2.0+TAU*h.x+k);
      float visibility=smoothstep(0.94,1.02,h.y+0.21+0.53*u_complexity);
      float radius=0.061+0.29*u_p.z;
      float gate=(1.0-smoothstep(0.14,0.232,length(v)))*bell((p.y+0.11)*2.99);
      float star=starburst(v/pitch,radius/pitch,0.31+0.11*sin(t))*u_p.w;
      glow+=spark*visibility*life*gate*(0.21*spot(v/radius*2.4)+star);
    }
    return u_pal[0]+exposeLight(c+glow,fn);
  }
`;

export const BAUHAUS = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float side=(0.149+0.32*u_p.x)*(1.16-0.43*u_complexity);
    vec2 grid=p/side+u_seed.wy+0.16*orbit(t);
    vec2 id=floor(grid);
    vec2 q=fract(grid)-0.5;
    float seed=hash12(id);
    float odd=mod(id.x+id.y,2.0);
    float spin=(2.0*odd-1.0)*(0.47+0.71*u_p.y)*sin(t+4.73*seed);
    vec2 v=turn(PI*0.5*floor(seed*4.0)+spin)*q;
    float aa=opticalPixel()/side;
    float rim=max(abs(q.x),abs(q.y));
    float r=length(v);
    float width=0.061+0.127*u_p.z;
    float arc=abs(r-0.292)-width;
    float notch=max(v.x,v.y);
    float shape=(1.0-smoothstep(-aa,aa,arc))*smoothstep(-aa,aa,notch);
    float track=1.0-smoothstep(0.029-aa,0.029+aa,abs(r-0.114));
    float dotDisc=1.0-smoothstep(0.083-aa,0.083+aa,length(v+vec2(0.236)));
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),paper=gel(u_pal[3]);
    vec3 c=mix(a,b,seed)*(0.023+0.061*odd);
    c+=mix(b,paper,seed)*(0.081+0.096*seed)*shape;
    c+=paper*(0.23*dotDisc+0.14*track*u_p.w);
    c*=1.0-0.64*smoothstep(0.479-aa,0.497,rim);
    c*=1.0+0.23*grainField(p,371.32)+0.107*brush(47.61*p+u_seed.zw);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

export const LAMP_CURTAIN = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 c=velvet(p,fn,0.86,0.91);
    float aa=opticalPixel();
    for(int i=0;i<4;i++){
      float k=float(i);
      float pitch=(3.51+u_p.y*7.43)*(1.0+0.19*k)*(0.78+0.56*u_complexity);
      float swing=sin(t+0.49*k+1.71*p.x+u_seed.y);
      float x=p.x+(0.028+0.073*u_p.x)*swing*(0.51-p.y);
      float id=floor(x*pitch+0.5);
      float h=hash12(vec2(id,u_seed.y+k));
      float u=x-id/pitch;
      float y=p.y+0.41-0.19*k-0.24*h-0.083*sin(3.46*x+t+k);
      float width=0.00043+0.00184*u_p.z;
      float stem=bell(u/(aa+width))*width/(aa+width)*smoothstep(-0.001,0.017,y);
      float focus=bell((k-2.81)*0.93);
      float w=(0.009+0.019*h)*(1.4-0.87*focus);
      vec2 q=vec2(u,y);
      float lamp=pupil(q/w,fn-0.5,0.46-0.34*focus);
      float halo=spot(q/(w*2.38));
      float brightness=0.49+0.44*cos(t+k+TAU*h);
      float gate=1.0-smoothstep(0.34,0.5,abs(u)*pitch);
      vec3 metal=mix(a,b,h);
      c+=metal*stem*(0.17+0.27*brightness);
      c+=metal*0.031*bell(u*71.3)*smoothstep(0.0,0.063,y);
      c+=gate*brightness*u_p.w*(light*lamp*0.94+metal*0.37*halo);
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const PAPER_WAVES = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),tip=gel(u_pal[3]);
    float paper=grainField(p,361.7);
    vec3 c=mix(a,b,fn.x)*(0.066+0.043*fn.y);
    float gap=(0.076+0.083*u_p.y)*(1.23-0.51*u_complexity);
    float aa=opticalPixel();
    for(int i=0;i<16;i++){
      float k=float(i),z=k*gap;
      float phase=3.39*p.x+0.709*k+u_seed.y+0.63*cos(t+0.39*k);
      float sweep=sin(phase)+0.39*cos(1.82*phase+t);
      float height=0.669-z+(0.036+0.094*u_p.x)*sweep;
      float y=p.y-height;
      float mask=1.0-smoothstep(-aa,aa,y);
      float width=0.009+0.041*u_p.z;
      float light=bell((p.x+0.46*cos(t+0.4*k))*2.17);
      vec3 material=dye(a,b,0.51+0.46*sin(0.61*k+u_seed.z+1.32*p.x));
      vec3 layer=material*(0.046+0.111*light+0.073*exp(-abs(y)*11.63));
      c*=1.0-0.69*exp(-abs(y)/width);
      c=mix(c,layer,mask);
      c+=tip*bell((y+0.0026)/(0.0019+aa))*(0.074+0.24*light)*u_p.w;
    }
    return u_pal[0]+exposeLight(c*(1.0+0.24*paper),fn);
  }
`;

export const MONOLITHS = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=a*(0.026+0.074*spot((p-vec2(0.34,0.41))*vec2(1.74,3.51)));
    for(int i=0;i<8;i++){
      float k=float(i),z=k/7.0;
      float angle=u_seed.z+2.41*k+0.27*sin(t+1.43*k);
      float x=(fract(0.618*k+0.294)-0.5)*1.61+u_p.y*0.24*sin(t+2.47*k);
      float y=0.35*sin(2.11*angle+u_seed.y)+0.07*cos(t+k);
      vec2 q=turn(0.33+0.12*sin(t+k))*(p-vec2(x,y));
      q.y+=0.22*q.x;
      float width=0.047+0.094*z;
      float height=(0.107+0.179*z)*(0.56+0.83*u_p.x);
      vec2 d=abs(q)-vec2(width,height);
      float edge=max(d.x,d.y);
      float mask=1.0-smoothstep(-aa,aa,edge);
      float side=smoothstep(width-0.032-aa,width-0.032+aa,q.x);
      float depth=0.0023+0.014*u_p.z;
      float bevel=bell((edge+depth)/(0.0029+aa));
      float shine=bell((q.y+0.28*sin(t+angle))*7.63);
      float visible=smoothstep(k-1.0,k,2.16+4.88*u_complexity);
      vec3 stone=mix(a,b,z)*(0.046+0.116*shine+0.16*side);
      c*=1.0-0.41*visible*bell(edge*21.4);
      c=mix(c,stone,visible*mask);
      c+=b*visible*0.111*exp(-abs(edge)*29.3)*shine;
      c+=key*visible*u_p.w*(0.33*bevel+0.61*bell(edge/(0.0016+aa)))*(0.19+0.87*shine);
    }
    return u_pal[0]+exposeLight(c,fn);
  }
`;

export const CLOUD_SEA = TERRAIN + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec3 high=gel(u_pal[1]),cloud=gel(u_pal[2]),sun=gel(u_pal[3]);
    vec2 ray=p-vec2(-0.218*u_resolution.x/u_resolution.y,0.217)+0.021*orbit(t);
    float light=exp(-length(ray)*4.45);
    float bank=stream(p*vec2(2.56,14.21)+u_seed.xy,vec2(2.46,0.37),drift()+0.19);
    vec3 c=high*(0.034+0.059*exp2(1.71*bank));
    c+=cloud*0.174*bell((p.y-0.084)*4.41)+sun*0.213*light;
    c+=sunGlow(ray,sun,0.016);
    for(int i=0;i<4;i++){
      float k=float(i),z=k/3.0;
      float x=p.x+0.064*z*sin(t);
      float field=0.58*ridge(x*(1.31+0.19*k),k+1.21)+0.24*sin(3.61*x+2.72*k+u_seed.z);
      float h=p.y-(0.051-0.395*z)-(0.31+0.29*u_p.x)*field;
      float edge=1.0-smoothstep(-aa,aa,h);
      vec3 rock=high*(0.128-0.107*z)+cloud*0.094*(1.0-z);
      c=mix(c,rock,edge);
      float driftX=(0.19+0.91*u_p.y)*sin(t+0.82*k);
      vec2 st=vec2(3.89*p.x+1.34*k+driftX,12.8*p.y)+u_seed.yz;
      float noise=billow(st+0.41*bank+0.32*orbit(t));
      float density=bell((h+0.149+0.066*noise)/(0.079+0.14*u_p.z));
      float rim=bell((h+0.111+0.066*noise)*24.3);
      c+=cloud*0.213*density*exp2(1.87*noise);
      c+=sun*u_p.w*rim*(0.041+0.14*light);
    }
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn)+sun*bell(length(ray)*61.2)*0.76;
  }
`;

// The glass samples a defocused stage. A refraction uses the same light
// image at a displaced coordinate and at the droplet's bright lower rim.
export const WET_STAGE = LENS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 c=velvet(p,fn,1.43,1.63);
    c+=bulbs(p,fn,1.26+0.97*u_p.x,0.271+0.66*u_p.x,0.84,0.21,0.38,true);
    c+=gel(u_pal[2])*bell((p.x-0.44*p.y+0.32*cos(t))*3.81)*0.17;
    return wfPackRadiance(c);
  }
`;

export const STAGE_RAIN = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 rainyLens(vec2 fn){
    return wfUnpackRadiance(texture(u_lightField,clamp(fn,0.0,1.0)).rgb);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 ratio=vec2(u_resolution.y/u_resolution.x,1.0);
    vec3 c=rainyLens(fn)*0.62;
    for(int i=0;i<4;i++){
      float k=float(i);
      float pitch=4.91+6.64*k+3.91*u_complexity;
      float rows=3.0+2.0*k;
      vec2 q=p*pitch+u_seed.zy+6.32*k;
      q.y+=drift()*rows+0.16*sin(t+q.x*0.21);
      q.y+=hash12(vec2(floor(q.x),k));
      vec2 id=vec2(floor(q.x),mod(floor(q.y),rows));
      vec2 h=hash22(id+u_seed.xw);
      vec2 d=fract(q)-0.5-0.41*(h-0.5);
      float size=0.063+0.101*h.x;
      float stretch=1.03+1.27*u_p.y*h.x;
      vec2 v=vec2(d.x,d.y/stretch)/size;
      float r=length(v);
      float aa=0.51*opticalPixel()*pitch/size;
      float drop=1.0-smoothstep(1.0-aa,1.0+aa,r);
      float visible=smoothstep(0.91,1.03,h.y+0.16+0.63*u_p.z);
      float gate=1.0-smoothstep(0.251,0.289,length(d));
      vec3 bend=rainyLens(fn-0.173*v*ratio);
      float spec=spot((v-vec2(-0.28,0.53))*3.76);
      float rim=bell((r-0.79)/(0.114+aa))*0.23/(0.23+aa);
      vec3 lens=bend+gel(u_pal[3])*u_p.w*(1.06*spec+0.27*rim);
      c=mix(c,lens,drop*visible*gate);
    }
    return u_pal[0]+exposeLight(c*0.87,fn);
  }
`;
