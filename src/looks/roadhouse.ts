// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE, FINE_DUST } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';

// Two crossing bridges at soundcheck. Survey each aperture in native
// pixels (centre, major radius, projected tilt). Each gobo turns behind
// the glass, so the housing stays bolted to the truss as the light moves.
export const ROADHOUSE = STILL_LIFE + FINE_DUST + LIGHT_MOTION + glsl`
  vec4 fresnel(int i){
    if(i==0)return vec4(341,702,91,0.477);
    if(i==1)return vec4(801,633,54,0.673);
    if(i==2)return vec4(1212,468,23,0.779);
    if(i==3)return vec4(1355,373,16,0.789);
    if(i==4)return vec4(1461,281,9,0.87);
    if(i==5)return vec4(1504,244,8,0.94);
    if(i==6)return vec4(1530,218,6,0.97);
    if(i==7)return vec4(1061,848,11,0.01);
    if(i==8)return vec4(1179,825,11,0.09);
    if(i==9)return vec4(1313,809,11,0.05);
    if(i==10)return vec4(1429,789,12,0.11);
    return vec4(1588,765,13,0.11);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=min(1.21,lightTravel(1.17));
    float edge=u_resolution.x/u_resolution.y;
    float large=smoothstep(1.731,4.713,edge);
    float focus=swingAt(u_seed.x,phase,travel);
    float zoom=1.043+0.191*(u_p.x-2.24)+0.31*large;
    float span=941.0*edge/zoom;
    float fit=smoothstep(0.519,1.711,edge);
    float bias=mix(397.0,813.0,fit)+11.0*focus;
    float left=max(4.0,min(bias-0.5*span,1667.0-span));
    float start=left+0.5*span;
    float height=470.5+253.0*(zoom-1.0);
    vec2 p=camera(fn,vec2(0.5),vec2(start,height),zoom);
    float aa=detailFootprint(zoom);
    float wing=smoothstep(0.0,197.0,span-1671.0);
    float corner=wing*smoothstep(1363.0,1671.0,p.x)*smoothstep(431.0,691.0,p.y);
    vec3 plate=negativeAt(p,plateFootprint(zoom))*(1.0-0.931*corner);
    vec3 field=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(field,vec3(3.713,2.37,1.79)));
    float dust=fineDust(p/941.0,u_theta,aa/941.0);
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]);
    vec3 silver=mix(warm,cool,0.537+0.271*focus);
    float glint=bell((p.x-739.0*(1.0+focus))*0.0029);
    vec3 steel=roomLight(plate,0.193);
    vec3 c=steel*(0.391+0.287*glint+0.39*silver);
    c+=plate*mix(cool,warm,smoothstep(337.0,1311.0,p.x))*air*0.131;
    float bright=0.0;
    float iris=1.0+2.27*(u_p.y-1.0);
    for(int i=0;i<12;i++){
      vec4 lamp=fresnel(i);
      vec2 d=p-lamp.xy;
      bool rear=i>6;
      float k=float(i);
      float turnAt=1.63*k+u_seed.z;
      float pulse=swingAt(turnAt,phase,travel);
      float level=(0.137+0.857*smoothstep(-1.0,1.0,pulse))*(rear?1.0-0.937*corner:1.0);
      float drift=swingAt(turnAt+1.97,2.0*phase,travel);
      vec3 gelColor=i==0||i==3||i==5||rear?cool:warm;
      float r=lamp.z;
      vec2 axis=normalize(vec2(lamp.w,1.0));
      vec2 lens=vec2(dot(d,vec2(axis.y,-axis.x)),dot(d,axis));
      vec2 opening=lens/vec2(r,r*(i==0?0.417:rear?0.611:0.371));
      float distance=length(opening);
      float glass=(1.0-smoothstep(0.57,1.21+aa/r,distance))*smoothstep(0.031,0.369,plate.g);
      float along=lens.y;
      float fall=max(0.0,along);
      float side=lens.x-0.077*fall*drift;
      float width=(r+fall*(i==0?0.247:rear?0.117:0.159))*iris;
      float u=side/width;
      float mask=0.57*bell(u*1.273)+0.43*(1.0-smoothstep(0.619,1.13,abs(u)));
      float beam=mask*smoothstep(r*0.097,r*0.611+aa,along);
      float contour=0.87+0.049*cos(17.01*u+drift)+0.161*bell(1.93*u+0.21*focus);
      float decay=(r+36.0)/(r+36.0+0.269*fall);
      float fog=(0.177+0.271*air+2.57*dust)*contour;
      float lip=smoothstep(-0.613*r,0.179*r,along);
      float leak=smoothstep(-0.39*r,0.47*r,along);
      float bounce=spot(d/(1.427*r))*(0.081+0.919*lip)+0.183*spot(d/(2.93*r))*leak;
      float flare=spot(d/vec2(2.81*r+12.0,0.173*r+1.37*aa))*r/(r+aa);
      flare*=smoothstep(0.43,1.0,level)*smoothstep(12.0,45.0,r);
      float body=0.193*bounce+0.029*flare+beam*decay*fog;
      c*=1.0-glass*(1.0-level)*0.763;
      c+=gelColor*level*body*(rear?0.639:1.0);
      c+=mix(gelColor,vec3(1),0.53)*level*glass*1.37;
      bright=max(bright,glass*level);
    }
    // More fixtures beyond the crop light the haze from the same
    // angle as the lamps at the end of the first bridge.
    float tail=wing*smoothstep(1393.0,2091.0,p.x);
    float ray=p.x-1821.0-0.937*p.y+57.0*focus;
    float spread=47.0+p.y*0.119;
    float streak=bell(ray/spread)+0.617*bell((ray-331.0)/(1.43*spread));
    float rake=bell((ray-631.0-0.173*p.y)/(1.77*spread));
    c+=mix(cool,warm,0.47+0.43*focus)*air*(0.0037+0.0031*tail);
    c+=(warm*(0.053+0.027*focus)*streak+cool*0.037*rake)*tail*air;
    float y=luma709(c);
    float stop=0.144+bright*0.847;
    return c*inversesqrt(1.0+(y/stop)*(y/stop));
  }
`;
