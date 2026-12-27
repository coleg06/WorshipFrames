// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// Twisted damask, seen across the loom. Each selvedge follows a
// separate helix. Use the normal of the ruled surface through the
// two edges both for the highlights and for the fabric footprint.
export const HELIX_RING_LOOM = FOUNDRY + glsl`
  float weave(vec2 position,float footprint) {
    float size=float(textureSize(u_material,0).y);
    float lod=log2(max(1.0,size*footprint));
    vec3 cloth=textureLod(u_material,position,lod).rgb;
    return clamp(2.391*luma709(cloth),0.11,2.097);
  }
  float warpThread(float x,float pitch,float radius,float aa){
    float off=(fract(x/pitch+0.5)-0.5)*pitch;
    float fade=smoothstep(0.197,0.51,aa/pitch);
    return mix(softTrace(off,radius,aa),1.77245*radius/pitch,fade);
  }
  // Refine the transverse distance near a tight bend. At the tightest
  // pitch its radius of curvature can be less than a cord diameter.
  vec2 cordCurve(float y,float angle,float freq,float rise,float radius) {
    float side=y-radius*sin(angle);
    float dx=0.0;
    float slope=rise;
    for(int i=0;i<3;i++) {
      float phase=angle+freq*dx;
      float off=y-rise*dx-radius*sin(phase);
      slope=rise+radius*freq*cos(phase);
      float speed2=1.0+slope*slope;
      float change=speed2+off*radius*freq*freq*sin(phase);
      dx+=clamp((off*slope-dx)/max(0.43*speed2,change),-0.023,0.023);
    }
    float dist=length(vec2(dx,y-rise*dx-radius*sin(angle+freq*dx)));
    return vec2(sign(side)*dist,slope);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float time=lightPhase(),travel=boundedTravel(1.183,1.091);
    vec2 m=lampOrbit(0.237*u_seed.z,time,travel);
    vec2 n=lampOrbit(1.719+0.231*u_seed.x,-time,travel);
    vec3 rose=gel(u_pal[1]),apricot=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 wine=dispersed(u_pal[1],-0.519);
    vec3 ivory=mix(lampColour(),vec3(1.0,0.913,0.731),0.391);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.617,1.19,aspect);
    float wide=smoothstep(1.937,3.91,aspect);
    float px=opticalPixel(),aa=0.791*px;
    vec2 p=framePoint(fn);
    float tilt=-0.273-0.571*tall+0.161*wide;
    vec2 q=turn(tilt+0.047*m.y)*p+vec2(0.061,0.027)*n;
    float count=floor(u_p.x+0.5);
    float stepY=(0.993-0.211*tall)/count;
    float clearance=smoothstep(3.0,5.0,count);
    float radius=0.319*stepY+0.019-(0.009+0.006*tall)*clearance;
    // A wider weaving needs a longer turn. Account for the
    // distance travelled by both hems so the broadest silk can
    // never fold to a knife edge at the shortest pitch setting.
    float lengthwise=length(vec2(u_p.z,1.317*radius));
    radius*=inversesqrt(1.0+0.491*radius*radius/(lengthwise*lengthwise));
    float freq=PI/lengthwise;
    float strand=u_p.y*(0.701+0.31*u_complexity);
    // A cord cannot be wider than the inside radius of its bend.
    // Round off the response near this limit, leaving every gauge
    // selection distinct even for one row at minimum pitch.
    float curlLimit=0.819/(radius*freq*freq);
    float knee=0.63*curlLimit;
    float inc=max(strand-knee,0.0);
    float border=min(strand,knee)+inc*(curlLimit-knee)/(inc+curlLimit-knee);
    float pool=spot((p+vec2(0.63-0.39*n.x,-0.39))*vec2(1.37,2.31));
    float light=bell((p.x+0.71*p.y+0.791*m.x)*2.713);
    float ambient=brush(p*3.371+u_seed.xw+0.231*m);
    float ground=weave(0.5+vec2(0.353,-0.649)*gelPoint(fn),0.013);
    vec3 c=wine*(0.013+0.037*pool+0.013*light)*(0.739+0.291*ambient)*ground;
    vec3 key=normalize(vec3(-0.671+0.191*m.y,0.59,0.839-0.19*n.x));
    vec3 hair=normalize(vec3(0.697,-0.691+0.171*n.x,0.147));
    for(int i=0;i<5;i++) {
      float k=float(i);
      if(k>=count)break;
      float row=k+0.5-count*0.5;
      float flutter=2.89*q.x+0.39*k+0.81*m.x;
      float amount=0.041+0.097*stepY-0.013*clearance;
      float base=row*stepY+amount*sin(flutter);
      float rise=2.89*amount*cos(flutter);
      float angle=freq*q.x+0.771*k+1.213*n.y+0.377*m.x+0.317*u_seed.y;
      float twist=sin(angle),depth=cos(angle);
      float height=radius*twist;
      float slope=radius*freq*depth;
      float y=q.y-base;
      if(abs(y)>radius+0.157)continue;
      float left=length(vec2(1,rise-slope));
      float right=length(vec2(1,rise+slope));
      float below=(y+height)/left;
      float above=(height-y)/right;
      float inside=twist>=0.0?min(below,above):min(-below,-above);
      float focus=1.0+0.271*abs(row)+0.373*wide;
      float soft=aa*focus;
      float cover=smoothstep(-soft,soft,inside)*smoothstep(0.0,0.731*soft,abs(height));
      float width=abs(height);
      float v=clamp(y*sign(twist)/max(0.00001,width),-1.0,1.0);
      vec3 normal=normalize(vec3(rise*depth+v*radius*freq,-depth,twist));
      normal*=twist<0.0?-1.0:1.0;
      float shadow=bell(max(0.0,abs(y+0.027)-width)*19.31);
      c*=1.0-shadow*0.691;
      float charge=bell((0.937*q.x+0.217*k+0.131*y+0.537*m.y)*3.171);
      float strength=0.391+1.171*u_p.w;
      float clothShadow=0.037+0.071*light;
      if(cover>0.0) {
        // The Jacquard repeat stays on the cloth. As a fold turns
        // away from the viewer a larger area of its reverse becomes
        // smaller than one pixel and resolves to the average dye.
        float along=q.x*0.677+0.157*k+0.117*u_seed.y;
        vec2 at=vec2(0.079+abs(mod(along,1.659)-0.8295),0.477+0.129*sin(1.93*k)+0.29*v);
        float footprint=px*max(1.191,0.29*length(vec2(1,rise+v*slope))/max(px,width));
        float figure=weave(at,footprint);
        float pattern=smoothstep(0.631,1.319,figure);
        float rhythm=0.5+0.5*cos(1.79*k+0.47*u_seed.x);
        vec3 groundDye=mix(wine,rose,0.19+0.81*rhythm);
        vec3 weft=mix(rose,apricot,0.17+0.79*rhythm);
        vec3 color=mix(groundDye,weft,pattern);
        float shadowEdge=smoothstep(0.0,0.037,inside);
        float beam=max(0.0,dot(normal,key));
        float lightness=0.079+0.31*beam+0.031*light;
        float rim=max(0.0,dot(normal,hair));
        vec3 reflection=reflect(vec3(0,0,-1),normal);
        float blur=px*freq+1.293*px*radius*freq/max(px,width);
        float shine=softTrace(reflection.y+0.29*reflection.x-0.317*n.y,0.31,blur);
        float glint=softTrace(reflection.x-0.711*reflection.y-0.513,0.191,blur);
        float interval=0.0137-0.0067*u_complexity;
        float yarn=warpThread(q.x+0.013*k,interval,interval*0.191,soft);
        float spun=0.753+0.339*yarn;
        float tint=0.43+0.57*figure;
        vec3 cloth=color*lightness*spun*tint;
        cloth+=mix(weft,gold,0.239)*pattern*rim*(0.17+0.131*pool);
        cloth+=mix(weft,ivory,0.39)*tint*spun*strength*(0.083*shine+0.079*glint);
        cloth+=gold*charge*pattern*(0.027+0.19*yarn)*beam;
        cloth*=0.631+0.369*shadowEdge;
        float offset=min(1.731*border,0.227*radius);
        float seam=softTrace(inside-offset,0.119*border,soft);
        seam*=smoothstep(2.19*border,4.91*border,width);
        cloth+=gold*(0.037+0.191*beam)*seam;
        c=mix(c,cloth,cover);
      }
      // Only exchange the draw order when the two cords are far
      // apart on screen. Illumination tracks each cord continuously.
      for(int j=0;j<2;j++) {
        float signAt=(j==0?-1.0:1.0)*(depth<0.0?-1.0:1.0);
        vec2 edgeAt=cordCurve(y,angle,freq,rise,signAt*radius);
        float d=edgeAt.x;
        float front=0.5+0.5*signAt*depth;
        float f=d/border;
        float edge=1.0-smoothstep(-soft,soft,abs(d)-border);
        float roll=sin(2.0*angle+0.61*m.y+0.73*signAt);
        float enamel=softTrace(f-0.53*roll,0.317,soft/border);
        float flange=softTrace(abs(f)-0.79,0.137,soft/border);
        float slopeAngle=atan(edgeAt.y);
        float grazing=cos(slopeAngle+0.471*n.x-0.39);
        float tight=smoothstep(0.143,0.613,border*freq*freq*radius);
        float reflection=bell((grazing-0.81)*6.37);
        reflection*=1.0-0.737*tight*smoothstep(0.93,1.0,abs(twist));
        float curl=0.137+0.83*front;
        float fibre=grainField(vec2(q.x,f*border)+k,271.37);
        float coil=warpThread(q.x+0.73*d,0.0117,0.0023,soft);
        vec3 cord=apricot*(clothShadow+0.27*pool)+gold*(0.027+0.417*flange);
        cord+=mix(gold,ivory,0.71)*strength*enamel*(0.23+0.53*charge+1.13*reflection);
        cord*=curl*(0.753+0.19*fibre+0.49*coil);
        c=mix(c,cord,edge);
        float halo=mix(0.0193,1.231*border,tight);
        c+=gold*charge*strength*(0.009+0.041*reflection)*curl*softTrace(d,halo,soft);
      }
    }
    float gate=length((fn-0.5)*vec2(0.913,1.493));
    float wing=smoothstep(0.17,0.579,gate);
    c*=0.439+0.739*wing;
    return glintExposure(c+0.49*u_pal[0],fn);
  }
`;
