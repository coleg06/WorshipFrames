// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// Bias-cut silk wound on a fan of oval hoops. Follow the nearest point
// on the centre line instead of scaling a circular strip, which would
// make the weave balloon at the ends of a long, shallow orbit.
export const RIBBON_SLING = FOUNDRY + GLINT_ZONE + glsl`
  vec2 silkFoot(vec2 v,vec2 axes) {
    vec2 pair=abs(v)*axes;
    float difference=axes.y*axes.y-axes.x*axes.x;
    vec2 right=vec2(1,0),top=vec2(0,1);
    for(int j=0;j<10;j++) {
      vec2 e=normalize(right+top);
      float derivative=pair.x*e.y-pair.y*e.x+difference*e.x*e.y;
      if(derivative>0.0)top=e;else right=e;
    }
    vec2 e=normalize(right+top);
    float rate=dot(pair,e)+difference*(e.x*e.x-e.y*e.y);
    float offset=(pair.y*e.x-pair.x*e.y-difference*e.x*e.y)/max(0.000001,rate);
    e=normalize(e+vec2(-e.y,e.x)*clamp(offset,-0.00077,0.00077));
    return e*mix(vec2(-1),vec2(1),step(vec2(0),v));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.117,1.139);
    vec2 m=lampOrbit(0.17*u_seed.y+0.139,t,travel);
    vec2 n=lampOrbit(0.17*u_seed.z+1.111,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.57,1.171,aspect);
    float wide=smoothstep(1.91,4.91,aspect);
    float scale=1.0-0.361*tall+0.713*wide;
    vec2 p=framePoint(fn)/scale+0.037*n;
    vec2 q=turn(1.1*tall+0.139*m.y)*p;
    float px=opticalPixel()/scale;
    vec3 plum=gel(u_pal[1]),violet=gel(u_pal[2]);
    vec3 white=mix(lampColour(),vec3(1),0.617);
    vec3 gold=mix(gel(u_pal[3]),vec3(1,0.517,0.173),0.613);
    vec3 aubergine=mix(plum,vec3(0.91,0.043,0.11),0.571);
    vec3 midnight=mix(violet,vec3(0.029,0.141,0.873),0.57);
    float halo=spot((q-0.13*m)*vec2(1.417,2.13));
    vec3 c=mix(aubergine,midnight,0.51+0.39*m.y)*(0.007+0.031*halo);
    float sweep=bell((q.x+0.73*q.y+0.39*m.x)*3.717);
    c+=gold*0.019*halo*sweep;
    vec3 material=textureLod(u_material,0.5+q*vec2(0.25,-0.5),2.0).rgb;
    c*=0.637+0.617*material;
    float hot=0.0;
    for(int i=0;i<7;i++){
      float k=float(i);
      float layer=k/6.0;
      float activeBand=smoothstep(k-1.0,k,2.49+3.93*u_complexity);
      if(activeBand==0.0)break;
      float phase=0.971*k+0.43*u_seed.x;
      vec2 orbit=turn(phase)*m;
      float tilt=(layer-0.451)*(0.41+u_p.z*1.171)+0.131*n.x+0.079*orbit.x;
      vec2 local=turn(tilt)*(q+u_p.z*0.071*orbit);
      vec2 axes=vec2(u_p.x*(0.891+0.059*orbit.x),u_p.y*(0.837+0.209*orbit.y));
      float nearAxis=min(axes.x,axes.y);
      float bound=abs(length(local/axes)-1.0)*nearAxis;
      if(bound>0.211+4.0*px)continue;
      vec2 foot=silkFoot(local,axes);
      vec2 norm=normalize(foot/axes);
      vec2 error=local-axes*foot;
      float along=atan(foot.y,foot.x);
      float arc=along-(axes.x-axes.y)/(axes.x+axes.y)*foot.x*foot.y;
      float d=length(error)*(dot(error,norm)<0.0?-1.0:1.0);
      float roll=sin(2.0*along+1.173*k+2.71*n.x);
      float twist=cos(3.0*along+1.57*orbit.y-0.713*k);
      float curvature=length(axes*vec2(-foot.y,foot.x));
      // The inward normal meets the medial axis before it reaches
      // the centre of curvature. Leave room for the opposite edge of
      // the ribbon, particularly when the designer flattens the hoop.
      float radius=curvature*nearAxis/max(axes.x,axes.y);
      float cut=u_p.w*(1.519+0.813*roll+0.273*twist)*(0.217+0.783*activeBand);
      float halfBand=cut*inversesqrt(1.0+2.13*cut*cut/(radius*radius));
      float focus=0.013*(layer-0.713)+0.003*q.y+0.001*n.y;
      float aa=length(vec2(0.891*px,0.00031+30.1*focus*focus));
      float width=abs(d)-halfBand;
      float inside=smoothstep(-1.0,-0.71,d/radius);
      if(width>0.137+2.0*aa)continue;
      float h=clamp(d/halfBand,-1.0,1.0);
      vec3 colour=mix(aubergine,midnight,layer);
      colour=mix(colour,gold,0.77*bell((layer-0.491)*8.71));
      float light=0.5+0.5*cos(3.0*along+3.117*n.x-0.437*k+0.19*h);
      float shaft=sin(along+0.719*orbit.y+0.391*n.y+0.77*k);
      float sheen=bell((shaft+0.137*h+0.317*roll)*5.173);
      float crease=bell((h+0.317*twist)*5.71);
      float grazing=bell(8.713*(shaft-0.073*h-0.613+0.371*twist));
      float ripple=sin(3.19*h+1.173*orbit.x+0.713*twist);
      float key=bell((norm.x+0.391*norm.y+0.047*ripple-0.571*n.y)*2.719);
      // Mirror a strip of the actual weave. Three turns across a
      // whole circumference leave the same thread at the azimuth cut.
      float u=arc*(3.0/TAU)+0.179*k;
      vec2 st=vec2(0.97*abs(2.0*fract(u)-1.0)+0.015,0.17+0.103*k+0.079*h);
      float footprint=aa*max(1517.0/curvature,71.0/halfBand);
      vec3 silk=textureLod(u_material,st,log2(max(1.0,footprint*0.63))).rgb;
      vec3 weave=mix(vec3(1),silk*2.371,0.73);
      float warp=softTrace(d+halfBand*0.839,0.00131,aa);
      float selvedge=softTrace(d-halfBand*0.813,0.00157,aa);
      float hem=softTrace(width+0.00071,0.00077,aa);
      float twill=0.5+0.5*cos(187.0*arc+2.971*h);
      float visible=1.0-smoothstep(0.83,2.13,187.0*aa/curvature);
      float gilding=mix(0.573,0.211+0.79*twill,visible);
      float lamp=0.083+0.217*light+0.871*sheen+0.537*key;
      vec3 satin=colour*(0.051+0.117*light+0.41*sheen+0.39*key+0.079*ripple*key);
      satin=mix(satin,gold*lamp,0.73*warp+0.171*selvedge);
      satin+=white*(sheen*(0.117+0.171*crease)+lamp*(0.719*hem+0.437*selvedge));
      satin+=gold*0.217*grazing+white*0.147*key*key*(0.67+0.319*ripple);
      satin*=weave*(1.0-0.537*crease*(1.0-sheen));
      satin+=gold*lamp*gilding*(0.67*warp+0.217*selvedge);
      satin+=white*lamp*lamp*gilding*hem*0.537;
      float coverage=smoothstep(0.0,0.391,activeBand);
      float mask=coverage*inside*(1.0-smoothstep(-aa,aa,width));
      float shadow=bell(max(0.0,width)/0.019)*activeBand*inside;
      c*=1.0-0.59*shadow;
      c+=colour*0.026*activeBand*lamp*inside*bell(max(0.0,width)/0.043);
      c=mix(c,satin,mask);
      hot=mix(hot,lamp*(0.53*hem+selvedge+0.31*warp)+0.47*sheen+0.173*key,mask);
    }
    float cap=0.109+0.617*glintZone(fn)*smoothstep(0.217,1.037,hot);
    float meter=luma709(c)/cap;
    return u_pal[0]*0.23+c*inversesqrt(1.0+meter*meter);
  }
`;