// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { RADIANCE } from './radiance.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

// The aperture of a thurible stays in the left aisle. The dish is
// large enough to fill a portrait crop. The opposite end of the table
// stays in darkness on a wide display.
const FRAME = LIGHT_MOTION + glsl`
  vec2 fumeFrame(bool bowl) {
    float a=u_outputRes.x/u_outputRes.y;
    float height=bowl?1113.0+209.0*(1.0-smoothstep(0.59,1.781,a)):941.0;
    return vec2(a,1.0)*height;
  }
  vec2 sceneAt(vec2 fn,bool bowl) {
    vec2 view=fumeFrame(bowl);
    if(bowl) {
      float right=min(1672.0,1226.0+0.5*view.x);
      return vec2(right,941.0)+vec2(fn.x-1.0,-fn.y)*view;
    }
    float start=max(0.0,324.0-0.391*view.x);
    float extra=max(0.0,view.x-1672.0);
    return vec2(start-extra*0.087,0.0)+vec2(fn.x,1.0-fn.y)*view;
  }
  vec2 origin(bool bowl) { return bowl?vec2(1241.0,496.0):vec2(326.0,603.0); }
  vec2 relativeToBurner(vec2 pixel,bool bowl) {
    return (pixel-origin(bowl))*vec2(1,-1)/941.0;
  }
`;

