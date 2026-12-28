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

// Nested blue onyx arches open onto a fjord at dusk. Keep both fields
// of the plate in their own native proportions. The sea is distant,
// the light moves through the clouds and the near stone has parallax.
export const VAULT_CHOIR = CUT_SURFACE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.173,1.087);
    vec2 m=lampOrbit(u_seed.x,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.712,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float lens=1.0+0.389*(1.0-smoothstep(0.49,1.353,aspect));
    vec2 p=framePoint(fn)*lens;
    float wide=max(0.0,aspect-1.93);
    p.x+=0.037*smoothstep(0.77,1.71,aspect)+0.023*m.x;
    p.y+=0.017*m.y;
    vec3 ink=gel(u_pal[1]);
    vec3 rim=gel(u_pal[2]);
    vec3 stone=dispersed(u_pal[2],0.62);
    vec3 gold=lampColour();
    float foot=opticalPixel()*lens;
    float level=log2(max(1.0,913.0*foot));
    float lod=max(level,4.71);
    // Only a small part of the camera's lateral travel reaches
    // the far horizon. Let the foreground open up across it.
    vec2 farView=p-vec2(0.019*m.x,0.015*m.y);
    vec2 outside=vec2(0.317,0.693)+vec2(0.371,-0.659)*farView;
    // Crossfade the wind out in the high clouds. Even the tallest
    // peak stays rigid and shares the waterline's viewing transform.
    float clear=smoothstep(0.497,0.679,outside.y);
    outside.x+=0.047*n.x*(1.0-clear);
    outside.y+=0.013*m.x*(1.0-clear);
    float water=smoothstep(0.889,0.937,outside.y);
    float height=outside.y;
    float wave=0.0;
    if(water>0.0){
      // Foreshorten the reflection towards the far shore and retire
      // ripples before their period drops below the pixel footprint.
      float run=outside.y-0.827;
      vec2 lake=vec2((outside.x-0.291)*5.73,5.53)/run;
      float freq=3.67*foot/(run*run);
      wave=brush(lake+vec2(0.0,1.47*m.y))*(1.0-smoothstep(0.37,0.93,freq));
      wave+=0.63*brush(lake*vec2(2.29,1.71)+vec2(0.0,1.11*n.x))*(1.0-smoothstep(0.17,0.53,freq));
      float stretch=height-0.889;
      outside.y=0.889+stretch/(1.0+6.97*stretch)+wave*water*0.0073;
    }
    outside=clamp(outside,vec2(0.009),vec2(0.991));
    outside.y=(960.0+outside.y*941.0)/1901.0;
    vec3 fjord=textureLod(u_material,outside,level).rgb;
    float amber=smoothstep(-0.029,0.11,fjord.r-fjord.g);
    float fleck=smoothstep(0.147,0.69,fjord.g);
    float sun=bell((outside.x-0.353-0.037*n.x)/0.091);
    float angle=p.y+0.47*p.x+0.209*n.y;
    float air=spot((p-vec2(0.083*m.y,-0.416))*vec2(2.37,3.42));
    vec3 haze=mix(ink,rim,0.137+0.617*fleck);
    vec3 sunset=mix(haze,gold,0.117+0.229*sun+0.379*amber);
    vec3 c=fjord*fjord*(0.691+0.713*air)+sunset*(0.007+0.419*fleck+0.413*amber);
    c+=rim*air*sun*(0.019+0.179*fleck);
    float lightPath=bell((outside.x-0.353-0.037*n.x+0.067*wave)/0.037);
    c+=mix(rim,gold,0.491)*water*(0.009*sun+0.091*lightPath*smoothstep(-0.19,0.817,wave));
    vec3 shine=mix(rim,gold,0.39)*(0.007+0.039*air)*grazing(angle+0.393,0.147,0.19);
    float topLeft=spot((p-vec2(-0.593-0.353*wide+0.127*m.x,0.639))*vec2(2.13,4.17));
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float depth=k/max(1.0,u_p.x-1.0);
      float drift=0.017+0.037*m.x-0.117*u_p.z;
      vec2 q=p-vec2(drift*depth,-0.217*depth);
      float width=0.279+0.511*depth+0.191*wide*depth*depth;
      float d=lancet(q,-0.137,0.49*width)-width;
      float spacing=0.511/max(1.0,u_p.x-1.0);
      float stock=min(0.197*spacing,0.043);
      float w=stock*mix(0.347,1.0,(u_p.y-0.012)/0.028)*(0.713+0.287*depth);
      if(d < -0.293)continue;
      // Wedge-shaped blocks spring from level courses. Match their
      // first joint at the tangent and close both halves at the crown.
      vec2 arch=vec2(abs(q.x)+0.49*width,max(0.0,q.y+0.137));
      float arc=acos(0.49/1.49);
      float count=3.5+k;
      float block=min(count,atan(arch.y,arch.x)*count/arc);
      float stride=length(arch)*arc/count;
      if(q.y < -0.137){
        stride=0.183+0.119*depth;
        block=(q.y+0.137)/stride;
      }
      float chip=grainField(q,193.0)+0.61*grainField(q,397.0);
      float mortar=abs(fract(block+0.5)-0.5)*stride+chip*0.00071;
      float keyStone=step(count-0.5,block);
      float blockId=floor(block);
      float nudge=sin(3.197*blockId+2.147*k+0.39);
      float tilt=cos(2.691*k+1.381*blockId);
      // Blocks are cut from the upper sheet of the plate. Honour
      // the scale of its veining even at the extreme wings.
      float u=mod(0.461+0.091*nudge+0.261*q.x,0.869);
      vec2 st=vec2(0.011+u,0.5+0.091*tilt-0.464*q.y+0.071*depth);
      st.y*=941.0/1901.0;
      vec3 slab=textureLod(u_material,st,level).rgb;
      vec3 frost=textureLod(u_material,st,lod).rgb;
      if(u<0.109){
        vec2 next=st+vec2(0.869,0.0);
        float join=smoothstep(0.0,0.109,u);
        slab=mix(textureLod(u_material,next,level).rgb,slab,join);
        frost=mix(textureLod(u_material,next,lod).rgb,frost,join);
      }
      float natural=exp2(2.931*(slab.g-0.517)+2.731*(slab.g-frost.g));
      float deposit=smoothstep(-0.037,0.091,slab.r-slab.b);
      float polish=1.0+0.211*grainField(q,471.0)+0.119*chip;
      float joint=penumbra(mortar,0.00161);
      float fillet=penumbra(mortar-0.0029,0.0011);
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
      float flute=penumbra(cut-1.059*w,0.237*w);
      float roll=penumbra(cut-0.991*w,0.121*w);
      float billet=penumbra(cut-2.41*w,0.153*w);
      float lip=penumbra(cut-2.231*w,0.083*w);
      float flecked=clamp(0.083+0.781*natural+0.091*nudge,0.147,2.371);
      float channel=penumbra(cut-1.913*w,0.193*w);
      float bead=penumbra(cut-1.79*w,0.071*w);
      face+=pigment*(0.173*flute+0.117*lip)*(0.471+pool+key);
      face+=gold*deposit*(0.079+0.117*key+0.063*pool);
      face*=flecked*(1.0-0.913*billet)*(1.0-0.827*channel);
      face+=keyStone*mix(pigment,gold,0.47)*flecked*(0.027+0.067*pool);
      face+=gold*bead*(0.119+0.29*key)*polish;
      face*=1.0-0.719*penumbra(cut-0.219*w,0.173*w);
      face*=1.0-0.957*joint;
      face+=mix(pigment,gold,0.37)*fillet*(0.019+0.097*key+0.049*pool);
      jamb*=flecked*(1.0-0.917*joint);
      jamb*=1.0-0.83*penumbra(d-0.693*w*reveal,0.13*w);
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
      // Round moulding and a thin line of laid leaf. Meter these
      // against the angled face, not the block behind it.
      float glint=bell((angle+0.271*depth-0.317+0.271*m.x)/0.041);
      vec3 gilt=mix(gel(u_pal[3]),gold,0.371);
      float ledge=penumbra(cut-1.347*w,0.061*w);
      float heel=penumbra(cut-1.671*w,0.057*w);
      float reflection=bell((0.173+0.071*n.y-angle+0.137*depth)/0.117);
      float flash=bell((q.y+0.31*q.x+0.293*n.x+0.07*k)/0.043);
      c*=1.0-0.83*ledge;
      shine+=heel*gilt*polish*(0.093+0.719*reflection+0.719*flash)*u_p.w;
      shine+=lampColour()*flash*leaf*0.917*u_p.w;
      shine+=gilt*fillet*(0.019+0.093*reflection)*u_p.w*mask;
      shine+=gilt*roll*(0.043+0.713*gleam+0.291*key+1.419*glint)*u_p.w;
      shine+=gold*bead*glint*key*(1.917+0.971*glint)*u_p.w;
      shine*=mix(1.0,polish*(1.0-0.87*joint),mask);
    }
    c+=ink*bell((angle-0.279)/0.137)*0.053+stone*0.037*topLeft;
    return negativeLight(c,shine,fn);
  }
