// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// A travelling lamp on the far side of a steel shutter. The slit in
// the source image runs from y=547 to 575 and opens onto a rain-wet
// floor. Everything in front of the lens shares one light position.
export const FLARE_SWEEP = STILL_LIFE + BOUNDED_LIGHT + glsl`
  vec3 loadingBay(vec2 q,float softness) {
    // Carry the deck into the wings in perspective. Pick a different
    // strip on each side and let fine detail fall out of focus at
    // the edges. The centre crop stays at its usual magnification.
    float aspect=u_resolution.x/u_resolution.y;
    float width=clamp(aspect+0.113,1.711,1.903);
    float x=q.x/width+0.5;
    float wing=smoothstep(0.891,0.951,abs(q.x));
    float y=(561.0-q.y*1087.0)/941.0;
    float lod=log2(max(softness,1087.0*filmPixel()));
    vec3 image=textureLod(u_material,vec2(x,y),lod).rgb;
    if(wing>0.0) {
      float depth=smoothstep(0.0,0.37,-q.y);
      float lateral=0.409*tanh((abs(q.x)-1.669)*1.271);
      float panel=0.5+sign(q.x)*(lateral-0.067*depth);
      float row=0.596+(y-0.596)*(0.839+0.113*sign(q.x));
      vec3 side=textureLod(u_material,vec2(panel,row),max(1.63,lod)).rgb;
      image=mix(image,side*exp2(-0.411*(abs(q.x)-0.75)),wing);
    }
    return image*smoothstep(-0.031,0.093,y);
  }
  float lineImage(float d,float w,float px) {
    float width=length(vec2(w,px));
    return w/width*bell(d/width);
  }
  // Ghost images of the stop on the lens axis. Separate coatings
  // produce a violet outer arc and a warmer, smaller reverse image.
  vec3 ghosts(vec2 p,vec2 lamp,float pulse,vec3 a,vec3 b,float px){
    vec3 c=vec3(0);
    float spread=0.419+1.063*u_p.z;
    for(int i=0;i<9;i++){
      float j=float(i);
      vec2 random=hash22(vec2(j,51)+u_seed.xy);
      float at=-1.571+0.233*j+0.311*(random.x-0.5);
      float size=0.0037+0.173*random.y*random.y;
      vec2 u=(p-spread*lamp*at)*vec2(1.413,0.873)/size;
      vec2 axis=lamp*0.23;
      float arc=max(length(u-axis),length(u+axis));
      vec2 v=abs(u);
      float iris=max(max(v.x,v.y),0.707107*(v.x+v.y));
      float r=mix(arc,iris,0.413);
      float softness=0.063+0.533*random.x+px/size;
      float smear=1.0-smoothstep(0.89-softness,0.971+softness,r);
      float rim=length(vec2(0.019+random.y*0.037,0.67*px/size));
      float edge=0.037/rim*bell((r-0.893)/rim);
      vec3 dye=mix(a,b,0.47+0.457*cos(j*2.931));
      float reflection=0.007+0.059*(1.0-random.y);
      float fade=0.41+0.59*bell((at+0.73)*3.17);
      c+=dye*(smear*0.371+edge*0.691)*reflection*fade*pulse;
    }
    return c;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=boundedTravel(2.013,1.173);
    float slide=swingAt(0.971+0.237*sin(u_seed.y),phase,travel);
    float wind=swingAt(2.337+u_seed.z,-u_theta,travel);
    float lift=swingAt(1.937+u_seed.w,phase,travel);
    float px=opticalPixel();
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    vec2 q=p+vec2(0.0,0.197);
    float x=(0.129+0.229*u_p.y)*aspect*slide;
    vec2 source=vec2(x,0.0031*lift);
    vec2 lamp=source-vec2(0.0,0.197);
    vec2 ray=q-source;
    vec3 plate=loadingBay(q,1.0);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 amber=mix(b,key,0.539);
    vec3 white=mix(key,vec3(1),0.531);
    float sweep=0.69+0.191*lift+0.157*wind;
    float power=(0.297+1.413*u_p.w)*sweep;
    float rim=1.0-smoothstep(0.009,0.017+px,abs(q.y));
    float h=max(0.0,-q.y-0.013);
    float fit=clamp(0.753*aspect,0.509,1.0);
    float stage=smoothstep(0.011,0.024,-q.y);
    float floorKey=0.73*plate.b+0.27*plate.g;
    float reflection=floorKey/(0.131+floorKey);
    vec2 steam=q*vec2(3.713,5.37)+u_seed.xz;
    float air=brush(steam+vec2(0.431*wind,0.253*lift));
    air+=0.413*brush(steam*2.319+0.271*vec2(slide,wind));
    float low=bell(q.y*11.31)*exp2(air*1.171);
    float smoke=(0.317+0.683*u_complexity)*low;
    float spread=(0.133+0.49*h)*fit;
    float distance=ray.x+0.271*x*h;
    float shaft=bell(distance/spread);
    float trail=bell(distance/((0.019+0.527*h)*fit));
    float scatter=bell(distance/(0.417+1.71*h));
    float fade=exp2(-h*5.731);
    float sheen=reflection*(0.026+1.339*trail+0.213*shaft);
    float ambient=0.0023+0.013*bell((ray.x+0.317)*1.931)+0.013*bell((ray.x-0.731)*1.573);
    vec3 c=u_pal[0]*0.37+a*ambient*exp2(0.63*air);
    float wall=smoothstep(0.017,0.027+px,q.y);
    // In the black upper wall the grain of the film is brighter
    // than the shutters. Read the relief from the illuminated foot
    // and let that relief roll off naturally into the rafters.
    float panelY=0.033+0.613*max(q.y,0.0);
    float soften=2.713+21.91*smoothstep(0.107,0.417,q.y);
    vec3 panel=loadingBay(vec2(q.x,panelY),soften);
    float relief=panel.b/(0.0217+panel.b);
    float bounce=(0.091+0.417*scatter+0.61*shaft)*exp2(-9.331*max(q.y,0.0));
    c+=mix(a,key,0.53)*luma709(plate)*0.061+a*floorKey*0.191;
    c+=wall*relief*bounce*mix(a,b,0.137+0.437*shaft);
    c+=a*smoke*(0.047+0.079*scatter);
    c+=amber*power*rim*scatter*(0.041+0.219*floorKey);
    c+=amber*power*smoke*0.171*shaft;
    c+=b*power*0.091*bell((q.y-0.033)*9.79)*scatter*exp2(2.113*air);
    c+=b*stage*power*fade*(0.053*scatter+0.317*shaft)*reflection;
    c+=key*stage*power*fade*(1.53*sheen+0.013*trail);
    float stretch=0.331+1.69*u_p.x;
    float width=ray.x/(stretch*fit);
    float line=lineImage(ray.y,0.00117,px*0.731);
    float aura=lineImage(ray.y,0.0087,px);
    float thread=lineImage(ray.y-0.0037,0.00083,px*0.731);
    float streak=line*exp2(-2.37*abs(width));
    c+=b*power*(1.537*streak+0.139*aura*bell(width*2.19));
    float blue=lineImage(ray.y+0.0063,0.00093,0.83*px);
    c+=a*power*thread*0.773*bell((width+0.417)*3.113);
    c+=b*power*blue*0.837*bell((width-0.279)*4.171);
    c+=key*power*thread*0.539*bell((width+0.791)*9.319);
    c+=key*power*line*(0.211*bell((width+0.41)*7.31)+0.137*bell((width-0.79)*11.31));
    c+=white*power*(line*bell(width*9.17)*0.911+0.123*aura*bell(width*7.17));
    // The clear aperture has finite width even at thumbnail size.
    // Keep the broad bulb bright when camera filtering spreads the
    // narrow diffraction lines. The output grade limits peak luma.
    float diameter=mix(filmPixel(),px,0.231);
    float bulb=lineImage(ray.y,0.00473,diameter)*lineImage(ray.x,0.00931,diameter);
    float core=lineImage(ray.y,0.00237,diameter)*lineImage(ray.x,0.0217,diameter);
    float bloom=exp2(-49.173*length(ray*vec2(1.0/fit,1.0/sqrt(fit))));
    c+=white*power*(8.19*bulb+3.173*core+0.719*bloom);
    c+=amber*power*0.117*spot(ray*vec2(5.413/fit,11.37));
    vec2 diffraction=turn(0.719)*ray;
    float spike=lineImage(diffraction.x,0.0013,px)*bell(diffraction.y*22.91)
      +lineImage(diffraction.y,0.0013,px)*bell(diffraction.x*22.91);
    c+=key*spike*0.349*power;
    c+=ghosts(p,lamp,power*(0.391+1.271*u_complexity),a,b,px);
    float y=max(luma709(c),0.139*peak3(c));
    float spec=stage*trail*reflection*reflection;
    float tail=0.39+0.61*fit;
    float peak=0.091+0.287*spec+2.37*streak*tail+8.37*bulb+1.461*bloom*tail+0.371*spike;
    return c*inversesqrt(1.0+(y/peak)*(y/peak));
  }
`;
