// SPDX-License-Identifier: Apache-2.0
import { STARS } from './cosmos.js';
import { glsl } from './shared.js';

// Perspective view of a deep-water swell. Integrate the slope of each
// wave packet analytically. Drop a packet as its projected frequency
// approaches the pixel pitch instead of letting it alias at the horizon.
export const WAVE_SLOPE = STARS + glsl`
  vec3 waveSlope(vec2 p,float span,float lengthScale,float t){
    vec2 q=p*lengthScale;
    vec2 slope=vec2(0);
    float crest=0.0;
    float phase=u_seed.x;
    vec2 v=vec2(-0.39,0.921);
    float amplitude=0.70;
    float wave=2.3;
    for(int i=0;i<17;i++){
      float k=float(i);
      v=mat2(-0.743,0.669,-0.669,-0.743)*v;
      vec2 axis=vec2(0.62*v.x,0.84+v.y*0.48);
      float w=wave*dot(q,axis)+phase-t*(1.0+floor(sqrt(wave)*0.84));
      float visible=1.0-smoothstep(1.34,4.67,span*lengthScale*wave);
      float gain=amplitude*visible;
      float h=sin(w);
      float s=cos(w)*(1.0+0.61*h);
      slope+=s*axis*gain;
      crest+=(h-0.29*s*s)*gain;
      q+=0.23*axis*s*gain/wave;
      phase+=6.1*u_seed.w+k*1.76;
      wave*=1.227;
      amplitude*=0.859+0.069*u_complexity;
    }
    return vec3(slope,crest);
  }
`;

