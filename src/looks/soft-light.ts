// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Two blades at different distances from a broad source. Their
// shadows separate very slowly as the source moves past the slit.
export const LINEAR_DRIFT = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.49,1.073);
    vec2 m=lampOrbit(u_seed.z,t,travel);
    // Counter-rotate the bounce at the same rate. At twice the rate
    // both blades race through the slit together once per turn.
    vec2 n=lampOrbit(u_seed.x+1.317,-t,travel);
    vec2 v=turn(radians(u_p.x))*gelPoint(fn);
    float aim=m.x*(0.089+0.203*u_p.z)+0.043*n.y;
    float q=(v.x-aim)/u_p.y;
    float angle=0.061*m.y+0.013*n.x;
    float a=q+0.337+v.y*angle;
    float b=q-0.359-0.093*m.y-v.y*(0.091-angle);
    float glass=brush(v*2.19+u_seed.yw+0.13*m);
    float blur=0.034+0.163*bell((v.y+0.24*n.x)*2.71);
    float feather=0.051+0.147*(0.61+0.39*m.y);
    vec3 rose=gel(u_pal[1]),amber=gel(u_pal[2]),lemon=gel(u_pal[3]);
    float shoulder=smoothstep(-0.239,0.379,v.y-0.269*m.y);
    vec3 dusk=dispersed(rose,-1.067);
    vec3 ground=dusk*(0.013+0.197*bell((q+0.83)*2.719));
    float turnOfLight=bell((v.y-0.247*n.y)*1.87);
    ground+=amber*0.079*bell((q-0.747)*2.363);
    vec3 slide=dye(dusk,rose,0.9+2.17*a);
    ground+=slide*(0.439+0.23*glass)*grazing(-a,blur,0.29)*(0.31+0.91*turnOfLight);
    vec3 copper=dye(rose,amber,0.73);
    ground+=copper*grazing(b,feather,0.271)*(0.073+0.539*u_p.w)*(0.31+0.69*shoulder);
    ground+=dye(amber,rose,0.61)*grazing(b+0.127,0.079+0.037*m.y,0.139)*(0.029+0.391*turnOfLight);
    float tip=bell((v.y-0.371-0.239*m.y)*2.91);
    vec3 honey=dye(amber,lemon,0.271+0.417*tip);
    vec3 focus=honey*(0.071+0.691*u_p.w)*grazing(b-0.017,0.087,0.117)*(0.171+0.829*tip);
    float streak=bell((v.y-0.237*n.y)*3.119);
    focus+=dye(rose,amber,0.517)*penumbra(a-0.012,0.039+0.069*streak)*(0.019+0.391*streak);
    // One faint reflection travels across the gap between the blades.
    float bounce=a-0.107-0.019*m.x+v.y*0.011;
    focus+=amber*penumbra(bounce,0.021)*0.043*u_complexity;
    float glassEdge=b-0.081-0.053*m.x+0.017*v.y;
    focus+=honey*penumbra(glassEdge,0.019)*0.09*shoulder;
    ground+=rose*grazing(b+0.19,0.104,0.219)*(0.047+0.211*turnOfLight);
    ground+=rose*grazing(a+0.057,0.201,0.059)*0.571*turnOfLight;
    vec3 printLight=negativeLight(ground*(0.823+0.301*glass*u_complexity),focus,fn);
    float width=sourceRadius();
    float sparkle=penumbra(b-0.017,0.049*width)*bell((v.y-0.337-0.29*m.y)*10.71/width);
    return printLight+glintExposure(mix(lemon,lampColour(),0.37)*sparkle*(0.043+0.531*u_p.w),fn);
  }
