// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { PROJECTED_LIGHT, RETURN_LIGHT } from './spectral-light.js';

// A broad source passes through a tilted optical wedge. Each fan
// starts at a different virtual apex. Use direction cosines so a
// rotating fan never crosses an angular wrap or a common pinhole.
export const CONIC_PRISM = PROJECTED_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.47,1.013);
    vec2 m=lampOrbit(u_seed.y+0.49,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.171,-t,travel);
    vec2 p=gelPoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    p.x*=1.0+0.713*(1.0-smoothstep(0.61,1.56,aspect));
    float width=radians(u_p.x);
    vec2 apex=vec2(u_p.y+0.137*m.y,0.197+0.061*n.y);
    float phi=0.239+0.339*m.x+0.119*n.x;
    vec3 glass=gel(u_pal[1]),light=gel(u_pal[2]);
    vec3 blue=dispersed(glass,-0.939);
    vec3 sea=dispersed(light,-1.673);
    vec3 rose=dispersed(light,0.971);
    vec3 amber=dispersed(rose,1.171);
    vec3 clear=gel(u_pal[3]);
    vec3 c=blue*(0.013+0.077*spot((p+vec2(0.19,0.17)+0.259*n)*vec2(1.271,3.31)));
    float broad=brush(1.69*p+u_seed.wx+0.173*n);
    // A rougher wedge breaks up both the transmitted image and
    // the return, even when the fine grain falls below one pixel.
    float stria=brush(p*vec2(6.91,4.31)+0.417*broad+u_seed.zy-0.29*m);
    float tilt=0.019*broad+(0.031*stria+0.011*broad)*u_complexity;
    vec3 hot=vec3(0.0),edge=vec3(0.0);
    for(int i=0;i<3;i++){
      bool middle=i==1;
      float s=float(i)-1.0;
      float dir=phi+s*(0.291*width+0.71);
      vec2 a=middle?apex:vec2(-0.171*apex.x+0.129*n.x,0.049)-s*vec2(0.213,0.131);
      vec2 uvLens=turn(dir)*(p-a);
      float v=-uvLens.y+0.113*s*n.y;
      float w=0.029+max(0.0,v)*(0.093+width*0.043);
      float u=uvLens.x-tilt+0.037*s*v*v;
      float blade=u+0.19*w;
      float image=v-0.33+0.19*n.x-0.21*s*m.y;
      float lamp=bell(image*2.831);
      float face=smoothstep(-0.193,0.317,v);
      float soft=u_p.z*(0.17+0.519*(1.0-lamp)+0.379*abs(v-0.33));
      float blur=u_p.z*(0.81+0.479*max(0.0,v));
      float field=grazing(blade,soft,blur)*face;
      float core=grazing(blade,0.041+0.19*soft,0.067+soft)*face;
      float rear=grazing(-blade-w,soft,0.719*blur)*face;
      float gate=bell((v-0.439-0.17*m.x)*1.631);
      vec3 body=middle?blue:i==0?rose:glass;
      vec3 rim=middle?sea:i==0?amber:clear;
      vec3 heel=middle?glass:i==0?light:blue;
      float lateral=middle?0.769:0.471;
      c+=body*field*(0.059+0.67*lamp)*lateral;
      c+=heel*rear*(0.013+0.197*gate);
      hot+=rim*core*(0.047+0.371*lamp*lamp);
      // Colour separation increases with the distance from the
      // narrowest part of the projected wedge. Broad light wraps
      // the bevel. The sharper return almost vanishes in the shade.
      float split=0.019+w*(0.579+0.319*n.y);
      float trace=blade-split;
      float textureLight=0.793+u_complexity*(0.207*broad+0.317*stria);
      float arc=trace+0.073*u_complexity*gate+0.037*stria;
      float second=grazing(arc,0.017+0.27*soft,0.051+0.79*soft);
      hot+=mix(body,heel,0.617)*second*(0.159*u_complexity)*face*gate;
      float shine=(0.17+0.83*u_p.w)*lamp*lamp*face;
      float flare=penumbra(trace,0.379*soft+0.011);
      float reflection=penumbra(trace-0.317*split,0.179*soft+0.003);
      hot+=rim*flare*0.33*shine*textureLight;
      hot+=heel*grazing(trace+1.39*split,soft,0.047)*shine*0.271;
      edge+=mix(rim,lampColour(),0.51)*reflection*shine*0.263;
      float glint=penumbra(blade+0.047*m.y,0.191*soft+0.009);
      edge+=rim*glint*0.207*shine;
      // Only a portion of the virtual image makes it through the
      // facet on the return trip. The mask shears in lens space.
      float cut=u+0.071*face+0.177*max(0.0,v)+0.131*s*n.x;
      float fuzz=soft*0.193+0.009;
      float beam=bell((image-0.17*m.x)*2.131);
      float clip=smoothstep(-fuzz,fuzz,cut);
      c*=1.0-0.513*beam*clip*field;
      hot*=1.0-0.39*(1.0-clip)*field;
      c+=rim*beam*face*0.117*grazing(cut,fuzz,0.271);
      hot+=mix(body,rim,0.371)*shine*grazing(-cut,0.193,fuzz)*0.139;
      edge+=mix(heel,lampColour(),0.317)*penumbra(cut,fuzz)*0.231*shine;
    }
    // Faint counter-image above the cut, out of focus.
    vec2 b=turn(0.63*n.y)*(p-vec2(-0.317+0.179*m.x,0.579));
    c+=dye(blue,rose,0.39)*spot(b*vec2(1.87,4.97))*0.31;
    float grit=1.0+0.239*u_complexity*grainField(framePoint(fn),279.0);
    return projectGlint(lanternExposure(c*grit,hot,fn,1.313),edge,fn);
  }
