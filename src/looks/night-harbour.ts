// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { ROW_TRAVEL } from './row-travel.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';

// Seen across a lake. Several shells cross the sky at different depths.
// Work in screen heights above shore so a crown remains circular even on
// a panoramic wall. The observer and the small lights on shore are fixed.
export const LAKESIDE = SMALL_REFLECTORS + ROW_TRAVEL + glsl`
  // A curved trail is the history of hot grains shed by an expanding
  // core. Use the travel time to the sampled radius for the sag. A soft
  // envelope on the edge of the sector prevents a spoke popping across it.
  vec3 willow(vec2 q,float age,float size,float layer,float index,float variation,vec3 flame) {
    float drag=1.0-exp(-3.671*age);
    float radius=size*(1.0-0.183*layer)*drag;
    // A vertical displacement F(r) = k (sqrt(r² + a²) - a) is
    // quadratic near the launch and has a strictly increasing slope
    // bounded by k < 1. Invert it analytically, using the original
    // unsagged radius. It cannot fold or double back on the way down.
    float k=0.847*age;
    float a0=0.537*size;
    float sink=size*age*age*(0.397+0.191*layer);
    float v=q.y+sink-k*a0;
    float denom=1.0-k*k;
    q.y=(v+k*sqrt(v*v+denom*(q.x*q.x+a0*a0)))/denom;
    float r=length(q);
    if(r>1.327*radius+0.013)return vec3(0);
    // Interleave different projected depths in the same shell. Index
    // modulo an integer so the two sides of atan share the same grain.
    float n=floor(28.0+15.0*u_complexity+5.0*index+11.0*layer);
    float a=atan(q.y,q.x+0.000001)/TAU+0.5;
    float theta=a*n+2.79*variation+7.331*layer;
    float id=mod(floor(theta),n);
    vec2 h=hash22(vec2(id+index*93.11,layer+variation*71.37)+u_seed.zw);
    vec2 g=hash22(vec2(id,variation+layer*9.1)+u_seed.yx);
    // Project a sphere of stars, including rays travelling towards
    // the observer. The innermost tips sit well inside the outer ring.
    float polar=1.0-h.y;
    float tip=radius*(0.079+(0.739+0.367*g.y)*sqrt(1.0-polar*polar));
    float x=r-tip;
    float shutter=(0.027+0.397*age)*size*(0.113+1.073*g.y*g.y)*u_p.y;
    float lengthwise=max(0.003,shutter+0.039*radius);
    if(x>0.013||x<-2.7*lengthwise)return vec3(0);
    float bent=(fract(theta)-0.5)+0.589*(h.x-0.5);
    float ang=bent*TAU/n;
    float plume=clamp(-x/lengthwise,0.0,2.1);
    float d=r*ang-(g.x-0.5)*plume*r*0.009;
    float grain=(0.00029+0.00083*g.x)*(1.0-0.157*layer)+0.00013*plume;
    float aa=0.613*filmPixel();
    float px=length(vec2(aa,grain));
    float core=bell(d/px)*grain/px;
    float edge=1.0-smoothstep(0.153,0.201,abs(bent));
    float head=bell(x/(1.73*px));
    float falloff=bell(max(0.0,x)/(1.137*px))*bell(min(0.0,x)/lengthwise);
    float heat=1.0-smoothstep(0.307+0.247*g.y,0.601+0.347*g.x,age);
    float halo=bell(d/(3.71*px))*0.071;
    // Sparks shed along each trail move outwards more slowly than the
    // stars. Their colour cools and individual grains become visible
    // through the fading trail. Integrate the finest ones on small gates.
    float flow=(r-0.413*tip)*(139.0+147.0*h.x);
    float grit=brush(vec2(flow,3.71*id+index));
    float speck=grainField(vec2(r-0.319*tip,0.317*id),437.0);
    float embers=smoothstep(-0.29,0.771,grit+speck);
    float intensity=0.217+1.379*g.x*g.x;
    float light=edge*heat*smoothstep(0.001,0.009,r)*intensity;
    float train=(core+halo)*falloff*(0.237+1.19*embers);
    vec3 gold=mix(vec3(1.0,0.239,0.031),flame,0.317+0.247*h.y);
    vec3 pearl=mix(flame,vec3(1.0,0.917,0.763),0.771);
    return (gold*train+pearl*(1.937*core+3.97*halo)*head)*light;
  }
  // Measured skyline across the negative. Feather the last few
  // pixels above the ridge, leaving the hillside lamps clear.
  const float outline[33]=float[](
    650.,657.,662.,665.,674.,678.,681.,684.,691.,688.,685.,
    685.,695.,700.,706.,716.,722.,719.,722.,721.,711.,702.,
    695.,693.,697.,701.,705.,706.,704.,695.,679.,671.,663.);
  float skyline(float x) {
    float col=clamp(x*(32.0/1672.0),0.0,32.0);
    int n=min(31,int(col));
    return mix(outline[n],outline[n+1],col-float(n));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    vec3 gate=closeUp(fn,vec2(1113,641),1.003);
    vec2 p=vec2(framePoint(fn).x,fn.y);
    float t=lightPhase(),span=boundedTravel(1.37,1.113);
    float breeze=swingAt(1.31+0.733*u_seed.z,t,span);
    float swell=swingAt(u_seed.w,2.0*t,span);
    vec2 eddy=vec2(0.317*breeze,0.193*swell);
    vec3 moon=mix(vec3(0.137,0.347,0.793),gel(u_pal[1]),0.37);
    vec3 gold=mix(vec3(1.0,0.571,0.127),gel(u_pal[3]),0.19);
    vec3 rose=mix(vec3(1.0,0.179,0.141),gel(u_pal[2]),0.317);
    float ridge=skyline(gate.x);
    float sky=1.0-smoothstep(ridge-41.0,ridge-5.0,gate.y);
    float water=smoothstep(759.0,791.0,gate.y);
    vec2 surface=vec2(gate.x*0.013,gate.y*0.291);
    float chop=brush(surface+eddy*2.0+u_seed.wy);
    float lace=brush(surface*vec2(3.71,1.37)-eddy+u_seed.wz);
    float wave=clamp(0.417+0.713*chop+0.367*lace,0.0,1.0);
    // The far shore is fixed. Only reflected lights at the surface
    // are displaced by the local wave slope.
    vec2 reflected=gate.xy;
    reflected.x+=water*(2.171*chop+0.973*lace);
    vec3 scene=negativeAt(reflected,gate.z);
    vec3 c=roomLight(scene,0.179)*(1.313+water*(0.37+0.837*chop));
    vec2 air=turn(0.337)*p;
    float cloud=billow(air*vec2(5.37,12.13)+u_seed.xy+0.591*eddy);
    float smoke=brush(air*vec2(16.7,31.73)+u_seed.yz+1.37*eddy);
    float vapour=exp2(1.379*cloud+0.451*smoke);
    c+=moon*sky*(0.006+0.021*pow(1.0-fn.y,2.0))*vapour*u_p.z;
    c+=moon*water*0.017*(0.231+wave);
    vec3 sparks=vec3(0);
    float narrow=min(1.0,aspect/1.291);
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 h=hash22(vec2(23.37,k+0.317)+u_seed.xw);
      float travel=u_speed*u_loopSec*(0.103+0.047*h.y);
      float turns=max(1.0,floor(travel+0.5));
      float start=fract(0.191+0.207*k+0.051*(h.x-0.5));
      float run=start+(travel>0.0?advance(travel,turns,h.y):0.0);
      float age=fract(run);
      // A flight is fixed at launch. Change its origin and grain only
      // between dark intervals. Wrap the sequence at the loop boundary.
      float shot=mod(floor(run),turns);
      vec2 launch=hash22(vec2(shot+u_seed.x,k+1.371));
      float alive=smoothstep(0.0,0.053,age)*(1.0-smoothstep(0.719,0.973,age));
      float side=i%2==0?-1.0:1.0;
      float variation=2.0*launch.y-1.0;
      float offset=0.331+0.097*h.x-0.093*mod(floor(0.5*k),2.0);
      offset*=mix(0.617,1.0,smoothstep(0.559,1.31,aspect));
      vec2 origin=vec2(aspect*side*offset+0.043*narrow*variation,0.591+0.211*h.y+0.137*(launch.x-0.5));
      float size=(0.273-0.019*k)*(0.471+0.719*u_p.x)*(0.163+0.837*narrow);
      vec2 q=p-origin;
      q.x-=0.207*age*age*size*breeze;
      vec3 colour=i==1||i==4?rose:i==3?mix(moon,gold,0.417):gold;
      float pressure=(1.0-exp(-4.13*age));
      float flash=bell((age-0.087)/0.093);
      float clear=alive*(0.419+0.913*u_p.w);
      float light=clear*(0.351+flash+0.613*bell((age-0.231)/0.371));
      // The water integrates many rays. Break the column of light into
      // glints on ripples, broadening it towards the observer.
      float offsetX=q.x+0.073*chop;
      float stripe=bell(offsetX/(0.037+0.371*size*pressure));
      float glitter=pow(wave,4.0)*(0.231+0.913*wave);
      vec3 reflection=mix(vec3(1.0,0.397,0.169),colour,0.527);
      c+=reflection*stripe*light*water*(0.031+0.413*glitter);
      if(sky<=0.0)continue;
      float halo=spot(q/(0.037+size*(0.159+0.857*pressure)));
      c+=colour*sky*light*halo*vapour*u_p.z*(0.027+0.163*flash);
      if(abs(q.x)>1.327*size+0.017)continue;
      vec3 stars=vec3(0.0);
      for(int j=0;j<3;j++)stars+=willow(q,age,size,float(j),k,launch.x,colour);
      sparks+=stars*sky*clear*(1.0-0.119*k);
    }
    return closeExposure(c+sparks,fn,0.991)+0.269*sparks;
  }
`;
