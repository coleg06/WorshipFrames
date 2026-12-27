// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// A fixed bas-relief in the form of drapery, cut into veined marble.
// The pleats gather towards an off-frame pin. A light travelling along
// the carving moves the shadows without stretching the mineral veins.
export const MARBLE_RELIEF_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  float carving(vec2 p,vec2 pin,float pleats) {
    vec2 local=pin-p;
    float span=length(local);
    // The drape relaxes into longer folds below the gathered edge.
    float slack=0.071*span*sin(3.37*span+0.613*u_seed.w)
               +0.061*u_p.z*sin(4.17*local.x+2.317*local.y);
    float angle=atan(local.x+slack,max(0.001,local.y));
    float sag=0.391*sin(3.21*span+u_seed.y)+0.237*cos(5.11*p.x+3.53*p.y);
    float sweep=angle*pleats+span*2.237+sag;
    float fold=sin(sweep)+0.521*sin(1.719*sweep+2.07*span);
    float tuck=cos(sweep*2.91-0.497*span);
    float body=sqrt(0.121+(1.49+fold)*(1.49+fold));
    float crease=bell((fold+0.799)*2.91);
    float crest=fold+0.047*body+0.091*tuck*u_p.z-0.099*crease;
    float height=0.0317*span*crest+0.0613*sin(4.71*p.y+1.59*p.x+sag);
    return height*u_p.x;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=vec2(textureSize(u_material,0));
    float aspect=u_resolution.x/u_resolution.y;
    float height=0.837*min(size.x/aspect,size.y);
    vec2 random=hash22(u_seed.xw);
    vec2 pivot=0.391+0.217*random;
    vec2 field=height*vec2(aspect,1.0);
    vec2 st=((size-field)*pivot+field*vec2(fn.x,1.0-fn.y))/size;
    vec2 p=framePoint(fn);
    float wide=smoothstep(1.83,4.67,aspect);
    float scale=1.0/(1.0+0.991*wide);
    vec2 q=p*scale;
    vec2 pin=vec2(min(0.701,aspect*0.411),0.791)+0.181*(random-0.5);
    float pleats=(13.17+11.37*u_p.z)*sqrt(wfDensity());
    float h=carving(q,pin,pleats);
    // The same mineral layer intersects each fold at a slightly
    // different depth. Leave camera overscan for the steepest cut.
    float slice=0.067*h*inversesqrt(0.021+h*h);
    st+=(height/size)*vec2(0.453,0.919)*slice;
    float px=opticalPixel()*scale;
    const float stepSize=0.00237;
    vec2 dx=vec2(max(stepSize,px*0.59),0.0);
    vec2 gradient=vec2(carving(q+dx,pin,pleats)-carving(q-dx,pin,pleats),
                       carving(q+dx.yx,pin,pleats)-carving(q-dx.yx,pin,pleats))/(2.0*dx.x);
    float t=lightPhase(),travel=boundedTravel(1.097,1.037);
    vec2 key=lampOrbit(2.37+0.137*u_seed.w,t,travel);
    vec2 fill=lampOrbit(5.49+0.073*u_seed.x,-t,travel);
    // Slide the light across the stone at a low, nearly constant
    // elevation. Changing its bearing should not flatten the carving.
    vec2 axis=normalize(vec2(-0.919+0.179*key.y,0.329+0.431*key.x));
    float elevation=0.391+0.037*key.y;
    vec3 lamp=vec3(axis*sqrt(1.0-elevation*elevation),elevation);
    vec3 normal=normalize(vec3(-gradient,1.0));
    float gloss=0.137+0.831*max(0.0,dot(lamp,normal));
    float bright=bell(3.719*length(normal-normalize(lamp+vec3(0,0,1))));
    // Compare the ray to the height of the next folds, widening
    // the penumbra in proportion to occluder distance.
    float shadow=1.0;
    float scaleAt=length(q-pin)/pleats;
    for(int i=0;i<9;i++) {
      float s=float(i);
      float d=scaleAt*(0.297+0.319*s+0.069*s*s);
      float cover=(carving(q+d*lamp.xy,pin,pleats)-h)/d;
      shadow=min(shadow,smoothstep(-0.273,0.391,lamp.z-cover));
    }
    vec2 side=vec2(1,0)*scaleAt*1.031;
    float nearMean=carving(q+side,pin,pleats)+carving(q-side,pin,pleats)
                  +carving(q+side.yx,pin,pleats)+carving(q-side.yx,pin,pleats);
    float occlusion=max(0.0,nearMean*0.25-h)/scaleAt;
    // The mineral line narrows on the inside of a recess.
    float slope=1.0+min(0.71,0.19*length(gradient));
    float lod=log2(max(1.0,height*filmPixel()*slope));
    vec3 stone=textureLod(u_material,st,lod).rgb;
    float salt=grainField(1.481*q,317.97);
    float mineral=luma709(stone);
    float vein=max(0.0,0.823-mineral);
    float brightness=exp2(-vein*(0.271+4.713*u_p.y)+0.057*salt);
    vec3 shade=gel(u_pal[1]),body=gel(u_pal[2]),ivory=lampColour();
    float patina=smoothstep(0.111,0.673,mineral);
    vec3 tint=mix(shade,body,patina);
    float bounce=max(0.0,dot(normal,normalize(vec3(0.719,-0.713,0.296))));
    float pool=bell((q.x+0.491*q.y+0.419*fill.x)*1.71);
    float cavity=1.0/(1.0+0.73*occlusion);
    float reflected=0.051+0.113*bounce*(1.0-0.61*pool);
    // Light returning from below the surface passes through the
    // stone twice. The longer return path in the hollows picks up
    // more of its colour than the short path at a polished crest.
    vec3 scatter=mix(vec3(1.0),shade,0.917);
    vec3 ambient=shade*scatter*reflected*cavity;
    float keyLight=(0.21+0.79*shadow)*(0.461+0.437*pool);
    vec3 keyTint=tint*mix(vec3(1.0),gel(u_pal[3]),0.781);
    vec3 diffuse=keyTint*gloss*keyLight*0.391;
    vec3 gleam=ivory*bright*0.097*keyLight;
    return lanternExposure((ambient+diffuse)*brightness,gleam,fn,1.079);
  }
`;
