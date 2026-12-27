// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

// The winding controls continuous rotation, the torus drives camera travel.
// Both are phase-locked to the output frame count.

import { CATHEDRAL_ASTROLABE } from './goldwork.js';
import { GLASS_HALL } from './glass-hall.js';
import { HOUSE_AIR } from './house-lights.js';
import { FILIGREE } from './metalwork.js';
import { LIGHT_RESPONSE, RADIANCE } from './radiance.js';
import { RIGGING } from './rigging.js';
import { stillLife } from './still-life.js';
import { CONCENTRIC_ARC_ARRAY } from './turntable.js';
import { TESSELLATED_PRISM } from './lead-crystal.js';
import { RIBBON_INTERLACE } from './brocade.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';

// ---------------------------------------------------------------------------
// 172 · Helix Ring Loom
// ---------------------------------------------------------------------------

const HELIX_RING_LOOM_SOURCE = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=turn(-0.243+0.042*cos(t+u_seed.y))*(p+0.046*m);
    float n=floor(u_p.x+0.5);
    float stepY=0.94/n;
    vec3 c=litSilk(p,0.69);
    vec3 copper=gel(u_pal[1]),blue=gel(u_pal[2]),gold=gel(u_pal[3]);
    for(int i=0;i<5;i++){
      float k=float(i);
      if(k>=n)break;
      float base=(k+0.5-0.5*n)*stepY;
      float phase=PI*q.x/u_p.z+0.72*k+t+u_seed.x;
      float y=q.y-base-0.122*sin(3.16*q.x-t+1.87*k);
      float radius=stepY*0.346+0.031;
      float twist=sin(phase);
      float width=u_p.y*(0.64+0.39*abs(twist));
      float wireSpacing=mix(9.0,24.0,u_complexity);
      float join=abs(fract(q.x*wireSpacing/u_p.z)-0.5)*u_p.z/wireSpacing;
      float ladder=wire(join,0.00086,aa)*smoothstep(0.0,0.029,radius*abs(twist)-abs(y));
      c+=mix(copper,blue,0.41+0.39*twist)*ladder*0.236;
      for(int j=0;j<2;j++){
        float z=float(j)*2.0-1.0;
        float d=y-z*radius*twist;
        float front=0.51+0.46*z*cos(phase);
        float glint=bell((cos(phase)*z-0.62)*5.6);
        float pulse=0.22+0.88*front;
        vec3 metal=mix(copper,blue,float(j));
        float line=wire(d,width,aa);
        c+=metal*exp(-abs(d)*41.2)*pulse*0.13;
        c=mix(c,metal*pulse*0.28,line);
        c+=gold*(0.16+0.64*glint)*wire(d+width*0.57,0.00156,aa)*u_p.w;
      }
    }
    return exposeLight(c,fn);
  }
