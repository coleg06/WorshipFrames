// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A rotating wedge splits the same source into virtual images. They
// have independent focus offsets and no common pinhole at the apex.
export const CONIC_PRISM = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.47,1.013);
    vec2 m=lampOrbit(u_seed.y+0.49,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.171,2.0*t,travel);
    vec2 p=gelPoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    p.x*=1.0+0.713*(1.0-smoothstep(0.61,1.56,aspect));
    vec2 gate=vec2(u_p.y+0.091*m.y,0.129+0.067*n.x);
    float angle=0.29+0.37*m.x+0.117*n.y;
    vec3 blue=dispersed(u_pal[1],-0.911),peach=dispersed(u_pal[3],0.61);
    vec3 mid=gel(u_pal[2]);
    vec3 ground=blue*(0.007+0.057*spot((p+0.13*m)*vec2(1.13,2.71)));
    vec3 hot=vec3(0);
    float relief=brush(1.37*p+u_seed.wx+0.19*n);
    float spread=radians(u_p.x);
    for(int i=0;i<3;i++){
      float k=float(i);
      float face=k-1.0;
      float offset=i==0?0.243:i==1?-0.137:0.017;
      vec2 axis=vec2(0.13*face-0.031*m.x,0.087*n.y*face+offset);
      float yaw=angle+face*spread*0.531+(i==0?2.471:0.0);
      vec2 ray=turn(yaw)*(p-gate+axis);
      float x=ray.x,y=ray.y;
      float focus=u_p.z*(0.593+0.239*face+0.741*max(0.0,x));
      float facet=smoothstep(-0.327,0.31,x)*bell((x-0.413-0.13*face*n.x)/0.673);
      float core=y+0.061*face+0.017*relief;
      float shift=0.019+0.263*max(0.0,x)*(0.77+0.263*m.y);
      float key=grazing(core,0.49*focus,1.31*focus)*facet;
      float wing=grazing(-core+shift,0.317*focus,0.71*focus)*facet;
      float glint=penumbra(core-shift*0.41,0.21*focus)*facet;
      vec3 tint=i==0?blue:i==1?peach:mid;
      vec3 split=i==0?mid:i==1?gel(u_pal[3]):blue;
      ground+=tint*key*(0.247+0.169*relief+0.089*m.x);
      ground+=split*wing*(0.21+0.137*face*n.y);
      float cut=bell((x+0.17*face-0.47-0.317*n.x)/0.29);
      hot+=mix(tint,lampColour(),0.419)*glint*(0.033+0.861*cut)*u_p.w;
      float flare=penumbra(y+1.13*shift,0.39*focus+0.021)*facet;
      hot+=mix(split,tint,0.161)*flare*(0.069+0.413*u_complexity*u_p.w);
      float edge=penumbra(core+0.73*shift,0.217*focus);
      hot+=split*edge*cut*facet*(0.093+0.211*u_p.w);
      ground+=tint*cut*facet*bell((y+0.27*face)/(1.433*focus))*0.079;
    }
    return negativeLight(ground,hot,fn);
  }
