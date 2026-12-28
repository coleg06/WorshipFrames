// SPDX-License-Identifier: Apache-2.0
import { LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';
import { LOOM_PROFILE, TEXTILE } from './textile.js';

// Pleats pinned along a heading, falling free below the tie. Carry
// both the projected fold and the length of silk feeding into it.
const DRAPE = glsl`
  float fallPitch(){return u_p.x/(0.627+0.293*u_complexity);}
  vec3 gather(vec2 p,float t){
    float travel=lightThrow(1.113,1.49);
    float slack=smoothstep(-0.61,0.813,0.193-p.y);
    float lean=breath(2.37+1.31*p.y,t,travel);
    float pull=breath(1.071+1.71*p.y,2.0*t,travel*0.613);
    float tension=0.291+0.71*u_p.y;
    float spread=1.0+0.757*tension*(slack-0.461);
    float arc=0.231*tension*sin(2.159*p.y+0.391*lean+2.73)-0.317*p.y;
    float bias=slack*tension*(0.117*lean+0.063*pull);
    float sway=0.073*tension*cos(4.379*p.x+1.491*p.y+0.47*pull);
    float x=(p.x+arc+bias+sway)/spread;
    float ease=0.137*sin(3.917*x+u_seed.z)+0.067*cos(9.73*x+1.71*p.y+u_seed.y);
    return vec3(x+ease*0.261,p.y-0.41*tension*ease,slack);
  }
`;
export const PIN_TUCKS = LOOM_PROFILE + LIGHT_THROW + DRAPE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float pitch=fallPitch();
    vec2 p=(fn-0.5)*warpSpan(clothScale())/clothScale();
    float t=lightPhase();
    vec3 q=gather(p,t);
    float strut=q.x/pitch;
    float bend=brush(vec2(3.17*q.x,0.693*p.y)+u_seed.xy);
    float skew=0.117*brush(vec2(1.33*strut,1.17*q.y)+u_seed.wz);
    float phase=TAU*(strut+0.137*bend+0.731*skew)+u_seed.z;
    float tension=0.189+0.137*bend;
    float section=cos(phase+0.163*sin(phase)+0.31*tension*sin(2.0*phase));
    float tuck=0.317*cos(phase*2.0+1.79+3.71*skew+0.431*p.y);
    float curl=sin(1.471*phase-2.73*p.y+2.133*bend);
    float seat=cos(strut*1.819+2.31*u_seed.x);
    float roll=0.713*section+0.517*tuck+0.137*curl+0.439*seat;
    float height=0.5+0.389*tanh(1.19*pitch*roll+0.191*bend);
    // First two harmonics of the length of cloth stored in the
    // roll, in units of a pleat. Keep this in phase with the ridge.
    float feed=0.297*sin(2.0*phase+0.33*sin(phase))+0.117*cos(phase);
    return survey(height,0.5+feed);
  }
