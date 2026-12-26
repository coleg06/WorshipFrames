// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { STARLIGHT } from './starlight.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

// Looking nearly straight up. A ray through a higher layer samples
// further from the projected magnetic pole. Write the two signed sheet
// distances at their footpoints once, then integrate towards the pole.
const ZENITH = LOCATION + glsl`
  vec2 pole() {
    float aspect=u_outputRes.x/u_outputRes.y;
    return vec2(0.619+0.061*smoothstep(0.63,1.67,aspect),0.673);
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
  // Enclose the four corners at the highest sampled altitude.
  // The camera stays inside this box at all intermediate heights.
  vec2 extent(){
    float aspect=u_outputRes.x/u_outputRes.y;
    return vec2(1.037+top())+shear(top())*vec2(1.0/aspect,aspect);
  }
  vec2 axis(){ return sheetUV(vec2(0.5),top()); }
`;

export const BOREAL_FIELD = ZENITH + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=meridian(axis()+(fn-0.5)*extent());
    vec2 a=turn(-0.711)*p;
    float k=u_p.y;
    vec2 wind=vec2(1.493,-0.231);
    float eddy=carry(a*vec2(3.137,2.417)+u_seed.xw,wind,0.363);
    float crossWind=carry(a.yx*4.173+0.413*eddy+u_seed.yz,wind.yx*1.397,0.811);
    float fine=carry(a*vec2(8.319,5.31)+0.317*crossWind+u_seed.zx,wind*2.93,0.127);
    vec2 flow=a+vec2(eddy,crossWind)*k*0.333;
    float first=flow.y+0.031-0.151*sin(flow.x*6.41+0.71*eddy)
               +k*(0.581*eddy+0.061*fine);
    float second=flow.x*0.373+flow.y+0.519+0.131*sin(flow.x*4.77+crossWind)
                +k*(0.663*crossWind+0.079*fine);
    float knots=0.739*eddy+0.879*fine+0.39*crossWind;
    vec3 field=vec3(first*0.947,second*0.973,knots*0.631);
    return 0.5+field*inversesqrt(1.0+4.0*field*field);
  }
`;

export const BOREAL_VEIL = ZENITH + STARLIGHT + LIGHT_MOTION + glsl`
  vec3 sampleHeight(vec2 fn,float h) {
    return textureLod(u_lightField,0.5+(sheetUV(fn,h)-axis())/extent(),0.0).rgb-0.5;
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
    return exp2(0.677*u_p.z*textureGain*fibre);
  }
  vec3 corona(vec2 fn,float t) {
    vec2 p=meridian(fn);
    float radial=length(p);
    vec2 line=p/max(0.0001,radial);
    vec2 wind=orbit(u_seed.w)+lightTravel(1.0)*(orbit(t+u_seed.w)-orbit(u_seed.w));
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
    float width=0.031+1.17*opticalPixel();
    for(int i=0;i<steps;i++) {
      // Resolve the brightest, lowest folds more finely than the
      // broad oxygen emission above. Keep the path length of each bin.
      float fraction=(float(i+1)+(i+1<steps?shift:0.0))/float(steps);
      float to=height*fraction*(0.331+0.669*fraction);
      float h=0.5*(from+to);
      float delta=to-from;
      vec3 next=sampleHeight(fn,to);
      from=to;
      vec2 integrated=energy(layer.xy,next.xy,width+0.027*h);
      float density=mix(base,mid,smoothstep(0.0,0.37,h));
      density=mix(density,high,smoothstep(0.37,1.09,h));
      float sheet=dot(integrated,vec2(0.831,0.971));
      float local=0.73+0.27*smoothstep(0.019,0.161,sheet);
      float flux=sheet*mix(1.0,density,local)*local;
      // The much longer lifetime of the high red emission lets it
      // spread across the fine striations traced by the green line.
      float diffuse=mix(sheet*local,flux,0.171);
      float knot=exp2((layer.z+next.z)*1.979);
      float green=bell((h-0.163)/0.141)+0.319*bell((h-0.271)/0.239);
      float red=bell((h-0.397)/0.377);
      float fringe=bell(h/0.057);
      sum+=delta*vec3(green*flux*knot,red*diffuse*sqrt(knot),fringe*flux*knot);
      layer=next;
    }
    sum*=(0.337+1.29*u_p.z);
    vec3 polar=mix(vec3(0.091,1.0,0.419),gel(u_pal[1]),0.113);
    vec3 crimson=mix(vec3(0.681,0.163,0.291),gel(u_pal[2]),0.121);
    vec3 pink=mix(vec3(1.0,0.107,0.393),gel(u_pal[3]),0.137);
    polar=mix(polar,vec3(0.419,1.0,0.397),smoothstep(0.053,0.373,sum.x));
    return polar*1.331*sum.x+crimson*0.183*sum.y+pink*0.094*sum.z;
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
    vec3 plasma=glow/(1.0+0.413*l);
    vec3 stars=photographStars(p,t,aa,21.91,0.937)
        +photographStars(p+vec2(0.7,1.1),t,aa,49.31,0.631);
    vec2 drift=lightTravel(1.0)*orbit(t)*0.137;
    float wisp=hazePatch(p*3.1+u_seed.yz+drift);
    float thin=brush(7.37*p+u_seed.xy+0.239*drift+0.61*wisp);
    vec3 deep=mix(vec3(0.057,0.103,0.257),gel(u_pal[1])*0.147,0.27);
    float volume=exp2(1.21*wisp+0.591*thin);
    vec3 air=plasma*(0.511+0.361*volume)+deep*(0.073+0.081*volume);
    air+=stars*exp(-2.19*l);
    // Thin glacial ice transmits a fraction of the light overhead.
    // Remove the reference twilight blue before illuminating the edge.
    ice=max(vec3(0),ice-sky*blue);
    float gloss=smoothstep(0.03,0.573,ice.b);
    vec3 c=ice*vec3(0.871,0.673,0.391);
    c+=u_p.w*(gloss*plasma*vec3(0.163,0.283,0.437)+sky*air);
    c+=0.41*u_pal[0]+vec3(0.00039,0.00051,0.0017);
    float knee=0.159+0.273*smoothstep(0.221,1.279,luma709(c));
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
