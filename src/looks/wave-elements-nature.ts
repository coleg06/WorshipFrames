// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks - Worship Frames Engine

import { TERRAIN } from './highlands.js';
import { WAVE_SLOPE } from './ocean.js';
import { AURORA } from './polar.js';
import { LENS } from './lens.js';
import { STARS } from './cosmos.js';
import { LIGHT_RESPONSE } from './radiance.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

const DEEP_WATER_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(t)*reach();
    float z=1.0-fn.y;
    float a=u_resolution.x/u_resolution.y;
    vec2 sun=vec2(-0.23*a+0.21*m.x,0.663+0.042*m.y);
    vec2 q=p-sun;
    float angle=atan(q.x,-q.y)-0.28;
    float ray=brush(vec2(21.7*angle+0.75*m.x,u_seed.w+0.5*m.y));
    float rays=exp2(ray*2.26+0.63*brush(vec2(83.67*angle,u_seed.x)+0.71*m));
    vec2 st=vec2(p.x/(0.47+z),0.59/(0.15+z))*u_p.x;
    st+=u_seed.zy+0.46*m;
    float sea=brush(2.32*st);
    vec2 shift=u_p.y*vec2(0.47*sea,0.61*brush(2.6*st+0.34*m));
    vec2 ripple=st+shift;
    float swell=sin(8.4*ripple.x+1.79*sin(3.9*ripple.y+t)+t)
      +0.67*cos(7.16*ripple.y-t+1.34*sin(5.61*ripple.x));
    float fine=brush(ripple*vec2(5.69,6.43)+0.42*m)*u_complexity;
    float aa=clamp(fwidth(swell),0.0,1.4);
    float line=bell((swell+fine)/(0.164+aa))*0.18/(0.17+aa);
    float surface=exp(-10.19*z);
    float light=bell(angle*1.86)*exp(-z*2.76);
    vec3 abyss=gel(u_pal[1]),blue=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=abyss*(0.021+0.19*exp(-z*3.24));
    c+=blue*(0.065+0.21*light)*exp2(0.91*sea)*exp(-z*1.83);
    c+=mix(blue,key,0.52)*rays*light*u_p.z*0.31;
    c+=key*surface*u_p.z*(0.13+1.12*line)*exp2(sea*1.73);
    c+=key*spot(q*5.92)*1.81*u_p.z;
    c+=stars(p+0.069*m,25.6,1.19,t,0.41*u_complexity,0.78,key)*(0.13+light*1.64);
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// 70 - Embers rise out of a low fire bed and cool as they spread.
// An integer count of cells crosses the frame each loop. Address
// each row by that same period to carry the random offsets through the cut.
const WEATHER = STARS + glsl`
  vec2 fallingCell(vec2 coord,float layer,float count,out vec2 noise){
    coord.y+=hash12(vec2(floor(coord.x),layer)+u_seed.zw);
    vec2 id=vec2(floor(coord.x),mod(floor(coord.y),count));
    noise=hash22(id+u_seed.xy+layer);
    return fract(coord)-0.5-0.52*(hash22(id.yx+layer+u_seed.wy)-0.5);
  }
`;

const CAMPFIRE_SOURCE = WEATHER + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec2 seat=vec2(p.x,fn.y);
    vec2 q=seat*vec2(3.23,2.12)+u_seed.yw;
    float curl=stream(q+0.47*m,vec2(0.53,2.46*u_p.x),drift()+0.13);
    float coal=stream(q*vec2(2.61,2.14)+vec2(0.79*curl,0.24*m.x),vec2(0.0,3.36),drift()+0.38);
    float flame=exp(-8.2*seat.y)*exp2(3.61*coal+1.43*curl);
    float smoke=exp(-2.9*seat.y)*exp2(2.59*curl);
    vec3 red=gel(u_pal[1]),fire=gel(u_pal[2]),core=gel(u_pal[3]);
    vec3 c=u_pal[0]+red*(0.011+0.14*smoke)+fire*0.62*flame;
    c=exposeLight(c*u_p.z,fn);
    for(int i=0;i<5;i++){
      float k=float(i);
      float pitch=26.74-5.63*k;
      float count=14.0-2.0*k;
      vec2 st=p*vec2(pitch,pitch/u_p.x)+u_seed.xz+6.18*k;
      st.x+=0.78*sin(4.23*p.y-t+k)+0.39*curl;
      st.y-=drift()*count;
      vec2 h;
      vec2 d=fallingCell(st,k,count,h);
      d.y*=0.54+0.42*h.x;
      float size=(0.023+0.043*h.x*h.x)*u_p.y;
      float aa=0.58*opticalPixel()*pitch;
      float blur=sqrt(size*size+aa*aa);
      float mote=spot(d/blur)*size/blur;
      float ember=mote+0.18*spot(d/(0.092+blur));
      float life=0.64+0.31*sin(t+TAU*h.y);
      float density=0.14+u_complexity*0.46-0.294*seat.y;
      float visible=smoothstep(0.93,1.06,density+h.y);
      float edge=1.0-smoothstep(0.146,0.224,length(d));
      c+=mix(fire,core,h.x)*ember*visible*edge*life*(0.17+0.86*h.x)*u_p.z;
    }
    return c;
  }