`;

// ---------------------------------------------------------------------------
// 173 · Stage Truss Grid
// ---------------------------------------------------------------------------

const STAGE_TRUSS_GRID_SOURCE = RIGGING + glsl`
  // The sound system is flown downstage of all three bridges. Trace
  // its silhouette in the same camera coordinates as the speaker cones.
  float arrays(vec2 p,float px) {
    float a=clamp(p.y-207.0,0.0,553.0);
    float b=clamp(p.y-381.0,0.0,443.0);
    float left=86.0-a*(0.083+0.000163*a);
    float right=217.0-a*(0.061+0.000223*a);
    float start=1510.0+b*(0.144-0.000247*b);
    float end=1606.0+b*(0.211-0.000441*b);
    float nearTop=max(181.0+0.401*(p.x-104.0),176.0-0.801*(p.x-117.0));
    float nearEnd=751.0+0.191*(p.x-111.0);
    float farTop=max(373.0+0.263*(p.x-1553.0),372.0-0.527*(p.x-1553.0));
    float farEnd=803.0+0.189*(p.x-1579.0);
    float nearRig=max(max(left-p.x,p.x-right),max(nearTop-p.y,p.y-nearEnd));
    float farRig=max(max(start-p.x,p.x-end),max(farTop-p.y,p.y-farEnd));
    float body=1.0-smoothstep(-4.0-px,2.0+px,min(nearRig,farRig));
    vec2 chain=vec2(121.1,163.0)-vec2(0.137,0.109)*p.y;
    vec2 cable=vec2(1508.0,1520.0)+vec2(0.133,0.171)*p.y;
    vec2 l=abs(p.x-chain);
    vec2 r=abs(p.x-cable);
    float rigL=cover(min(l.x,l.y),2.19,px)*(1.0-smoothstep(183.0,207.0,p.y));
    float rigR=cover(min(r.x,r.y),1.71,px)*(1.0-smoothstep(361.0,381.0,p.y));
    return max(body,max(rigL,rigR));
  }

  // The centre span recedes in mist on very wide screens. Keep the
  // photographed rafters and both flown arrays at their native scale.
  vec3 house(vec2 fn,vec2 sway) {
    float aspect=u_resolution.x/u_resolution.y;
    float wing=max(0.0,(941.0*aspect/1.033-1672.0)*0.5);
    float frame=smoothstep(0.57,1.76,aspect);
    float offset=mix(337.0,836.0,frame);
    offset=clamp(offset,min(836.0,11.0+465.0*aspect),836.0);
    vec2 q=camera(fn,vec2(0.5),vec2(offset,471.0),1.033)+sway;
    float x=q.x-836.0;
    float seam=abs(x)-wing;
    float compressed=x*219.0/(wing+219.0);
    float side=sign(x)*seam;
    float fade=smoothstep(219.0,365.0,seam);
    float ceiling=1.0-smoothstep(147.0,319.0,q.y);
    float beyond=(1.0-fade)*smoothstep(0.0,451.0,wing);
    q.x=836.0+mix(compressed,side,fade);
    return vec3(q,(0.17+0.83*ceiling)*beyond);
  }

  // Perspective lines run back to the same flypoint as the three
  // bridges. The nearest bar casts a silhouette across the other two.
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=min(1.11,lightTravel(1.73));
    float yaw=swingAt(0.97,phase,travel);
    float sway=swingAt(2.17+u_seed.y,phase,travel);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 truck=vec2(9.37*sway,-6.31*yaw);
    vec2 p=turn(-0.061)*(framePoint(fn)+truck*vec2(1,-1)*0.000691);
    float narrow=1.0-smoothstep(0.51,1.379,aspect);
    float fit=1.071+0.079*narrow;
    p*=fit;
    vec3 housePoint=house(fn,truck);
    float px=opticalPixel()*fit;
    float lod=max(plateFootprint(1.033),1.0+47.0*housePoint.z);
    vec3 hall=negativeAt(housePoint.xy,lod)*(1.0-0.71*housePoint.z);
    float blocked=arrays(housePoint.xy,941.0*px);
    vec3 mist=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(mist,vec3(3.21,2.01,1.17)));
    vec3 steel=gel(u_pal[1]),key=gel(u_pal[2]),rim=gel(u_pal[3]);
    vec3 wash=mix(steel,key,0.53+0.43*sin(2.73*p.x+0.37*yaw));
    vec3 c=roomLight(hall,0.393)+u_pal[0]*0.41+wash*(0.0019+0.0071*air);
    float pitch=u_p.x;
    float zoom=0.671+0.179*pitch;
    float depth=(p.y+0.029)/0.561;
    if(depth>0.283){
      float along=(p.x+0.187)/depth;
      float x=spacing(along,pitch);
      float width=0.0019+0.73*u_p.y;
      float edge=abs(x)-0.047;
      float blur=length(vec2(0.003,px/depth));
      vec3 strip=wash*0.211;
      vec3 frame=chrome(c,edge,width,blur,key,strip);
      float braces=0.047-abs(spacing(1.0/depth,0.31))*0.606;
      frame=chrome(frame,x-braces,width*0.617,blur,steel,strip*0.517);
      float reveal=0.47*smoothstep(0.283,0.617,depth);
      c=mix(c,frame,reveal*cover(x,0.047+width,blur));
    }
    for(int i=0;i<3;i++){
      float k=float(i);
      float z=exp2((k-2.0)*0.631)*zoom;
      float x=(p.x+0.187)/z+0.143*k;
      float y=(p.y+0.029)/z-0.561;
      float blur=length(vec2(px/z,0.0023+0.0023*abs(k-1.773)));
      float gap=pitch/(1.037+0.533*u_complexity);
      float pass=spacing(x/pitch-phase/TAU+0.371*k,1.0);
      float trace=u_p.w*bell(pass*9.13);
      float level=0.47+0.333*cos(2.71*x+sway)+1.741*trace;
      vec3 lamp=i==1?mix(key,rim,0.683):mix(steel,rim,0.057);
      c+=lamp*exp(-abs(y)*7.73)*air*(0.0137+0.039*trace);
      float gauge=0.0023+0.699*u_p.y;
      c=bridge(c,vec2(x,y),gauge,blur,0.31+0.69*u_p.z,0.63,steel,lamp,level);
      float angle=(i==1?-1.0:1.0)*(0.157+0.311*swingAt(1.77*k,phase,travel));
      float fan=0.291+0.211*swingAt(1.97+2.11*k,-phase,travel);
      float brightness=0.193+0.789*z;
      vec2 tilt=angle+vec2(fan,-0.71*fan);
      c=bank(c,vec2(x,-y-0.057),gap,tilt,blur,lamp,k,phase,travel,
             air,0.053+0.046*z,brightness);
    }
    vec3 speaker=roomLight(hall,0.471)*(1.013+0.53*wash);
    speaker+=wash*air*(0.0097+0.049*smoothstep(0.003,0.069,luma709(hall)));
    return stageNegative(mix(c,speaker,blocked));
  }
