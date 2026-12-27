// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// Trace the main image and the secondary images reflected between
// coated elements. Keep the texture of the front glass fixed on the
// camera while each changing source excites the cylindrical streak.
export const ANAMORPHIC = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  vec3 lensPrint(vec2 q,float px){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 uv=vec2(0.5)+q*vec2(size.y/size.x,-1.0);
    float vignette=1.0-smoothstep(0.401,0.499,max(abs(uv.x-0.5),abs(uv.y-0.5)));
    return textureLod(u_material,uv,log2(max(1.0,px*size.y))).rgb*vignette;
  }
  // The front and rear apertures vignette one another off axis.
  // Integrate the highlighted edge over the projected pixel.
  vec2 lensGhost(vec2 v,vec2 shift,float softness,float pixel){
    float d=max(length(v)-1.0,length(v+shift)-1.11);
    float blur=sqrt(softness*softness+pixel*pixel);
    float cover=1.0-smoothstep(-blur,blur,d);
    float rim=softness*bell((d+0.71*blur)/blur)/blur;
    return vec2(cover,rim);
  }
  vec3 ghostTrain(vec2 p,vec2 axis,vec3 hue,vec3 tint,float px,float hand,float focus){
    vec3 sum=vec3(0);
    float spread=u_p.y;
    float amplitude=0.339+0.781*u_complexity;
    for(int i=0;i<6;i++){
      float k=float(i);
      vec2 sampleAt=hash22(u_seed.xy+vec2(1.731*k,0.317*hand));
      float depth=-1.237+(k+sampleAt.x*0.81)*0.39;
      float diameter=0.019+0.197*sampleAt.y*sampleAt.y;
      float size=diameter*(0.71+0.371*focus);
      float squeeze=0.571+0.271*sampleAt.x;
      vec2 delta=(p-axis*depth)/size;
      float pixel=px/(size*squeeze);
      vec2 v=delta*vec2(1.0/squeeze,1.0);
      vec2 clip=axis*(0.71-0.419*depth);
      float soft=0.061+0.31*sampleAt.y+0.19*(1.0-focus);
      vec2 warm=lensGhost(v,clip,soft,pixel);
      vec2 cool=lensGhost(v+0.631*clip*spread,clip,soft,pixel);
      float intensity=amplitude*(0.017+0.083*sampleAt.x*sampleAt.x)/(1.0+11.37*diameter);
      vec3 glass=mix(hue,tint,sampleAt.y);
      float film=0.119+0.631*spread;
      sum+=glass*(warm.x+warm.y*film)*intensity;
      sum+=tint*(cool.x+cool.y*film)*intensity*(0.131+spread);
    }
    return sum*u_p.z;
  }
  vec3 lampPSF(vec2 p,vec2 axis,float px,float hand,vec3 hue,vec3 tint,float power){
    vec2 ray=p-axis;
    float width=0.71+1.013*u_p.x;
    float stretch=1.0/(width*power);
    vec2 q=vec2(ray.x*stretch,ray.y*hand/power);
    float footprint=px*max(stretch,1.0/power);
    vec3 psf=lensPrint(q,footprint);
    float flare=psf.r*0.731+psf.g*0.269;
    float blueLeak=max(0.0,psf.b-psf.r);
    vec3 ink=hue*(0.117*sqrt(flare)+0.91*flare);
    vec3 key=mix(hue,vec3(1),0.833);
    ink+=key*psf.b*psf.g*1.731;
    ink+=tint*blueLeak*(0.87+6.73*u_p.y);
    // Internal reflections of the same source on either side of the
    // focus plane. The offsets reverse when the source crosses axis.
    vec2 split=axis*u_p.y*0.173;
    vec3 secondary=lensPrint(q*vec2(0.791,1.73)+split,1.73*footprint);
    ink+=tint*(0.39+u_p.y)*secondary.b*(0.31+0.417*abs(q.x));
    ink+=hue*0.071*bell(length(q*vec2(1.0,1.37))/0.131);
    return ink;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(2.479,1.071);
    vec2 m=lampOrbit(0.617+u_seed.x,phase,travel);
    vec2 n=lampOrbit(1.719+u_seed.z,returnPhase(phase),travel);
    float px=opticalPixel(),ar=u_resolution.x/u_resolution.y;
    float fit=min(ar,3.19)*0.5;
    float narrow=sourceRadius();
    vec3 blue=gel(u_pal[1]),amber=gel(u_pal[2]),accent=gel(u_pal[3]);
    vec2 p=framePoint(fn);
    vec2 left=vec2(fit*(-0.537+0.253*m.x),0.331+0.071*m.y);
    vec2 right=vec2(fit*(0.561+0.261*n.x),-0.343+0.061*n.y);
    float key=0.93+0.317*n.y;
    float fill=0.791+0.311*m.y;
    vec3 c=blue*(0.004+0.073*key*spot((p-left)*vec2(1.37,2.31)));
    c+=amber*(0.004+0.079*fill*spot((p-right)*vec2(1.37,2.31)));
    vec2 haze=vec2(1.497*p.x+0.497*p.y,3.71*p.y);
    float air=billow(haze+u_seed.xy+0.219*m);
    c*=exp2(1.531*air);
    // Out-of-focus images form around the optical centre, along the
    // axis of each source, independent of the film gate.
    vec2 film=p/narrow;
    vec3 reflections=key*ghostTrain(film,left/narrow,blue,amber,px/narrow,1.0,0.79+0.173*n.y);
    reflections+=fill*ghostTrain(film,right/narrow,amber,accent,px/narrow,-1.0,0.73+0.19*m.y);
    // Each point of dust stays on the front element. Only the moving
    // lamps can produce a horizontal streak on the image plane.
    float dust=grainField(p,131.0)+0.391*grainField(p,271.0);
    float tooth=0.23*smoothstep(0.49,0.91,dust);
    float field=spot((p-left)*2.19)+spot((p-right)*2.19);
    c+=reflections*(1.03+0.113*air)+mix(blue,accent,0.5)*tooth*field*0.197;
    vec3 flare=key*lampPSF(p,left,px,1.0,blue,amber,narrow*(1.09+0.197*m.y));
    flare+=fill*lampPSF(p,right,px,-1.0,amber,accent,narrow*(0.93+0.163*n.y));
    float fieldEdge=0.391+0.497*smoothstep(0.117,0.431,abs(p.y));
    vec3 frost=exposeGel(0.431*u_pal[0]+c*fieldEdge,fn);
    float slit=penumbra((p.y-left.y)+0.017,0.031);
    float fillSlit=penumbra(p.y-right.y-0.019,0.027);
    frost+=blue*0.041*key*slit*bell((p.x-left.x)/(1.31*u_p.x));
    frost+=amber*0.031*fill*fillSlit*bell((p.x-right.x)/(1.17*u_p.x));
    vec3 transmitted=flare*u_p.w;
    // Keep the tiny lamp hot inside the cyan halo. Compress the body
    // of the streak first, leaving the overexposure to the camera.
    float strength=peak3(transmitted);
    float core=smoothstep(0.071,1.391,strength);
    vec3 light=transmitted*(0.673+0.371*core);
    float altitude=smoothstep(0.123,0.371,abs(p.y));
    float capacity=0.139+0.971*altitude+0.619*core;
    float density=luma709(light)/capacity;
    return frost+light*inversesqrt(1.0+density*density);
  }
`;