`;

// 71 - Fog fills the folds between distinct mountain silhouettes.
const VALLEY_MIST_SOURCE = TERRAIN + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 fir=gel(u_pal[1]),morning=gel(u_pal[2]),snow=gel(u_pal[3]);
    float sun=0.207*u_resolution.x/u_resolution.y;
    vec2 light=p-vec2(sun,0.207)-0.026*m;
    float glow=exp(-length(light)*4.73);
    float clouds=stream(p*vec2(2.74,11.6)+u_seed.yw,vec2(2.81,0.34),drift()+0.22);
    vec3 c=fir*(0.018+0.012*clouds)+morning*0.073*bell(p.y*4.5);
    c+=snow*(0.032+0.071*glow)*exp2(1.14*clouds);

    for(int i=0;i<6;i++){
      float k=float(i),z=k/5.0;
      float xx=p.x+0.054*z*m.x;
      float slope=0.12*sin(2.3*xx+3.26*k+u_seed.y);
      float v=ridge(1.48*xx*u_p.x,k);
      float h=0.102-z*0.531+slope+v*(0.41-0.138*z);
      float y=p.y-h;
      float width=0.003+opticalPixel();
      float land=1.0-smoothstep(-width,width,y);
      if(i>=3)land=max(land,forest(vec2(xx,y+0.008*brush(vec2(88.61*xx,k))),198.0-27.6*k,k,opticalPixel()));
      float lightSide=0.33+0.67*bell((xx-sun)*2.56);
      float fog=brush(vec2(3.41*xx,13.71*p.y)+u_seed.zw+k+orbit(t+0.52*k)*0.51);
      float mist=bell((y+0.092+0.038*fog)*6.5)*u_p.y;
      float veil=mist*(0.037+0.077*lightSide)*(1.0-0.76*z)*exp2(1.15*fog);
      vec3 trees=fir*(0.093-0.082*z)+morning*0.07*lightSide*(1.0-z);
      c=mix(c,trees,land*(0.62+0.38*z));
      c+=mix(morning,snow,0.34)*veil;
    }
    return u_pal[0]+exposeLight(c*u_p.z,fn)+sunGlow(light,snow,0.015)*0.36*u_p.z;
  }
`;

// 72 - Perspective-compressed foreground swells under a violet sea horizon.
const TWILIGHT_SWELL_SOURCE = WAVE_SLOPE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float h=fn.y-u_p.x+0.008*m.y;
    float moonX=-0.24*u_resolution.x/u_resolution.y+0.015*m.x;
    float dx=p.x-moonX;
    vec3 sea=gel(u_pal[1]),iris=gel(u_pal[2]),glint=gel(u_pal[3]);
    vec2 moon=vec2(dx,h-0.179);
    float halo=exp(-length(moon)*8.0);
    float cirrus=stream(p*vec2(3.6,14.71)+u_seed.zw,vec2(-2.14,0.19),drift()+0.32);
    vec3 sky=sea*0.038+iris*0.184*exp(-abs(h)*7.36)*exp2(cirrus);
    sky+=stars(p+0.011*m,18.9,7.4,t,0.19+0.65*u_complexity,1.12,glint);
    sky+=glint*(0.169*halo+0.84*bell(length(moon)*41.2));
    float depth=max(0.0,-h);
    float y=0.27/(depth+0.041);
    vec2 world=vec2(1.33*p.x*y,y)+u_seed.xw;
    float px=opticalPixel();
    vec3 slope=waveSlope(world,px*y*y*4.2,2.17,t);
    float reflectance=bell((dx+0.21*slope.x+0.024*slope.y)/(0.087+0.36*depth));
    float glitter=smoothstep(0.04,1.36,slope.y+0.36*slope.z);
    float crest=bell((slope.z+0.084)*1.86);
    vec3 wave=sea*(0.019+0.084*crest+0.071*glitter);
    wave+=iris*(0.125*glitter+0.107*exp(-depth*11.6));
    wave+=glint*reflectance*(0.053+0.66*glitter);
    vec3 c=mix(wave,sky,smoothstep(-px,px,h));
    c=exposeLight(c*u_p.y,fn);
    return u_pal[0]+c+glint*(0.99+u_p.y)*(1.0-smoothstep(0.018-px,0.018+px,length(moon)));
  }
`;

// 73 - An undulating auroral edge with vertical fold lighting above it.
const NORTHERN_CURTAINS_SOURCE = AURORA + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=orbit(u_theta*max(u_wind,u_osc))*reach();
    vec3 pine=gel(u_pal[1]),blue=gel(u_pal[2]),star=gel(u_pal[3]);
    vec3 c=pine*0.007+blue*(0.008+0.041*bell((p.y+0.24)*7.3));
    float px=opticalPixel();
    for(int i=0;i<3;i++){
      float k=float(i);
      float pitch=21.35+11.73*k;
      vec2 q=(p+0.013*m)*pitch+u_seed.wx+4.16*k;
      vec2 h=hash22(floor(q));
      float r=(0.047+0.032*h.x);
      vec2 d=fract(q)-0.5-0.72*(h-0.5);
      float size=sqrt(r*r+px*px*pitch*pitch);
      float flicker=0.67+0.26*sin(t+6.12*h.y);
      c+=star*spot(d/size)*r/size*flicker*smoothstep(0.83,1.03,h.y)*(0.24+u_complexity);
    }
    c+=curtains(p+vec2(0,0.098)+m*0.032,5.13*u_p.x,3.84*u_p.y,0.61,u_p.z,t)*0.93;
    c+=star*0.11*spot((p-vec2(-0.34,0.54))*vec2(3.1,2.53));
    float y=0.303+p.y-0.154*ridge(p.x*2.0,1.9);
    float edge=forest(vec2(p.x+0.03*m.x,y+0.01*brush(vec2(49.68*p.x,1.1))),63.0,4.9,px);
    c=mix(c,pine*0.018,max(edge,1.0-smoothstep(-px,px,y)));
    return u_pal[0]+exposeLight(c,fn);
  }
`;

