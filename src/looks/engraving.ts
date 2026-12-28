// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Register colour and relief to the same piece of material. A small
// second source can lift the reverse side of a fold independently.
const ENGRAVING = SPECTRAL_LIGHT + glsl`
  float fibreTooth(vec2 p){
    return 1.0+0.149*grainField(p,357.0)+0.077*grainField(p,131.0);
  }
  float yarn(float y,float count){
    float fade=1.0-smoothstep(0.171,0.579,opticalPixel()*count);
    return fade*cos(TAU*y*count);
  }
  float cuttingEdge(float d){
    float aa=0.91*opticalPixel();
    return smoothstep(-aa,aa,d);
  }
`;

// Ribbed shot silk with double piping. The width seen by the lens,
// normals of the rolled surface and woven border are all functions
// of the same twist. Keep the threads on the material as it turns.
export const HARMONIC_BANDS = ENGRAVING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.327,1.041);
    vec2 m=lampOrbit(u_seed.z+0.331,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.93,-t,travel);
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.53,1.39,aspect);
    float stage=max(0.0,aspect-1.97);
    float zoom=(1.0+0.67*tall)/(1.0+0.19*stage);
    float px=opticalPixel();
    vec3 green=gel(u_pal[1]),violet=gel(u_pal[2]);
    vec3 cobalt=dispersed(u_pal[1],0.917),ice=lampColour();
    vec3 cord=gel(u_pal[3]);
    float pool=spot((p-vec2(-0.537+0.39*m.y-0.37*stage,0.517))*vec2(2.117/(1.0+0.313*stage),6.79));
    float low=spot((p-vec2(0.43+0.47*n.x+0.29*stage,-0.517))*vec2(2.13/(1.0+0.61*stage),4.7));
    float horizon=bell((p.y+0.11*p.x+0.11*m.x-0.17)/0.27);
    vec3 c=cobalt*(0.011+0.173*pool+0.023*horizon)+violet*(0.011+0.193*low);
    vec3 lamp=vec3(0);
    float zone=length((fn-0.5)*vec2(1.43,1.791));
    float fringe=0.291+0.79*smoothstep(0.11,0.731,zone);
    vec3 key=normalize(vec3(-0.71+0.49*n.x,0.871,0.741));
    vec3 box=normalize(vec3(0.417*m.x-0.27,0.63*n.y+0.131,1.0));
    vec3 fill=normalize(vec3(0.269+0.237*m.x,-0.317+0.391*m.y,0.731));
    float texel=float(textureSize(u_material,0).y);
    for(int i=0;i<5;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float f=k/(u_p.x-1.0);
      float x=p.x*zoom+0.39-0.71*f;
      float swing=0.391*k+0.813*m.y+0.319*n.x;
      float second=1.913*x-1.37*n.y;
      float wave=2.17*x-0.913*n.y;
      float phase=3.717*x+swing+0.237*cos(wave);
      float broad=sin(phase)+0.411*sin(second);
      float pitch=0.097+0.053*sin(2.31*f+0.37);
      float y=0.541*(f-0.5)+pitch*x+u_p.y*broad;
      float dy=zoom*(pitch+u_p.y*((3.717-0.514*sin(wave))*cos(phase)+0.786*cos(second)));
      float z=0.173*(f-0.5)+0.039*cos(phase);
      float dz=-0.039*zoom*sin(phase)*(3.717-0.514*sin(wave));
      float roll=2.271*x-0.531*m.x+2.873*f;
      float flare=4.31*x+0.317*n.x+0.271*m.y+0.43*k;
      float turnAt=0.173+0.391*cos(roll)+u_p.z*(1.081*sin(flare)+0.357*cos(roll));
      float twist=zoom*(-2.271*(0.391+u_p.z*0.357)*sin(roll)+4.659*u_p.z*cos(flare));
      float co=cos(turnAt),si=sin(turnAt);
      float width=(0.123+0.029*cos(k*1.717+0.39))*(1.0-0.079*(u_p.x-3.0));
      float projection=sqrt(0.0017+co*co);
      float h=width*projection;
      float distance=p.y-y;
      float bound=abs(distance)-h;
      if(bound>0.319)continue;
      float across=clamp(distance/h,-1.0,1.0);
      // As a turn passes edge-on the underside trades places with
      // the face. Reconstruct the signed material coordinate before
      // evaluating either tangent or looking up the piping.
      float axis=across*co/projection;
      float slope=dy-width*axis*si*twist;
      float span=length(vec2(1.0,slope));
      float blur=0.0023*(1.0-f)*(1.0-f);
      float pixel=0.91*px+blur;
      float edge=bound/span;
      float drop=(0.019+0.013*f)*(0.739+0.31*dy);
      float fall=(abs(distance+drop)-h)/span;
      float contact=bell(max(0.0,fall)/(0.021+0.071*abs(z)));
      float shadow=1.0-0.739*contact;
      float mask=1.0-smoothstep(-pixel,pixel,edge);
      c*=shadow;
      lamp*=shadow;
      if(edge>3.0*pixel)continue;
      // A slight transverse camber, more pronounced at the hem.
      float flute=cos(7.47*axis+0.71*sin(roll));
      float crown=0.171*axis+0.139*sin(3.91*axis-0.831*roll);
      crown+=u_complexity*0.113*flute;
      float face=co+si*crown;
      vec3 normal=normalize(vec3(dy*si-dz*co-axis*width*twist,-si+co*crown,face));
      vec3 warp=normalize(vec3(1.0,slope,dz+axis*width*co*twist));
      // A thin filament scatters light on both sides. As the strip
      // turns through edge-on these lobes meet without a normal flip.
      float cosine=dot(normal,key);
      float direct=sqrt(cosine*cosine+0.041);
      float sheen=bell(dot(box,warp)*2.93)*pow(abs(dot(normal,box)),7.93);
      float ribbon=bell((dot(fill,warp)-0.219*axis)*3.791)*pow(abs(dot(normal,fill)),19.73);
      float highlight=bell((dot(box,warp)+0.109*sin(3.19*axis))*6.31);
      float glint=bell((abs(dot(normal,fill))-0.67)*11.7);
      float sideGlow=0.13+0.93*bell(dot(key,warp)*3.73);
      float rim=bell((abs(across)-0.81)/0.137);
      float light=bell((p.x*zoom-0.931*n.y+0.531-0.971*f)/0.513);
      float hot=bell((p.x*zoom-0.631*m.y+0.571*f-0.317)/0.217);
      float skim=penumbra(across+0.471*sin(roll),0.153);
      // Two strips of the same silk meet in the unpatterned part of
      // the repeat. Resolve the double border before it goes edge on.
      float along=p.x+distance*dy/(1.0+dy*dy)+0.037*sin(phase)+0.093*k;
      float u=mod(along/(4.1*width),0.871);
      vec2 st=vec2(0.009+u,0.5-0.487*axis);
      float lod=log2(max(1.0,texel*(px+blur)*span/(2.0*h)));
      vec3 stock=textureLod(u_material,st,lod).rgb;
      vec3 broadStock=textureLod(u_material,st,max(lod,5.37)).rgb;
      if(u<0.107){
        vec2 other=st+vec2(0.871,0.0);
        float overlap=smoothstep(0.0,0.107,u);
        stock=mix(textureLod(u_material,other,lod).rgb,stock,overlap);
        broadStock=mix(textureLod(u_material,other,max(lod,5.37)).rgb,broadStock,overlap);
      }
      float grain=yarn(along*0.873,173.0);
      float twistAt=yarn(along-0.093*axis*width,79.0);
      float warpLine=0.731*grain+0.437*twistAt;
      float tow=0.109*u_complexity*warpLine;
      float weave=clamp(1.0+3.17*(stock.r-broadStock.r)+tow+0.319*(stock.r-0.571),0.271,1.91);
      float hem=0.157+0.843*abs(co);
      float sewn=hem*smoothstep(0.039,0.611,broadStock.g)*smoothstep(0.67,0.831,abs(across));
      float coil=hem*penumbra((abs(distance)-0.927*h)/span,0.0117*h/span);
      float thread=penumbra((abs(distance)-0.833*h)/span,0.0057*h/span);
      float trim=penumbra((abs(distance)-0.891*h)/span,0.043*h/span);
      float ridge=penumbra(edge,0.0023);
      float curl=0.5+0.5*cos(0.69*phase+0.319*n.y);
      float hue=0.871*f+0.143*curl;
      vec3 tint=hue<0.5?dye(green,cobalt,2.0*hue):dye(cobalt,violet,2.0*hue-1.0);
      vec3 reverse=dye(cobalt,violet,0.149+0.531*f);
      vec3 fabric=dye(reverse,tint,smoothstep(-0.31,0.63,co));
      vec3 satin=mix(fabric,ice,0.193+0.391*ribbon);
      float seat=0.71+0.291*f;
      float shape=0.713+0.211*bell((axis+0.491)/0.271)+0.397*bell((axis-0.537)/0.31);
      vec3 silk=fabric*(0.017+0.173*direct+0.047*light);
      silk+=reverse*(0.071*rim+0.071*skim);
      silk+=mix(tint,ice,0.21)*sheen*(0.191+0.471*hot);
      silk+=satin*ribbon*(0.271+0.79*light);
      silk+=satin*sheen*highlight*0.39+fabric*glint*sideGlow*0.171;
      // More closely spaced ribs also change the broad response of
      // the silk. The control still works below the thread resolution.
      shape*=1.0+0.137*u_complexity*flute;
      silk*=seat*weave*shape;
      silk*=1.0-0.371*penumbra((abs(distance)-h*0.907)/span,0.061*h/span);
      float amount=(0.123+0.917*u_p.w)*(0.147+0.53*light+0.471*direct+0.917*ribbon);
      vec3 metal=mix(cord,ice,0.531+0.319*sheen);
      float edgeKey=0.149+0.821*amount+0.431*sideGlow+0.57*highlight;
      vec3 glare=metal*edgeKey*(0.039*trim+0.171*sewn+0.203*ridge);
      glare+=ice*edgeKey*(0.039*thread+0.21*coil)*(0.53+0.39*sheen);
      glare+=metal*(0.153*sewn+0.437*coil)*glint*hot;
      glare+=ice*(0.039+0.29*sheen)*ridge*highlight;
      glare+=satin*(0.139*rim+0.53*skim*hot+0.139*ridge+0.113*trim)*sheen;
      glare+=mix(violet,green,curl)*(0.117+0.131*u_complexity)*light*ridge;
      c=mix(c,silk,mask);
      lamp=mix(lamp,glare,mask);
    }
    return negativeLight(c*fringe,lamp*fringe*fringe,fn);
  }
