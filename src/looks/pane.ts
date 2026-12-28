// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE, glsl, param } from './shared.js';
import { stillLife } from './still-life.js';
import { LIGHT_TABLE, OPTICAL_BENCH } from './light-table.js';

// Clear reeded partition with a polished round corner. Follow a ray
// through the front flute, across the glass and out the flat back.
// The edge of the mould has a separate, shallow polished bevel.
const REEDED_SOURCE = OPTICAL_BENCH + glsl`
  // Project the source on the far side of the arch. The outside,
  // the first transmission and the ghost image see one room.
  vec3 house(vec2 p,vec2 lamp,float blur){
    vec2 q=p+vec2(0.43,-0.513)*lamp;
    vec2 at=0.5+vec2(0.371,-0.67)*(q-vec2(0.257,0.13));
    vec2 edge=min(at,1.0-at);
    float flag=smoothstep(0.009,0.117,min(edge.x,edge.y));
    vec2 size=vec2(textureSize(u_material,0));
    float level=log2(max(1.0,blur*size.y));
    vec3 glass=textureLod(u_material,at,level).rgb;
    vec3 ink=gel(u_pal[1]),body=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 warm=mix(ink,pearl,0.69);
    vec3 cool=mix(body,pearl,0.17);
    return flag*(warm*glass.r+cool*glass.g*0.891+body*glass.b*0.717);
  }
  vec4 fromReed(vec2 p,vec2 axis,vec3 view,float flute,float pitch,float sheen,vec2 lamp,float width){
    float x=2.0*fract(flute)-1.0;
    float s=0.943*x;
    float z=sqrt(1.0-s*s);
    vec3 n=vec3(s*axis,z);
    vec3 interior=refract(view,n,1.0/1.517);
    float thickness=pitch*(0.269+0.53*z);
    vec2 base=p+thickness*interior.xy/max(0.21,-interior.z);
    vec3 exitRay=refract(interior,vec3(0,0,1),1.517);
    vec2 slope=exitRay.xy/max(0.241,-exitRay.z);
    vec2 straight=view.xy/(-view.z);
    vec2 through=p+0.311*straight+u_p.y*((base-p)+0.311*(slope-straight));
    vec3 transmitted=prismAt(through,(slope-straight)*0.0137*u_p.y);
    float blur=opticalPixel()*(0.53+0.17*u_p.y/pitch*(0.531+2.21*x*x));
    transmitted=0.63*transmitted+1.37*house(through,lamp,blur);
    float back=reflectionAt(-exitRay.z);
    float gloss=reflectionAt(-dot(view,n));
    // The internal return travels the thickness again before catching
    // the curved side. Above the critical angle only that path remains.
    vec2 returnAt=base+1.71*(base-p)+0.23*interior.xy;
    vec3 echo=fieldAt(returnAt)+house(returnAt,lamp,blur*2.3)*0.731;
    vec3 r=reflect(view,n);
    vec2 reflected=vec2(-0.51*p.x,0.67*p.y)+0.791*r.xy;
    vec3 front=fieldAt(reflected);
    front+=house(reflected,lamp,1.171*width)*1.071;
    vec3 tint=gel(u_pal[1]);
    vec3 c=mix(transmitted,echo,back)*mix(vec3(1.0),tint,0.37);
    c=mix(c,front*sheen,gloss);
    float cut=smoothstep(0.379,0.81,z);
    c*=0.219+0.781*cut;
    // A strip emitter reflected on the camera side of each crown.
    // A narrow key and a broad fill share the same lamp movement.
    float key=r.x-0.347*r.y-0.237*p.y+0.13*p.x-lamp.x;
    // Widen the reflection and groove to the pixel footprint while
    // retaining their integrated energy between adjacent flutes.
    float band=length(vec2(0.05147,3.0*width));
    float line=bell(key/band)*(0.05147/band)*bell((p.y-0.173*p.x-lamp.y)*5.17);
    float size=length(vec2(0.1403,3.0*width));
    float streak=bell((r.x+0.743+0.137*p.y)/size)*(0.1403/size);
    float groove=min(1.0,length(vec2(0.183,2.0*width)));
    float angle=1.0-(0.183/groove)*smoothstep(1.0-groove,1.0,abs(x));
    vec3 edge=mix(gel(u_pal[2]),gel(u_pal[3]),0.69);
    c+=edge*((0.023+streak*0.81)*(0.049+1.17*front)+line*0.97)*sheen;
    vec3 seam=fieldAt(p*vec2(0.83,1.07))*0.091+0.017*tint;
    vec3 color=mix(seam,c+0.011*tint,angle);
    return vec4(color,line*angle);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float ratio=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(ratio/1.777,0.461),0.631,1.61);
    vec2 p=framePoint(fn)/scale;
    float unit=ratio/(1.777*scale);
    float px=opticalPixel()/scale;
    vec2 axis=normalize(vec2(1.0,0.121+0.077*sin(u_seed.x)));
    float pitch=u_p.x*1.389/(0.817+0.321*u_complexity);
    float pos=dot(p,axis)/pitch+fract(u_seed.y);
    vec3 view=normalize(vec3(0.197*p,-1.0));
    float sheen=10.31*u_p.w;
    float width=px/pitch;
    float t=lightPhase(),travel=sweepDistance();
    vec2 lamp=vec2(0.66+0.169*swingAt(0.417,t,travel),-0.241+0.179*swingAt(2.97,t,travel));
    vec4 glass=fromReed(p,axis,view,pos,pitch,sheen,lamp,width);
    if(width>0.011){
      vec4 left=fromReed(p,axis,view,pos-0.347*width,pitch,sheen,lamp,width);
      vec4 right=fromReed(p,axis,view,pos+0.347*width,pitch,sheen,lamp,width);
      glass=mix(glass,(glass+left+right)/3.0,smoothstep(0.011,0.039,width));
    }
    // The unfluted part of the set remains visible beside the pane.
    vec2 centre=vec2(-0.561*unit+0.799,-0.237);
    vec2 corner=vec2(min(0.0,p.x-centre.x),max(0.0,p.y-centre.y));
    float d=0.799-length(corner);
    vec2 normal=corner/max(0.147,length(corner));
    float lip=smoothstep(0.019-px,0.019+px,d);
    vec3 edge=prismAt(p+normal*(d*9.17-0.114),normal*0.019);
    float bevel=bell((d-0.004)/(0.0029+px))*0.0037/(0.0037+px);
    float thin=bell((d-0.021)/(0.0017+px))*0.0017/(0.0017+px);
    vec3 rim=mix(gel(u_pal[2]),gel(u_pal[3]),0.759);
    vec3 clear=fieldAt(p*1.13)*0.23+gel(u_pal[1])*0.013;
    clear+=house(p+0.31*view.xy,lamp,px*1.173)*0.713;
    // Low, broad fill inside the central flutes protects the troughs
    // between ribs without taking the shine off the glass at the edges.
    float front=1.0-smoothstep(0.091,0.51,length((fn-0.5)*vec2(1.17,1.71)));
    vec3 fluted=mix(glass.rgb,0.137*clear+0.071*gel(u_pal[2]),0.279*front);
    vec3 material=mix(0.53*edge,fluted,lip);
    vec3 c=mix(clear,material,smoothstep(-px,px,d))*u_p.z;
    c+=rim*(bevel+0.361*thin)*(0.217+1.93*edge)*sheen;
    // Allow the narrow reflected highlights above the diffuse shoulder.
    float glint=clamp(bevel+0.61*thin+lip*glass.a*0.731,0.0,1.0);
    float delta=smoothstep(0.219,0.483,abs(p.y*scale));
    vec3 film=balanceGel(c,gel(u_pal[2]),fn)*(0.77+0.317*delta);
    float limit=0.141+0.39*delta*delta+0.273*glint*glint;
    float luma=luma709(film)/limit;
    return film*inversesqrt(1.0+luma*luma)+u_pal[0]*0.147;
  }
`;

