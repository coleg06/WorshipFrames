// SPDX-License-Identifier: Apache-2.0
import { STAND } from './light-table.js';
import { FINE_DUST } from './still-life.js';
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';

// Behind the glass, two depths of wind-blown foliage cut across the sun.
// The channels store transmittance, sky fill and the haze in the room.
export const TERRACE = STAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=(fn-0.5)*roomSize();
    float phase=lightPhase(),travel=sweepDistance();
    float sway=swingAt(2.63,phase,travel);
    float wind=swingAt(0.83,phase,travel);
    float eddy=swingAt(1.913,2.0*phase,travel);
    vec2 drift=vec2(0.153*wind+0.061*eddy,0.137*sway);
    vec2 branch=p+drift+u_seed.xw;
    float air=brush(branch*vec2(2.71,4.21));
    float canopy=brush((branch+0.031*eddy+0.067*air)*vec2(6.71,7.43));
    float leaves=brush((p-0.71*drift+0.017*canopy)*vec2(11.77,13.79)+u_seed.yw);
    float twigs=0.247+1.51*u_complexity;
    float dapple=0.41*canopy+0.37*leaves;
    float openSky=smoothstep(-0.27,0.53,twigs*dapple+0.71*air+0.053*sway);
    float light=bell(3.39*(p.x-0.61*p.y-0.51+0.279*sway+0.139*twigs*canopy));
    float rays=0.5+0.471*brush((p+drift)*vec2(3.01,7.11));
    return vec3(openSky,light,clamp(rays,0.0,1.0));
  }