const OCEAN = WAVE_SLOPE + glsl`
  vec3 seascape(vec2 fn, bool dusk) {
    float t=TAU*drift();
    float horizon=dusk?u_p.y:0.047;
    float waveHeight=dusk?u_p.z:18.6*u_p.x;
    float lengthScale=dusk?1.4:0.27*u_p.z;
    float aspect=u_resolution.x/u_resolution.y;
    float aa=1.0/u_resolution.y;
    vec2 p=framePoint(fn);
    vec2 center=dusk?vec2(u_p.x*aspect,horizon+0.094+0.019*sin(t)):vec2(-0.24*aspect,0.29+0.014*sin(t));
    vec2 sun=p-center;
    float light=exp(-2.8*abs(sun.x));
    float height=max(0.0,p.y-horizon);
    vec3 deep=gel(u_pal[1]),glow=gel(u_pal[2]),star=gel(u_pal[3]);
    deep*=min(1.0,0.36/max(0.01,luma709(deep)));
    glow*=min(1.0,0.43/max(0.01,luma709(glow)));
    if(!dusk)star=mix(glow,vec3(peak3(star)),0.79);

    vec2 wind=orbit(t)*reach();
    vec2 skyUV=(p+0.024*wind)*vec2(2.47,12.9)+u_seed.yy;
    float cirrus=stream(skyUV+0.57*brush(0.43*skyUV),vec2(2.65,0.33),drift()+0.18);
    float fog=exp(-height*5.69);
    float bank=smoothstep(-0.22,0.52,cirrus+(0.36-fog)*0.33);
    float silver=bell((cirrus+0.14)*6.3);
    vec3 sunset=mix(glow,star,0.24*light)*fog;
    vec3 sky=u_pal[0]+deep*(0.028+0.071*fog);
    sky+=sunset*(dusk?0.229:0.047)*(0.75+0.54*light);
    if(dusk){
      sky=mix(sky,deep*0.048+glow*0.013+star*0.156*light*fog,0.81*bank);
      sky+=star*0.043*silver*pow(light,0.42);
      sky+=glow*0.248*exp(-3.26*length(sun))*u_p.w;
      sky+=(star*0.073+glow*0.061)*silver*light;
    }else{
      sky+=glow*0.026*bank;
      sky+=stars(p+0.009*wind,23.4,7.9,t,0.27+0.38*u_complexity,0.66,star)*smoothstep(0.014,0.32,height);
    }
    float disk=1.0-smoothstep(0.021-aa,0.022+aa,length(sun));
    sky+=star*(2.65*disk+0.66*exp(-length(sun)*27.1)+0.066*exp(-length(sun)*5.2))*(1.0-0.68*bank);
    if(dusk){
      // Headlands become silhouettes against the warm horizon.
      for(int i=0;i<3;i++){
        float k=float(i);
        float rock=0.062*billow(vec2(p.x*4.15+u_seed.y,21.5*k+u_seed.w));
        float land=(0.13+rock-0.056*k)*smoothstep(0.16,0.59,0.5-fn.x+0.08*k);
        land+=0.022*bell((p.x-center.x-0.34)*10.0)*(0.42+9.74*rock);
        vec3 cliff=deep*(0.065-0.021*k)+glow*(0.057-0.017*k);
        sky=mix(sky,cliff,(1.0-smoothstep(land-aa,land+aa,p.y-horizon))*smoothstep(0.0,0.009,land));
      }
    }
    float depth=horizon-p.y;
    float z=max(0.0,depth);
    float inv=1.0/(0.092+z);
    vec2 plane=vec2(p.x,1.0)*inv+u_seed.zw+0.05*wind;
    float footprint=aa*inv*inv*1.23;
    vec3 waves=waveSlope(plane,footprint,lengthScale,t);
    vec2 slope=waves.xy*waveHeight;
    float breakUp=brush(plane*vec2(13.1,20.4)+2.1*waves.xy+1.43*orbit(t*3.0));
    float close=smoothstep(0.073,0.42,z);
    slope+=vec2(0.25,0.19)*breakUp*close*waveHeight;
    vec2 projected=vec2(sun.x,z-(center.y-horizon))+slope*vec2(0.31,0.236);
    float broad=spot(projected*vec2(4.8,2.41));
    float glints=spot(projected*vec2(25.1,13.8));
    float sparkle=spot(projected*vec2(46.5,39.0));
    float reflection=0.46+0.48*clamp(0.41+slope.y*0.59,0.0,1.0);
    float edge=exp(-2.91*z);
    vec3 water=u_pal[0]+deep*(0.011+0.103*reflection*edge);
    water*=exp2(0.42*breakUp*close+0.41*waves.z);
    vec3 fleck=mix(star,vec3(peak3(star)),0.42);
    if(dusk){
      water+=glow*(0.045+0.26*broad)*reflection*edge;
      water+=star*0.106*broad*u_p.w;
      water+=fleck*(1.41*glints+1.82*sparkle)*u_p.w;
    }else{
      float layer=brush(plane*1.85+0.23*slope+0.46*wind);
      float plankton=smoothstep(0.06,0.92,layer+0.63*waves.z+0.41*slope.y+0.29*breakUp*close)*smoothstep(0.037,0.29,z);
      float foam=bell((waves.z+0.39*layer-0.53)*3.48)*plankton;
      water+=glow*plankton*(0.23+0.87*foam)*u_p.y;
      water+=star*(0.013*broad+0.46*glints);
      water+=fleck*foam*(0.41+0.36*breakUp)*u_p.w;
      water+=stars(p+wind*0.046,38.7,3.8,t,0.58,2.1,star)*plankton;
    }
    water=mix(water,sky,0.59*exp(-z*125.0));
    vec3 color=mix(sky,water,smoothstep(-aa,aa,depth));
    float radius=length((fn-0.5)*vec2(0.94,1.15));
    float falloff=0.43+0.61*smoothstep(0.05,0.58,radius);
    float portrait=1.0-smoothstep(0.56,1.76,aspect);
    float lightKey=smoothstep(0.36,0.82,luma709(gel(u_pal[2])));
    float loss=dusk?0.16*lightKey+(0.36+0.069*lightKey)*portrait:0.26*portrait;
    return color*falloff*(1.0-loss*bell(p.y*2.81));
  }
`;

