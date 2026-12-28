// SPDX-License-Identifier: Apache-2.0
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';

// Resolve a thick oil ground at two scales. The broad underside of
// a knife stroke is dark, while the lifted crest catches the narrow
// light. The pigment remains registered to the ridges in the paint.
export const IMPASTO = RADIANCE + LIGHT_MOTION + LIGHT_THROW + FILM_PIXEL + glsl`
  float ridge(vec2 st,float mip) {
    return log2(0.079+textureLod(u_material,st,mip).g);
  }
  vec2 raised(vec2 st,vec2 dx,float mip) {
    vec2 x=vec2(dx.x,0.0),y=vec2(0.0,dx.y);
    return vec2(ridge(st+x,mip)-ridge(st-x,mip),ridge(st+y,mip)-ridge(st-y,mip));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    vec2 size=vec2(textureSize(u_material,0));
    float height=min(size.y,size.x/aspect)/(1.0+0.537*(u_p.x-0.6));
    vec2 field=height*vec2(aspect,1.0);
    vec2 pivot=vec2(0.631,0.559)+0.27*(hash22(u_seed.zy)-0.5);
    vec2 pos=(size-field)*pivot+field*vec2(fn.x,1.0-fn.y);
    vec2 st=pos/size;
    float px=filmPixel()*height;
    float lod=log2(max(1.0,px));
    float wet=u_p.z;
    float detail=0.313+1.319*u_complexity;
    float face=ridge(st,lod);
    float body=ridge(st,max(lod,4.917));
    float weight=0.29+u_p.y;
    float relief=(face-body)*weight;
    vec2 knife=raised(st,5.73/size,max(2.373,lod));
    vec2 bristle=raised(st,vec2(1.173+0.231*px)/size,lod);
    vec2 slope=knife*0.417+bristle*(0.313+0.617*detail);
    vec3 normal=normalize(vec3(-weight*slope,1.0));
    vec2 p=(pos-0.5*size)/size.y;
    float t=lightPhase(),travel=lightThrow(1.131,1.49);
    float slide=swingAt(0.417,t,travel);
    float shift=swingAt(2.017,t,travel);
    float tilt=swingAt(4.31,2.0*t,travel);
    // Key light rakes across the wet ridge, with a wider patch
    // bounced from a card on the shadow side.
    vec3 light=normalize(vec3(-0.89+0.291*shift,-0.61+0.411*slide,0.671));
    vec3 wash=normalize(vec3(0.379+0.29*tilt,0.317,0.139));
    vec3 eye=normalize(vec3(-0.291*p,1.0));
    vec3 h=normalize(light+eye);
    vec3 b=normalize(wash+eye);
    float thin=0.067+0.027*min(px,5.0);
    float r=length(h-normal);
    float shine=bell(r/thin)*(0.093/thin);
    float fill=bell(6.131*length(b-normal));
    vec2 q=turn(-0.59-0.113*tilt)*p;
    float pool=0.197+0.891*bell((q.x+0.139-0.51*slide)*2.671);
    float bounce=0.131+0.517*bell((q.y+0.331*shift)*3.29);
    vec3 shadow=gel(u_pal[1]),tone=gel(u_pal[2]),honey=gel(u_pal[3]);
    float swirl=brush((p+0.037*knife)*vec2(1.77,3.31)+u_seed.zx);
    float region=body+0.451*swirl+relief*0.287;
    vec3 colour=mix(shadow,tone,smoothstep(-0.691,-0.131,region));
    // On the last pass of the knife a lighter deposit stays on the
    // raised edge and breaks into fine dry streaks in the paint below.
    float streak=region+0.091*brush(11.37*p+u_seed.xy)+0.193*knife.y;
    float tip=smoothstep(-0.231,0.231,streak);
    colour=mix(colour,honey,tip*0.717);
    colour=pow(colour,vec3(1.497));
    float ambient=exp2(1.297*body+1.341*relief);
    float castShadow=smoothstep(-0.391,0.673,dot(light,normal)+0.719*relief);
    float graze=dot(normal,light);
    float bright=max(0.0,dot(normal,wash));
    float lit=pool*(0.119+max(0.0,graze)*0.571)*castShadow;
    vec3 c=colour*ambient*(0.039+lit+0.237*bounce*bright);
    c+=honey*wet*(pool*shine*1.97+bounce*fill*0.739);
    c+=honey*ambient*tip*(0.031+0.173*max(graze,0.0))*bounce;
    c=balanceGel(c,tone,fn);
    float limit=0.123+wet*(0.571*shine+0.131*fill);
    float density=luma709(c)/limit;
    return c*(1.0+0.059*density)*inversesqrt(1.0+density*density)+0.039*u_pal[0];
  }
`;
