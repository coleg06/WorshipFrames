// SPDX-License-Identifier: Apache-2.0
import { LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';
import { LOOM_PROFILE, TEXTILE } from './textile.js';

// Three unequal swells pass through a length of bias-cut silk.
// Pulling a corner taut gathers short creases into a deep trough
// on the opposite side. The highlight follows that changing normal.
const BIAS = glsl`
  mat2 bias(){ return turn(0.491+0.149*sin(u_seed.z)); }
  float pitch(){ return clothScale()*u_p.x/(0.727+0.547*u_complexity); }
`;
export const SWELLS = LOOM_PROFILE + LIGHT_THROW + BIAS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=bias()*((fn-0.5)*warpSpan(pitch()))/pitch();
    float t=lightPhase();
    float travel=lightThrow(1.173,1.49);
    float lift=breath(p.x*1.631+u_seed.z,t,travel);
    float sway=breath(p.x*2.37-1.173,t,travel*0.871);
    float pull=breath(2.331-1.937*p.x,2.0*t,0.719*travel);
    float bend=0.177*sin(2.713*p.x+0.771*lift+u_seed.x);
    float seam=brush(p*vec2(1.319,1.151)+u_seed.wz+vec2(0.117*lift,0.091*sway));
    float gather=0.173*lift+0.137*seam+0.079*pull;
    float y=p.y+bend+gather;
    float crease=sin(7.719*y+1.289*p.x+0.831*sway);
    float phase=10.91*y+0.717*crease-1.33*p.x+u_seed.w;
    float mainFold=sin(phase+0.17*sway*sin(phase));
    float sideFold=sin(1.739*phase+1.93*p.x-0.57*pull);
    float crimp=sin(2.713*phase-4.721*p.x+0.93*sway);
    float ease=0.19+0.81*bell(2.73*(p.x-0.331*sway+0.417*p.y));
    float strain=0.739*mainFold+0.217*sideFold+0.367*crease;
    float rib=0.097*crimp*(0.19+ease)+0.191*seam;
    float z=0.5+0.313*tanh(1.173*u_p.z*(0.937*strain+0.73*rib));
    return survey(z,0.5+0.591*gather);
  }
`;
export const SILK = TEXTILE + LIGHT_THROW + BIAS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float scale=pitch();
    vec2 p=(fn-0.5)*gateSpan()/scale;
    vec2 st=bias()*p;
    float px=filmPixel()/scale;
    vec2 sampleAt=toLoom(fn,scale);
    float z=altitude(sampleAt);
    vec2 slope=clothSlope(sampleAt,max(1.19*filmPixel(),0.0017*scale),scale);
    vec2 dir=transpose(bias())*vec2(1,0);
    float t=lightPhase();
    float travel=lightThrow(1.113,1.49);
    float sweep=breath(0.791,t,travel);
    float tilt=breath(2.213,t,travel);
    float glow=breath(-1.073,2.0*t,travel);
    float ease=texture(u_lightField,sampleAt).b-0.5;
    vec2 cloth=vec2(st.x+0.21*ease+0.191*(z-0.5),st.y+0.91*ease+0.227*(z-0.5));
    float area=px*length(vec3(slope,1));
    area=max(area,max(length(dFdx(cloth)),length(dFdy(cloth))));
    float grain=threadDetail(cloth*1.13,1.19*area,vec3(0,1,0),0.131);
    TangentFrame frame=atThread(slope,dir);
    vec3 n=frame.n;
    vec3 view=normalize(vec3(-p*0.19,1));
    vec2 along=turn(u_p.w+0.561*sweep)*vec2(1,0);
    float height=0.737+0.151*tilt;
    vec3 key=normalize(vec3(along,height));
    vec3 edge=normalize(vec3(-along+0.31*dir,0.339+0.093*glow-0.097*tilt));
    float clear=occlusion(sampleAt,z,scale,along,height);
    float ambient=0.133+0.867*smoothstep(0.197,0.726,z);
    float face=0.37+0.63*max(0.0,dot(n,key));
    vec3 halfWay=normalize(view+key);
    float keyLight=shineAt(frame,halfWay,vec2(0.317,0.717));
    float gloss=shineAt(frame,halfWay,vec2(0.107,0.417));
    float returnLight=shineAt(frame,normalize(view+edge),vec2(0.219,0.613));
    vec3 ray=reflect(-view,n);
    float reflected=dot(ray.xy,along)+0.119*st.x-0.037*tilt;
    float fold=bell((reflected-0.611)/0.241);
    float width=length(vec2(0.103,1.093*fwidth(reflected)));
    float filament=bell((reflected-0.437)/width)*0.103/width;
    float flag=bell((dot(ray.xy,dir)-0.381*glow)*1.737);
    float strip=(0.217+0.783*flag)*(fold+1.17*filament)*smoothstep(-0.191,0.39,ray.z);
    // A long overhead strip grazes the crest. Its reflection is thin
    // along the warp, with a broader return where the weft faces it.
    vec2 crossLight=vec2(-dir.y,dir.x);
    float trace=dot(ray.xy,crossLight)-0.37-0.213*tilt;
    float sigma=length(vec2(0.137,1.179*fwidth(trace)));
    float streak=bell(trace/sigma)*0.137/sigma;
    streak*=bell((dot(ray.xy,dir)+0.173*glow)*1.49)*smoothstep(-0.21,0.39,ray.z);
    streak*=0.197+0.803*bell((st.x+0.311*sweep)*1.731);
    float rim=pow(1.0-clamp(dot(n,view),0.0,1.0),1.737);
    vec3 ink=gel(u_pal[1]),mid=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 dyeColor=mix(ink*ink,mid,smoothstep(0.197,0.739,z));
    float sheen=u_p.y;
    vec3 diffuse=dyeColor*ambient*(0.021+0.103*face*clear)*exp2(0.811*grain);
    vec3 silk=mix(mid,white,0.717);
    vec3 c=diffuse+ink*(0.009+0.049*rim);
    float light=(0.071+0.929*clear)*(0.217*keyLight+0.473*gloss+0.479*strip)+0.223*streak*ambient;
    float back=(0.213+0.787*ambient)*(0.131*returnLight+0.091*rim);
    c+=sheen*(light*silk+back*mid)*exp2(0.897*grain);
    return exposure(c,min(0.57,sheen*light),fn);
  }
`;
