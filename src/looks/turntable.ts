// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A lathe-cut surface. The hairlines have a finite physical width
// and disappear together as a group below the preview's resolution.
const TURNTABLE = SPECTRAL_LIGHT + glsl`
  float turning(float r,float density,float metric) {
    float footprint=opticalPixel()*density*metric;
    float visible=1.0-smoothstep(0.173,0.447,footprint);
    return visible*cos(TAU*r*density);
  }
  float onPlate(float d,float width) {
    float px=0.79*opticalPixel();
    return 1.0-smoothstep(width-px,width+px,abs(d));
  }
  float engraved(float scale,float pitch,float width) {
    // Angular pitch in frame heights. Integrate fine lines toward
    // average coverage when their spacing is subpixel.
    float offset=(fract(scale+0.5)-0.5)*pitch;
    float coverage=penumbra(offset,width);
    float mean=min(1.0,1.77245*width/pitch);
    return mix(coverage,mean,smoothstep(0.23,0.67,opticalPixel()/pitch));
  }
  float orbitAngle(vec2 q){
    return dot(q,q)>1e-10 ? atan(q.y,q.x) : 0.0;
  }
`;

// A set of independently rotating dials below a knurled lens mount.
// Use the bore to register the scale. Its outer edge and screws stay
// anchored to the housing when the inner graduations turn.
export const KINETIC_RINGS = TURNTABLE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.419,1.051);
    vec2 m=lampOrbit(u_seed.x+0.319,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.717,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.537,1.357,aspect);
    float stage=max(0.0,aspect-1.79);
    vec2 p=framePoint(fn);
    vec2 q=p-vec2(-0.369*aspect,-0.391-0.023*tall);
    q=turn(-0.191)*q;
    float size=(1.0+0.373*tall)/(1.0+0.207*stage);
    // Keep the bezel in frame as the number of dials increases.
    size*=1.0+0.073*max(u_p.x-4.0,0.0);
    vec2 plane=size*vec2(max(0.49,0.779-0.031*stage),1.141);
    q*=plane;
    float r=length(q);
    vec2 dir=q/max(0.001,r);
    float angle=orbitAngle(q);
    float metric=max(0.19,length(dir*plane));
    float pitch=0.171-0.016*(u_p.x-3.0);
    float gap=0.179+pitch*(u_p.x-1.0);
    float end=gap+0.059;
    float px=opticalPixel()*max(plane.x,plane.y);
    float knurl=0.197;
    vec3 jade=gel(u_pal[1]),magenta=gel(u_pal[2]);
    vec3 bronze=gel(u_pal[3]),white=lampColour();
    vec3 ground=dispersed(u_pal[1],0.391);
    float wash=bell((p.y+0.111*p.x-0.317*m.x-0.171)/0.219);
    float top=spot((fn-vec2(0.901+0.109*n.y,1.041))*vec2(4.1,4.7));
    float wing=bell((fn.y-0.391*fn.x+0.193-0.171*m.y)/0.219);
    float span=length((fn-vec2(0.923+0.19*n.x,0.171*m.y))*vec2(min(2.13,aspect),1.0));
    float bounce=bell((span-0.27-0.039*n.y)/0.171);
    float sleeve=spot((fn-vec2(0.87,0.19))*vec2(1.91,4.91));
    vec3 c=ground*(0.011+0.039*wash)+magenta*(0.147*top+0.043*wing);
    c+=magenta*bounce*(0.013+0.039*wash)+bronze*0.049*sleeve;
    c*=1.0+0.17*grainField(p,4.93)+0.039*grainField(p,337.41);
    float shaft=sin(angle-0.711-0.53*n.x);
    float key=bell(shaft/0.261);
    float flash=bell((shaft+0.13)/0.091);
    float score=turning(r,243.0,metric)+0.431*turning(r,397.0,metric);
    float sanding=1.0+(0.107+0.139*u_complexity)*score+0.293*grainField(p,391.7);
    float plate=1.0-smoothstep(end-px,end+px,r);
    float fall=smoothstep(0.031,0.139,r);
    c*=1.0-0.813*bell((r-end-knurl+0.019)/0.127);
    vec3 disc=ground*(0.011+0.139*key+0.059*flash)*fall;
    disc+=jade*bell((r-0.071)/0.149)*(0.041+0.131*wash);
    disc+=magenta*(0.019+0.083*wing)*bell((r-end+0.131)/0.171);
    c=mix(c,disc*sanding,plate);
    vec3 lamp=vec3(0);
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float z=(k+0.5)/u_p.x;
      float radius=0.179+pitch*k;
      float d=(r-radius)/metric;
      if(abs(d)>0.41)continue;
      float phase=angle+1.137*k+0.309*m.y+0.271*sin(k*2.37)*n.x;
      float light=bell(sin(phase-0.81)*2.731);
      float open=0.5+0.5*cos(2.0*phase+0.231*n.x);
      float edge=smoothstep(0.21,0.531,open);
      float off=0.107+0.671*edge+0.441*key;
      // Cut the metal to constant thickness in the tilted dial plane.
      // Leave space for the engraved scale between adjacent tracks.
      float stock=pitch/0.155;
      float width=u_p.y*(1.17+0.227*z)*stock/metric;
      vec3 coat=dye(jade,magenta,0.21+0.591*z+0.211*cos(2.191*k+0.73*m.x));
      float relief=penumbra(d+0.31*width,0.571*width);
      float lip=grazing(d-0.523*width,0.317*width,0.119*width);
      float crown=penumbra(d+0.871*width,0.131*width);
      float trench=width+0.0071*stock/metric;
      float shadow=1.0-0.817*penumbra(d-width*1.151,0.019);
      float inlay=penumbra(abs(d)-trench,0.00193);
      float edgeLight=0.19+0.671*key+0.617*flash;
      float pocket=1.0-0.739*onPlate(d,trench+0.0047);
      c*=shadow*pocket;
      c+=bronze*inlay*edgeLight*0.713;
      vec3 dark=mix(coat,bronze,0.317);
      float roll=penumbra(d+trench+0.073*pitch,0.231*pitch);
      c+=dark*roll*sanding*(0.017+0.073*key);
      vec3 face=coat*(0.019+0.183*relief+0.217*lip)*off;
      float sheen=bell((sin(phase+angle+0.29*n.y)-0.119)/0.173);
      face+=coat*sheen*(0.17+0.413*lip)*open;
      c=mix(c,face*sanding,onPlate(d,width));
      lamp+=mix(coat,white,0.163+0.421*light)*off*(lip*(0.21+0.713*light)+0.17*crown);
      // Keep every division integral around the complete turn.
      float major=7.0+floor(3.0*k+14.0*u_p.z);
      float drive=i%2==0?1.0:-1.0;
      float clock=angle+1.137*k+drive*0.213*m.y+0.117*sin(k*2.37)*n.x;
      float sector=clock*major/TAU;
      float tangent=max(0.191,length(vec2(-dir.y,dir.x)*plane));
      float steps=TAU*radius/(major*tangent);
      float mark=engraved(sector,steps,0.00217);
      float number=3.0+floor(3.0*u_complexity);
      float ticks=engraved(sector*number,steps/number,0.00103);
      float guide=min(i==0?0.074:0.11,pitch*(0.479+0.061*u_p.z));
      float majorLength=min(0.251*guide,stock*(0.013+0.007*u_p.z));
      float longCut=onPlate((r-radius+guide*0.897)/metric,majorLength/metric);
      float shortCut=onPlate((r-radius+guide)/metric,0.491*majorLength/metric);
      float etch=max(mark*longCut,ticks*shortCut*(0.37+0.49*u_complexity));
      float well=penumbra((r-radius+1.193*guide)/metric,0.00317);
      c*=1.0-0.87*well;
      c*=1.0-0.713*etch;
      float slit=bell((cos(phase)-0.971)/0.139);
      vec3 gold=mix(bronze,white,0.63*light);
      c+=gold*etch*(0.197+0.817*key+0.273*light)*sanding;
      float backing=penumbra((r-radius+1.213*guide)/metric,0.00147);
      c+=coat*backing*u_complexity*(0.069+0.347*open);
      lamp+=gold*(0.431+0.61*edge)*light*crown*u_complexity;
      lamp+=gold*(0.197+0.891*u_p.w)*slit*(lip+0.411*etch+0.213*relief);
      lamp+=coat*bell(d/0.053)*edge*(0.037+0.091*light);
      lamp+=white*inlay*sheen*light*(0.11+1.031*u_p.w);
      lamp+=coat*penumbra(d-0.71*width,0.00131)*edgeLight*slit*u_p.w;
    }
    // Show the depth of the recess behind the central pivot.
    float hub=1.0-smoothstep(0.079-px,0.079+px,r);
    float polish=bell((r-0.063)/0.0073);
    float jewel=spot((q-vec2(0.021*m.x,0.041))*vec2(21.3,39.1));
    float lens=spot((q-vec2(-0.019*n.x,-0.043))*vec2(23.9,51.91));
    vec3 boss=jade*(0.013+0.173*jewel)+magenta*(0.013+0.213*lens);
    boss+=bronze*polish*(0.027+0.537*flash+0.31*key)*sanding;
    float stone=1.0-smoothstep(0.059-px,0.059+px,r);
    float seat=penumbra(r-0.071,0.0017);
    float strip=spot((q-vec2(0.023*m.x,0.039-0.007*n.y))*vec2(31.713,173.719));
    float spec=spot((q-vec2(0.019*n.y+0.02,0.031))*vec2(139.713,191.93));
    float caustic=penumbra(r-0.049,0.00371)*smoothstep(0.591,0.931,-dir.y-0.17*m.y);
    c*=1.0-0.733*bell((r-0.079)/0.0063);
    c=mix(c,boss+bronze*seat*(0.093+0.27*key),hub);
    lamp*=1.0-hub;
    lamp+=white*stone*(jewel*0.137+0.347*strip+spec*0.913);
    lamp+=magenta*caustic*0.497;
    // The mount has a different radius on instruments with more rings.
    // Keep the reference scale in the same rigid frame as the screws.
    float u=(r-end)/knurl;
    if(u>-0.11 && u<1.13){
      vec2 dims=vec2(textureSize(u_material,0));
      vec2 axis=turn(0.413)*dir;
      float lensRadius=0.617+0.379*u;
      vec2 at=(vec2(619.0,618.0)+axis*lensRadius*vec2(596.0,-604.0))/dims;
      float lod=log2(max(1.0,px*604.0*0.379/knurl));
      vec3 stock=textureLod(u_material,at,lod).rgb;
      float figure=luma709(stock);
      float glare=bell((shaft+0.17)/0.21);
      float band=0.5+0.5*cos(2.0*angle+0.513*n.y);
      float physical=0.329+0.751*band+1.17*glare+0.31*wash;
      vec3 metal=mix(bronze,white,0.63)*figure*(0.239+physical*figure);
      metal+=mix(magenta,jade,0.23+0.53*band)*figure*0.117;
      float housing=smoothstep(-px,px,r-end)*(1.0-smoothstep(-px,px,r-end-knurl));
      c=mix(c,metal,housing);
      lamp+=white*housing*glare*figure*figure*0.571;
    }
    float border=penumbra((r-end)/metric,0.0027);
    lamp+=jade*border*(0.117+0.31*key);
    c+=magenta*bell((p.y+0.271*p.x+0.131*n.x-0.561)/0.083)*0.059;
    float space=length((fn-0.5)*vec2(1.371,1.713));
    float shade=0.417+0.613*smoothstep(0.137,0.69,space);
    return negativeLight(c*shade,lamp*shade,fn);
  }