`;

// Light spilling through a low slit. The lit ground rolls away from
// the viewer while an angled screen catches a much softer reflection.
export const HORIZON_BAND = PROJECTED_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.531,1.019);
    vec2 wind=lampOrbit(u_seed.x,t,travel);
    vec2 tilt=lampOrbit(1.17+u_seed.w,2.0*t,travel);
    vec2 p=gelPoint(fn);
    float width=u_p.y;
    // Keep the lens falloff and the horizon on the whole wall, but
    // preserve the scale of the sun, ripples and cloud texture.
    float x=framePoint(fn).x,y=fn.y-u_p.x;
    float depth=0.119*u_p.w;
    float haze=brush(vec2(x*1.69,y*4.13)+u_seed.yz+0.289*wind);
    float level=y+0.023*tilt.y+0.093*depth*(p.x+0.37*wind.y)*(p.x+0.37*wind.y);
    float source=sourceRadius();
    float lamp=source*(0.397*wind.x-0.033);
    float key=x-lamp;
    vec2 sourceGate=vec2(0.5+lamp*u_resolution.y/u_resolution.x,0.5);
    float spillX=p.x-gelPoint(sourceGate).x;
    float slit=bell(spillX/(0.831-0.331*depth));
    float lower=p.x-0.271-0.391*tilt.y;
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
    float point=bell(key*10.971/source);
    float core=penumbra(level,0.0117)*point+0.37*point*grazing(level,0.031*source,0.023);
    float pathLight=broken*ribbon*ribbon*min(2.1,shimmer)*u_p.z*source*source;
    vec3 spec=mix(sun,lampColour(),0.53)*core*0.431+sun*pathLight*0.131;
    // Shallow waves break up the far reflection. Their spacing
    // decreases toward the horizon and unresolved ripples average
    // back to the broad wash. Keep the slit straight through the turn.
    float reach=max(0.0,-path);
    float footprint=opticalPixel()/width;
    float turnUnder=1.0/(0.29+reach);
    vec2 low=vec2(11.7*x+0.531*wind.x,5.73*log(0.29+reach)-0.457*tilt.x);
    vec2 high=low*vec2(1.873,2.93)+vec2(0.731*tilt.y,0.339*wind.y);
    float lowWave=brush(low+u_seed.wx);
    float highWave=brush(high+u_seed.xy+0.413*lowWave);
    float broad=1.0-smoothstep(0.237,1.19,5.73*turnUnder*footprint);
    float fine=1.0-smoothstep(0.237,1.19,16.79*turnUnder*footprint);
    float ripple=lowWave*broad+0.27*highWave*fine;
    float pool=bell((reach-1.01)*0.891)*smoothstep(0.0,0.193,reach);
    float offset=key+0.053*ripple*u_p.z;
    float streak=bell(offset*7.31/(0.619+0.473*reach));
    float glimmer=exp2(1.73*ripple*u_p.z);
    vec3 red=dispersed(coral,0.373);
    vec3 violet=dispersed(wine,-1.37);
    c*=1.0-0.379*pool;
    c+=mix(violet,wine,slit)*pool*(0.017+0.0137*glimmer)*(0.71+0.29*u_complexity);
    glint+=red*streak*pool*(0.061+0.067*glimmer);
    spec+=sun*pool*streak*streak*smoothstep(0.13,0.79,ripple)*0.259*u_p.z;
    // Two narrow reflections inside the anamorphic lens, on either
    // side of the source. A cooler veil catches the top of the frame.
    float ray=grazing(level+0.009,0.047*width,0.167*width);
    float tint=bell((key-0.319*wind.y)*2.79);
    float flare=penumbra(level-0.079*width,0.029*width)*tint;
    glint+=duskLight*ray*(0.117+0.197*slit);
    glint+=red*0.069*flare;
    spec+=lampColour()*hot*hot*0.371*flare;
    float layer=level-width*(1.49+0.67*cloud+0.317*wisp);
    float rim=grazing(-layer,0.437*width,0.891*width);
    float portion=bell((p.x+0.331+0.17*wind.y)*1.91);
    c+=mix(violet,coral,0.39+0.319*tilt.y)*rim*portion*0.061;
    c+=dusk*spot((p-vec2(0.349,0.39)-0.117*tilt)*vec2(1.79,2.71))*0.031;
    // Long flares on an anamorphic optic have a warm primary image
    // and a much fainter purplish streak on the opposite side.
    float glare=penumbra(level-0.009,0.019+0.237*width);
    float shaft=penumbra(level+0.017,0.009+0.051*width);
    float reflected=bell((spillX-0.391+0.271*wind.y)*2.219);
    float ghost=penumbra(level+0.053,0.014+0.147*width)*reflected*0.17;
    float paper=1.0+0.127*grainField(framePoint(fn),417.0)*u_complexity;
    float ramp=bell((path-0.39-0.097*cloud)*0.81);
    c+=sun*ramp*hot*0.137;
    c+=wine*penumbra(level+0.173,0.079)*0.021*slit;
    vec2 sky=vec2(x+0.23*wind.y,level);
    float fingers=brush(sky*vec2(5.97,19.31)+u_seed.wy+0.31*tilt);
    float vapor=brush(sky*vec2(11.73,59.97)+0.31*fingers+u_seed.yx+0.17*wind);
    vapor*=1.0-smoothstep(0.32,1.32,66.0*opticalPixel());
    float clouds=smoothstep(0.0,0.19,level)*(1.0-smoothstep(0.093,0.417,level));
    c*=1.0+0.47*(fingers+0.47*vapor)*clouds*u_complexity;
    spec+=lampColour()*bell(key*17.11)*penumbra(level-0.009,0.019)*0.331;
    glint+=duskLight*glare*0.073*slit;
    glint+=violet*ghost;
    spec+=mix(sun,lampColour(),0.17)*shaft*slit*slit*0.19;
    vec3 wash=lanternExposure(c*paper,0.63*glint,fn,1.157);
    // The slit is a direct view of the source. Meter that light
    // separately and cover the reflection by the slit area, so their
    // peaks never add. Allow more headroom away from the lyric centre.
    float thin=penumbra(level-0.009,0.0097*source);
    float slitCore=penumbra(key,0.071*source)*thin;
    vec3 spark=mix(sun,vec3(1.0),0.197);
    float ceiling=0.169+0.317*smoothstep(0.171,0.319,abs(fn.y-0.5));
    vec3 direct=spark*(ceiling/luma709(spark));
    return mix(projectGlint(wash,spec*0.319,fn),direct,slitCore);
  }
`;

