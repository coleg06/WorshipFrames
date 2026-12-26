// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { MOVING_AIR } from './house-lights.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { glsl } from './shared.js';

// The source lies above the far end of the nave. Intersect a ray from
// the stone, or a point in the mist, with the same tall window. Units
// are camera heights above the flags. The camera looks along +Y.
const TRANSMISSION = STILL_LIFE + glsl`
  float naveScale() {
    return max(1.0,u_resolution.x/u_resolution.y*941.0/1672.0);
  }
  vec2 naveFrame(vec2 fn) {
    float wide=smoothstep(1.81,4.91,u_resolution.x/u_resolution.y);
    return camera(fn,vec2(0.5),vec2(836.0,470.5-97.0*wide),naveScale());
  }
  vec2 naveSun() {
    float t=u_theta*max(1.0,u_osc);
    return vec2(-1.77*sin(1.93*u_p.x),0.68)+vec2(
      0.0117*sin(t+0.47)+0.0051*sin(u_theta+2.7),
      0.0067*cos(t-0.71)-0.0029*cos(u_theta+1.1));
  }
  const float wall=6.6;
  // Camera and window wall meet obliquely. Projecting the sill on
  // the flags gives it a natural vanishing point away from the lens.
  vec3 windowHit(vec2 slope,vec2 sun,float depth) {
    float tilt=0.589*sun.x;
    float centerX=3.61*sun.x+0.831;
    float travel=(wall+tilt*centerX-depth*(1.0+tilt*slope.x))/(1.0+tilt*sun.x);
    float x=(depth*slope.x+travel*sun.x-centerX)*sqrt(1.0+tilt*tilt);
    return vec3(x,1.0-depth*slope.y+travel*sun.y,travel);
  }
  // Pressure of the ironwork, a clear border, and little circles of
  // enamel inset in each lancet. Blur grows with the distance from
  // the glass, as seen from different points on the solar disc.
  vec3 lancetLight(vec2 q,float id,float blur,bool detail) {
    float x=q.x-id*1.117;
    float y=q.y-1.259-0.047*abs(id);
    float head=y-1.391+0.281*abs(id);
    float d=0.889-length(vec2(abs(x)+0.401,max(0.0,head)));
    // The sill and reveal overlap, each occluding a different
    // part of the solar disc. Round their intersection at the
    // scale of the penumbra rather than clipping to a rectangle.
    float corner=max(0.0,1.0-abs(d-y)/(2.0*blur));
    d=min(y,d)-0.5*blur*corner*corner;
    if(d<=-blur)return vec3(0);
    float open=smoothstep(-blur,blur,d);
    float ring=bell((d-0.059)/(0.019+blur))*0.019/(0.019+blur);
    float inner=bell((d-0.103)/(0.013+blur))*0.023/(0.023+blur);
    vec3 ruby=mix(vec3(1.0,0.019,0.031),gel(u_pal[2]),0.873);
    vec3 blue=mix(vec3(0.023,0.213,1.0),gel(u_pal[1]),0.813);
    vec3 straw=mix(vec3(1.0,0.473,0.091),gel(u_pal[3]),0.767);
    vec3 white=vec3(1.0,0.871,0.637);
    float odd=mod(id,2.0);
    vec3 ground=mix(blue,straw,odd)*0.407;
    vec3 rim=mix(straw,ruby,odd);
    // Horizontal saddle bars divide the longer light into colored
    // scenes. Flashed glass leaves dark and light patches in each.
    float panel=y+0.013+odd*0.19;
    vec2 u=vec2(x,mod(panel,0.591)-0.2955);
    float r=length(u);
    float roundel=1.0-smoothstep(0.231-blur,0.231+blur,r);
    vec3 jewel=mix(ruby,blue,odd);
    vec3 c=mix(ground,jewel*0.79,roundel);
    float lead=bell((r-0.239)/(0.016+blur))*0.021/(0.021+blur);
    if(detail) {
      vec2 petal=abs(u);
      if(petal.y>petal.x) petal=petal.yx;
      float arc=length(petal-vec2(0.121,0));
      float bud=1.0-smoothstep(0.061-blur,0.061+blur,arc);
      float button=bell(r/(0.039+blur));
      float course=panel/0.591;
      float leaded=brush(vec2(4.31*id+3.19,course+0.37));
      vec3 heart=mix(white,straw,0.61+0.33*leaded);
      float lobe=bell((arc-0.079)/(blur+0.011));
      c=mix(c,heart*1.19,0.677*bud);
      c=mix(c,rim*1.47,button);
      c*=1.0-0.071/(0.071+blur)*lobe;
      float seam=bell((abs(u.x)+abs(u.y)-0.331)/(blur+0.017));
      c=mix(c,white*1.91,0.027/(0.027+blur)*seam);
      c*=1.0-0.907*bell((abs(u.y)-0.295)/(0.014+0.493*blur));
      c*=1.0+0.417*leaded;
    }
    c*=1.0-0.98*lead;
    float lower=smoothstep(-0.013,0.361,y);
    c=mix(c,rim,(0.317+0.496*lower)*(1.0-smoothstep(0.071-blur,0.071+blur,d)));
    c=mix(c,white,0.731*ring)*(1.0-0.667*inner);
    float t=u_theta*max(1.0,u_osc);
    vec2 sky=q*vec2(0.763,1.171)+u_seed.xy;
    float change=brush(sky+vec2(0.731*sin(t-0.73),0.467*cos(t+0.17)));
    float key=exp2(1.371*change+0.629*sin(2.73*id+u_theta+0.19));
    key*=1.389-0.811*step(0.1,abs(id));
    c=mix(c,vec3(1.11,1.0,0.87)*luma709(c),0.167);
    return c*open*key*(0.41+0.59*lower);
  }
  // Add the angular extent of each window separately. Penumbras
  // can overlap across a stone mullion at shallow angles.
  vec3 triptych(vec2 q,float blur,bool detail) {
    vec3 beam=vec3(0);
    for(int i=-1;i<=1;i++) {
      float id=float(i);
      if(abs(q.x-id*1.117)<0.489+blur) beam+=lancetLight(q,id,blur,detail);
    }
    return beam;
  }
`;

