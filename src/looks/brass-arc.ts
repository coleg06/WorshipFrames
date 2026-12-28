// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LANTERN_LIGHT } from './spectral-light.js';

// Raking light through curved brass vanes. The broad brush follows the
// tangent of each bent sheet, breaking the lamp into long reflections.
export const ARC_SOURCE = LANTERN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.17,1.031);
    vec2 m=lampOrbit(0.431*u_seed.w+1.7,t,travel);
    vec2 n=lampOrbit(0.271*u_seed.z-1.5,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.89,4.67,aspect);
    float tall=1.0-smoothstep(0.63,1.43,aspect);
    vec2 p=framePoint(fn);
    float px=opticalPixel();
    vec3 navy=gel(u_pal[1]),blue=dispersed(u_pal[1],-0.37);
    vec3 bronze=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 brass=dye(bronze,amber,0.39),white=lampColour();
    float mist=brush(3.17*p+0.37*m+u_seed.xy);
    float ray=bell((p.x-0.47*p.y-0.351*n.x+0.071*mist)*2.39);
    float fill=0.5+0.5*abs(fn.y-0.5);
    vec3 aged=dye(bronze,navy,0.491);
    vec3 honey=dispersed(bronze,-0.353);
    float haze=u_p.z*(1.0+0.17*mist);
    vec3 c=navy*(0.041+0.057*fill+0.035*haze)+blue*ray*(0.063+0.091*haze);
    // A very soft return from an earlier part of the same brass
    // sheet. Let the recesses between the leaves stay substantially dark.
    vec2 ground=0.5+vec2(0.317,-0.379)*turn(0.073)*p;
    vec3 burnish=textureLod(u_material,ground,4.719).rgb;
    float relief=luma709(burnish)-0.371;
    float glow=bell((p.y+0.437*p.x-0.071*m.y)*3.73);
    c*=exp2(relief*0.971+0.137*mist);
    c+=mix(blue,brass,0.173)*glow*glow*0.071*haze*fill;
    vec3 shine=vec3(0.0);
    float covered=0.0;
    vec3 glints=vec3(0.0);
    float clearance=smoothstep(0.107,0.281,abs(p.y)+0.119*abs(fn.x-0.5));
    for(int i=0;i<5;i++){
      float k=float(i);
      // Arc count is integer-valued. A fractional preview still
      // introduces the next sheet continuously.
      float present=smoothstep(0.0,1.0,u_p.x-k);
      if(present==0.0)break;
      float farSide=i%2==0?1.0:-1.0;
      float layer=floor(k*0.5);
      float width=u_p.y*(2.31+0.47*cos(2.09*k));
      float r=0.731+0.121*layer+0.047*farSide+0.167*wide;
      // Offset centres result in crescent-shaped overlaps. The lower
      // arc catches the returning light from the upper reflector.
      vec2 centre=vec2(0.239*aspect+0.117*layer-0.091*tall,r+0.157+0.101*layer*inversesqrt(wfDensity())+0.073*tall);
      centre+=vec2(0.093*sin(2.1*k)+0.089*m.y,0.041*n.y);
      vec2 q=farSide*p-centre;
      q=turn(0.337*farSide+0.071*m.x+0.113*layer)*q;
      q.x*=0.677+0.131*layer-0.219*wide+0.047*farSide;
      float lengthQ=length(q);
      vec2 normal=q/max(lengthQ,0.0001);
      float d=lengthQ-r;
      float sweep=normal.x*sqrt(wfDensity())+0.049*m.y;
      float bend=clamp(d/width,-1.0,1.0);
      float lip=d+width*(0.231+0.191*normal.x);
      float outside=d-0.59*width;
      float distance=max(-lip,outside);
      float blur=0.00083+0.0029*layer;
      float coat=present*smoothstep(-px-blur,px+blur,-distance);
      float angle=0.54+0.63*layer+0.391*farSide;
      float lamp=0.171*sin(angle)+0.37*m.x*farSide+0.19*n.y;
      float spotAt=sweep+lamp+0.36*bend;
      float bounce=bell((sweep-0.57*n.x+0.37*farSide)*3.313);
      float box=bell(spotAt*3.9);
      float strip=bell((spotAt+0.213)*11.7);
      float flag=1.0-0.87*bell((spotAt-0.131)*8.37);
      float key=0.39+bounce*0.67+box*0.97;
      // Measure along the curve from its inner pole. The other
      // half of the circle, including the branch cut, is off stage.
      float along=atan(normal.x,-normal.y)*r;
      float grain=grainField(vec2(0.031*along,d),369.0);
      float stroke=grainField(vec2(0.041*along,d),177.0);
      // The metal leaf belongs to the arc, independent of the moving
      // softbox. Resolve the hammer marks in the radial direction.
      vec2 st=0.5+vec2(0.391*normal.x,0.81*d)+vec2(0.091*sin(k*3.79),0.297*cos(2.37*k));
      vec2 texels=vec2(textureSize(u_material,0));
      float footprint=length(vec2(px,blur))*max(0.391*texels.x/r,0.81*texels.y);
      float lod=log2(max(1.0,footprint));
      vec3 foil=textureLod(u_material,st,lod).rgb;
      vec3 under=textureLod(u_material,st,max(lod,4.79)).rgb;
      float grainLight=log2((0.071+luma709(foil))/(0.071+luma709(under)));
      float polish=0.5-0.5*cos(1.93*k+0.137);
      float touch=clamp(grainLight,-0.631,0.971);
      float brushMarks=exp2(0.193*stroke+0.157*grain+(0.611+0.391*polish)*touch);
      float cavity=bell((distance-0.071*width)/(0.73*width));
      float rough=0.043+0.113*bounce;
      vec3 tarnish=mix(bronze,aged,0.59*flag);
      vec3 body=tarnish*rough*(0.517+0.37*bend);
      body+=brass*(0.179*box+0.177*strip)*flag;
      body+=blue*0.127*bounce+amber*0.171*strip*box;
      float flame=bell((sweep+0.31*n.y-0.21*m.y+0.15*bend)*8.7);
      float curl=penumbra(d+width*(0.041+0.187*normal.x+0.0097*stroke),width/37.0);
      body+=amber*flame*0.167*(1.17-0.57*flag);
      body+=white*flame*curl*0.89;
      float fillet=(d+0.091*width+0.047*width*normal.x);
      float engraved=grazing(fillet,0.00071,0.0013);
      float darkEdge=bell((fillet-0.00147)/(0.0017+px));
      body*=1.0-0.617*darkEdge;
      body+=brass*engraved*(0.031+0.713*flame);
      float cuff=bell((bend-0.431+0.093*sweep)/0.093);
      float channel=bell((bend-0.271+0.13*normal.x)/0.073);
      float spec=bell((spotAt+0.091*bend+0.093*touch-0.037)*13.17);
      float hammered=bell((bend-0.171*(normal.x-0.531*m.y)+0.197*touch)*3.71);
      float groove=bell((bend-0.217+0.157*normal.x)/0.057);
      float glaze=smoothstep(0.091,0.371,foil.r-foil.b);
      vec3 gold=mix(brass,foil,0.19*glaze);
      body+=gold*(0.019+0.137*bounce+0.217*spec)*(0.31+0.87*cuff);
      float window=bend-0.217*normal.x+0.119*lamp+0.031*touch;
      body*=1.0-0.873*bell((window-0.37)/0.193);
      body+=mix(aged,navy,0.31)*0.197*bell((window+0.13)/0.171);
      float reed=penumbra((window-0.329)*width,0.051*width);
      body+=honey*reed*0.631;
      body+=mix(gold,white,0.371)*hammered*(0.053+0.191*box+0.117*bounce);
      body*=1.0-0.691*groove;
      body+=honey*0.119*box;
      body*=1.0-0.791*channel;
      body+=gold*bell((bend-0.219+0.13*normal.x)/0.029)*(0.037+0.33*spec);
      c*=1.0-0.791*cavity*present;
      c=mix(c,body*brushMarks,coat);
      float highlight=grazing(outside,0.0041+0.0017*layer,0.00093+0.317*blur);
      float turnUnder=grazing(lip,0.00131+0.27*blur,0.0039);
      float hot=bell((sweep-0.137*layer+0.317*m.y-0.313*n.x)*5.917);
      vec3 edge=brass*highlight*(0.147+1.33*box*box+0.19*bounce);
      edge+=white*turnUnder*(0.151+2.37*hot);
      float rim=grazing(outside+width*0.093,0.00097+0.19*blur,0.0023);
      float lipGlint=grazing(lip-width*0.037,0.0013,0.0017);
      edge+=white*rim*(0.157+0.93*hot);
      edge+=honey*lipGlint*(0.19+1.117*flame);
      edge+=mix(white,gold,0.371)*coat*(0.61*spec*cuff+0.117*box*glaze+0.371*strip*hammered);
      edge+=amber*bell((spotAt+0.063)*31.17)*0.361*coat*box;
      // The spill lands only on exposed backing, never across the lip
      // of this vane or an earlier sheet hidden beneath it.
      float wrap=bell(outside/(0.041+0.057*haze));
      float backing=(1.0-covered)*(1.0-coat);
      vec3 pool=brass*wrap*box*0.163*backing*clearance;
      float trace=bell((sweep+0.317*n.x-0.41*m.y)*13.91);
      edge+=white*trace*(1.371*highlight+0.791*turnUnder);
      // Preserve white reflected highlights on the burnished edges.
      // Compress the much broader body separately.
      float star=trace*(highlight+turnUnder+0.19*cuff*coat);
      float glint=(0.19+0.37*box)*rim+0.67*lipGlint*(0.17+0.83*spotAt*spotAt);
      float catchLight=0.79*glint+0.71*star+0.29*reed*coat*spec;
      vec3 keyLight=mix(brass,white,0.671)*catchLight;
      glints=glints*(1.0-coat)+present*u_p.w*keyLight;
      shine=shine*(1.0-coat)+present*u_p.w*(pool+1.331*edge*brushMarks)*key;
      covered+=coat*(1.0-covered);
    }
    float surround=smoothstep(0.131,0.61,length((fn-0.5)*vec2(1.071,1.873)));
    vec3 mainLight=lanternExposure(c*(0.391+0.519*surround),shine*(0.271+0.671*surround),fn,1.253);
    glints*=0.061+0.771*surround*surround;
    return mainLight+(1.0-mainLight)*glints/(1.0+glints);
  }
`;