const TRANSPORT = RADIANCE + FRAME + MOVING_AIR + glsl`
  // A pair of staggered trains of vortices. They travel with the
  // rising gas. Inverse rotation through each core folds the sheet
  // back on itself without scaling or stretching the metal underneath.
  vec2 roll(vec2 p,float size,float lead,float speed,float strength) {
    float turns=max(1.0,u_wind);
    float phase=turns*u_phase;
    float distance=speed*u_loopSec*u_speed/turns;
    float w=0.5-0.5*cos(TAU*(phase+lead));
    vec2 layers=vec2(w,1.0-w);
    for(int i=0;i<2;i++) {
      float k=float(i);
      float start=fract(lead+k*0.5);
      float trip=mod(floor(start+phase),turns);
      float age=fract(start+phase)-start;
      float row=(p.y-distance*age)/size+lead*2.33+0.33*k;
      vec2 seed=vec2(floor(row)+13.0*trip,lead*41.91+k)+u_seed.xz;
      vec2 rnd=hash22(seed);
      float signX=rnd.x<0.5?-1.0:1.0;
      float x=signX*(0.071+0.177*rnd.y);
      vec2 d=vec2(p.x/size-x,fract(row)-0.5);
      float r=length(d);
      float influence=1.0-smoothstep(0.027,0.489,r);
      float torque=signX*influence*influence*(1.17+1.137*rnd.y);
      vec2 rotate=turn(torque*strength*layers[i])*d;
      p+=size*(rotate-d);
    }
    return p;
  }

  // Air moving through the narrow folds has lost the shortest
  // wavelengths to diffusion. Use only the first two scales here.
  float softEddy(vec2 p) {
    return brush(p)*0.719+brush(turn(0.917)*p*1.91+vec2(7.1,13.9))*0.217;
  }
  float ripple(vec2 p,float speed,float lead) {
    float turns=max(1.0,u_wind);
    float phase=turns*u_phase;
    vec2 start=fract(lead+vec2(0,0.5));
    vec2 time=fract(start+phase)-start;
    vec2 pass=mod(floor(start+phase),turns);
    float w=0.5-0.5*cos(TAU*(phase+lead));
    vec2 delta=time*(speed*u_loopSec*u_speed/turns);
    vec2 a=p-vec2(0.0,delta.x)+vec2(11,27)*pass.x;
    vec2 b=p-vec2(0.0,delta.y)+vec2(19,31)*pass.y+vec2(31,73);
    return dot(normalize(vec2(w,1.0-w)),vec2(softEddy(a),softEddy(b)));
  }

  // A sheet of smoke turns edge-on and folds away from the eye.
  // Path length increases abruptly on the grazing side. On the other
  // side it falls gradually as the sheet disperses into the air.
  float foldLight(float x,float radius,float spread,float facing) {
    float blur=spread+0.131*radius;
    float width=sqrt(radius*radius+blur*blur);
    float edge=x-radius*facing;
    float side=smoothstep(-blur,blur,edge*facing);
    float rim=bell(edge/blur)*abs(facing);
    float path=mix(1.17*width,blur,side);
    float veil=bell(edge/path);
    return (0.319*veil+0.539*rim)*radius/width;
  }
  vec2 streamOfSmoke(vec2 q,float h,float axis,float breadth,float flow,float side,float aa) {
    float lift=max(h,0.0);
    float curl=smoothstep(0.013,0.413,lift);
    float width=breadth*(0.0061+0.0327*lift+0.0311*curl);
    float tilt=sin(q.y*18.79+side*1.91+1.13*flow);
    float fan=width*(0.83+0.29*tilt);
    float d=q.x-axis;
    float spread=aa+0.0011+0.0031*curl+0.013*lift*lift;
    float front=foldLight(d,fan,spread,tilt);
    float back=foldLight(d+0.91*width*flow,width*(0.79+0.17*flow),1.37*spread,-0.67*tilt);
    float haze=bell(d/(2.27*width+aa));
    float attenuation=exp2(-lift*3.19+0.871*flow);
    float opacity=attenuation*smoothstep(-0.003,0.013,h)*(1.0-smoothstep(0.41,0.971,h));
    return vec2(0.793*front+0.211*back,0.293*haze)*opacity;
  }
  vec3 airborne(vec2 fn,bool bowl) {
    vec2 size=fumeFrame(bowl);
    vec2 p=relativeToBurner(sceneAt(fn,bowl),bowl);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float sweep=swingAt(0.431+0.173*u_seed.z,t,travel);
    float reach=bowl?0.141+0.941*u_p.x:u_p.y;
    float breadth=bowl?0.491+1.017*u_p.y:u_p.z;
    float signX=bowl?-1.0:1.0;
    float h=max(p.y,0.0);
    float lift=smoothstep(0.001,0.171,h);
    float breeze=signX*reach*(0.261+0.187*sweep);
    float cloud=carry(p*vec2(3.71,5.19)+u_seed.wx,vec2(0.719*signX,1.031),0.19);
    float air=0.5+0.5*cloud*inversesqrt(1.0+1.17*cloud*cloud);
    p.x-=breeze*h*lift;
    float rollup=smoothstep(0.039,0.314,h)*(0.179+0.617*reach)/(1.0+0.213*reach*reach);
    vec2 q=roll(p,0.391,0.173,0.079,rollup);
    q=roll(q,0.217,0.431,0.097,0.893*rollup);
    float wave=ripple(q*vec2(5.391,4.711)+u_seed.zy,0.491,0.773);
    float filament=ripple(q*vec2(11.31,9.711)+wave*0.217+u_seed.wx,0.861,0.371);
    q.x+=(0.033*wave+0.0081*filament)*reach*lift;
    q.y+=0.027*rollup*wave;
    float wrinkle=0.719*wave+0.349*filament;
    // A vortex may bring several folds within a single pixel. Measure
    // the deformed footprint before the early exit on the clear side.
    float aa=0.59*opticalPixel()*size.y/941.0;
    float path=0.51*length(vec2(dFdx(q.x),dFdy(q.x)));
    aa=clamp(path,aa,5.0*aa);
    if(p.y< -0.011 || p.y>0.981 || abs(p.x)>0.659) return vec3(0.0,0.0,air);
    float alongside=h*smoothstep(0.0,0.13,h);
    // Individual outlets share a draught but different shedding
    // frequencies. The near-vent offsets stay fixed at all settings.
    float eddy=ripple(q*vec2(7.113,5.371)+u_seed.xw,0.671,0.191);
    float wind=smoothstep(0.009,0.33,h)*(0.029+0.059*reach);
    vec2 left=q+vec2(eddy,0.539*filament)*wind;
    vec2 right=q+vec2(0.837*filament,-0.711*eddy)*wind;
    float first=0.573*wrinkle+0.671*eddy;
    float last=0.73*wrinkle-0.461*filament;
    vec2 smoke;
    if(bowl) {
      // Entrainment draws both filaments into the same column
      // above the charcoal. Keep the distance positive even at zero.
      float join=smoothstep(0.039,0.569,h);
      float distance=mix(0.0337,0.009+0.029*u_p.z,join);
      distance+=0.209*u_p.z*alongside*exp(-3.11*h);
      smoke=streamOfSmoke(left,p.y-0.001,-distance,breadth,first,-1.0,aa);
      smoke+=streamOfSmoke(right,p.y+0.007,distance,breadth*0.811,last,1.0,aa)*0.853;
    } else {
      float gap=0.043+alongside*0.049;
      smoke=streamOfSmoke(left,p.y,-gap,breadth*0.917,first,-1.0,aa)*0.711;
      smoke+=streamOfSmoke(q,p.y-0.006,0.001,breadth*0.69,wrinkle,0.0,aa)*0.319;
      smoke+=streamOfSmoke(right,p.y,gap,breadth,last,1.0,aa);
    }
    smoke*=1.0-smoothstep(0.431,0.651,abs(p.x));
    return vec3(1.0-exp(-smoke),air);
  }
`;

export const THURIBLE_AIR = TRANSPORT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) { return airborne(fn,false); }
`;
export const RESIN_AIR = TRANSPORT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) { return airborne(fn,true); }
`;

const OPTICS = STILL_LIFE + FRAME + glsl`
  vec3 scattering(vec3 air,vec3 key,vec3 tint,float rim,float power) {
    float light=exp2((air.b-0.5)*1.23);
    float depth=air.r+0.513*air.g;
    vec3 veil=tint*air.g*0.061+key*air.r*(0.173+0.351*rim);
    return veil*power*light*(1.0-0.29*depth);
  }
`;

