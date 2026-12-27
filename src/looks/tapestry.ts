// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// Weft-faced wool. The picture and the individual fibres share the
// same material coordinates. The top hangs from a rail, while air
// lifts longer sections of the cloth near the free edge.
export const WOVEN_TAPESTRY_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  float hanging(vec2 p,vec2 wind,float pitch) {
    float reach=smoothstep(-0.063,1.17,p.y);
    float wave=dot(wind,vec2(cos(4.13*p.x+1.97*p.y),sin(4.13*p.x+1.97*p.y)));
    float bow=0.059*reach*wave+0.023*sin(3.37*p.y+u_seed.x);
    float fold=(p.x+bow)*pitch+u_seed.y;
    float roll=sin(fold)+0.39*sin(1.73*fold+3.17*p.y+u_seed.z);
    float body=roll*(0.43+0.24*reach)/pitch;
    return body+0.061*wave*reach;
  }
  float threadHeight(vec2 st,float lod) {
    return log2(0.007+luma709(textureLod(u_material,st,lod).rgb));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    vec2 size=vec2(textureSize(u_material,0));
    vec2 rnd=hash22(u_seed.zy);
    float thread=(u_p.x-0.012)/0.033;
    float relief=u_p.y, motif=u_p.z;
    float wide=smoothstep(2.19,5.33,aspect);
    float zoom=mix(0.963-0.269*thread,0.988-0.053*thread,wide);
    float height=zoom*min(size.y,size.x/aspect);
    vec2 field=height*vec2(aspect,1.0);
    // Keep the little sun and the near ridgeline on the same crop.
    vec2 anchor=vec2(0.797,0.314);
    vec2 target=vec2(0.69+0.117*rnd.x,mix(0.33+0.037*rnd.y,0.259,wide));
    vec2 pos=clamp(size*anchor-field*target,(size-field)*0.207,(size-field)*0.831);
    pos+=field*vec2(fn.x,1.0-fn.y);
    vec2 p=(pos-vec2(0.5*size.x,0.0))/size.y;
    float t=lightPhase(),travel=boundedTravel(1.081,1.017);
    vec2 wind=lampOrbit(0.317*u_seed.w,t,travel);
    vec2 card=lampOrbit(1.89+0.141*u_seed.z,-t,travel);
    float pitch=14.07*sqrt(wfDensity());
    float h=hanging(p,wind,pitch);
    vec2 dx=vec2(0.003,0.0);
    vec2 slope=vec2(hanging(p+dx,wind,pitch)-hanging(p-dx,wind,pitch),
                    hanging(p+dx.yx,wind,pitch)-hanging(p-dx.yx,wind,pitch))/(2.0*dx.x);
    // A slightly off-axis view reveals more yarn on the outside of
    // each fold. Leave the selvedge within the camera's overscan.
    vec2 inset=pos*(1.0-pos/size)/size.y;
    vec2 view=vec2(0.113,0.059)+0.161*(p-vec2(0,0.5));
    vec2 shift=-view*h+vec2(0.009*slope.x,0.0021*slope.y);
    pos+=size.y*shift*smoothstep(vec2(0),vec2(0.091),inset);
    vec2 st=pos/size;
    float px=filmPixel()*height;
    float lod=log2(max(1.0,px*(1.0+0.217*abs(slope.x))));
    vec3 wool=textureLod(u_material,st,lod).rgb;
    vec3 dyeLot=textureLod(u_material,st,max(2.89,lod)).rgb;
    float bulk=log2(0.007+luma709(dyeLot));
    float nap=log2(0.007+luma709(wool))-bulk;
    vec2 stepAt=vec2(max(1.379,0.631*px))/size;
    float across=threadHeight(st+vec2(stepAt.x,0),lod)-threadHeight(st-vec2(stepAt.x,0),lod);
    float along=threadHeight(st+vec2(0,stepAt.y),lod)-threadHeight(st-vec2(0,stepAt.y),lod);
    vec3 normal=normalize(vec3(-slope-vec2(across,along)*(0.031+0.187*relief),1.0));
    vec3 key=normalize(vec3(-0.781+0.317*card.x,-0.739+0.369*wind.x,0.59+0.179*card.y));
    vec3 fill=normalize(vec3(0.631,-0.371,0.319));
    float sheen=max(0.0,dot(key,normal));
    float back=max(0.0,dot(fill,normal));
    float r=fn.x-0.387*fn.y;
    float pool=bell((r-0.237+0.319*card.x)*3.17);
    float wall=bell((fn.x+0.613*fn.y-0.891+0.431*wind.y)*4.17);
    float charcoal=smoothstep(-0.21,0.171,(dyeLot.b-dyeLot.r)/(0.019+peak3(dyeLot)));
    float yellow=smoothstep(0.113,0.539,dyeLot.g/(0.029+dyeLot.r));
    vec3 ochre=gel(u_pal[2]),flax=gel(u_pal[3]);
    vec3 madder=dispersed(u_pal[2],-0.839);
    vec3 indigo=dispersed(u_pal[2],3.091);
    vec3 warm=mix(madder,mix(ochre,flax,0.219),yellow);
    vec3 ink=mix(warm,mix(indigo,flax,0.17*smoothstep(-5.0,-2.0,bulk)),charcoal);
    vec3 tint=mix(mix(ochre,flax,0.331),ink,0.143+0.857*smoothstep(0.0,0.69,motif));
    float yarn=exp2((bulk+2.09)*(0.193+0.681*motif)+nap*(0.27+0.761*relief));
    float diffuse=0.081+0.117*back+sheen*(0.137+0.273*pool);
    float shadow=smoothstep(-0.077,0.037,h);
    float brightness=0.71+0.43*shadow;
    float honey=yellow*(1.0-charcoal)*smoothstep(-3.73,-0.831,bulk)*smoothstep(0.0,0.69,motif);
    vec3 c=tint*yarn*brightness*diffuse;
    c*=1.0-0.33*honey;
    // Soft highlights on the raised pile pick up the colour of the key.
    float edge=bell(2.93*(dot(normal,normalize(key+vec3(0,0,1)))-1.0));
    float lint=max(0.0,nap+0.13);
    vec3 light=mix(tint,flax,0.317)*wall*edge*(0.017+0.071*lint*relief);
    float flash=honey*(0.121+0.53*relief)*max(nap+0.137,0.0);
    return lanternExposure(c,light+flax*flash*sheen,fn,1.191);
  }
`;
