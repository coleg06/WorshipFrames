// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';
import { DRIFTING_ROWS } from './drifting-rows.js';

// Backstage. Tilt, roll and precession change the projected area of each
// piece of foil as it tumbles. A shallow curl carries the reflection
// across the metal instead of making the whole sheet flash at once.
export const CONFETTI = SMALL_REFLECTORS + DRIFTING_ROWS + glsl`
  float cover(float side,float distance,float width) {
    // Integrate both edges of a projected strip. When seen edge-on
    // its energy vanishes with its area, even inside the blur circle.
    return smoothstep(-width,width,side-distance)-smoothstep(-width,width,-side-distance);
  }
  vec3 foilImage(Parcel a,vec2 p,float t,float span,float z,float size,vec2 pitch,float descent,vec3 gold,vec3 bulb,vec3 scene) {
    float alive=smoothstep(0.911,1.079,a.grain.x+0.113+0.871*u_p.x);
    if(alive<0.001)return scene;
    float focal=z-0.559;
    float coc=(0.041+0.301*u_p.y)*focal*focal*size;
    float shutter=0.0091*descent;
    float aa=filmPixel();
    float optical=sqrt(0.461*aa*aa+shutter*shutter+coc*coc);
    vec2 halfSize=vec2(0.025+0.016*a.grain.y,0.049+0.047*a.stream.x)*size;
    float cap=min(pitch.x*0.259, pitch.y*0.379);
    float blur=min(optical,0.411*cap);
    float dist=length(a.local);
    if(dist>=cap)return scene;
    // The screen projection of two orthogonal vectors on the foil.
    float arc=swingAt(6.19*a.stream.y,t,span);
    float roll=a.blink+0.93*u_p.z*arc;
    float twist=TAU*a.grain.y+0.613*sin(a.blink+0.71*arc);
    float tilt=TAU*a.stream.x+0.63*arc+1.61*sin(a.blink-0.917);
    vec3 u=vec3(cos(roll),0.0,sin(roll));
    vec3 v=vec3(-u.z*sin(tilt),cos(tilt),u.x*sin(tilt));
    mat2 azimuth=turn(twist+0.161*sin(roll+arc));
    u.xy=azimuth*u.xy;
    v.xy=azimuth*v.xy;
    vec3 n=cross(u,v);
    float visible=abs(n.z);
    vec2 dx=vec2(v.y,-v.x)/max(0.001,length(v.xy));
    vec2 dy=vec2(-u.y,u.x)/max(0.001,length(u.xy));
    float width=abs(dot(dx,u.xy))*halfSize.x;
    float height=abs(dot(dy,v.xy))*halfSize.y;
    float along=dot(dy,a.local);
    float film=cover(width,abs(dot(dx,a.local)),blur)*cover(height,abs(along),blur);
    // A defocused sliver retains the anisotropy of the projected foil.
    // Integrate its second moments with the circular point spread.
    vec2 du=u.xy*halfSize.x, dv=v.xy*halfSize.y;
    vec2 variance=(du*du+dv*dv)/3.0+0.277*blur*blur;
    float covariance=(du.x*du.y+dv.x*dv.y)/3.0;
    float det=max(1e-18,variance.x*variance.y-covariance*covariance);
    vec2 q=variance.yx*a.local-covariance*a.local.yx;
    float area=4.0*visible*halfSize.x*halfSize.y;
    float image=exp(-0.5*dot(q,a.local)/det)*min(1.0,area/(TAU*sqrt(det)));
    film=mix(image,film,smoothstep(0.071,0.347,visible)*smoothstep(0.909,2.91,halfSize.y/blur));
    film*=(1.0-smoothstep(0.831*cap,cap,dist))*min(1.0,blur/optical);
    float curl=0.47*(a.grain.y-0.51)*clamp(along/max(height,blur),-1.0,1.0);
    vec3 normal=normalize(n+curl*v);
    vec3 ray=normalize(vec3(p.x,p.y-0.5,1.953));
    vec3 mirror=reflect(ray,normal);
    float front=max(0.0,dot(mirror,vec3(0.491,-0.553,-0.671)));
    float wing=max(0.0,dot(mirror,vec3(-0.874,0.103,-0.473)));
    float reflection=0.047+1.017*front*front+0.873*pow(wing,3.0);
    float spark=pow(front,33.0)+0.611*pow(wing,21.0);
    float edge=smoothstep(0.611,1.0,abs(along)/max(height,blur));
    vec3 foil=gold*(reflection+0.037*edge)*(0.19+0.753*a.stream.y);
    foil+=bulb*(0.023*visible+3.279*spark);
    vec3 reflected=mix(gel(u_pal[1]),vec3(1.0,0.137,0.061),0.67);
    float rose=0.31+0.617*abs(mirror.y);
    foil+=rose*(scene*0.417+0.041*reflected)*(1.0-0.73*front);
    float energy=0.219+1.619*u_p.w;
    return mix(scene,foil*energy,film*alive);
  }
  vec3 ribbonCut(vec2 p,float layer,float t,float span,vec3 gold,vec3 bulb,vec3 scene) {
    float z=(layer+0.53)/9.27;
    float size=0.059+0.224*z*z;
    vec2 pitch=vec2(1.21,1.281)*size*(1.419-0.381*u_p.x-0.193*u_complexity);
    float descent=0.081+0.097*z;
    Parcel a=parcelAt(p,pitch,layer,descent,0.19+0.781*u_p.z,t,span,false);
    vec3 image=foilImage(a,p,t,span,z,size,pitch,descent,gold,bulb,scene);
    if(a.weight>=1.0)return image;
    Parcel b=parcelAt(p,pitch,layer,descent,0.19+0.781*u_p.z,t,span,true);
    return mix(foilImage(b,p,t,span,z,size,pitch,descent,gold,bulb,scene),image,a.weight);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),span=boundedTravel(2.137,1.067);
    float pan=swingAt(0.517*u_seed.x,t,span);
    float lift=swingAt(0.217*u_seed.z,2.0*t,span);
    vec3 gate=closeUp(fn,vec2(581.0,243.0),1.009);
    vec3 plate=negativeAt(gate.xy,gate.z);
    vec2 p=vec2(framePoint(fn).x,1.0-fn.y);
    vec3 gold=mix(vec3(1.0,0.431,0.079),gel(u_pal[2]),0.109);
    vec3 bulb=mix(vec3(1.0,0.811,0.467),gel(u_pal[3]),0.23);
    float wash=bell(((fn.x-0.171)*u_resolution.x/u_resolution.y-0.263*pan+0.573*fn.y)/0.537);
    float light=(0.529+0.917*wash+0.133*lift);
    vec3 c=roomLight(plate,0.431)*light;
    c+=gel(u_pal[1])*0.019*wash;
    for(int i=0;i<9;i++){
      c=ribbonCut(p,float(i),t,span,gold*light,bulb,c);
    }
    vec3 hot=gel(c)*smoothstep(0.539,2.97,luma709(c));
    return closeExposure(c,fn,0.983)+0.267*hot;
  }
`;