export const NAVE_AIR = TRANSMISSION + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=naveFrame(fn);
    vec2 slope=(p-vec2(836,91))/1547.0;
    vec2 sun=naveSun();
    float floorY=1.0/max(slope.y,0.053);
    float farY=min(wall,floorY);
    // The pillars in the foreground occlude the far part of the shaft.
    float right=smoothstep(1117.0,1341.0,p.x)
               *(1.0-smoothstep(217.0,391.0,p.y-0.15*(p.x-1240.0)));
    float left=(1.0-smoothstep(139.0,367.0,p.x))*(1.0-smoothstep(177.0,321.0,p.y));
    float columns=max(right,left);
    vec3 origin=windowHit(slope,sun,0.0);
    vec3 slopeRay=windowHit(slope,sun,1.0)-origin;
    float start=origin.y;
    float rate=max(0.014,-slopeRay.y);
    float first=max(0.0,(start-3.629)/rate);
    float last=min(farY,(start-1.031)/rate);
    float stepY=max(0.0,last-first)/13.0;
    // Integrate the angular width of each step. A point sample
    // here produces a stack of false beams when one step crosses
    // a whole bar of the window, especially at a grazing angle.
    float travel=length(slopeRay.xy)*stepY;
    float radius=length(vec2(0.061+0.043*u_p.w,0.763*travel));
    vec3 air=vec3(0);
    for(int i=0;i<13;i++) {
      float y=first+stepY*(float(i)+0.5);
      vec3 point=origin+slopeRay*y;
      air+=triptych(point.xy,radius,false)*smoothstep(0.0,0.41,point.z);
    }
    float mist=carry(p*vec2(0.0031,0.0047)+u_seed.xy,vec2(1.71,-0.91),0.19);
    float haze=exp2(0.913*mist)*u_p.y;
    haze*=1.0-0.27*smoothstep(1.17,1.71,-sun.x);
    air*=0.077*stepY*haze*(1.0-0.91*columns);
    air=mix(air,vec3(1.17,1.03,0.93)*luma709(air),0.31);
    return sqrt(clamp(air,0.0,1.0));
  }
