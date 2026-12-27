// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// A line of polished bobs receding into the hall. All have the same
// physical length and period. Stagger the release times, and separate
// the swings in depth so that neighbours can pass without colliding.
export const PENDULUM_ARCS = FOUNDRY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.137,1.071);
    vec2 m=lampOrbit(0.213*u_seed.z,t,travel);
    vec2 breeze=lampOrbit(1.731+0.097*u_seed.y,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float px=opticalPixel();
    float tall=1.0-smoothstep(0.63,1.47,aspect);
    vec2 p=framePoint(fn);
    float count=floor(u_p.x+0.5);
    vec3 red=dispersed(u_pal[1],-0.147);
    vec3 brass=dispersed(u_pal[2],0.207);
    vec3 gold=gel(u_pal[3]);
    vec3 silver=lampColour();
    vec3 metal=mix(brass,gold,0.37);
    float arcLight=u_p.z;
    float thread=u_p.w;
    vec2 screen=gelPoint(fn);
    vec2 view=vec2(0.451+0.237*screen.x,0.329-0.369*screen.y)+0.017*m;
    vec2 blur=vec2(0.0197,0.0137);
    vec3 room=textureLod(u_material,view,4.91).rgb*0.391;
    room+=textureLod(u_material,view+blur,4.91).rgb*0.193;
    room+=textureLod(u_material,view-blur,4.91).rgb*0.193;
    room+=textureLod(u_material,view+vec2(blur.y,-blur.x),4.91).rgb*0.223;
    float haze=0.79+0.219*brush(p*2.491+u_seed.xz+0.27*m);
    vec3 c=workshopDye(room,mix(silver,red,0.391),brass,metal)*0.291;
    c+=red*haze*(0.019+0.017*breeze.y);
    c+=brass*0.019*bell((p.y+0.397)*4.931);
    vec3 shine=vec3(0);
    vec3 lamp=normalize(vec3(-0.791,0.651,0.247));
    vec3 fill=normalize(vec3(0.91,0.271,-0.19));
    float spacing=2.11/(count-1.0);
    float arm=2.13;
    float gaugeValue=(u_p.y-0.004)/0.012;
    float bob=(0.731+0.269*gaugeValue)*min(0.461*spacing,0.101)*(1.0-0.257*tall);
    float mixEye=0.93;
    float angle0=0.117*u_seed.x;
    // Rotate the reflected room, not the physical vertical. A short
    // camera truck reveals a different section of the same windows.
    mat2 yaw=turn(0.231+0.097*m.y+0.071*breeze.x);
    for(int i=0;i<14;i++){
      float k=float(i);
      if(k>=count)break;
      float z=k/(count-1.0);
      float distance=3.87-2.11*z;
      float scale=1.679/distance;
      float focus=0.019+0.077*abs(z-0.79);
      float softness=0.00057+0.0139*pow(abs(z-0.871),1.71);
      float aa=length(vec2(px,softness));
      // Vary the number of travelling crests along the suspension rail.
      float angle=angle0+4.031*wfDensity()*z+0.137*z*z;
      float swing=swingAt(angle,t,travel);
      float swingRange=0.113*(1.0-0.617*tall);
      float tilt=swingRange*swing;
      float radius=scale*bob;
      float height=scale*arm;
      float roomLeft=max(0.0,0.49*aspect-0.473*(2.67*swingRange+bob));
      float roomRight=max(0.0,0.49*aspect-0.991*(2.67*swingRange+bob));
      // Project the fixed point of suspension and its exact circle.
      // Camera parallax is larger on the nearest thread.
      float u=0.69*z+0.31*z*z;
      float rail=mix(-roomLeft,roomRight,u)+0.017*scale*m.x;
      vec2 anchor=vec2(rail,(1.811-0.093*tall)*scale+0.079*tall-0.057);
      vec2 local=turn(-tilt)*(p-anchor);
      vec2 delta=local+vec2(0,height);
      vec2 d=turn(tilt)*delta;
      float len=length(d);
      float sdf=len-radius;
      float pitch=(0.00091+0.00123*z);
      float top=smoothstep(-aa,aa,delta.y);
      float wire=softTrace(local.x,pitch,aa);
      float line=softTrace(local.x-0.47*pitch,0.37*pitch,aa);
      float streak=bell((delta.y*0.917-0.131-0.39*breeze.y+0.179*z)*9.317);
      float quantity=thread*top*(0.37+0.63*smoothstep(0.113,0.37,abs(p.y)));
      vec3 filament=brass*(0.071+0.317*streak)+silver*(0.117+0.317*streak);
      c*=1.0-0.731*wire*quantity;
      c+=quantity*filament*(0.239*wire+0.73*line);
      // A trace in the direction of the last part of the swing.
      // Its length tends to zero at either stationary point.
      float velocity=swingRange*travel*cos(angle+t);
      float along=local.x;
      float path=length(local)-height;
      float motion=velocity*height;
      float run=sqrt(0.00091+0.891*motion*motion);
      float trail=bell(along/run)*smoothstep(-0.0031,0.0031,-along*motion);
      // Open the shutter after leaving the resting frame. Clear
      // the trail again before the splice so paused and moving
      // projections agree on the same initial pose at every speed.
      float shutter=smoothstep(0.0,0.239,1.0-cos(u_theta));
      float energy=arcLight*shutter*smoothstep(0.0071,0.19,abs(motion));
      energy*=trail*(1.0-smoothstep(-0.09,0.0,local.y));
      float gauge=u_p.y*scale;
      float arc=softTrace(path,0.49*gauge,aa);
      float broad=softTrace(path,3.71*gauge,aa);
      c+=metal*energy*(0.431*arc+0.053*broad);
      c+=brass*0.043*bell(sdf/(0.031+radius));
      if(delta.y>0.0&&delta.y<1.37*radius+aa&&abs(delta.x)<0.19*radius+aa){
        float v=delta.y/radius;
        float width=mix(0.191,0.061,smoothstep(1.17,1.29,v));
        float neck=abs(delta.x)-radius*width;
        float cap=1.0-smoothstep(-aa,aa,max(neck,delta.y-1.371*radius));
        float groove=softTrace(delta.y-1.13*radius,0.037*radius,aa);
        float highlight=softTrace(delta.x+width*radius*0.53,radius*0.041,aa);
        c=mix(c,metal*0.161,cap);
        shine=mix(shine,gold*(0.69*highlight+0.231*groove),cap);
      }
      if(sdf<aa){
        // Use the true spherical normal. Mip the reflected room by
        // angular footprint, especially near the limb of each bob.
        vec2 point=d/radius;
        float square=dot(point,point);
        float front=sqrt(max(0.0,1.0-square));
        vec3 normal=normalize(vec3(point,front));
        vec3 eye=normalize(vec3(-p.x*mixEye,-p.y,1.679));
        vec3 ray=reflect(-eye,normal);
        // Parallax of the nearby walls is strongest on the closest
        // weight. Keep the reflection in the moving observer's frame.
        ray.xz=yaw*ray.xz;
        vec3 armTip=vec3(rail/scale+arm*sin(tilt),p.y/scale,1.071-2.11*z);
        ray=normalize(ray+0.227*armTip);
        float cone=focus+(0.91*aa/radius)/max(0.33,front);
        vec3 panel=shopWindow(ray,cone);
        float rim=pow(1.0-front,3.0);
        vec3 alloy=mix(red,brass,0.47+0.317*z);
        vec3 body=mix(alloy,metal,0.197+0.497*rim);
        vec3 realLight=workshopDye(panel,mix(gold,silver,0.79),brass,body);
        float hot=studioBox(ray,lamp,0.179,cone);
        float cool=studioBox(ray,fill,0.117,cone);
        float ceiling=softTrace(ray.y-0.317,0.117,cone);
        float strip=softTrace(ray.y+0.671,0.047,cone);
        float base=0.013+0.083*max(0.0,normal.y)+0.051*rim;
        vec3 tint=body*(base+0.057*ceiling+0.173*strip);
        vec3 flash=realLight*(1.371+0.691*rim)+silver*(2.119*hot+1.37*cool);
        float edge=softTrace(sdf+0.011*radius,0.019*radius,aa);
        float sideKey=smoothstep(0.03,0.97,normal.x*0.83+normal.y*0.51);
        float coverage=1.0-smoothstep(-aa,aa,sdf);
        float contact=1.0-0.731*spot((delta/radius-vec2(0,0.971))*vec2(4.31,11.17));
        c=mix(c,tint*contact,coverage);
        shine=mix(shine,flash*contact,coverage)+edge*gold*(0.039+0.351*sideKey);
      }
    }
    vec3 light=lanternExposure(c,shine,fn,1.109)+0.617*glintExposure(shine,fn);
    float meter=luma709(light)/(0.169+0.931*smoothstep(0.169,0.357,abs(p.y)));
    return light*inversesqrt(1.0+meter*meter);
  }
`;
