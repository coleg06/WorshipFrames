// SPDX-License-Identifier: Apache-2.0
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';

// The limestone crossing is close to the camera. The smaller rose and
// the blind gallery sit behind it on a separate plane in the transept.
const CROSSING = STILL_LIFE + glsl`
  const vec2 roseCenter=vec2(836.0,327.0);
  float depthScale() {
    float aspect=u_resolution.x/u_resolution.y;
    float view=min(1.0,max(0.389,0.771*aspect));
    return max(view,aspect*941.0/1672.0)*(1.0+0.16*(u_p.z-0.6));
  }
  vec2 crossing(vec2 fn) {
    float scale=depthScale();
    float height=941.0/scale;
    float top=clamp(roseCenter.y-0.231*height,0.0,max(0.0,941.0-height));
    return camera(fn,vec2(0.5,1.0),vec2(roseCenter.x,top),scale);
  }
  float windowScale() {
    float aspect=u_resolution.x/u_resolution.y;
    float narrow=1.0+0.097*(1.0-smoothstep(0.53,1.17,aspect));
    return u_p.y*min(narrow,1.157/depthScale())/(0.61+0.39*u_p.z);
  }
  vec2 fromRose(vec2 p) {
    return (p-roseCenter)/(vec2(127,113)*windowScale());
  }
  float cycle() { return max(u_osc,1.0); }
  vec2 cloudOpening() {
    float t=cycle()*u_theta+0.137*u_seed.w;
    return vec2(0.741*sin(t),0.413*cos(t+0.11)+0.279*sin(u_theta));
  }
  float admit(vec2 q,vec2 gap) {
    return 0.21+1.617*spot((q-gap)*vec2(1.49,2.03))
        +0.511*bell(7.37*(q.x+0.29*q.y-0.93*gap.x+0.517));
  }
`;

export const TRANSEPT_AIR = CROSSING + MOVING_AIR + glsl`
  vec3 paintedAir(vec2 p,vec2 gap,float pixel) {
    // Light through a round, leaded window. Integrate only as far
    // as the top of the arch, with a slight spread into the nave.
    vec2 v=fromRose(p);
    float azimuth=0.427+0.073*gap.y;
    vec2 down=vec2(-sin(azimuth),cos(azimuth));
    float depth=dot(v,down);
    float spread=1.0+0.149*max(0.0,depth);
    float x=dot(v,vec2(down.y,-down.x))/spread;
    if(abs(x)>=1.0 || depth< -1.0) return vec3(0);
    float chord=sqrt(max(0.0,1.0-x*x));
    float visible=clamp(depth+chord,0.0,2.0*chord);
    vec3 haze=vec3(0);
    for(int i=0;i<11;i++){
      float h=(float(i)+0.5)*visible/11.0-chord;
      vec2 q=vec2(down.y,-down.x)*x+down*h;
      vec2 entry=roseCenter+q*vec2(127,113);
      float lod=log2(4.1+pixel+3.39*(depth-h));
      vec3 color=textureLod(u_material,entry/vec2(1672,941),lod).rgb;
      haze+=color*admit(q,gap);
    }
    float flute=brush(vec2(19.0*x+0.47*gap.x,u_seed.z));
    float falloff=exp2(0.539*flute/spread-0.379*max(0.0,depth));
    return haze*falloff*(visible/11.0);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=crossing(fn);
    vec2 gap=cloudOpening();
    float pixel=detailFootprint(depthScale())/windowScale();
    vec3 light=paintedAir(p,gap,pixel);
    vec2 fog=p*vec2(0.0033,0.0041)+u_seed.xw;
    float veil=carry(fog,vec2(1.83,-0.937),0.153);
    float curls=carry(fog*2.871+veil*0.63,vec2(3.13,-1.137),0.393);
    return min(vec3(1),sqrt((light*0.701+vec3(0.0011,0.0017,0.0037))*exp2(1.57*veil+0.91*curls)));
  }
`;