// Velvet draped around two sides of a photographic flag. Near velvet
// absorbs all but the grazing source. Farther layers have broad halation.
export const VELVET_VIGNETTE = PROJECTED_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.453,1.047);
    vec2 m=lampOrbit(u_seed.y+1.417,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.79,3.0*t+returnPhase(t),travel);
    vec2 p=(fn-0.5)*vec2(1.171,1.0);
    float depth=u_p.x;
    float pitch=1.0/u_p.y;
    float nap=brush(p*vec2(2.31,3.91)*pitch+u_seed.yx+0.371*m);
    float fold=brush(p*vec2(4.27,1.171)*pitch+u_seed.zw-0.231*n);
    vec2 move=vec2(0.129*m.x+0.069*n.y,0.103*m.y-0.073*n.x);
    vec2 velvet=p+vec2(fold,nap)*vec2(0.043,0.027)*u_complexity;
    // The pile stays fixed to the cloth. Only the grazing angle changes
    // as light moves across it. Suppress fine fibres below pixel size.
    float aspect=u_resolution.x/u_resolution.y;
    vec2 bias=turn(-0.839)*((fn-0.5)*vec2(aspect,1.0));
    float seam=brush(bias*vec2(2.73,1.09)+u_seed.xy);
    float face=brush(bias*vec2(3.7,0.57)+u_seed.wx);
    vec2 cloth=bias+vec2(0.083*seam+0.041*face,0.073*seam*seam);
    float plush=grainField(cloth*vec2(0.97,0.19),193.31);
    float fuzz=grainField(cloth,473.0);
    float tooth=1.0+(0.29*plush+0.53*fuzz)*u_complexity;
    // A corner against a soft strip light, and the return from a
    // second, rounder fold beyond the opposite side of the frame.
    vec2 farField=turn(-0.831+0.193*n.x)*(velvet+vec2(0.519,0.319)+move);
    vec2 nearField=turn(-0.271+0.109*m.x)*(velvet-vec2(0.317,0.571)+move.yx*0.919);
    float farEdge=farField.x+0.91*farField.y*farField.y+0.035*nap;
    float drape=0.071*cos(4.31*nearField.x+0.41*m.y)+0.027*seam;
    float nearEdge=nearField.y-0.31*nearField.x+0.179*nearField.x*nearField.x+drape;
    float r=length(p-0.073*m);
    float edgeZone=smoothstep(0.133,0.541,r);
    float cut=1.0-depth*(0.817-0.623*edgeZone);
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
    c+=mix(plum,berry,0.47+0.29*nap)*plane*(0.079+0.873*cool)*(1.0+0.71*u_p.z);
    c+=wine*edge*(0.021+0.317*warm)*(1.0-0.57*u_p.z);
    c+=plum*spot((p-vec2(0.43,-0.36)-0.071*n)*vec2(3.219,1.771))*0.187;
    float sheen=bell((nearEdge+0.097+0.039*fold)/(0.113*size));
    float lip=bell((farEdge-0.071-0.031*nap)/(0.089*size));
    float relief=0.091+0.717*cloud*cloud;
    vec3 light=gel(u_pal[3])*sheen*relief*cool+wine*lip*warm*0.603;
    // Soft return light lifts the outside of each pleat while the
    // incoming fold cuts the same spill off the cloth below it.
    float crease=farEdge-0.037-0.113*farField.y;
    float roll=nearEdge+0.113*size-0.073*nearField.x;
    float pocket=grazing(crease+0.109*size,0.067*size,0.153*size);
    float shoulder=grazing(roll-0.097*size,0.079*size,0.139*size);
    c*=exp2(1.279*nap+0.17*seam-1.537*pocket-1.311*shoulder);
    vec3 pool=mix(wine,plum,0.217);
    float west=(1.0-0.79*u_p.z)*bell(3.91*(farField.y+0.173*m.y));
    float east=(1.0+0.813*u_p.z)*bell(3.13*(nearField.x-0.211*n.y));
    float flare=0.143+0.709*edgeZone;
    c+=pool*grazing(crease,0.091*size,0.257*size)*0.211*west;
    c+=berry*grazing(roll,0.109*size,0.237*size)*0.627*east;
    float rim=grazing(crease,0.035*size,0.129*size)*west;
    float halo=grazing(roll,0.099*size,0.037*size)*east;
    light+=0.419*rim*wine+0.571*halo*ruby;
    // The rim turns away from the key, through shadow and into a
    // second, broad reflection. Pull the darkest fold towards the hem.
    float hem=crease+size*(0.151+0.053*seam+0.043*m.x+0.063*farField.y);
    float back=grazing(hem,0.113*size,0.063*size);
    float lipShade=grazing(crease-0.217*size,0.079*size,0.171*size);
    float border=smoothstep(-0.031,0.043,crease);
    float gather=roll-0.123*size+0.073*nearField.x+0.017*face;
    float shadow=grazing(gather,0.063*size,0.133*size);
    float high=penumbra(gather+0.053*size,0.039*size);
    float deep=0.731*back+0.513*lipShade+0.517*shadow;
    float glint=0.089*high*east+0.031*west*border;
    float thread=1.0+u_complexity*(0.151*face+0.173*seam);
    c*=tooth*thread*exp2(-1.831*deep)*0.919;
    light=light*exp2(-1.531*deep)+ruby*glint;
    vec3 edgeLight=mix(wine,lampColour(),0.307)*west*penumbra(crease,0.011*size);
    edgeLight+=mix(ruby,plum,0.47)*east*penumbra(roll-0.007*size,0.017*size);
    vec3 wash=lanternExposure(c*cut,light*flare*tooth*(0.513+0.517*u_p.w),fn,1.139);
    return projectGlint(wash,edgeLight*tooth*flare*0.497,fn);
  }
