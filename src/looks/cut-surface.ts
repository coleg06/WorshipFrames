// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A raking strip light skims a painted surface. Only the small torn
// fibres on a cut edge should catch as much light as the polished rim.
const CUT_SURFACE = SPECTRAL_LIGHT + glsl`
  float surfaceTooth(vec2 p){
    return 1.0+(0.121+0.083*u_complexity)*(grainField(p,517.0)
          +0.64*grainField(p,153.0)+0.38*grainField(p,31.7));
  }
  float sheetMask(float d){
    float px=0.89*opticalPixel();
    return smoothstep(-px,px,d);
  }
  // Standing sides join the two circular arc segments tangentially.
  float lancet(vec2 q,float spring,float shoulder){
    vec2 v=vec2(abs(q.x)+shoulder,max(0.0,q.y-spring));
    return length(v)-shoulder;
  }
`;

// Light travels down recessed portals. Only the viewpoint moves.
// A wide stage sees more of the near reveals, with a steady centre.
export const VAULT_CHOIR = CUT_SURFACE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.173,1.087);
    vec2 m=lampOrbit(u_seed.x,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.712,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=fn-0.5;
    float wide=max(0.0,aspect-1.93);
    p.x*=0.803+0.921*smoothstep(0.47,1.93,aspect)+0.619*wide;
    p.x+=0.037*smoothstep(0.77,1.71,aspect)+0.023*m.x;
    p.y+=0.017*m.y;
    vec3 ink=gel(u_pal[1]);
    vec3 rim=gel(u_pal[2]);
    vec3 stone=dispersed(u_pal[2],0.62);
    vec3 gold=lampColour();
    float tooth=surfaceTooth(p);
    float angle=p.y+0.47*p.x+0.209*n.y;
    float air=spot((p-vec2(0.083*m.y,-0.416))*vec2(2.37,3.42));
    vec3 c=ink*(0.029+0.021*p.y)+rim*air*0.194;
    vec3 shine=mix(rim,gold,0.39)*(0.021+0.071*air)*grazing(angle+0.393,0.147,0.19);
    float topLeft=spot((p-vec2(-0.593-0.353*wide+0.127*m.x,0.639))*vec2(2.13,4.17));
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float depth=k/max(1.0,u_p.x-1.0);
      vec2 q=p-vec2((0.023+0.031*m.x)*depth,-0.217*depth);
      q.x+=0.047*u_p.z*sin(1.38*k);
      float width=0.279+0.511*depth+0.191*wide*depth*depth;
      float d=lancet(q,-0.137,0.49*width)-width;
      float w=u_p.y*(0.773+0.47*depth);
      float side=0.5+0.5*tanh(3.71*q.x);
      float reveal=0.81+0.74*(1.0-side);
      float key=bell((angle-0.251+0.17*depth)/0.147);
      float pool=bell((p.y-0.21*m.x-0.23+0.137*q.x)/0.33);
      float cut=d-w*reveal;
      float mask=sheetMask(d);
      float occlusion=1.0-0.91*exp(-max(0.0,-d)/(0.041-0.024*side));
      vec3 pigment=dye(ink,stone,0.193+0.671*side+0.297*sin(k*1.897));
      float edge=bell((cut-0.27*w)/(0.69*w));
      vec3 jamb=mix(pigment,rim,0.397+0.27*n.x)*(0.021+0.14*key+0.037*pool);
      vec3 face=pigment*(0.037+0.381*key+0.077*pool+0.11*edge);
      face+=rim*(0.087+0.153*key)*exp(-abs(cut)*29.7);
      face+=mix(pigment,gold,0.273)*topLeft*(0.189+0.081*depth);
      // Fluted lining inside each reveal. The groove stays in shadow.
      float seam=penumbra(cut-0.73*w,0.139*w);
      face*=1.0-seam*(0.563+0.413*u_complexity);
      face+=rim*penumbra(cut-1.53*w,0.417*w)*0.117*u_complexity;
      c=mix(c*occlusion,mix(jamb,face,sheetMask(cut)),mask);
      float gleam=bell((angle+0.41*depth-0.27-0.19*n.x)/0.11);
      gleam*=0.37+0.63*smoothstep(-0.51,-0.19,p.y);
      float leaf=penumbra(cut,0.0031)+0.29*penumbra(d,0.0019);
      float narrow=penumbra(cut-1.11*w,0.00137);
      vec3 burnish=mix(rim,gold,0.29+0.663*gleam);
      shine*=1.0-mask;
      shine+=burnish*(leaf+0.937*u_complexity*narrow)*(0.247+u_p.w*(1.47*pool+1.991*gleam+1.43*topLeft));
      shine+=gold*(gleam+topLeft)*u_p.w*exp(-abs(cut)*55.0)*0.29;
      shine+=rim*key*mask*grazing(d-0.001,0.003,0.019)*0.179;
    }
    c+=ink*bell((angle-0.279)/0.137)*0.053+stone*0.037*topLeft;
    return negativeLight(c*tooth,shine*(0.53+0.47*tooth),fn);
  }
