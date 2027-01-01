// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { AURORA_STARS } from './starlight.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

// Looking nearly straight up. A ray through a higher layer samples
// further from the projected magnetic pole. Write the two signed sheet
// distances at their footpoints once, then integrate towards the pole.
const ZENITH = LOCATION + LIGHT_MOTION + glsl`
  // Keep the exact same opening pose at every speed. Re-evaluating
  // a periodic displacement at phase zero can differ by a few ulps.
  float skyTravel(){return u_phase==0.0?0.0:lightTravel(1.0);}
  vec2 pole() {
    float aspect=u_outputRes.x/u_outputRes.y;
    return vec2(0.643+0.079*smoothstep(0.63,1.67,aspect),0.701);
  }
  vec2 meridian(vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    float scale=pow(coverage(aspect),0.731);
    return (fn-pole())*vec2(aspect,1.0)/scale;
  }
  float top(){ return 0.173+1.067*u_p.x; }
  float shear(float h){ return h*(0.067+0.037*h); }
  vec2 sheetUV(vec2 fn,float h) {
    vec2 d=fn-pole();
    float aspect=u_outputRes.x/u_outputRes.y;
    return fn+d*h+shear(h)*vec2(-d.y/aspect,d.x*aspect);
  }
  // At the top of the column the projected rectangle encloses all
  // lower ones. Reserve the most samples for the thinner, lower
  // bands in the visible gate. The high diffuse tail can tolerate
  // a coarser field beyond the edges of a wide or vertical frame.
  vec2 compress(vec2 uv) {
    vec2 d=uv-0.5;
    return d*inversesqrt(1.0+0.91*d*d);
  }
  vec4 fieldBounds(){
    float aspect=u_outputRes.x/u_outputRes.y;
    vec2 size=vec2(1.037+top())+shear(top())*vec2(1.0/aspect,aspect);
    vec2 axis=sheetUV(vec2(0.5),top());
    return vec4(compress(axis-0.5*size),compress(axis+0.5*size));
  }
  vec2 fieldCoord(vec2 uv) {
    vec4 box=fieldBounds();
    return (compress(uv)-box.xy)/(box.zw-box.xy);
  }
  vec2 atFoot(vec2 fn) {
    vec4 box=fieldBounds();
    vec2 d=mix(box.xy,box.zw,fn);
    return 0.5+d*inversesqrt(max(vec2(0.001),1.0-0.91*d*d));
  }
`;

export const BOREAL_FIELD = ZENITH + MOVING_AIR + glsl`
  // Signed distances, not a colour image. Keep 8-bit writes deterministic.
  #define WF_PROFILE_ALPHA 1.0
  // A short exposure cannot exchange a whole sheet of current.
  // Keep the two parcels present in the opening frame, circulating
  // around that pose until a complete exchange becomes possible.
  float ionDrift(vec2 p,vec2 wind,float lead) {
    float travel=skyTravel();
    float blend=smoothstep(0.143,0.957,travel);
    float held=0.0;
    if(blend<1.0){
      vec2 delta=orbit(lightPhase()+TAU*lead)-orbit(TAU*lead);
      vec2 pos=p-travel*(wind*delta.y+vec2(-wind.y,wind.x)*delta.x*0.693)/TAU;
      float w=0.5-0.5*cos(TAU*lead);
      held=dot(normalize(vec2(w,1.0-w)),vec2(billow(pos),billow(pos+vec2(47,19))));
    }
    if(blend<=0.0)return held;
    return mix(held,carry(p,wind,lead),blend);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=meridian(atFoot(fn));
    // One oval of current curls toward the magnetic zenith.
    // The more distant sheet takes a gentler bend around it.
    float twist=spot((p+vec2(0.037,0.109))*vec2(2.791,3.179));
    vec2 a=turn(-0.491-0.937*twist)*p;
    float k=u_p.y;
    vec2 wind=vec2(1.493,-0.231);
    float eddy=ionDrift(a*vec2(3.137,2.417)+u_seed.xw,wind,0.363);
    float crossWind=ionDrift(a.yx*4.173+0.413*eddy+u_seed.yz,wind.yx*1.397,0.811);
    float fine=ionDrift(a*vec2(8.319,5.31)+0.317*crossWind+u_seed.zx,wind*2.93,0.127);
    vec2 flow=a+vec2(eddy,crossWind)*k*0.333;
    float first=flow.y+0.113-0.163*sin(flow.x*6.171+0.71*eddy)
               +k*(0.381*eddy+0.039*fine);
    float second=flow.x*0.243+flow.y+0.671+0.117*sin(flow.x*4.77+crossWind)
                +k*(0.663*crossWind+0.079*fine);
    float knots=0.991*eddy+0.919*fine+0.617*crossWind+0.093*twist;
    vec3 field=vec3(first*0.947,second*0.973,knots*0.631);
    return 0.5+field*inversesqrt(1.0+4.0*field*field);
  }
`;

