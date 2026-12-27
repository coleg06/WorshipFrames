// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// An orbit of blown glass around a clearing in the dust. A camera
// sees the same distant cloud behind, reflected in and through each
// satellite. Refraction travels through both interfaces of the sphere.
export const SATELLITES = FOUNDRY + glsl`
  vec3 nightSky(vec2 uv,float lod,vec3 blue,vec3 cyan,vec3 lamp) {
    vec2 ramp=max(abs(uv-0.5)-0.417,vec2(0.0));
    float edge=length(ramp);
    // Grazing rays travel beyond the field photographed by the
    // camera. Arch them into darkness without extruding an edge.
    vec2 st=uv-sign(uv-0.5)*(ramp-ramp/(1.0+12.57*ramp));
    vec3 light=textureLod(u_material,st,lod+min(3.0,7.0*edge)).rgb;
    float heat=1.37*max(0.0,light.r-light.b);
    float cloud=1.131*max(0.0,light.b-light.r);
    vec3 body=blue*(0.529*light.r+heat)+cyan*(cloud+0.239*light.g);
    return (body+lamp*min(light.r,light.b)*0.791)*exp(-3.917*edge);
  }
  vec3 lensStar(vec2 p,float lod,vec3 cool,vec3 light) {
    vec2 size=vec2(19.73);
    vec2 grid=p*size+u_seed.xw;
    vec2 id=floor(grid);
    vec2 h=hash22(id);
    vec2 v=fract(grid)-0.5-0.691*(hash22(id+17.91)-0.5);
    float radius=0.0097+0.0137*h.x;
    float fall=dot(v,v);
    float square=radius*radius;
    float disk=square+lod*lod;
    float star=square/disk*exp(-fall/disk);
    float bloom=0.037*square/(disk+0.00039)*exp(-fall/(disk+0.0037));
    return mix(cool,light,h.x)*(star+bloom)*smoothstep(0.639,1.0,h.y);
  }
  // Unit exit normal from the second intersection of a ray starting
  // on a sphere. Air to glass to air, including the far face.
  vec3 throughOpal(vec3 ray,vec3 n,float eta) {
    vec3 inside=refract(ray,n,1.0/eta);
    vec3 exitN=normalize(n-2.0*dot(n,inside)*inside);
    return refract(inside,-exitN,eta);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float time=lightPhase(),travel=boundedTravel(1.163,1.057);
    float azimuth=0.339*u_seed.y;
    float kickerAngle=1.593+0.391*u_seed.w;
    vec2 m=lampOrbit(azimuth,time,travel);
    vec2 n=lampOrbit(kickerAngle,-time,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.579,1.271,aspect);
    float wide=smoothstep(1.91,4.93,aspect);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 wander=0.023*m+0.0073*n;
    float crop=min(0.467,0.897/aspect);
    vec2 sky=vec2(0.51+0.119*tall,0.513+0.137*wide)+p*vec2(crop,-1.777*crop)+wander;
    vec3 violet=dispersed(u_pal[1],-0.119);
    vec3 cyan=dispersed(u_pal[2],0.083);
    vec3 gold=gel(u_pal[3]);
    vec3 white=lampColour();
    vec3 line=mix(cyan,gold,0.531);
    float lod=log2(max(1.0,crop*px*float(textureSize(u_material,0).x)));
    vec3 nebula=nightSky(sky,lod,violet,cyan,white);
    float veil=brush(p*2.317+0.161*m+u_seed.xw);
    vec3 c=nebula*0.631+violet*(0.021+0.013*veil);
    c+=0.891*lensStar(p+0.057*m,13.97*px,cyan,white);
    // The projected orbit is a conic. Its extrema are independent
    // of the positions of the satellites, so they never bump
    // the framing as the group turns. A panoramic wall gets a
    // longer orbit with the same diameter of glass.
    float focal=2.431+2.63*wide;
    vec3 view=normalize(vec3(p,-focal));
    float angle=mix(0.267,1.393,tall)+0.091*n.y-0.217*wide;
    float incline=u_p.w+0.027*m.y;
    float slope=sqrt(max(0.0,1.0-incline*incline));
    float longAxis=1.0+1.639*wide;
    mat2 roll=turn(angle);
    vec2 major=roll*vec2(longAxis,0);
    vec2 minor=roll*vec2(0,incline);
    float bead=u_p.y*min(min(1.0,0.721*aspect+0.219),1.319*aspect);
    float orbit=u_p.x*mix(0.927,0.543,tall);
    vec2 dimensions=vec2(aspect,1.0);
    vec2 available=0.477*dimensions-1.63*bead;
    vec2 extent=sqrt(1.161*major*major+minor*minor);
    vec2 bound=available/max(vec2(0.001),extent);
    float limit=min(bound.x,bound.y);
    float room=0.191*limit;
    float extra=max(0.0,orbit-limit+room);
    float radius=min(orbit,limit-room)+room*extra/(room+extra);
    float shift=radius*slope/focal;
    vec2 axis=-shift*radius*minor;
    // The initial angle comes from the two lamps. Set the travel
    // independently so no seed starts with both lamps at rest.
    float crank=0.737+0.179*sin(0.473*u_seed.z);
    float stroke=2.0*travel*sin(0.5*time)*cos(crank+0.5*time);
    float phase=0.211*u_seed.z+1.391*sin(azimuth+1.5707963)+0.391*sin(kickerAngle)-1.317*stroke;
    vec3 source=normalize(vec3(-0.79,0.637,0.317));
    vec3 fill=normalize(vec3(0.781,-0.317,-0.417));
    vec2 previous=vec2(0);
    float previousFocus=0.0;
    float previousScale=1.0;
    vec4 threads[11];
    float foreground=100.0,background=100.0;
    vec4 closest=vec4(0),second=vec4(0);
    vec2 contact=vec2(0),secondContact=vec2(0);
    int stations=7+int(floor(4.0*clamp(u_complexity,0.0,1.0)+0.5));
    float count=float(stations);
    // Adjacent centres have an angular separation of at least
    // TAU/count - 2*0.057. Bound each radius by half that chord,
    // with clearance after the 1.079 maximum size variation.
    float clearance=0.859*radius*sin(0.5*TAU/count-0.057);
    float haloLight=0.0;
    for(int i=0;i<=11;i++){
      float k=i==stations?0.0:float(i);
      float a=phase+TAU*k/count+0.057*sin(3.71*k);
      vec3 center=vec3(axis+radius*(cos(a)*major+sin(a)*minor),radius*slope*sin(a)-focal);
      float scale=-focal/center.z;
      vec2 point=center.xy*scale;
      float depth=0.5+0.5*sin(a);
      float focus=0.00039+0.0191*pow(abs(depth-0.817),2.0);
      if(i>0){
        vec2 segment=previous-point;
        float along=clamp(dot(p-point,segment)/max(0.000001,dot(segment,segment)),0.0,1.0);
        vec2 diff=p-point-along*segment;
        float defocus=mix(focus,previousFocus,along);
        float dist=length(diff);
        float width=0.0013*(1.0-0.319*tall);
        float aa=length(vec2(px,defocus));
        float wire=softTrace(dist,width,aa);
        float halo=softTrace(dist,0.0117,aa);
        float catchlight=bell((along-0.53-0.397*sin(2.73*k+m.x))*13.17);
        vec3 intensity=line*(0.719*wire+0.073*halo)+white*1.19*wire*catchlight;
        // Screen distance interpolates reciprocal depth. Compare
        // these filaments with both glass surfaces after projection.
        float range=focal/(-view.z*mix(scale,previousScale,along));
        threads[i-1]=vec4(intensity,range);
      }
      previous=point;
      previousFocus=focus;
      previousScale=scale;
      if(i==stations)break;
      float size=min(bead,min(0.249*radius,clearance))*(0.87+0.209*cos(2.719*k+u_seed.x));
      vec3 toRay=cross(center,view);
      float d=length(toRay);
      float dist=scale*(d-size);
      haloLight+=0.063*exp(-abs(dist)*51.31)*depth;
      float aa=length(vec2(px,focus));
      if(dist>aa)continue;
      float distance=dot(view,center)-sqrt(max(0.0,size*size-d*d));
      float cover=1.0-smoothstep(-aa,aa,dist);
      vec2 pair=vec2(cover,aa/(size*scale));
      if(distance<foreground){
        background=foreground;
        second=closest;
        secondContact=contact;
        foreground=distance;
        closest=vec4(center,size);
        contact=pair;
      } else if(distance<background) {
        background=distance;
        second=vec4(center,size);
        secondContact=pair;
      }
    }
    c+=mix(cyan,violet,0.629)*haloLight;
    for(int i=0;i<2;i++){
      vec4 sphere=i==0?second:closest;
      if(sphere.w==0.0)continue;
      vec2 hit=i==0?secondContact:contact;
      vec3 center=sphere.xyz;
      vec3 at=(dot(view,center)*view-center)/sphere.w;
      float front=sqrt(max(0.0,1.0-dot(at,at)));
      // The last covered pixel can lie just outside the silhouette.
      // Sample on the inner side of grazing so the exit ray stays
      // below the angle of total internal reflection.
      vec3 normal=normalize(at-max(front,0.023)*view);
      float footprint=hit.y/max(0.219,front);
      float blur=0.031+0.61*footprint;
      float level=log2(max(1.0,217.0*blur));
      vec3 r=reflect(view,normal);
      vec3 red=throughOpal(view,normal,1.447);
      vec3 blue=throughOpal(view,normal,1.493);
      vec2 entry=sky+vec2(-0.017,0.019);
      vec2 travelRay=vec2(0.37,-0.61);
      vec3 ruby=nightSky(entry+(red.xy-view.xy)*travelRay,level,violet,cyan,white);
      vec3 ice=nightSky(entry+(blue.xy-view.xy)*travelRay,level,violet,cyan,white);
      vec3 glass=vec3(ruby.r,0.5*(ruby.g+ice.g),ice.b);
      vec2 atSky=vec2(0.497,0.479)+wander+r.xy*vec2(0.429,-0.49);
      vec3 bounce=nightSky(atSky,level,violet,cyan,white);
      vec3 nearby=normalize(1.973*source-vec3(center.xy,center.z+focal));
      vec3 wing=normalize(1.391*fill-vec3(center.xy,center.z+focal));
      float key=studioBox(r,nearby,0.103,blur);
      float kicker=studioBox(r,normalize(nearby+vec3(-0.091,-0.119,0.21)),0.047,blur);
      float foot=studioBox(r,wing,0.279,blur);
      float glint=studioBox(red,-nearby,0.151,blur);
      float refracted=softTrace(blue.y+0.351,0.093,blur);
      float side=0.47+0.53*max(0.0,dot(r,source));
      float strip=softTrace(dot(r,nearby)-0.731,0.053,blur)*side;
      float arc=softTrace(dot(r,wing)-0.849,0.119,blur)*side;
      float flare=softTrace(dot(blue,wing)-0.923,0.051,blur);
      float edge=pow(1.0-front,2.71);
      float depth=0.5+0.5*(center.z+focal)/radius;
      vec3 tint=mix(violet,cyan,0.061+0.817*depth);
      vec3 pearl=tint*(0.0091+0.027*front)+glass*(1.391-0.791*edge);
      float hot=pow(max(0.0,dot(-normal,source)),2.0);
      pearl+=tint*(0.039+0.091*refracted)*hot+0.061*cyan*strip;
      pearl+=gold*0.237*arc+white*0.291*flare;
      vec2 magnified=p+0.497*(red.xy-view.xy);
      pearl+=lensStar(magnified+0.057*m,4.31*footprint,cyan,white)*1.37;
      pearl+=bounce*(0.37+3.173*edge)+tint*0.73*edge;
      pearl+=white*(2.71*key+0.791*kicker+0.231*glint)+gold*(0.73*foot+0.17*refracted*hot);
      c=mix(c,pearl,hit.x);
    }
    for(int i=0;i<11;i++){
      if(i==stations)break;
      vec4 thread=threads[i];
      float width=min(0.013,0.003+0.813*px);
      float light=1.0-contact.x*smoothstep(-width,width,thread.w-foreground);
      light*=1.0-secondContact.x*smoothstep(-width,width,thread.w-background);
      c+=u_p.z*thread.rgb*light;
    }
    float gate=length((fn-0.5)*vec2(0.97,1.29));
    vec3 light=c+u_pal[0]*0.391;
    // A teal or lime nebula occupies much more of the photopic
    // range than the default blue. Keep the bright ends of the
    // orbit but roll off the diffuse exposure in the title area.
    float bright=smoothstep(0.29,0.719,luma709(0.5*(cyan+violet)));
    light*=1.0-0.331*bright*(1.0-smoothstep(0.371,0.591,gate));
    float meter=luma709(light)/(0.153-0.039*bright+0.797*smoothstep(0.231,0.633,gate));
    return light*inversesqrt(1.0+meter*meter);
  }
`;
