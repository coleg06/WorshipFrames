// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';

// Work in the plane of a single flown lighting bridge. The camera
// resolves four steel chords, the lacing between them and the cables
// on top. The rear face sits higher when seen from the auditorium.
export const LAMP_HARDWARE = glsl`
  float cover(float distance,float r,float aa) {
    return min(1.0,r/aa)*(1.0-smoothstep(r-aa,r+aa,abs(distance)));
  }

  vec3 chrome(vec3 bg,float d,float r,float aa,vec3 sky,vec3 strip) {
    float side=clamp(d/r,-1.0,1.0);
    float normal=sqrt(max(0.0,1.0-side*side));
    float blur=aa/r;
    float hot=bell((side-0.69)/(0.11+blur))*0.11/(0.11+blur);
    float rim=bell((side+0.83)/(0.19+blur))*0.19/(0.19+blur);
    vec3 tube=sky*(0.007+0.011*normal+0.069*rim)+strip*(0.011*normal+0.37*hot);
    return mix(bg,tube,cover(d,r,aa));
  }
  float spacing(float x,float pitch) {
    return (fract(x/pitch+0.5)-0.5)*pitch;
  }

  vec3 bridge(vec3 bg,vec2 p,float r,float aa,float brace,float twist,vec3 low,vec3 high,float light) {
    float h=0.057;
    if(abs(p.y)>0.163+aa)return bg;
    float bay=0.327;
    float node=spacing(p.x,bay);
    float wave=(4.0*abs(node)/bay-1.0)*h;
    float back=twist*0.083;
    float lower=p.y+h;
    float upper=p.y-h;
    float y=p.y-back;
    vec3 sky=mix(low,high,0.5);
    vec3 strip=light*mix(sky,vec3(1),0.283);
    float occlusion=0.62+0.21*cos(39.31*p.x)+0.147*sin(57.11*p.x+0.13);
    float stock=0.877+0.113*cos(111.73*p.x+13.0*p.y);
    vec3 c=bg;
    float rear=p.y+wave-back;
    float inside=cover(y,h,aa);
    c=chrome(c,rear*0.82,r*0.61,aa,sky,strip*(0.193+0.297*brace));
    c=mix(bg,c,inside*brace);
    c=chrome(c,abs(y)-h,r,aa,sky*0.231,strip*0.293);
    // Connect the front and rear chords across the underside.
    float truss=lower-back*abs(node)/0.1635;
    float shadow=cover(truss,r*0.59,aa);
    c=mix(c,low*0.017+strip*0.039*stock,shadow*brace);
    float hanger=spacing(p.x-0.131,bay*3.0);
    float cable=upper-0.017+0.039*(1.0-pow(abs(hanger)/0.4905,2.0));
    c=mix(c,sky*0.003,cover(cable,r*0.37,aa));
    c=mix(c,strip*0.027,cover(cable-0.0081,r*0.259,aa));
    c=mix(c,sky*0.011,cover(node,r*0.46,aa)*cover(p.y,h,aa)*brace);
    vec3 crossBar=chrome(c,(p.y-wave)*0.821,r*(0.397+0.437*brace),aa,sky,strip*occlusion*(0.117+1.491*brace));
    c=mix(c,crossBar,cover(p.y,h,aa)*brace);
    float join=abs(node)-0.021;
    float sleeve=cover(join,0.007,aa);
    float width=r*(1.0+0.413*sleeve);
    float finish=stock*mix(1.0,0.413,sleeve);
    c=chrome(c,lower,width,aa,high*0.587,light*mix(low,vec3(1),0.21)*finish);
    c=chrome(c,-upper,width,aa,low*0.67,light*mix(high,vec3(1),0.17)*finish);
    return c;
  }

  // A lamp turns on a pin below the mounting rail. Rotate the barrel
  // and aperture on that pin and integrate the cone from its mouth.
  vec3 movingHead(vec3 bg,vec2 p,float slope,float aa,vec3 tint,float power) {
    if(abs(p.x)>0.109+aa||p.y< -0.017-aa||p.y>0.117+aa)return bg;
    float collar=cover(p.x,0.009,aa)*cover(p.y,0.011,aa);
    float base=cover(p.x,0.037-0.179*min(0.01,abs(p.y-0.015)),aa)*cover(p.y-0.015,0.009,aa);
    float u=abs(p.x)-0.033+0.397*max(0.0,0.033-p.y);
    float fork=cover(u,0.0051,aa)*cover(p.y-0.036,0.017,aa);
    float pin=length(vec2(abs(p.x)-0.033,p.y-0.051));
    vec3 c=mix(bg,tint*0.009,max(max(base,fork),max(collar,cover(pin,0.008,aa))));
    c+=tint*(0.031+0.123*power)*(cover(pin-0.005,0.0013,aa)+base*cover(p.x+0.021,0.0067,aa));
    c+=tint*power*fork*(0.021+0.141*cover(u-0.003,0.0013,aa));
    vec2 d=turn(atan(slope))*(p-vec2(0.0,0.051));
    float r=0.0257+0.003*smoothstep(0.003,0.019,d.y);
    float width=abs(d.x);
    float drum=cover(d.y-0.003,0.027,aa)*cover(width,r,aa);
    float slats=cover(spacing(d.y,0.0051),0.0017,aa);
    vec3 enamel=tint*(0.004+0.027*bell((d.x+0.021)*141.0));
    enamel+=tint*power*(0.113+0.073*slats)*cover(width-r+0.0027,0.0013,aa);
    return mix(c,enamel,drum);
  }
`;