`;

// Light spilling through a low slit. The lit ground rolls away from
// the viewer while an angled screen catches a much softer reflection.
export const HORIZON_BAND = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.531,1.019);
    vec2 wind=lampOrbit(u_seed.x,t,travel);
    vec2 tilt=lampOrbit(1.17+u_seed.w,2.0*t,travel);
    vec2 p=gelPoint(fn);
    float width=u_p.y;
    float x=p.x,y=fn.y-u_p.x;
    float depth=0.119*u_p.w;
    float haze=brush(vec2(x*1.69,y*4.13)+u_seed.yz+0.289*wind);
    float level=y+0.023*tilt.y+0.093*depth*(x+0.37*wind.y)*(x+0.37*wind.y);
    float key=x-0.397*wind.x+0.033;
    float slit=bell(key/(0.831-0.331*depth));
    float lower=x-0.271-0.391*tilt.y;
    float bend=level-width*(0.183+0.137*haze)*u_p.z;
    float spill=grazing(bend,0.379*width,1.929*width);
    float reflection=grazing(-level-0.007,width*0.113,(0.73+1.79*depth)*width);
    float line=penumbra(level,width*0.137);
    vec3 wine=dispersed(u_pal[1],-0.391),coral=gel(u_pal[2]),sun=gel(u_pal[3]);
    vec3 air=wine*(0.003+0.031*bell(3.171*y));
    vec3 dusk=dispersed(wine,-0.971);
    float cloud=brush(vec2(1.93*x+0.43*wind.y,6.27*y+0.371*tilt.x)+u_seed.xy);
    float cover=bell((y-width*(1.57+0.431*cloud))/(width*1.19));
    air+=coral*spill*(0.017+0.293*slit)*exp2(2.11*u_complexity*haze);
    air+=mix(wine,dusk,0.69)*cover*exp2(1.413*cloud)*(0.019+0.11*(1.0-slit));
    air+=wine*reflection*(0.037+0.193*bell(lower*2.731));
    float path=level/(width+0.007);
    float wisp=brush(vec2(2.331*x+0.27*wind.y,2.89*path-0.231*tilt.x)+u_seed.wy);
    vec3 c=air+dye(wine,coral,0.61)*reflection*slit*slit*0.179;
    float hot=bell(key*(3.79+2.97*depth));
    float dust=bell((path+0.437+0.13*wisp)*3.79);
    vec3 duskLight=dye(coral,sun,0.347);
    vec3 glint=duskLight*(0.011+0.231*hot)*line;
    glint+=coral*grazing(level,0.163*width,0.53*width)*hot*(0.237+0.197*u_p.z*tilt.x);
    float lens=penumbra(level-0.113*width,0.057*width);
    glint+=sun*hot*hot*lens*0.193;
    // Foreshortened, out-of-focus broken light below the slit.
    float waves=brush(vec2(4.13*x+0.31*wind.y,11.13*path+0.491*tilt.x)+u_seed.yz);
    float broken=bell((path+0.87+0.23*wisp)/0.81);
    float ribbon=bell((key+0.071*waves+0.073*tilt.x)*5.339);
    float quiet=1.0-smoothstep(0.319,1.319,11.13*opticalPixel()/width);
    float shimmer=exp2(2.619*waves*u_p.z*quiet);
    glint+=duskLight*ribbon*broken*shimmer*(0.117+0.217*depth);
    glint+=coral*dust*slit*(0.037+0.211*u_p.z*wisp*wisp);
    glint+=duskLight*spill*bell((path-0.137)*2.79)*hot*(0.019+0.13*u_p.z);
    // A concentrated reflection breaks into soft streaks below the horizon.
    float source=sourceRadius();
    float point=bell(key*10.971/source);
    float core=penumbra(level,0.0117)*point+0.37*point*grazing(level,0.031*source,0.023);
    float pathLight=broken*ribbon*ribbon*min(2.1,shimmer)*u_p.z*source*source;
    vec3 spec=mix(sun,lampColour(),0.53)*core*0.431+sun*pathLight*0.131;
    return negativeLight(c,glint,fn)+glintExposure(spec,fn);
  }
`;

// Velvet draped around two sides of a photographic flag. Near velvet
// absorbs all but the grazing source. Farther layers have broad halation.
export const VELVET_VIGNETTE = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.453,1.047);
    vec2 m=lampOrbit(u_seed.y+1.417,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.79,2.0*t,travel);
    vec2 p=(fn-0.5)*vec2(1.171,1.0);
    float depth=u_p.x;
    float pitch=1.0/u_p.y;
    float nap=brush(p*vec2(2.31,3.91)*pitch+u_seed.yx+0.371*m);
    float fold=brush(p*vec2(4.27,1.171)*pitch+u_seed.zw-0.231*n);
    vec2 move=vec2(0.129*m.x+0.069*n.y,0.103*m.y-0.073*n.x);
    vec2 velvet=p+vec2(fold,nap)*vec2(0.071,0.031)*u_complexity;
    // A corner against a soft strip light, and the return from a
    // second, rounder fold beyond the opposite side of the frame.
    vec2 farField=turn(-0.831+0.193*n.x)*(velvet+vec2(0.519,0.319)+move);
    vec2 nearField=turn(-0.271+0.109*m.x)*(velvet-vec2(0.317,0.571)+move.yx*0.919);
    float farEdge=farField.x+0.91*farField.y*farField.y+0.071*nap;
    float nearEdge=nearField.y-0.31*nearField.x+0.179*nearField.x*nearField.x;
    float r=length(p-0.073*m);
    float cut=0.73+0.291*smoothstep(0.193,0.619,r)-0.417*depth;
    float size=0.59+0.437*u_p.y;
    float cloud=0.311+0.179*nap+0.197*fold;
    float cool=bell((nearField.x+0.143*n.y)*2.41/size);
    float warm=bell((farField.y-0.319*m.y)*2.73/size);
    float plane=grazing(nearEdge,0.217*size,0.083*size);
    float edge=grazing(farEdge,0.119*size,0.31*size);
    vec3 plum=dispersed(u_pal[1],-1.19);
    vec3 berry=gel(u_pal[2]),ruby=dispersed(u_pal[3],0.779);
    vec3 wine=mix(berry,ruby,0.13+0.87*u_p.w);
    vec3 c=plum*(0.009+0.13*cloud*cloud);
    c+=mix(plum,berry,0.47+0.29*nap)*plane*(0.061+0.873*cool)*(1.0+0.71*u_p.z);
    c+=wine*edge*(0.043+0.417*warm)*(1.0-0.57*u_p.z);
    c+=plum*spot((p-vec2(0.43,-0.36)-0.071*n)*vec2(3.219,1.771))*0.187;
    float sheen=bell((nearEdge+0.097+0.039*fold)/(0.113*size));
    float lip=bell((farEdge-0.071-0.031*nap)/(0.089*size));
    float relief=0.117+0.937*cloud*cloud;
    vec3 light=gel(u_pal[3])*sheen*relief*cool+wine*lip*warm*0.603;
    vec2 silk=vec2(1.73*p.x+0.117*fold,0.63*p.y);
    c*=exp2(1.403*nap+0.189*grainField(silk,53.17)*u_complexity);
    return negativeLight(c*cut,light*(0.511+0.591*u_p.w),fn);
  }