`;

// Glass and mortar stay fixed. In the measured projection of the wall,
// resolve the front and back surfaces and follow the displaced ray out
// to the garden. The narrowest moulded ridges use the resolved relief.
export const PRESSED = STAND + FILM_PIXEL + FINE_DUST + glsl`
  vec2 mould(vec2 pos) {
    float x=pos.x-0.005*(pos.y-471.0);
    const float joints[8]=float[8](-311.0,260.0,669.0,980.0,1228.0,1431.0,1594.0,1737.0);
    float u=0.0;
    for(int i=0;i<7;i++){
      u+=clamp((x-joints[i])/(joints[i+1]-joints[i]),0.0,1.0);
    }
    float top=219.0+0.084*x;
    float bottom=724.0-0.061*x;
    return vec2(u,(pos.y-top)/(bottom-top));
  }
  float glassValue(vec2 uv,float lod){
    return log2(0.014+luma709(textureLod(u_material,uv,lod).rgb));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 size=vec2(textureSize(u_material,0));
    float ratio=u_resolution.x/u_resolution.y;
    float aperture=1.0/(1.0+1.913*(u_p.x-0.10));
    float fit=min(size.y,size.x/ratio)*aperture;
    vec2 field=fit*vec2(ratio,1.0);
    vec2 margin=size-field;
    float portrait=1.0-smoothstep(0.571,1.631,ratio);
    float wide=smoothstep(1.777,3.43,ratio);
    vec2 anchor=vec2(0.717+0.166*portrait,0.173+0.327*wide);
    vec2 pos=margin*anchor+vec2(fn.x,1.0-fn.y)*field;
    vec2 st=pos/size;
    float px=filmPixel()*fit;
    float lod=log2(max(1.0,px));
    vec3 glass=textureLod(u_material,st,lod).rgb;
    vec3 fill=textureLod(u_material,st,max(4.69,lod)).rgb;
    float value=luma709(glass),base=luma709(fill);
    float relief=log2((0.011+value)/(0.011+base));
    vec2 block=mould(pos);
    vec2 v=fract(block)-0.5;
    vec2 seam=0.5-abs(v);
    float inner=min(seam.x,seam.y);
    float weight=smoothstep(0.029,0.059+0.0019*px,inner);
    float lip=bell((inner-0.061)/0.031);
    vec2 sampleStep=(5.09+0.53*px)/size;
    float level=max(2.57,lod);
    vec2 fine=vec2(
      glassValue(st+vec2(sampleStep.x,0),level)-glassValue(st-vec2(sampleStep.x,0),level),
      glassValue(st+vec2(0,sampleStep.y),level)-glassValue(st-vec2(0,sampleStep.y),level));
    // Broad waves pressed into one face form weak cylindrical lenses.
    // The second pressing runs in the opposite direction.
    vec2 pattern=hash22(floor(block)+u_seed.xz);
    vec2 wave=turn(0.37+1.411*pattern.x)*v;
    vec2 bend=0.191*vec2(sin(7.77*wave.y+pattern.y),sin(7.491*wave.x));
    float detail=0.339+1.321*u_complexity;
    vec3 normal=normalize(vec3(0.151*detail*fine+bend+0.587*v*lip,1.0));
    vec3 eye=normalize(vec3(0.53*(st.x-0.861),0.33*(st.y-0.519),-1.0));
    vec3 front=refract(eye,normal,0.659);
    vec3 back=normalize(vec3(-bend.yx*0.461,1.0));
    vec3 outgoing=refract(front,back,1.517);
    vec2 p=(st-0.5)*vec2(1.777,-1.0);
    vec2 change=outgoing.xy/max(0.317,-outgoing.z)-eye.xy/(-eye.z);
    vec2 direction=change*vec2(1.0,-1.0)*u_p.y;
    vec2 view=0.5+(p+0.917*direction)/roomSize();
    vec3 sky=texture(u_lightField,view).rgb;
    float t=lightPhase(),travel=sweepDistance();
    float gust=swingAt(0.741,t,travel),wind=swingAt(2.91,t,travel);
    vec2 lamp=vec2(0.873,0.391);
    vec3 plume=texture(u_lightField,0.5+p/roomSize()).rgb;
    float distance=length((p-lamp)*vec2(1.0,1.37));
    float beam=bell((p.y-0.533*p.x+0.047+0.137*wind)*9.13)*bell((p.x-0.53)*1.731);
    float sun=bell(1.81*distance);
    float falloff=0.191+0.91*sun;
    float air=(0.011*sun+0.027*beam)*(0.33+plume.z)*(0.71+0.237*gust);
    float depth=0.39+0.813*u_p.y;
    float sparkle=smoothstep(0.19,2.53,relief)*smoothstep(0.03,0.311,value);
    float opening=(0.061+1.139*sky.x+0.611*sky.y)*depth;
    float key=0.391+0.871*opening;
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),sunlight=gel(u_pal[3]);
    vec3 tint=mix(cool,warm,smoothstep(0.017,0.261,base));
    // Colour the sunlight and reflections with the actual gels. A
    // nearly neutral set leaves the air and the clear areas neutral.
    vec3 gold=mix(warm,sunlight,0.71);
    float chroma=peak3(warm)-min(warm.r,min(warm.g,warm.b));
    vec3 transmitted=tint*value/max(0.43,luma709(tint));
    // Only retain the plate's natural colour where the transmitted
    // light and the original daylight have the same hue.
    vec3 daylight=glass-vec3(value);
    vec3 chromatic=tint-vec3(luma709(tint));
    float correlation=dot(daylight,chromatic)*inversesqrt(max(0.000013,dot(daylight,daylight)*dot(chromatic,chromatic)));
    float natural=0.437*smoothstep(0.149,0.783,chroma)*smoothstep(0.33,0.97,correlation);
    vec3 dyed=mix(transmitted,glass,natural);
    vec3 mortar=mix(vec3(value),transmitted,0.097);
    // The direct beam moves behind the wall. Opaque joints only see
    // the reflected room light, never the full change in transmission.
    vec3 c=mix(0.589*mortar,key*dyed,weight);
    c+=weight*falloff*(0.053*cool+0.217*gold*sky.y)*(0.149+base)*opening;
    // Stronger bevel lighting reveals the whole return and light
    // caught inside the raised rim, including where the sun is hidden.
    float bevel=lip*weight*(0.43+smoothstep(-0.571,0.731,relief));
    float glint=0.29+0.39*sky.x+0.231*sky.y;
    c+=bevel*glint*u_p.z*(0.173*gold+0.067*tint)*falloff;
    c*=exp2(0.941*lip*weight*(u_p.z-0.397));
    float flash=(0.161+0.931*sky.x)*sparkle*weight*u_p.z;
    float specular=bell(9.3*(direction.x-0.167*gust))*bell(6.3*(direction.y-0.213*wind));
    c+=gold*flash*(0.437+2.11*specular+0.61*lip);
    c+=gold*(air+dustAt(p,t,filmPixel()*fit/size.y,0.61*u_complexity)*(0.067+0.47*beam));
    c=balanceGel(c,tint,fn);
    // Only the direct sun and pinpoints in deep folds are brighter
    // than the diffuse image. Meter the incoming cone at the glass
    // so the strongest light falls outside the central panes.
    float hot=spot((pos-vec2(1593.0,71.0))/vec2(198.0,193.0-81.0*portrait));
    float point=smoothstep(1.19,2.97,relief)*smoothstep(0.113,0.51,value);
    float shoulder=0.117+(0.713-0.33*portrait)*hot+0.487*point;
    float y=max(luma709(c),0.739*peak3(c))/shoulder;
    return c*(1.0+0.059*y)*inversesqrt(1.0+y*y)+0.031*u_pal[0];
  }
`;