`;

// Light reflected in a fan of ribbons. Each band's reflection narrows
// as the next one rolls past it. Its own underside receives the spill.
export const CHROMATIC_WAVE = PROJECTED_LIGHT + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.617,1.043);
    vec2 m=lampOrbit(u_seed.x,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.119,returnPhase(t),travel);
    vec2 p=turn(radians(u_p.z))*gelPoint(fn);
    float x=p.x;
    float brushwork=brush(p*vec2(1.371,2.47)+u_seed.xw+0.191*n);
    float bend=4.13*x+0.77*m.x+0.13*brushwork;
    float opening=3.11*x+0.51*n.y;
    float curve=cos(bend),dCurve=-4.13*sin(bend);
    float fan=0.597+0.279*cos(opening),dFan=-0.279*3.11*sin(opening);
    vec3 base=dispersed(u_pal[1],-1.17);
    vec3 low=gel(u_pal[1]),high=gel(u_pal[2]),fire=gel(u_pal[3]);
    vec3 c=base*(0.017+0.143*spot(2.7*p+0.317*m));
    vec3 hot=vec3(0);
    vec3 edgeLight=vec3(0.0);
    float width=0.579/(u_p.x+0.617);
    for(int i=0;i<8;i++){
      float k=float(i);
      if(k+0.5>u_p.x)break;
      float row=(k+0.5)/u_p.x;
      float z=(row-0.5)*1.313;
      float phase=x*(4.71-0.87*z)+0.913*m.x+z*2.139+0.173*brushwork;
      float roll=phase+0.47*curve+0.19*n.y;
      float lip=sin(roll);
      float lift=u_p.y*(1.73*lip+0.571*curve)+0.081*m.y;
      float face=p.y-lift-z*fan;
      // Measure perpendicular to the broad curve when filtering fine
      // highlights. The slight surface roughness does not steer the filter.
      float dLip=cos(roll)*(4.71-0.87*z+0.47*dCurve);
      float dLift=u_p.y*(1.73*dLip+0.571*dCurve)+z*dFan;
      float normalScale=inversesqrt(1.0+dLift*dLift);
      float turnIn=0.5+0.49*cos(2.71*x+1.937*k-0.31*n.x);
      float glint=bell((x+0.317-0.127*k+0.413*m.x)*3.41);
      float field=grazing(face,width*0.319,width*(1.217+0.731*turnIn));
      float narrow=penumbra((face+width*0.031)*normalScale,width*(0.073+0.153*turnIn)*normalScale);
      vec3 front=mix(low,high,smoothstep(0.033,0.913,row+0.191*lip));
      vec3 back=mix(base,low,turnIn);
      float down=0.479+0.629*turnIn;
      // A polished edge casts a shadow onto the next band. A wider
      // glint tracks its approach on the inside of the bend.
      float radius=width*(0.061+0.091*turnIn);
      float seam=face-0.11*radius;
      float shade=grazing((seam-0.97*radius)*normalScale,1.31*radius*normalScale,0.61*width*normalScale);
      float shine=grazing((seam)*normalScale,0.717*radius*normalScale,0.371*width*normalScale);
      float visible=1.0-smoothstep(0.42,1.66,187.0*opticalPixel()/normalScale);
      float frost=0.28431*visible*brush(vec2(p.x,face)*187.0+u_seed.xw)*u_complexity;
      c*=1.0-0.391*shade;
      hot*=1.0-0.87*shade;
      edgeLight*=1.0-0.913*shade;
      c=mix(c,back*0.039,0.717*grazing(-face,width*0.33,width*0.971));
      c+=front*field*down*(0.131+0.191*turnIn+0.137*glint);
      hot+=mix(front,fire,0.713*turnIn)*narrow*down*(0.043+0.439*glint);
      // Fine colour on the opposite edge comes from the return path
      // through the sheet. A denser band hides most of this second image.
      float bevel=penumbra((seam-0.83*radius)*normalScale,0.41*radius*normalScale);
      float foil=grazing(seam+2.13*radius,0.473*width,0.147*width);
      c+=mix(back,front,0.463)*foil*(0.037+0.091*(1.0-turnIn))*down;
      hot+=mix(fire,low,0.31)*bevel*glint*turnIn*0.071;
      float slope=bell((x-0.59+0.27*z+0.31*n.y)*3.19);
      float split=0.637*glint+0.371*slope;
      hot+=mix(front,fire,turnIn)*shine*(0.063+0.321*split)*down;
      vec3 edge=mix(front,lampColour(),0.19+0.441*turnIn);
      float highlight=penumbra((seam+0.379*radius)*normalScale,radius*0.231*normalScale);
      edgeLight+=edge*highlight*(0.037+0.961*split*split)*(1.0+frost);
      float peak=penumbra((face+width*(0.133+0.217*turnIn))*normalScale,width*0.047*normalScale);
      hot+=mix(front,lampColour(),0.67)*glint*glint*peak*turnIn*0.39;
      float ray=bell((face+width*(0.319+0.173*curve))/(width*0.13));
      hot+=fire*ray*glint*glint*down*0.137*u_complexity;
    }
    vec3 printLight=lanternExposure(c*(0.211+0.831*u_p.w),hot*u_p.w,fn,1.133);
    return projectGlint(printLight,edgeLight*u_p.w,fn);
  }
`;
