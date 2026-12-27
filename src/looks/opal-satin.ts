// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SILK_LIGHT } from './spectral-light.js';

// A shallow opal pool. Deflect light over a continuous surface.
// A tangential current turns the flow fastest near the centre of
// the eddy. The caustics wrap round the perimeter without a cutout.
export const LIQUID_POOL = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.479,1.039);
    vec2 m=lampOrbit(u_seed.x+0.349,t,travel);
    vec2 n=lampOrbit(u_seed.w+1.791,t*2.0,travel);
    float tall=1.0-smoothstep(0.57,1.43,u_resolution.x/u_resolution.y);
    vec2 field=mix(gelPoint(fn)*vec2(0.79,1.0),fn-0.5,tall);
    vec2 p=turn(0.37+0.23*m.y+0.23*tall)*field;
    vec2 pivot=vec2(0.317*m.x,-0.17+0.137*m.y);
    vec2 r=p-pivot;
    float angle=u_p.y*(0.593+0.39*n.y)*spot(r*vec2(1.879,2.41));
    vec2 q=turn(angle)*r+pivot;
    float a=brush(q*1.917+u_seed.wz+0.371*m);
    float b=brush(q.yx*2.531+u_seed.xy+0.191*n);
    float c=brush(4.331*q-0.191*m+vec2(a,b)*0.43+u_seed.yw);
    vec2 flow=vec2(a+0.19*c,b-0.13*c)*u_p.z;
    vec2 slope=vec2(sin(3.971*q.y+0.39*m.x),cos(3.31*q.x+0.71*n.x));
    vec2 normal=q+flow*0.531+u_p.x*slope;
    float deep=normal.y+(0.531-0.541*tall)*u_p.x+0.047*a;
    float tide=dot(normal,vec2(0.831,-0.59))-0.341+0.181*tall-0.127*m.y;
    float pen=0.073+0.069*bell(3.713*tide+0.71*b);
    float edge=0.5+0.5*sin(3.731*normal.x+1.313*b-1.31*m.y);
    float bank=grazing(deep,1.51*u_p.x,pen);
    float glow=grazing(tide,0.271,0.119);
    vec3 cobalt=gel(u_pal[1]);
    vec3 amethyst=gel(u_pal[2]);
    vec3 cyan=dispersed(u_pal[1],-0.391);
    // A darker transition preserves separation between opposing
    // colours, even on a split green and magenta gel like Opal Water.
    float face=smoothstep(-0.279,0.43,normal.x+0.131*m.y);
    vec3 ink=mix(cobalt,amethyst,smoothstep(0.513,1.09,face));
    vec3 colour=ink*(0.039+0.241*bank+0.059*spot(p+0.41*n));
    colour+=mix(ink,amethyst,face)*glow*(0.139+0.251*edge);
    float pool=spot(vec2(1.719*normal.x-0.671*m.y,deep*3.173));
    float meniscus=deep-0.041*b+0.63*pen;
    float ripple=grazing(meniscus,pen*0.461,pen*0.983);
    float refraction=tide+0.089*a-0.041*c;
    vec3 hot=mix(cyan,ink,0.831*face)*ripple*(0.147+0.47*pool);
    hot+=gel(u_pal[3])*penumbra(refraction,pen*0.63)*(0.091+0.49*edge);
    float opal=deep+0.21*flow.x+0.053*n.y;
    hot+=mix(cobalt,dispersed(u_pal[2],0.413),face)*grazing(opal,0.971*pen,0.39*pen)*(0.113+0.173*edge);
    hot+=lampColour()*penumbra(refraction,0.371*pen)*bank*0.341;
    hot+=lampColour()*penumbra(meniscus,pen*0.439)*pool*edge*0.419*u_complexity;
    return silkPrint(colour*(0.291+0.81*u_p.w),hot*u_p.w,fn);
  }
`;

// Directional sheen. Bend the warp threads with the drape and use
// the tangent of each roll to find the softbox in reflection. The
// narrow glints should slide at a different rate to the underlying dye.
export const SATIN_WAVE = SILK_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.511,1.049);
    vec2 m=lampOrbit(u_seed.z+0.517,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.967,-t,travel);
    vec2 p=turn(0.839*u_p.x-0.173*m.y)*gelPoint(fn);
    float x=p.x+0.27*m.x;
    float angle=3.913*x+0.37*m.y;
    float profile=sin(angle)+0.23*sin(1.731*angle+0.51*n.x);
    float wave=u_p.y*profile;
    float y=p.y-wave*0.693-0.11*n.x;
    float k=0.5+0.5*cos(angle-0.391*m.x);
    float w=u_p.z*(0.991-0.419*k);
    float d=y/w;
    float billow=sin(1.19*d-1.031+0.31*m.y);
    float shade=bell(d*0.53);
    float ribbon=0.5+0.5*billow;
    vec3 wine=dispersed(u_pal[1],-0.713);
    vec3 rose=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 gold=gel(u_pal[3]);
    vec3 silk=mix(rose,copper,smoothstep(-2.71,1.39,d+0.71*m.x));
    vec3 c=wine*(0.017+0.097*spot((p-0.319*n)*1.791));
    c+=silk*shade*(0.047+0.237*ribbon);
    c+=rose*grazing(d+1.37,1.131,0.53)*(0.107+0.17*k);
    float roll=y+w*(0.313+0.73*k+0.211*n.x);
    float roll2=y-w*(1.19+0.513*ribbon-0.491*m.y);
    float beam=bell(1.973*x+0.391*m.y+0.219*n.x);
    float turnBack=bell(2.313*x-0.99+0.39*n.y);
    float lustre=grazing(roll,0.191*w,0.891*w);
    float light=grazing(roll2,w*0.519,w*0.197);
    vec3 hot=dye(rose,copper,0.691*k)*lustre*(0.033+0.39*beam);
    hot+=dye(rose,copper,0.77+0.21*ribbon)*light*(0.031+0.291*turnBack);
    hot+=dye(copper,gold,0.21)*penumbra(roll,0.193*w)*beam*beam*0.123*k;
    hot+=dye(copper,gold,0.61)*penumbra(roll2,0.171*w)*turnBack*0.127;
    float graze=penumbra(roll+0.59*w-0.137*wave,0.21*w);
    hot+=copper*graze*0.213*turnBack;
    // Let the complexity slider open a second soft pleat as well
    // as the weave. Fine fibres alone disappear at preview sizes.
    float tuck=roll+0.917*w-0.159*wave;
    float pleat=grazing(tuck,0.197*w,0.439*w)*(0.29+0.71*turnBack);
    float stitch=penumbra(tuck+0.139*w,0.113*w);
    hot+=dye(rose,gold,0.31)*u_complexity*(0.173*pleat+0.073*stitch*beam);
    float grain=grainField(vec2(0.117*x,y),141.3)*u_complexity;
    float spec=penumbra(roll2-0.021,0.027)*bell((x-0.439+0.193*n.y)*9.19);
    float bounce=penumbra(roll,0.019)*bell((x+0.251+0.311*m.y)*10.17);
    vec3 reflection=gold*spec*0.413+dye(rose,copper,0.81)*bounce*0.391;
    return silkPrint(c*(0.291+0.731*u_p.w),hot*u_p.w*(1.0+0.137*grain),fn)+glintExposure(reflection*u_p.w,fn);
  }
`;
