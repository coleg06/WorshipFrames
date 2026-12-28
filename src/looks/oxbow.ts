// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';
import { WIND_SHALLOWS } from './shallows.js';

export const RIVER_REFLECTIONS_SOURCE = WIND_LOCATION + WIND_SHALLOWS + glsl`
  float channel(vec2 q,vec3 film){
    // Steel-blue open water forks around overhanging grasses. Use the
    // blue to red ratio for the fine edges and the bank for the deep
    // conifer reflections where almost no blue survives.
    vec2 px=q*vec2(1672,941);
    float cool=film.b-max(film.r*1.031,film.g*1.008);
    float clear=smoothstep(0.002,0.021,cool);
    float line=395.0+53.0*(1.0-smoothstep(804.0,1280.0,px.x));
    line+=67.0*(1.0-smoothstep(757.0,911.0,px.x));
    line+=11.0*(1.0-smoothstep(478.0,642.0,px.x));
    line+=246.0*(1.0-smoothstep(353.0,557.0,px.x));
    float overhang=smoothstep(-4.0,21.0,px.y-line);
    float left=540.0-235.0*smoothstep(587.0,831.0,px.y);
    float right=1273.0-187.0*bell((px.y-571.0)/112.0);
    float bed=smoothstep(0.0,51.0,min(px.x-left,right-px.x));
    float mask=mix(clear,max(clear,bed),overhang*(1.0-smoothstep(0.003,0.014,film.g-film.b)));
    return mask*smoothstep(-5.0,7.0,px.y-line+26.0*clear);
  }
  vec3 runoff(vec2 q,vec3 blue,float aa,float veil){
    float depth=max(q.y-0.414,0.0);
    float run=smoothstep(0.013,0.44,depth);
    MirrorRay ray=poolRay(q,0.414,0.103,12.71,0.529,0.343,0.913,0.947);
    float spread=2.31+4.131*ray.rough+aa*941.0;
    vec2 hit=ray.hit;
    vec3 woods=landscapeAt(vec2(hit.x,max(hit.y,0.012)),spread);
    vec3 sky=vec3(0.194,0.341,0.52)*(0.931+0.481*veil);
    vec3 air=mix(woods,sky,1.0-smoothstep(-0.047,0.167,hit.y));
    // Resolve the shortening wavelets in the near field. Control the
    // projection footprint explicitly so a crest fades out in the distance.
    float pitch=0.113+depth;
    vec2 surface=vec2(gate*(q.x-0.5),1.0)*0.315/pitch;
    vec2 current=vec2(surface.x*26.5,surface.y*104.6);
    float period=cycle();
    vec2 ages=fract(vec2(period,period+0.5))-0.5;
    float fade=0.5-0.5*cos(period*TAU);
    vec2 blend=normalize(vec2(fade,1.0-fade));
    float passes=aa*33.0/(pitch*pitch);
    float glimmer=catspaw(current+u_seed.xy,vec2(4.71,3.39),ages,blend);
    float streak=catspaw(current*2.231+0.581*glimmer+u_seed.yx,vec2(-9.13,7.91),ages,blend);
    float cap=glimmer*inversesqrt(1.0+passes*passes);
    cap+=0.719*streak*inversesqrt(1.0+5.0*passes*passes);
    float foam=0.629*ray.foam+1.37*cap;
    float ridge=smoothstep(0.131,1.13,foam);
    float fresnel=ray.fresnel;
    // The low eye catches sky in the ripples and sees dark river
    // through the troughs. Only the shallow, sun-facing normals pick
    // up glints from the break in the treeline around the far bend.
    vec3 pool=mix(vec3(0.0061,0.027,0.026),gel(u_pal[1])*0.041,0.29);
    float gloss=0.077+0.223*fresnel+0.093*ridge;
    float golden=spot((hit-vec2(0.888,0.131))*vec2(5.79,3.21));
    vec3 c=mix(pool,blue,0.519+0.379*sqrt(fresnel));
    c=mix(c,air,gloss*(0.279+0.721*run));
    c*=exp2(0.247*foam*(0.281+0.719*run));
    c+=vec3(1.0,0.649,0.289)*golden*pow(ridge,3.0)*0.143;
    return c*u_p.y;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float crop=coverage(aspect);
    float width=(u_p.x-0.28)/0.31;
    float focal=crop*(1.007+0.379*width);
    float end=0.5/focal;
    float margin=end*aspect/gate;
    float x=clamp(0.602+0.066*width,margin,1.0-margin);
    float y=clamp(0.537+0.066*width,end,1.0-end);
    vec2 q=filmGate(fn,focal,vec2(x,y));
    float aa=filmPixel()/focal;
    vec3 plate=landscapeAt(q,aa*941.0);
    vec2 p=metres(q);
    float veil=windAt(p*vec2(3.1,12.14),0.897);
    float cloud=windAt(p*vec2(6.73,26.38)+0.723*veil,1.67);
    float reach=0.319+0.13*q.x+0.037*veil;
    float fog=bell((q.y-reach)*16.31)*exp2(1.79*veil+0.697*cloud);
    float canopy=bell((q.y-0.231-0.031*cloud)*9.1);
    float sun=spot((q-vec2(0.97,0.116))*vec2(3.78,3.57));
    vec3 tint=mix(vec3(0.319,0.571,0.809),gel(u_pal[2]),0.296);
    vec3 honey=vec3(1.0,0.601,0.187);
    vec3 forest=skylight(plate,0.367);
    float water=channel(q,plate);
    if(water>0.0)forest=mix(forest,runoff(q,forest,aa,veil),water);
    float light=smoothstep(0.015,0.172,plate.r-plate.b*0.719);
    forest*=0.877+0.361*sun;
    forest+=honey*sun*(0.076+0.056*veil+0.029*cloud+0.612*light);
    forest*=vec3(0.871,0.947,0.971);
    forest+=mix(tint,honey,sun*0.493)*(0.052*fog+0.026*canopy*exp2(2.07*veil));
    float shoulder=0.241+0.271*smoothstep(0.319,0.59,length(fn-0.5));
    return forest*(0.761+0.487*sun)/(1.0+luma709(forest)/shoulder);
  }
`;
