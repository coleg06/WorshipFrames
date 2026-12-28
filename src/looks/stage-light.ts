// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { FILM_PIXEL } from './film-gate.js';

// Backlit olive leaves. The glints correspond to actual drops on this
// branch. The same gap in the canopy lights the drops, the far foliage
// and the reflections of the lens stop on the opposite side of frame.
export const CINEMATIC_HALOS = SPECTRAL_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  float dewGlint(vec2 delta, float px, float size) {
    float r2=dot(delta,delta);
    float disc=0.91+1.49*size;
    float w=disc*disc+px*px;
    float inner=disc*disc/w*exp(-r2/w);
    float halo=disc*disc/w*exp(-r2/(w*9.0));
    float haze=exp(-r2/(disc*disc*111.0));
    vec2 q=turn(0.231)*delta;
    float core=disc*inversesqrt(w);
    float beam=bell(q.x*0.077)*exp(-4.41*q.y*q.y/w);
    return inner+0.079*halo+0.0067*haze+0.089*core*beam;
  }
  vec3 dewStop(vec2 d,vec2 axis,float offset,float radius,float px,vec3 film,vec3 flare){
    // The optical barrel trims the outward side of a blurred pupil.
    // On either side of focus different coatings catch the bright rim.
    vec2 v=d-axis*offset;
    vec2 u=axis/max(0.001,length(axis));
    vec2 q=vec2(dot(v,u),dot(v,vec2(-u.y,u.x)))/radius;
    // A slightly oval pupil and the edge of the front element
    // clip the return at large angles. Leave a broad wash where a
    // large reverse image crosses the darker side of the sensor.
    float off=abs(offset)*length(axis);
    q.x*=1.0+0.257*off;
    float r=length(q);
    if(r>2.5)return vec3(0);
    float aperture=u_p.x;
    float close=0.57*aperture*min(0.83,abs(offset)*length(axis));
    float shape=length(vec2(abs(q.x)+close,q.y));
    float soft=length(vec2(0.039+0.247*u_p.w,px/radius));
    float band=(shape-0.879)/soft;
    float split=u_p.z*(0.79+0.93*q.x);
    float inside=1.0-smoothstep(0.93-soft,0.93+soft,shape);
    float falloff=1.0-smoothstep(1.51,2.48,r);
    float penumbra=0.091+0.87*smoothstep(-0.29,0.719,q.x*sign(offset));
    vec3 edge=film*bell(band-split)+flare*bell(band+split);
    return (edge*penumbra*0.233/soft+inside*mix(film,flare,0.217)*1.13)*falloff;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float t=lightPhase(),travel=boundedTravel(1.217,1.033);
    vec2 sun=lampOrbit(0.637+u_seed.z,t,travel);
    vec2 driftLight=lampOrbit(2.319+u_seed.w,returnPhase(t),travel);
    float spread=0.21+0.89*u_p.y;
    float aperture=0.349+0.93*u_p.x;
    float defocus=u_p.w;
    vec2 p=framePoint(fn);
    float span=min(927.0,1657.0/aspect);
    float halfWidth=aspect*span*0.5;
    vec2 aim=vec2(min(1257.0,1664.0-halfWidth),min(461.0,279.0+0.231*span));
    aim.y=max(aim.y,0.501*span);
    vec2 position=aim+vec2(p.x,-p.y)*span;
    float px=span*opticalPixel();
    float lod=log2(max(1.0,span*filmPixel()));
    vec2 st=position/vec2(1672.0,941.0);
    vec3 plate=textureLod(u_material,st,lod).rgb;
    vec3 blur=textureLod(u_material,st,max(lod,2.419+2.37*defocus)).rgb;
    float luminance=luma709(plate);
    float edge=max(0.0,luminance-luma709(blur));
    vec3 warm=gel(u_pal[2]),cool=gel(u_pal[1]),white=lampColour();
    vec3 lamp=mix(warm,white,0.417);
    vec3 cyan=dispersed(cool,-0.419-1.673*u_p.z);
    vec2 source=vec2(1349.0,39.0)+vec2(273.0,121.0)*sun*spread;
    vec2 axis=(source-aim)*vec2(1.0,-1.0)/span;
    vec2 world=position/941.0;
    vec2 shadow=world*vec2(4.19,3.99)+u_seed.xz+spread*(0.591*sun+0.337*driftLight);
    float branch=brush(shadow);
    float leaf=brush(2.391*shadow+0.253*sun+u_seed.wx);
    float shaft=position.x+0.617*position.y-source.x;
    float through=bell(shaft/(127.0+67.0*aperture));
    float sunlit=exp2(1.213*branch+0.639*leaf+0.617*driftLight.y);
    float intensity=0.271+sunlit*(0.489+1.317*through);
    float back=0.49+0.81*aperture;
    vec3 negative=mix(plate,luminance*mix(cyan,lamp,smoothstep(0.009,0.093,luminance)),0.237);
    vec3 c=negative*(0.357+0.881*intensity*back);
    float air=brush(2.31*world+u_seed.xw+sun*0.37);
    c+=mix(cool,cyan,0.491)*(0.0051+0.019*bell((p.y+0.39+0.19*driftLight.x)*1.61))*exp2(air);
    c+=lamp*luma709(blur)*(0.077+0.173*defocus)*intensity;
    vec2 sky=(position-source)/vec2(479.0,321.0);
    c+=mix(warm,lamp,0.371)*spot(sky)*(0.013+0.077*sunlit)*aperture;
    float trace=through*bell((world.y-0.173)*2.31);
    c+=warm*trace*exp2(1.37*leaf)*0.039*aperture;
    c+=mix(cyan,lamp,0.351)*spot((p+0.593*axis)*vec2(1.77,3.1))*(0.013+0.009*sun.x);
    c+=white*edge*(0.097+0.739*through)*sunlit;
    // The water stays put. Each drop has its own narrow angle of
    // reflection and picks up the sunlight in turn.
    const vec2 drops[10]=vec2[10](
      vec2(1114,442),vec2(1189,282),vec2(1248,261),vec2(1294,775),vec2(1441,576),
      vec2(1341,501),vec2(1481,418),vec2(1106,325),vec2(1384,416),vec2(1336,226));
    float light=0.0;
    for(int i=0;i<10;i++){
      vec2 drop=drops[i];
      vec2 d=position-drop;
      vec2 h=hash22(drop+u_seed.xy);
      float incidence=dot(sun,vec2(0.77,0.39))+0.231*driftLight.x+0.93-1.861*h.x;
      float glitter=bell(incidence*(3.27+3.17*h.y));
      light+=dewGlint(d,px,aperture*(0.53+0.61*h.y))*glitter;
    }
    vec3 gleam=mix(white,vec3(1),0.53)*light*(0.51+1.973*sunlit)*(0.713+0.617*u_complexity);
    float pupil=(0.553+0.94*defocus)*aperture*sourceRadius();
    float glare=(0.39+0.67*sun.y+0.19*driftLight.x);
    float ghosts=aperture*(0.513+0.671*glare*glare);
    vec3 warmFilm=dispersed(warm,-1.039*u_p.z);
    vec3 mirror=vec3(0.0);
    // Each pair of surfaces in the lens produces a different
    // magnification and coating colour along the same optical axis.
    const vec2 train[6]=vec2[6](
      vec2(-1.287,0.317),vec2(-1.063,0.057),vec2(-0.613,0.147),
      vec2(-0.571,0.019),vec2(-0.273,0.267),vec2(0.391,0.091));
    for(int i=0;i<6;i++){
      float j=float(i);
      vec2 h=hash22(vec2(37.9,j)+u_seed.xy);
      float where=train[i].x+0.129*(h.x-0.5);
      float size=train[i].y*(0.783+0.471*h.y);
      vec3 tint=mix(cyan,cool,0.079+0.79*h.x*h.x);
      vec3 film=mix(tint,warmFilm,0.153+0.669*h.y);
      mirror+=dewStop(p,axis,where,size*pupil,opticalPixel(),film,tint)*(0.009+0.059*h.x*h.x)/(1.0+3.19*size);
    }
    c+=mirror*ghosts*(0.347+1.431*u_complexity);
    // Meter the soft reflections separately from the small, bright
    // glints. Their footprint falls with distance and output size.
    return negativeLight(c,vec3(0),fn)+glintExposure(gleam,fn);
  }
