// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { EDGE_FILTER, SILK_LIGHT } from './spectral-light.js';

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

// Opposite corners of a velvet proscenium. The pile goes dark as
// the cloth turns away, then catches a thin strip of light as it
// folds back into the beam. A gold reflection skims the near edge.
export const VELVET_CORNERS = SILK_LIGHT + EDGE_FILTER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.419,1.071);
    vec2 m=lampOrbit(u_seed.x+0.613,t,travel);
    vec2 n=lampOrbit(u_seed.z+2.137,2.0*t,travel);
    vec2 p=fn-0.5;
    float spread=u_p.x,height=u_p.y,breath=u_p.z;
    vec3 amber=gel(u_pal[3]),rose=gel(u_pal[2]),wine=gel(u_pal[1]);
    vec3 plum=dispersed(wine,-0.631);
    float corner=spot((p-vec2(0.531,0.471)-breath*0.43*n)*vec2(4.73,5.17));
    float bounce=spot((p+vec2(0.391,0.53)+breath*0.41*m)*vec2(4.91,4.37));
    float grain=grainField(framePoint(fn),373.0);
    vec3 c=plum*(0.019+0.057*spot(p*vec2(1.73,1.09)+0.31*n));
    c+=wine*(0.231*corner+0.113*bounce);
    vec3 hot=rose*0.217*corner*corner;
    for(int i=0;i<2;i++){
      float side=float(i);
      vec2 wind=mix(m,n,side);
      vec2 centre=mix(vec2(-0.397,0.327),vec2(0.419,-0.359),side);
      vec2 q=(p-centre)/vec2(spread,height);
      q-=breath*wind*0.641;
      q=turn(mix(-0.431,-0.917,side)+0.097*wind.y)*q;
      float x=mix(q.x,q.y,side);
      float y=mix(q.y,-q.x,side);
      float roll=sin(2.317*y+0.717*wind.y+1.319*side);
      float turnIn=sin(4.47*y+1.73*roll+0.53*wind.x);
      float gentle=brush(q*vec2(0.791,1.33)+u_seed.zw+0.31*wind);
      float bend=x-0.147*roll-0.131*y-0.071*y*y+0.019*turnIn+0.037*gentle;
      float stretch=0.89+0.217*cos(2.19*y+0.53*wind.x);
      float lobe=bell(1.17*y+0.37*wind.x);
      float light=bell((y+0.29*wind.x-0.171)*2.139);
      vec3 shade=mix(plum,wine,side);
      vec3 wash=mix(wine,rose,side);
      vec3 face=mix(rose,amber,side);
      float room=spot(vec2(1.79*x,1.31*y));
      c+=shade*room*0.191;
      // Fine comb marks track the nap rather than the display.
      vec2 st=vec2(bend*stretch,y);
      float pile=projectedGrain(st*vec2(1.17,0.419),107.0);
      float tuft=projectedGrain(st*vec2(0.39,0.71),379.0);
      float rough=exp2((0.471*pile+0.617*tuft+0.217*grain+0.19*gentle)*u_complexity);
      float gleam=0.37+0.571*light+0.131*roll;
      float key=bend+0.031+0.057*wind.y;
      float rimLight=bell(2.79*(y-0.239+0.217*wind.y));
      float scale=surfaceScale(key);
      float body=edgeBloom(key,0.371,0.239*stretch,scale);
      float rim=edgeBloom(key-0.131,0.177,0.107,scale);
      float sheen=edgeBloom(key-0.147,0.071,0.113,scale);
      float seam=edgeCore(key-0.13+0.031*roll,0.017+0.057*(1.0-light));
      float fall=edgeBloom(key+0.371*stretch,0.331,0.091);
      c+=wash*(0.217*body+0.183*fall)*rough*lobe;
      c+=mix(wash,face,0.47)*rim*0.113*lobe*rough;
      hot+=face*(0.23*sheen+0.11*seam)*light*gleam*rough;
      hot+=mix(shade,face,0.49)*fall*lobe*lobe*0.073*rough;
      // Source partly hidden behind the front return.
      float cut=bend-0.173*roll-0.397+0.117*side*y+0.077*gentle;
      float shadow=0.731*smoothstep(-0.391,0.079,cut)*lobe;
      c*=1.0-shadow;
      hot*=1.0-shadow;
      float spill=bell((y+0.29*wind.y-0.217)*3.91);
      float shine=edgeBloom(key-0.093-0.031*gentle,0.057,0.17);
      hot+=mix(face,lampColour(),0.371)*shine*spill*0.391*rough;
      float sideScale=surfaceScale(cut);
      float lip=edgeBloom(cut,0.049,0.29,sideScale);
      float rimEdge=edgeBloom(cut-0.057,0.029*stretch,0.137+0.113*(1.0-light),sideScale);
      float thin=edgeCore(cut,0.009+0.023*(1.0-rimLight),sideScale);
      c+=shade*lip*lobe*0.257*rough;
      hot+=mix(wash,face,0.39)*lip*lobe*gleam*0.047;
      c+=wash*rimEdge*light*0.31;
      hot+=face*(0.047*rimEdge+0.161*thin)*rimLight*rough;
    }
    float feel=1.0+grain*0.217*u_complexity;
    return negativeLight(c*feel*(0.109+0.637*u_p.w),hot*1.37*u_p.w,fn);
  }
`;
