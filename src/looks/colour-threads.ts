// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SILK_LIGHT } from './spectral-light.js';

// Broad light reflected in three looped silks. The bows flex in
// different directions. A fold facing away loses the white highlight
// but retains the colour picked up in transmission.
export const TRI_COLOUR_SILK = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.517,1.033);
    vec2 m=lampOrbit(u_seed.y+1.43,t,travel);
    vec2 n=lampOrbit(3.173+u_seed.x,t*2.0,travel);
    vec2 plane=turn(0.239+0.111*n.y)*(fn-0.5)*vec2(1.417,1.0);
    vec3 ink=dispersed(u_pal[1],-1.219);
    vec3 c=ink*(0.021+0.043*spot(plane*2.1-0.31*n));
    vec3 hot=vec3(0.0);
    vec3 caustic=vec3(0.0);
    float cloud=brush(plane*2.319+u_seed.wx+0.211*m);
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 axis=lampOrbit(2.13*k+u_seed.z,t,travel);
      float angle=2.094*k+0.39+0.147*axis.y+0.141*m.x;
      vec2 p=turn(angle)*plane;
      float x=p.x+0.131*axis.x;
      float curvature=0.397+0.531*u_p.z+0.229*n.y;
      float crease=sin(4.17*x+0.73*axis.y+0.139*cloud);
      float y=p.y+curvature*x*x-0.413*u_p.x+0.087*m.y+0.113*axis.y;
      y+=u_p.z*(0.113*crease+0.031*cloud);
      float layer=0.37+0.231*axis.x+0.119*crease;
      float taper=bell(x/(0.673+0.151*m.y));
      float key=bell((x-0.347*axis.y+0.23*n.x)*3.19);
      float w=u_p.y*(0.791+0.531*layer);
      float cloth=grazing(y,w*(0.193+layer),w*1.79);
      float curl=grazing(-y-w*layer,0.719*w,0.139*w);
      vec3 colour=i==0?dye(gel(u_pal[1]),gel(u_pal[2]),0.79):
        i==1?gel(u_pal[1]):dye(gel(u_pal[2]),gel(u_pal[3]),0.33);
      vec3 glaze=i==2?gel(u_pal[3]):dye(colour,gel(u_pal[2]),0.31);
      vec3 underside=dye(i==2?gel(u_pal[1]):ink,colour,0.471+0.371*crease);
      c+=underside*curl*(0.071+0.319*taper);
      c+=colour*cloth*(0.031+0.447*taper)*(0.51+0.43*layer);
      float shine=penumbra(y+layer*w*0.717,w*(0.073+0.219*layer));
      float secondary=penumbra(y-0.173*w,w*0.239);
      hot+=colour*(0.179+0.391*layer)*key*secondary;
      hot+=dye(colour,glaze,0.53)*shine*(0.031+0.217*key)*taper*u_complexity;
      hot+=colour*grazing(y-0.71*w,0.59*w,0.119*w)*bell(2.113*x+1.317*n.y)*0.149;
      float spec=bell((x-0.347*axis.y+0.23*n.x)*10.391)*penumbra(y-0.13*w,0.027);
      caustic+=glaze*spec*(0.173+0.19*layer);
    }
    return silkPrint(c*(0.183+0.771*u_p.w),hot*u_p.w,fn)+glintExposure(caustic*u_p.w,fn);
  }