`;

// An off-axis fan of bevelled glass. Each face sees a displaced
// image of a strip softbox and a much narrower reflection from its
// neighbour. Physical distances are measured perpendicular to the edge.
export const PRISM_FAN = CUT_SURFACE + glsl`
  // A cool and a warm reflection metered in one exposure. Give each
  // facet its own ray into the same lighting rig, keeping the angular
  // extent of the source constant across the stage.
  vec3 fanSource(vec2 ray,float blur,float magnification){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 st=0.5+ray*vec2(size.y/size.x,-1.0);
    vec2 uv=abs(st-0.5);
    float cover=1.0-smoothstep(0.39,0.497,max(uv.x,uv.y));
    // Integrate the projected spot over four taps. Coarse mipmaps
    // alone leave a stair-stepped ridge on a grazing reflection.
    float spotSize=length(vec2(size.y*opticalPixel()*magnification,blur));
    float lod=log2(max(1.0,0.537*spotSize));
    vec2 d=spotSize/size;
    vec2 a=vec2(0.371,0.127)*d,b=vec2(-0.127,0.371)*d;
    vec3 v=textureLod(u_material,st+a,lod).rgb+textureLod(u_material,st-a,lod).rgb;
    v+=textureLod(u_material,st+b,lod).rgb+textureLod(u_material,st-b,lod).rgb;
    return v*(0.25*cover);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.33,1.093);
    vec2 m=lampOrbit(u_seed.w,t,travel);
    vec2 n=lampOrbit(u_seed.x+1.29,-t,travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float stage=1.0-exp(-0.81*max(0.0,ar-1.83));
    p.x*=1.0+0.77*(1.0-smoothstep(0.43,1.47,ar));
    vec2 q=p-vec2(0.531+0.43*stage+0.041*m.x,-0.879-0.167*stage+0.031*m.y);
    float first=-1.161-0.191*u_p.z-0.337*stage+0.047*m.x;
    float opening=1.46+0.837*u_p.z+0.731*stage+0.021*m.y;
    float stepAngle=opening/u_p.x;
    vec3 ink=dispersed(u_pal[1],-0.171),tint=dispersed(u_pal[2],-0.179);
    vec3 lamp=mix(gel(u_pal[2]),vec3(1.0),0.423);
    vec3 edge=dye(gel(u_pal[2]),lamp,0.53);
    vec3 foil=dispersed(u_pal[2],-0.131);
    vec3 gold=mix(gel(u_pal[3]),lamp,0.371),azure=dispersed(u_pal[1],-1.091);
    float rough=surfaceTooth(p);
    vec3 c=ink*(0.014+0.097*spot((p-0.13*m)*vec2(1.421,2.731)));
    vec2 sky=p-vec2(0.137*m.x,0.071*n.y);
    vec3 field=fanSource(turn(0.317)*sky*0.63,7.13,0.63);
    vec2 wingAt=vec2(-0.673-1.471*stage,-0.437+0.129*n.y);
    float wing=spot((p-wingAt)*vec2(1.89,3.67));
    c+=mix(ink,tint,0.39)*wing*(0.073+0.079*bell((p.y-0.273*p.x+0.317*m.x)/0.137));
    c+=dye(azure,foil,0.39)*field.b*0.157+gold*field.r*0.09;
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
      // A later pane replaces both terms in the opaque part of its
      // image. Only shade facets that can contribute to this sample.
      if(k+1.0<u_p.x && (turn(stepAngle)*face).x>opticalPixel())continue;
      if(d < -0.817)continue;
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
      float focal=0.297+0.411*cos(k*2.391+0.471*n.y);
      float facing=clamp(0.171+0.737*local,0.0,1.0);
      float bend=depth*(0.53*slope+0.29*n.y+1.07*(facing-0.5));
      vec2 ray=vec2(d-0.531*w,along-0.937-0.39*stage);
      vec2 shift=vec2(0.391*slope+0.19*m.x,-0.091*n.y+0.071*focal);
      vec2 film=turn(0.37*axis+0.347*slope)*(ray*vec2(1.21,0.591));
      film+=shift+vec2(bend,0.317*bend);
      // Bound the fast transverse change in the ray near the pivot.
      // Differentiating through the profile across two different
      // faces would smear the cut along their shared edge.
      float change=0.79*depth/(w*(1.0+1.983*extra)*(1.0+1.983*extra));
      float density=1.217+min(2.917,change);
      vec3 scene=fanSource(film,0.917+1.917*abs(focal),density);
      vec2 mirror=vec2(0.87*film.x,-film.y+0.63*bend);
      vec3 returned=fanSource(mirror+vec2(-0.17,0.041),3.71,density);
      float filament=smoothstep(0.231,0.917,scene.g);
      // Rays through the thicker outer edge of the prism have a
      // longer optical path. Re-image the brightest line at two
      // wavelengths with a small separation, scaled with that path.
      vec2 separation=vec2(0.047,-0.043)*depth*(0.27+facing);
      vec3 splitRay=fanSource(film-separation,0.917+1.917*abs(focal),density);
      float cyan=max(0.0,scene.b-splitRay.b);
      float amber=max(0.0,splitRay.r-scene.r);
      float spill=scene.b*scene.g;
      float image=0.117+0.619*abs(slope)+0.193*local;
      vec3 reflection=mix(gelled,foil,0.231)*scene.b*(0.213+0.291*facing);
      reflection+=mix(azure,lamp,0.393)*spill*(0.117+0.53*hot);
      reflection+=mix(gold,tint,0.219)*scene.r*(0.091+0.37*scene.r);
      reflection+=dye(gelled,gold,0.31)*returned.g*(0.073+0.131*local);
      plate*=0.437+0.269*local;
      plate+=reflection*(image+0.19);
      plate+=mix(gelled,azure,0.53)*returned.b*0.097;
      glassKey*=0.91+0.13*focal;
      float drop=1.0-0.93*exp(-max(0.0,-d)/(0.327*depth))*smoothstep(-0.817,-0.47,d);
      vec3 facet=mix(ink,glint,0.25+0.181*slope)*(0.031+0.97*hot+0.23*back);
      // Project onto each pane before laying it over the preceding
      // one. A continuous pool over the joint erases the glass edge.
      vec2 keyPos=p+vec2(0.067*slope,0.071*(local-0.5));
      float pool=spot((keyPos-vec2(-0.671+0.17*n.y,0.551))*vec2(3.31,4.83));
      float low=spot((keyPos-vec2(0.71-0.13*m.x,-0.549))*vec2(3.9,5.31));
      float gauze=grazing(arc-0.337,0.047,0.241);
      plate+=mix(ink,lamp,0.37)*pool*0.237+tint*0.157*low;
      plate+=tint*(0.063+0.031*m.y)*gauze;
      float cut=clamp(d/bevel,0.0,1.0);
      vec3 causticRim=mix(azure,gold,0.5+0.47*cos(4.17*cut+2.73*image));
      float wedge=penumbra(d-0.781*bevel,0.113*bevel);
      float lipKey=0.041+0.217*scene.g+0.613*returned.g+0.417*hot;
      facet*=0.117+0.373*key;
      facet+=causticRim*(0.077+0.837*pow(cut,3.0))*lipKey;
      plate*=1.0-0.491*penumbra(d-1.43*bevel,0.19*bevel);
      plate+=causticRim*penumbra(d-1.91*bevel,0.331*bevel)*lipKey*(0.27+0.63*u_p.w);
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
      vec3 fire=mix(lamp,gold,0.317+0.41*scene.r);
      shine+=fire*(0.071+0.63*u_p.w)*filament*filament*lip*image;
      shine+=causticRim*(0.31+1.73*u_p.w)*lipKey*(wedge+0.571*trace);
      shine+=fire*scene.b*scene.g*lip*key*(0.137+0.193*u_p.w);
      shine+=lip*(azure*cyan+gold*amber)*(0.17+0.819*u_p.w);
      shine+=mix(ink,azure,0.71)*wedge*lipKey*0.49;
      float core=penumbra(d-0.037*bevel,0.00093);
      float reflectedLine=penumbra(d-0.903*bevel,0.0013);
      shine+=mix(edge,gold,0.271)*(core+0.397*reflectedLine)*(0.073+0.817*u_p.w)*(0.39+lipKey);
      shine+=lamp*reflectedLine*scene.r*u_p.w;
    }
    shine*=0.217+0.817*smoothstep(0.131,0.731,radial);
    return negativeLight(c*mix(1.0,rough,0.53),shine*rough,fn);
  }
