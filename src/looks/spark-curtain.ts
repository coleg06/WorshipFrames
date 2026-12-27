// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';
import { DRIFTING_ROWS } from './drifting-rows.js';

// Two softly diverging curtains falling from the fly tower. The inverse
// time-of-flight map gives the sparks a faster descent at the foot of
// the stage. Render in screen heights, with a common shutter for all sizes.
export const FLYTOWER_SPARKS = SMALL_REFLECTORS + DRIFTING_ROWS + glsl`
  float sparkBank(float x,float aspect) {
    float spacing=min(0.513,0.227*aspect);
    float far=bell((x-0.391*aspect)/(0.431*spacing));
    float near=bell((x+0.397*aspect)/(0.571*spacing));
    float spray=bell((x+0.347*aspect)/(1.313*spacing));
    return near+0.813*far+0.197*spray;
  }
  vec3 emberImage(Parcel a,float x,float epoch,float fall,float z,vec2 pitch,float velocity,float phase,float aspect,float landing,vec3 hot) {
    float depth=abs(z-0.519);
    float lane=x-a.local.x;
    float bank=sparkBank(lane,aspect);
    float alive=smoothstep(0.937,1.09,a.grain.x+bank*(0.279+0.591*u_p.x));
    if(alive<0.001)return vec3(0);
    float angle=sin(a.blink+phase);
    float head=epoch-a.local.y;
    float y=head*(head+0.66)/1.66;
    float burn=smoothstep(-0.17,0.03,y)*(1.0-smoothstep(landing-0.273+0.197*a.grain.y,landing+0.013+0.083*a.stream.x,y));
    if(burn<=0.0)return vec3(0);
    float shutter=0.013+0.051*a.stream.y;
    float streak=velocity*shutter*(0.47+0.873*a.grain.y)*(head+0.33)/0.83;
    float grain=0.00027+0.00049*z+0.00071*a.grain.y*a.grain.y;
    float defocus=(0.002+0.017*u_p.y)*depth*depth*(0.13+0.891*a.stream.x);
    float aa=0.609*filmPixel();
    float physical=sqrt(grain*grain+defocus*defocus+aa*aa);
    float radius=min(0.093*pitch.x,physical);
    float tip=clamp(1.0+(fall-y)/max(streak,radius),0.0,1.0);
    float sharp=1.0-smoothstep(0.591,1.71,physical/grain);
    float crosswise=a.local.x/(1.0-0.187*(1.0-tip)*sharp);
    float along=fall-y;
    float segment=max(0.0,abs(along+0.5*streak)-0.5*streak);
    float d=length(vec2(crosswise,segment));
    float cap=min(0.257*pitch.x,3.91*radius);
    if(d>=cap)return vec3(0);
    float mask=1.0-smoothstep(0.77*cap,cap,d);
    mask*=1.0-smoothstep(0.233,0.311,abs(a.local.y)/pitch.y);
    float fade=mix(0.531,tip*tip,sharp);
    float fire=bell(d/radius)*(0.231+0.883*fade);
    float glow=bell(d/(3.11*radius))*0.0731;
    float heat=(0.773+0.257*angle)*(0.379+1.373*a.stream.x+0.439*fade);
    float light=alive*mask*burn*heat*grain/physical;
    vec3 amber=mix(vec3(1.0,0.213,0.017),hot,0.31);
    vec3 colour=mix(amber,hot,clamp(fade*burn*(0.531+0.641*z),0.0,1.0));
    return colour*light*(1.193*fire+glow);
  }
  vec3 cascade(vec2 gate,float aspect,float k,float t,float span,float wind,float landing,vec3 hot) {
    float z=(k+0.31)/11.63;
    float fall=gate.y;
    float phase=TAU*(0.51+0.331*k);
    float velocity=0.167+0.231*z;
    float width=0.031+0.061*z*z;
    float stepY=0.067+0.161*z;
    vec2 pitch=vec2(width,stepY)*(1.17-0.263*u_complexity);
    float epoch=(sqrt(0.1089+1.66*fall)-0.33);
    // Each spark inherits the plume's sideways wind at its own height.
    // Shear the light trail along the tangent to the same stream.
    float gust=swingAt(phase,t,span);
    float breeze=0.0371*gust+0.0731*wind+0.117*(z-0.5);
    float flow=fall*(0.613+0.317*fall);
    float x=gate.x-flow*breeze;
    Parcel a=parcelAt(vec2(x,epoch),pitch,k,velocity,0.413,t,span,false);
    vec3 image=emberImage(a,x,epoch,fall,z,pitch,velocity,phase,aspect,landing,hot);
    if(a.weight>=1.0)return image;
    Parcel b=parcelAt(vec2(x,epoch),pitch,k,velocity,0.413,t,span,true);
    return mix(emberImage(b,x,epoch,fall,z,pitch,velocity,phase,aspect,landing,hot),image,a.weight);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    vec2 q=vec2((fn.x-0.5)*aspect,1.0-fn.y);
    float t=lightPhase(),span=boundedTravel(1.187,1.107);
    float wind=swingAt(0.41*u_seed.x,t,span);
    float breath=swingAt(0.371*u_seed.y,2.0*t,span);
    vec3 hot=mix(vec3(1.0,0.799,0.507),gel(u_pal[3]),0.171);
    vec3 rose=mix(vec3(0.551,0.091,0.613),gel(u_pal[1]),0.371);
    vec3 gate=closeUp(fn,vec2(836,575),1.003);
    vec3 stage=negativeAt(gate.xy,gate.z);
    float bank=sparkBank(q.x-0.051*wind*q.y,aspect);
    float haze=brush(q*vec2(2.913,3.17)+vec2(wind*0.37,breath*0.391)+u_seed.yw);
    float ambient=0.633+0.17*breath+0.33*haze;
    float lamp=smoothstep(0.057,0.511,stage.r-stage.b);
    float practical=0.53+0.21*wind+0.117*breath+0.47*haze;
    vec3 c=roomLight(stage,0.397)*(0.591+0.473*ambient)*mix(1.0,practical,lamp);
    float floorY=smoothstep(633.0,719.0,gate.y);
    float vapour=0.191+0.47*bank+0.17*bell((q.y-0.193)/0.24);
    c+=rose*u_p.z*0.071*vapour*exp2(1.591*haze)*(1.0-0.87*floorY);
    // Solve the floor position in this projected frame. A short
    // panoramic crop and the portrait stage have different horizons.
    float landing=q.y+(681.0-gate.y)*filmPixel()/gate.z;
    vec3 sparks=vec3(0.0);
    if(gate.y<746.0){
      for(int i=0;i<12;i++)sparks+=cascade(q,aspect,float(i),t,span,wind,landing,hot);
    }
    float light=0.261+1.333*u_p.w;
    c+=(sparks+hot*bank*0.0173*ambient)*light*(1.0-floorY);
    // At a grazing angle the worn boards scatter a long reflection.
    float grain=smoothstep(0.0011,0.031,stage.r);
    float reflection=bank*light*(0.013+0.173*grain)*(0.37+0.671*ambient);
    c+=hot*reflection*floorY*(0.37+u_p.x);
    return closeExposure(c,fn,0.981)+0.377*sparks*light*(1.0-floorY);
  }
`;