// Opal glass blanks cut from a cast sheet. A matt face scatters an
// angular range of backlight. The narrow clear bevel still transmits
// the set in focus, with a second image at the back of the glass.
const FROSTED_SOURCE = OPTICAL_BENCH + glsl`
  vec3 satinAt(vec2 p,float width,vec2 grain) {
    vec3 light=fieldAt(p)*1.7;
    float weights=1.7;
    vec2 spoke=vec2(1.0,0.0);
    for(int j=0;j<17;j++){
      float k=(float(j)+0.53)/17.0;
      float w=1.0-0.87*k;
      vec2 ray=(spoke*sqrt(k)+grain)*width;
      light+=fieldAt(p+ray)*w;
      weights+=w;
      spoke=mat2(-0.737369,0.675490,-0.675490,-0.737369)*spoke;
    }
    return light/weights;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=sweepDistance();
    float ratio=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(ratio/1.777,0.417),0.597,1.793);
    vec2 p=framePoint(fn)/scale;
    float stage=ratio/scale;
    stage-=0.69*max(0.0,stage-1.967);
    float tall=smoothstep(0.0,0.917,1.617-ratio);
    float aa=0.873*opticalPixel()/scale;
    float sway=swingAt(1.17,t,travel);
    float push=swingAt(2.81,t,travel);
    vec3 blue=gel(u_pal[1]),iris=gel(u_pal[2]),pearl=gel(u_pal[3]);
    vec3 bloom=satinAt(0.91*p,0.119,vec2(0.0));
    vec3 c=blue*0.006+bloom*0.234;
    // Low-frequency light transmitted by earlier blanks. Their
    // edges and specular flecks fall out of focus behind ground glass.
    vec3 transmitted=c;
    float shine=0.0;
    for(int i=0;i<4;i++){
      float k=float(i);
      float side=i%2==0?-1.0:1.0;
      float shift=swingAt(0.417+1.39*k+0.423*sin(u_seed.z),t,travel);
      float lift=swingAt(0.71+2.79*k+0.61*sin(u_seed.x),t,travel);
      // The blanks hang on independent axes. A tilted plate exposes
      // the polished wall between the front and rear ellipses.
      const vec4 stations[4]=vec4[4](
        vec4(-0.347, 0.421,2.031,-0.579),
        vec4( 0.476,-0.233,2.617, 0.61),
        vec4(-0.351,-0.187,2.037,-0.621),
        vec4( 0.241,-0.479,1.633, 0.431)
      );
      vec4 spec=stations[i];
      vec2 centre=spec.xy*vec2(stage,1.0/scale);
      centre+=vec2(0.071*shift,0.091*lift)*(0.697+0.117*k);
      float size=u_p.y*(1.0-0.19*tall);
      float radius=size*(spec.z+0.197*u_complexity);
      // At larger sizes let the blanks grow towards the outside of
      // the frame. Preserve the dark notch between the inner edges.
      centre+=normalize(centre)*max(0.0,u_p.y-0.26)*spec.z*(0.69-0.139*tall);
      float angle=spec.w-0.071*shift;
      mat2 local=turn(angle);
      float cosTilt=0.697+0.093*side+0.097*lift;
      if(i==2) cosTilt*=0.749;
      vec2 squeeze=vec2(1.0/cosTilt,1.0);
      vec2 v=local*(p-centre)*squeeze;
      float len=length(v);
      vec2 dir=turn(-angle)*(v*squeeze/max(length(v*squeeze),0.137));
      float d=radius-len;
      float depth=0.033*sqrt(1.0-cosTilt*cosTilt);
      vec2 reverse=v+vec2(side*depth/cosTilt,0.0);
      float rear=radius-length(reverse);
      float width=0.014+0.009*radius;
      float soft=aa+0.00033+(3.0-k)*(3.0-k)*0.00016;
      vec2 lamp=normalize(vec2(-0.781+0.237*push,0.461+0.527*sway));
      float facing=dot(dir,lamp);
      float projection=radius-length(reverse+(local*lamp)*squeeze*(0.091-0.013*k));
      float absorb=smoothstep(-0.081,0.117,projection);
      c*=1.0-0.331*absorb;
      float cloud=u_p.x*(0.51+0.17*u_p.w);
      vec3 through=transmitted;
      vec3 pigment=mix(blue,iris,0.63+0.263*side);
      vec3 blurred=0.37*through+pigment*(0.031+0.017*facing)+bloom*0.51;
      transmitted=mix(through,blurred,smoothstep(-cloud,cloud,max(d,rear)));
      if(max(d,rear)<-soft) continue;
      float returnRay=facing;
      float glancing=bell((returnRay+0.379)*5.13)+0.581*bell((returnRay-0.91)*7.71);
      float sideLight=bell((rear-0.003)/(0.0037+soft))*0.004/(0.004+soft);
      vec3 behind=c;
      float lipDepth=clamp(rear/max(0.007,rear-d),0.0,1.0);
      float rimKey=bell((lipDepth-0.547)*3.937);
      // Integrate fine return images as the wall turns edge on.
      float resolved=smoothstep(2.67*soft,11.3*soft,rear-d);
      rimKey=mix(0.271,rimKey,resolved);
      float h=sin(11.73*lipDepth+3.1*returnRay)*resolved;
      vec3 wall=fieldAt(p-dir*(0.33+lipDepth*0.671))*0.931;
      wall+=behind*(0.731+0.261*h);
      wall+=iris*0.013+pearl*(0.111*sideLight+0.261*rimKey+0.067)*glancing;
      c=mix(c,wall,smoothstep(-soft,soft,rear));
      if(d < -soft) continue;
      // Ground in two directions. The microscopic scatter travels
      // with the glass, attenuating above the camera's resolution.
      float etch=u_p.w*(1.0-0.57*u_cameraSafe);
      vec2 scratch=vec2(grainField(v,397.7),grainField(v.yx,571.9))*etch;
      // The inclusions live in the plane of each blank. Foreshorten the
      // pattern with the rim, then blur it by the etch on the front face.
      vec2 cutAt=vec2(0.47+0.071*side,0.5)+vec2(0.219,-0.381)*(v/radius);
      float density=float(textureSize(u_material,0).y);
      float level=log2(max(1.0,density*(soft*0.43/(cosTilt*radius)+0.003*etch)));
      vec3 fleck=textureLod(u_material,cutAt,level).rgb;
      vec3 mass=textureLod(u_material,cutAt,max(5.1,level)).rgb;
      float pearlDust=luma709(fleck-mass);
      float tint=clamp(1.717*mass.b-0.53*mass.r,0.0,1.0);
      float spread=u_p.x*(1.173+0.11*k+0.739*etch);
      vec2 base=p-0.29*turn(-angle)*v+turn(-angle)*vec2(0.091*side,0.041*lift);
      vec3 diffuse=satinAt(base,spread,scratch*0.271);
      float view=0.713+0.239*step(2.0,k);
      float belt=bell((v.x+0.691*v.y-0.219*shift)*6.37);
      float pool=0.51+0.39*facing+0.197*belt;
      float returnEdge=bell(rear/(0.019+0.271*spread));
      // The ground face redistributes the light. The clear side and
      // bevel below are the only paths which transmit a sharp image.
      float clarity=exp(-3.17*spread);
      vec3 glass=through*(0.19+0.43*clarity)+diffuse*view+pigment*(0.007+0.023*pool);
      vec3 shell=mix(iris,blue,tint);
      float milky=0.093+0.311*glancing+0.173*pool;
      glass+=shell*(0.039+0.137*luma709(fleck)+0.119*luma709(mass))*milky;
      glass*=exp2(0.617*pearlDust);
      glass+=mix(shell,pearl,0.419)*max(0.0,pearlDust)*glancing*0.31;
      float inner=bell((d-0.051)/0.037)*glancing;
      float onset=smoothstep(-0.031,0.213,d);
      float bounce=bell((v.y+0.413*v.x-0.21-0.137*shift)*12.41);
      glass+=mix(iris,pearl,0.553)*((0.117+0.081*lift)*inner+0.041*bounce*onset);
      glass+=mix(iris,pearl,0.469)*(0.031*returnEdge*glancing+0.041*belt*pool);
      glass*=exp2(0.447*scratch.x+0.119*scratch.y);
      float arc=clamp(d/width,0.0,1.0);
      float slope=0.93-0.919*arc*arc;
      vec3 normal=vec3(dir*slope,sqrt(1.0-slope*slope));
      vec3 ray=refract(vec3(0,0,-1),normal,0.659);
      vec2 bend=ray.xy/(-ray.z);
      vec3 first=prismAt(base+0.33*bend,bend*0.026);
      vec3 second=fieldAt(p+0.19*dir-0.13*bend);
      vec3 rim=mix(first,second,reflectionAt(normal.z));
      float mask=smoothstep(-soft,soft,d);
      float clear=1.0-smoothstep(width-soft,width+soft,d);
      float filament=bell((d-0.63*width)/(soft+0.0021))*0.0021/(soft+0.0021);
      float streak=bell((facing-0.731)*5.73);
      float light=streak+0.631*bell((facing+0.91)*11.09);
      rim=mix(iris,pearl,0.591)*(0.013+1.13*rim)+pearl*light*(0.131+0.879*filament);
      rim+=pearl*glancing*sideLight*0.123;
      rim+=mix(behind,through,arc)*(0.519-0.21*arc);
      vec3 edge=mix(glass,rim,clear*(0.219+0.731*width/(width+soft)));
      c=mix(c,edge,mask);
      shine=mix(shine,max(light*filament,0.473*inner),mask);
    }
    vec3 film=balanceGel(c,gel(u_pal[2]),fn)*(4.137*u_p.z);
    float wing=smoothstep(0.219,0.491,abs(fn.y-0.5));
    float capacity=0.149+0.137*shine*shine+0.39*wing*wing;
    float density=luma709(film)/capacity;
    return film*inversesqrt(1.0+density*density)+u_pal[0]*0.139;
  }
`;