`;

// Project the ridges and hollows of a flexible diffuser. The illumination
// moves obliquely to the two folds, so the bright edges do not all turn
// on at the same time, even with no lateral drift.
export const LIQUID_MESH = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.59,1.017);
    vec2 m=lampOrbit(u_seed.x,t,travel);
    vec2 roll=lampOrbit(1.38+u_seed.y,2.0*t,travel);
    vec2 p=turn(0.291)*gelPoint(fn)-m*u_p.x;
    vec2 q=p*vec2(1.21,1.37);
    float a=brush(q*0.873+u_seed.zy+0.229*roll);
    float b=brush(q*1.371+u_seed.xz-0.23*m);
    q+=vec2(a,b)*(0.091+0.073*u_complexity);
    float phase=0.361*m.y+0.31*roll.x;
    float top=q.y-0.411*sin(q.x*1.971+phase)-0.329+0.133*b;
    float lower=q.y-0.317*sin(q.x*2.19-phase-0.431)+0.387+0.201*q.x;
    float radius=u_p.y;
    float curl=0.5+0.29*roll.y+0.219*b;
    float softness=(0.47-0.329*u_p.z)*radius;
    float upper=grazing(top,0.817*softness,1.19*radius);
    float fold=grazing(-lower,0.431*softness,1.319*radius);
    float crescent=penumbra(lower-0.021,0.121*radius+0.21*softness);
    vec3 indigo=dispersed(u_pal[1],-0.279);
    vec3 violet=gel(u_pal[2]),sky=dispersed(u_pal[3],-0.409);
    float warm=0.5+0.637*u_p.w;
    float edge=bell((q.x-0.47*roll.x-0.181)*2.17);
    float source=bell((q.x+0.51-0.329*m.x)*2.291);
    vec3 deep=indigo*(0.011+0.071*bell((q.x+0.63)*1.83));
    vec3 face=dispersed(violet,0.21+0.459*warm);
    vec3 c=deep+face*upper*(0.071+0.391*curl+0.411*source);
    c+=mix(sky,violet,warm)*fold*(0.23+0.69*edge);
    c*=exp2((a-0.51)*2.47*u_p.z);
    c+=violet*spot((q+vec2(0.69+0.19*m.x,-0.21))*vec2(2.31,2.29))*0.491;
    float wake=bell((top-0.11-0.147*a)/(1.51*softness));
    vec3 light=sky*crescent*(0.037+0.491*edge);
    light+=lampColour()*(0.031+0.47*u_p.z)*edge*edge*grazing(-lower+0.053,0.039,0.211);
    light+=mix(face,lampColour(),0.231)*wake*source*0.613;
    c+=sky*grazing(lower+0.27*curl,0.49*radius,0.721*softness)*0.367*curl;
    float bend=top-0.113+0.177*curl+0.121*m.x;
    float relief=grazing(bend,0.319*softness,0.71*radius);
    c+=indigo*relief*(0.051+0.193*edge);
    light+=mix(face,sky,0.53)*source*source*(0.383*penumbra(bend-0.035,0.137*radius)+0.23*relief);
    light+=sky*grazing(-lower-0.133*a+0.157,0.119*radius,0.237*radius)*0.139*edge;
    return negativeLight(c,light,fn);
  }
`;

