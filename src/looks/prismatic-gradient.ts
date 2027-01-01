// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { EDGE_FILTER, SILK_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// A suspended prism seen almost edge on. Sweep the beam through the
// grooves in the glass. The top reflects a thin image of the source.
// Farther down, the light opens into a long, soft vertical curtain.
export const AURORA_PRISM = SILK_LIGHT + EDGE_FILTER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.371,1.041);
    vec2 m=lampOrbit(u_seed.z+1.37,t,travel);
    vec2 n=lampOrbit(u_seed.x+0.931,t*2.0,travel);
    float ribs=u_p.x,drop=u_p.y,twist=u_p.z;
    vec2 p=gelPoint(fn);
    float narrow=1.0-smoothstep(0.61,1.37,u_resolution.x/u_resolution.y);
    p.x=mix(p.x,(fn.x-0.5)*1.19,narrow);
    float height=0.271+0.097*m.y;
    float v=height-p.y;
    float x=p.x+0.13*n.y+0.317*p.y;
    float shift=0.119*m.x+0.531*twist*v*(v-0.59*n.y);
    float slant=x-shift;
    vec3 violet=gel(u_pal[1]),iris=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 blue=dispersed(u_pal[1],-0.93);
    vec3 rose=dispersed(u_pal[2],0.529);
    vec3 body=violet*(0.021+0.031*spot(p*vec2(1.37,1.79)+0.33*m));
    vec3 hot=vec3(0.0);
    for(int i=0;i<3;i++){
      float z=float(i);
      float seed=u_seed.w+2.73*z;
      float fall=v*(1.0+0.391*z);
      float track=slant+fall*(0.23*twist*m.y+0.237*(z-1.0));
      float billow=sin(3.19*v+1.73*z+0.53*n.x);
      track+=twist*0.207*billow;
      float a=track*(1.371+0.413*z)*ribs+0.671*n.y+seed;
      float roll=sin(a+0.23*twist*sin(0.713*a+0.43*m.y));
      float side=cos(a);
      float spread=0.093+0.037*z+0.021*m.y;
      float panel=track+0.619-0.519*z+spread*roll+0.131*m.x;
      float u=panel+0.117*side+0.257*twist*v*(z-1.0)+0.11*billow;
      vec2 fibre=vec2(5.911*u+seed,0.91*side+0.13*v+0.137*n.y);
      float shaft=groundDetail(fibre,1.0)*brush(fibre);
      float thread=projectedGrain(vec2(0.61*u,0.091*side+0.031*v),57.0);
      float silver=projectedGrain(vec2(0.71*u+0.17*slant,0.041*v),191.0);
      float glow=exp2(1.373*shaft+0.713*thread+0.91*silver*u_complexity);
      float rise=0.071*side+0.097*roll+0.173*(z-1.0);
      float reach=v-rise;
      float light=bell(reach/(0.137+1.29*drop));
      float pool=bell((reach-0.117)/(0.171+0.63*drop));
      float angle=0.519+0.39*side;
      float occlude=bell(panel*3.19)*pool*(0.371+0.379*roll);
      body*=1.0-0.61*occlude;
      hot*=1.0-0.81*occlude;
      float beam=edgeBloom(u,0.037+0.009*z,0.179+0.093*side);
      float face=edgeBloom(panel,0.179,0.31);
      float edge=edgeBloom(panel-0.039,0.037,0.113);
      float width=0.003+0.021*(1.0-light)+0.011*roll*roll;
      float rim=edgeCore(u+0.017,width);
      float ray=edgeBloom(u-0.029+0.053*side,0.009,0.053);
      float focus=bell((v+0.137*(1.0-z)-0.091*n.x)*4.19);
      // A broad reflection reaches farther across the wall than
      // the narrow light transmitted through the edge.
      float glaze=edgeBloom(panel-0.19*side,0.157,0.217);
      float haze=bell(2.73*track+1.57-1.51*z);
      vec3 cool=dye(blue,violet,angle);
      vec3 warm=dye(iris,rose,0.5+0.391*roll);
      vec3 tint=mix(cool,warm,smoothstep(-0.17,0.21,x+0.079*z));
      body+=tint*(0.131*face+0.273*beam)*light*glow;
      body+=cool*edge*(0.051+0.21*angle)*pool;
      body+=mix(tint,cool,0.311)*(0.073*glaze+0.091*haze)*light*exp2(0.913*shaft);
      hot+=tint*beam*pool*glow*0.31*angle;
      hot+=mix(tint,white,0.539)*rim*light*light*angle*glow*0.873;
      hot+=warm*ray*light*pool*glow*0.437;
      float split=edgeBloom(panel+0.119-0.057*roll,0.011,0.067);
      hot+=mix(blue,white,0.39)*split*focus*focus*glow*0.69;
    }
    return negativeLight(body,hot*u_p.w,fn);
  }