export const TRANSEPT_GLOW = CROSSING + FINE_DUST + WINDOW_DYES + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float scale=depthScale();
    float width=windowScale();
    vec2 p=crossing(fn);
    float aa=plateFootprint(scale);
    vec2 across=fromRose(p);
    float r=length(across);
    // Seen from farther down the nave, the columns continue below
    // the lower gallery. Follow the flutes until they disappear in
    // shadow, without repeating a capital or stretching its edge.
    float extra=max(0.0,941.0/scale-941.0);
    float feather=1.0+51.0*smoothstep(0.0,171.0,extra);
    float drop=max(0.0,p.y-941.0+feather);
    float foot=drop/(drop+feather);
    float slide=drop*foot;
    float shift=(836.0-p.x)*0.000239*slide;
    vec2 wall=vec2(p.x+shift,p.y-slide);
    vec3 room=negativeAt(wall,aa+0.023*slide)*exp(-drop*0.00397);
    float inner=length((p-roseCenter)/vec2(127,113))/max(1.0,width);
    // Sample a single rose at its new distance. Use the surrounding
    // shadowed reveal to join it to the gallery behind the close arch.
    if(inner<1.33){
      vec2 window=roseCenter+vec2(127,113)*across*min(1.0,1.37/max(r,0.01));
      vec3 pane=negativeAt(window,aa/width);
      room=mix(pane,room,smoothstep(1.13,1.33,inner));
    }
    float time=cycle()*u_theta;
    vec2 gap=cloudOpening();
    float central=1.0-smoothstep(0.97,1.17,r);
    float clear=admit(across,gap);
    float x=abs(p.x-836.0);
    float side=smoothstep(661.0,733.0,x);
    vec3 air=texture(u_lightField,fn).rgb;
    vec3 haze=mix(air*air,stainedGlass(air*air),0.811);
    room=mix(room,stainedGlass(room),0.831*max(central,side));
    float warmth=1.0-smoothstep(433.0,1239.0,p.x);
    vec3 shade=mix(vec3(0.071,0.123,0.347),gel(u_pal[1]),0.273);
    vec3 cold=mix(vec3(0.357,0.539,1.0),gel(u_pal[2]),0.173);
    vec3 ruby=mix(vec3(1.0,0.31,0.163),gel(u_pal[3]),0.147);
    vec3 gold=mix(vec3(1.0,0.773,0.407),gel(u_pal[3]),0.179);
    vec3 sun=mix(cold,gold,warmth);
    float beam=bell((p.y+0.617*x-713.0-191.0*gap.x)/171.0);
    float rim=smoothstep(0.007,0.097,peak3(room))*(1.0-side)*(1.0-central);
    float glow=0.397+1.137*beam+0.39*gap.y;
    vec3 c=roomLight(room,0.173)*0.513;
    float arcade=smoothstep(119.0,280.0,p.y-0.717*x)*(1.0-central);
    arcade*=1.0-smoothstep(317.0,417.0,x);
    c+=room*mix(cold,gold,0.43)*arcade*(4.93+0.89*gap.y);
    c+=shade*(0.007+0.009*glow);
    c+=sun*room*rim*(0.393+1.87*beam)*u_p.w;
    c+=room*(side*glow+central*(0.071+1.87*clear))*u_p.x;
    vec3 bounce=mix(mix(cold,ruby,warmth),gel(u_pal[1]),0.277);
    c+=bounce*glow*side*(0.029+0.97*room.r)*u_p.x;
    c+=mix(ruby,cold,0.591)*spot(across*0.699)*clear*0.013*u_p.x;
    c+=haze*(0.117+0.769*u_p.x)*(1.0-0.73*central);
    float dust=dustAt(p/941.0,time+0.411*sin(u_theta),detailFootprint(scale)/941.0,u_complexity);
    c+=mix(gold,cold,0.591)*dust*(0.023+0.971*peak3(haze)+side*0.191);
    float y=luma709(c);
    float border=smoothstep(0.317,0.51,abs(fn.x-0.5));
    float knee=0.143+0.271*border+0.391*smoothstep(0.63,0.907,fn.y);
    knee+=0.397*central;
    return c/(1.0+y/knee);
  }
`;
