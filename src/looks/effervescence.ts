// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';
import { DRIFTING_ROWS } from './drifting-rows.js';

// A macro view from the liquid side. Both the inverted image through
// the gas and the reflected border sample the same two cut-glass lights.
export const CHAMPAGNE_SPARKLE = SMALL_REFLECTORS + DRIFTING_ROWS + glsl`
  vec3 bubbleImage(Parcel a,vec2 p,float k,float z,float size,vec2 pitch,vec3 lamp,vec3 gold,vec3 behind) {
    // Gas forms in narrow, uneven plumes. Select whole streams
    // first and thin the gaps between successive drops within them.
    float aspect=u_resolution.x/u_resolution.y;
    vec2 centre=p-a.local;
    float opening=smoothstep(0.087,0.383,abs(centre.x)/aspect);
    float group=smoothstep(0.471,0.801,a.stream.y+opening*0.47);
    float micro=1.0-smoothstep(0.17,0.53,z);
    float live=smoothstep(0.837,1.231,a.grain.x+0.113+0.743*u_p.x-0.213*micro)*group;
    if(live<0.001)return behind;
    float layer=z-0.591-0.121*a.stream.x;
    float radius=size*(0.013+0.071*a.grain.y+0.043*u_p.z*a.stream.x);
    radius*=0.951+0.093*centre.y;
    float pixel=filmPixel();
    float optical=size*0.437*layer*layer;
    float aa=sqrt(0.397*pixel*pixel+optical*optical);
    float reach=min(0.371*pitch.y,0.259*pitch.x);
    float r=length(a.local);
    if(r>=reach)return behind;
    // Fit the complete circle of confusion and its shoulder. At small
    // preview sizes conserve area when a bubble spans less than a pixel.
    float footprint=length(vec2(radius,aa));
    float blur=min(footprint,0.751*reach);
    if(r>1.321*blur)return behind;
    float covering=radius/footprint;
    float bokeh=1.0-smoothstep(0.673*blur,1.291*blur,r);
    float pulse=sin(a.blink+2.317*k);
    float energy=0.681+u_p.w*(1.293+0.391*pulse);
    float farEnergy=0.193*energy*covering*covering*bokeh*(0.271+0.993*a.grain.y);
    farEnergy*=0.81+0.379*bell((r-0.731*blur)/(0.153*blur));
    vec3 farBubble=behind+mix(gold,lamp,0.379)*farEnergy;
    float resolved=1.0-smoothstep(0.131,0.731,aa/radius);
    if(resolved<0.001)return mix(behind,farBubble,live);

    vec2 v=a.local/radius;
    float rho=length(v);
    float width=0.041+aa/radius;
    float circle=1.0-smoothstep(1.0-width,1.0+width,rho);
    float critical=smoothstep(0.751-width,0.751+width,rho);
    vec2 tangent=v/max(0.019,rho);
    // The bright wall and the colder side reflector subtend different
    // angles at each bubble. Across the glass their roles reverse.
    float side=smoothstep(-0.157,0.157,centre.x/aspect+0.119*(a.stream.x-0.5));
    float neighbour=smoothstep(0.89,1.71,aspect);
    side*=neighbour;
    float height=1.169-centre.y;
    vec2 L=normalize(vec2(-0.497*aspect-centre.x-0.073,height));
    vec2 R=normalize(vec2(0.537*aspect-centre.x+0.093,0.37*height-0.211));
    vec2 axis=mix(L,R,side);
    float left=dot(tangent,L),right=dot(tangent,R);
    float edge=bell((rho-0.853)/width);
    float key=bell((left-1.0)/(0.071+0.171*a.stream.x))*(1.0-0.771*side);
    float fill=bell((right-1.0)/0.091)*(0.097+0.273*neighbour+0.713*side);
    float detail=0.141/(width+0.063);
    float sharp=0.113+0.413*width;
    float glint=spot((v-0.619*axis)/sharp)*0.157/sharp;
    vec2 image=vec2(836.0,471.0)+vec2(-777.0,471.0)*v*(2.31-0.83*rho);
    image+=vec2(117.0*centre.x,-173.0*centre.y)+89.0*axis;
    vec3 glass=negativeAt(clamp(image,vec2(9.0),vec2(1663.0,932.0)),17.0+183.0*width);
    vec3 rim=lamp*(1.937*glint+edge*detail*(0.113+1.179*key+0.791*fill));
    rim+=gold*critical*(0.217*key+0.331*fill);
    vec3 interior=behind*(0.8-0.417*critical)+glass*(0.13+0.387*critical);
    interior=mix(behind,interior,1.0-smoothstep(0.151,0.51,aa/radius));
    vec3 nearBubble=mix(behind,interior+rim*energy,circle);
    float feather=1.0-smoothstep(1.19*blur,1.319*blur,r);
    return mix(behind,mix(farBubble,nearBubble,resolved),live*feather);
  }
  vec3 bubble(vec2 p,float k,float z,float t,float span,vec3 lamp,vec3 gold,vec3 behind) {
    float size=0.041+0.313*z*z;
    float density=1.17-0.37*u_p.x+0.19*(1.0-u_complexity);
    vec2 pitch=size*vec2(1.617,0.917)*density;
    Parcel a=parcelAt(p,pitch,k,0.047+0.141*z,u_p.y,t,span,false);
    vec3 image=bubbleImage(a,p,k,z,size,pitch,lamp,gold,behind);
    if(a.weight>=1.0)return image;
    Parcel b=parcelAt(p,pitch,k,0.047+0.141*z,u_p.y,t,span,true);
    return mix(bubbleImage(b,p,k,z,size,pitch,lamp,gold,behind),image,a.weight);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),span=boundedTravel(1.117,1.091);
    vec2 p=vec2(framePoint(fn).x,fn.y);
    float left=swingAt(u_seed.x,t,span);
    float right=swingAt(2.831+0.613*u_seed.z,2.0*t,span);
    vec3 gold=mix(vec3(1.0,0.409,0.073),gel(u_pal[2]),0.213);
    vec3 lamp=mix(vec3(1.0,0.677,0.251),gel(u_pal[3]),0.097);
    vec4 gate=strands(fn,339.0,1.011);
    vec3 glass=negativeAt(gate.xy,gate.z);
    vec3 glow=negativeAt(gate.xy,63.0);
    float diffuse=brush(vec2(p.x*2.713,p.y*1.379)+vec2(0.31*right,0.37*left)+u_seed.wx);
    float edge=smoothstep(0.069,0.437,abs(fn.x-0.5));
    edge*=1.0-0.819*(1.0-smoothstep(0.91,1.73,u_resolution.x/u_resolution.y))*smoothstep(0.49,0.99,fn.x);
    float source=mix(left,right,fn.x);
    float flux=(0.737+0.191*source+0.217*diffuse)*(0.517+0.913*u_p.w);
    vec3 c=roomLight(glass,0.379)*flux+glow*0.113;
    if(gate.w>0.0)c=mix(c,distantRoom(fn,vec2(1037,497),source),gate.w);
    float path=(0.181+0.791*edge+0.97*sqrt(glow.r))*(0.87+0.23*diffuse+0.27*source);
    c+=gold*path*0.013;
    for(int i=0;i<10;i++){
      float k=float(i),z=(k+0.41)/9.771;
      c=bubble(p,k,z,t,span,lamp*path,gold*path,c);
    }
    return closeExposure(c,fn,0.979);
  }
`;