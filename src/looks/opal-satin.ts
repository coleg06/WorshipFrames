// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SILK_LIGHT } from './spectral-light.js';
import { WOVEN_LIGHT } from './woven-light.js';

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

// A continuous length of shot satin. Long threads sweep around a
// shoulder in the cloth. Follow the warp to keep the weave attached
// as the folds draw together and the softbox passes over them.
export const SATIN_WAVE = WOVEN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.511,1.049);
    vec2 m=lampOrbit(u_seed.z+0.517,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.967,-t,travel);
    vec2 p=turn(0.839*u_p.x-0.173*m.y)*gelPoint(fn);
    float px=opticalPixel();
    float x=p.x+0.27*m.x;
    float angle=3.913*x+0.37*m.y;
    float echo=1.731*angle+0.51*n.x;
    float wave=u_p.y*(sin(angle)+0.23*sin(echo));
    // Approximate the arc length of the main wave by integrating the
    // squared slope. Anchor it to the cloth as the wave travels through.
    float slope=0.693*3.913*u_p.y;
    float lengthwise=p.x+0.25*slope*slope*(p.x+sin(2.0*angle)/(2.0*3.913));
    float baseSlope=slope*(cos(angle)+0.23*1.731*cos(echo));
    float y=p.y-0.693*wave-0.11*n.x;
    float gather=(x+0.369*m.y-0.231)*1.913;
    float draw=bell(gather);
    float widthSlope=0.47*u_p.z*2.0*1.913*gather*draw;
    float w=u_p.z*(1.071-0.47*draw);
    float d=y/w;
    float falloff=1.0/(1.0+0.131*d*d);
    vec3 wine=dispersed(u_pal[1],-0.713);
    vec3 rose=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 gold=gel(u_pal[3]);
    float air=0.613+0.347*billow(2.31*p+u_seed.xz+0.137*n);
    vec3 c=wine*(0.019+0.079*spot((p-0.319*n)*1.791))*air;
    vec3 hot=vec3(0);
    float shoulder=bell((x-0.491-0.319*n.x)*1.917);
    float lean=0.37*sin(3.139*x-0.297*n.y);
    float edge=smoothstep(0.129,0.513,length((fn-0.5)*vec2(0.817,1.31)));
    for(int i=0;i<4;i++){
      float l=float(i)-1.5;
      float spin=3.131*l+2.31*x-0.69*n.y;
      float ripple=x*6.49+3.913*l+0.173*m.y;
      float lift=0.437*cos(spin)+0.171*sin(ripple);
      float centre=1.691*l+0.217*m.x+lift+lean*l;
      float reach=0.73+0.097*sin(spin-1.731)+0.047*l;
      float s=(d-centre)/reach;
      float bias=s-0.391*cos(spin);
      float nearEdge=1.317-s;
      float stretch=0.673+0.137*abs(s);
      float defocus=0.00027+0.00153*bell(2.71*(x+0.47*l));
      float pixel=length(vec2(px*stretch,defocus));
      float blur=pixel/(w*reach);
      float face=smoothstep(-1.31*blur,1.31*blur,nearEdge);
      float broad=bell(0.87*bias);
      float crest=grazing(bias,0.931,0.267);
      float signLight=0.5+0.5*cos(spin+0.731*s);
      float weight=0.41+0.73*signLight;
      float spec=bell((bias+0.093)/(0.159+0.571*blur));
      float lip=bell((nearEdge-0.031)/(0.103+blur));
      // Hold the transverse yarn at a fixed point within each fold.
      // Its tangent follows y = base + w * (centre + s * reach).
      float rise=-0.437*2.31*sin(spin)+0.171*6.49*cos(ripple)
                +l*0.37*3.139*cos(3.139*x-0.297*n.y);
      float reachSlope=0.097*2.31*cos(spin-1.731);
      float tangent=baseSlope+widthSlope*d+w*(rise+s*reachSlope);
      vec2 clothUV=vec2(0.837*lengthwise,0.119*s+0.231*l);
      float grazingView=abs(tangent);
      float lightness=luma709(textile(clothUV,1.17+defocus*317.0+0.21*grazingView));
      float silk=clamp(3.619*(lightness-0.311),-0.63,0.731);
      float ridge=bell((bias+0.217+0.071*sin(3.171*spin))/(0.083+blur));
      float tint=smoothstep(-1.391,2.13,l+0.53*s+0.719*n.x);
      vec3 cloth=mix(rose,copper,tint);
      vec3 dyeTip=mix(cloth,gold,0.169+0.471*shoulder);
      float fill=0.079+0.521*draw;
      vec3 dyeLight=mix(wine,cloth,0.691+0.271*signLight);
      vec3 body=dyeLight*(0.031+0.317*broad+0.153*crest)*weight;
      float rim=0.237*lip+0.437*spec+0.271*ridge;
      vec3 normal=normalize(vec3(0.291*sin(spin),0.831*bias,1.0));
      vec3 warp=yarnTangent(normal,normalize(vec2(1.0,tangent)));
      vec3 lamp=normalize(vec3(0.211*m.y,-0.217+0.179*n.x,1.0));
      float gloss=silkLobe(normal,warp,lamp,vec2(0.39,0.081));
      vec3 glimmer=dyeTip*(0.313*crest+rim)*fill;
      glimmer+=mix(cloth,gold,0.63)*(0.21+0.61*u_complexity)*gloss;
      float fibres=1.0+silk*(0.763+0.929*u_complexity);
      body*=max(0.17,0.41+0.59*fibres);
      glimmer*=max(0.27,0.539+0.461*fibres);
      float occlude=face*smoothstep(-2.613,-0.991,s);
      float trough=bell((s+1.131)*2.91);
      c*=1.0-0.853*trough;
      hot*=1.0-0.77*trough;
      c=mix(c,body,occlude);
      hot=mix(hot,glimmer,occlude);
    }
    float centre=bell((fn.y-0.5)*3.437)*bell((fn.x-0.5)*1.791);
    float key=(0.347+1.13*edge)*(1.0-0.411*centre);
    vec3 body=c*(0.271+0.671*u_p.w)*(0.247+0.753*falloff);
    float top=smoothstep(0.181,0.479,abs(fn.y-0.5));
    vec3 sheen=hot*u_p.w*(0.683+1.231*top);
    return negativeLight(body*key,sheen*key,fn);
  }
`;
