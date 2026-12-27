// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FINE_DUST } from './still-life.js';
import { FOUNDRY } from './foundry.js';

// A pendant seen from below. Find the nearest point on each projected
// hoop, reconstruct the tangent in three dimensions and roll an opal
// diffuser around the underside of a brass extrusion.
export const HALO_RINGS = FOUNDRY + FINE_DUST + glsl`
  vec2 haloFoot(vec2 point,float tilt) {
    // The nearest foot is in the same quadrant. On the major axis
    // inside the evolute it lies above that axis. Use that solution
    // to start the search even at the narrow tips of the ellipse.
    vec2 p=abs(point);
    float e=1.0-tilt*tilt;
    float x=min(1.0,p.x/max(e,0.00001));
    vec2 axis=vec2(x,sqrt(max(0.0,1.0-x*x)));
    vec2 q=normalize(vec2(max(0.000001,p.x),p.y/tilt));
    if(axis.y>q.y)q=axis;
    for(int j=0;j<4;j++){
      vec2 v=vec2(q.x,tilt*q.y);
      vec2 a=vec2(-q.y,tilt*q.x);
      float slope=dot(p-v,a);
      float curve=max(0.001,dot(a,a)+dot(p-v,v));
      float move=clamp(slope/curve,-0.39,0.39);
      q=normalize(max(vec2(0),q+move*vec2(-q.y,q.x)));
    }
    return q*mix(vec2(-1),vec2(1),step(vec2(0),point));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float time=lightPhase(),travel=boundedTravel(1.161,1.069);
    vec2 m=lampOrbit(0.141*u_seed.y,time,travel);
    vec2 s=lampOrbit(1.391+0.21*u_seed.w,-time,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float px=opticalPixel();
    float narrow=1.0-smoothstep(0.571,1.587,aspect);
    float wide=smoothstep(1.83,4.931,aspect);
    float scale=1.0-0.43*narrow+0.129*wide;
    vec2 p=framePoint(fn);
    float bank=-0.133+0.009*m.x+0.007*s.y;
    vec2 hall=turn(-bank)*p;
    vec2 window=vec2(0.229,0.193)+hall*vec2(0.227,-0.453)+0.023*m;
    vec3 blue=dispersed(u_pal[1],-0.137);
    vec3 amber=gel(u_pal[2]);
    vec3 pin=gel(u_pal[3]);
    vec3 ivory=lampColour();
    vec3 alloy=mix(amber,pin,0.191);
    // Integrate the out-of-focus clerestory over a circular stop.
    // Keep mullions and the lamp supports vertical in the same frame.
    vec3 room=vec3(0);
    vec2 disk=vec2(0.0039,0.0);
    for(int tap=0;tap<16;tap++){
      vec2 offset=disk*sqrt(float(tap)+0.57)*vec2(0.73,1.46);
      room+=textureLod(u_material,window+offset,3.13).rgb;
      disk=turn(2.39996)*disk;
    }
    room*=smoothstep(-0.11,0.057,window.x)/16.0;
    vec3 fog=workshopDye(room,blue,amber,mix(blue,ivory,0.17));
    vec2 mistPoint=p*vec2(3.137,1.197)+0.33*m+u_seed.zy;
    float air=0.591+0.307*brush(mistPoint)+0.139*brush(mistPoint*2.71+s);
    float shaft=bell(2.37*(p.x-0.47*p.y+0.617+0.19*m.x));
    vec3 c=blue*(0.006+0.027*air*shaft)+fog*0.187;
    c+=blue*0.023*air*bell(4.37*(p.y+0.317));
    c+=amber*0.021*spot((p-vec2(0.457,0.37))*vec2(1.57,2.73));
    vec3 shine=vec3(0);
    vec3 softbox=normalize(vec3(-0.79,0.17,0.631));
    vec3 bounce=normalize(vec3(0.63,-0.47,-0.391));
    float inclination=0.164+0.491*u_p.y+0.039*m.y;
    float side=sqrt(1.0-inclination*inclination);
    float opening=0.31+0.217*u_p.x;
    mat2 roll=turn(bank);
    vec3 down=vec3(0,-side,inclination);
    vec2 q=turn(-bank)*(p-vec2(0.119*min(aspect,2.739)*(1.0-0.87*narrow)+0.041*m.x,0.019+0.017*s.y));
    vec2 haze=vec2(0);
    float nearOcclusion=0.0;
    for(int i=0;i<5;i++){
      float k=float(i),z=0.25*k;
      float r=scale*(0.713-0.557*z);
      // Leave space between successive rear edges at every pitch.
      // Looking up into the fixture foreshortens the vertical drops.
      float rack=(0.719+0.113*narrow+0.073*wide)*side;
      float minimum=scale*(0.557*inclination+0.119*u_p.z+0.079);
      float gap=rack-minimum;
      float drop=0.5*(rack+minimum+sqrt(gap*gap+0.0021));
      float lower=-0.297-0.047*narrow+0.047*wide;
      float height=lower+drop*(1.0-z)+0.019*z*(1.0-z);
      vec2 v=q-vec2(0,height);
      float barrel=0.0147*scale*(1.0-0.317*z)*u_p.z;
      float blur=0.00039+0.0071*pow(abs(z-0.319),2.0);
      float aa=length(vec2(px,blur));
      float intensity=u_p.x*(1.0+0.213*swingAt(1.93*k,time,travel));
      // Three fine suspension wires. Their lower eye follows the
      // same ring in projection when the view pitches and rolls.
      for(int j=0;j<3;j++){
        float a=-0.207+0.109*k+float(j)*TAU/3.0+0.073*s.x;
        vec2 base=vec2(cos(a),inclination*sin(a))*r;
        vec2 wire=v-base;
        float line=softTrace(wire.x,0.00111*scale,0.77*aa);
        float knot=softTrace(wire.x,0.0031*scale,aa)*bell((wire.y-barrel)/(0.01*scale));
        // The smaller rings hang inside the larger. Their wires
        // pass behind the near side and in front of the far side.
        float extent=smoothstep(-aa,aa,wire.y)*(1.0-nearOcclusion);
        float value=bell((wire.y-0.19-0.083*m.x-0.057*k)*17.1);
        c*=1.0-0.479*extent*line;
        shine*=1.0-0.317*line*extent;
        float eyelet=0.061+0.073*value+0.041*z+0.03*narrow;
        c+=alloy*extent*eyelet*(line+2.37*knot);
      }
      vec2 foot=haloFoot(v/r,inclination);
      vec2 radial=normalize(vec2(foot.x*inclination,foot.y));
      vec2 delta=v-r*vec2(foot.x,foot.y*inclination);
      float distance=length(delta);
      float d=distance-barrel;
      float outside=max(0.0,d);
      float scatter=exp(-outside/(0.0117+0.33*barrel));
      float local=0.53+0.47*dot(foot,normalize(vec2(0.971+0.13*s.x,-0.53+0.17*m.y)));
      float peak=0.5+0.5*sin(4.37*wfDensity()*v.x+0.73*k+0.917*s.x);
      float spread=intensity*(0.23+0.77*peak);
      haze.x+=scatter*spread;
      haze.y+=exp(-outside/(0.137*scale))*spread;
      if(d>aa)continue;
      // Integrate specular returns over the pixel's projected arc.
      // The angular coverage increases rapidly at the brass edge.
      vec3 housing=vec3(0),lamp=vec3(0);
      // At the ends of the ellipse the hoop tangent points into
      // the frame. Roll the cross-section around that 3D tangent
      // so the underside remains visible all the way around.
      vec3 tangent=vec3(-foot.y,foot.x*inclination,foot.x*side);
      vec3 across=vec3(radial,0.0);
      vec3 facingEye=normalize(cross(across,tangent));
      float width=dot(delta,radial);
      float lo=clamp(width-0.87*aa,-barrel,barrel);
      float hi=clamp(width+0.87*aa,-barrel,barrel);
      for(int tap=0;tap<5;tap++){
        float crossBand=mix(lo,hi,0.1+0.2*float(tap))/barrel;
        float front=sqrt(max(0.0,1.0-crossBand*crossBand));
        vec3 n=across*crossBand+facingEye*front;
        float facing=dot(n,down);
        vec3 reflected=reflect(vec3(0,0,-1),n);
        reflected.xy=roll*reflected.xy;
        reflected.xz=turn(0.357+0.371*s.x)*reflected.xz;
        float cone=0.039+0.391*aa/(barrel*max(0.191,front*facingEye.z));
        vec3 light=shopWindow(reflected,cone);
        vec3 brass=workshopDye(light,mix(blue,pin,0.431),amber,alloy);
        float key=studioBox(reflected,softbox,0.279,cone);
        float kick=studioBox(reflected,bounce,0.197,cone);
        float trim=softTrace(reflected.y+0.431,0.089,cone);
        float f=0.031+0.39*pow(1.0-front,3.0);
        vec3 body=alloy*(0.39*f+0.033*max(n.y,0.0)+0.11*trim)+0.917*brass;
        vec3 gloss=ivory*(1.71*key+0.931*kick);
        float w=min(0.43,0.417*aa/(barrel*max(front,0.391)));
        float band=smoothstep(0.671-w,0.671+w,facing);
        float lip=softTrace(facing-0.419,0.091,w);
        float gap=softTrace(facing-0.549,0.079,w);
        body*=1.0-0.89*gap;
        body+=pin*(0.079+0.271*local)*lip;
        vec3 opal=mix(amber,ivory,0.33+0.47*max(0.0,facing));
        float radiance=intensity*(0.119+0.327*local+0.251*facing+0.213*peak);
        housing+=mix(body,opal*0.071,band);
        lamp+=mix(gloss,radiance*opal,band);
      }
      float mask=1.0-smoothstep(-aa,aa,d);
      nearOcclusion=max(nearOcclusion,mask*smoothstep(-0.11,0.11,foot.y));
      c=mix(c,housing*0.2,mask);
      shine=mix(shine,lamp*0.2,mask);
    }
    c+=amber*air*(0.031*haze.x+0.013*haze.y);
    c+=pin*0.016*haze.x;
    float dust=dustAt(p-0.037*m,0.39*s.y,px,0.79);
    float scattered=(0.117+0.891*haze.y+0.219*shaft)*dust;
    vec3 light=c*0.697+u_pal[0]*0.37+shine+ivory*opening*scattered;
    float reach=length((fn-0.5)*vec2(0.837,1.17));
    float full=smoothstep(0.83,1.91,u_p.z);
    float clear=smoothstep(0.257+0.091*full,0.691,reach);
    float level=luma709(light)/(0.143-0.017*full+0.93*clear);
    return light*inversesqrt(1.0+level*level);
  }
`;