`;

// Two soft sources through a ripple in a cast-glass sheet. Differential
// refraction produces the narrow highlights near the focus and broader
// pools beyond it. The reflected colour changes with the tilt of the glass.
export const LIQUID_PRISM = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.513,1.057);
    vec2 m=lampOrbit(u_seed.x+0.49,t,travel);
    vec2 n=lampOrbit(u_seed.z+1.319,2.0*t,travel);
    float curl=u_p.y;
    float tall=1.0-smoothstep(0.531,1.47,u_resolution.x/u_resolution.y);
    vec2 field=mix(gelPoint(fn),(fn-0.5)*vec2(0.947,1.0),tall);
    vec2 p=turn(0.17+0.141*n.x+0.397*tall)*field;
    vec2 q=p-m*u_p.z;
    vec2 globe=(p+vec2(0.113,0.19)-0.071*n)*vec2(0.77,1.11);
    float cloud=brush(1.791*q+u_seed.zx-0.213*n);
    float pool=brush(2.131*q.yx+u_seed.wy+0.241*m);
    float side=sin(2.513*q.x+1.119*q.y+0.391*pool);
    float dip=sin(3.131*q.y+0.39*cloud+0.691*n.x);
    vec2 ray=vec2(cloud+0.53*dip,0.971*pool-0.613*side);
    q+=ray*curl;
    q.y+=0.053*side*pool;
    float radius=u_p.x;
    float spread=radius*(1.0+0.311*cloud);
    float slide=(0.817-0.273*tall)*radius;
    float a=q.x-0.39*q.y+0.311*side*curl+slide;
    float b=q.y+0.617*q.x+0.113*dip-slide-0.27*curl*pool;
    float defocus=0.059+radius*(0.097+0.231*bell(2.319*q.y+1.679*m.x));
    float fold=grazing(a,spread*1.31,defocus);
    float bank=grazing(b,spread*0.611,1.19*spread);
    float light=spot((q+0.11*n)*vec2(1.791,2.91));
    vec3 ink=gel(u_pal[1]),gold=gel(u_pal[2]);
    vec3 edge=dispersed(u_pal[1],-0.739),rust=dispersed(u_pal[2],-0.731);
    float deep=length(globe+ray*curl*0.619)-0.513;
    float focus=0.5+0.43*side;
    // The amber reflection moves behind the blue glass. Mask the
    // crossing before exposure, or complementary stops desaturate
    // and the intersection reads as an opaque knot.
    float cut=a+0.091*pool+0.17*spread;
    float flag=smoothstep(-0.271*spread,1.317*spread,a);
    float body=0.381+0.619*bell(2.19*q.y-0.31*m.x);
    float tilt=0.131*cloud+0.091*side;
    vec3 c=ink*(0.013+0.103*spot(globe*1.71)+0.319*fold*body);
    c+=edge*grazing(deep,0.891*spread,0.391)*0.103*(1.0-light);
    c+=rust*bank*(0.113+0.161*cloud*cloud)*flag;
    vec3 hot=edge*penumbra(cut,0.731*defocus)*(0.119+0.417*light)*body;
    hot+=dye(rust,gold,0.491*focus)*(0.087+0.141*focus)*grazing(b+0.23*radius,1.19*spread,0.371*spread)*flag;
    float peak=penumbra(b-0.147*radius+tilt*spread,0.21*radius);
    hot+=gold*peak*focus*(0.039+0.293*light)*flag;
    float ribbon=grazing(a+0.231*radius+tilt,0.97*defocus,0.419*defocus);
    hot+=dispersed(u_pal[1],-0.951)*ribbon*0.391*focus*(1.0-bank);
    hot+=dye(ink,edge,0.57)*penumbra(cut,0.253*spread)*focus*body*0.191;
    c+=lampColour()*spot(q*vec2(6.71,1.79))*0.131*pool*pool*u_complexity;
    float reflection=penumbra(b-0.061*radius+tilt*spread,0.037)*bell((p.x-0.417+0.213*m.y)*7.631);
    return silkPrint(c*(0.317+0.691*u_p.w),hot*u_p.w,fn)+
      glintExposure(mix(gold,gel(u_pal[3]),0.429)*reflection*flag*0.357*u_p.w,fn);
  }
`;

// Light entering a darkroom from the edges of two velvet curtains.
// One window is tall and cool. A narrower, warmer light leak rolls
// across the bottom of the frame, softened by a dusted filter.
export const VELVET_CORNERS = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.419,1.071);
    vec2 m=lampOrbit(u_seed.x+0.613,t,travel);
    vec2 n=lampOrbit(u_seed.z+2.137,2.0*t,travel);
    vec2 p=fn-0.5;
    float spread=u_p.x;
    float height=u_p.y;
    float breath=u_p.z;
    float surface=brush(vec2(2.91,1.713)*p+u_seed.wz+0.193*n);
    vec2 s=p+breath*vec2(0.71*m.x,0.53*m.y)+surface*0.041;
    vec2 farWindow=(s+vec2(0.481,-0.313))/vec2(spread,height);
    vec2 slit=turn(-0.61-0.23*n.y)*(s-vec2(0.441,-0.419)-0.113*n);
    vec2 nearGlass=slit/vec2(spread,height);
    float longSide=spot(farWindow*vec2(1.319,0.791));
    float softEdge=spot(nearGlass*vec2(0.69,1.713));
    float rim=bell((nearGlass.y+0.163*nearGlass.x*nearGlass.x)*3.73);
    float corner=spot((s-vec2(0.513,0.493))*vec2(4.31,3.97));
    float glow=exp2(breath*(2.73*surface+2.113*n.x));
    vec3 amber=gel(u_pal[3]),rose=gel(u_pal[2]),wine=dispersed(u_pal[1],-0.401);
    vec3 shade=dispersed(u_pal[1],-1.057);
    vec3 c=shade*(0.013+0.079*spot((p+0.311*m)*vec2(1.39,3.47)));
    c+=wine*longSide*(0.153+0.257*glow);
    c+=rose*(0.091+0.31*softEdge)*softEdge;
    c+=gel(u_pal[1])*corner*glow*0.411;
    float filterLight=bell((farWindow.x+0.213*surface)*2.791)*longSide;
    vec3 hot=rose*filterLight*(0.057+0.13*glow);
    hot+=amber*rim*softEdge*softEdge*(0.091+0.417*glow);
    hot+=lampColour()*corner*corner*0.257;
    c*=1.0+0.131*u_complexity*grainField(p*vec2(2.31,1.37),47.13);
    return silkPrint(c*(0.41+0.73*u_p.w),hot*u_p.w,fn);
  }
`;