export const THURIBLE = OPTICS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=fumeFrame(false);
    vec2 p=sceneAt(fn,false);
    vec2 q=relativeToBurner(p,false);
    vec3 air=textureLod(u_lightField,fn,0.0).rgb;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float move=swingAt(0.291,t,travel);
    float flicker=swingAt(1.71,3.0*t,travel);
    // Only the distant, empty wall separates the chain and window.
    // Keep the chain straight and the pierced metal in crisp focus.
    float extension=max(0.0,size.x-1672.0)*0.913;
    float squeeze=clamp((p.x-493.0)/(943.0+extension),0.0,1.0);
    vec2 pos=p-vec2(extension*squeeze,0.0);
    float soft=1.0+smoothstep(0.0,337.0,extension)*10.13*smoothstep(0.0,0.271,min(squeeze,1.0-squeeze));
    vec3 metal=negativeAt(pos,soft*941.0*filmPixel());
    vec3 gold=mix(vec3(1,0.619,0.231),gel(u_pal[3]),0.239);
    vec3 blue=mix(vec3(0.329,0.517,0.781),gel(u_pal[1]),0.281);
    vec3 pearl=mix(vec3(1,0.897,0.713),gel(u_pal[2]),0.241);
    float sky=exp2(1.913*(air.b-0.5));
    float beam=bell((q.y-0.391*q.x-0.059*move)/0.187);
    float aperture=0.71+0.167*move+0.113*flicker;
    float lamp=0.217+aperture*(0.693*sky+0.371*beam);
    vec3 c=roomLight(metal,0.197)*lamp;
    float shine=smoothstep(0.031,0.369,metal.r);
    c+=gold*shine*metal.r*(0.113+0.337*aperture);
    float windows=smoothstep(1359.0,1631.0,pos.x);
    c+=gold*windows*0.041*lamp;
    float near=bell(q.x*7.173);
    float relief=smoothstep(0.0,0.193,metal.r);
    float inside=smoothstep(-223.0,141.0,pos.x);
    c+=blue*0.0057+pearl*(0.0047+0.0137*beam)*sky*inside*(1.0-0.713*near);
    float vents=bell((q.x-0.046)*99.0)+bell((q.x+0.039)*117.0);
    float heat=vents*bell(q.y*113.0);
    c+=vec3(0.193,0.037,0.003)*heat*(0.37+0.17*flicker);
    vec3 smoke=scattering(air,pearl,blue,0.47+0.41*beam,u_p.x);
    float finial=1.0-smoothstep(0.73,1.317,length((q-vec2(-0.001,0.097))/vec2(0.027,0.053)));
    c+=smoke*(1.0-0.417*relief)*(1.0-0.831*finial);
    return c;
  }
`;

export const FRANKINCENSE = OPTICS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=fumeFrame(true);
    vec2 p=sceneAt(fn,true);
    vec2 q=relativeToBurner(p,true);
    vec3 air=textureLod(u_lightField,fn,0.0).rgb;
    vec3 plate=negativeAt(p,filmPixel()*size.y);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float warm=swingAt(2.337,2.0*t,travel);
    float draft=swingAt(1.27,t,travel);
    float hot=0.861+0.217*warm+0.133*swingAt(0.71,5.0*t,travel);
    vec3 pearl=mix(vec3(0.731,0.881,1.0),gel(u_pal[3]),0.237);
    vec3 cold=mix(vec3(0.171,0.371,0.491),gel(u_pal[1]),0.337);
    vec3 honey=mix(vec3(1.0,0.561,0.213),gel(u_pal[2]),0.23);
    float sky=exp2(1.193*(air.b-0.5));
    float rake=bell((q.y-0.337*q.x-0.371+0.131*draft)*4.81);
    rake*=smoothstep(-1.37,-0.227,q.x);
    float edge=smoothstep(0.0,0.451,q.x+0.237*q.y);
    float ember=bell(q.x*7.19)*bell((q.y+0.031)*7.37);
    float light=max(0.0,plate.r-plate.b);
    float fire=smoothstep(0.021,0.139,light)*ember;
    float fade=0.493+0.109*draft+0.113*sky+0.153*edge;
    vec3 c=roomLight(plate,0.217)*mix(fade,hot,fire);
    c+=honey*light*(fire*hot+0.113*edge);
    c+=cold*(0.0077+0.0191*rake)*sky;
    c+=honey*0.019*ember*hot;
    float heat=0.819*exp(-max(q.y,0.0)*10.3);
    vec3 rim=mix(pearl,honey,heat);
    vec3 smoke=scattering(air,rim,honey,u_p.w,0.611+0.537*u_p.w);
    float clear=1.0-smoothstep(0.073,0.177,plate.r)*smoothstep(-0.021,0.031,q.y);
    c+=smoke*clear*(0.731+0.597*rake);
    float l=luma709(c);
    c*=inversesqrt(1.0+pow(l/0.31,2.0));
    return c;
  }
`;