// A ring seen at a shallow angle through a second, decentered lens.
// The lamp grazes one part of the inner lip; its blurred internal
// reflection appears on the other side of the optical axis.
export const RADIAL_HALO = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.51,1.037);
    vec2 m=lampOrbit(u_seed.x+0.73,t,travel);
    vec2 n=lampOrbit(u_seed.w-0.59,2.0*t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.561,1.27,aspect);
    float wide=smoothstep(1.93,4.71,aspect);
    float width=0.653+0.391*smoothstep(0.539,1.37,aspect);
    float radius=u_p.y*width*(1.0+0.091*u_p.w*n.y);
    float height=mix(u_p.x,0.5,0.591*tall+0.631*wide);
    float gate=aspect+0.107*tall-0.531*max(0.0,aspect-1.83);
    vec2 lens=(fn-vec2(0.551-0.037*tall,height))*vec2(gate,1.0);
    vec2 p=turn(0.219+0.117*n.x)*(lens-0.067*m);
    p*=vec2(0.91,1.091);
    vec2 q=p/radius;
    vec2 direction=turn(-0.849+0.891*m.x+0.311*n.y)*vec2(1.0,0.0);
    float r=length(q),d=r-1.0;
    float field=brush(p*vec2(1.813,2.47)+u_seed.xz+0.27*n);
    float radial=length(q+vec2(0.11+0.079*n.x,-0.113-0.057*m.y))-1.079;
    float chord=dot(q,vec2(-direction.y,direction.x));
    float facingLamp=dot(q,direction);
    // Follow the curved tangent. The soft edge of the reflected
    // crescent stays concentric as the source circles the lens.
    float key=bell(1.331*chord)*bell(1.19*d)*smoothstep(-0.19,0.867,facingLamp);
    float secondary=spot((q+0.79*direction-0.19*n)*vec2(1.071,1.331));
    float fall=u_p.z;
    vec3 base=dispersed(u_pal[1],0.339),ocean=gel(u_pal[2]),ice=gel(u_pal[3]);
    vec3 c=base*(0.003+0.014*bell(1.01*r))*(0.83+0.397*field);
    float focus=0.69+0.311*n.y;
    float facing=smoothstep(-0.89,0.87,dot(q,direction));
    vec3 stray=dispersed(ocean,1.107);
    float halo=grazing(d,0.239/fall,0.693/fall);
    c+=mix(stray,ocean,facing)*(0.037+0.417*key)*halo*(0.63+0.411*field);
    c+=base*(0.013+0.357*secondary)*grazing(-radial,0.21/fall,0.63/fall);
    float spread=0.261+0.219*m.y+0.413*field;
    float arc=(0.006+0.251*key+0.179*secondary)*grazing(-d,0.047,0.227/fall);
    vec3 ring=mix(stray,ice,facing)*arc;
    float rim=penumbra(d+0.014,0.039+0.039*(1.0-key));
    float cut=penumbra(radial+0.093,0.071)*(0.197*secondary+0.009);
    ring+=stray*cut+dye(ice,lampColour(),0.211)*key*halo*0.19;
    vec3 hot=lampColour()*(0.013+1.513*key*key)*rim;
    hot+=ice*(0.073+0.417*u_complexity)*penumbra(radial-0.071,0.017)*max(0.0,spread)*secondary;
    // Split a shallow grazing reflection into two arcs. Only the
    // illuminated tangent comes into focus, leaving the rest in shade.
    float glint=bell((chord+0.083*n.x)/(0.273+0.157*focus))*key;
    float relief=length(q-0.163*m+vec2(0.139,0.17))-0.893;
    c+=ice*(0.053+0.113*u_complexity)*grazing(relief,0.187,0.043)*secondary;
    float sliver=penumbra(d+0.059*chord,0.037+0.037*focus);
    hot+=lampColour()*glint*(0.73*penumbra(d,0.091)+0.23*halo+0.713*sliver);
    hot+=ice*secondary*0.099*penumbra(radial-0.013*chord,0.043);
    c+=stray*secondary*(0.217*bell(radial/0.23)+0.117*penumbra(d-0.137,0.047));
    float afterimage=length(vec2(q.x+0.077*m.x,q.y*0.963-0.097*n.y))-1.069;
    hot+=ice*penumbra(afterimage,0.039)*0.097*bell((chord+0.71)*2.719);
    hot+=lampColour()*penumbra(radial-0.013,0.031)*0.61*secondary*secondary;
    hot+=ocean*penumbra(relief+0.071,0.047)*0.113*key;
    hot+=stray*penumbra(d-0.11,0.039)*0.137*(1.0-facing);
    // A ghost of the aperture lingers in the wings of a very wide
    // screen. Keep the angle, curvature and focus of the main optic.
    vec2 ghost=turn(0.23*m.y)*lens*vec2(0.791,0.919)-0.153*n;
    float pupil=length(ghost)-0.943-0.113*m.x;
    float broad=0.371+0.629*bell((ghost.y+0.31*direction.x)*2.531);
    float sheen=grazing(pupil,0.483,0.237)*broad;
    vec3 echo=mix(stray,base,smoothstep(-0.619,0.799,ghost.x));
    c+=echo*sheen*0.279*wide;
    hot+=echo*penumbra(pupil+0.111,0.071)*broad*wide*0.17;
    float wash=spot((lens-vec2(-0.17*m.x,-0.539))*vec2(2.13,5.19));
    c+=base*wash*0.173*tall;
    float flux=1.0+0.217*u_p.w*m.y;
    return negativeLight(c+ring*(1.0+0.17*u_complexity*field),hot*flux,fn);
  }