`;
export const PLEATED_SILK = TEXTILE + LIGHT_THROW + DRAPE + glsl`
  // The brocade is a staggered repeat. Follow its two measured
  // translations, keeping the leaves upright across the join. Blend
  // only in the overlap and choose the footprint before wrapping.
  float damask(vec2 point,float footprint) {
    const mat2 mount=mat2(538.0,0.0,-193.0,437.0);
    const vec2 size=vec2(1672.0,941.0);
    vec2 f=fract(inverse(mount)*(size.y*point));
    vec2 w=smoothstep(vec2(0.39),vec2(0.61),f);
    vec2 q=0.5+(mount*f)/size;
    vec2 right=mount[0]/size;
    vec2 down=mount[1]/size;
    float lod=log2(max(1.0,footprint*size.y));
    float a=textureLod(u_material,q,lod).g;
    float b=textureLod(u_material,q-right,lod).g;
    float c=textureLod(u_material,q-down,lod).g;
    float d=textureLod(u_material,q-right-down,lod).g;
    float fibre=mix(mix(a,b,w.x),mix(c,d,w.x),w.y);
    return log2((0.109+fibre)/(0.109+0.326));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float scale=clothScale();
    vec2 p=(fn-0.5)*gateSpan()/scale;
    float t=lightPhase(),travel=lightThrow(1.137,1.49);
    float slide=breath(0.371,t,travel);
    float tilt=breath(2.17,t,travel);
    float lift=breath(4.09,t*2.0,travel*0.731);
    vec3 q=gather(p,t);
    vec2 sampleAt=toLoom(fn,scale);
    float z=altitude(sampleAt);
    vec2 slope=clothSlope(sampleAt,max(0.00313*scale,2.391*filmPixel()),scale);
    vec2 warp=normalize(vec2(-dFdy(q.x),dFdx(q.x)));
    TangentFrame frame=atThread(slope,warp);
    // The weave opens out at a crest and compresses on either flank.
    float feed=texture(u_lightField,sampleAt).b-0.5;
    float takeUp=fallPitch()*0.117*feed;
    vec2 st=vec2(1.25*(q.x-takeUp),-(q.y+0.073*(z-0.5)));
    float stretch=max(length(dFdx(st)),length(dFdy(st)));
    float area=max(stretch,filmPixel()/scale);
    float thread=damask(turn(-0.179)*st*2.317,area*2.617);
    vec2 dir=turn(0.37*slide)*vec2(-0.937,0.349);
    float rise=0.931+0.311*tilt;
    vec3 key=normalize(vec3(dir,rise));
    vec3 view=normalize(vec3(-p*0.193,1.0));
    float vis=occlusion(sampleAt,z,scale,dir,rise);
    vec3 halfWay=normalize(key+view);
    // A pixel crossing a narrow crease sees a spread of normals.
    // Integrate the lamp over that spread instead of returning a
    // pinprick from just one side of the fold.
    vec3 variation=fwidth(frame.n);
    float variance=dot(variation,variation);
    float spread=inversesqrt(1.0+5.713*variance);
    float lamp=shineAt(frame,halfWay,vec2(0.373,0.793));
    vec3 narrow=normalize(vec3(0.491+0.391*slide,-0.291+0.213*lift,1.0));
    float blade=shineAt(frame,narrow,vec2(0.313,0.751));
    float lit=dot(frame.n,key);
    float rim=1.0-smoothstep(0.113,0.73,dot(frame.n,view));
    float shade=0.097+0.903*smoothstep(0.341,0.625,z);
    float shaft=bell((p.y-0.31*p.x+0.319*tilt)*2.319);
    float field=bell((p.x-0.51*p.y-0.611*slide)*1.593);
    vec3 ink=gel(u_pal[1]),rose=gel(u_pal[2]),shell=gel(u_pal[3]);
    vec3 pigment=mix(ink*ink,rose,0.17+0.791*shade);
    float soft=0.009+0.047*shade+0.177*max(0.0,lit)*vis;
    // Reversing the weave on a sprig makes its return change
    // direction. Against the key it can appear darker than the silk.
    float coat=exp2(0.717*thread);
    float aspect=0.673+0.853*smoothstep(-0.23,0.313,dot(frame.weft,halfWay));
    float spark=exp2(aspect*thread);
    vec3 c=pigment*soft*(0.149+0.313*field+0.391*shaft)*coat;
    float keyBand=bell((p.y-0.27*p.x+0.279*slide-0.23)*7.17);
    float sweep=bell((p.y+0.37*p.x+0.173*tilt+0.17)*3.771);
    float wash=0.179+0.431*shaft+0.273*field;
    float glint=(0.413*lamp*vis*wash+0.143*blade*field*shade)*u_p.z;
    glint+=0.713*u_p.z*(lamp*keyBand*vis+blade*sweep*shade)*shade;
    vec3 tip=mix(rose,shell,0.671);
    glint*=spread;
    c+=tip*glint*spark;
    c+=ink*(0.007+0.037*rim*shade)*coat;
    c+=rose*rim*shaft*shade*(0.013+0.051*u_p.z)*spark;
    // A flag just outside the camera cuts the diagonal warm key.
    float flag=smoothstep(-0.427,0.451,p.y+0.547*p.x-0.139*lift+0.17*z);
    float cut=0.413+0.631*flag+0.53*keyBand;
    // A passing strip light rakes across the pleats. Only one side
    // of each ridge returns the lamp to the camera at a time.
    vec3 bounce=reflect(-view,frame.n);
    float x=dot(bounce.xy,dir)-0.593-0.237*tilt;
    float width=length(vec2(0.317,1.157*fwidth(x)));
    float strip=bell(x/width)*0.317/width;
    float falloff=bell((p.y+0.573*p.x-0.117*slide-0.113)*4.917);
    // At grazing incidence the strip subtends less of the visible
    // hemisphere. Fade the projected area before the reflection
    // crosses the back plane of the cloth.
    float projected=max(0.0,bounce.z);
    float lampFace=strip*(0.109+0.793*falloff)*projected*projected;
    lampFace*=vis*shade*spread;
    c*=1.23*cut*(0.963-0.143*tilt);
    c+=lampFace*mix(rose,shell,0.763)*u_p.z*0.457*mix(coat,spark,0.519);
    return exposure(c,min(0.713,glint+0.13*rim+0.273*lampFace),fn);
  }
`;