`;

// ---------------------------------------------------------------------------

// 174 · Orbital Compass
// ---------------------------------------------------------------------------

const ORBITAL_COMPASS_SOURCE = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p-vec2(0.146*u_resolution.x/u_resolution.y,0.034)+0.043*reach()*orbit(u_theta*max(u_wind,u_osc));
    q=turn(0.17*sin(t+u_seed.x))*q;
    float r=length(q);
    float angle=atan(q.y,q.x+0.00001);
    float size=0.449*fitWidth();
    float n=floor(u_p.x+0.5);
    vec3 c=litSilk(p,1.16);
    vec3 bronze=gel(u_pal[1]),gilt=gel(u_pal[2]),key=gel(u_pal[3]);
    float glow=0.5+0.49*sin(angle+t+u_seed.w);
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=n)break;
      float h=k/(n-1.0);
      float radius=mix(0.197,1.0,h)*size;
      float d=r-radius;
      float width=u_p.y*(0.41+0.43*h);
      float spin=angle+0.31*sin(t+2.64*k);
      float mark=smoothstep(0.021,0.127,cos(spin*4.0));
      float w=wire(d,width,aa)+0.28*wire(d-0.014,width*0.3,aa);
      c+=mix(bronze,gilt,h)*(0.084*bell(d*39.1)+w*(0.18+0.43*mark));
      c+=key*mark*glow*wire(d+0.47*width,0.00141,aa)*0.53;
    }
    float count=12.0+12.0*floor(u_complexity*5.0);
    float ticks=abs(sin(0.5*angle*count))*2.0*r/count;
    float pin=wire(ticks,0.0014,aa)*wire(r-size*0.91,0.011,aa);
    vec2 crossLine=abs(q);
    float hair=wire(min(crossLine.x,crossLine.y),0.0011,aa);
    c+=gilt*(pin*u_p.w+0.46*hair*u_p.z);
    vec2 needle=turn(0.66+0.29*sin(t)+u_seed.y)*q;
    float section=abs(needle.x)+abs(needle.y)*0.104-size*0.097;
    float arrow=1.0-smoothstep(-aa,aa,section);
    c=mix(c,mix(bronze,gilt,step(0.0,needle.x))*(0.38+0.24*glow),arrow);
    c+=key*wire(section,0.0016,aa)*0.46;
    c+=key*starburst(q,0.096,0.16)*u_p.z;
    return exposeLight(c,fn);
  }
`;

// ---------------------------------------------------------------------------
// 175 · Tessellated Prism
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// 176 · Radial Wave Spokes
// ---------------------------------------------------------------------------

const RADIAL_WAVE_SPOKES_SOURCE = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p-vec2(-0.143*u_resolution.x/u_resolution.y,-0.091)+0.027*m;
    float r=length(q);
    float count=floor(u_p.x+0.5);
    float a=atan(q.y,q.x+0.00001)+0.21*sin(t+u_seed.x);
    float spin=a+u_p.z*sin(t+8.34*r)+0.12*sin(3.0*a+5.4*r-t);
    float n=TAU/count;
    float id=floor(spin/n+0.5);
    float local=spin-n*id;
    float x=r*local;
    float lengthSpoke=0.48+0.107*sin(5.0*id*n+t)+0.117*sin(3.0*id*n-t);
    float h=r-lengthSpoke;
    float width=u_p.y*(0.66+1.81*r);
    float start=smoothstep(0.084,0.19,r);
    float strip=wire(x,width,aa)*start*(1.0-smoothstep(-aa,aa,h));
    float light=bell((h+0.091+0.108*sin(t+2.0*a))*7.77);
    float tip=spot(vec2(x,h)/(0.007+aa))*u_p.w;
    vec3 aTint=gel(u_pal[1]),bTint=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 c=litSilk(p,0.69);
    vec3 spoke=mix(aTint,bTint,0.49+0.48*cos(4.0*id*n+u_seed.z));
    c+=spoke*(0.036+0.12*light)*bell(x*29.4)*start;
    c+=spoke*strip*(0.091+0.29*light);
    c+=key*(0.53*tip+0.51*strip*light*bell((x+0.46*width)/(aa+0.0013)));
    return exposeLight(c,fn);
  }