`;

// Sections of lacquer and chased metal on an engine-turned backing.
// Cut the lip and the raised centre from a common contour so the
// seams and the end faces meet, even on a foreshortened track.
export const CONCENTRIC_ARC_ARRAY = TURNTABLE + glsl`
  float cutArc(vec2 edge,float bevel) {
    vec2 p=edge+bevel;
    return min(max(p.x,p.y),0.0)+length(max(p,0.0))-bevel;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.311,1.063);
    vec2 m=lampOrbit(u_seed.x-0.109,t,travel);
    vec2 n=lampOrbit(u_seed.z+0.137,-t,travel);
    float ar=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.491,1.497,ar);
    float stage=max(ar-1.819,0.0);
    vec2 p=framePoint(fn);
    vec2 pivot=vec2((0.361-0.137*portrait)*ar,-0.423-0.17*portrait);
    vec2 scale=vec2(0.731/(1.0+0.431*stage),0.847)*(1.0+0.171*portrait);
    vec2 q=(p-pivot)*scale;
    float r=length(q),a=orbitAngle(q);
    vec2 dir=vec2(cos(a),sin(a));
    vec2 tangent=vec2(-dir.y,dir.x);
    float radial=length(scale*dir);
    float axial=length(scale*tangent);
    float px=opticalPixel();
    float pitch=0.837/(u_p.x-1.0);
    vec3 indigo=gel(u_pal[1]),accent=gel(u_pal[2]),leaf=gel(u_pal[3]);
    // A coloured final stop supplies the leaf. A nearly white one
    // instead lights the metal cut from the middle colour.
    float chroma=peak3(abs(leaf-vec3(luma709(leaf))));
    float tint=smoothstep(0.191,0.431,chroma);
    vec3 brass=dye(accent,leaf,0.031+0.939*tint);
    vec3 pale=lampColour(),violet=dispersed(u_pal[1],-0.471);
    vec3 copper=dispersed(brass,0.217);
    float grain=grainField(p,417.0)+0.31*grainField(p,181.0);
    // Keep the planished surface fixed under the sweeping key.
    vec2 size=vec2(textureSize(u_material,0));
    // The same hammer must leave the same size dents across the
    // full stage. Overlap sheets only within the unlit metal stock.
    vec2 sheet=p*vec2(size.y/size.x,-1.0)*0.917;
    float column=floor(sheet.x/0.873+0.5);
    vec2 sampleAt=vec2(0.5+sheet.x-0.873*column,0.5+sheet.y);
    float lod=log2(max(1.0,px*0.917*size.y));
    vec3 metal=textureLod(u_material,sampleAt,lod).rgb;
    float pits=luma709(metal-textureLod(u_material,sampleAt,max(4.71,lod)).rgb);
    float side=sampleAt.x-0.5;
    if(abs(side)>0.381){
      vec2 next=sampleAt-vec2(0.873*sign(side),0.0);
      vec3 other=textureLod(u_material,next,lod).rgb;
      float relief=luma709(other-textureLod(u_material,next,max(4.71,lod)).rgb);
      pits=mix(pits,relief,smoothstep(0.381,0.492,abs(side)));
    }
    float tool=clamp(0.97+3.317*pits+0.11*grain,0.193,1.691);
    float hair=turning(r,273.0,radial)+0.391*turning(r,613.1,radial);
    float burnish=1.0+0.113*grain+0.073*hair;
    float line=(p.y-0.591*p.x+0.317*m.x)/(1.0+0.23*stage);
    float rim=bell((line-0.197)/0.207);
    float softbox=bell((line-0.31)/0.053);
    float depth=smoothstep(0.031,0.151,r);
    float skylight=spot((fn-vec2(0.17+0.119*m.y,1.019))*vec2(3.73,4.91));
    float reflected=spot((fn-vec2(0.89-0.13*n.x,-0.079))*vec2(5.31,3.97));
    vec3 ground=dye(indigo,brass,0.137+0.417*skylight+0.23*reflected);
    vec3 c=ground*(0.011+0.023*rim+0.113*skylight+0.073*reflected)*tool;
    c+=brass*(0.003+0.053*skylight+0.043*reflected)*tool;
    vec3 shine=vec3(0);
    float hitAngle=2.39+0.37*m.y+0.391*n.x;
    for(int i=0;i<9;i++){
      float k=float(i);
      if(k>=u_p.x) break;
      float twist=sin(k*2.719+0.473);
      float radius=0.179+(k+0.083*twist)*pitch;
      float hand=i%2==0?1.0:-1.0;
      float width=min(0.369*pitch/scale.y,(0.013+2.749*u_p.y)*(0.983+0.393*twist));
      float d=(r-radius)/radial;
      if(abs(d)>width+0.217)continue;
      float alpha=2.197+0.37*twist+hand*(0.693+0.279*m.y)+0.139*n.x;
      float sweep=0.627+1.313*u_p.w+0.147*twist;
      float delta=orbitAngle(vec2(cos(a-alpha),sin(a-alpha)));
      float end=(abs(delta)-sweep)*radius/axial;
      vec2 edge=vec2(abs(d)-width,end);
      float bevel=0.243*width;
      float cut=cutArc(edge,bevel);
      float cover=1.0-smoothstep(-px,px,cut);
      vec2 light=vec2(0.37*m.x-0.49,0.87);
      vec2 slide=vec2(dot(dir*scale,light)/radial,dot(tangent*scale,light)/axial);
      // The inside wall is visible below the plate. Project its top
      // edge onto the backing independently from the contact shadow.
      vec2 drop=0.219*width*slide;
      vec2 shadowEdge=vec2(abs(d+drop.x)-width,abs(delta*radius/axial+drop.y)-sweep*radius/axial);
      float bottom=cutArc(shadowEdge,bevel);
      float wall=1.0-smoothstep(-px,px,bottom);
      float contact=bell(max(0.0,bottom)/(0.005+0.17*width));
      float pool=bell(max(0.0,bottom)/(0.031+0.37*width));
      float key=a-hitAngle+0.21*twist;
      float lamp=bell(sin(key)/0.317);
      float bar=bell((sin(key)-0.171)/0.071);
      float stripe=bell((line+0.091*twist-0.317*n.y)/0.273);
      float sheen=0.019+0.37*lamp+0.231*rim+0.137*stripe;
      float slot=penumbra(abs(d)-width-0.009,0.00173);
      c*=1.0-(0.13+0.291*lamp)*slot;
      c+=brass*slot*(0.023+0.091*rim);
      c*=1.0-0.93*contact;
      c*=1.0-0.671*pool;
      bool isGold=i==0||i%3==1;
      vec3 paint=isGold?dye(brass,copper,0.17+0.47*stripe):dye(indigo,violet,0.5+0.41*twist);
      vec3 trim=mix(brass,pale,0.117+0.397*lamp);
      float flank=0.5+0.5*clamp(d/width,-1.0,1.0);
      float wallLight=0.17+0.51*flank+0.317*stripe;
      vec3 stock=paint*(0.013+0.049*wallLight*lamp)+trim*0.021*wallLight;
      c=mix(c,stock*burnish,wall);
      float base=penumbra(bottom+0.047*width,0.00137);
      c+=trim*base*(0.041+0.117*lamp)*wallLight;
      float arris=penumbra(cut+0.057*width,0.033*width);
      float inset=cut+0.179*width;
      float face=1.0-smoothstep(-px,px,inset);
      float ring=penumbra(inset,0.027*width);
      float channel=penumbra(inset-0.079*width,0.059*width);
      float back=bell((d+0.71*width)/(0.119*width+px));
      float reed=bell((d-0.31*width)/(0.619*width+px));
      float edgeLight=0.19+0.417*flank+0.371*stripe;
      float lightBox=0.031+0.647*lamp+0.79*bar+0.237*stripe+0.397*softbox;
      vec3 frame=paint*(0.041+0.137*lamp)+trim*(0.117+0.471*lightBox)*edgeLight;
      frame*=1.0-0.931*channel;
      float window=bell((sin(key)-0.137*flank+0.413*twist)/0.103);
      vec3 panel=paint*(0.041+0.483*sheen)*(0.291+0.771*reed+0.41*back);
      panel+=mix(accent,paint,0.39)*0.139*window*tint;
      vec3 lacquer=mix(paint,pale,0.317+0.313*bar);
      float sweepLight=penumbra(d-(0.31+0.217*twist)*width,0.179*width);
      panel+=lacquer*(0.039+0.191*sweepLight+0.113*reed)*lightBox;
      float echo=penumbra(inset+0.087*width,0.017*width);
      float etch=penumbra(inset+0.137*width,0.019*width);
      float lineLight=0.147+0.41*lamp+0.49*bar;
      panel*=1.0-0.81*etch;
      panel+=trim*echo*lineLight*(0.073+0.471*u_complexity);
      panel*=isGold?mix(tool,burnish,0.21):burnish;
      float cap=penumbra(end+0.087*width,0.103*width)*cover*(1.0-0.917*face);
      vec3 surface=mix(frame*burnish,panel,face);
      surface+=trim*cap*u_p.z*(0.031+0.491*lightBox);
      c=mix(c,surface,cover);
      shine*=1.0-cover;
      vec3 gold=mix(trim,pale,0.37*bar);
      shine+=gold*(1.73*arris*edgeLight+0.397*ring)*lightBox*burnish;
      float glint=penumbra(d+width*(0.53+0.171*twist),0.047*width);
      shine+=lacquer*(0.137+0.613*bar)*face*sweepLight*sheen;
      shine+=pale*face*(glint+0.173*reed)*window*0.39;
      shine+=trim*cap*u_p.z*wallLight*(0.11+1.117*bar+0.417*lamp);
    }
    float raking=length((fn-0.5)*vec2(1.117,1.837));
    float twilight=0.371+0.631*smoothstep(0.217,0.703,raking);
    return negativeLight(c*twilight,shine*twilight*depth,fn);
  }
`;
