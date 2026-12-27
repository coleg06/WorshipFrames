// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { DOLLY } from './dolly.js';
import { LANTERN_LIGHT } from './spectral-light.js';

// A vaulted passage with carved arches. The measured opening in the
// stone elevation supplies both the front of each arch and the solid
// reveal behind it. Two outlying lancets face across the nave.
export const PORTAL = LANTERN_LIGHT + DOLLY + glsl`
  const vec2 plateSize=vec2(1672,941);
  const float span=0.699;
  const float spring=0.419;
  const float sill=0.331;
  const float stoneScale=641.0;
  const float deep=0.131;

  float repeatBay(float u) {
    return 1.0-abs(2.0*fract(u)-1.0);
  }
  vec3 scan(vec2 at,float rho) {
    float lod=log2(max(1.0,rho));
    return textureLod(u_material,at/plateSize,lod).rgb;
  }
  float stoneAt(vec2 pos,float footprint) {
    vec2 t=vec2(repeatBay(pos.x),repeatBay(pos.y));
    vec3 c=scan(vec2(13,9)+vec2(311,231)*t,623.0*footprint);
    return clamp(4.79*luma709(c),0.179,2.71);
  }
  // Coordinates measured on the 1672 by 941 elevation. The capital
  // curves in above the shaft, and the foot spreads back out again.
  vec2 elevation(vec2 p) {
    return vec2(826.7+stoneScale*p.x,938.0-stoneScale*p.y);
  }
  float lip(vec2 pixel) {
    float y=pixel.y;
    float neck=smoothstep(453.0,474.0,y)*(1.0-smoothstep(474.0,491.0,y));
    float capital=310.0+23.0*smoothstep(481.0,569.0,y)-4.37*neck;
    float halfArch=capital-13.0*smoothstep(883.0,913.0,y);
    float rise=max(0.0,457.0-y);
    float center=826.7+5.1*smoothstep(0.0,251.0,rise);
    return (length(vec2(pixel.x-center,1.122*rise))-halfArch)/stoneScale;
  }
  float roofHit(vec2 ray,vec2 eye) {
    float a=dot(ray,ray),b=dot(ray,eye);
    float d=b*b+a*(span*span-dot(eye,eye));
    return (-b+sqrt(max(0.0,d)))/max(0.000001,a);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float t=lightPhase(),travel=boundedTravel(1.079,1.059);
    vec2 m=lampOrbit(0.117*u_seed.y,t,travel);
    vec2 n=lampOrbit(1.391+0.273*u_seed.x,-t,travel);
    float scale=clamp(pow(aspect/1.777,0.417),0.527,1.537);
    vec2 p=framePoint(fn)/scale-vec2(0.031*n.x,-0.123+0.019*m.y);
    float px=opticalPixel()/scale;
    float pitch=(1.257-0.443*u_p.x)*pow(wfDensity(),-0.19);
    float advance=dolly(0.391,0.0617);
    float foot=sill+0.009*m.y;
    float camera=0.079*m.x;
    float level=0.153+1.33*u_p.y;
    vec3 night=gel(u_pal[1]),honey=gel(u_pal[2]),sun=gel(u_pal[3]);
    vec3 pearl=lampColour();
    vec3 air=texture(u_lightField,fn).rgb-0.5;
    float fog=exp2(dot(air,vec3(1.79,1.17,0.513)));
    float floorZ=foot/max(0.013,-p.y);
    float sx=camera+p.x*floorZ;
    float sz=floorZ/pitch+advance;
    float slope=floorZ*floorZ*px/(foot*pitch);
    float clarity=1.0-smoothstep(0.009,0.071,slope);
    float grain=stoneAt(vec2(0.871*sx+0.317,sz+0.13),slope);
    float rough=clamp(grain-0.93,-1.0,1.0)*clarity;
    float stagger=0.157*step(0.5,fract(sz));
    float joint=strip(repeatBay(2.0*sz),0.029,4.0*slope);
    float seam=strip(repeatBay(sx*1.83+stagger),0.021,3.66*px*floorZ);
    float board=0.371+0.63*grain;
    board*=1.0-0.73*max(joint,seam*clarity*smoothstep(0.0,0.147,repeatBay(2.0*sz)));
    float wing=abs(sx);
    float skew=0.273+0.059*n.x;
    float pool=repeatBay(sz+skew*(sx-span));
    float lattice=strip(pool-1.0,0.31,2.0*slope);
    float shaft=lattice*bell((sx+0.361)*3.93)*exp(-0.37*floorZ);
    float toe=strip(wing-0.59,0.117,px*floorZ);
    float depth=repeatBay(sz);
    float source=0.41+0.359*cos(floorZ*0.971+0.73*n.y);
    vec3 direct=honey*depth*toe*(0.019+0.093*source)+sun*shaft*source*0.241;
    vec3 floorLight=(night*0.011+level*direct)*board;
    // When the eye sees the floor before the wall, continue the
    // reflected ray under the vault. Resolve it against the floor
    // only after every distant arch has occluded the next bay.
    float sideZ=(span-sign(p.x)*camera)/max(0.0001,abs(p.x));
    bool mirror=p.y<0.0 && floorZ<sideZ;
    float floorMix=p.y<0.0?1.0-smoothstep(span-px*floorZ,span+px*floorZ,wing):0.0;
    vec2 eye=vec2(camera,-spring+(mirror?-foot-sill:foot-sill));
    vec2 ray=vec2(p.x,mirror?-p.y:p.y);
    if(mirror)ray+=vec2(0.007,0.009)*rough;
    float vault=roofHit(ray,eye);
    bool ceiling=eye.y+sideZ*ray.y>0.0;
    float stopAt=min(16.0,ceiling?vault:sideZ);
    vec2 location=eye+stopAt*ray;
    float bay=stopAt/pitch+advance;
    float u=fract(bay);
    float h=-location.y/(spring+sill);
    float att=exp(-0.217*stopAt)*(1.0-smoothstep(6.371,13.97,stopAt));
    float projection=stopAt*stopAt*px/(pitch*span);
    float diffuse=mirror?0.003+0.039*clamp(stopAt-floorZ,0.0,1.0):0.0;
    float rho=max(projection,diffuse);
    float azimuth=atan(location.x,max(0.00001,location.y));
    float shadow=smoothstep(0.03,0.391,min(u,1.0-u));
    float noon=0.631+0.369*sin(1.13*stopAt+0.53*n.y+0.531*location.x);
    float side=0.27+0.731*smoothstep(-0.13,0.31,location.x);
    vec3 room=vec3(0.0);
    float hot=0.0;
    if(ceiling){
      float rock=stoneAt(vec2(azimuth*0.573+0.337,bay+0.077),rho);
      float bounce=bell(azimuth*1.71-1.33+skew);
      room=rock*shadow*(night*0.019+level*honey*(0.007+0.091*bounce)*noon);
    }else{
      float rect=p.x>0.0?1477.0:174.0;
      vec2 wallUV=vec2(rect+(u-0.5)*321.0,193.0+clamp(h,0.0,1.0)*621.0);
      vec3 blocks=scan(wallUV,max(359.0*rho,791.0*px*stopAt));
      float pane=strip(u-0.5,0.119,rho)*smoothstep(0.173,0.317,h)*(1.0-smoothstep(0.69,0.783,h));
      float glass=smoothstep(0.381,0.891,luma709(blocks))*pane;
      float height=0.779+0.217*bell((h-0.27)*4.3);
      float glow=spot((vec2(u,h)-vec2(0.491,0.473))*vec2(4.713,2.371));
      vec3 colour=mix(night,honey,0.091+0.93*glow);
      room=blocks*(0.37+0.73*noon)*colour*(0.071+0.379*level*glow);
      room*=(0.391+0.61*shadow)*(0.37+0.63*bell((h-0.437)*3.17));
      float molding=strip(h-0.071,0.017,rho);
      room*=1.0-0.719*strip(h-0.091,0.029,rho);
      room+=blocks*sun*molding*(0.031+0.117*shadow)*level;
      room+=side*level*(pearl*glass*height*mix(3.13,0.519,smoothstep(1.93,4.137,aspect))+sun*glow*0.091)*(0.617+0.391*noon);
      hot=glass*side*att*level;
    }
    // Only reflected light is dimmed by the rough flagstones.
    // Fog between the camera and the floor stays in front of it.
    float land=min(mirror?floorZ:stopAt,16.0);
    float mist=0.0;
    vec3 c=room*att;
    c+=night*(0.0017+0.0037*fog);
    for(int i=14;i>=0;i--) {
      float z=(float(i)-advance)*pitch;
      float fade=smoothstep(0.173,0.391,z)*(1.0-smoothstep(7.0,13.91,z/pitch));
      // Each narrow window admits a sloping slab of light. Its
      // floor trace and the atmospheric scattering use the same skew.
      float beamZ=(z+pitch*(0.5+skew*(span-camera)))/max(0.13,1.0+pitch*skew*p.x);
      float clipAt=min(stopAt,p.y<0.0?floorZ:stopAt);
      if(beamZ>0.0 && beamZ<clipAt) {
        float run=max(0.0,span-camera-p.x*beamZ);
        float beamY=foot+beamZ*p.y+run*(0.363+0.057*m.y);
        float beamBlur=0.021+0.173*run;
        float volume=1.0-smoothstep(0.151-beamBlur,0.151+beamBlur,abs(beamY-0.391));
        float window=smoothstep(0.0,0.23,clipAt-beamZ)*smoothstep(0.0,0.13,run);
        window*=smoothstep(0.0,0.33,beamZ);
        float daylight=0.537+0.431*cos(beamZ*0.971+0.73*n.y);
        float dust=exp(-0.319*beamZ-1.17*run)*fog*window;
        float farFade=1.0-smoothstep(7.0,13.91,beamZ/pitch);
        mist+=volume*daylight*dust*0.079*farFade;
      }
      fade*=1.0-smoothstep(stopAt,stopAt+0.073,z);
      if(fade==0.0)continue;
      float y=p.y*z+foot;
      float through=max(0.0,-y);
      float blur=length(vec2(px*z,0.069*smoothstep(0.0,0.49,through)));
      float reflectance=smoothstep(-blur,blur,-y);
      vec2 point=vec2(camera+p.x*z,abs(y));
      point+=rough*reflectance*blur*vec2(0.37,0.631);
      vec2 at=elevation(point);
      float d=lip(at);
      // If the foot of a pier intersects the floor before the
      // return ends, do not pass the test ray into the mirror.
      float run=deep;
      if(p.y<0.0 && y>=0.0)run=min(deep,y/(-p.y));
      float back=lip(elevation(vec2(camera+p.x*(z+run),abs(y+p.y*run))));
      float edge=length(vec2(point.x,max(0.0,point.y-spring-sill)));
      float contact=1.0-smoothstep(span-0.017-blur,span+blur,edge);
      float cover=smoothstep(-blur,blur,max(d,back))*contact;
      if(cover<=0.0)continue;
      float sideToCamera=smoothstep(-0.493,0.493,point.x);
      float top=smoothstep(0.47,0.931,point.y);
      vec3 flesh=scan(at,stoneScale*blur);
      float face=smoothstep(-blur,blur,d);
      float slice=clamp(-d/max(0.001,back-d),0.0,1.0);
      float beam=1.391*z+u_seed.z+0.371*m.y;
      float wash=0.541+0.39*sin(beam);
      float fall=spot(vec2(1.391*(point.x+0.531),2.71*(point.y-0.617+0.17*m.x)));
      float dawn=0.013+0.817*fall+0.071*sideToCamera;
      float lit=0.137+wash+0.39*bell((point.y-0.591)*7.3);
      float shade=1.0-0.79*smoothstep(span-0.11,span,edge);
      float base=smoothstep(0.0,0.103,point.y);
      vec3 fill=night*(0.051+0.057*top)+honey*dawn*lit*level;
      vec3 masonry=flesh*fill*(0.117+0.883*base)*shade;
      float outer=strip(edge-0.669,0.0037,blur);
      float along=point.y+0.397*point.x;
      float returnPixel=blur*max(1.0,0.237/max(0.003,back-d));
      float stone=stoneAt(vec2(slice*0.237,along),returnPixel);
      stone*=0.51+0.49*smoothstep(0.0,0.17,point.y);
      stone*=1.0-0.57*strip(point.y-spring-sill+0.197,0.019,blur);
      float scallop=0.19+0.631*bell((slice-0.53)*4.73);
      vec3 reveal=(night*0.011+honey*level*scallop*wash*(0.037+0.11*sideToCamera))*stone;
      vec3 material=mix(reveal,masonry,face);
      float bead=strip(d-0.0297,0.0023,blur);
      float gild=strip(d-0.127,0.0037,blur);
      float rake=bell((point.y-0.713+0.171*point.x+0.227*n.y)*7.193);
      float curve=smoothstep(0.767,0.877,point.y);
      float inlay=(0.43*bead+0.617*gild+0.217*outer)*rake*level*curve*wash;
      material+=sun*inlay;
      float flare=0.031*level*fall*lit*bell(d*31.7);
      float density=exp(-0.291*z);
      c=mix(c,density*material+night*(1.0-density)*0.019,fade*cover);
      c+=sun*flare*fade*density;
      float opaque=fade*cover*(1.0-reflectance);
      floorMix*=1.0-opaque;
      mist*=1.0-opaque;
      land=mix(land,z,opaque);
      hot=max(hot*(1.0-fade*cover),fade*cover*inlay*density);
    }
    float coat=clamp(0.17+0.093*rough+0.791*pow(floorZ/(floorZ+1.3),3.0),0.07,0.91);
    c=mix(c,board*coat*c+floorLight*exp(-0.257*floorZ),floorMix);
    hot*=1.0-0.61*floorMix;
    c+=sun*level*mist;
    float haze=(1.0-exp(-0.23*land))*fog;
    c+=haze*(night*0.0091+honey*level*0.0193);
    float widen=smoothstep(2.0,4.13,aspect);
    float cap=0.127+mix(1.017,0.053,widen)*smoothstep(0.139,0.639,hot);
    float meter=luma709(c)/cap;
    return c*inversesqrt(1.0+meter*meter)+u_pal[0]*0.317;
  }
`;