`;

// ---------------------------------------------------------------------------
// 177 · Counter-Spin Wedges
// ---------------------------------------------------------------------------

const COUNTER_SPIN_WEDGES_SOURCE = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p-vec2(0.211*u_resolution.x/u_resolution.y,0.056)+reach()*orbit(u_theta*max(u_wind,u_osc))*0.031;
    float r=length(q);
    float a=atan(q.y,q.x+0.00001)+u_seed.y;
    float n=floor(u_p.x+0.5);
    float count=5.0+floor(11.0*u_complexity);
    float layer=floor((r-0.112)/u_p.y);
    float unit=TAU/(count+2.0*max(layer,0.0));
    float signA=mod(layer,2.0)*2.0-1.0;
    float phase=a+signA*t+0.93*layer;
    float local=fract(phase/unit);
    float k=floor(phase/unit);
    float height=fract((r-0.112)/u_p.y);
    float dx=(min(local,1.0-local)-0.041)*unit*r;
    float dy=(min(height,1.0-height)-0.052)*u_p.y;
    float d=min(dx,dy);
    float valid=step(0.0,layer)*(1.0-step(n,layer));
    float activeTile=valid*smoothstep(-aa,aa,d);
    float edge=wire(d,u_p.z*0.57,aa)*valid;
    float h=0.49+0.48*sin(k*unit*2.0+layer);
    float shine=bell((sin(a*2.0+0.71*layer)-0.39*cos(t))*3.21);
    vec3 c=litSilk(p,0.87);
    vec3 rim=mix(gel(u_pal[1]),gel(u_pal[2]),h);
    c=mix(c,rim*(0.027+0.196*height*height+0.126*shine),activeTile);
    c+=rim*(0.21+0.22*local)*edge;
    c+=gel(u_pal[3])*u_p.w*(0.49*shine*edge+0.037*shine*activeTile);
    return exposeLight(c,fn);
  }
`;

// ---------------------------------------------------------------------------
// 178 · Iso Cube Cascade
// ---------------------------------------------------------------------------

const ISO_CUBE_CASCADE_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift(),size=u_p.x;
    vec2 q=(p+0.027*reach()*orbit(u_theta*max(u_wind,u_osc)))/size;
    // Project each diamond top and two vertical sides in painter's order.
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),rim=gel(u_pal[3]);
    vec3 c=a*(0.016+0.039*bell(p.y*2.83))+b*0.092*spot((p-vec2(-0.64,0.52))*2.41);
    float col=q.x+u_seed.x;
    float row=q.y/0.5+u_seed.y;
    float aa=0.64*opticalPixel()/size;
    for(int i=3;i>=-1;i--){
      float k=floor(row)+float(i);
      float u=col+0.5*mod(k,2.0);
      float x=fract(u)-0.5;
      float id=floor(u);
      float h=hash12(vec2(id,k+u_seed.w));
      float rise=0.18+0.14*u_complexity+0.22*sin(t+0.63*k+0.74*id)+0.12*cos(t*2.0+TAU*h);
      float y=0.5*(row-k)-rise;
      float upper=y+abs(x)*0.5-0.242;
      float lower=abs(x)*0.5-y-0.578;
      float d=max(max(upper,lower),abs(x)-0.467);
      float split=y-abs(x)*0.5+0.242;
      float visible=smoothstep(0.53,0.67,h+u_p.z*0.48);
      float shape=(1.0-smoothstep(-aa,aa,d))*visible;
      float edge=1.0-smoothstep(0.0,aa+u_p.y/size,min(abs(d),abs(split)));
      float key=bell((p.x+0.43*cos(t+0.91*p.y))*3.27);
      vec3 face=mix(a,b,h)*(0.041+0.14*step(0.0,x));
      vec3 lid=mix(a,b,0.37+0.46*h)*(0.181+0.27*key);
      vec3 block=mix(face,lid,smoothstep(-aa,aa,split));
      c=mix(c,block+rim*edge*u_p.w*(0.121+0.38*key),shape);
    }
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// ---------------------------------------------------------------------------
// 179 · Pendulum Arcs
// ---------------------------------------------------------------------------