export const RIGGING = STILL_LIFE + LIGHT_MOTION + LAMP_HARDWARE + '\n' + glsl`
  float lampPower(float index,float phase,float travel) {
    float pulse=swingAt(index*1.713+u_seed.w,phase,travel);
    return 0.063+0.923*smoothstep(-0.73,1.0,pulse);
  }
  // Interleave two circuits of heads on each bridge. For each circuit
  // the beam coordinate is measured along its axis. Integrate neighbours
  // too, so overlapping cones never truncate in the middle of the fog.
  vec3 bank(vec3 bg,vec2 p,float gap,vec2 slope,float aa,vec3 tint,float row,
            float phase,float travel,float air,float spread,float depth) {
    float index=floor(p.x/gap+0.5);
    float x=p.x-index*gap;
    float offset=1.381*row;
    float tilt=mix(slope.x,slope.y,mod(index,2.0));
    vec2 at=vec2(x,p.y);
    vec2 d=turn(atan(tilt))*(at-vec2(0.0,0.051))-vec2(0.0,0.029);
    float on=lampPower(index+offset,phase,travel)*depth;
    vec3 c=movingHead(bg,at,tilt,aa,tint,on);
    vec2 radius=vec2(0.0213,0.0087);
    float lens=length(d/radius);
    float frost=0.47/(0.47+aa/radius.y);
    float ring=bell((lens-1.143)/(0.113+aa/radius.y))*frost;
    float glass=(1.0-smoothstep(0.613-aa/radius.y,1.079+aa/radius.y,lens))*frost;
    vec3 white=mix(tint,vec3(1.0),0.637);
    c=mix(c,tint*0.003,0.91*cover(lens,1.203,aa/radius.y));
    c+=white*on*(5.13*glass+0.291*ring);
    float height=p.y-0.051;
    float sum=0.0;
    for(int i=0;i<2;i++){
      float pan=i==0?slope.x:slope.y;
      vec2 axis=normalize(vec2(pan,1.0));
      float beam=p.x-pan*height;
      float lane=floor((beam/gap-float(i))*0.5+0.5)*2.0+float(i);
      for(int j=-1;j<=1;j++){
        float circuit=lane+float(j)*2.0;
        float lateral=(beam-circuit*gap)*axis.y;
        float along=height/axis.y+lateral*pan-0.029;
        float radiusAt=0.017+spread*max(0.0,along);
        float edge=lateral/radiusAt;
        float density=lampPower(circuit+offset,phase,travel)*depth;
        float range=1.0-smoothstep(2.231,2.937,abs(beam/gap-circuit));
        float plume=0.617*(1.0-smoothstep(0.27,1.19,abs(edge)))+0.383*bell(edge*0.921);
        float vane=1.0+0.073*cos(9.37*edge+0.93*circuit);
        float decay=1.0/(1.0+2.217*max(0.0,along));
        float shaft=plume*smoothstep(-0.003,0.019,along)*decay*vane;
        vec2 local=vec2(lateral,along);
        float veil=0.73*spot(local/0.029)+0.119*spot(local/0.083)+0.039*spot(local/0.163);
        float flare=spot(local/vec2(0.131,0.00179+aa))*0.00179/(0.00179+aa);
        sum+=density*range*(veil+0.117*flare+shaft*(0.039+0.341*air));
      }
    }
    return c+tint*sum;
  }

  vec3 stageNegative(vec3 c) {
    float y=luma709(c);
    float light=max(c.r,max(c.g,c.b));
    float knee=0.187+1.27*smoothstep(1.19,3.77,light);
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
