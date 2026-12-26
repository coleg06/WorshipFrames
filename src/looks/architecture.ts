// SPDX-License-Identifier: Apache-2.0
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { RADIANCE } from './radiance.js';
import { WAX } from './candle.js';

// Architecture is stationary. Atmospheric density behind a window and
// within each beam varies at a lower frequency than the stone surface.
export const WINDOW_AIR = RADIANCE + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 v=framePoint(fn)*vec2(1.89,5.79)+u_seed.zw;
    float sky=carry(v,vec2(1.32,0.12),0.0);
    float vapor=carry(v*vec2(2.76,2.17)+0.33*sky,vec2(2.38,0.53),0.306);
    return clamp(vec3(0.50+0.32*sky,0.50+0.35*vapor,0),0.0,1.0);
  }
`;

const AISLE = glsl`
  vec3 apse(vec2 p,float pixel,bool night) {
    vec2 size=vec2(textureSize(u_material,0));
    vec2 q=p/size;
    float side=max(-q.x,q.x-1.0);
    if(side<=0.0) return negativeAt(p,pixel);
    // A side chapel at a shallow angle. Mirror the closest pier, then
    // project the adjoining bay from the opposite aisle into the shadows.
    // The lower edge at night stays behind a dark foreground pew. Only
    // lantern-free stone above the original row of tapers can be repeated.
    bool left=q.x<0.0;
    float depth=1.0/(1.0+1.66*side);
    vec2 bay=vec2(0.75*side*depth,0.584+(q.y-0.584)*depth);
    if(!left) bay.x=1.0-bay.x;
    float lod=log2(max(pixel,1.0+1.76*side));
    vec3 stone=textureLod(u_material,bay,lod).rgb;
    float tail=smoothstep(0.047,0.109,side);
    if(!night) {
      // The lit face ends at a weathered return, not a second copy of
      // the same highlights and joints reflected across the screen edge.
      float patchX=0.091-0.64*side;
      vec2 returnFace=vec2(left?patchX:1.0-patchX,0.147+0.783*q.y);
      vec3 pier=textureLod(u_material,returnFace,lod).rgb;
      float bevel=smoothstep(0.0,0.007,side)*(1.0-smoothstep(0.062,0.105,side));
      stone=mix(stone,pier*(left?0.45:1.18),bevel);
    }
    if(night) {
      if(left) {
        // The near pew turns just outside the lens. Behind that rounded
        // corner expose the adjacent section of the same stone pier.
        vec2 masonry=vec2(bay.x,bay.y-0.134);
        masonry.y=0.413-abs(0.413-masonry.y);
        vec3 wall=textureLod(u_material,masonry,lod).rgb;
        float corner=4.12*smoothstep(473.0,500.0,p.y);
        float reveal=smoothstep(corner,corner+1.85+pixel,-p.x);
        stone=mix(stone,wall,reveal*smoothstep(0.413,0.467,bay.y));
      }
      // Follow the vault down to the pew rail. Extending the first bay
      // as-is below the rail would create copies of the foreground flame.
      float run=1.0/(1.0+0.41*side);
      vec2 upper=vec2(0.064+0.78*side*run,0.35+(q.y-0.56)*0.69*run);
      upper.x=0.353-abs(0.353-mod(upper.x,0.706));
      upper.y=0.012+abs(upper.y);
      if(left) upper.x=1.0-upper.x;
      float rail=smoothstep(0.433,0.657,q.y);
      vec3 back=textureLod(u_material,upper,lod).rgb;
      // Dark wood in the lower foreground still reflects some light.
      vec2 seat=vec2(0.216+0.42*upper.x,0.83+0.59*(q.y-0.74));
      vec3 wood=textureLod(u_material,seat,lod+1.59).rgb;
      wood*=0.17/(1.0+83.0*peak3(wood));
      back=mix(back*vec3(0.83,0.985,1.4),wood,rail);
      stone=mix(stone,back,tail);
    }
    float reflected=0.51*bell((side-0.48)*5.47)*bell((q.y-0.4)*1.94);
    float falloff=0.124+0.876*exp(-5.9*side);
    return stone*(falloff+reflected*tail);
  }