`;

// An off-axis fan of bevelled glass. Each face sees a displaced
// image of a strip softbox and a much narrower reflection from its
// neighbour. Physical distances are measured perpendicular to the edge.
export const PRISM_FAN = CUT_SURFACE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.33,1.093);
    vec2 m=lampOrbit(u_seed.w,t,travel);
    vec2 n=lampOrbit(u_seed.x+1.29,-t,travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float stage=1.0-exp(-0.81*max(0.0,ar-1.83));
    p.x*=1.0+0.77*(1.0-smoothstep(0.43,1.47,ar));
    vec2 q=p-vec2(0.531+0.43*stage+0.041*m.x,-0.879-0.167*stage+0.031*m.y);
    float first=-1.071-0.221*u_p.z-0.127*stage+0.047*m.x;
    float opening=1.37+0.869*u_p.z+0.571*stage+0.021*m.y;
    float stepAngle=opening/u_p.x;
    vec3 ink=dispersed(u_pal[1],-0.171),tint=dispersed(u_pal[2],-0.179);
    vec3 lamp=mix(gel(u_pal[2]),vec3(1.0),0.423);
    vec3 edge=dye(gel(u_pal[2]),lamp,0.53);
    vec3 foil=dispersed(u_pal[2],-0.131);
    float rough=surfaceTooth(p);
    vec3 c=ink*(0.014+0.097*spot((p-0.13*m)*vec2(1.421,2.731)));
    vec3 shine=vec3(0.0);
    // Feather the middle diagonally with the source. Give each pane
    // a different incidence angle as it catches the raking light.
    float radial=length((fn-0.5)*vec2(0.871,1.713));
    float depth=u_p.y;
    for(int i=0;i<10;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float index=(k+0.5)/u_p.x;
      float axis=first+index*opening;
      vec2 face=turn(axis)*q;
      float d=face.x;
      float along=face.y;
      float w=max(0.013,stepAngle*along);
      float bevel=min(0.28*w,0.099*depth*(0.84+0.283*sin(k*1.39)));
      float local=max(0.0,d/w);
      // Let the last facet roll into the wings without a crease.
      float extra=max(0.0,local-0.91);
      local=min(local,0.91)+extra/(1.0+1.983*extra);
      float slope=sin(k*2.19+0.69*n.x);
      float band=p.y-0.407*p.x-0.317*n.y+0.219*slope-0.063;
      float arc=band+(local-0.5)*depth*(0.347*m.y+0.91*slope+0.671);
      float seat=radial+0.067*slope+0.059*(local-0.5);
      float glassKey=0.449+0.523*smoothstep(0.111,0.761,seat);
      float color=0.54+0.453*sin(4.29*index+0.421*m.x+0.921*slope);
      vec3 gelled=dye(ink,tint,color);
      vec3 glint=dye(edge,foil,0.571+0.337*slope);
      float key=grazing(arc,0.073+0.087*local,0.291);
      float silk=penumbra(arc+0.071,0.026+0.027*local);
      float back=bell((band-0.31*local-0.31)/0.231);
      float wisp=grazing(arc-0.411,0.043,0.131);
      vec3 plate=gelled*(0.013+0.043*local+0.119*local*key+0.17*key);
      plate+=glint*(silk*0.153+0.091*back+(0.037+0.20*u_complexity)*wisp);
      plate+=ink*(0.173+0.061*m.y)*exp(-abs(d)*37.37);
      // Soft reflections on both sides of a dark gap separate the
      // glass from the flare cast through the ground edge.
      float caustic=band+0.093+0.037*n.x;
      float focus=bell((index-0.441-0.39*m.y)/0.211);
      float hot=bell(caustic/0.159)*(0.317+0.917*focus);
      float separate=smoothstep(0.117,0.347,w);
      float trace=penumbra(d-bevel*1.91,0.0031)*separate;
      float edgeKey=0.133+1.741*hot+0.47*back;
      float side=sheetMask(d);
      float lip=sheetMask(d-bevel);
      float drop=1.0-0.93*exp(-max(0.0,-d)/(0.327*depth));
      vec3 facet=mix(ink,glint,0.25+0.181*slope)*(0.031+0.97*hot+0.23*back);
      // Project onto each pane before laying it over the preceding
      // one. A continuous pool over the joint erases the glass edge.
      vec2 keyPos=p+vec2(0.067*slope,0.071*(local-0.5));
      float pool=spot((keyPos-vec2(-0.671+0.17*n.y,0.551))*vec2(3.31,4.83));
      float low=spot((keyPos-vec2(0.71-0.13*m.x,-0.549))*vec2(3.9,5.31));
      float gauze=grazing(arc-0.337,0.047,0.241);
      plate+=mix(ink,lamp,0.37)*pool*0.237+tint*0.157*low;
      plate+=tint*(0.063+0.031*m.y)*gauze;
      c=mix(c*drop,mix(facet,plate,lip)*glassKey,side);
      shine*=1.0-side;
      float accent=grazing(d-bevel,0.021*depth,0.061*depth);
      float split=grazing(d-2.51*bevel,0.041*depth,0.179*depth);
      shine+=glint*accent*(0.031+0.433*edgeKey);
      shine+=foil*trace*(0.019+0.349*u_complexity)+ink*split*(0.009+0.781*hot)*u_p.w;
      shine+=lamp*u_p.w*edgeKey*(1.319*penumbra(d,0.00161)+0.571*separate*penumbra(d-bevel,0.0013));
      shine+=glint*hot*u_p.w*(0.197+0.69*hot)*exp(-abs(d)*29.73);
      float flare=penumbra(d,0.0047)*bell(caustic/0.081)*focus*side;
      shine+=lamp*flare*(0.073+0.73*u_p.w);
    }
    shine*=0.39+0.63*smoothstep(0.131,0.731,radial);
    return negativeLight(c*mix(1.0,rough,0.53),shine*rough,fn);
  }
`;