export const LAST_LIGHT = OCEAN + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return seascape(fn,true);}
`;

export const BIOLUMINESCENCE = OCEAN + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return seascape(fn,false);}
`;

export const TIDELINE = STARS + glsl`
  // Looking down from above the swash. Low frequencies describe the
  // beach, faster travelling ripples break up the leading edge of foam.
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=turn(-0.48)*framePoint(fn);
    float t=TAU*drift();
    vec2 seed=u_seed.xy;
    float shift=0.11+0.48*(u_p.x-0.5);
    float cove=0.29*brush(vec2(p.x*1.17,0.5)+seed)+0.12*brush(vec2(p.x*3.6,0.21)+seed);
    vec2 q=vec2(p.x,p.y+shift+u_p.y*cove);
    float swell=sin(t+2.44*p.x+u_seed.z);
    float current=0.045*swell+0.019*sin(t+8.39*p.x+u_seed.w);
    float d=q.y-current;
    float shoal=stream(q*vec2(3.7,5.5)+seed,vec2(1.12,-1.31),drift()+0.28);
    float foam=billow(q*vec2(12.1,23.8)+vec2(2.31*shoal,-current*18.1)+seed);
    float spray=brush(q*vec2(88.1,113.0)+seed+vec2(0.87*foam,-current*85.0));
    float edge=d+0.063*shoal+0.021*foam+0.004*spray;
    vec3 sea=gel(u_pal[1]),sand=gel(u_pal[2]),salt=gel(u_pal[3]);
    salt=mix(salt,vec3(1.0),0.76);
    sand=mix(sand,vec3(luma709(sand)),0.51);
    vec3 c=u_pal[0]+sand*(0.076+0.146*bell(d*5.16));
    c*=exp2(0.62*billow(q*vec2(4.6,8.4)+u_seed.wz));
    c+=sand*0.037*bell((edge+0.079)*33.7);
    float beach=1.0-0.49*bell((edge+0.033)*41.0);
    c*=beach*(1.0+(0.22+0.31*u_complexity)*grainField(p,842.0));
    float clear=0.54+0.41*bell((d-0.14)*5.3);
    vec3 water=sea*(0.061+0.28*bell(d*3.82))*exp2(1.51*shoal);
    water+=salt*(0.025+0.036*spray)*clear;
    float band=0.044+0.124*u_p.z;
    float lace=foam+0.42*shoal+0.24*spray;
    float churn=bell((edge-0.023)/band)*smoothstep(-0.23,0.62,lace);
    float threads=bell((edge-0.011-0.051*lace)*93.4);
    float aa=0.001+0.71/u_resolution.y;
    float curl=bell((edge-0.003)/(aa+0.0043))*(0.85+0.38*spray);
    float swash=0.17*bell((edge-0.017)*49.0)+0.54*threads+0.63*churn;
    float broken=bell((edge-0.32+0.092*shoal)*14.1)*smoothstep(0.02,0.81,lace);
    water+=salt*(0.46*curl+swash+0.43*broken);
    float glitter=cos(118.7*d+t+10.7*foam+9.2*shoal);
    float light=bell((p.x+0.49-0.079*swell)*4.29)*smoothstep(0.87,1.0,glitter);
    water+=salt*light*(0.72+spray)*u_p.w*1.24;
    c=mix(c,max(vec3(0),water),smoothstep(-aa-0.014,aa+0.006,edge));
    float bubbles=bell((edge+0.003+0.015*foam)/(0.0047+aa));
    c+=salt*(0.64*bubbles+0.13*bell((edge+0.019+0.014*spray)*146.0));
    c*=0.62+0.28*smoothstep(-0.08,0.5,d)+0.19*bell((p.x+0.54)*4.17);
    float knee=0.128+0.022*smoothstep(0.06,0.32,d);
    float y=luma709(c)/knee;
    return c*(1.0+0.063*y)/sqrt(1.0+y*y);
  }
`;
