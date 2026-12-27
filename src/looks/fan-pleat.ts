// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { NETTING } from './organdy.js';
import { glsl } from './shared.js';
import { WOVEN_LIGHT } from './woven-light.js';
import { RETURN_LIGHT } from './spectral-light.js';

// Sheer strips open out from a common gathering line. Each cross
// section is a circular arc. Invert its projection to put both
// selvedges, the threads and their highlights on the same surface.
export const BIAS_CUT = WOVEN_LIGHT + RETURN_LIGHT + NETTING + glsl`
  // The set of strips changes across the screen. Use the projected
  // curvature instead of differentiating between unrelated strips.
  float fibreLobe(vec3 normal,vec3 warp,vec3 halfLight,vec2 rough,float blur){
    vec2 width=sqrt(rough*rough+blur*blur);
    vec2 slope=vec2(dot(halfLight,warp),dot(halfLight,cross(normal,warp)))/width;
    float angle=max(0.0,dot(normal,halfLight));
    float weight=angle*angle+dot(slope,slope);
    float area=rough.x*rough.y/(width.x*width.y);
    return area*angle/max(0.031,weight*weight);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.091,1.037);
    vec2 m=lampOrbit(0.719+0.19*sin(u_seed.w),t,travel);
    vec2 n=lampOrbit(1.197+u_seed.x,returnPhase(t),travel);
    float aspect=u_resolution.x/u_resolution.y;
    float scale=max(aspect/3.75,clamp(pow(aspect/1.77778,0.391),0.71,1.671));
    mat2 bias=turn(-0.649-u_p.x);
    vec2 p=bias*framePoint(fn)/scale;
    float px=opticalPixel()/scale;
    float sweep=u_p.y;
    float halfWidth=u_p.z;
    float gold=u_p.w;
    float run=p.x+0.083*m.y;
    // Limit convergence on a panoramic stage.
    float flare=0.347*min(1.0,1.77/aspect);
    float fan=1.0+flare*run;
    vec3 jade=gel(u_pal[1]),orchid=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 ivory=lampColour();
    vec3 lining=mix(jade,orchid,0.5+0.43*sin(2.79*p.y+0.57*n.y));
    float spotLight=bell(1.731*(p.y+0.53*m.x-0.417*p.x));
    vec3 c=lining*(0.009+0.039*spotLight)+0.217*u_pal[0];
    vec3 eye=normalize(vec3(-p*0.247,1.0));
    vec3 key=normalize(vec3(-0.39+0.51*m.x,0.61,0.847));
    vec3 secondary=normalize(vec3(0.37*n.x,-0.79,0.63));
    vec3 halfKey=normalize(key+eye);
    vec3 halfReturn=normalize(secondary+eye);
    float pitch=0.201-0.081*u_complexity;
    // At each point only the nearby strips and their shadows can
    // reach the lens. Include both waves, the projected hem and
    // enough of the soft shadow to make the remaining tail invisible.
    float spacing=pitch*fan;
    float size=halfWidth*(0.79+0.39*fan);
    float shade=0.79*size+0.017+3.61*max(0.023,0.93*size);
    float margin=1.281*sweep+max(shade,size+min(0.183,9.0*px));
    int first=int(floor((p.y-margin)/spacing));
    int last=int(ceil((p.y+margin)/spacing));
    for(int i=first;i<=last;i++){
      float k=float(i);
      float base=k*pitch;
      float phase=k*0.941+0.387*u_seed.z;
      float a=2.371*run+phase+1.031*m.x;
      float b=3.71*run-0.439*phase+0.83*n.y;
      float y=base*fan+sweep*(0.91*sin(a)+0.371*sin(b));
      float slope=base*flare+sweep*(2.158*cos(a)+1.376*cos(b));
      float turnAt=1.87*run+0.579*k+0.77*n.x+u_seed.y;
      float roll=0.611*sin(turnAt)+0.127*m.y;
      float rate=1.14257*cos(turnAt);
      float arc=0.419+0.137*sin(1.33*k+u_seed.w);
      float radius=size/arc;
      float taper=halfWidth*0.39*flare/arc;
      float offset=p.y-y;
      float nearEdge=radius*(sin(roll+arc)-sin(roll));
      float farEdge=radius*(sin(roll)-sin(roll-arc));
      float inside=min(nearEdge-offset,farEdge+offset);
      float shadow=bell((offset+0.79*farEdge+0.017)/max(0.023,0.93*farEdge));
      c*=1.0-0.391*shadow;
      float blur=0.00019+0.0011*bell((k+5.0)*0.79);
      float resolution=length(vec2(px,blur));
      if(inside < -4.0*resolution*(1.51+abs(slope))-0.009)continue;
      float angle=asin(clamp(sin(roll)+offset/radius,sin(roll-arc),sin(roll+arc)));
      float course=(angle-roll)/arc;
      vec2 hem=vec2(sin(angle)-sin(roll),cos(roll)-cos(angle));
      vec2 tangent=vec2(slope,0.0)+taper*hem+radius*rate*vec2(-hem.y,hem.x);
      vec3 warp=normalize(vec3(1.0,tangent));
      vec3 weft=vec3(0.0,cos(angle),sin(angle));
      vec3 normal=normalize(cross(warp,weft));
      float area=resolution*length(vec2(1.0,tangent.x));
      float cover=smoothstep(-area,area,inside);
      float curvature=area/(radius*cos(angle));
      float footprint=area*406.0/(size*cos(angle));
      // Match the warp spacing to the height of the swatch at
      // rest. Allow the weft to expand where the fabric fans out.
      float repeatAt=run*406.0/(1672.0*halfWidth);
      vec2 st=vec2(repeatAt+0.171*k+0.113*sin(phase),course);
      float spec=fibreLobe(normal,warp,halfKey,vec2(0.219,0.43),0.517*curvature);
      float reflected=fibreLobe(normal,warp,halfReturn,vec2(0.171,0.371),0.517*curvature);
      float primary=bell((run+0.241*k-0.517*n.y)*1.79);
      float wash=0.319+0.681*primary;
      vec3 ray=reflect(-eye,normal);
      float spoke=dot(ray,normalize(vec3(0.17,-0.83,0.421)))-0.317*m.x;
      float spread=length(vec2(0.139,0.893*curvature));
      float glint=0.139*bell(spoke/spread)/spread;
      vec3 thread=netting(st,footprint);
      float fibre=dot(thread,vec3(0.391,0.409,0.2));
      float light=0.219+0.707*spec*wash+0.319*reflected;
      float wave=0.5+0.47*sin(0.769*k+0.319*run-0.791);
      vec3 tint=dye(jade,orchid,smoothstep(0.117,0.853,wave));
      vec3 silk=mix(tint,ivory,0.173*spec+0.077*reflected);
      float transparency=clamp(0.759-1.891*fibre+0.017*normal.z-0.171*reflected,0.067,0.873);
      vec3 transmitted=silk*(0.131+2.71*fibre)*light*wash;
      vec3 reflection=ivory*0.67*fibre*fibre*(light+0.21*reflected);
      vec3 warm=mix(amber,ivory,0.31);
      reflection+=mix(tint,warm,0.531)*glint*wash*(0.031+0.791*fibre);
      float width=0.00097+size*0.0091;
      float edge=width*inversesqrt(area*area+width*width);
      float filament=edge*bell(inside*edge/width);
      float threadLight=gold*(0.051+0.221*wash+0.73*spec+1.27*reflected+0.79*glint);
      vec3 piping=mix(amber,ivory,0.19+0.29*spec)*filament*threadLight;
      c=mix(c,c*transparency+transmitted+reflection,cover)+piping;
    }
    return dyedCloth(c,fn);
  }
`;