const PENDULUM_ARCS_SOURCE = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift(),aa=opticalPixel();
    float count=floor(u_p.x+0.5);
    vec3 brass=gel(u_pal[1]),bronze=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 c=litSilk(p,0.76);
    for(int i=0;i<14;i++){
      float k=float(i);
      if(k>=count)break;
      float z=k/(count-1.0);
      float phase=t+0.062*u_seed.y+4.22*z;
      float swing=0.29*cos(phase)+0.061*m.x;
      float arm=0.63+0.31*z;
      vec2 anchor=vec2((z-0.5)*1.37,0.612+0.124*z);
      vec2 q=turn(swing)*(p-anchor);
      float r=length(q);
      float angle=atan(q.x,-q.y+0.00001);
      float lane=wire(q.x,0.0011,aa)*(1.0-smoothstep(arm,arm+aa,-q.y));
      float trail=wire(r-arm,0.5*u_p.y,aa)*bell(angle*6.72);
      vec2 d=q+vec2(0,arm);
      float size=0.024+0.081*u_p.y+0.013*z;
      float edge=length(d)-size;
      float ball=1.0-smoothstep(-aa,aa,edge);
      vec3 metal=mix(brass,bronze,z);
      float spec=spot((d/size+vec2(0.34,-0.46))*4.21);
      float shade=bell((d.y/size-0.21)*2.87);
      c+=metal*(0.074*bell(edge*27.18)+0.31*u_p.z*trail+0.52*u_p.w*lane);
      c=mix(c,metal*(0.071+0.46*shade)+tip*spec,ball);
      c+=tip*wire(edge,0.00133,aa)*0.34;
    }
    return exposeLight(c,fn);
  }
`;

// ---------------------------------------------------------------------------
// 180 · Hex Grid Pulse
// ---------------------------------------------------------------------------

const HEX_GRID_PULSE_SOURCE = RADIANCE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    float scale=u_p.x*(0.86-0.34*u_complexity);
    vec2 q=turn(-0.263)*(p+0.043*orbit(u_theta*max(u_wind,u_osc))*reach())/scale;
    vec2 size=vec2(1.0,1.73205);
    vec2 first=mod(q,size)-0.5*size;
    vec2 second=mod(q+size*0.5,size)-0.5*size;
    vec2 cell=dot(first,first)<dot(second,second)?first:second;
    vec2 site=q-cell;
    vec2 d=abs(cell);
    float r=max(d.x,dot(d,vec2(0.5,0.8660254)));
    float margin=(0.5-r)*scale;
    float h=hash12(floor(site*4.0+0.17)+u_seed.xy);
    float wave=sin(length(site*scale-vec2(-0.41,0.29))*8.33-t*2.0+u_seed.x);
    float pulse=bell((wave-0.63+0.61*h)/(0.124+0.51*u_p.z));
    float edge=bell((margin-u_p.y*1.31)/(u_p.y+aa));
    float core=spot(cell*6.71);
    vec3 dyeA=gel(u_pal[1]),dyeB=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 face=mix(dyeA,dyeB,h);
    vec3 c=face*(0.019+0.094*pulse)*(0.68+0.42*cell.y);
    c*=smoothstep(0.0,0.004+aa,margin);
    c+=face*edge*(0.051+0.37*pulse)+face*pulse*exp(-margin*53.21)*0.087;
    c+=light*(0.45*core*u_p.w+0.116*edge)*pulse;
    return u_pal[0]+exposeLight(c*diffuseKey(fn),fn);
  }
`;

// ---------------------------------------------------------------------------
// 181 · Gyroscope Rings
// ---------------------------------------------------------------------------

