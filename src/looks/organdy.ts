// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// Backlit silk organza. The cloth is semi-transparent and the same
// metallic selvedge turns from front to back. Sample the narrow gold
// bands separately as the projected screen width collapses at a twist.
export const NETTING = glsl`
  vec3 netting(vec2 st,float footprint){
    // The woven edges sit 65 and 877 texels below the top of the sample.
    vec2 size=vec2(textureSize(u_material,0));
    vec2 at=vec2(st.x,(471.0-406.0*st.y)/size.y);
    float join=1.0-smoothstep(0.0,0.079,abs(fract(at.x+0.5)-0.5));
    vec2 coord=vec2(fract(at.x),at.y);
    float level=log2(max(1.0,footprint));
    vec3 cloth=textureLod(u_material,coord,level).rgb;
    if(join>0.0){
      vec2 next=vec2(fract(at.x+0.5),at.y);
      cloth=mix(cloth,textureLod(u_material,next,level).rgb,join);
    }
    return cloth;
  }
`;
export const RIBBONS = SPECTRAL_LIGHT + RETURN_LIGHT + NETTING + glsl`  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(2.971,1.079);
    vec2 m=lampOrbit(1.317+u_seed.w,t,travel);
    vec2 n=lampOrbit(0.731+u_seed.x,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    vec3 teal=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 lamp=mix(gold,vec3(1.0),0.619);
    float px=opticalPixel();
    float bed=bell((p.y+0.331+0.073*m.y+0.071*sin(2.73*p.x+0.619*n.x))/0.129);
    float wash=bell((p.x+0.527*n.x-0.417*p.y)/0.491);
    float air=exp2(0.831*billow(p*vec2(0.917,1.839)+0.217*m+u_seed.xy));
    vec3 c=teal*(0.011+0.063*wash)+rose*(0.011+0.037*bed);
    c*=air;
    c+=u_p.w*air*bed*(rose*(0.043+0.131*wash)+gold*0.163*wash*wash);
    float horizon=bell((p.y+0.397+0.031*n.y)/0.117);
    c+=u_p.w*teal*horizon*(0.093+0.217*wash);
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 motion=turn(1.31*k)*m;
      vec2 fill=turn(-1.717*k)*n;
      float x=p.x+0.193*motion.x+0.071*fill.y;
      float a=2.731*x+1.63*k+0.831*motion.y;
      float b=4.137*x-1.37*k-0.731*fill.x;
      float rise=u_p.x*(0.519*sin(a)+0.219*sin(b));
      float slope=u_p.x*(0.519*2.731*cos(a)+0.219*4.137*cos(b));
      float metric=inversesqrt(1.0+slope*slope);
      float h=0.163-0.149*k+0.039*motion.y+rise;
      float y=(p.y-h)*metric;
      // Lay all four strips face up before introducing the twist.
      float start=mix(0.419*(k-1.5),0.917*k,smoothstep(0.1,0.593,u_p.z));
      float twist=start+0.419*motion.y+u_p.z*(2.17*x+0.917*fill.x+0.537*sin(a));
      float cosRoll=cos(twist),sinRoll=sin(twist);
      float width=u_p.y*(0.573+0.143*k);
      float projected=sqrt(cosRoll*cosRoll+0.0031);
      float radius=width*projected;
      float depth=radius-abs(y);
      float softness=0.00041+0.00053*abs(k-1.913);
      float aa=sqrt(softness*softness+px*px);
      float cover=smoothstep(-aa,aa,depth);
      float s=clamp(y/radius,-1.0,1.0);
      float view=cosRoll/projected;
      float focus=radius*inversesqrt(radius*radius+9.0*aa*aa);
      float lod=321.0*aa/radius;
      vec2 st=vec2(0.417*x+0.231*k+0.5,s*view);
      vec3 cloth=netting(st,lod);
      float filament=sqrt(luma709(cloth));
      float textile=mix(0.23,filament,focus);
      // Twist around the local tangent. Both sides reflect light,
      // while the rim scatters most at a glancing angle.
      vec3 normal=vec3(sinRoll*metric*vec2(slope,-1),cosRoll);
      vec3 halfWay=normalize(vec3(0.69*fill.y,0.41*motion.x+0.217,0.873));
      float incidence=abs(dot(normal,halfWay));
      float spec=bell((incidence-1.0)/0.137);
      float streak=bell((x+0.913*fill.x+0.31*s)/0.419);
      float back=0.5+0.5*cosRoll;
      float key=0.271+0.971*bell((s-0.69*sinRoll)/0.671);
      vec3 ink=dye(teal,rose,0.49+0.479*sin(1.71*k+0.917*x+1.113*motion.y));
      vec3 silk=mix(ink,lamp,0.021+0.163*spec);
      float pigment=(0.063+2.11*textile)*(0.731+0.291*back);
      float luminance=0.149+0.293*spec+0.391*streak;
      vec3 veil=silk*key*pigment*luminance;
      float glimmer=0.27+0.917*u_complexity;
      veil+=lamp*glimmer*pow(textile,3.0)*(0.317+spec+streak)*1.041;
      float power=0.239+0.719*textile+0.13*spec+0.19*(1.0-projected);
      float alpha=clamp(power,0.0,0.93)*cover;
      float seam=penumbra(depth,0.00117+0.013*radius);
      float thread=0.039+0.417*spec+0.419*streak+0.13*abs(sinRoll);
      float edge=seam*thread*glimmer*focus*(0.21+0.913*streak+0.73*spec);
      float face=abs(cosRoll);
      float spread=0.019+0.042*face;
      c*=1.0-0.317*face*bell((y+radius+0.017*face)/spread);
      // Front reflection and back transmission are distinct. The
      // silk picks up the key even where the bed is brightly lit.
      vec3 scatter=ink*bell(y/(0.073+1.13*radius))*luminance;
      c=c*(1.0-0.91*alpha)+veil*cover+(0.039+0.091*spec)*scatter*projected;
      c+=mix(ink,lamp,0.573)*edge;
    }
    float field=length((fn-0.5)*vec2(1.31,1.817));
    float meter=0.191+1.037*smoothstep(0.143,0.731,field);
    return negativeLight(c*meter,vec3(0),fn);
  }
`;