// A suspended brass arcade. The bays stay still as a broad moving
// light behind the ribs passes through the translucent reeds.
export const LIGHT_RIBS = CUT_SURFACE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.219,1.127);
    vec2 m=lampOrbit(u_seed.x,t,travel);
    vec2 n=lampOrbit(u_seed.w,-t,travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float wide=smoothstep(0.63,1.41,ar);
    float pitch=mix(0.611+(u_p.x-0.7)*0.249,0.953*u_p.x,wide);
    p.x+=0.031*wide*sin(u_seed.z);
    float col=floor(p.x/pitch+0.5);
    float x=p.x-pitch*col;
    float curve=cos(col*1.93+u_seed.w);
    float spring=mix(-0.117,-0.241,wide)+0.117*curve;
    float height=(0.499+0.079*curve)/(pitch*0.871);
    vec2 q=vec2(x,(p.y-spring)/height);
    float width=pitch*0.429;
    float radius=lancet(q,0.0,0.73*width);
    // The arches have different rises. Account for the vertical
    // scale in the distance gradient so every rib retains its gauge.
    float normal=length(vec2(abs(x)+0.73*width,max(0.0,q.y)/height));
    float d=(width-radius)*(radius+0.73*width)/normal;
    float span=max(0.039,0.193*pitch);
    float y=p.y-0.267*m.y;
    float move=0.5+0.5*sin(col*1.871+0.731*n.x+0.791*m.y+u_seed.x);
    float strip=p.x-0.471*p.y+0.51*n.y-0.237;
    float key=bell(strip/0.379);
    float aperture=1.0-smoothstep(0.457,0.499,abs(x)/pitch);
    float weight=aperture*sheetMask(d+u_p.y);
    float pool=bell((p.y+0.401-0.107*m.x)/0.39);
    float tooth=surfaceTooth(p);
    vec3 glass=gel(u_pal[1]);
    vec3 body=dispersed(u_pal[1],0.71);
    vec3 brass=gel(u_pal[2]),lamp=lampColour();
    vec3 c=glass*(0.021+0.031*pool+0.087*key*pool);
    vec3 shine=vec3(0.0);
    float reed=TAU*(12.0+floor(9.0*u_complexity))*x/pitch;
    float vane=0.69+0.31*sin(reed);
    float reeded=penumbra(cos(reed*0.5),0.31);
    float rolloff=1.0-smoothstep(0.461,1.191,opticalPixel()*21.0/pitch);
    float lower=bell((x+0.131*n.x*pitch)/(0.347*pitch));
    float panes=smoothstep(0.009,0.037,d)*aperture;
    float apertureKey=pool*(0.057+0.251*move+0.377*key);
    c+=dye(glass,body,vane*0.71)*panes*(vane*0.63+0.37)*lower*(0.041+apertureKey);
    c+=brass*panes*vane*pool*key*0.137;
    float centre=bell((p.y-0.391-0.137*cos(p.x*1.93/pitch+u_seed.w))/0.21);
    float through=bell((p.y-0.623*p.x+0.183-0.39*n.y)/0.231);
    c+=brass*(0.073+0.181*key)*panes*reeded*through*rolloff;
    shine+=lamp*rolloff*panes*through*reeded*pool*key*0.161;
    for(int j=0;j<4;j++){
      float i=float(j);
      if(i>=u_p.z)break;
      float w=u_p.y*(0.71+0.141*cos(i));
      float cut=d-i*max(0.217*span,2.11*u_p.y);
      float keyLight=bell((y+0.087*i-0.197*curve+0.211*m.x+0.47*x)/0.201);
      float gleam=bell((y+0.087*i-0.197*curve+0.211*m.x+0.47*x)/0.057);
      float pulse=0.31+u_p.w*(0.43+0.671*keyLight+1.71*gleam);
      float facing=0.51+0.47*tanh(13.9*x);
      float spec=penumbra(cut-0.53*w,0.173*w);
      float edge=penumbra(cut+0.79*w,0.171*w);
      float roll=bell((cut-0.211*w)/(0.53*w));
      float band=sheetMask(w-abs(cut))*aperture;
      c*=1.0-0.871*weight*bell((cut-0.94*w)/(1.371*w));
      c=mix(c,brass*(0.019+0.191*roll)*(0.391+0.871*keyLight+0.541*facing),band);
      float angle=0.113+0.51*key+0.317*facing+0.317*move;
      vec3 gold=mix(brass,lamp,0.267+0.659*gleam);
      shine+=weight*pulse*angle*gold*(1.79*spec+0.571*edge+0.059*roll);
      shine+=brass*weight*exp(-abs(cut)/(0.014+0.451*w))*0.141*keyLight*pulse;
    }
    float uplight=spot((p-vec2((0.217+0.471*m.y)*wide,-0.537))*vec2(3.17,7.13));
    c+=glass*(0.033+0.141*key)*centre+glass*0.073*through*through;
    shine+=mix(brass,lamp,0.439)*uplight*panes*0.173+lamp*0.079*pool*key*lower*panes;
    c+=body*0.079*spot((p+vec2(0.681-0.19*n.y,-0.61))*vec2(2.137,4.71));
    return negativeLight(c*tooth,shine*tooth,fn);
  }
`;