const GYROSCOPE_RINGS_SOURCE = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p-vec2(-0.211*u_resolution.x/u_resolution.y,0.021)-0.033*reach()*orbit(u_theta*max(u_wind,u_osc));
    float n=floor(u_p.x+0.5);
    vec3 c=litSilk(p,0.74);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),hot=gel(u_pal[3]);
    float highlights=0.0;
    // Perspective ellipses, with brighter returning arcs and opposite pins.
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=n)break;
      float z=k/(n-1.0);
      float radius=(0.187+0.243*z)*fitWidth();
      float axis=t+1.62*k+u_seed.z;
      float tilt=0.47+0.31*cos(t+1.87*k);
      vec2 r=turn(0.39*k+0.47*sin(axis)+u_seed.y)*q;
      vec2 e=vec2(r.x,r.y/tilt);
      float d=(length(e)-radius)*mix(tilt,1.0,abs(e.x)/max(length(e),0.0001));
      float width=u_p.y*(0.72+0.54*z);
      float front=smoothstep(-0.187,0.163,e.y);
      float key=bell((r.x-0.22*sin(t+k))*8.81);
      float rim=wire(d,width,aa);
      vec2 pin=vec2(abs(r.x)-radius,r.y);
      float pivot=spot(pin*81.7)*u_p.w;
      // Keep the travelling bead circular in the screen plane, even
      // when a ring turns edge on. Its glow follows the Beads control.
      float flare=length(r-radius*vec2(cos(axis),tilt*sin(axis)));
      float size=0.006+0.009*u_p.z;
      float bead=bell(flare/(size+aa))*size/(size+aa)*u_p.z;
      highlights+=bead;
      vec3 metal=mix(a,b,z);
      c+=metal*(0.11*exp(-abs(d)*47.13)+0.21*u_p.z*bell(flare*15.61));
      c=mix(c,metal*(0.071+0.3*front+0.13*key),rim);
      c+=hot*(wire(d+0.37*width,0.00161,aa)*(0.21+0.47*key)+pivot+bead);
    }
    c+=hot*starburst(q,0.241,0.37)*0.361;
    return exposeLight(c,fn)+hot*highlights*0.67;
  }
`;

// ---------------------------------------------------------------------------
// 182 · Ribbon Interlace
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// 184 · Harmonic Spiro Grid
// ---------------------------------------------------------------------------

const HARMONIC_SPIRO_GRID_SOURCE = FILIGREE + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn),m=reach()*orbit(u_theta*max(u_wind,u_osc));
    float t=TAU*drift(),aa=opticalPixel();
    vec2 q=p-vec2(0.082*u_resolution.x/u_resolution.y,0.036)+0.036*m;
    float r=length(q);
    float angle=atan(q.y,q.x+0.00001)+u_seed.w;
    float lobes=floor(u_p.z+0.5);
    float n=floor(u_p.x+0.5);
    vec3 c=litSilk(p,0.62);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    for(int i=0;i<15;i++){
      float k=float(i);
      float group=floor(k/5.0);
      if(group>=n)break;
      float phase=angle*lobes+t*(mod(group,2.0)*2.0-1.0)+2.14*group+0.083*k;
      float size=(0.23+0.023*mod(k,5.0)+0.059*group)*fitWidth();
      float wave=0.117+0.39*u_p.w;
      float rim=size*(1.0+wave*cos(phase));
      float d=(r-rim)/sqrt(1.0+wave*wave*lobes*lobes*sin(phase)*sin(phase));
      float width=u_p.y*0.44;
      float light=0.46+0.43*cos(angle*3.0-t+1.77*k);
      float line=wire(d,width,aa);
      vec3 metal=mix(a,b,0.52+0.45*sin(2.46*group+0.16*k));
      c+=metal*(0.029*exp(-abs(d)*44.1)+line*(0.15+0.36*light));
      c+=key*glow(metal,0.69*line*light*light);
    }
    return exposeLight(c,fn);
  }
`;

// ---------------------------------------------------------------------------
// Manifests
// ---------------------------------------------------------------------------

const MOTION = {
  version: 2,
  channels: ['W', 'E'],
  nativeRate: 0.1,
  nativeWinding: 1,
  nativeOsc: 0,
  breatheThreshold: 0.25,
  boilThreshold: 1.8,
  bitrateBoost: 1.2,
  defaultFinishId: 0,
  provenance: BEAM_SHADER_PROVENANCE,
} as const;

