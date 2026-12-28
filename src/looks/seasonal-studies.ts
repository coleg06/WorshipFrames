// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FILM_PIXEL } from './film-gate.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// A row of pendant lamps hung on braided cable in a dark concert hall.
// All measurements in a lamp's own frame use the radius of the globe.
// The wire, holder, loop of tungsten and glass turn about the same pin.
export const LAMP_CURTAIN = SPECTRAL_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  float rimOfLamp(float x,float w,float aa){
    return smoothstep(-w-aa,-w+aa,x)-smoothstep(w-aa,w+aa,x);
  }
  float fineLine(float d,float radius,float footprint){
    float r=inversesqrt(radius*radius+footprint*footprint);
    return radius*r*bell(d*r);
  }
  // The brass, glass stem and wire cage share a material atlas. The
  // socket rotates with the cable, the filament sits behind the front
  // surface and the two glass highlights face the room, not the cable.
  vec3 bulbAt(vec2 q,float lod) {
    vec2 pixel=vec2(511.0,1047.0)+q*vec2(419.0,-419.0);
    return textureLod(u_material,pixel/vec2(1024,1536),lod).rgb;
  }
  vec3 wallReflections(vec3 r,float footprint,vec3 trim){
    float edge=0.023+1.391*footprint;
    float wall=1.0-smoothstep(-0.11,0.51,r.z);
    float bars=0.673+0.319*sin(31.1*r.x+7.321*r.y)*exp(-8.31*footprint);
    float a=rimOfLamp(r.x+0.923,0.061,edge)*rimOfLamp(r.y-0.217,0.239,edge);
    float b=rimOfLamp(r.x-0.903,0.073,edge)*rimOfLamp(r.y-0.331,0.227,edge);
    float strip=fineLine(r.x+0.831,0.021,edge)*rimOfLamp(r.y-0.137,0.337,edge);
    float kick=fineLine(r.y+0.673,0.093,edge)*rimOfLamp(r.x-0.357,0.273,edge);
    float softbox=0.237+0.763*bell((r.y-0.177)*7.91);
    return wall*(vec3(0.793,0.871,1.0)*(0.537*a*bars*softbox+0.613*strip)+trim*(0.319*b*bars+0.153*kick));
  }
  void brassPendant(inout vec3 c,vec2 p,vec2 pin,float span,vec2 axis,float radius,
                    vec3 brass,vec3 lamp,float gain,float weight,float px,float hand) {
    vec2 d=p-pin;
    vec2 ray=vec2(dot(d,vec2(axis.y,-axis.x)),dot(d,axis)+span);
    vec2 q=ray/radius;
    float aa=px/radius;
    float line=0.041*weight;
    float cap=smoothstep(2.117-aa,2.263+aa,q.y);
    float cord=rimOfLamp(q.x,line,aa)*cap;
    float edge=fineLine(q.x+0.713*line,0.31*line,aa);
    float braid=0.71+0.27*sin(41.1*q.y+0.57*sin(91.3*q.x))*exp(-31.7*aa);
    c=mix(c,brass*(0.009+0.081*edge)*braid,cord);
    if(max(abs(q.x),abs(q.y))>5.0)return;
    float lod=log2(max(1.0,473.0*aa));
    float r=length(q);
    vec3 heat=gain*lamp;
    if(q.y>0.907-aa && q.y<2.341+aa && abs(q.x)<0.5+aa){
      // A turned, fluted socket, two knurled rings and a rolled lip.
      float neck=0.139-0.039*smoothstep(2.097,2.247,q.y);
      float w=mix(0.357,0.191,smoothstep(1.881,2.047,q.y));
      w=mix(w,neck,smoothstep(2.073,2.109,q.y));
      w=mix(w,0.067,smoothstep(2.201,2.291,q.y));
      w+=0.034*rimOfLamp(q.y-1.273,0.437,aa);
      w+=0.073*rimOfLamp(q.y-1.127,0.057,aa);
      float housing=rimOfLamp(q.x,w,aa)*smoothstep(1.073-aa,1.097+aa,q.y);
      float top=1.0-smoothstep(2.213,2.309,q.y);
      float neckGlass=rimOfLamp(q.x,0.357,aa)*rimOfLamp(q.y-1.019,0.088,aa);
      vec3 metal=bulbAt(q*vec2(hand,1),lod);
      float spec=bell((q.x+0.147+axis.x*0.61)*17.17);
      c*=1.0-0.959*housing*top;
      c+=max(neckGlass,housing)*top*metal*(brass*0.557+vec3(0.139+0.739*spec)+heat*0.171);
    }
    if(r<1.0+3.07*aa){
      // View and normal in the fixed stage frame.
      vec2 globe=(d+axis*span)/radius;
      vec3 n=normalize(vec3(globe,sqrt(max(0.00001,1.0-r*r))));
      vec3 eye=normalize(vec3(-0.571*p,1.0));
      vec3 ref=reflect(-eye,n);
      vec3 back=reflect(-eye,vec3(-n.xy,n.z));
      float fresnel=pow(1.0-clamp(dot(n,eye),0.0,1.0),3.0);
      float front=1.0-smoothstep(1.0-aa,1.0+aa,r);
      float rim=fineLine(r-0.959,0.019,aa);
      float caustic=fineLine(r-0.919,0.029,aa);
      vec3 room=wallReflections(ref,aa,brass)+0.31*wallReflections(back,aa*1.47,brass);
      c*=1.0-front*(0.171+0.493*fresnel);
      c+=room*front*(0.391+1.317*fresnel);
      c+=rim*brass*(0.079+0.439*max(0.0,n.x-0.391*n.y));
      c+=heat*vec3(1.0,0.53,0.21)*(caustic*0.137+rim*0.719)*max(0.0,-n.y);
      // The view through the shell shifts the far wires relative to
      // the front. Filament emission follows the wound copper detail.
      vec3 through=refract(-eye,n,0.683);
      vec2 slip=0.079*(through.xy+eye.xy)*(1.0-n.z);
      vec2 inner=q+vec2(dot(slip,vec2(axis.y,-axis.x)),dot(slip,axis));
      float cage=(1.0-smoothstep(0.377,0.523,abs(inner.x)))*smoothstep(-0.727,-0.631,inner.y);
      float wire=cage*rimOfLamp(inner.y,0.541,0.073);
      vec2 glass=inner*vec2(hand,1);
      vec3 stem=bulbAt(glass,lod);
      vec3 diffusion=bulbAt(glass,max(lod+0.771,4.47));
      cage*=1.0-smoothstep(0.891,0.977,inner.y);
      vec3 warm=vec3(1.0,0.611,0.173);
      float current=max(0.0,stem.r-0.571*stem.b);
      c+=stem*cage*(0.53+0.61*max(0.0,axis.x+0.317));
      float halo=max(0.0,diffusion.r-0.571*diffusion.b);
      c+=wire*current*heat*mix(warm,vec3(1.0),0.317)*4.071;
      c+=halo*cage*heat*warm*1.219;
      c+=wire*pow(current,1.83)*mix(lamp,vec3(1),0.717)*gain*5.271;
      float lampCore=spot((inner+vec2(0.0,0.07))*vec2(2.11,1.693));
      c+=warm*heat*lampCore*0.237*front;
    }
    float y=length(vec2(q.x,q.y+0.117));
    c+=heat*vec3(1,0.239,0.049)*(0.127*bell(y*1.313)+0.063*bell(y*0.713)+0.021*bell(y*0.493));
  }

  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.217,1.13);
    vec2 draft=lampOrbit(u_seed.x,t,travel);
    vec2 sway=lampOrbit(u_seed.y+1.19,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float fit=min(1.0,0.771*aspect);
    float px=0.811*opticalPixel();
    float pitch=3.19+6.119*u_p.y;
    float weight=0.539+1.297*u_p.z;
    float swing=(0.047+0.133*u_p.x)*fit;
    float power=0.231+1.413*u_p.w;
    vec3 teal=gel(u_pal[1]),blue=gel(u_pal[2]);
    vec3 key=lampColour();
    vec3 hot=mix(key,vec3(1,0.511,0.17),0.817);
    vec3 brass=mix(blue,vec3(1,0.371,0.107),0.847);
    float edge=smoothstep(0.071,0.481,abs(fn.x-0.5));
    float fog=brush(2.413*p+draft*0.331+u_seed.zy);
    float balance=0.5+0.417*sin(p.x*3.19-1.77+0.519*sway.x);
    vec3 tint=mix(teal,blue,balance);
    float loft=brush(p*vec2(5.139,2.39)+u_seed.xz);
    vec3 ambient=vec3(0.117*bell(1.71+3.91*p.x)+0.041*bell(1.311-4.37*p.x));
    ambient*=exp2(1.317*loft+0.817*fog);
    vec3 c=u_pal[0]*0.279+tint*(0.007+0.017*edge)*exp2(fog*1.53);
    c+=(0.079+0.327*edge)*ambient*mix(tint,hot,0.317);
    c+=teal*0.027*spot((p-vec2(0.231*draft.x,0.49))*vec2(1.31,4.7));
    // Resolve the nearest suspension in each plane by projecting
    // back to the pin rail. No cable slides over its pivot.
    for(int i=0;i<4;i++){
      float j=float(i);
      float frequency=pitch*(0.511+0.231*j)*(0.673+0.713*u_complexity);
      float width=1.0/frequency;
      float phase=u_seed.z+1.751*j;
      float angle=swing*(0.461+0.133*j)*swingAt(phase,t,travel);
      vec2 axis=vec2(sin(angle),cos(angle));
      float pinY=0.673+0.071*j;
      float x=p.x-(p.y-pinY)*axis.x/axis.y;
      float id=floor(x*frequency-phase+0.5);
      vec2 pin=vec2((id+phase)*width,pinY);
      vec2 data=hash22(vec2(id,phase)+u_seed.yz);
      float span=pinY+0.411-0.791*data.y-0.079*smoothstep(0.071,0.481,abs(pin.x)/aspect)*data.y;
      vec2 d=p-pin;
      float u=dot(d,vec2(axis.y,-axis.x));
      float v=dot(d,axis)+span;
      float focus=0.007+0.0097*j;
      float radius=min(0.243*width,focus*(0.679+0.831*data.x));
      float blur=(0.107+0.139*data.x)*radius+px;
      float stem=fineLine(u,weight*0.000713,blur*0.619)*smoothstep(-blur,blur,v);
      float r=length(vec2(u,v));
      float cat=length(vec2(u,v)+radius*0.437*vec2(fn.x-0.5,p.y));
      r=max(r,cat-0.031*radius);
      float disc=1.0-smoothstep(radius-blur,radius+blur,r);
      float iris=fineLine(r-0.83*radius,0.159*radius,0.53*blur);
      float pulse=0.55+0.391*swingAt(phase+5.13*data.y,t,travel);
      float mount=1.0-smoothstep(0.411,0.473,abs(u)/width);
      float intensity=power*(0.197+0.831*edge)*(0.279+0.813*pulse)*(0.237+0.911*data.x*data.x);
      vec3 colour=mix(mix(blue,teal,data.y),hot,smoothstep(0.671,0.937,data.x));
      c+=mount*intensity*colour*(0.071*stem+0.411*disc+0.177*iris+0.101*bell(1.223*r/radius));
    }
    for(int i=0;i<6;i++){
      float j=float(i),wing=mod(j,2.0)*2.0-1.0;
      float row=floor(j*0.5);
      vec2 seed=hash22(vec2(j+3.71,u_seed.x+1.01)+u_seed.zy);
      float enter=smoothstep(0.017,0.307,row*0.341+0.649*u_p.y+0.47*u_complexity-0.417+0.133*(seed.x-0.5));
      if(enter==0.0)continue;
      float r=(0.041+0.027*row+0.023*seed.x)*fit;
      float off=0.213+0.083*row+0.027*(seed.x-0.5)-0.013*wing;
      float span=0.461+0.417*seed.y+0.137*wing+0.121*sin(j*1.817);
      // Fade a whole row in at its own depth. Even a partially
      // populated rail needs room for the socket and a full swing.
      float shortest=0.207+2.473*r;
      span=mix(shortest,clamp(span,shortest,1.153-r),0.317+0.683*enter);
      vec2 pin=vec2(wing*aspect*off,0.673);
      float space=max(0.0,aspect*(0.497-off)-1.097*r);
      float phase=2.19*j+0.79*u_seed.w;
      float angle=swing*(0.51*swingAt(phase,t,travel)+0.419*draft.y+0.177*sway.x);
      angle/=max(sqrt(0.537+0.511*span),1.287*0.18*fit*abs(span)/max(space,0.0001));
      vec2 axis=vec2(sin(angle),cos(angle));
      vec3 metal=mix(brass,blue,0.033+0.057*seed.y);
      float glow=0.81+0.277*swingAt(phase+0.73,t,travel);
      vec3 lamp=mix(hot,key,0.217*seed.y);
      // Focus on the nearest rail. The blur follows the distance in
      // depth, widening both the brass highlights and the filament.
      float focus=1.0-smoothstep(0.0,2.0,row);
      float aperture=(0.147-0.041*row)*focus+0.013*(1.0-wing)*0.5+0.007*seed.y;
      float footprint=length(vec2(px,r*aperture));
      vec3 behind=c;
      brassPendant(c,p,pin,span,axis,r,metal,lamp,power*glow*(1.293-0.57*focus),weight,footprint,mod(j+row,2.0)*2.0-1.0);
      c=mix(behind,c,enter);
    }
    float rim=smoothstep(0.173,0.419,abs(fn.x-0.5))+smoothstep(0.23,0.43,abs(p.y));
    // Open the shoulder for the smallest highlights. Keep defocused
    // images and the lyric area on the wider, lower exposure curve.
    float heat=smoothstep(0.571,1.917,peak3(c));
    float clear=smoothstep(0.231,0.373,abs(fn.x-0.5));
    float ceiling=0.109+0.043*min(1.0,rim)+0.511*smoothstep(0.277,0.493,abs(p.y));
    ceiling+=0.741*clear*heat;
    float exposure=luma709(c)/ceiling;
    return c*inversesqrt(1.0+exposure*exposure);
  }
`;
