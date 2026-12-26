// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';

// Long lens over a shallow pool. Every drop has a touchdown coordinate
// and time. The streak, crown, reflected light and expanding wake refer to
// the very same event, including across the last frame of a loop.
export const SUMMER_RAIN_SOURCE = LOCATION + glsl`
  vec4 dropAt(float lane,float offset,float period,float k){
    // Keep indices -2..6 fixed at the seam. This covers the entire
    // gate and the two most recent impacts at every focal distance.
    vec2 key=vec2(lane,mod(offset+2.0,period)-2.0)+u_seed.xw+vec2(14.19,31.63)*k;
    vec2 pos=hash22(key);
    return vec4(0.237+0.526*pos.x,0.323+0.354*pos.y,hash22(key.yx+u_seed.zy));
  }
  float splash(vec2 v,float age,float spacing,float radius,vec2 h,float blur) {
    if(age<0.0||age>1.14)return 0.0;
    float speed=0.91+0.34*h.x;
    float t=age*speed;
    if(t>1.0)return 0.0;
    float span=spacing*0.198*(0.647+0.32*h.y);
    vec2 water=v*vec2(1.0,6.71);
    vec2 facet=water/max(span,0.0001);
    float drift=brush(3.671*facet+19.37*h);
    float glint=brush(8.14*facet+3.13*h+drift*0.429);
    float surface=length(water)*(1.0+0.084*drift+0.033*glint);
    float seed=smoothstep(0.0,0.059,t);
    float size=(0.23+0.763*sqrt(t))*span;
    float ring=bell((surface-size)/(1.17*blur+0.163*size));
    float sparkle=smoothstep(-0.019,0.026,0.413*span-v.x);
    float wake=0.183*ring*(1.0-t)*(0.29+0.71*sparkle)*exp2(1.951*glint+1.097*drift);
    // Ballistic jets rebound, their radii spreading as they fall.
    // Keep the focal-plane glints very small on the dark-facing side.
    float jet=4.0*max(0.0,t*(0.517-t))*radius;
    float crest=bell((v.y+jet)/(blur+0.133*jet));
    float rise=spot(vec2(v.x/(0.147*size+blur),v.y/(0.34*jet+blur)));
    float cusp=0.0;
    for(int j=0;j<3;j++){
      vec2 r=hash22(h*13.71+float(j)*7.83);
      vec2 d=vec2((r.x-0.5)*span*(0.23+1.931*t),jet*(0.363+1.13*r.y));
      float ray=spot((v-vec2(d.x,-d.y))/vec2(blur,blur+0.093*jet));
      cusp+=ray*(0.21+0.776*r.y);
    }
    float spray=cusp+0.27*rise+0.253*crest*bell((abs(v.x)-0.29*size)/(0.079*size+blur));
    float clip=1.0-smoothstep(0.197,0.233,abs(v.x)/spacing);
    return (wake+spray*(1.0-smoothstep(0.353,0.529,t)))*clip*seed;
  }
  // Return the event index and visibility at both the streak and
  // its touchdown. A full column wraps at an integer number of events.
  // When a short loop cannot carry the entire column through the gate,
  // use a brief lull at a different time in each lane to replace it.
  vec2 events(float lane,float k,float turns,float period){
    float start=hash12(vec2(lane,k)+u_seed.xy);
    if(turns>=8.5)return vec2(start+period*u_phase,1.0);
    float origin=0.093+0.814*hash12(vec2(k,lane)+u_seed.zw);
    float age=fract(origin+(turns>0.0?u_phase:0.0));
    float veil=smoothstep(0.007,0.091,min(age,1.0-age));
    return vec2(start+(age-origin)*turns,veil);
  }
  float shower(vec2 p,float aa,float k,float depth,float focus,float floorY) {
    float slant=u_p.x+0.034*sin(3.29*k+u_seed.x);
    float spacing=(0.0179+0.116*depth)*(1.15-0.298*u_complexity);
    float interval=0.197+0.229*depth;
    float speed=0.773+2.146*depth+0.291*sin(7.16*k+u_seed.y);
    float turns=u_loopSec*u_speed*speed/interval;
    float laps=max(9.0,floor(turns+0.5));
    float defocus=0.0079*focus*focus;
    float y=p.y-floorY;
    float x=(p.x-slant*y)/spacing+u_seed.x+5.31*k;
    float lane=floor(x);
    float land=(hash12(vec2(lane,11.131*k)+u_seed.yx)-0.5)*0.062;
    vec2 event=events(lane,k,turns,laps);
    float row=event.x-(y-land)/interval;
    vec4 drop=dropAt(lane,floor(row),laps,k);
    float radius=(0.00037+0.00079*depth)*(0.617+0.76*drop.w);
    float blur=sqrt(radius*radius+defocus*defocus+0.341*aa*aa);
    blur=min(blur,0.097*spacing);
    float lengthY=u_p.y*(0.197+0.371*depth)*(0.621+0.63*drop.z);
    float d=(fract(row)-drop.y)*interval;
    float dx=(fract(x)-drop.x)*spacing;
    float line=bell(dx/blur)*(1.0-smoothstep(0.0,0.201*spacing,abs(dx)));
    float axial=max(1.39*blur,0.179*lengthY);
    float arc=1.0-smoothstep(max(0.0,lengthY-axial),lengthY+axial,abs(d));
    // Sun-facing rim is strongest near the leading end of a streak.
    arc*=0.473+0.456*smoothstep(-lengthY,lengthY,d)+0.33*bell((d/lengthY-0.67)*4.1);
    float back=0.239+1.276*drop.w*drop.w;
    float rain=event.y*line*arc*back*radius/blur;
    rain*=1.0-smoothstep(-1.5*blur,blur,y-land);
    if(abs(y)<0.087&&k>1.5&&k<6.5){
      // Resolve this impact plus the ring left by the last drop.
      float floorX=p.x/spacing+u_seed.x+5.31*k;
      // At an oblique slant a drop can land in the next lane. Cover
      // both boundaries so its wake stays put after the drop is gone.
      for(int neighbor=-1;neighbor<=1;neighbor++){
        float cell=floor(floorX)+float(neighbor);
        float impact=(hash12(vec2(cell,11.131*k)+u_seed.yx)-0.5)*0.062;
        float touch=floorX-cell-slant*impact/spacing;
        if(touch<0.0||touch>1.0)continue;
        vec2 impactEvent=events(cell,k,turns,laps);
        float phase=impactEvent.x;
        for(int j=0;j<2;j++) {
          float index=floor(phase)-float(j);
          vec4 h=dropAt(cell,index,laps,k);
          float age=phase-index-h.y;
          vec2 v=vec2((touch-h.x)*spacing,y-impact);
          float coc=sqrt(0.000001+defocus*defocus+0.493*aa*aa);
          float jet=splash(v,age,spacing,0.029+0.073*h.z,h.zw,coc);
          rain+=impactEvent.y*jet*(0.231+0.931*h.w)*0.00137/coc;
        }
      }
    }
    return rain;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect)*1.003;
    float edge=0.5*aspect/(gate*aperture);
    float offset=min(1.0-0.5/aperture,0.497+0.214*smoothstep(1.0,2.43,aperture));
    vec2 q=filmGate(fn,aperture,vec2(max(edge,0.289),offset));
    vec2 p=metres(q);
    float aa=filmPixel()/aperture;
    float weather=airAt(vec2(4.31,2.13)*p,2.647);
    float mist=airAt(vec2(8.11,5.17)*p+vec2(weather,0.107),3.17);
    float key=bell((q.x-0.043+0.137*q.y)*2.971);
    float pool=smoothstep(0.783,0.895,q.y);
    vec3 film=landscapeAt(q,941.0*aa);
    vec3 deep=mix(vec3(0.031,0.436,0.414),gel(u_pal[1]),0.293);
    vec3 sun=vec3(1.0,0.623,0.211);
    vec3 sky=mix(vec3(0.579,0.771,1.0),gel(u_pal[2]),0.261);
    vec3 c=skylight(film,0.219);
    float distance=1.0-smoothstep(0.726,0.861,q.y);
    c*=vec3(0.873,1.027,1.157)*exp2(0.23*weather);
    c+=deep*(0.013+0.029*distance)*exp2(0.79*weather);
    c+=sun*key*(0.031+0.079*distance)*exp2(0.953*weather+0.33*mist);
    c+=sky*distance*0.021*exp2(0.811*mist);
    c+=sky*pool*0.006;
    // On a long wall the near ground and the distant canopy cannot
    // both fit at the same focal length. Admit high, out-of-focus
    // light from a more distant part of the treeline behind the rain.
    float wide=smoothstep(1.17,2.03,aperture);
    if(wide>0.0){
      vec2 crown=vec2(0.731*q.x,0.731*(1.0-fn.y)/aperture);
      vec3 leaves=landscapeAt(crown,1.23*aa*941.0);
      vec3 flecks=max(vec3(0.0),leaves-vec3(0.093,0.083,0.071));
      float fade=wide*smoothstep(0.411,0.891,fn.y);
      c+=flecks*fade*0.531*exp2(0.781*mist+0.237*weather);
    }
    float drops=0.0;
    for(int i=0;i<8;i++) {
      float k=float(i);
      float depth=(k+0.097)/7.3;
      float coc=abs(depth-0.524)*1.93;
      float plane=0.759+0.261*depth+0.031*sin(4.51*k+u_seed.w);
      if(i==7)plane=1.16;
      drops+=shower(p,aa,k,depth,coc,plane)*(0.25+0.83*depth);
    }
    drops+=0.19*shower(p,aa,8.0,0.113,0.569,0.79);
    drops+=0.277*shower(p,aa,9.0,0.184,0.413,0.83);
    float beam=bell((q.x+0.339*q.y-0.424+0.057*weather)*3.917);
    float flux=(0.073+0.68*key+0.437*beam)*exp2(0.83*weather+0.27*mist);
    vec3 glint=mix(sky,vec3(1.0,0.776,0.377),0.281+0.71*key);
    c+=glint*flux*u_p.z*drops*1.31*(0.619+0.38*smoothstep(0.19,0.53,length(fn-0.5)));
    return c*0.797;
  }
`;