export const PANE_LOOKS: readonly LookManifest[] = [
  stillLife({
    id: 6,
    slug: 'reeded',
    name: 'Reeded',
    family: 'pane',
    version: 4,
    composition: 'columns',
    channels: ['E', 'O'],
    nativeRate: 0.14,
    nativeWinding: 0,
    nativeOsc: 1,
    breatheThreshold: 0.3,
    boilThreshold: 2.0,
    bitrateBoost: 1.15,
    defaultPaletteId: 1,
    defaultFinishId: 0,
    params: [
      param('fluteWidth', 'Flute width', 0.022, 0.1, 0.06, true, { unit: '× short side' }),
      param('refraction', 'Refraction', 0, 2.2, 0.9, true),
      param('brightness', 'Light behind', 0.5, 1.3, 1.0, false),
      param('sheen', 'Glass sheen', 0, 0.2, 0.08, false),
    ],
    lightSource: LIGHT_TABLE,
    fragmentSource: REEDED_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'reeded', 'fluted', 'architectural', 'warm', 'ultrawide'],
  }, 'stillroom', 'glass'),
  stillLife({
    id: 7,
    slug: 'frosted',
    name: 'Frosted',
    family: 'pane',
    version: 4,
    composition: 'field',
    channels: ['W', 'O'],
    nativeRate: 0,
    nativeWinding: 1,
    nativeOsc: 1,
    breatheThreshold: 0,
    boilThreshold: 99,
    bitrateBoost: 1.2,
    defaultPaletteId: 3,
    defaultFinishId: 0,
    params: [
      param('frost', 'Frost', 0.04, 0.16, 0.1, true),
      param('shapeSize', 'Shape size', 0.16, 0.4, 0.26, true),
      param('brightness', 'Brightness', 0.12, 0.5, 0.23, false),
      param('etch', 'Etch', 0, 1, 0.5, false),
    ],
    lightSource: LIGHT_TABLE,
    fragmentSource: FROSTED_SOURCE,
    provenance: BEAM_SHADER_PROVENANCE,
    tags: ['glass', 'frosted', 'opal', 'soft', 'lyric-friendly', 'any'],
  }, 'nacre', 'glass'),
];