// 74 - Overlapping focal planes of drifting snow against a quiet blue field.
const SNOW_DRIFT_SOURCE = WEATHER + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),m=orbit(u_theta*max(u_wind,u_osc))*reach();
    float t=TAU*drift();
    vec3 sky=gel(u_pal[1]),blue=gel(u_pal[2]),snow=gel(u_pal[3]);
    float wind=stream(p*vec2(2.62,4.64)+u_seed.zy,vec2(1.72,-0.53),drift()+0.27);
    vec3 c=sky*(0.017+0.064*exp2(wind*1.46));
    c+=blue*spot((p-vec2(-0.47,0.66))*vec2(2.44,1.71))*0.41;
    c=exposeLight(c*u_p.z,fn);
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0;
      float pitch=21.42*exp(-2.2*z);
      float count=12.0-k;
      vec2 q=p*pitch+u_seed.xy+k*8.44;
      float flutter=0.53*sin(t+2.48*p.y+4.25*z)+0.24*sin(2.0*t+4.63*p.y+k);
      q.x+=(flutter+0.48*m.x+0.2*wind)*u_p.x;
      q.y+=count*drift();
      vec2 h;
      vec2 d=fallingCell(q,k,count,h);
      float r=(0.017+0.034*h.x+0.055*z*z)*u_p.y;
      float aa=0.61*opticalPixel()*pitch;
      float w=sqrt(r*r+aa*aa);
      float lum=(0.147+0.53*h.x)*(0.84+0.16*cos(t+6.1*h.y));
      float visible=smoothstep(0.98,1.06,h.y+0.11+0.47*u_complexity);
      float body=spot(d/w)*r/w+0.082*spot(d/(w+0.073));
      float gate=1.0-smoothstep(0.18,0.236,length(d));
      c+=snow*body*lum*gate*visible*(1.0-0.76*z*z)*u_p.z*(1.0-0.29*u_complexity);
    }
    return u_pal[0]+c;
  }
`;

// 75 - Lee slopes, warm crests and fine wind ripples at the foot of each dune.
const DUNE_WIND_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    vec3 shade=gel(u_pal[1]),clay=gel(u_pal[2]),sun=gel(u_pal[3]);
    float dust=stream(p*vec2(2.79,8.43)+u_seed.wy,vec2(1.91,0.37),drift()+0.19);
    float aa=opticalPixel();
    vec2 sky=p-vec2(-0.27*u_resolution.x/u_resolution.y,0.281)-0.027*m;
    vec3 c=shade*0.044+clay*0.109*bell((p.y-0.1)*3.43);
    c+=sun*(0.021+0.108*exp(-6.47*length(sky)))*exp2(1.38*dust);
    float detail=grainField(p,435.0);
    for(int i=0;i<6;i++){
      float k=float(i),z=k/5.0;
      float x=u_p.x*(p.x+0.076*z*m.x);
      float phase=(3.42+0.41*sin(8.3*k))*x+2.731*k+0.41*sin(k*2.42)+u_seed.w+0.29*cos(t+k);
      float crest=0.158-0.56*z+(0.057+0.059*z)*sin(phase)+0.023*sin(phase*1.97);
      float h=crest-p.y;
      float ridge=smoothstep(-aa,aa,h);
      float slope=cos(phase)+0.32*cos(phase*1.97);
      float light=smoothstep(-0.11,0.43,slope+0.31*sin(3.1*h+3.1*x)+3.7*h);
      float sheen=exp(-abs(h)*19.84);
      float grain=sin((h+0.13*p.x+0.037*sin(10.13*p.x))*146.21-t);
      float visible=1.0-smoothstep(0.015,0.023,aa);
      vec3 sand=mix(shade*0.081,clay*0.21,light)*(1.28-0.81*z);
      sand*=1.0+(0.04+0.17*u_complexity)*(0.66*grain*visible+detail);
      sand+=sun*sheen*(0.036+0.051*light);
      c=mix(c,sand,ridge);
      c+=clay*(0.043+0.083*light)*u_p.z*sheen*exp2(1.76*dust);
    }
    return u_pal[0]+exposeLight(c*u_p.y,fn)+sun*(1.0-smoothstep(0.028-aa,0.028+aa,length(sky)))*u_p.y;
  }
`;

