// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { BOUNDED_LIGHT } from './light-motion.js';
import { RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

// A wave traced by the tips of optical filaments. Each row of the
// array follows the same signal with a short delay, falling out of
// focus in front of and behind the plane of the lens.
export const EQUALIZER = RADIANCE + BOUNDED_LIGHT + glsl`
  float profile(float d,float width,float blur) {
    float w=length(vec2(width,blur));
    return bell(d/w)*width/w;
  }
  float amplitude(float x,float phase,float span,float offset) {
    float f=x+0.031*offset;
    float fundamental=swingAt(7.31*f+offset,phase,span);
    float swell=swingAt(3.31*f-0.617*offset,-phase,span);
    float detail=swingAt(23.7*f+offset,2.0*phase,span);
    float overtone=swingAt(56.1*f+2.311*offset,-3.0*phase,span);
    float crest=0.41+0.21*fundamental+0.193*swell;
    float level=0.117*detail+0.063*overtone+0.051*detail*overtone;
    return 0.019+(0.179+0.449*u_p.x)*max(0.031,crest+u_p.y*level);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase();
    float span=boundedTravel(1.97,1.197);
    vec2 p=framePoint(fn);
    float px=opticalPixel();
    float sweep=swingAt(0.279,t,span);
    float gust=swingAt(-1.31,t,span);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 mist=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(mist,vec3(3.751,1.391,1.479)));
    vec3 c=u_pal[0]*0.493;
    float curve=0.079*cos(p.x*3.73+0.83*gust)-0.171;
    vec3 wash=dye(a,b,0.5+0.499*sin(2.317*p.x-0.97*gust+u_seed.x));
    c+=wash*(0.0037+0.013*bell((p.y-curve)*4.83))*air;
    float bright=0.0;
    // Raise the ends of the bank and keep the strongest row below
    // the optical centre. Distant lamps illuminate the upper haze.
    float centre=bell((fn.x-0.5)*3.731);
    float fringe=smoothstep(0.131,0.619,length((fn-0.5)*vec2(1.137,1.891)));
    float corona=bell((p.y-0.237+0.139*gust)*3.91);
    c+=wash*air*corona*(0.007+0.039*fringe)*(1.0-0.731*centre);
    // Resolve the tips as independent emitters. Blurring an already
    // connected graph would turn the back rows into zigzag ribbons.
    float screenRatio=u_resolution.y/u_resolution.x;
    float pitch=0.0297/(0.691+0.751*u_complexity);
    for(int i=0;i<5;i++){
      float rank=float(i);
      float delta=rank-3.0;
      float z=1.0-0.071*delta;
      float offset=delta*(0.031+0.069*u_p.w);
      float focus=delta+0.723*gust+0.431*sin(3.17*p.x);
      float radius=min(0.39*pitch,0.0009*focus*focus+0.0017*abs(focus));
      float blur=length(vec2(0.819*px*z,radius));
      float x=p.x*z+0.017*sweep+0.0397*rank+0.013*offset;
      float lane=floor(x/pitch);
      float drive=0.137*u_seed.y-3.713*offset;
      float foreground=bell(0.53*focus);
      float fade=exp(-0.491*abs(delta))*(0.63+0.471*fringe);
      float hue=0.5+0.5*sin(2.73*p.x+5.13*offset+0.917*gust+u_seed.y);
      vec3 color=mix(a,b,smoothstep(0.037,0.97,hue));
      vec3 lamp=mix(color,gold,0.117+0.173*foreground);
      vec3 white=mix(lamp,vec3(1.0),0.619);
      // When the cone crosses a cell boundary integrate both adjacent
      // points as well. Their defocus discs die out inside the footprint.
      for(int j=-1;j<=1;j++){
        float cell=lane+float(j);
        vec2 seed=hash22(vec2(cell,rank)+u_seed.xz);
        float center=(cell+0.5+0.139*(seed.x-0.5))*pitch;
        float local=x-center;
        float at=center-0.0397*rank;
        // Each tip is a single light. Locate its height from the
        // projected centre of the emitter, including on a narrow crop.
        float bankX=at-0.017*sweep-0.013*offset;
        float centreFall=bell(bankX*screenRatio*3.731/z);
        float y=0.061*cos(4.13*at+0.73*gust-3.71*offset)-0.271-offset-0.147*centreFall;
        float height=amplitude(at,t,span,drive)*(0.73+0.071*seed.y);
        float tip=p.y-y-0.049-height;
        float fall=smoothstep(-0.091,0.079,p.y-y);
        float rhythm=0.5+0.5*swingAt(7.13*at+drive,-t,span);
        float level=fade*(0.391+0.913*rhythm)*(0.219+0.951*seed.x);
        float wire=pitch*(0.031+0.159*u_p.z);
        float width=pitch*(0.101+0.119*seed.y+0.057*u_p.z);
        float core=length(vec2(width,blur));
        float r=length(vec2(local,tip));
        float bead=bell(r/core)*(width*width)/(core*core);
        float rim=profile(r-0.87*core,width*0.31,0.531*blur);
        float gate=1.0-smoothstep(0.81,1.391,abs(local)/pitch);
        float fiber=profile(local,wire,blur)*fall*(1.0-smoothstep(-blur,blur,tip));
        float end=profile(tip,0.041,blur);
        float glint=profile(local,0.009,blur)*profile(tip,0.011,blur);
        float hot=bead+0.19*rim*bell(focus*0.353);
        c+=color*gate*level*(0.157+0.753*end)*fiber;
        c+=lamp*level*gate*(0.49*glint+0.051*bell(r/0.027))*air;
        c+=white*level*gate*1.891*hot;
        bright+=gate*level*hot;
      }
    }
    // One loose bed of metallic dust behind the array. Rack the key
    // along the horizon without translating the individual grains.
    vec2 at=vec2(0.5+0.33*p.x,0.471-0.731*p.y-0.057*centre);
    vec2 margin=min(at,1.0-at);
    float field=smoothstep(0.017,0.173,min(margin.x,margin.y));
    float lod=log2(max(1.0,0.869*px*float(textureSize(u_material,0).y)));
    vec3 leaf=textureLod(u_material,at,lod).rgb;
    float bank=bell((p.x-0.631*sweep-0.19*p.y)*3.31);
    c+=mix(wash,gold,0.47)*luma709(leaf)*(0.039+0.127*bank)*air*field;
    float knee=0.133+(0.191+0.611*fringe)*bright;
    c*=0.39+0.671*fringe;
    float exposed=luma709(c)/knee;
    return c*inversesqrt(1.0+exposed*exposed);
  }
`;
