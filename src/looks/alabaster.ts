// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { MOVING_AIR } from './house-lights.js';

// The half cylinder has seven different reveals. Dimensions in the
// camera plane are (x at the crown, crown y, sill y, jamb dx/dy).
const APSE = STILL_LIFE + LIGHT_MOTION + glsl`
  const vec4 lights[7]=vec4[7](
    vec4(116,131,512,-0.087),vec4(374,248,594,-0.041),
    vec4(619,312,635,-0.011),vec4(842,216,641,0.006),
    vec4(1068,318,635,0.017),vec4(1312,256,596,0.043),
    vec4(1561,132,509,0.089)
  );
  float scaleApse() { return max(1.0,u_resolution.x/u_resolution.y*941.0/1672.0); }
  vec2 bay(vec2 fn) {
    float wide=smoothstep(1.777,4.33,u_resolution.x/u_resolution.y);
    return camera(fn,vec2(0.5),vec2(836,470.5-133.0*wide),scaleApse());
  }
  // Cloud breaks travel over the entire church. The marbled
  // alabaster and the air beneath it see the same changing light.
  vec3 breaks() {
    float t=lightPhase(),seed=0.217*u_seed.x;
    float travel=lightTravel(1.0);
    float east=621.0*swingAt(seed-0.41,t,travel)+213.0*travel*sin(u_theta);
    float west=327.0*swingAt(2.0*seed+1.7578,2.0*t,travel);
    float width=143.0+87.0*swingAt(seed+1.37,t,min(1.0,travel));
    return vec3(1007.0+east,491.0+west,width);
  }
  float amberSun(vec2 p,vec3 gap) {
    float side=p.x-0.233*p.y;
    return 0.159+1.631*bell((side-gap.x)/gap.z)+0.917*bell((side-gap.y)/163.0);
  }
`;

export const APSE_AIR = APSE + MOVING_AIR + glsl`
  // Light from a single distant source has a common vanishing
  // point in the image. Follow that line backwards and clip it to
  // the inclined jambs before integrating over the veined glass.
  float rayAt(vec2 p,float slope,vec4 frame,float width,vec3 gap,float pixel) {
    float height=p.y-frame.y;
    float side=p.x-(frame.x+height*frame.w);
    float start=max(0.0,p.y-frame.z);
    float end=height;
    float edge=pixel+2.0+(0.022+0.107*u_p.y)*max(0.0,height);
    float rate=slope-frame.w;
    float chord=rate<0.0 ? -side : side;
    float speed=max(abs(rate),0.0001);
    start=max(start,(chord-width-edge)/speed);
    end=min(end,(chord+width+edge)/speed);
    if(end<=start) return 0.0;
    float span=end-start;
    float mip=log2(3.37+0.079*span+0.19*edge);
    float energy=0.0;
    for(int i=0;i<8;i++) {
      float depth=start+(float(i)+0.5)*(span*0.125);
      vec2 q=p-depth*vec2(slope,1.0);
      vec2 v=vec2(side-depth*rate,min(0.0,q.y-frame.y-width));
      float aperture=min(width-length(v),frame.z-q.y);
      float blur=2.17+pixel+depth*(0.022+0.106*u_p.y);
      float transmission=textureLod(u_material,q/vec2(1672,941),mip).r;
      energy+=smoothstep(-blur,blur,aperture)*transmission*amberSun(q,gap)*
              smoothstep(4.0,77.0,depth)*exp(-0.00161*depth);
    }
    return energy*span/(8.0*(117.0+0.389*span));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=bay(fn);
    float t=lightPhase(),travel=lightTravel(1.0);
    vec2 sun=vec2(1747.0+37.0*travel*sin(t)+17.0*swingAt(1.5708,u_theta,travel),-1247.0);
    float slope=(p.x-sun.x)/(p.y-sun.y);
    float pixel=detailFootprint(scaleApse());
    float shaft=0.0;
    vec3 gap=breaks();
    for(int i=0;i<7;i++) {
      float width=i==3 ? 39.0 : 32.0;
      shaft+=rayAt(p,slope,lights[i],width,gap,pixel);
    }
    vec2 film=p*vec2(0.0031,0.0053)+u_seed.zw;
    float fog=carry(film,vec2(-1.371,0.871),0.11);
    float vapour=carry(3.91*film+0.43*fog,vec2(-2.31,0.717),0.397);
    float streak=brush(vec2(67.31*slope,0.47*fog+u_seed.x));
    float air=exp2(0.73*fog+0.37*vapour+(0.51-0.29*u_p.y)*streak);
    return clamp(vec3(sqrt(0.593*shaft*air),0.5+0.41*fog,0.5+0.43*vapour),0.0,1.0);
  }
`;

export const AMBER_APSE_RAYS = APSE + FINE_DUST + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=bay(fn);
    vec3 field=texture(u_lightField,fn).rgb;
    float light=amberSun(p,breaks());
    float beam=field.r*field.r/0.593;
    float pixel=plateFootprint(scaleApse());
    vec3 plate=negativeAt(p,pixel);
    vec3 broad=negativeAt(p,pixel+41.0);
    vec3 shade=gel(u_pal[1]),ember=gel(u_pal[2]),gold=gel(u_pal[3]);
    float window=smoothstep(0.197,0.57,plate.r);
    float edge=smoothstep(0.063,0.47,broad.r);
    vec3 glass=mix(plate,ember*plate.r,0.317);
    glass=mix(glass,gold*luma709(plate),0.319*smoothstep(0.13,0.63,plate.g));
    float column=(1.0-window)*(1.0-0.79*edge);
    float weight=exp2(2.21*(1.0-u_p.w)*column);
    vec3 cold=mix(vec3(0.761,0.873,1.337),shade,0.227);
    vec3 stone=mix(plate,cold*luma709(plate),0.637)*weight;
    vec3 c=stone*(0.271+0.247*edge*light)*(1.0-0.77*window);
    c+=glass*window*u_p.z*(0.437+1.691*light);
    vec3 sun=mix(ember,gold,0.531);
    float smoke=exp2((field.g-0.5)*1.071);
    c+=sun*u_p.x*(0.217*beam+smoke*edge*(0.0057+0.021*light));
    c+=vec3(0.0019,0.0031,0.0061)*smoke;
    float dust=fineDust(p/941.0,lightPhase()+0.31*sin(u_theta),detailFootprint(scaleApse())/941.0);
    c+=sun*dust*u_p.x*(0.031*edge+1.47*beam);
    c+=u_pal[0]*0.189+shade*0.0017*smoke;
    float side=smoothstep(0.331,0.517,abs(fn.x-0.5));
    float top=smoothstep(0.651,0.941,fn.y);
    // A panoramic crop can bring the brightest pane behind
    // the words. Let it reach full brilliance above the text.
    float knee=0.131+0.097*side+0.659*top*top;
    float x=luma709(c)/knee;
    vec3 color=c/mix(1.0+x,sqrt(1.0+x*x),0.441);
    float crown=smoothstep(0.619,0.939,fn.y)*edge;
    return color+gold*0.179*crown*crown*window*light*u_p.z;
  }
`;