export const BOREAL_VEIL = ZENITH + AURORA_STARS + glsl`
  vec3 sampleHeight(vec2 fn,float h) {
    return textureLod(u_lightField,fieldCoord(sheetUV(fn,h)),0.0).rgb-0.5;
  }
  // Integrate a band across the whole segment. Grazing rays catch
  // more light, and cannot step over a thin wave at low resolution.
  vec2 energy(vec2 a,vec2 b,float width) {
    vec2 sa=sqrt(a*a+width*width);
    vec2 sb=sqrt(b*b+width*width);
    // Divided difference of w*x/sqrt(x²+w²), with the (a-b)
    // factor cancelled. Stable even along the plane of a sheet.
    return width*(width*width+sa*sb-a*b)/(sa*sb*(sa+sb));
  }
  // Resolve the fibres along a field line at three heights. Keep
  // the density and colour together when two sheets overlap. The
  // apparent spacing contracts towards the pole, so meter each
  // octave in pixels along the arc before adding its contribution.
  float excitation(vec2 ray,float h,float visible,vec2 wind,float textureGain) {
    float bend=shear(h)/(1.0+h);
    vec2 v=ray+vec2(-ray.y,ray.x)*bend;
    float beam=brush(v*8.91+wind*0.337+u_seed.xy);
    float ribs=brush(v*41.39+0.437*beam+0.517*wind+u_seed.zw);
    float fine=brush(v*111.91+0.237*ribs-0.337*wind);
    float fibre=0.527*beam*smoothstep(17.0,41.0,visible)
          +0.537*ribs*smoothstep(67.0,133.0,visible)
          +0.473*fine*smoothstep(179.0,351.0,visible);
    return exp2(1.417*u_p.z*textureGain*fibre);
  }
  vec3 corona(vec2 fn,float t) {
    vec2 p=meridian(fn);
    float radial=length(p);
    vec2 line=p/max(0.0001,radial);
    vec2 wind=orbit(u_seed.w)+skyTravel()*(orbit(t+u_seed.w)-orbit(u_seed.w));
    float amp=0.611+0.693*u_complexity;
    float scale=pow(coverage(u_outputRes.x/u_outputRes.y),0.731);
    float arc=radial*scale/opticalPixel();
    float base=excitation(line,0.0,arc,wind,amp);
    float mid=excitation(line,0.37,arc,wind,amp);
    float high=excitation(line,1.09,arc,wind,amp);
    const int steps=39;
    float height=top();
    float from=0.0;
    // Stagger the interior bin boundaries across neighbouring camera
    // rays. Never move the ends of the column or vary the grain in time.
    float shift=hash12(floor(gl_FragCoord.xy))-0.5;
    vec3 layer=sampleHeight(fn,0.0);
    vec3 sum=vec3(0.0);
    float pixel=1.173*opticalPixel();
    for(int i=0;i<steps;i++) {
      // Resolve the brightest, lowest folds more finely than the
      // broad oxygen emission above. Keep the path length of each bin.
      float fraction=(float(i+1)+(i+1<steps?shift:0.0))/float(steps);
      float to=height*fraction*(0.331+0.669*fraction);
      float h=0.5*(from+to);
      float delta=to-from;
      vec3 next=sampleHeight(fn,to);
      from=to;
      // Let a narrow current spread over a pixel in a distant
      // projection without increasing its integrated radiance.
      float width=0.0117+0.041*h;
      float blur=sqrt(width*width+pixel*pixel);
      vec2 integrated=energy(layer.xy,next.xy,blur)*(width/blur);
      float density=mix(base,mid,smoothstep(0.0,0.37,h));
      density=mix(density,high,smoothstep(0.37,1.09,h));
      float sheet=dot(integrated,vec2(1.217,0.491));
      float local=0.73+0.27*smoothstep(0.019,0.161,sheet);
      float flux=sheet*mix(1.0,density,local)*local;
      // The much longer lifetime of the high red emission lets it
      // spread across the fine striations traced by the green line.
      float diffuse=mix(sheet*local,flux,0.171);
      float knot=exp2((layer.z+next.z)*1.979);
      float green=bell((h-0.117)/0.103)+0.297*bell((h-0.251)/0.273);
      float red=bell((h-0.517)/0.24);
      float foot=smoothstep(0.0,0.057,h);
      green*=foot;
      float fringe=bell((h-0.043)/0.039)*foot;
      sum+=delta*vec3(green*flux*knot,red*diffuse*sqrt(knot),fringe*flux*knot);
      layer=next;
    }
    sum*=(0.337+1.29*u_p.z);
    vec3 polar=mix(vec3(0.007,1.0,0.289),gel(u_pal[1]),0.063);
    vec3 crimson=mix(vec3(0.671,0.091,0.393),gel(u_pal[2]),0.117);
    vec3 pink=mix(vec3(1.0,0.107,0.393),gel(u_pal[3]),0.137);
    float crown=spot((p-vec2(0.137,0.119))*vec2(4.917,6.239));
    float drape=spot((p-vec2(0.219,-0.247))*vec2(3.91,2.27));
    vec3 mint=vec3(0.171,1.0,0.637);
    float lift=mix(0.147*crown,1.0,smoothstep(0.239,0.931,sum.x));
    polar=mix(polar,mint,lift);
    float air=exp2(1.931*brush(p*vec2(4.13,6.97)+u_seed.wx-0.313*wind));
    // Near the pole a ray spends most of its path in the
    // curtain. The active region is shorter than that path.
    float arcDepth=0.243+0.757*smoothstep(0.021,0.313,radial);
    float fan=(0.373+1.137*crown+0.731*drape)*air*arcDepth;
    vec3 light=polar*(2.347*sum.x+0.233*sum.y)*fan;
    light+=crimson*0.137*sum.y+pink*0.163*sum.z;
    return light;
  }
  // A rough ice face gathers light from a wide area of sky. Read
  // the two low sheets in directions facing the mouth of the cave.
  // Narrow, distant striations end at the silhouette.
  vec3 skyFill(vec2 fn) {
    vec2 sight=mix(fn,vec2(0.53,0.57),0.31);
    float intensity=0.0;
    for(int i=0;i<5;i++){
      float x=float(i)*0.5-1.0;
      vec2 sampleAt=sight+vec2(0.129*x,0.113*(0.5-x*x));
      vec3 field=sampleHeight(sampleAt,0.197+0.101*x);
      vec2 light=exp2(-39.0*field.xy*field.xy);
      intensity+=dot(light,vec2(0.17,0.081))*exp2(1.037*field.z);
    }
    return vec3(0.019,0.127,0.091)*intensity*u_p.z;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect);
    float halfGate=0.5*aspect/(gate*aperture);
    float x=clamp(0.187+0.613*halfGate,halfGate,1.0-halfGate);
    vec2 q=filmGate(fn,aperture,vec2(x,0.5));
    vec3 ice=landscapeAt(q,941.0*filmPixel()/aperture);
    vec3 blue=vec3(0.014,0.074+0.013*q.y,0.421+0.057*q.y);
    float match=length((ice-blue)*vec3(2.73,3.17,0.971));
    float sky=1.0-smoothstep(0.047,0.239,match);
    float t=lightPhase();
    vec2 p=metres(q);
    float aa=opticalPixel()/aperture;
    vec3 glow=corona(fn,t);
    float l=luma709(glow);
    vec3 plasma=glow/(1.0+0.123*l);
    vec3 stars=photographStars(p,t,aa,21.91,0.937)
        +photographStars(p+vec2(0.7,1.1),t,aa,49.31,0.631);
    vec2 drift=0.137*(orbit(0.0)+skyTravel()*(orbit(t)-orbit(0.0)));
    float wisp=hazePatch(p*3.1+u_seed.yz+drift);
    float thin=brush(7.37*p+u_seed.xy+0.239*drift+0.61*wisp);
    vec3 deep=mix(vec3(0.021,0.041,0.171),gel(u_pal[1])*0.173,0.23);
    float volume=exp2(1.21*wisp+0.591*thin);
    vec3 air=plasma*(0.791+0.537*volume)+deep*(0.043+0.061*volume);
    air+=vec3(0.011,0.173,0.119)*(0.019+0.061*volume)*u_p.z;
    stars+=photographStars(p+vec2(0.371,-0.541),t,aa,35.79,0.671);
    air+=stars*exp(-5.19*l);
    // Thin glacial ice transmits a fraction of the light overhead.
    // Remove the reference twilight blue before illuminating the edge.
    ice=max(vec3(0),ice-sky*blue);
    float gloss=smoothstep(0.03,0.573,ice.b);
    vec3 c=ice*vec3(0.817,0.691,0.441);
    float gateGlow=bell((q.x-0.137)*6.31)+bell((q.x-0.873)*7.47);
    vec3 reflected=gloss>0.0?skyFill(fn):vec3(0.0);
    vec3 transmitted=gloss*gateGlow*vec3(0.013,0.071,0.037)*(0.57+0.531*volume);
    c+=u_p.w*(gloss*reflected+transmitted+sky*air);
    c+=0.41*u_pal[0]+vec3(0.00039,0.00051,0.0017);
    float margin=smoothstep(0.197,0.453,abs(fn.y-0.5));
    float knee=0.147+0.791*margin*margin+0.053*smoothstep(0.239,0.5,abs(fn.x-0.5));
    // Leave a gradual roll-off in the overlapping part of the arc.
    // A short shoulder there turns it into a solid ribbon of green.
    float d=max(luma709(c)/knee,0.00001);
    return c/(1.0+d);
  }
`;