`;

// A source seen through softly pleated scrim. The waist narrows on
// the turn. Compressed pleats add light and cast a coloured afterglow
// on the next layer, each at a different depth.
export const AURORA_SILK = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.617,1.07);
    vec2 m=lampOrbit(u_seed.z+1.17,t,travel);
    vec2 n=lampOrbit(u_seed.w,2.0*t,travel);
    float narrow=1.0-smoothstep(0.59,1.36,u_resolution.x/u_resolution.y);
    vec2 p=turn(radians(u_p.x))*gelPoint(fn)*vec2(1.0+0.5*narrow,0.97);
    vec3 indigo=dispersed(u_pal[1],1.271),teal=gel(u_pal[2]),mint=gel(u_pal[3]);
    vec3 c=indigo*(0.0061+0.0317*spot(p*vec2(1.19,2.17)+0.31*m));
    // Tangent to the arch where the sheet folds over. The bottom
    // catches the grazing source, with a diffuse column above it.
    vec2 warp=vec2(0.119*m.x,0.107*n.y);
    float veil=brush(p*vec2(1.91,1.711)+warp+u_seed.xy);
    float pitch=0.971+0.096*m.y;
    float fan=(p.x-0.173*p.y+0.051*veil)*pitch;
    float curl=cos(4.173*fan-0.69*m.x);
    float arch=0.231*curl-0.137*m.y+0.059*n.x;
    vec3 bright=vec3(0);
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k+0.5>u_p.y)break;
      float row=(k+0.5)/u_p.y;
      float z=row-0.5;
      float phase=1.173*k+6.073*fan+0.573*m.x+0.497*n.y;
      float roll=sin(phase+0.731*curl);
      float drop=arch+z*(0.791+0.19*sin(phase))+0.119*roll+0.049*veil;
      float y=p.y-drop+0.087;
      float width=u_p.z*(0.773+0.181*roll);
      float face=grazing(y,0.27*width,2.193*width);
      float fold=bell((fan-0.149+0.333*m.x+0.413*cos(2.39*k))*3.97);
      float thread=brush(vec2(fan*9.23+k*1.71,1.79*p.y)+0.373*n);
      float light=bell(2.31*(fan+0.461-0.239*n.y-0.177*z));
      float rays=exp2(1.29*thread*u_complexity);
      // Stagger the green and blue light vertically. Farther curtains
      // have a softer, more saturated blue foot.
      vec3 col=mix(indigo,teal,smoothstep(0.271,0.82,row+roll*0.27));
      float feather=grazing(y+width*0.37,0.23*width,0.97*width);
      float spine=penumbra(y+0.059*width,(0.091+0.231*row)*width);
      c+=col*(0.019+0.311*fold+0.133*light)*face*rays;
      c+=indigo*feather*0.179*light*roll*roll;
      bright+=mint*spine*(0.019+0.319*fold*fold)*rays;
      bright+=teal*face*(0.017+0.107*light)*rays;
      bright+=lampColour()*spine*(0.117+0.391*light)*fold*fold;
      float hem=penumbra(y-0.017*roll,0.087*width);
      bright+=teal*(0.023+0.093*light)*hem*rays;
    }
    return negativeLight(c*(0.39+0.791*u_p.w),bright*u_p.w,fn);
  }
`;
