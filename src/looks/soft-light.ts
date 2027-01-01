// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { EDGE_FILTER, PROJECTED_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// Two blades at different distances from a broad source. Their
// shadows separate very slowly as the source moves past the slit.
export const LINEAR_DRIFT = PROJECTED_LIGHT + glsl`
  // The blades are measured in units of spread. Convert back to
  // screen heights before filtering a narrow strip of reflected light.
  float bladeFalloff(float d,float focus,float tail){
    return grazing(d*u_p.y,focus*u_p.y,tail*u_p.y);
  }
  float bladeEdge(float d,float width){
    return penumbra(d*u_p.y,width*u_p.y);
  }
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
    ground+=slide*(0.439+0.23*glass)*bladeFalloff(-a,blur,0.29)*(0.31+0.91*turnOfLight);
    vec3 copper=dye(rose,amber,0.73);
    ground+=copper*bladeFalloff(b,feather,0.271)*(0.073+0.539*u_p.w)*(0.31+0.69*shoulder);
    ground+=dye(amber,rose,0.61)*bladeFalloff(b+0.127,0.079+0.037*m.y,0.139)*(0.029+0.391*turnOfLight);
    float tip=bell((v.y-0.371-0.239*m.y)*2.91);
    vec3 honey=dye(amber,lemon,0.271+0.417*tip);
    vec3 focus=honey*(0.071+0.691*u_p.w)*bladeFalloff(b-0.017,0.087,0.117)*(0.171+0.829*tip);
    float streak=bell((v.y-0.237*n.y)*3.119);
    focus+=dye(rose,amber,0.517)*bladeEdge(a-0.012,0.039+0.069*streak)*(0.019+0.391*streak);
    // One faint reflection travels across the gap between the blades.
    float bounce=a-0.107-0.019*m.x+v.y*0.011;
    focus+=amber*bladeEdge(bounce,0.021)*0.043*u_complexity;
    float glassEdge=b-0.081-0.053*m.x+0.017*v.y;
    focus+=honey*bladeEdge(glassEdge,0.019)*(0.013+0.17*u_p.w)*shoulder;
    ground+=rose*bladeFalloff(b+0.19,0.104,0.219)*(0.047+0.211*turnOfLight);
    ground+=rose*bladeFalloff(a+0.057,0.201,0.059)*0.571*turnOfLight;
    // Side light through a wedge of coloured glass. On the thicker
    // end the two reflected edges separate. The far face is out of
    // focus and the near edge only resolves in a short band of light.
    float thickness=0.017+0.193*shoulder;
    float axis=0.053+0.078*n.y;
    float cut=b+0.113-v.y*axis;
    float cone=bell((v.y+0.31-0.217*n.x)*2.819);
    float wedge=bell((v.y-0.131-0.239*m.y)*2.91);
    float lip=0.007+0.051*(1.0-wedge);
    float soft=length(vec2(lip,0.937*opticalPixel()/u_p.y));
    float bevel=smoothstep(-soft,soft,cut)-smoothstep(-soft,soft,cut-thickness);
    float glassTone=brush(v*vec2(5.71,2.63)+u_seed.xy+0.19*m);
    float stripe=0.53+0.47*shoulder;
    vec3 cyan=dispersed(rose,-1.867);
    vec3 violet=dispersed(rose,-0.941);
    ground*=1.0-0.63*bevel*(0.73+0.27*wedge);
    vec3 deep=dye(violet,cyan,smoothstep(-0.29,0.319,-v.y+0.21*m.y));
    ground+=deep*(0.117+0.49*cone)*bladeFalloff(-a-0.23+0.147*v.y,0.047,0.337);
    float warm=0.237+1.49*u_p.w;
    ground+=warm*honey*bladeFalloff(cut-thickness,0.013+0.03*cone,0.101)*(0.061+0.41*wedge);
    float line=bladeFalloff(cut,0.083,lip);
    focus+=warm*rose*line*(0.061+0.27*wedge)*stripe;
    focus+=warm*dye(honey,lampColour(),0.33)*bladeEdge(cut-thickness,lip)*
           (0.071+1.373*wedge*wedge)*stripe*(0.793+0.41*glassTone*u_complexity);
    float prism=a+0.079+0.026*n.x+0.023*v.y;
    float split=0.007+0.043*cone;
    vec3 red=dye(rose,lemon,0.349);
    focus+=violet*bladeFalloff(prism+split,0.043,0.023)*(0.021+0.391*cone);
    focus+=cyan*bladeFalloff(prism+2.17*split,0.041,0.157)*(0.139+0.497*cone);
    focus+=warm*red*bladeEdge(prism-0.017,0.011+0.013*cone)*(0.01+0.153*cone);
    ground*=1.0+0.119*grainField(turn(radians(u_p.x))*framePoint(fn),313.0)*(0.37+0.63*u_complexity);
    vec3 printLight=negativeLight(ground*(0.823+0.301*glass*u_complexity),focus,fn);
    float width=sourceRadius();
    float sparkle=bladeEdge(b-0.017,0.049*width)*bell((v.y-0.337-0.29*m.y)*10.71/width);
    return projectGlint(printLight,mix(lemon,lampColour(),0.37)*sparkle*(0.043+0.531*u_p.w),fn);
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
    // Light focuses along the underside of each ridge. As the
    // sheet flattens the edge spreads into the coloured body.
    float pool=spot((q-vec2(-0.391,0.0)-0.237*m)*vec2(2.817,0.71));
    float caul=bell((q.x-0.537+0.33*roll.y)*2.19);
    float pucker=0.5+0.5*cos(4.737*q.x+0.91*phase+0.913*b);
    float opening=0.019+0.153*pucker+0.091*curl;
    float rim=top+0.139*curl-0.219*radius-0.039*b;
    float narrow=0.011+0.093*(1.0-pool);
    float lip=rim-opening;
    float edgeWidth=0.011+0.057*(1.0-caul);
    float dam=lower+0.123*a+0.051*curl;
    float thickness=0.019+radius*(0.173+0.297*pucker);
    vec3 lilac=dye(violet,lampColour(),0.47);
    vec3 ink=dispersed(sky,-0.73);
    vec3 foam=dye(ink,lampColour(),0.39);
    float under=smoothstep(-narrow,narrow,rim)-smoothstep(-narrow,narrow,lip);
    float bleed=grazing(dam+thickness,edgeWidth,0.49*radius);
    float lowerLight=bell((q.x-0.239*m.y)*2.67);
    c*=1.0-0.663*under;
    c+=face*grazing(-rim,0.073,0.317)*(0.071+0.443*pool);
    c+=ink*bleed*(0.17+0.317*lowerLight);
    light+=lilac*grazing(rim,0.147,narrow)*(0.071+0.331*pool*pool);
    light+=sky*grazing(lip,0.017+0.071*(1.0-edge),0.173)*0.227*edge;
    light+=foam*grazing(dam,edgeWidth,0.077)*(0.031+0.613*caul*caul);
    float off=dam-thickness*(0.59+0.29*pucker);
    float nearLight=bell((q.x+0.293+0.173*roll.x)*3.79);
    c+=violet*grazing(off,0.119,0.029)*(0.029+0.31*nearLight);
    light+=lampColour()*penumbra(dam,0.009+0.013*radius)*0.497*caul*caul;
    vec2 screen=turn(0.291)*framePoint(fn)-m*u_p.x;
    float frost=grainField(screen,197.0)*0.079+grainField(screen,373.0)*0.061;
    return negativeLight(c*(1.0+frost*u_complexity),light,fn);
  }
`;