// 76 - Streaks cross warm ambient light on their way down through humid air.
const SUMMER_RAIN_SOURCE = WEATHER + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    vec3 blue=gel(u_pal[1]),light=gel(u_pal[2]),rain=gel(u_pal[3]);
    vec2 sun=p-vec2(-0.23*u_resolution.x/u_resolution.y,0.43);
    float haze=stream(p*vec2(2.8,4.1)+u_seed.zy,vec2(1.32,-1.11),drift()+0.37);
    float cloud=0.18*billow(3.51*p+u_seed.xy+0.084*m);
    float ray=bell((sun.x-0.43*sun.y+cloud)*2.47);
    vec3 c=blue*(0.021+0.036*exp2(2.31*haze));
    c+=light*exp(-length(sun)*3.14)*exp2(1.67*cloud)*0.47;
    c+=rain*ray*0.046*exp2(1.31*haze);
    float wood=brush(vec2(7.3*p.x,u_seed.x)+0.11*m);
    float tree=1.0-smoothstep(-0.42,0.16,p.y+0.24*wood+0.17*cloud);
    c*=1.0-0.72*tree;
    c+=light*0.084*tree*exp2(2.43*wood)*ray;
    for(int i=0;i<6;i++){
      float k=float(i),z=k/5.0;
      float pitch=42.1-4.92*k;
      float rows=0.39/u_p.y;
      float count=17.0+5.0*k;
      vec2 st=vec2((p.x+u_p.x*p.y+0.021*m.x)*pitch,p.y*rows+count*drift());
      vec2 h;
      vec2 d=fallingCell(st+u_seed.xw+9.32*k,k,count,h);
      float radius=0.018+0.033*z*z;
      float width=radius+0.43*opticalPixel()*pitch;
      float line=bell(d.x/width)*radius/width;
      float height=bell((d.y+0.059)/(0.072+0.069*h.y));
      float edge=1.0-smoothstep(0.16,0.235,length(d));
      float density=smoothstep(0.92,1.04,0.19+0.69*u_complexity+h.x);
      c+=rain*height*line*edge*density*(0.16+0.26*z+0.33*ray);
    }
    return u_pal[0]+exposeLight(c*u_p.z,fn);
  }
`;

// 77 - Broad sheet light behind cloud banks, shaped as a soft continuous swell.
const DISTANT_THUNDER_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    vec3 rain=gel(u_pal[1]),cold=gel(u_pal[2]),sky=gel(u_pal[3]);
    vec2 q=vec2(1.81,3.91)*p*u_p.x+u_seed.xy;
    float farCloud=stream(q+0.16*m,vec2(1.81,-0.38),drift()+0.14);
    float thunder=0.55+0.31*sin(2.0*t+u_seed.w)+0.14*sin(3.0*t);
    float storm=bell((p.x-0.37+0.28*sin(t))/u_p.y);
    float glow=storm*bell((p.y+0.012+0.19*farCloud)*4.82);
    vec3 c=rain*(0.027+0.047*exp2(1.84*farCloud));
    c+=cold*0.17*glow;
    c+=sky*glow*(0.29+1.18*thunder)*exp2(1.68*farCloud);
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 a=q*(0.81+0.57*k)+0.32*farCloud+12.1*k;
      a.y-=0.72*abs(brush(1.52*a+m+2.3*k));
      float clump=billow(a+0.53*orbit(t+k));
      float skyY=p.y+0.17-0.16*k+0.14*farCloud;
      float line=skyY+0.28*clump;
      float shadow=smoothstep(-0.11,0.12,line);
      float edge=bell(12.9*line);
      vec3 cloud=rain*(0.034+0.097*glow)*exp2(1.87*clump);
      cloud+=cold*edge*(0.091+0.36*glow*thunder);
      c=mix(c,cloud,0.74*shadow);
    }
    float ridge=0.072*billow(vec2(2.14*p.x,17.64)+u_seed.wz)-0.38;
    c=mix(c,rain*0.011,1.0-smoothstep(ridge-0.003,ridge+0.003,p.y));
    return u_pal[0]+exposeLight(c*u_p.z,fn);
  }
`;

// 78 - Drifting seed heads with luminous cores and soft radial filaments.
const DANDELION_AIR_SOURCE = WEATHER + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    vec3 grass=gel(u_pal[1]),sun=gel(u_pal[2]),seed=gel(u_pal[3]);
    vec2 key=p-vec2(-0.28*u_resolution.x/u_resolution.y,0.38)+0.028*m;
    float glow=exp(-length(key)*3.2);
    vec2 st=p*vec2(2.5,3.1)+u_seed.yx;
    float leaves=billow(st+0.24*m);
    vec3 c=grass*(0.016+0.033*exp2(2.23*leaves));
    c+=sun*(0.017+0.17*glow)*exp2(1.03*leaves);
    for(int i=0;i<4;i++){
      float k=float(i);
      float pitch=7.86-1.95*k;
      float count=3.0+mod(k,2.0);
      vec2 h;
      vec2 q=p*pitch+u_seed.zy+6.24*k;
      q.y+=u_p.x*sin(t+3.41*p.x+k);
      q.x-=count*drift();
      vec2 d=fallingCell(q.yx,k,count,h).yx;
      float aa=0.63*opticalPixel()*pitch;
      float size=(0.061+h.x*0.074)*u_p.y;
      vec2 v=turn(0.59*cos(t+4.71*h.y)+3.14*(h.x-0.55))*d;
      float w=0.052*size+aa;
      float stalk=bell((v.x-0.24*v.y)/w)*bell((v.y+0.38*size)/(0.643*size));
      float r=length(v);
      float angle=atan(v.x,v.y+0.00001);
      float spoke=0.59+0.41*cos(31.0*angle)*(1.0-smoothstep(0.07,0.326,aa/size));
      float head=bell((r/size-0.73)/(0.29+aa/size))*bell(angle*0.78)*spoke;
      float pod=spot((v+vec2(0.22,0.92)*size)/(0.15*size+aa));
      float dandelion=head+stalk*0.61+pod*1.31;
      float age=smoothstep(0.94,1.07,h.y+0.24+0.57*u_complexity);
      float edge=1.0-smoothstep(0.18,0.234,r);
      c+=seed*dandelion*age*edge*(0.89+0.76*glow)*size/(size+aa);
    }
    c+=stars(p+0.16*m,17.3,6.48,t,0.39,0.59,seed);
    return u_pal[0]+exposeLight(c*u_p.z,fn);
  }