`;

export const MORNING_NAVE = STILL_LIFE + LIGHT_MOTION + AISLE + FINE_DUST + glsl`
  // Each high window subtends an angle. In side view its light widens
  // below the sill and moves across the piers as a cloud passes outside.
  float lancetLight(vec2 p,vec2 center,float rake,float softness,float driftCloud) {
    vec2 q=p-center;
    float run=max(0.0,q.y);
    float fall=smoothstep(-0.126,0.081,q.y)*exp(-1.63*run);
    float span=(0.034+0.041*run)*softness;
    float edge=(q.x+run*rake)/span;
    float transmission=bell(edge)+0.45*bell(0.45*edge);
    float split=0.57+0.43*smoothstep(-0.53,0.52,cos(edge*3.31+driftCloud));
    return transmission*fall*split;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=1.0+0.646*(u_p.x-0.3)+0.12*smoothstep(1.86,3.71,aspect);
    vec2 p=camera(fn,vec2(0.5,0.5),vec2(828,473),scale);
    float aa=detailFootprint(scale);
    vec3 stone=apse(p,plateFootprint(scale),false);
    vec2 x=p/941.0;
    float travel=lightTravel(1.0);
    float phase=lightPhase();
    float start=u_seed.w*0.134;
    float t=start+phase;
    vec2 vapor=texture(u_lightField,fn).rg-0.5;
    float a=swingAt(start,phase,travel)+0.23*swingAt(2.0*start+u_seed.z+0.5*PI,2.0*phase,travel);
    float b=swingAt(start+0.5*PI,phase,travel)+0.21*swingAt(3.0*start+u_seed.y,3.0*phase,travel);
    float rake=1.284+0.061*a;
    float width=0.61+1.04*u_p.y;
    float light=lancetLight(x,vec2(1.337,0.071),rake,width,t+1.87)*(0.69+0.251*a);
    light+=lancetLight(x,vec2(1.247,0.169),rake-0.085,0.82*width,t)*(0.78-0.29*b);
    light+=lancetLight(x,vec2(1.18,0.242),rake-0.163,0.63*width,t+0.743)*(0.44-0.248*a);
    // Low raking light on individual blocks and the three reflected pools.
    float wash=bell((x.x+1.66*x.y-1.581-0.144*a)*3.1);
    float floorGate=smoothstep(0.682,0.79,x.y);
    float pool=bell((x.x+1.853*x.y-1.98-0.083*b)*7.43);
    float sun=0.76+0.22*a-0.107*b+0.45*vapor.x;
    float window=smoothstep(0.091,0.52,stone.r)*smoothstep(0.019,0.20,stone.g);
    float side=1.0-smoothstep(0.77,1.19,abs(x.x-0.879));
    float scatter=light*exp2(2.03*vapor.x+1.02*vapor.y)*(1.0-floorGate)*side;
    vec3 gold=mix(vec3(1.0,0.587,0.244),gel(u_pal[3]),0.23);
    vec3 ambient=mix(vec3(0.24,0.32,0.47),gel(u_pal[1]),0.26);
    float back=0.20+1.39*u_p.w;
    vec3 c=roomLight(stone,0.31)*(0.48+0.18*b+0.31*back);
    c+=stone*gold*back*(0.48*sun+0.76*wash+pool*floorGate*1.41+light*0.95);
    c+=ambient*0.021*(0.35+u_p.z)*side;
    float motes=fineDust(x,t,aa/941.0);
    c+=gold*(0.24+0.71*back)*scatter*(0.181*u_p.z+0.69*motes);
    c+=gold*stone.r*window*back*(0.43+0.31*b);
    c*=0.96/(1.0+luma709(c)*4.46);
    return c+gold*window*back*(0.041+0.027*a);
  }
