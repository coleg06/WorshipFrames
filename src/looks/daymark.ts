// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';

// Two overprinted inks on a tinted ground. A large unbroken disc
// sets off the thinner knife marks in the water. Dot gain follows
// the paper tooth and fades into the mean at projection distance.
export const DAYMARK = RADIANCE + LIGHT_MOTION + LIGHT_THROW + glsl`
  float stipple(vec2 p,float amount,float aa){
    vec2 q=turn(0.317)*p*137.0;
    float opening=0.11+0.367*amount;
    float d=length(fract(q)-0.5);
    float blur=min(0.5,83.0*aa);
    float mask=1.0-smoothstep(opening-blur,opening+blur,d);
    return mix(mask,3.14159*opening*opening,smoothstep(0.18,0.39,137.0*aa));
  }
  float engraving(float distance,float width,float aa){
    float footprint=length(vec2(width,aa));
    return bell(distance/footprint)*width/footprint;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=lightThrow(1.131,1.193);
    float breeze=swingAt(0.79+u_seed.z,phase,travel);
    float tide=swingAt(2.17+u_seed.x,phase,travel);
    float rise=swingAt(1.419+u_seed.y,phase,travel);
    float aspect=u_outputRes.x/u_outputRes.y;
    float px=opticalPixel();
    vec2 p=(fn-0.5)*vec2(aspect,1);
    vec3 cool=gel(u_pal[1]),terra=gel(u_pal[2]),light=gel(u_pal[3]);
    float textureEV=0.491*grainField(p,473.0)+0.379*grainField(p,227.77);
    float wrinkle=grainField(p,59.7);
    float mottling=brush(p*8.77+u_seed.xw);
    float gain=(textureEV+0.231*wrinkle)*u_p.z;
    float wash=u_p.y;
    float horizon=-0.061+0.009*tide;
    float offset=0.187*aspect+0.013*rise;
    float radius=u_p.x*min(0.937,0.653*aspect);
    // The disc must reach the water even in a very narrow crop.
    float lift=horizon+min(0.791*radius,0.27*radius+0.02+0.017*breeze);
    lift=min(lift,0.471-radius);
    vec2 centre=vec2(offset,lift);
    vec2 sun=p-centre;
    float high=smoothstep(horizon,0.51,p.y);
    float rough=0.0027*gain+0.00091*wrinkle;
    float edge=length(sun)+rough-radius;
    float aa=0.817*px;
    float disc=1.0-smoothstep(-aa,aa,edge);
    float key=exp(-max(0.0,p.y-horizon)*3.417);
    float dots=stipple(p,0.717*key,px);
    float dye=0.83+0.149*wrinkle+0.201*mottling;
    vec3 sky=cool*(0.011+0.071*key);
    sky+=terra*wash*key*key*(0.219+0.097*dots)*dye;
    sky+=terra*0.027*wash*spot(sun/radius);
    float tip=smoothstep(horizon,lift+radius,p.y);
    float inkLoss=0.231*stipple(p+0.139,1.0-tip,px);
    vec3 flame=mix(terra*0.31,light*0.347,tip*tip)*(1.0-inkLoss);
    flame+=terra*(0.117*wash+0.031*mottling);
    vec3 c=mix(sky,flame,disc);
    // A slight registration error leaves an irregular crescent of
    // uncovered paper. Its width follows the size of the block.
    vec2 offsetPlate=sun-radius*vec2(0.037,0.021);
    float plate=length(offsetPlate)+0.69*rough-radius;
    float crescent=(1.0-smoothstep(-aa,aa,plate))*(1.0-disc);
    c+=light*(0.071+0.039*wrinkle)*crescent*(1.0-high);
    // Dry strokes left by a second, slightly displaced block.
    vec2 air=vec2((p.x-0.19*breeze)*2.117,p.y*24.71)+u_seed.wz;
    float cloud=brush(air)+0.47*brush(air*2.371+9.51)+0.27*brush(air*vec2(3.0,5.137));
    float marks=smoothstep(0.273,0.611,cloud+0.49*gain);
    c=mix(c,cool*0.033,marks*(0.417+0.311*wash)*(1.0-high));
    c+=terra*0.033*smoothstep(0.471,0.861,-cloud)*key;
    float scale=mix(1.291,0.811,u_complexity);
    float sx=p.x/max(0.853,pow(aspect/1.777,0.531));
    for(int i=0;i<10;i++){
      float k=float(i);
      float z=k/9.0;
      float start=k*2.387+u_seed.x;
      float surge=swingAt(start,phase,travel);
      float swell=swingAt(start+1.131+u_seed.w,phase,travel);
      float freq=mix(11.73,3.17,z)/scale;
      float roll=freq*sx+start+0.817*surge;
      float top=sin(roll)+0.391*cos(roll*1.87-0.319*swell+start);
      float depth=z*z;
      float shift=0.271*sin(1.71*roll+start)+0.23*surge;
      float line=horizon-0.471*depth+(0.0021+0.071*depth)*top;
      float d=line-p.y+rough;
      float mask=smoothstep(-aa,aa,d);
      float face=0.107*exp(-2.31*z)+0.007;
      vec3 sea=cool*face*(0.939+0.223*sin(roll+1.471));
      float tracer=engraving(d,0.0013+0.0021*z,aa);
      float shade=engraving(d-0.007*z,0.00131,aa);
      float band=engraving(d-0.031*depth,0.0017*z,aa);
      float extent=(0.811-0.43*z)*radius;
      float axis=sun.x+(0.037+0.087*depth)*surge;
      float glimmer=bell(axis/extent);
      float peak=0.53+0.47*cos(roll-1.61);
      float crest=0.51+0.49*cos(roll+shift-start);
      float breakUp=smoothstep(0.131,0.419,peak+0.083*wrinkle);
      float width=0.0021+0.0061*z;
      float trace=engraving(d-0.007*z,width*max(0.061,peak),aa);
      // Cut tapering lines into each block. The arcs gather just
      // below a crest where the wood would catch the shallow gouge.
      float rake=0.013+z*(0.039+0.053*crest);
      float marks=0.0;
      for(int j=1;j<5;j++){
        float a=0.21*float(j);
        float cut=0.5+0.5*sin(a*21.13+roll*(1.1+0.93*a)+start);
        float depthMark=rake*(0.077+a*a+0.091*cut);
        float tip=1.0-smoothstep(0.173,0.839,abs(0.931-crest+0.271*a-0.31*cut));
        float thick=(0.00073+0.0027*cut*cut)*tip*tip*z;
        marks+=engraving(d-depthMark,thick,aa)*(1.0-0.719*a);
      }
      sea+=cool*(0.073+0.107*crest)*marks;
      sea+=terra*(0.119*glimmer+0.029*peak)*(1.0-z);
      sea+=cool*(0.049*shade+0.091*band)*peak;
      float falloff=0.37+0.59*glimmer;
      float glitter=engraving(d-0.023*z+0.011*depth*shift,0.0023+0.00191*crest,aa);
      sea+=mix(terra,light,0.57)*(trace+glitter*crest)*glimmer*0.51*breakUp;
      sea+=terra*glimmer*marks*falloff*(0.211+0.31*wrinkle);
      c=mix(c,sea,mask);
      c+=mix(terra,light,glimmer)*tracer*(0.027+0.137*peak+0.417*glimmer)*breakUp;
    }
    c*=exp2(gain+0.171*wrinkle*u_p.z);
    float exposure=0.143+0.011*wash;
    float y=max(0.291*peak3(c),luma709(c))/exposure;
    return u_pal[0]*0.23+c*inversesqrt(1.0+y*y);
  }
`;