// The ground edge of a glass disc catches one narrow softbox. Model
// the two faces separately. Their images nearly coincide near the
// tangent and separate into a violet and cyan caustic at the foot.
export const RADIAL_HALO = PROJECTED_LIGHT + glsl`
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
    vec2 p=turn(0.279+0.097*n.x)*(lens-0.059*m);
    vec2 q=p*vec2(0.803,1.133)/radius;
    vec2 axis=turn(1.107-0.419*m.x-0.29*n.y)*q;
    float x=axis.y, y=axis.x;
    float r=length(q);
    float d=r-1.0;
    float tension=2.2/u_p.z;
    float shade=smoothstep(-0.79,0.61,y);
    float field=brush(p*2.311+0.117*m+u_seed.xz);
    // Project the rear rim through the meniscus. Focus falls away
    // rapidly just past the bright shoulder, softening the far return.
    float slide=0.09*n.y;
    float back=length(q*vec2(0.957,1.11)+vec2(-0.163+0.051*m.x,0.163+slide))-0.91;
    float thickness=0.087+0.29*smoothstep(-0.71,1.23,x+0.263*m.y);
    float bevel=d+thickness-0.031*y;
    float tangent=bell((x+0.079-0.39*n.x)*2.37)*shade;
    float inverse=bell((x-0.421-0.213*m.y)*1.623)*(1.0-shade);
    float pool=bell((x+0.573-0.137*n.x)*1.397);
    float pixel=0.71*opticalPixel()/radius;
    float soft=mix(0.079,0.009,tangent)+pixel;
    float edge=smoothstep(-soft,soft,d);
    float window=max(0.0,smoothstep(-soft,soft,bevel)-edge);
    vec3 ink=dispersed(u_pal[1],0.313);
    vec3 iris=dispersed(u_pal[1],0.949);
    vec3 blue=gel(u_pal[1]);
    vec3 aqua=gel(u_pal[2]);
    vec3 ice=gel(u_pal[3]);
    vec3 lilac=dispersed(u_pal[2],1.513);
    vec3 light=mix(blue,aqua,smoothstep(-0.43,0.71,x+0.47*m.y));
    vec3 c=ink*(0.011+0.041*bell(d/(0.71*tension)))*(0.79+0.319*field);
    c+=iris*(0.011+0.271*inverse)*grazing(back,0.391*tension,0.063+pixel);
    c+=blue*(0.017+0.089*pool)*grazing(-back,0.081+pixel,0.219*tension);
    c*=1.0-window*0.83;
    c+=light*(0.009+0.189*shade)*grazing(d,soft,0.431*tension)*(0.53+0.43*pool);
    c+=aqua*(0.027+0.113*pool)*shade*grazing(-bevel,0.047+pixel,0.137*tension);
    c+=iris*window*(0.023+0.31*inverse)*exp(-abs(d)*7.31);
    c+=ink*grazing(bevel,0.319*tension,0.037)*(0.017+0.097*pool);
    float crest=bell((x+0.27+0.19*n.x)*2.73)*shade;
    vec3 hot=ice*(0.017+0.461*tangent)*grazing(d,soft,0.037+0.107*(1.0-tangent));
    hot+=aqua*0.239*crest*grazing(bevel,0.13,0.023+pixel);
    hot+=lilac*(0.013+0.611*inverse)*grazing(-back,0.017+pixel,0.137);
    float caustic=d+0.031+0.053*x;
    float split=0.039+0.149*pool;
    float stain=0.47+0.53*u_complexity;
    hot+=iris*penumbra(caustic-split,0.039+pixel)*stain*(0.017+0.147*inverse);
    hot+=ice*grazing(caustic,0.019+pixel,0.051+pixel)*stain*0.087*shade;
    // The far-off-axis return is visible on the wings of wide stages.
    vec2 wing=turn(0.27*m.y)*lens*vec2(0.809,0.911)-0.157*n;
    float echo=length(wing)-0.89-0.109*m.x;
    c+=mix(iris,blue,smoothstep(-0.519,0.811,wing.x))*
       grazing(echo,0.431,0.271)*wide*0.133;
    c+=ink*spot((lens-vec2(0.0,-0.531))*vec2(2.17,5.19))*tall*0.119;
    // Internal reflections run along the leading and trailing edges
    // of the bevel. Their separation grows where the glass is thicker.
    float arc=bell((x-0.511-0.39*n.y)*1.933)*shade;
    float edgeFocus=0.007+0.059*(1.0-pool)+pixel;
    float lower=back+0.037+0.029*n.x;
    float upper=bevel-0.113*tangent+0.031*x;
    float shell=d+0.021+0.23*thickness;
    float mask=0.05+0.95*u_complexity;
    float glancing=bell((x+0.191+0.579*m.y)*1.97);
    float key=glancing*(0.71+0.291*n.y);
    c+=iris*0.271*mask*grazing(lower,0.13,edgeFocus)*pool;
    c+=blue*0.19*grazing(shell,edgeFocus,0.213)*tangent;
    c+=lilac*0.063*arc*grazing(-upper,0.217,edgeFocus);
    hot+=aqua*0.17*arc*grazing(shell,0.13,0.019+pixel);
    hot+=ice*0.23*arc*penumbra(shell-0.071,0.017+pixel);
    hot+=aqua*0.33*mask*glancing*grazing(-lower,0.037+pixel,0.111);
    hot+=lilac*0.117*key*penumbra(back-0.037,0.013+pixel);
    float printGrain=grainField(framePoint(fn),343.0);
    vec3 result=lanternExposure(c*(1.0+0.119*printGrain*stain),hot*(1.0+0.23*u_p.w*m.y),fn,1.391);
    // The brightest glint is confined to one spot, leaving colour
    // in the glass around it even as it crosses the lyric area.
    float line=penumbra(d+0.009,0.013+pixel)*bell(4.31*(x+0.079-0.39*n.x))*shade;
    float fibre=penumbra(lower,0.009+pixel)*key;
    vec3 glint=mix(ice,lampColour(),0.71)*line*line*0.739;
    glint+=mix(lilac,lampColour(),0.51)*fibre*0.257;
    glint+=ice*penumbra(upper+0.019,0.007+pixel)*0.23*arc*arc;
    return projectGlint(result,glint,fn);
  }
`;