`;

// The gap beneath this velvet traveller is eight pixels high, centred
// on source row 660. The lamp never touches the cloth. Dust in the
// house, grazing light on the nap and the return in the floorboards all
// use the same moving origin behind the hem.
export const FLARE_HORIZON = SPECTRAL_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  // Float two parcels of dust through the beam. Crossfade at rest in
  // the source frame so short loops keep the same initial composition.
  float footDust(vec2 q,float phase,vec2 drift,float pitch,float depth,float px) {
    float sum=0.0;
    float f=phase/TAU;
    for(int i=0;i<2;i++){
      float layer=float(i);
      float age=fract(f+0.5*layer)-0.5;
      float weight=0.5+0.5*cos(TAU*age);
      vec2 field=(q-age*drift)*pitch+u_seed.xz+vec2(53.1,89.7)*(depth+layer);
      vec2 id=floor(field);
      vec2 h=hash22(id+u_seed.yw);
      vec2 j=hash22(id.yx+u_seed.zx);
      vec2 where=0.161+0.678*h;
      vec2 d=(fract(field)-where)/pitch;
      float dust=0.59*u_complexity+0.393*u_p.z+0.059;
      float fill=smoothstep(0.911,1.091,j.y+0.73*dust);
      float size=depth*(0.00073+0.00103*j.x*j.x);
      float w=size*size+0.631*px*px;
      float distance=dot(d,d);
      float point=(size*size/w)*exp(-distance/w);
      float roll=1.0-smoothstep(0.11,0.159,sqrt(distance)*pitch);
      sum+=weight*roll*point*fill*(0.37+0.69*j.x);
    }
    return sum;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase();
    float travel=boundedTravel(1.151,1.027);
    vec2 lamp=lampOrbit(u_seed.y+1.579,t,travel);
    vec2 air=lampOrbit(u_seed.x+0.293,returnPhase(t),travel);
    float aspect=u_resolution.x/u_resolution.y;
    float horizon=0.143+0.319*u_p.x;
    float span=min(min(654.0/(1.0-horizon),273.0/horizon),1653.0/aspect);
    float visible=aspect*span;
    float centre=836.0+0.351*(1653.0-visible)*sin(u_seed.w);
    vec2 q=(fn-vec2(0.5,horizon))*vec2(visible,span);
    vec2 st=(vec2(centre,660.0)+vec2(q.x,-q.y))/vec2(1672.0,941.0);
    float lod=log2(max(1.0,span*filmPixel()));
    vec3 plate=textureLod(u_material,st,lod).rgb;
    vec3 cloth=textureLod(u_material,st,max(lod,3.19)).rgb;
    float width=min(0.339*visible,553.0);
    float x=width*(0.947*lamp.x+0.073*air.y);
    float px=opticalPixel();
    float aa=px*span;
    float strength=0.87+0.21*lamp.y+0.117*air.x;
    float tail=0.17+0.91*u_p.w;
    vec3 red=gel(u_pal[1]),orange=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 warm=mix(orange,light,0.419);
    vec3 white=mix(vec3(1),light,0.373);
    vec3 velvet=mix(red,dispersed(red,0.319),0.53);
    vec2 ray=q-vec2(x,0.731*air.x);
    float up=max(0.0,q.y-4.0);
    float h=max(0.0,-q.y-5.0);
    float floorLight=smoothstep(4.0,13.0+aa,-q.y);
    float drape=smoothstep(3.0,9.0+aa,q.y);
    float fall=exp(-up/173.0);
    float broad=bell(ray.x/(209.0+0.631*up));
    float row=bell(ray.x/(31.0+0.733*up));
    float fold=plate.r/(0.033+plate.r);
    float pile=clamp((plate.r+0.011)/(cloth.r+0.011),0.073,3.17);
    vec3 c=u_pal[0]*(0.211+0.331*fall);
    // A dim cross light catches the vertical pile several feet above
    // the floor. Preserve the texture of the folds even in deep red.
    float crossLight=bell((q.x+0.693*x+0.291*up)/291.0)*bell((up-219.0)*0.0039);
    crossLight*=0.163+1.679*u_complexity;
    c+=drape*velvet*plate.r*(1.473+1.631*crossLight+1.369*broad);
    c+=drape*fold*velvet*(0.049+0.133*crossLight);
    float grazingLight=fall*strength*(0.039+0.53*broad+1.319*row);
    c+=drape*fold*mix(orange,light,0.37*row)*grazingLight*(0.621+0.291*pile);
    float fringe=bell((q.y-6.7)/6.17);
    c+=warm*fringe*strength*(0.073*broad+0.47*row)*fold;
    // A grazing view of the boards. The reflected shaft narrows to
    // its source and grazes the scored surface in front of the hem.
    float centreline=ray.x+0.00019*h*x;
    float beam=bell(centreline/(13.9+0.529*h));
    float shine=bell(centreline/(3.91+0.33*h));
    float bounce=bell(centreline/(103.0+1.13*h));
    float wood=0.41*plate.r+0.59*plate.g;
    float streak=wood/(0.031+wood);
    float cuts=max(0.0,wood-dot(cloth.rg,vec2(0.41,0.59)));
    float fade=exp(-h/(83.0+107.0*tail))*strength;
    c+=floorLight*(velvet*plate.r+orange*wood)*(0.59+1.319*bounce);
    c+=floorLight*fade*streak*(warm*(0.319*bounce+0.791*beam)+light*shine*1.39);
    c+=floorLight*fade*cuts*white*(2.131*bounce+19.39*beam+47.19*shine);
    // The rest of the stage receives a much softer wash of scattered light.
    vec2 haze=q/vec2(273.0,173.0)+u_seed.wz;
    float fog=brush(haze+0.61*air)+0.371*brush(haze*1.913+0.373*lamp);
    float lit=exp(-length(ray)/129.0)*strength*(0.613+0.78*u_complexity);
    float extent=0.079+0.343*u_p.y;
    float smear=bell(ray.x/(9.131+extent*min(1431.0,visible)));
    c+=orange*tail*(0.197*lit+0.049*smear*bell(ray.y/69.0))*exp2(fog*0.979);
    float lift=0.037+0.511*u_p.z;
    vec2 drift=vec2(0.067+0.071*lamp.y,lift)*travel;
    vec2 field=q/span;
    float specks=footDust(field,t,drift,13.0,1.0,px);
    specks+=0.491*footDust(field,t,drift*1.319,7.13,1.931,px);
    float wake=(0.191+0.937*u_p.z)*bell(up/(61.0+329.0*u_p.z));
    float cloud=bell(ray.x/(61.0+up*0.179));
    vec3 key=mix(warm,white,0.179)*specks*wake*drape*(0.039+0.173*broad+2.437*cloud);
    // A thin line through the irregular opening and the much smaller
    // image of the lamp. Integrate across a pixel before metering it.
    float slit=penumbra(ray.y/span,2.417/span);
    float flare=penumbra(ray.y/span,0.89/span);
    float core=penumbra(ray.x/span,11.71/span);
    key+=strength*mix(orange,light,0.391)*smear*(0.093*slit+0.131*flare);
    key+=strength*warm*slit*bell(ray.x/53.7)*1.41;
    key+=strength*warm*0.367*exp(-length(ray)/23.0);
    c+=light*strength*bell(ray.y/11.97)*smear*0.039;
    vec3 screen=negativeLight(c,key,fn);
    // Resolve the image of the filament after the much wider red
    // return. Leave headroom as the slit approaches the lyric line.
    float beamWidth=0.419+1.039*u_p.y;
    float filament=penumbra(ray.y/span,1.213/span);
    float halo=penumbra(ray.y/span,5.53/span);
    float line=filament*exp(-abs(ray.x)/(159.0*beamWidth));
    vec3 sparkle=white*core*(0.239*halo+2.617*slit);
    sparkle+=light*smear*line*0.913;
    sparkle+=mix(white,light,0.731)*halo*bell(ray.x/91.7)*0.179;
    float limit=0.069+0.979*smoothstep(0.079,0.241,abs(fn.y-0.5));
    float lum=luma709(sparkle)*strength/limit;
    return screen+sparkle*(strength*inversesqrt(1.0+lum*lum));
  }
`;