`;

// 79 - Out-of-focus foliage opens irregular pockets of backlit canopy light.
const CANOPY_BOKEH_SOURCE = LENS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    vec3 leaf=gel(u_pal[1]),sun=gel(u_pal[2]),warm=gel(u_pal[3]);
    vec2 q=turn(0.51)*p;
    float flutter=stream(q*vec2(2.66,3.5)+u_seed.zy,vec2(0.77,0.48),drift()+0.15);
    vec2 r=p-vec2(0.21*u_resolution.x/u_resolution.y,0.341)-0.08*m;
    float key=exp(-3.24*length(r));
    float shaft=bell((r.x-0.58*r.y+0.084*flutter)*4.62);
    float woods=brush(q*vec2(7.1,0.94)+0.22*m+u_seed.xy);
    vec3 c=leaf*(0.019+0.037*exp2(2.91*woods))*exp2(1.34*flutter);
    c+=sun*(0.044*shaft+0.26*key)*exp2(1.11*flutter);
    c+=warm*0.053*shaft*exp2(1.69*woods);
    vec3 bokeh=bulbs(p+0.046*m,fn,1.62*u_p.x,0.33,0.86,0.24,0.57,true);
    c+=bokeh*u_p.z*(1.07+1.47*key);
    c+=stars(p+0.091*orbit(t),12.1,1.48,t,0.34+0.47*u_complexity,0.63,warm);
    return u_pal[0]+exposeLight(c*u_p.y,fn);
  }
`;

// 80 - Anisotropic ice facets, with soft refraction across their beveled seams.
const GLACIAL_PRISM_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    vec2 q=turn(0.47)*p*u_p.x+0.136*m;
    float aa=opticalPixel();
    float depth=billow(q*vec2(2.65,1.18)+u_seed.zy);
    vec3 base=gel(u_pal[1]),ice=gel(u_pal[2]),day=gel(u_pal[3]);
    vec3 c=base*(0.037+0.074*exp2(2.53*depth));
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 v=turn(0.7*sin(2.96*k)+0.068*cos(t+k))*q+u_seed.yw+2.183*k;
      v.x+=0.021*depth;
      float x=v.x*(0.84+0.31*k+u_complexity*0.72);
      vec2 h=hash22(vec2(floor(x),k));
      float edge=fract(x);
      float cut=edge-0.16-0.69*h.x;
      float w=1.21*aa*u_p.x;
      float light=bell((0.76*q.y+0.29*q.x+0.77*cos(t*1.0+4.53*h.x))*1.76);
      float seam=bell(cut/(0.0031+w))*0.008/(0.008+w);
      float frost=brush(v*vec2(79.2,5.11)+depth);
      float facet=exp(-abs(cut)*(5.62+4.1*h.y));
      float shard=bell((edge-0.531)*2.31);
      c*=1.0-0.39*shard;
      c+=ice*facet*(0.039+u_p.y*0.32*light)*(0.78+0.32*frost);
      c+=day*light*(0.137*seam+0.024*shard)*exp2(depth);
    }
    c+=stars(p+m*0.019,18.1,3.1,t,0.49+0.41*u_complexity,0.31,day);
    return u_pal[0]+exposeLight(c*u_p.z,fn);
  }
`;

// 81 - A widening channel with long bands of light broken into moving wakes.
const RIVER_REFLECTIONS_SOURCE = TERRAIN + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    float waterline=-0.066;
    float h=p.y-waterline;
    float aa=opticalPixel();
    float water=1.0-smoothstep(-aa,aa,h);
    float d=max(0.0,-h);
    vec2 ripples=p*vec2(7.1,79.48)+u_seed.zy+0.42*m;
    float ripple=brush(ripples+1.22*orbit(t))+0.46*brush(2.49*ripples+0.74*orbit(2.0*t));
    float reflection=abs(h)+water*(0.009+0.054*d)*ripple;
    float x=p.x+0.017*m.x+water*0.041*ripple;
    float sx=0.21*u_resolution.x/u_resolution.y+0.014*m.x;
    vec2 ray=vec2(x-sx,reflection-0.29);
    vec3 forestTint=gel(u_pal[1]),dawn=gel(u_pal[2]),day=gel(u_pal[3]);
    float glow=exp(-length(ray)*4.62);
    float sky=stream(vec2(p.x*2.31,reflection*9.51)+u_seed.xw,vec2(1.91,0.41),drift()+0.162);
    vec3 c=forestTint*0.034+dawn*0.142*exp2(1.41*sky)*exp(-2.14*reflection);
    c+=day*glow*(0.249+0.166*sky);
    c+=sunGlow(ray,day,0.014);
    for(int i=0;i<4;i++){
      float k=float(i);
      float xx=x+0.037*m.x*k;
      float base=0.17-0.06*k+0.069*sin(xx*2.14+2.82*k+u_seed.x);
      float hill=ridge(1.56*xx,k)*0.187;
      float y=reflection-base-hill;
      float edge=1.0-smoothstep(-aa,aa,y);
      if(i==3)edge=max(edge,forest(vec2(xx,y),92.41,1.8,aa));
      vec3 land=forestTint*(0.074-0.019*k)+dawn*(0.132-0.043*k)*(0.43+glow);
      c=mix(c,land,edge);
    }
    c*=1.0-water*0.52;
    c+=water*max(0.0,ripple)*dawn*0.36*bell((x-sx)*5.18);
    float cover=billow(vec2(p.x*7.62,d*14.13)+u_seed.yz);
    float bank=abs(p.x+0.084*cos(12.3*d)-0.12*sin(7.4*d))-u_p.x*(0.52+2.91*d)-0.034*cover-0.014*ripple;
    float grass=brush(vec2(p.x*144.0,d*22.6)+u_seed.zw);
    vec3 moss=forestTint*(0.016+0.022*exp2(2.19*cover))*(1.0+0.21*grass);
    moss+=dawn*0.037*bell((bank-0.032)*29.2)*exp2(1.46*cover);
    float nearBank=1.0-smoothstep(-0.009,0.007,h-0.097*bank-0.016*cover);
    float along=smoothstep(-0.021,0.011,bank+0.011*grass);
    c=mix(c,moss,nearBank*along);
    c+=dawn*water*0.077*bell(bank*48.71);
    return u_pal[0]+exposeLight(c*u_p.y,fn);
  }
`;