`;

export const NIGHT_NAVE = WAX + AISLE + FINE_DUST + glsl`
  // Tapers, from near to far, with different apparent lengths and
  // response times. Both sides receive the same broad, slower draft.
  const vec2 BASE[7]=vec2[](vec2(241.5,553.0),vec2(1456.3,530.6),
    vec2(660.9,527.1),vec2(1116.3,530.0),vec2(733.8,528.7),
    vec2(1030.0,529.8),vec2(753.2,527.8));
  const float H[7]=float[](65.0,37.0,21.0,15.0,10.0,9.0,8.2);
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=1.014+0.16*smoothstep(2.0,4.98,aspect);
    vec2 p=camera(fn,vec2(0.5,0.5),vec2(839,474),scale);
    float aa=detailFootprint(scale);
    float pixel=plateFootprint(scale);
    vec3 plate=apse(p,pixel,true);
    float t=u_theta,phase=t+u_seed.w*0.173;
    vec3 warm=mix(vec3(1.0,0.535,0.168),gel(u_pal[3]),0.19);
    vec3 blue=mix(vec3(0.22,0.482,1.0),gel(u_pal[1]),0.31);
    float window=smoothstep(0.003,0.033,plate.b-plate.r);
    float vault=0.72+0.19*cos(phase)+0.057*sin(3.0*phase);
    // Flame and reflected light share a heat curve. The brightest two
    // tapers are resolved optically, the distant ones are subpixel lamps.
    float light=0.0;
    vec3 fire=vec3(0.0);
    float glow=u_p.x;
    for(int i=0;i<7;i++){
      vec2 delta=p-BASE[i];
      float h=H[i];
      Burn b=combustion(float(i),0.12+1.58*u_p.y);
      vec2 source=delta/h-vec2(0.43*b.lean,-0.34*b.rise);
      float d=dot(source,source);
      float flux=b.heat*b.heat*(0.47+0.94*glow);
      light+=flux/(1.0+0.218*d);
      if(i<2) {
        // Recover the dim wood behind each originally luminous wick.
        // Leave the brass cup, white taper and wall detail untouched.
        float x=abs(delta.x)/h;
        float strip=(1.0-smoothstep(0.12,0.251,x))
          *smoothstep(-1.18,-0.97,delta.y/h)*(1.0-smoothstep(-0.154,-0.034,delta.y/h));
        if(strip>0.0){
          // Sample relative to the taper's centre rather than the
          // fragment, so the clean plate never catches the original flame.
          vec2 edge=vec2(0.247*h,0.0);
          vec2 row=vec2(BASE[i].x,p.y);
          vec3 surround=mix(negativeAt(row-edge,pixel),negativeAt(row+edge,pixel),
                            smoothstep(-edge.x,edge.x,delta.x));
          plate=mix(plate,surround,strip);
        }
        vec2 tip=BASE[i]-vec2(0.0,0.137*h);
        if(d<2.25) fire+=plume(p,tip,BASE[i],h,b,aa+0.85,0.68)*glow;
        fire+=scatter(p,tip,h,b,0.77*glow);
      } else {
        fire+=warm*flux*glow*spot(source*vec2(3.4,1.54))*0.71;
      }
      vec2 r=vec2(delta.x+0.083*h*b.lean,delta.y-h*5.31)/h;
      light+=flux*spot(r*vec2(0.408,0.096))*0.71*smoothstep(608.0,762.0,p.y);
    }
    float gold=smoothstep(0.002,0.071,plate.r-plate.b);
    float dusk=(0.31+u_p.z*1.63)*vault;
    vec3 c=roomLight(plate,0.32)*(0.59+0.42*dusk);
    c+=plate*warm*gold*((0.22+light)*glow+0.124*cos(phase+0.009*p.x));
    c+=plate.b*blue*(0.64+1.17*window)*dusk;
    c+=blue*0.017*spot((p-vec2(882,286))/vec2(318,344))*dusk;
    c+=warm*fineDust(p/941.0,t,aa/941.0)*light*0.12;
    c*=0.94/(1.0+1.27*luma709(c));
    return c+fire;
  }