`;

// Two cut glass wedges throw fans of light from opposite corners.
// A narrow, almost white caustic appears where the rays converge.
// The transmitted colours separate across the widening beam.
export const PRISM_BLOOM = SPECTRAL_LIGHT + EDGE_FILTER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.479,1.039);
    vec2 m=lampOrbit(u_seed.w+0.439,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.639,t*2.0,travel);
    float reach=u_p.x,angle=u_p.y,split=u_p.z,breath=u_p.w;
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 c=mix(blue,pink,fn.x*fn.x)*(0.007+0.019*fn.y);
    vec3 hot=vec3(0.0);
    float aspect=u_resolution.x/u_resolution.y;
    float extent=mix(0.97,aspect,smoothstep(0.59,1.29,aspect));
    extent-=0.69*max(0.0,extent-1.79);
    for(int i=0;i<2;i++){
      float k=float(i);
      vec2 corner=i==0?vec2(fn.x,1.0-fn.y):vec2(1.0-fn.x,fn.y);
      vec2 drift=i==0?m:vec2(-n.y,m.x);
      float tilt=angle+breath*(0.57*drift.x+0.217*n.x)-0.173*k;
      vec2 p=turn(tilt)*(corner*vec2(extent,1.0));
      float x=p.x-0.079+breath*0.63*drift.x;
      float d=p.y-0.427*reach+breath*(0.419*drift.y+0.19*m.y);
      float curve=brush(vec2(x*2.91+0.291*m.x,d*1.37)+u_seed.xz);
      float y=d+0.111*x*x+0.023*curve;
      float focus=0.091+0.23*drift.x+0.093*n.x-0.231*k;
      float u=x-focus;
      float lens=bell(2.89*u);
      float blade=bell(1.79*x);
      float width=0.027+0.217*split+0.119*u*u;
      float thickness=split*(0.913+0.23*drift.y);
      float groove=y-0.617*thickness-0.571*u+0.317*u*u;
      float fold=y+0.313*thickness+0.591*u;
      float key=1.0-smoothstep(-0.11,0.419,groove);
      float stay=smoothstep(-0.417,0.097,fold);
      vec3 cold=i==0?blue:pink;
      vec3 mainLight=i==0?dispersed(blue,-1.073):dispersed(pink,1.147);
      vec3 warm=i==0?dispersed(blue,0.71):gold;
      vec3 body=dye(cold,mainLight,smoothstep(-width,width,y));
      float broad=edgeBloom(y,0.217*reach,0.109*reach);
      float bounce=edgeBloom(fold+thickness,0.093,0.217);
      c+=cold*broad*(0.037+0.113*blade);
      c+=mainLight*bounce*key*(0.021+0.097*lens);
      float lip=edgeBloom(groove,0.113,0.017);
      float bevel=edgeBloom(fold,0.007,0.119);
      c+=mix(cold,warm,0.53)*lip*stay*(0.033+0.097*lens);
      hot+=mainLight*bevel*key*(0.029+0.097*blade);
      // The smear is broad at each end and converges to a thin
      // line at the same point on all four paths through the glass.
      vec3 lab=linearToOklab(gel(body));
      for(int j=0;j<4;j++){
        float z=(float(j)-1.5)/1.5;
        float ray=y+thickness*z*(3.71*u+0.139);
        float blur=0.006+0.013*abs(z)+0.027*abs(u);
        float scale=surfaceScale(ray);
        float shaft=edgeBloom(ray,blur,0.027+blur*1.31,scale);
        vec3 split=vec3(lab.x,turn(1.571*z)*lab.yz);
        vec3 glass=gel(max(vec3(0.0),oklabToLinear(split)));
        vec3 colour=mix(body,glass,0.391+0.607*u_complexity);
        c+=colour*shaft*blade*(0.017+0.071*key);
        float filament=edgeCore(ray,0.0019+0.019*abs(u),scale);
        hot+=colour*filament*stay*blade*(0.019+0.271*lens);
      }
      float flash=edgeCore(y+0.003,0.003+0.039*u*u);
      float thin=edgeCore(groove,0.0029+0.031*u*u);
      hot+=mix(cold,lampColour(),0.839)*flash*lens*lens*1.17;
      hot+=mix(warm,lampColour(),0.59)*thin*blade*stay*(0.053+0.831*key);
      // Return from the inner plane of the prism, visible through
      // the front face only over a short distance.
      float ghost=y+0.103+0.51*thickness+0.617*u+0.131*u*u;
      float catchLight=bell(3.319*(u-0.197))*blade;
      float core=edgeCore(ghost,0.0037+0.011*abs(u));
      c+=warm*edgeBloom(ghost,0.051,0.011)*catchLight*0.21;
      hot+=mix(mainLight,vec3(1.0),0.63)*core*catchLight*0.871;
      float spotLight=spot(vec2(4.17*u,9.13*y));
      c+=warm*spotLight*0.131;
    }
    float grain=grainField(framePoint(fn),219.0);
    return negativeLight(c*(1.0+grain*0.217*u_complexity),hot,fn);
  }
`;

