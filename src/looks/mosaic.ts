// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// Cut smalti and gold leaf. Read the joints and the individual chips
// from the same plate. A second, broader footprint sees recessed
// grout without turning every mark in the leaf into a deep crack.
export const MOSAIC_TESSERAE_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  float enamelHeight(vec2 pos,float lod) {
    vec3 c=textureLod(u_material,pos,lod).rgb;
    return log2(0.017+peak3(c));
  }
  vec2 arris(vec2 st,vec2 delta,float lod) {
    vec2 x=vec2(delta.x,0),y=vec2(0,delta.y);
    return vec2(enamelHeight(st+x,lod)-enamelHeight(st-x,lod),
                enamelHeight(st+y,lod)-enamelHeight(st-y,lod));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    vec2 size=vec2(textureSize(u_material,0));
    float tile=(u_p.x-0.03)/0.07;
    float hand=u_p.y, glint=u_p.z;
    float height=min(size.x/aspect,size.y)/(1.017+0.59*tile);
    vec2 field=height*vec2(aspect,1.0);
    vec2 anchor=vec2(0.73,0.417)+0.141*(hash22(u_seed.xy)-0.5);
    vec2 pos=(size-field)*anchor+field*vec2(fn.x,1.0-fn.y);
    vec2 st=pos/size;
    vec2 p=(pos-0.5*size)/size.y;
    float px=height*filmPixel();
    float lod=log2(max(1.0,px));
    vec3 c=textureLod(u_material,st,lod).rgb;
    vec3 enamel=textureLod(u_material,st,max(lod,2.71)).rgb;
    float crest=peak3(c);
    float grout=smoothstep(0.009,0.077,crest);
    float value=peak3(enamel);
    vec3 chroma=enamel/(0.013+value);
    float blue=smoothstep(0.031,0.53,chroma.b-chroma.r);
    float foil=smoothstep(0.057,0.331,chroma.r-chroma.g);
    float polished=smoothstep(0.143,0.861,c.g+0.331*c.b);
    float green=smoothstep(-0.149,0.39,chroma.g-chroma.r);
    float leaf=(1.0-blue)*(1.0-foil);
    // A broad edge catches a second highlight on the opposite face.
    vec2 cut=arris(st,max(2.73,1.39*px)/size,max(lod,1.53));
    vec2 chip=arris(st,max(1.13,0.69*px)/size,lod);
    float flake=log2((0.019+crest)/(0.019+value));
    vec2 bed=vec2(brush(p*5.193+u_seed.xz),brush(p*4.713+u_seed.yw));
    vec2 tilt=vec2(chroma.b-0.419,log2(value+0.017)+2.13);
    vec2 skew=0.081*tilt+0.113*bed;
    float depth=0.21+0.871*hand;
    vec2 slope=(0.183*cut+(0.069+0.123*u_complexity)*chip)*depth;
    vec3 normal=normalize(vec3(skew*depth-slope,1.0));
    vec3 eye=normalize(vec3(-0.237*p,1.0));
    vec3 ray=reflect(-eye,normal);
    float phase=lightPhase(),travel=boundedTravel(1.17,1.031);
    vec2 key=lampOrbit(1.53+0.113*u_seed.w,phase,travel);
    vec2 fill=lampOrbit(3.79+0.057*u_seed.z,-phase,travel);
    vec2 q=gelPoint(fn);
    float pass=q.x+0.371*q.y-0.427*key.x;
    float window=bell(2.37*pass);
    float returnLight=bell(3.73*(q.y+0.353*q.x+0.273*fill.x));
    float tiltAngle=0.397+0.317*key.y;
    vec2 reflection=turn(tiltAngle)*(ray.xy-vec2(0.329*key.x,-0.279+0.191*key.y));
    float width=0.079+0.021*min(5.0,px);
    float flash=bell(reflection.x/width)*bell(reflection.y*2.591);
    float strip=bell((reflection.x+0.153)/(0.047+0.013*min(5.0,px)))*bell((reflection.y-0.11)*2.29);
    vec3 lamp=normalize(vec3(-0.769+0.427*fill.y,-0.689+0.431*key.y,0.439));
    float facing=max(0.0,dot(normal,lamp));
    vec3 gold=dye(dispersed(u_pal[1],-0.109),gel(u_pal[2]),0.36);
    vec3 burnished=mix(gel(u_pal[3]),vec3(1),0.179);
    vec3 white=lampColour();
    vec3 lapis=dispersed(u_pal[2],3.119);
    vec3 olive=dispersed(u_pal[2],0.771);
    vec3 turquoise=dispersed(u_pal[2],1.939);
    vec3 vine=mix(olive,turquoise,green);
    // Creases in the leaf show the warm clay beneath. Its polished
    // outer faces return a much less saturated reflection of the room.
    vec3 leafTone=mix(gold,burnished,0.793*polished);
    vec3 body=mix(leafTone,vine,leaf);
    body=mix(body,lapis,blue);
    float albedo=exp2(0.843*log2(0.013+value)+flake*(0.573+0.397*hand));
    float fissure=smoothstep(0.021,0.53,c.g);
    albedo*=mix(1.0,0.171+0.391*fissure+0.297*polished,foil);
    float recess=0.331+0.669*grout;
    float lit=0.231+0.173*returnLight+facing*(0.273+0.379*window);
    vec3 enamelled=body*lit*albedo*recess;
    float hit=(0.113+0.79*window)*flash+0.317*strip*returnLight;
    float polish=0.107+0.227*leaf+0.971*foil;
    float brilliance=glint*polish*grout*(0.691+0.591*max(0.0,flake));
    float folds=bell((flake-0.173-0.293*fill.y)*4.91);
    // Reserve the small specular headroom for moving flashes.
    float gilded=foil*polished;
    float broad=lit*(0.261+0.417*facing);
    enamelled+=gilded*burnished*(0.117+0.573*polished)*broad;
    vec3 sparks=mix(body,white,0.637)*hit*brilliance;
    sparks+=white*gilded*folds*facing*glint*0.671;
    // Limit the combined light. A close crop may put an entire
    // gilded leaf in the text area instead of a few pin reflections.
    return lanternExposure(enamelled,glintExposure(sparks,fn),fn,1.103);
  }
`;