`;

// Strata of coloured lime plaster cut with a fine inlay. A pair of
// shears carries the texture and its contours together. The surface
// cannot fold through itself even as the wave depth increases.
export const WAVE_ARCHES = ENGRAVING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.297,1.093);
    vec2 m=lampOrbit(u_seed.y+0.147,t,travel);
    vec2 n=lampOrbit(u_seed.x+1.369,-t,travel);
    float ar=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.51,1.37,ar);
    float stage=max(0.0,ar-1.79);
    vec2 p=framePoint(fn);
    float zoom=(1.0+0.619*tall)/(1.0+0.237*stage);
    vec2 q=vec2(zoom*p.x-0.391+0.217*tall,p.y+0.919);
    float px=opticalPixel();
    float strength=u_p.y,interference=u_p.z;
    vec2 field=q*vec2(0.891,1.031);
    float swell=sin(3.217*field.y+0.437*m.x+0.391);
    float crossWave=cos(7.79*field.y+0.57*n.x-0.319);
    field.x+=0.191*strength*swell+0.059*interference*crossWave;
    float phase=4.731*field.x+0.47*n.y;
    float ripple=12.79*field.x+0.719*m.y+0.37*strength;
    float rolling=0.191*strength*sin(phase)+0.037*interference*sin(ripple);
    field.y+=rolling;
    float crest=6.371*field.y-0.391*m.x;
    field.x+=0.041*interference*sin(crest);
    float path=length(field);
    float pitch=u_p.x/(0.791+0.417*u_complexity);
    float h=path/pitch;
    float cut=fract(h+0.5)-0.5;
    float x=cut*pitch;
    float distance=abs(x);
    // Differentiate the continuous profile, never the wrapped groove.
    vec2 gradient=vec2(dFdx(path),dFdy(path))*u_resolution.y;
    float tilt=length(gradient);
    float slope=max(0.391,tilt);
    vec2 dir=gradient/slope;
    float span=max(length(dFdx(field)),length(dFdy(field)))*u_resolution.y;
    float cell=px*slope;
    float open=1.0-smoothstep(0.093,0.397,cell/pitch);
    // The trowel leaves broad raised areas and much finer chatter.
    // Preserve the natural grain at every aspect ratio.
    vec2 plate=vec2(0.417+0.47*field.x,0.493-0.793*(field.y-0.949));
    vec2 layer=mod(plate,0.879);
    vec2 st=0.009+layer;
    float lod=log2(max(1.0,px*703.0*max(0.79,span)));
    vec3 raw=textureLod(u_material,st,lod).rgb;
    vec3 slow=textureLod(u_material,st,max(lod,4.91)).rgb;
    vec2 join=smoothstep(vec2(0.0),vec2(0.1),layer);
    if(layer.x<0.1){
      vec2 b=st+vec2(0.879,0.0);
      raw=mix(textureLod(u_material,b,lod).rgb,raw,join.x);
      slow=mix(textureLod(u_material,b,max(lod,4.91)).rgb,slow,join.x);
    }
    if(layer.y<0.1){
      vec2 b=st+vec2(0.0,0.879);
      vec3 other=textureLod(u_material,b,lod).rgb;
      vec3 broad=textureLod(u_material,b,max(lod,4.91)).rgb;
      if(layer.x<0.1){
        vec2 corner=b+vec2(0.879,0.0);
        other=mix(textureLod(u_material,corner,lod).rgb,other,join.x);
        broad=mix(textureLod(u_material,corner,max(lod,4.91)).rgb,broad,join.x);
      }
      raw=mix(other,raw,join.y);
      slow=mix(broad,slow,join.y);
    }
    float flakes=luma709(raw-slow);
    float ore=clamp(0.943+2.717*flakes+0.637*(slow.g-0.433),0.471,1.713);
    float tooth=fibreTooth(field);
    float pit=bell((distance/pitch)/0.113);
    float normal=0.5+0.5*dot(dir,vec2(cos(0.731+0.611*n.x),sin(0.731+0.611*n.x)));
    float grain=clamp(0.73+0.27*tooth+0.53*flakes,0.371,1.39);
    float facet=bell((cut-0.091)/0.079);
    float face=1.0-smoothstep(0.317,0.491,abs(cut));
    float shoulder=bell((cut-0.149)/0.17)*face;
    float shade=bell((cut+0.091)/0.137)*face;
    float roundness=0.5+0.5*sin(TAU*(cut+0.073));
    float rise=0.5+0.5*sin(8.29*path+0.73*swell-0.411*m.y);
    float key=bell((q.x+0.47*p.y+0.619*n.y+0.39)/0.419);
    float back=bell((p.y-0.47*q.x-0.197+0.391*m.x)/0.179);
    float rim=bell((q.x+0.427*p.y+0.119*m.x-0.179)/0.147);
    float warm=0.5+0.5*tanh(-1.731*q.x+2.791*p.y-0.617+1.139*crossWave+0.53*m.y);
    vec3 teal=gel(u_pal[1]),amber=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 glaze=dye(teal,amber,warm);
    vec3 ground=dye(dispersed(u_pal[1],0.347),amber,0.279+0.217*swell);
    vec3 stone=dye(ground,glaze,0.317+0.51*rise+0.137*roundness);
    float copper=0.5+0.5*cos(4.19*path+0.391*m.y);
    vec3 gilt=dye(glaze,gold,0.173+0.557*copper);
    vec3 c=stone*(0.047+0.073*key+0.027*back+0.097*rise);
    c*=ore*(0.57+0.33*roundness+0.091*normal);
    c*=1.0-0.663*pit*open;
    c*=1.0-0.721*shade*open;
    c+=glaze*ore*shoulder*(0.017+0.117*key+0.091*back)*normal;
    float groove=penumbra((x-0.163*pitch)/slope,0.041*pitch/slope);
    c*=1.0-0.487*groove*open;
    float distanceAt=(x-0.079*pitch)/slope;
    float thread=penumbra(distanceAt,0.00171);
    float strand=penumbra((x-0.213*pitch)/slope,0.00093);
    float gleam=bell((field.x+0.371*field.y-0.131-0.719*m.x)/0.173);
    float hot=0.119+0.713*gleam+0.471*key+0.213*back+0.671*rim;
    vec3 glint=mix(gilt,lampColour(),0.137+0.347*gleam);
    // Leaf laid into a raised, bevelled strip. The rough plaster
    // stays behind the metal, clear of its reflection.
    float fillet=penumbra((x-0.109*pitch)/slope,0.024*pitch/slope);
    float inner=penumbra((x-0.061*pitch)/slope,0.0093*pitch/slope);
    float recess=penumbra((x-0.031*pitch)/slope,0.021*pitch/slope);
    float rimLight=0.29+0.617*normal+0.391*gleam;
    float polished=bell(dot(dir,vec2(cos(1.713+n.y),sin(1.713+n.y)))*5.3);
    vec3 metal=mix(gilt,lampColour(),0.11+0.231*polished)*mix(1.0,ore,0.651);
    c*=1.0-0.61*recess*open;
    c=mix(c,metal*(0.043+0.271*hot)*rimLight*grain,fillet*open);
    vec3 shine=glint*(0.137+1.731*u_p.w)*(thread+0.317*strand)*hot;
    shine+=metal*(0.117+0.717*u_p.w)*rimLight*(0.173+1.691*polished)*(inner+0.53*fillet);
    shine+=gilt*facet*normal*(0.041+0.139*rim+0.231*back+0.147*key);
    float edge=length((fn-0.5)*vec2(1.13,1.93));
    float reserve=0.359+0.681*smoothstep(0.19,0.617,edge);
    return negativeLight(c*grain*reserve,shine*open*tooth*reserve,fn);
  }
`;

