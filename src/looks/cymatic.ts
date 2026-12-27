// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// Shallow water on a vibrating plate. Several circular modes share
// the bath. Reflect the windows across the actual wave normal, then
// integrate the reflected footprint before resolving the highlights.
export const BASIN = FOUNDRY + glsl`
  vec2 surface(vec2 q,float span,float frequency,float t,float travel){
    vec2 slope=vec2(0.0);
    float r=length(q);
    float w=0.79+0.21*swingAt(u_seed.z,t,travel);
    for(int i=0;i<5;i++){
      float k=float(i);
      float angle=k*(TAU/5.0)+u_seed.z;
      vec2 source=span*vec2(cos(angle),sin(angle));
      vec2 radial=q-source;
      float d=sqrt(dot(radial,radial)+0.0037);
      float echo=swingAt(0.69*k+u_seed.x,-t,travel);
      float phase=frequency*d+0.217*echo+0.29*k;
      float forward=swingAt(phase,2.0*t,travel);
      float back=swingAt(phase*1.037+0.31,-2.0*t,travel);
      float crest=(forward+0.371*back)*inversesqrt(1.0+2.3*d);
      slope+=radial/d*crest*(0.91+0.21*echo);
    }
    float cap=sqrt(r*r+0.0021);
    float ring=swingAt(cap*frequency*1.21+u_seed.y,-3.0*t,travel);
    slope+=q/cap*ring*w;
    return slope;
  }
  vec2 crossSea(vec2 q,float t,float travel,float area) {
    vec2 slope=vec2(0);
    float freq=13.731;
    // Two weak swells refract the shorter ripples. Keep the
    // high-frequency tails from beating into a stationary net.
    q+=0.023*vec2(sin(4.37*q.x+3.91*q.y+0.39*sin(t)*travel),
                  cos(3.79*q.y-6.13*q.x+0.31*cos(t)*travel-0.31*travel));
    vec2 axis=vec2(0.49,0.8717);
    float amp=0.043;
    for(int i=0;i<11;i++){
      float k=float(i);
      float phase=dot(axis,q)*freq+0.391*u_seed.x*k+0.731*k*k;
      float speed=1.0+floor(0.41*k);
      float strength=amp*bell(0.51*area*freq);
      slope+=strength*axis*swingAt(phase,t*speed,travel);
      axis=mat2(-0.7373689,0.6754903,-0.6754903,-0.7373689)*axis;
      freq*=1.421;
      amp*=0.809-0.073*smoothstep(1.0,7.0,k);
    }
    return slope;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(), travel=boundedTravel(1.073,1.071);
    vec2 m=lampOrbit(0.193*u_seed.z,t,travel);
    vec2 n=lampOrbit(0.591+0.097*u_seed.x,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float gate=clamp(pow(aspect/1.779,0.491),0.547,1.719);
    vec2 p=framePoint(fn)/gate;
    float tilt=0.061+0.029*n.x;
    vec2 shot=turn(tilt)*(p-vec2(0.113+0.061*m.x,0.027*m.y));
    float height=1.457;
    float zoom=2.587;
    vec3 incoming=normalize(vec3(shot.x,shot.y-height,zoom+0.539*shot.y));
    float focus=height/max(0.219,height-shot.y);
    vec2 q=vec2(shot.x*focus,1.971*shot.y*focus);
    q=turn(0.113*m.y)*q;
    float size=max(length(dFdx(q)),length(dFdy(q)))*(1.0+1.35*u_cameraSafe);
    float range=abs(shot.y-0.079*shot.x-0.097-0.071*m.y);
    float circle=0.017*range*range;
    float area=length(vec2(size,circle*focus*focus));
    float span=0.091+0.431*u_p.x;
    float frequency=21.1+17.3*u_complexity;
    vec2 swell=crossSea(q,t,travel,area);
    q+=0.017*swell+0.023*vec2(sin(6.71*q.y+0.391*m.y),sin(5.13*q.x+0.57*m.x));
    vec2 slope=surface(q,span,frequency,t,travel);
    vec2 gradient=swell+0.081*slope*bell(0.37*area*frequency);
    vec3 normal=normalize(vec3(-gradient.x,1.0,-gradient.y));
    vec3 light=reflect(incoming,normal);
    light.xz=turn(0.117+0.117*n.y)*light.xz;
    float rough=0.0137+0.173*range*range;
    float cone=0.57*length(fwidth(light))*(1.0+1.35*u_cameraSafe);
    float footprint=length(vec3(rough,cone,min(0.539,area*1.79)));
    vec3 room=shopWindow(light,max(0.151,footprint));
    vec3 deep=gel(u_pal[1]);
    vec3 wave=gel(u_pal[2]);
    vec3 rim=gel(u_pal[3]);
    vec3 lamp=lampColour();
    vec3 dawn=dispersed(u_pal[2],-0.971);
    float cosine=clamp(-dot(incoming,normal),0.0,1.0);
    float fresnel=0.021+0.979*pow(1.0-cosine,5.0);
    float bank=softTrace(light.y-0.091-0.073*light.x,0.147,footprint);
    float sun=studioBox(light,normalize(vec3(0.171,0.33,0.91)),0.051,footprint);
    float tint=studioBox(light,normalize(vec3(-0.449,0.419,0.911)),0.097,footprint);
    float sky=studioBox(light,normalize(vec3(-0.71,0.53,0.491)),0.47,footprint);
    float window=studioBox(light,normalize(vec3(0.187,0.331,0.87)),0.131,footprint);
    vec3 image=workshopDye(room,mix(wave,dawn,0.279),rim,lamp);
    float incidence=0.241+1.53*fresnel;
    float level=0.157+1.271*u_p.y;
    float reach=1.0-smoothstep(0.007,0.033,area);
    vec3 c=deep*(0.0077+0.027*sky);
    vec3 shine=0.73*image+wave*0.047*sky+lamp*3.439*sun;
    shine+=mix(dawn,rim,0.831)*0.83*tint+wave*0.039*bank;
    shine+=mix(lamp,wave,0.711)*0.419*window;
    vec3 brass=mix(dawn,vec3(1.0,0.439,0.137),0.717);
    float spark=studioBox(light,normalize(vec3(-0.361,0.479,0.913)),0.0371,footprint);
    shine+=brass*(5.13*spark+tint*0.39);
    float tiltLight=0.391+0.73*smoothstep(-0.317,0.239,shot.y);
    c+=level*tiltLight*mix(wave*0.017,incidence*shine,0.31+0.69*reach);
    float edge=length((fn-0.5)*vec2(1.091,1.719));
    float wing=smoothstep(0.239,0.719,edge);
    float high=smoothstep(0.183,0.413,abs(fn.y-0.5));
    float catchLight=0.27*window+0.31*tint+0.57*max(sun,spark);
    float hot=catchLight*catchLight;
    float cap=0.111+wing*(0.019+0.531*high*high+0.513*hot);
    c+=u_pal[0]*0.291;
    float meter=luma709(c)/cap;
    // As a reflection reaches the shoulder, retain the fine
    // gradation in the source. Only a near mirror turns silver.
    float silver=0.411*smoothstep(0.931,3.31,meter);
    vec3 exposed=mix(c,vec3(luma709(c)),silver);
    return exposed/(0.951+0.179*meter+0.891*meter*meter/(1.0+meter));
  }
`;