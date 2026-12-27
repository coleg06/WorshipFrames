// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// Four lengths of gilt strapwork. Each travels two bays on the
// diagonal before turning through a circular shoulder tangent to
// both legs. Distances and gradients agree at the spring points.
export const ILLUMINATION = LANTERN_LIGHT + RETURN_LIGHT + glsl`
  vec4 plait(vec2 p,float index,float bay,float rise) {
    float turnIndex=floor(0.5*(p.x/bay-index)+0.5);
    float up=1.0-2.0*mod(turnIndex,2.0);
    float x=p.x-(index+2.0*turnIndex)*bay;
    float side=x<0.0?-1.0:1.0;
    vec2 v=vec2(abs(x),up*p.y);
    vec2 axis=normalize(vec2(rise,bay));
    float radius=0.283*bay/axis.x;
    vec2 tangent=vec2(0.283*bay,0.717*rise);
    vec2 d=v-tangent;
    float distanceToEdge=dot(d,axis);
    vec2 grad=axis;
    if(dot(d,vec2(axis.y,-axis.x))<0.0) {
      vec2 radial=d+axis*radius;
      float r=length(radial);
      distanceToEdge=r-radius;
      grad=radial/max(0.00001,r);
    }
    // The descending leg is on top at the two outside crossings;
    // the ascending one passes over it at the middle crossing.
    float high=step(0.0,-up*side*cos(TAU*x/bay));
    return vec4(up*distanceToEdge,grad*vec2(side*up,1.0),high);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.091,1.051);
    vec2 m=lampOrbit(0.591+0.097*sin(u_seed.y),t,travel);
    vec2 n=lampOrbit(0.719+u_seed.w,returnPhase(t),travel);
    float aspect=u_resolution.x/u_resolution.y;
    float lens=1.119+0.021*m.y;
    float rake=(0.027+0.014*m.x)/max(1.0,aspect*0.561);
    vec2 q=turn(rake)*framePoint(fn)/lens;
    q+=vec2(0.041*m.x+0.011*n.y,0.017*m.y);
    float px=opticalPixel()/lens;
    vec2 size=vec2(textureSize(u_material,0));
    vec2 sampleAt=0.5+q*vec2(size.y/size.x,-1.0);
    // The two punches near the ends of the gold border match.
    // Overlap the stock there on wide stages, without reflecting
    // the scuffs or reversing the direction of the tooling.
    float repeatWidth=1573.0;
    float left=52.0;
    float overlap=mix(43.0,19.0,smoothstep(0.291,0.379,abs(q.y)));
    float x=mod(sampleAt.x*size.x-left+overlap,repeatWidth)-overlap;
    float lod=log2(max(1.0,size.y*px));
    sampleAt.x=(x+left)/size.x;
    vec3 cover=textureLod(u_material,sampleAt,lod).rgb;
    if(x<overlap){
      sampleAt.x+=repeatWidth/size.x;
      vec3 end=textureLod(u_material,sampleAt,lod).rgb;
      cover=mix(end,cover,smoothstep(-overlap,overlap,x));
    }
    float leaf=max(cover.r-0.47*cover.b,0.0);
    float nap=cover.b;
    vec3 ink=gel(u_pal[1]),brass=gel(u_pal[2]),ivory=lampColour();
    vec3 honey=dispersed(brass,-0.739);
    vec3 foil=mix(honey,brass,0.153);
    float stroke=dot(q,vec2(1.0,0.73))+0.429*n.x+0.217*m.y;
    float light=bell(stroke*3.71)+0.527*bell((stroke-0.513)*7.81);
    float fill=0.47+0.29*m.x+0.27*light;
    vec3 ground=ink*(0.0031+nap*(0.617+0.31*fill))+u_pal[0]*0.371;
    ground+=mix(foil,ivory,0.291)*leaf*(0.409+0.73*light);
    float repeatLength=u_p.x;
    float bay=0.469*repeatLength;
    float rise=u_p.y;
    // Adjacent inclined runs are separated by this normal distance.
    float clearance=rise*bay/length(vec2(bay,rise));
    float width=clearance*mix(0.091,0.189,(u_p.z-0.01)/0.025);
    float relief=u_p.w;
    vec2 p=q+vec2(0.23*bay*sin(u_seed.x),0.0);
    float detail=0.371+0.629*u_complexity;
    float grit=grainField(q,331.0)+0.713*grainField(q,677.0);
    float tooling=grainField(q,83.9);
    float wear=detail*(0.627*grit+0.317*tooling);
    // Gold laid onto the peaks of the binding loses its polish in
    // the hollows. The ridge of the tool still catches a sharp key.
    float tooth=clamp(11.7*(nap-0.061)+wear,-1.0,1.0);
    float scale=1.0+0.027*grit+0.041*tooling;
    float foilGrain=0.239*tooth+0.391*wear;
    float burnished=0.21+0.79*smoothstep(-0.83,-0.03,tooth+0.17);
    vec2 sun=normalize(vec2(-0.37+0.69*n.y,0.719+0.179*m.x));
    vec4 low=vec4(2.0,0.0,1.0,0.0),high=low;
    // The strap and its shadow are narrower than the clearance at
    // each change of order. Only the nearest tool of each pass matters.
    for(int i=0;i<4;i++) {
      vec4 shape=plait(p,float(i),bay,rise);
      if(shape.w<0.5) {
        if(abs(shape.x)<abs(low.x)) low=shape;
      } else if(abs(shape.x)<abs(high.x)) high=shape;
    }
    vec3 c=ground;
    for(int i=0;i<2;i++){
      vec4 s=i==0?low:high;
      float facing=dot(s.yz,sun);
      float d=s.x/(scale*width);
      float edge=abs(d);
      float recess=abs(d+0.131*relief*facing);
      float shadow=smoothstep(1.03,1.573,recess);
      float aa=px/width;
      float mask=1.0-smoothstep(1.0-aa,1.0+aa,edge);
      float curve=0.853*d+0.713*sign(d)*bell((edge-0.857)*8.73);
      curve-=0.71*sign(d)*bell((edge-0.637)*12.3);
      float glance=facing*curve;
      float sheen=glance+0.33*foilGrain-0.43*n.x+0.091*m.y;
      float shine=bell(5.79*sheen)+0.43*bell((sheen-0.61)*7.73);
      float groove=penumbra(abs(s.x)-0.589*width,0.077*width);
      float ridge=penumbra(abs(s.x)-0.823*width,0.067*width);
      float spine=penumbra(s.x,0.047*width);
      float fade=smoothstep(0.17,0.69,edge);
      float grade=max(0.091,0.791+0.437*glance+0.83*foilGrain);
      float dimple=penumbra(edge*width-0.317*width,0.033*width);
      float direct=0.13+0.87*light;
      float heel=0.79+0.21*smoothstep(0.11,0.31,abs(q.y));
      vec3 metal=mix(foil,ivory,0.107+0.227*fade);
      vec3 belt=metal*(0.113+0.249*direct+0.097*relief*glance)*grade;
      belt+=ivory*shine*(0.049+0.357*direct)*(0.411+0.639*relief)*grade;
      belt*=1.0-0.91*groove-0.291*dimple*detail;
      belt*=1.0-smoothstep(0.83,1.17,edge)*0.69;
      belt+=ivory*(0.11+0.43*direct)*(ridge*(0.86+0.67*glance)+0.39*spine)*relief;
      belt*=burnished;
      belt+=ground*(1.0-burnished)*0.83;
      belt*=heel;
      c*=0.119+0.881*shadow;
      c=mix(c,belt,mask);
    }
    return lanternExposure(c,ground*(0.059+0.081*light),fn,1.091);
  }
`;