`;

export const NAVE = TRANSMISSION + FINE_DUST + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=naveFrame(fn);
    float pixel=plateFootprint(naveScale());
    vec3 flag=negativeAt(p,pixel);
    float albedo=luma709(flag);
    vec2 slope=(p-vec2(836,91))/1547.0;
    vec2 sun=naveSun();
    float floorY=1.0/max(slope.y,0.053);
    // The stone courses have a slight relief. Keep the shadows and
    // worn spots in the surface as the projected colours move over it.
    float grain=brush(p*0.071);
    vec3 ray=windowHit(slope,sun,floorY);
    vec2 hit=ray.xy;
    float foot=max(length(dFdx(hit)),length(dFdy(hit)));
    // The penumbra spans the full trip from the elevated glass to
    // the flags. The sill stays soft even under the closest pane.
    float distance=max(0.0,ray.z)*length(vec3(sun,1.0));
    float defocus=(0.047+0.041*u_p.w)*smoothstep(2.713,5.37,floorY);
    float blur=0.637*foot+(0.0041+0.0173*u_p.w)*distance+defocus;
    vec3 air=texture(u_lightField,fn).rgb;
    air*=air;
    vec3 c=roomLight(flag,0.43)*0.573+air;
    // The back of the visible floor and the tilted glass plane
    // are different surfaces. Fade the first out under the arcade
    // and reject a light ray that meets the pane behind the stone.
    float visible=smoothstep(0.0,0.413,ray.z)*(1.0-smoothstep(wall-1.21,wall,floorY));
    if(visible>0.0) {
      hit.y+=0.0117*grain+0.093*(albedo-0.041);
      hit.x+=0.0079*brush(p*0.137);
      // Variations in the thickness of blown glass refract the light
      // differently across a panel. Do not distort the actual floor.
      vec2 glass=hit*vec2(7.1,9.13)+u_seed.wx;
      float ream=brush(glass);
      float pane=clamp(floor(hit.x/1.117+0.5),-1.0,1.0);
      float sill=hit.y-1.259-0.047*abs(pane);
      float head=max(0.0,sill-1.391+0.281*abs(pane));
      float stop=0.889-length(vec2(abs(hit.x-1.117*pane)+0.401,head));
      float clear=smoothstep(0.019,0.173,min(stop,sill));
      hit+=vec2(ream,brush(glass*0.79+53.1))*(0.013+0.019*clear);
      vec3 panel=triptych(hit,blur,true);
      float ripple=brush(hit*vec2(17.7,11.7));
      float spotty=exp2(0.871*ripple+0.793*ream);
      // Recover diffuse reflectance from the cool ambient exposure.
      // Gaps between stones remain dark even in direct sunlight.
      vec3 stone=flag*vec3(1.31,1.0,0.731);
      float bevel=0.917+0.167*grain;
      vec3 diffuse=7.83*stone*bevel;
      float grazing=0.059*bell(slope.y/0.45)*smoothstep(0.003,0.067,albedo);
      vec3 transmission=panel*(diffuse+grazing)*spotty;
      // Light scattered into the neighbouring stone is broader
      // than the mullions. All three panes contribute at the join.
      float hall=bell((hit.y-2.187)/1.139);
      vec3 warm=mix(gel(u_pal[3]),gel(u_pal[2]),0.397);
      vec3 halation=0.47*hall*(bell(hit.x/0.61)*gel(u_pal[1])
                        +bell((abs(hit.x)-1.117)/0.59)*warm);
      c+=visible*(transmission+halation*(0.013+0.133*diffuse));
    }
    float t=u_theta*max(1.0,u_osc)+0.331*sin(u_theta);
    float dust=dustAt(p/941.0,t,detailFootprint(naveScale())/941.0,u_p.z);
    c+=u_p.z*dust*(vec3(0.053,0.037,0.017)+air*3.71);
    float edge=smoothstep(0.21,0.47,abs(fn.x-0.5));
    float wide=smoothstep(1.91,4.73,u_resolution.x/u_resolution.y);
    float knee=0.109-0.019*wide+0.463*smoothstep(0.69,0.91,1.0-fn.y)+0.079*edge;
    return c/(1.0+luma709(c)/knee);
  }
`;