// Two staggered rows of mouth-blown glass roundels. Cut each piece
// from a different part of the same sheet and light all of the lead
// with a single raking source.
export const VESICA_LATTICE = ENGRAVING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.631,1.063);
    vec2 m=lampOrbit(u_seed.w+0.47,t,travel);
    vec2 n=lampOrbit(u_seed.y+1.73,-t,travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float gate=1.0+0.231*max(0.0,ar-1.81);
    float pitch=u_p.x*(1.579-0.317*u_complexity);
    vec2 q=turn(-0.173)*(p-vec2(0.137,-0.131));
    vec2 chatter=vec2(brush(p*9.731+u_seed.xy),brush(p*7.97+u_seed.zw));
    q+=0.00191*chatter+vec2(0.029*n.x,0.013*m.y);
    float radius=pitch*(0.413+0.017*u_p.z*m.x);
    float width=min(u_p.y*1.139,0.027*pitch);
    float aa=opticalPixel();
    vec3 glass=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 brass=gel(u_pal[3]),blue=dispersed(u_pal[1],-0.519),white=lampColour();
    float cloud=brush(p*1.793+u_seed.xy+0.191*m);
    float beam=(p.x-0.431*p.y)/gate+0.571*m.y-0.059*cloud;
    float broad=bell(beam/0.337);
    float flare=bell((beam-0.113)/0.071);
    float glow=spot((fn-vec2(0.231+0.17*n.x,0.931+0.13*n.y))*vec2(3.7,5.1));
    float pool=spot((fn-vec2(0.871+0.11*n.y,0.071+0.089*m.x))*vec2(5.31,4.31));
    float window=0.039+0.319*glow+0.239*pool+0.053*broad;
    vec3 colour=dye(blue,glass,0.511+0.73*cloud);
    float screen=0.71+0.089*brush(p*4.79+u_seed.yz)+0.117*chatter.y;
    vec3 c=colour*window*screen;
    vec3 shine=vec3(0.0);
    vec3 lead=vec3(0.0),spark=vec3(0.0);
    float coverage=0.0,shade=1.0;
    float grain=fibreTooth(p);
    float brushwork=grainField(p,311.0)+0.47*grainField(p,169.0);
    float setting=brush(17.3*p+u_seed.wx)*0.071;
    float film=1.0+0.319*brushwork;
    float angle=1.179+0.931*n.y;
    vec2 key=vec2(cos(angle),sin(angle));
    vec2 size=vec2(textureSize(u_material,0));
    float detail=0.63/pitch;
    float lod=log2(max(1.0,size.y*detail*aa));
    vec2 ground=vec2(0.5)+(fn-0.5)*vec2(0.77,-0.693);
    float groundLod=log2(max(1.0,aa*max(size.x*0.77/ar,size.y*0.693)));
    float tooth=luma709(textureLod(u_material,ground,groundLod).rgb);
    c*=0.79+0.417*tooth;
    for(int i=0;i<2;i++){
      float rank=float(i);
      vec2 cell=q/pitch+0.5*rank;
      vec2 delta=(fract(cell)-0.5)*pitch;
      float r=length(delta);
      float d=r-radius;
      vec2 normal=delta/max(r,0.001);
      vec2 jitter=hash22(floor(cell)+13.317*rank+u_seed.yx);
      float slope=dot(normal,key);
      float metal=0.41+0.591*abs(dot(normal,vec2(-key.y,key.x)));
      float facing=0.5+0.5*slope;
      float segment=0.5+0.5*jitter.x;
      float inside=1.0-cuttingEdge(d);
      float fade=1.0-smoothstep(0.031*pitch,0.057*pitch,abs(d));
      // Deviations in thickness turn the image of the light behind
      // each lens. Use a broad sample for the figure of the glass
      // and a pixel-filtered one for the tiny waves in its surface.
      vec2 sampleAt=vec2(0.5)+0.269*(jitter-0.5);
      sampleAt+=turn(4.917*jitter.y)*delta*detail*vec2(size.y/size.x,-1);
      float sheet=luma709(textureLod(u_material,sampleAt,lod).rgb);
      float figure=luma709(textureLod(u_material,sampleAt,max(lod,4.71)).rgb);
      float stria=sheet-figure;
      float heat=clamp(0.5+1.31*stria,0.0,1.0);
      float polish=bell((d+0.043*pitch)/(0.023*pitch+aa))*fade;
      float bulge=r/radius;
      float prism=dot(normal,vec2(0.83,-0.557))*bulge;
      float bend=0.097*(jitter.y-0.5)+0.093*prism+0.061*polish*slope;
      float through=beam+bend+0.126*stria+0.093*(figure-0.5);
      float shaft=bell((through-0.073)/0.183);
      float edge=bell((through+0.019)/0.075);
      // A second distant window folds into the glass at an angle.
      // Let the ripples in this particular lens break its reflection.
      float crossbar=dot(p,vec2(-0.419,1.0))+0.29*m.y-0.317*n.x;
      float sill=crossbar+0.19*jitter.x+0.217*bulge*bulge+0.093*stria;
      float reveal=bell((sill-0.391)/0.219);
      float line=grazing(sill-0.317,0.041,0.157);
      float warmer=bell((sill+0.31)/0.137);
      float mark=1.0-0.751*bell((through-0.19)/0.077);
      vec3 tint=dye(blue,glass,0.163+0.731*jitter.x);
      float honey=0.017+0.43*smoothstep(0.693,0.991,jitter.y)+0.031*rank;
      tint=dye(tint,copper,honey);
      vec3 pane=tint*(0.17+0.93*figure)*(0.079+0.231*shaft+0.87*window);
      pane+=mix(copper,brass,0.419)*pool*(0.037+0.21*heat);
      pane+=mix(tint,copper,0.191+0.173*slope)*(0.103+0.59*polish)*(0.279+0.717*shaft);
      pane*=clamp(0.87+1.731*stria,0.313,1.717);
      pane+=mix(brass,copper,0.31)*warmer*pool*(0.13+heat*0.37);
      pane+=dye(blue,glass,heat)*(reveal+line)*mark*(0.019+0.317*shaft);
      c=mix(c,pane+c*0.317,inside*(0.731+0.213*jitter.x));
      vec3 caustic=mix(tint,white,0.17+0.37*pool);
      shine+=caustic*inside*(0.037+0.27*polish)*edge*heat;
      shine+=mix(white,brass,0.39)*inside*line*edge*heat*0.319;
      // A narrow double return in the polished bead runs on the lit
      // side. The short shadow behind it stays on the opposite side.
      float dropEdge=d+(width+0.0037)*slope;
      float depth=1.0-0.461*bell(dropEdge/(0.0031+1.29*width))*fade;
      shade*=depth;
      vec3 gilt=dye(copper,brass,0.191+0.519*facing);
      float spec=bell((slope-0.61+0.371*setting)/0.139);
      float graze=bell((slope+0.671)/0.239);
      float light=0.091+0.519*broad+0.91*glow+0.731*pool;
      float back=penumbra(d-width*(0.29+setting),0.211*width);
      float lip=penumbra(d+0.683*width,0.151*width);
      float bead=penumbra(d-0.719*width,0.103*width);
      float mask=1.0-cuttingEdge(abs(d)-width);
      vec3 face=gilt*(0.011+0.103*slope*slope)*light;
      face+=gilt*back*(0.031+0.713*spec)*segment*metal;
      // Lay the metal after the glass so the second lens cannot
      // paint over the first bead where their outlines overlap.
      lead=mix(lead,face*film*grain,mask);
      coverage=mix(coverage,1.0,mask);
      spark*=1.0-mask;
      vec3 source=mix(gilt,white,0.317+0.37*flare);
      float glimmer=0.37+0.89*spec+0.39*graze+0.391*flare;
      spark+=source*light*(lip*(0.097+1.479*spec+0.713*graze)+bead*facing*glimmer)*film;
      if(i==0)continue;
      // The two circles have equal radii. In each quadrant the other
      // centre is half a pitch along both axes. Place the boss at the
      // nearer of the two intersections on their perpendicular bisector.
      vec2 folded=abs(delta);
      float h=sqrt(max(0.0,0.5*radius*radius-0.0625*pitch*pitch));
      float side=2.0*step(folded.y,folded.x)-1.0;
      vec2 joint=(folded-0.25*pitch-side*vec2(h,-h))*(2.0*step(vec2(0.0),delta)-1.0);
      float stud=1.239*width;
      float disk=1.0-cuttingEdge(length(joint)-stud);
      float ring=penumbra(length(joint)-0.69*stud,0.131*stud);
      float hot=penumbra(length(joint-0.37*stud*key),0.283*stud);
      float star=0.173+0.879*flare+0.317*pool+0.591*spec;
      lead=mix(lead,gilt*film*(0.031+0.137*ring)*light,disk);
      coverage=mix(coverage,1.0,disk);
      spark*=1.0-0.91*disk;
      spark+=source*(0.19+3.59*u_p.w)*light*star*(hot+0.113*ring);
      spark+=gilt*bell(length(joint)/(0.017+stud))*light*star*u_p.w*0.149;
    }
    float centre=length((fn-0.5)*vec2(1.239,1.917));
    float reveal=0.241+0.841*smoothstep(0.137,0.793,centre+0.053*cloud);
    c=c*shade*(1.0-coverage)+lead;
    shine=shine*(1.0-coverage)+spark;
    return negativeLight(c*reveal,shine*reveal,fn);
  }
`;