// A defocused source is a picture of the lens opening. Away from
// the centre, the front of the barrel clips one side of that opening.
// Let the five large, diffused reflections overlap around a dark iris.
export const HALO_MESH = SILK_LIGHT + EDGE_FILTER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.491,1.031);
    vec2 m=lampOrbit(u_seed.y+1.273,t,travel);
    vec2 n=lampOrbit(u_seed.z+0.677,2.0*t,travel);
    float opening=u_p.x,diffusion=u_p.y,drift=u_p.z,skew=u_p.w;
    float aspect=u_resolution.x/u_resolution.y;
    float span=mix(0.979,aspect,smoothstep(0.539,1.37,aspect));
    span-=0.69*max(0.0,span-1.79);
    vec2 p=(fn-0.5)*vec2(span,1.0);
    p.x+=skew*p.y;
    p.y+=0.391*skew*(p.x-0.11*m.y);
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 iris=dispersed(u_pal[1],0.73);
    vec3 aqua=dispersed(u_pal[1],-0.797);
    vec3 c=iris*(0.027+0.011*spot(1.939*p-0.217*m));
    vec3 hot=vec3(0.0);
    vec2 field=p*vec2(1.37/span,1.0);
    float surface=brush(2.913*p+u_seed.wy+0.117*n);
    float grain=grainField(framePoint(fn),371.0);
    for(int i=0;i<5;i++){
      float k=float(i);
      vec2 wind=lampOrbit(2.391*k+u_seed.x,t,travel);
      float rotation=1.256637*k+0.371+drift*(1.73*wind.x+0.31*m.y);
      vec2 q=turn(rotation)*field;
      float offset=drift*(0.631*wind.y+0.23*n.x);
      float radius=0.971*opening+offset+0.039*surface;
      float width=0.331+0.031*k+0.063*m.x;
      float pupil=diffusion*(0.371+0.073*wind.y);
      float depth=0.591+0.317*sin(2.97*k+1.13*m.y+0.671*n.x);
      vec2 a=vec2((q.x-0.11*wind.x)/width,(q.y-radius)/pupil);
      vec2 b=a*vec2(0.871,0.973)+vec2(0.087*wind.x,0.313+0.411*depth);
      float da=length(a)-1.0;
      float db=length(b)-1.0;
      // Slight curvature at the tips where the two rims meet.
      float lip=0.5*(da+db+sqrt((da-db)*(da-db)+0.0071));
      float softness=diffusion*(0.043+0.283*depth*depth);
      float scale=surfaceScale(lip);
      float soft=length(vec2(softness,0.91*opticalPixel()/scale));
      float body=1.0-smoothstep(-soft,soft,lip);
      float brim=edgeBloom(lip,softness*1.43,softness*0.63,scale);
      float bevel=0.0041+0.027*depth*diffusion;
      float edge=edgeCore(lip,bevel,scale);
      float fire=edgeCore(lip+0.037,bevel*1.17,scale);
      float inner=edgeCore(lip+0.093,bevel*2.47,scale);
      float fall=spot(a*vec2(0.59,0.731));
      float peak=bell(1.69*(a.x-0.417*wind.y));
      float rim=bell(1.79*(a.x+0.43*m.y));
      vec3 tint=i==0?pink:i==1?blue:i==2?iris:i==3?aqua:pink;
      vec3 colour=dispersed(tint,-0.417+0.719*depth);
      c+=tint*fall*(0.053+0.113*peak);
      c+=colour*body*(0.009+0.147*peak);
      hot+=tint*brim*rim*(0.023+0.141*depth);
      // A faint, reversed second reflection inside the glass. Its
      // brighter edge tracks the changing angle of the first image.
      float oblique=0.319*a.x+0.11*wind.y;
      float ghost=length(a*vec2(0.813,1.121)+vec2(0.137*wind.x,oblique+0.213))-0.831;
      float mirror=edgeBloom(ghost,0.041*diffusion,0.119+0.309*depth);
      float shimmer=bell(4.39*(a.x+0.617*wind.x));
      float path=bell(3.71*(a.x-0.217*m.y-0.191*a.y));
      float focus=(0.11*peak+0.87*path+0.239*shimmer)*(1.0-smoothstep(0.37,0.991,depth));
      hot+=(mix(key,tint,0.297)*edge+dispersed(tint,0.759)*fire)*focus*(0.151+0.831*u_complexity);
      hot+=colour*inner*rim*(0.011+0.079*u_complexity);
      hot+=mix(key,colour,0.63)*mirror*shimmer*(0.073+0.271*u_complexity)*body;
    }
    float distanceToCentre=length(field-0.053*drift*n);
    float aperture=smoothstep(0.137*opening,0.871*opening,distanceToCentre);
    c*=(0.217+0.83*aperture)*(1.0+0.217*grain*u_complexity);
    return negativeLight(c,hot*aperture,fn);
  }
`;