`;

// Deep-cut stone lancets with fluted glass and a nested brass frame.
// Refract a distant strip light through each curved reed. The lamp,
// its reflection in the trim and the light on the stone move together.
export const LIGHT_RIBS = CUT_SURFACE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.219,1.127);
    vec2 m=lampOrbit(u_seed.x,t,travel);
    vec2 n=lampOrbit(u_seed.w,-t,travel);
    vec2 p=framePoint(fn);
    float aa=opticalPixel();
    float ar=u_resolution.x/u_resolution.y;
    float wide=smoothstep(0.63,1.41,ar);
    float pitch=mix(0.619+(u_p.x-0.7)*0.381,0.953*u_p.x,wide);
    p.x+=0.039*wide*sin(u_seed.z);
    float col=floor(p.x/pitch+0.5);
    float x=p.x-pitch*col;
    float curve=cos(col*1.93+u_seed.w);
    float spring=mix(-0.131,-0.217,wide)+0.083*curve;
    float height=(0.517+0.057*curve)/(pitch*0.871);
    vec2 q=vec2(x,(p.y-spring)/height);
    float width=pitch*0.393;
    float radius=lancet(q,0.0,0.73*width);
    // The arches have different rises. Account for vertical scale
    // when measuring the normal so every rib retains its gauge.
    vec2 gradient=vec2(abs(x)+0.73*width,max(0.0,q.y)/height);
    float d=(width-radius)*(radius+0.73*width)/length(gradient);
    vec2 normal=normalize(gradient)*vec2(2.0*smoothstep(-1.71*aa,1.71*aa,x)-1.0,1.0);
    float apex=bell(x/(0.063*pitch))*smoothstep(0.171,0.481,q.y/pitch);
    float slot=1.0-smoothstep(0.46,0.497,abs(x)/pitch);
    float span=0.217*pitch;
    // Leave a full opening even in a narrow bay with four wide ribs.
    float stepSize=min(max(0.173*span,2.139*u_p.y),0.473*width/u_p.z);
    float recess=0.013+(u_p.z-1.0)*stepSize;
    float y=p.y-0.267*m.y;
    float move=0.5+0.5*sin(col*1.871+0.731*n.x+0.791*m.y+u_seed.x);
    float strip=p.x-0.471*p.y+0.51*n.y-0.237;
    float key=bell(strip/0.379);
    float pool=bell((p.y+0.371-0.107*m.x)/0.39);
    vec3 glass=gel(u_pal[1]),ruby=dispersed(u_pal[1],0.51);
    vec3 brass=gel(u_pal[2]),honey=gel(u_pal[3]),lamp=lampColour();
    // A raking reflection on the unpolished faces of the reveal.
    vec2 size=vec2(textureSize(u_material,0));
    // Continue the same courses of stone to either side. An overlap
    // between adjacent sections avoids a mirrored joint on wide screens.
    float scale=0.913*size.y/size.x;
    float wallX=mod(0.493+p.x*scale,0.907);
    vec2 wallUV=vec2(0.007+wallX,0.5-0.913*p.y);
    float lod=log2(max(1.0,aa*0.913*size.y));
    vec3 stone=textureLod(u_material,wallUV,lod).rgb;
    vec3 broad=textureLod(u_material,wallUV,max(lod,4.37)).rgb;
    if(wallX<0.079){
      vec2 joinUV=wallUV+vec2(0.907,0);
      float f=smoothstep(0.0,0.079,wallX);
      stone=mix(textureLod(u_material,joinUV,lod).rgb,stone,f);
      broad=mix(textureLod(u_material,joinUV,max(lod,4.37)).rgb,broad,f);
    }
    float relief=luma709(stone-broad);
    float tool=0.51*grainField(p,171.0)+0.189*grainField(p,371.0);
    float brick=clamp(0.73+1.29*relief+0.17*tool,0.17,1.413);
    float slash=bell((p.y-0.41*p.x-0.173*n.y-0.41)/0.183);
    vec3 shadow=dye(glass,ruby,0.39+0.17*n.x);
    vec3 wall=mix(shadow,brass,0.231)*(0.047+0.073*key+0.131*pool);
    wall+=mix(honey,lamp,0.239)*(0.017+0.189*slash*key);
    vec3 c=wall*stone*brick;
    vec3 shine=vec3(0.0);
    float direction=dot(normal,vec2(-0.77+0.21*n.y,0.671));
    float facing=clamp(0.49+0.471*direction,0.0,1.0);
    // Mortar in the jambs is horizontal. It turns toward the centre
    // of each arch above the spring line. Use the same scale below
    // and above so a joint can pass through the transition.
    float phi=atan(max(0.0,q.y),abs(x)+0.73*width);
    float arc=phi*width*1.73;
    float along=min(q.y,0.0)+arc;
    float block=along/(0.269*pitch)+0.039*tool;
    float joint=(fract(block+0.5)-0.5)*0.269*pitch;
    float mortar=penumbra(joint,0.0037);
    float arris=penumbra(joint-0.007,0.00193);
    float roughCut=d+0.00139*tool;
    float blockEdge=roughCut+0.079*pitch;
    float flank=sheetMask(blockEdge)*slot;
    float recessShade=bell(blockEdge/0.009);
    float wallLight=0.091+0.51*key+0.391*slash+0.537*pool;
    vec3 chalk=mix(shadow,brass,0.391)*brick;
    float chamfer=smoothstep(0.0,0.019*pitch,blockEdge);
    float bevel=bell((roughCut+0.031*pitch)/(0.017*pitch+aa));
    float nose=penumbra(roughCut+0.049*pitch,0.0031);
    float inset=bell((d+0.013*pitch)/(0.017*pitch+aa));
    float light=0.013+wallLight*(0.057+0.139*facing+0.371*bevel*(1.0-facing));
    vec3 arch=chalk*light*(1.0-0.731*mortar)*(0.31+0.69*chamfer);
    arch+=brass*wallLight*(0.039*arris+0.089*nose*facing);
    c=mix(c*(1.0-0.651*recessShade*slot),arch,flank);
    c*=1.0-0.919*inset*slot;
    float reveal=slot*sheetMask(d);
    c=mix(c,shadow*(0.0131+0.013*move)*brick,reveal);
    // Angle and thickness vary across each reed. Filter the periodic
    // detail according to its footprint before sampling the light.
    float count=12.0+floor(9.0*u_complexity);
    float rough=brush(p*29.73+u_seed.xy)+0.371*brush(p*73.91);
    float slim=x/pitch+0.00137*rough+0.0031*sin(1.517*x/pitch+2.713*p.y);
    float phase=TAU*count*slim;
    float filtered=1.0-smoothstep(0.21,0.59,aa*count/pitch);
    float slope=sin(phase)*filtered;
    float crest=cos(phase)*filtered;
    float depth=0.53+0.41*crest;
    float refraction=0.012*rough+0.029*slope+0.113*(move-0.5);
    float through=bell((p.y-0.651*p.x+0.167-0.39*n.y+refraction)/0.219);
    float image=strip+refraction+0.173*p.y;
    float shaft=bell((image+0.093)/0.147);
    float lower=bell((x+0.119*n.x*pitch)/(0.349*pitch));
    float beam=0.29+0.43*move+0.571*shaft+0.519*through;
    float lit=0.031+0.73*lower*beam*pool+0.153*through*shaft;
    vec3 crystal=dye(glass,ruby,clamp(0.271+0.319*depth+0.31*move,0.0,1.0));
    // Rectangular pieces of cathedral glass were cut diagonally to
    // make the little lozenges. The two leads catch opposite lights.
    vec2 lattice=vec2(0.977*x+0.639*p.y,0.977*x-0.639*p.y);
    lattice+=0.00091*vec2(rough,tool)+0.11*col;
    float spacing=0.189*pitch;
    vec2 distances=(fract(lattice/spacing+0.5)-0.5)*spacing*0.857;
    vec2 panel=hash22(floor(lattice/spacing)+vec2(col,0.713));
    float inside=min(abs(distances.x),abs(distances.y));
    float wireRadius=0.00119+0.00111*pitch;
    float lead=1.0-sheetMask(inside-wireRadius);
    float jointLight=penumbra(distances.x-wireRadius,0.00097)+penumbra(distances.y+wireRadius,0.00089);
    // Striae in blown sheet glass keep their own direction after each
    // piece is turned and set into the leading. They stay with the
    // panel, while the shallow flutes catch the travelling light.
    vec2 flow=turn(4.13*panel.y)*p+panel;
    float wave=brush(flow*vec2(21.17,41.9)+0.63*rough);
    float ripple=brush(flow*vec2(31.31,117.41)+0.81*wave);
    float glassTone=0.51+0.61*panel.x;
    vec3 stain=mix(crystal,brass,0.013+0.277*smoothstep(0.693,1.0,panel.y));
    vec3 pane=stain*glassTone*lit*(0.43+0.269*depth);
    float sunbeam=bell((image-0.063+0.219*p.y+0.171*panel.x)/0.119);
    vec3 sunlight=mix(crystal,mix(brass,honey,panel.y),0.197+0.217*panel.x);
    pane+=sunlight*sunbeam*lit*0.417*panel.y;
    pane+=mix(ruby,brass,0.57)*(0.019+0.371*through*pool)*shaft*(0.391+0.51*panel.x+0.193*slope);
    float slotLight=0.137+0.87*through+0.61*shaft;
    float filament=grazing(slope-0.371-0.239*n.x,0.113,0.363);
    float rim=bell((crest+0.87)/0.117);
    // A reflected lane of daylight in the back of the glass. Its
    // arc is broken into softer fragments by the shallow flutes.
    float path=p.y-0.31*x+0.33+0.137*n.y+refraction-0.153*panel.y+0.021*wave;
    float lane=bell(path/0.117);
    float orb=bell((x+0.013*rough+0.011*slope+0.129*m.y)/0.109);
    float grain=clamp(0.917+0.39*rough+0.113*tool,0.37,1.39);
    vec3 transmitted=mix(stain,mix(brass,lamp,0.271),0.119+0.307*panel.x);
    pane+=transmitted*orb*lane*0.459*lower*beam;
    pane*=clamp(0.951+0.291*wave+0.16*ripple,0.37,1.21);
    pane+=honey*0.023*lit*bell((wave-0.371-0.11*slope)/0.253);
    pane+=ruby*0.049*bell((path+0.041)/0.073)*shaft;
    float inner=slot*sheetMask(d-recess);
    float cushion=smoothstep(0.0,0.051*pitch,d-recess);
    float weight=inner*(0.191+0.809*cushion)*(1.0-0.73*apex*bell((d-recess)/0.079));
    float grazingShade=1.0-0.43*bell(inside/(wireRadius*2.73));
    float solder=penumbra(length(distances),0.0039);
    vec3 iron=mix(shadow,brass,0.317)*(0.013+0.079*jointLight*beam);
    pane=mix(pane*grazingShade,iron,lead);
    pane+=brass*solder*0.19*sunbeam;
    c=mix(c,pane*grain,weight);
    shine+=mix(brass,honey,0.39)*(0.047+0.189*sunbeam+0.237*lane)*weight*jointLight*lit;
    vec3 skim=mix(honey,lamp,0.191);
    shine+=skim*slotLight*weight*filtered*lower*pool*grain*(0.043*filament+0.093*rim)*beam*(1.0-lead);
    float rebate=penumbra(d-recess-0.011,0.00271);
    shine+=honey*width*weight*rebate*slotLight;
    float strut=0.5+0.49*dot(normal,vec2(cos(n.x+0.91),sin(n.x+0.91)));
    for(int j=0;j<4;j++){
      float i=float(j);
      if(i>=u_p.z)break;
      float w=min(0.423*stepSize,u_p.y*(0.73+0.113*cos(i)));
      float cut=d-i*stepSize;
      float path=y+0.057*i-0.169*curve+0.191*m.x+0.41*x;
      float keyLight=bell(path/0.227);
      float gleam=bell(path/0.043);
      float pulse=0.083+u_p.w*(0.109+0.913*keyLight+2.131*gleam);
      float spec=penumbra(cut-w*(0.59-0.31*strut+0.17*tool),0.119*w);
      float edge=penumbra(cut+0.739*w,0.127*w);
      float roll=bell((cut-0.113*w)/(0.413*w));
      float band=sheetMask(w-abs(cut))*slot;
      c*=1.0-0.739*slot*bell((cut-0.91*w)/(1.791*w));
      float bright=0.091+0.491*key+0.611*facing+0.49*move;
      vec3 foil=mix(brass,honey,0.037+0.59*facing);
      c=mix(c,foil*(0.021+0.173*roll*brick)*(0.169+0.817*keyLight+0.537*facing),band);
      vec3 gold=mix(brass,lamp,0.093+0.671*gleam);
      float hot=0.053+0.917*strut*strut;
      vec3 ridge=gold*(1.771*spec*hot+0.639*edge*(1.19-strut)+0.031*roll);
      float spotAngle=bell((strut-0.771-0.137*n.y)/0.117);
      float graze=0.143+0.791*keyLight+1.137*spotAngle;
      shine+=ridge*slot*pulse*bright*(0.731+0.437*tool)*graze*(0.63+0.37*cos(0.731*i));
      shine+=brass*slot*bell(cut/(0.013+0.391*w))*0.037*keyLight*pulse;
    }
    float falloff=length((fn-0.5)*vec2(1.271,1.731));
    float veil=0.491+0.571*smoothstep(0.13,0.671,falloff);
    return negativeLight(c*veil,shine*veil,fn);
  }
`;
