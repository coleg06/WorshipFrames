// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_WASH } from './colour-wash.js';

// Two crossed fans of coloured light in haze. At the aperture the
// leaves remain separate. Further from the source the divergent light
// pools in a single cloud, with a narrow streak of chromatic spill.
export const NEON_HAZE = LANTERN_WASH + glsl`
  float stageAir(vec2 p) {
    float a=brush(p);
    float b=brush(2.137*turn(1.07)*p+0.513*a+u_seed.wz);
    return a+0.43*b+(0.071+u_complexity*0.217)*brush(4.29*p+0.53*b);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.317,1.037);
    vec2 m=lampOrbit(u_seed.y+0.419,t,span);
    vec2 n=lampOrbit(u_seed.z+0.91,2.0*t,span);
    float breath=u_p.z,flow=u_p.y;
    vec2 p=lanternField(fn);
    vec2 q=turn(-0.269+0.091*m.x)*p;
    vec2 fog=vec2(q.x*2.19,q.y*3.113)+u_seed.xw+flow*m;
    float haze=stageAir(fog);
    float edge=stageAir(1.91*fog+0.431*haze-0.913*flow*n);
    float dust=grainField(framePoint(fn)+0.071*flow*m,213.0);
    float scatter=exp2(1.391*haze+0.937*edge+0.41*dust*u_complexity);
    vec3 violet=gel(u_pal[1]),cyan=gel(u_pal[2]),lime=gel(u_pal[3]);
    vec3 blue=dispersed(u_pal[2],0.591);
    vec3 c=blue*(0.0017+0.0077*scatter);
    vec3 hot=vec3(0.0);
    for(int j=0;j<2;j++){
      float side=1.0-2.0*float(j);
      vec2 r=q*side;
      float reach=0.87-r.x;
      float swing=0.137*flow*n.x+0.137*breath*m.x*side;
      float position=0.317+0.197*flow*m.y+0.047*side*m.x;
      float core=r.y-position+(0.031+swing)*reach;
      float spread=0.077+0.017*side+0.043*m.y;
      float cone=0.069+0.431*abs(reach);
      float beam=core/(0.119+cone);
      float fall=bell((reach-0.23)*1.773);
      float pulse=exp2(0.47*breath*(side*m.x+0.53*n.y));
      float vapour=sqrt(scatter)*pulse;
      vec3 gelA=j==0?cyan:violet;
      vec3 gelB=j==0?lime:dispersed(u_pal[1],0.691);
      c+=gelA*bell(2.61*beam)*(0.009+0.173*fall)*scatter;
      c+=mix(blue,gelA,0.47)*bell(3.31*(core+0.173*side))*0.047*fall*vapour;
      for(int i=0;i<4;i++){
        float z=float(i)-1.5;
        float blade=core+reach*z*spread+0.053*z;
        float width=0.0031+0.029*cone+0.0043*abs(z);
        float focus=bell(0.91*z+1.137*m.x+0.69*side*n.y);
        float line=penumbra(blade,width);
        float leak=penumbra(blade+width*1.371,width*2.19);
        float power=(0.041+0.53*fall)*(0.237+1.71*focus);
        float density=mix(1.0,vapour,0.71);
        vec3 tint=mix(gelA,gelB,0.037+0.061*focus);
        hot+=tint*line*power*density;
        hot+=gelA*leak*power*scatter*0.29;
        float cut=penumbra(blade-0.573*width,0.31*width);
        hot+=mix(tint,vec3(1.0),0.61)*cut*focus*fall*density*0.71;
        float bleed=penumbra(blade+1.19*width,0.47*width);
        hot+=gelB*bleed*focus*fall*0.139;
      }
    }
    return lanternPrint(c,hot,fn);
  }
`;