// 82 - High, stretched filaments peel away from an illuminated cirrus band.
const CIRRUS_HORIZON_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    vec3 deep=gel(u_pal[1]),sunset=gel(u_pal[2]),light=gel(u_pal[3]);
    float horizon=fn.y+u_p.x-1.0;
    vec2 lit=p-vec2(-0.24*u_resolution.x/u_resolution.y,0.52-u_p.x)-0.024*m;
    float glow=exp(-length(lit)*3.21);
    float warm=bell(horizon/(u_p.y*1.68));
    vec3 c=deep*(0.024+0.096*warm)+sunset*(0.017+0.22*warm)*(0.26+0.74*glow);
    c+=light*0.49*glow;
    c+=stars(p+0.018*m,22.7,7.9,t,0.18+0.27*u_complexity,0.62,light)*smoothstep(0.21,0.52,horizon);
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 v=turn(0.18+0.073*k)*p;
      vec2 q=v*vec2(1.47+k*0.64,11.2+4.83*k)+u_seed.yx+k*2.72;
      q.y+=0.89*brush(q*vec2(1.65,0.19)+m*0.31);
      float fibre=stream(q,vec2(1.63+1.14*k,0.23),drift()+0.19*k+0.17);
      float strand=brush(q*vec2(2.28,3.13)+0.54*orbit(t));
      float d=fibre+0.081*strand-0.162;
      float density=smoothstep(-0.12,0.41,d);
      float edge=bell(d*9.4);
      c=mix(c,deep*0.084+sunset*0.119*warm,density*0.84);
      c+=(light*0.047+sunset*0.079)*(0.37+0.92*glow)*edge;
    }
    float ridge=0.067*billow(vec2(4.81*p.x,3.91)+u_seed.wz);
    float dusk=1.0-smoothstep(-0.017,0.008,horizon-ridge);
    c=mix(c,deep*0.037+sunset*0.089*warm,dusk);
    float land=0.086*billow(vec2(p.x*3.37,11.41)+u_seed.yx)-0.079+0.091*p.x;
    c=mix(c,deep*0.019+sunset*0.029*warm,1.0-smoothstep(land-0.006,land+0.006,horizon));
    c=exposeLight(c*u_p.z,fn);
    return u_pal[0]+c+light*bell(length(lit)*57.31)*u_p.z;
  }
`;

// 83 - Overlapping circular wavefronts catch light over a rocky tide pool.
const TIDE_POOL_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    vec2 n=vec2(0);
    float ridge=0.0;
    vec3 floorTint=gel(u_pal[1]),water=gel(u_pal[2]),key=gel(u_pal[3]);
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k,u_seed.z));
      vec2 d=p-(h-0.5)*vec2(1.43,0.8)+0.039*m;
      float r=sqrt(dot(d,d)+0.0007);
      float arc=r*u_p.x*2.64-t*(2.0+mod(k,2.0))+u_seed.y;
      float fall=exp(-r/u_p.y);
      ridge+=sin(arc)*fall;
      n+=cos(arc)*d*fall/r;
    }
    vec2 q=(p+0.043*n)*6.42+u_seed.xy;
    float slate=billow(q+0.62*brush(q));
    float crack=abs(brush(q*1.3+0.27*slate));
    float mineral=0.41*bell((crack-0.062)*11.34);
    vec3 c=floorTint*(0.018+0.042*exp2(2.87*slate));
    c+=water*(0.16*mineral+0.15*bell((ridge-0.51)*4.7));
    float beam=spot((n-vec2(-0.28,0.61))*3.22);
    c+=key*(0.86*beam+0.019*bell(slate*14.2));
    c+=water*0.024*spot(p*1.46);
    c+=stars(p+0.031*m,19.8,7.82,t,0.56*u_complexity,0.33,key);
    return u_pal[0]+exposeLight(c*u_p.z,fn);
  }
`;

// 84 - Charcoal plates with glowing fractures and a low convection haze.
const VOLCANIC_HEARTH_SOURCE = STARS + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    vec2 m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift();
    vec3 stone=gel(u_pal[1]),ember=gel(u_pal[2]),core=gel(u_pal[3]);
    vec2 q=p*vec2(2.33,3.97)*u_p.x+u_seed.xy;
    float bed=billow(q);
    float chip=billow(q*2.3+0.45*bed);
    float grit=0.27*grainField(p,422.1)+0.15*brush(q*39.2);
    float seam=abs(brush(q+vec2(bed,chip)*0.49+0.093*m));
    float crack=abs(brush(q*2.1+0.43*chip+0.061*m));
    float vein=min(seam,1.81*crack+0.013);
    float current=stream(q+0.74*bed,vec2(1.44,-0.24),drift()+0.23);
    float temp=exp2(2.41*current+1.48*bed)*(0.81+0.19*sin(t+3.4*chip));
    float rim=bell(vein*28.6);
    float heat=exp(-8.6*vein);
    vec3 c=stone*(0.027+0.039*exp2(1.91*chip))*(1.0+grit);
    c+=ember*(0.26*heat+0.21*rim)*temp;
    c+=core*bell(vein*61.2)*temp*0.81;
    float smoke=stream(p*vec2(2.91,4.21)+u_seed.wz,vec2(0.61,1.92),drift()+0.38);
    c+=ember*(0.041+0.062*heat)*u_p.z*exp2(2.21*smoke);
    return u_pal[0]+exposeLight(c*u_p.y,fn);
  }