export const WAVE_COMPLEX_GEOMETRY_LOOKS: readonly LookManifest[] = Object.freeze([
  {
    ...MOTION,
    version: 3,
    id: 171,
    slug: 'concentric-arc-array',
    name: 'Concentric Arc Array',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 58,
    params: [
      param('tiers', 'Tiers', 3, 9, 6, true, { integer: true }),
      param('thickness', 'Thickness', 0.005, 0.018, 0.012, true),
      param('capGlow', 'Cap glow', 0, 1, 0.7, false),
      param('segLength', 'Segment length', 0, 1, 0.5, false),
    ],
    fragmentSource: CONCENTRIC_ARC_ARRAY,
    tags: ['geometry', 'arc', 'architectural', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 172,
    slug: 'helix-ring-loom',
    name: 'Helix Ring Loom',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 48,
    params: [
      param('rows', 'Rows', 1, 5, 3, true, { integer: true }),
      param('strand', 'Strand width', 0.004, 0.014, 0.0062, true),
      param('pitch', 'Ring pitch', 0.2, 0.5, 0.36, false),
      param('spark', 'Spark', 0, 1, 0.7, false),
    ],
    fragmentSource: HELIX_RING_LOOM_SOURCE,
    tags: ['geometry', 'rings', 'interlace', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  },
  stillLife({
    ...MOTION,
    id: 173, lightSource: HOUSE_AIR,
    slug: 'stage-truss-grid',
    name: 'Stage Truss Grid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 117,
    params: [
      param('bay', 'Bay size', 0.45, 1.1, 0.75, true),
      param('railWidth', 'Rail width', 0.003, 0.010, 0.0048, true),
      param('braces', 'Braces', 0, 1, 0.8, false),
      param('packets', 'Light packets', 0, 1, 0.8, false),
    ],
    fragmentSource: STAGE_TRUSS_GRID_SOURCE,
    tags: ['geometry', 'architectural', 'truss', 'perspective', 'stage', 'multicolor', 'kinetic'],
  }, 'flytower', 'concert'),
  {
    ...MOTION,
    id: 174,
    slug: 'orbital-compass',
    name: 'Orbital Compass',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 46,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('lineWidth', 'Line width', 0.003, 0.010, 0.0055, true),
      param('crosshair', 'Crosshair', 0, 1, 0.7, false),
      param('markers', 'Markers', 0, 1, 0.7, false),
    ],
    fragmentSource: ORBITAL_COMPASS_SOURCE,
    tags: ['geometry', 'precision', 'dial', 'compass', 'multicolor', 'kinetic', 'bold'],
  },
  {
    ...MOTION,
    version: 3,
    id: 175,
    slug: 'tessellated-prism',
    name: 'Tessellated Prism',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 45,
    params: [
      param('facetSize', 'Facet size', 0.2, 0.5, 0.3, true),
      param('edgeWidth', 'Edge width', 0.003, 0.010, 0.0065, true),
      param('density', 'Density', 0, 1, 0.7, false),
      param('sparks', 'Sparks', 0, 1, 0.7, false),
    ],
    fragmentSource: TESSELLATED_PRISM,
    tags: ['geometry', 'lattice', 'prism', 'triangles', 'bold', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 176,
    slug: 'radial-wave-spokes',
    name: 'Radial Wave Spokes',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 42,
    params: [
      param('spokes', 'Spokes', 12, 28, 18, true, { integer: true }),
      param('spokeWidth', 'Spoke width', 0.003, 0.010, 0.0065, true),
      param('sway', 'Sway', 0.04, 0.30, 0.12, false),
      param('tips', 'Tip spark', 0, 1, 0.7, false),
    ],
    fragmentSource: RADIAL_WAVE_SPOKES_SOURCE,
    tags: ['geometry', 'radial', 'burst', 'harmonic', 'bold', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 177,
    slug: 'counter-spin-wedges',
    name: 'Counter-Spin Wedges',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 40,
    params: [
      param('tiers', 'Tiers', 3, 6, 3, true, { integer: true }),
      param('tierDepth', 'Tier depth', 0.05, 0.12, 0.09, true),
      param('lineWidth', 'Line width', 0.003, 0.009, 0.0045, false),
      param('glint', 'Glint', 0, 1, 0.7, false),
    ],
    fragmentSource: COUNTER_SPIN_WEDGES_SOURCE,
    tags: ['geometry', 'wedges', 'rotation', 'bold', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 178,
    slug: 'iso-cube-cascade',
    name: 'Iso Cube Cascade',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 37,
    params: [
      param('cubeSize', 'Cube size', 0.09, 0.22, 0.14, true),
      param('edgeWidth', 'Edge width', 0.003, 0.009, 0.0045, true),
      param('density', 'Density', 0, 1, 0.55, false),
      param('apex', 'Apex glow', 0, 1, 0.7, false),
    ],
    fragmentSource: ISO_CUBE_CASCADE_SOURCE,
    tags: ['geometry', 'isometric', 'cubes', 'wireframe', 'parallax', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 179,
    slug: 'pendulum-arcs',
    name: 'Pendulum Arcs',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 54,
    params: [
      param('pendulums', 'Pendulums', 6, 14, 10, true, { integer: true }),
      param('arcWidth', 'Arc width', 0.004, 0.016, 0.0095, true),
      param('trail', 'Trail', 0, 1, 0.6, false),
      param('thread', 'Thread', 0, 1, 0.6, false),
    ],
    fragmentSource: PENDULUM_ARCS_SOURCE,
    tags: ['geometry', 'pendulum', 'harmonic', 'arcs', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  },
  {
    ...MOTION,
    id: 180,
    slug: 'hex-grid-pulse',
    name: 'Hex Grid Pulse',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 53,
    params: [
      param('cellSize', 'Cell size', 0.12, 0.30, 0.2, true),
      param('edgeWidth', 'Edge width', 0.002, 0.008, 0.0038, true),
      param('pulseWidth', 'Pulse width', 0, 1, 0.45, false),
      param('core', 'Core glow', 0, 1, 0.7, false),
    ],
    fragmentSource: HEX_GRID_PULSE_SOURCE,
    tags: ['geometry', 'hexagon', 'honeycomb', 'pulse', 'obsidian', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 181,
    slug: 'gyroscope-rings',
    name: 'Gyroscope Rings',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 43,
    params: [
      param('rings', 'Rings', 3, 6, 4, true, { integer: true }),
      param('ringWidth', 'Ring width', 0.003, 0.010, 0.0065, true),
      param('beads', 'Beads', 0, 1, 0.7, false),
      param('pivots', 'Pivots', 0, 1, 0.6, false),
    ],
    fragmentSource: GYROSCOPE_RINGS_SOURCE,
    tags: ['geometry', 'gyroscope', 'rings', '3d', 'orbit', 'multicolor', 'kinetic', 'bold'],
  },
  stillLife({
    ...MOTION,
    id: 182,
    slug: 'ribbon-interlace',
    name: 'Ribbon Interlace',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 41,
    params: [
      param('braids', 'Braids', 1, 3, 2, true, { integer: true }),
      param('ribbonWidth', 'Ribbon width', 0.006, 0.016, 0.01, true),
      param('amplitude', 'Amplitude', 0.15, 0.45, 0.3, false),
      param('edgeLight', 'Edge light', 0, 1, 0.8, false),
    ],
    fragmentSource: RIBBON_INTERLACE,
    tags: ['geometry', 'ribbons', 'braid', 'interlace', 'bold', 'multicolor', 'kinetic', 'ultrawide'],
  }, 'damask', 'textile'),
  {
    ...MOTION,
    id: 183, version: 3,
    slug: 'prism-corridor',
    name: 'Prism Corridor',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 123,
    params: [
      param('spacing', 'Frame spacing', 1.2, 1.5, 1.34, true),
      param('lineWidth', 'Line width', 0.003, 0.012, 0.0068, true),
      param('rails', 'Rails', 0, 1, 0.8, false),
      param('pulse', 'Pulse', 0, 1, 0.8, false),
    ],
    fragmentSource: GLASS_HALL, lightSource: HOUSE_AIR,
    tags: ['geometry', 'tunnel', 'perspective', 'octagon', 'architectural', 'multicolor', 'kinetic'],
  },
  {
    ...MOTION,
    id: 184,
    slug: 'harmonic-spiro-grid',
    name: 'Harmonic Spiro Grid',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 38,
    params: [
      param('curves', 'Curves', 1, 3, 3, true, { integer: true }),
      param('lineWidth', 'Line width', 0.003, 0.011, 0.0068, true),
      param('lobes', 'Lobes', 3, 7, 4, false, { integer: true }),
      param('loopDepth', 'Loop depth', 0, 1, 0.5, false),
    ],
    fragmentSource: HARMONIC_SPIRO_GRID_SOURCE,
    tags: ['geometry', 'spirograph', 'hypotrochoid', 'harmonic', 'bold', 'multicolor', 'kinetic'],
  },
  stillLife({
    ...MOTION,
    id: 185,
    slug: 'cathedral-astrolabe',
    name: 'Cathedral Astrolabe',
    family: 'form',
    composition: 'field',
    defaultPaletteId: 44,
    params: [
      param('ornament', 'Ornament', 1, 3, 2, true),
      param('lineWidth', 'Line width', 0.003, 0.009, 0.0045, true),
      param('meridianGlow', 'Meridian glow', 0, 1, 0.7, false),
      param('starTips', 'Star tips', 0, 1, 0.7, false),
    ],
    fragmentSource: CATHEDRAL_ASTROLABE,
    tags: ['geometry', 'astrolabe', 'celestial', 'ornate', 'sacred', 'multicolor', 'kinetic', 'brass'],
  }, 'meridian'),
] satisfies LookManifest[]);