`;

// Light reflected in a fan of ribbons. Each band's reflection narrows
// as the next one rolls past it. Its own underside receives the spill.
export const CHROMATIC_WAVE = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.617,1.043);
    vec2 m=lampOrbit(u_seed.x,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.119,-t,travel);
    vec2 p=turn(radians(u_p.z))*gelPoint(fn);
    float x=p.x;
    float brushwork=brush(p*vec2(1.371,2.47)+u_seed.xw+0.191*n);
    float curve=cos(4.13*x+0.77*m.x+0.13*brushwork);
    float fan=0.597+0.279*cos(3.11*x+0.51*n.y);
    vec3 base=dispersed(u_pal[1],-1.17);
    vec3 low=gel(u_pal[1]),high=gel(u_pal[2]),fire=gel(u_pal[3]);
    vec3 c=base*(0.017+0.143*spot(2.7*p+0.317*m));
    vec3 hot=vec3(0);
    float width=0.579/(u_p.x+0.617);
    for(int i=0;i<8;i++){
      float k=float(i);
      if(k+0.5>u_p.x)break;
      float row=(k+0.5)/u_p.x;
      float z=(row-0.5)*1.313;
      float phase=x*(4.71-0.87*z)+0.913*m.x+z*2.139+0.271*brushwork;
      float lip=sin(phase+0.47*curve+0.19*n.y);
      float lift=u_p.y*(1.73*lip+0.571*curve)+0.081*m.y;
      float face=p.y-lift-z*fan;
      float turnIn=0.5+0.49*cos(2.71*x+1.937*k-0.31*n.x);
      float glint=bell((x+0.317-0.127*k+0.413*m.x)*3.41);
      float field=grazing(face,width*0.319,width*(1.217+0.731*turnIn));
      float narrow=penumbra(face+width*0.031,width*(0.073+0.153*turnIn));
      vec3 front=mix(low,high,smoothstep(0.033,0.913,row+0.191*lip));
      vec3 back=mix(base,low,turnIn);
      float down=0.479+0.629*turnIn;
      c=mix(c,back*0.039,0.717*grazing(-face,width*0.33,width*0.971));
      c+=front*field*down*(0.131+0.191*turnIn+0.137*glint);
      hot+=mix(front,fire,0.713*turnIn)*narrow*down*(0.043+0.439*glint);
      float peak=penumbra(face+width*(0.133+0.217*turnIn),width*0.047);
      hot+=mix(front,lampColour(),0.67)*glint*glint*peak*turnIn*0.39;
      float ray=bell((face+width*(0.319+0.173*curve))/(width*0.13));
      hot+=fire*ray*glint*glint*down*0.137*u_complexity;
    }
    return negativeLight(c*(0.271+0.751*u_p.w),hot*u_p.w,fn);
  }
`;