// A source seen through softly pleated scrim. The waist narrows on
// the turn. Compressed pleats add light and cast a coloured afterglow
// on the next layer, each at a different depth.
export const AURORA_SILK = PROJECTED_LIGHT + EDGE_FILTER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.617,1.07);
    vec2 m=lampOrbit(u_seed.z+1.17,t,travel);
    vec2 n=lampOrbit(u_seed.w,2.0*t,travel);
    float narrow=1.0-smoothstep(0.59,1.36,u_resolution.x/u_resolution.y);
    float stretch=1.0+0.5*narrow;
    vec2 p=turn(radians(u_p.x))*gelPoint(fn)*vec2(stretch,0.97);
    vec3 indigo=dispersed(u_pal[1],1.513),teal=gel(u_pal[2]),mint=gel(u_pal[3]);
    vec3 c=indigo*(0.0061+0.0317*spot(p*vec2(1.19,2.17)+0.31*m));
    // Tangent to the arch where the sheet folds over. The bottom
    // catches the grazing source, with a diffuse column above it.
    vec2 warp=vec2(0.119*m.x,0.107*n.y);
    float veil=brush(p*vec2(1.91,1.711)+warp+u_seed.xy);
    float pitch=0.971+0.096*m.y;
    float fan=(p.x-0.173*p.y+0.037*veil)*pitch;
    float curl=cos(4.173*fan-0.69*m.x);
    float rise=0.231*curl-0.131*m.y+0.043*n.x;
    vec3 bright=vec3(0);
    vec3 core=dye(teal,lampColour(),0.517);
    vec3 blush=dispersed(indigo,0.893);
    vec3 sky=dispersed(teal,0.641);
    vec3 gleam=vec3(0.0);
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k+0.5>u_p.y)break;
      float row=(k+0.5)/u_p.y;
      float z=row-0.5;
      float phase=1.173*k+6.073*fan+0.573*m.x+0.497*n.y;
      float roll=sin(phase+0.731*curl);
      // Each fold shares the breeze but twists about a different
      // point on the rod. The spacing narrows through the turn.
      float offset=0.311*sin(2.339*k+0.69*phase);
      float bias=z*(0.617+0.69*sin(2.713*fan-0.53*m.y));
      float foldTop=cos(4.173*fan-0.69*m.x+offset+0.813*z);
      float drop=rise+bias+0.103*roll+0.031*veil+0.17*(foldTop-curl);
      float y=p.y-drop+0.087;
      float width=u_p.z*(0.67+0.169*roll-0.413*z);
      float face=edgeBloom(y,0.27*width,2.193*width);
      float fold=bell((fan-0.149+0.333*m.x+0.413*cos(2.39*k))*3.97);
      float thread=brush(vec2(fan*9.23+k*1.71,1.79*p.y)+0.373*n);
      float light=bell(2.31*(fan+0.461-0.239*n.y-0.177*z));
      // Filaments run up from the lower edge of each fold. Follow
      // the field lines as they bend instead of sliding a pattern
      // across a stationary plane. Average distant rays into the glow.
      float column=fan+0.031*roll+0.043*veil-0.037*y*y;
      float phaseShift=1.317*k+1.91*n.x+0.681*m.y;
      float columnPixel=opticalPixel()/surfaceScale(column);
      float fine=1.0-smoothstep(0.39,1.47,91.0*columnPixel);
      float mid=1.0-smoothstep(0.39,1.47,39.0*columnPixel);
      float streak=brush(vec2(39.0*column+phaseShift,0.71*y+7.91*k))*mid;
      float silk=brush(vec2(91.0*column+3.17*phaseShift,0.83*y+13.47*k))*fine;
      float lines=(0.61*streak+0.397*silk)*(0.033+0.281*u_complexity);
      float rays=exp2(0.49*thread*u_complexity+lines);
      // Stagger the green and blue light vertically. Farther curtains
      // have a softer, more saturated blue foot.
      vec3 col=mix(indigo,teal,smoothstep(0.271,0.82,row+roll*0.27));
      float feather=edgeBloom(y+width*0.37,0.23*width,0.97*width);
      float spine=edgeCore(y+0.059*width,(0.091+0.231*row)*width);
      // The curtain shades only earlier layers. Its own crest stays lit.
      float front=smoothstep(-0.61,0.39,roll);
      float depth=0.59*front*face;
      c*=1.0-depth;
      bright*=1.0-0.63*depth;
      gleam*=1.0-0.911*depth;
      c+=col*(0.007+0.279*fold+0.097*light)*face*rays;
      c+=indigo*feather*0.179*light*roll*roll;
      bright+=mint*spine*(0.009+0.259*fold*fold)*rays;
      bright+=teal*face*(0.003+0.047*light)*rays;
      bright+=lampColour()*spine*(0.021+0.193*light)*fold*fold;
      float hem=edgeCore(y-0.017*roll,0.087*width);
      bright+=teal*(0.009+0.061*light)*hem*rays;
      float stratum=y+width*(0.479+0.091*roll);
      float foot=edgeBloom(stratum,0.123*width,0.897*width);
      float tips=edgeBloom(y-width*0.713,0.59*width,2.513*width);
      float ridge=bell((fan-0.131*m.x+0.21*cos(1.71*k))*2.711);
      vec3 upper=mix(indigo,teal,0.31+0.279*roll);
      c+=upper*tips*(0.007+0.107*ridge)*rays*rays;
      c+=indigo*foot*(0.009+0.139*light)*rays;
      float blade=edgeCore(stratum+0.051*width*thread,0.079*width);
      bright+=core*blade*(0.007+0.237*ridge*ridge)*rays;
      bright+=teal*foot*(0.003+0.071*fold)*exp2(lines*1.319);
      // The top of the fold catches a second source. Each layer
      // occludes a little of the cloth behind it before the edge rolls
      // out of focus. Light collects in the tight part of the bend.
      float bend=bell((fan+0.387-0.363*m.y+0.29*cos(1.73*k))*2.39);
      float layer=bell((fan-0.139-0.21*n.x)*2.13);
      float lip=y+width*(0.13+0.47*curl-0.11*m.y);
      float blur=width*(0.113+0.39*(1.0-bend));
      float glaze=edgeBloom(lip,blur,width*1.19);
      float ribbon=edgeBloom(-lip,blur,width*0.691);
      c+=mix(sky,blush,0.59+0.337*roll)*ribbon*0.33*bend;
      c+=sky*glaze*(0.019+0.091*layer)*rays;
      bright+=blush*edgeBloom(y-width*0.81,0.117*width,0.79*width)*0.079*layer;
      gleam+=mix(mint,blush,row)*edgeCore(lip,0.097*width)*(0.031+0.107*roll*roll)*bend;
      gleam+=core*0.113*blade*fold*fold;
      float glancing=bell(3.91*(fan-0.291*row-0.311*m.x));
      gleam+=mint*glancing*glancing*edgeBloom(y,width*0.071,width*0.491)*0.157;
    }
    float layers=1.0/(1.0+0.671*max(0.0,u_p.y*u_p.z-0.339));
    vec3 printLight=lanternExposure(c*(0.29+0.59*u_p.w)*layers,bright*u_p.w*layers,fn,1.51);
    return projectGlint(printLight,gleam*u_p.w*layers,fn);
  }
`;