// View a spectrum through a shallow pool of moving glass. Different
// wavelengths trace slightly different curves around the lip. Weigh
// the four lamps in Cartesian space to avoid a cut in the reflection.
export const SPECTRUM = LANTERN_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.379,1.041);
    vec2 m=lampOrbit(u_seed.w+0.791,t,span);
    vec2 n=lampOrbit(u_seed.y+0.379,2.0*t,span);
    float flow=u_p.y,breath=u_p.z;
    vec2 p=lanternField(fn);
    vec2 drift=flow*vec2(0.217*n.x,0.237*m.y);
    float angle=0.29+0.31*breath*m.x;
    vec2 q=turn(angle)*(p-drift);
    float cloud=brush(q*2.41+u_seed.xy+0.31*flow*m);
    float dapple=brush(q*vec2(2.7,4.71)+u_seed.zw+0.39*cloud-flow*n);
    vec2 w=q+vec2(0.157*cos(4.927*q.y+0.91*n.y),0.071*sin(4.17*q.x+0.93*m.y));
    float narrow=1.0-smoothstep(0.67,1.63,u_resolution.x/u_resolution.y);
    vec2 scale=vec2(0.793-0.361*narrow+0.113*breath*n.x,0.319+0.033*breath*m.x);
    vec2 a=w/scale;
    float r=sqrt(dot(a,a)+0.093);
    vec2 axis=a/r;
    float depth=sourceRadius();
    float d=(r-1.051)*0.371+0.017*cloud;
    float neck=bell(4.17*(axis.x-0.49*m.x+0.13*axis.y));
    float phase=dot(axis,vec2(1.61+0.347*n.x,0.713*m.y));
    float turnIn=sin(phase+0.371*cloud);
    float seam=d+0.043*turnIn+0.009*dapple;
    float aperture=0.013+0.053*neck+0.029*breath*(0.71+0.29*n.y);
    float lift=bell(3.11*(axis.y+0.61*m.y-0.117));
    vec3 jade=gel(u_pal[1]),pink=gel(u_pal[2]),orange=gel(u_pal[3]);
    vec3 blue=dispersed(u_pal[1],1.73);
    float horizontal=smoothstep(-0.31,0.59,axis.x+0.41*m.y);
    float vertical=smoothstep(-0.31,0.247,axis.y+0.29*n.x);
    vec3 top=dye(jade,blue,horizontal);
    vec3 low=dye(orange,pink,horizontal);
    vec3 tint=gel(dye(low,top,vertical));
    float roughness=smoothstep(-0.59,0.61,cloud-0.13*dapple);
    float energy=exp2(0.817*cloud-0.47*dapple);
    float film=grainField(framePoint(fn),133.0);
    vec3 c=blue*0.013;
    c+=tint*edgeBloom(seam,0.071,0.191)*(0.069+0.079*neck+0.091*lift)*energy;
    c+=dispersed(tint,0.567)*edgeCore(d-0.231,0.129)*(0.031+0.071*neck);
    // A second reflection travels along the outer wall of the glass.
    float bevel=seam-0.153-0.071*turnIn-0.041*dapple;
    float rake=bell(2.93*(axis.x+0.63*axis.y+0.43*n.y));
    c+=dispersed(tint,-0.843)*edgeBloom(-bevel,0.009,0.081)*(0.029+0.219*rake);
    vec3 hot=vec3(0);
    // On the thinner side of the meniscus the colours meet in a
    // single bright reflection. The thicker side spreads them apart.
    for(int i=0;i<3;i++){
      float z=float(i)-1.0;
      float path=seam+z*aperture;
      float glow=bell(3.13*(axis.y+0.39*z+0.71*m.x));
      float width=0.0043+0.009*roughness+0.009*abs(z);
      float split=0.33+4.39*aperture;
      vec3 spectral=dispersed(tint,z*split*(0.391+0.61*u_complexity));
      float ray=edgeBloom(path,width,width+0.033+0.073*roughness);
      float lip=0.0021*depth+0.009*(1.0-glow);
      float line=edgeCore(path,lip);
      c+=spectral*ray*(0.061+0.209*glow);
      hot+=spectral*line*(0.113+1.571*glow)*energy;
    }
    float edge=bell(4.13*(axis.x+0.53*n.y+0.291*axis.y));
    float focus=0.0013+0.0037*roughness;
    float rim=edgeBloom(seam+0.007,focus,1.43*focus);
    float hook=bell(5.17*(axis.x-0.39*axis.y+0.23*n.x));
    float flash=edgeBloom(seam+aperture,0.003,0.0047);
    hot+=mix(tint,vec3(1.0),0.69)*flash*(0.037+2.317*hook*hook);
    hot+=mix(tint,vec3(1.0),0.37)*edgeBloom(bevel,0.0027+0.007*neck,0.013)*rake*rake*0.897;
    hot+=mix(tint,vec3(1.0),0.529)*rim*(0.123+1.717*edge*edge+1.139*lift*lift);
    return lanternPrint(c*(1.0+0.17*film*u_complexity),hot,fn);
  }
`;