`;

type NatureStudy = Pick<LookManifest,
  'id' | 'slug' | 'name' | 'family' | 'composition' | 'defaultPaletteId' | 'params' | 'tags'
> & {
  readonly source: string;
  readonly rate: number;
  readonly winding: number;
};

function natureLook({ source, rate, winding, ...study }: NatureStudy): LookManifest {
  return {
    ...study,
    version: 2,
    channels: ['E', 'W'],
    nativeRate: rate,
    nativeWinding: winding,
    nativeOsc: 0,
    breatheThreshold: 0.025,
    boilThreshold: 2.4,
    bitrateBoost: 1.2,
    defaultFinishId: 0,
    fragmentSource: source,
    provenance: BEAM_SHADER_PROVENANCE,
  };
}

/** IDs 69–84 are permanent. Array position is not serialized. */
export const WAVE_ELEMENTS_NATURE_LOOKS: readonly LookManifest[] = Object.freeze([
  natureLook({
    id: 69, slug: 'deep-water-caustics', name: 'Deepwater Sun', family: 'current',
    composition: 'field', defaultPaletteId: 43, rate: 0.11, winding: 1,
    params: [
      param('scale', 'Caustic scale', 0.8, 2.3, 1.43, true),
      param('bend', 'Water distortion', 0.14, 0.62, 0.40, true),
      param('light', 'Focused light', 0.45, 1.25, 0.94, false),
    ],
    source: DEEP_WATER_SOURCE, tags: ['water', 'underwater', 'caustics', 'sunlight'],
  }),
  natureLook({
    id: 70, slug: 'campfire-embers', name: 'Campfire Embers', family: 'haze',
    composition: 'field', defaultPaletteId: 40, rate: 0.08, winding: 1,
    params: [
      param('rise', 'Ember lift', 0.75, 1.28, 0.99, true),
      param('size', 'Spark softness', 0.65, 1.45, 1.06, true),
      param('light', 'Ember light', 0.45, 1.25, 0.97, false),
    ],
    source: CAMPFIRE_SOURCE, tags: ['fire', 'embers', 'smoke', 'warm'],
  }),
  natureLook({
    id: 71, slug: 'rolling-valley-mist', name: 'Valley Mist', family: 'haze',
    composition: 'horizon', defaultPaletteId: 28, winding: 1, rate: 0.11,
    params: [
      param('ridges', 'Ridge scale', 0.68, 1.65, 1.04, true),
      param('depth', 'Mist depth', 0.56, 1.42, 0.95, true),
      param('light', 'Mist light', 0.38, 1.25, 0.88, false),
    ],
    source: VALLEY_MIST_SOURCE, tags: ['mountains', 'valley', 'fog', 'landscape'],
  }),
  natureLook({
    id: 72, slug: 'twilight-ocean-swell', name: 'Twilight Swell', family: 'current',
    composition: 'horizon', defaultPaletteId: 3, rate: 0.067, winding: 0.75,
    params: [
      param('horizon', 'Sea horizon', 0.40, 0.66, 0.51, true),
      param('light', 'Swell light', 0.45, 1.25, 0.96, true),
    ],
    source: TWILIGHT_SWELL_SOURCE, tags: ['ocean', 'waves', 'twilight', 'horizon'],
  }),
  natureLook({
    id: 73, slug: 'northern-curtains', name: 'Northern Curtains', family: 'current',
    composition: 'horizon', defaultPaletteId: 41, winding: 1, rate: 0.12,
    params: [
      param('folds', 'Curtain scale', 1.08, 3.05, 1.82, true),
      param('falloff', 'Curtain height', 0.054, 0.20, 0.113, true),
      param('light', 'Aurora light', 0.42, 1.25, 0.93, false),
    ],
    source: NORTHERN_CURTAINS_SOURCE, tags: ['aurora', 'ribbons', 'night', 'sky'],
  }),
  natureLook({
    id: 74, slug: 'gentle-snowfall', name: 'Gentle Snowfall', family: 'haze',
    composition: 'field', defaultPaletteId: 22, rate: 0.075, winding: 0.65,
    params: [
      param('drift', 'Crosswind', 0.38, 1.48, 0.88, true),
      param('size', 'Flake softness', 0.76, 1.48, 1.09, true),
      param('light', 'Snow light', 0.42, 1.25, 0.95, false),
    ],
    source: SNOW_DRIFT_SOURCE, tags: ['snow', 'winter', 'drift', 'particles'],
  }),
  natureLook({
    id: 75, slug: 'wind-carved-dunes', name: 'Wind-Carved Dunes', family: 'material',
    composition: 'horizon', defaultPaletteId: 44, winding: 1, rate: 0.105,
    params: [
      param('scale', 'Dune spacing', 0.68, 1.83, 1.07, true),
      param('light', 'Sand light', 0.46, 1.26, 0.98, true),
      param('dust', 'Windblown dust', 0.25, 1.27, 0.81, false),
    ],
    source: DUNE_WIND_SOURCE, tags: ['sand', 'desert', 'dunes', 'ripples'],
  }),
  natureLook({
    id: 76, slug: 'summer-rainfall', name: 'Summer Rainfall', family: 'current',
    composition: 'field', defaultPaletteId: 24, rate: 0.083, winding: 0.65,
    params: [
      param('slant', 'Rain slant', -0.32, 0.42, 0.18, true),
      param('length', 'Streak length', 0.027, 0.090, 0.056, true),
      param('light', 'Rain light', 0.42, 1.25, 0.99, false),
    ],
    source: SUMMER_RAIN_SOURCE, tags: ['rain', 'summer', 'streaks', 'warm'],
  }),
  natureLook({
    id: 77, slug: 'distant-thunder', name: 'Distant Thunder', family: 'haze',
    composition: 'horizon', defaultPaletteId: 46, winding: 1, rate: 0.077,
    params: [
      param('clouds', 'Cloud scale', 0.72, 1.8, 1.06, true),
      param('spread', 'Glow spread', 0.39, 1.20, 0.76, true),
      param('light', 'Sheet glow', 0.42, 1.12, 0.90, false),
    ],
    source: DISTANT_THUNDER_SOURCE, tags: ['storm', 'clouds', 'midnight', 'sheet-glow'],
  }),
  natureLook({
    id: 78, slug: 'dandelion-air', name: 'Dandelion Air', family: 'haze',
    composition: 'field', defaultPaletteId: 21, winding: 1, rate: 0.10,
    params: [
      param('drift', 'Seed drift', 0.24, 0.83, 0.55, true),
      param('size', 'Seed head size', 0.68, 1.38, 1.02, true),
      param('light', 'Pollen light', 0.40, 1.24, 0.92, false),
    ],
    source: DANDELION_AIR_SOURCE, tags: ['dandelion', 'pollen', 'motes', 'meadow'],
  }),
  natureLook({
    id: 79, slug: 'sunlit-canopy-bokeh', name: 'Canopy Bokeh', family: 'haze',
    composition: 'field', defaultPaletteId: 14, winding: 1, rate: 0.10,
    params: [
      param('size', 'Bokeh scale', 0.66, 1.39, 0.98, true),
      param('light', 'Canopy light', 0.42, 1.25, 0.93, true),
      param('rims', 'Bokeh rims', 0.18, 1.25, 0.70, false),
    ],
    source: CANOPY_BOKEH_SOURCE, tags: ['forest', 'canopy', 'bokeh', 'sunlight'],
  }),
  natureLook({
    id: 80, slug: 'glacial-prism', name: 'Glacial Prism', family: 'pane',
    composition: 'field', defaultPaletteId: 19, winding: 1, rate: 0.085,
    params: [
      param('scale', 'Crystal scale', 1.0, 2.6, 1.63, true),
      param('relief', 'Refraction', 0.14, 0.57, 0.31, true),
      param('light', 'Crystal light', 0.43, 1.25, 0.94, false),
    ],
    source: GLACIAL_PRISM_SOURCE, tags: ['ice', 'crystal', 'refraction', 'glacier'],
  }),
  natureLook({
    id: 81, slug: 'slow-river-reflections', name: 'River Reflections', family: 'current',
    composition: 'horizon', defaultPaletteId: 8, rate: 0.082, winding: 0.65,
    params: [
      param('width', 'Channel width', 0.28, 0.59, 0.43, true),
      param('light', 'Reflection light', 0.42, 1.25, 0.92, true),
    ],
    source: RIVER_REFLECTIONS_SOURCE, tags: ['river', 'reflections', 'water', 'current'],
  }),
  natureLook({
    id: 82, slug: 'cirrus-horizon', name: 'Cirrus Horizon', family: 'haze',
    composition: 'horizon', defaultPaletteId: 15, winding: 1, rate: 0.11,
    params: [
      param('height', 'Cloud height', 0.66, 0.87, 0.76, true),
      param('width', 'Cloud layer depth', 0.074, 0.20, 0.127, true),
      param('light', 'Cirrus light', 0.42, 1.25, 0.93, false),
    ],
    source: CIRRUS_HORIZON_SOURCE, tags: ['cirrus', 'clouds', 'sky', 'horizon'],
  }),
  natureLook({
    id: 83, slug: 'tide-pool-ripples', name: 'Tide Pool Ripples', family: 'current',
    composition: 'field', defaultPaletteId: 47, rate: 0.092, winding: 0.65,
    params: [
      param('spacing', 'Ring scale', 19.0, 38.0, 27.0, true),
      param('reach', 'Ripple reach', 0.27, 0.68, 0.46, true),
      param('light', 'Pool light', 0.44, 1.25, 0.92, false),
    ],
    source: TIDE_POOL_SOURCE, tags: ['tide-pool', 'ripples', 'water', 'coast'],
  }),
  natureLook({
    id: 84, slug: 'volcanic-hearth', name: 'Volcanic Hearth', family: 'material',
    composition: 'horizon', defaultPaletteId: 45, winding: 1, rate: 0.084,
    params: [
      param('scale', 'Fissure scale', 0.80, 2.02, 1.32, true),
      param('light', 'Fissure light', 0.42, 1.24, 0.94, true),
      param('haze', 'Heat haze', 0.20, 1.26, 0.80, false),
    ],
    source: VOLCANIC_HEARTH_SOURCE, tags: ['volcanic', 'lava', 'fire', 'stone'],
  }),
]);
