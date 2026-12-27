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
    vec3 shine=vec3(0.0);
    float covered=0.0;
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
      float brushMarks=1.0+0.19*stroke+0.157*grain;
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
      body+=honey*0.103*box;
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
      edge+=amber*bell((spotAt+0.063)*31.17)*0.361*coat*box;
      // The spill lands only on exposed backing, never across the lip
      // of this vane or an earlier sheet hidden beneath it.
      float wrap=bell(outside/(0.041+0.057*haze));
      float backing=(1.0-covered)*(1.0-coat);
      vec3 pool=brass*wrap*box*0.163*backing*clearance;
      float trace=bell((sweep+0.317*n.x-0.41*m.y)*13.91);
      edge+=white*trace*(1.371*highlight+0.791*turnUnder);
      shine=shine*(1.0-coat)+present*u_p.w*(pool+1.73*edge*brushMarks)*key;
      covered+=coat*(1.0-covered);
    }
    return lanternExposure(c,shine,fn,1.171);
  }
`;