`;

export const CLOISTER = STILL_LIFE + LIGHT_MOTION + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float tilt=385.0*(u_p.y-0.26);
    float scale=1.002+0.611*(u_p.x-0.38)+0.148*smoothstep(2.05,4.72,aspect);
    scale+=(1.0-smoothstep(1.0,1.17,scale))*abs(tilt)*0.00244;
    vec2 p=camera(fn,vec2(0.50),vec2(824,470.5),scale);
    float pixel=plateFootprint(scale);
    // A small extra crop leaves room to tilt the camera up or down even
    // at the widest spacing. Both edges stay on real stone.
    float travel=470.5*(1.0-1.0/scale);
    p.y+=clamp(tilt,-travel,travel);
    float outer=max(-p.x,p.x-1672.0);
    // Join the masonry inside the solid part of a pier. Repeat the
    // structural pitch, never a mirrored face or a mirrored paving joint.
    const float pitch=568.0;
    vec2 q=p;
    if(outer>0.0) q.x=534.5+mod(p.x<0.0?p.x:p.x-1672.0,pitch);
    vec3 plate=negativeAt(q,pixel);
    if(outer>0.0 && outer<22.0) {
      vec2 edge=vec2(p.x<0.0?0.5:1671.5,p.y);
      plate=mix(negativeAt(edge,pixel+outer*0.71),plate,smoothstep(0.0,22.0,outer));
    }
    vec2 x=p/941.0;
    float start=u_seed.y*0.18;
    float phase=lightPhase();
    float span=lightTravel(1.0);
    float breeze=swingAt(start,phase,span);
    vec2 wind=texture(u_lightField,fn).rg-0.5;
    // Sky, lake and hills all carry cool skylight. The dry stone is warm.
    float outside=smoothstep(0.003,0.027,plate.b-plate.r*0.84)
                 *(1.0-smoothstep(586.0,628.0,p.y));
    if(outer>0.0){
      // Extend the colonnade without repeating the lake, horizon or
      // sunset. The next arch looks uphill at a nearer, wooded ridge.
      float u=clamp((mod(outer,pitch)-62.0)/448.0,0.0,1.0);
      if(p.x<0.0) u=1.0-u;
      float ridgeX=mix(145.0,407.0,u);
      if(p.x>1672.0) ridgeX=1672.0-ridgeX;
      float height=0.217*min(880.0,outer)+11.0*sin(0.009*outer);
      float ridgeY=q.y+(167.0+height)*max(0.0,1.0-q.y/611.0);
      vec3 tree=negativeAt(vec2(ridgeX,ridgeY),pixel);
      float mist=bell((ridgeY-483.0)*0.009);
      tree+=vec3(0.015,0.019,0.032)*mist*(0.61+wind.x);
      // The red band of sunset is still sky. Classify the upper arch
      // by luminance too, so no piece of the old horizon shows through.
      float sky=smoothstep(0.043,0.125,plate.b)*(1.0-smoothstep(412.0,497.0,p.y));
      outside=max(outside,sky);
      plate=mix(plate,tree,outside*smoothstep(0.0,14.0,outer));
    }
    float shore=smoothstep(0.382,0.486,x.y);
    float lowCloud=bell((x.y-0.51-0.071*wind.x+0.039*swingAt(start+0.37*x.x,phase,span))*9.8);
    float cloud=exp2(-2.33*wind.x-0.81*wind.y);
    float mist=smoothstep(-0.115,0.213,wind.y+0.53*wind.x)*lowCloud;
    float side=smoothstep(0.0,1041.0,outer);
    float opening=bell((x.x-1.47+0.38*breeze)*1.84);
    float sunlight=(0.46+0.38*swingAt(start+0.26*x.x+0.5*PI,phase,span)+0.24*opening)*u_p.z;
    vec3 warm=mix(vec3(1.0,0.428,0.173),gel(u_pal[3]),0.28);
    vec3 dawn=mix(vec3(0.431,0.534,0.77),gel(u_pal[1]),0.32);
    vec3 c=roomLight(plate,0.47);
    c*=mix(0.67+0.61*sunlight,0.339+0.29*cloud,outside);
    float horizon=bell((x.y-0.408+0.013*wind.y)*13.8);
    c+=outside*(dawn*mist*(0.064+0.115*shore)+warm*sunlight*horizon*(0.075+0.18*opening));
    // Cloud shadows crossing the water break up the narrow sun track.
    float water=smoothstep(438.0,451.0,p.y)*(1.0-smoothstep(496.0,532.0,p.y));
    float glints=brush(vec2(x.x*68.0,x.y*517.0)+u_seed.wx+1.08*(orbit(start)+span*(orbit(start+phase)-orbit(start))));
    float lake=water*bell((x.x-0.925)*7.23)*smoothstep(0.067,0.127,plate.b);
    c+=warm*lake*sunlight*smoothstep(0.36,0.99,glints)*0.083;
    float floorLight=bell((x.x+1.97*x.y-2.77+0.56*breeze)*2.07);
    c+=plate*warm*smoothstep(0.79,0.901,x.y)*(0.21+1.71*floorLight)*u_p.z;
    c*=mix(1.0,0.29+0.114*cos(x.x),side);
    return c/(1.0+luma709(c)*4.42);
  }
`;
