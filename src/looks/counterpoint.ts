// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { MOVING_AIR } from './house-lights.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { WINDOW_DYES } from './window-dyes.js';

const CLERESTORY = STILL_LIFE + WINDOW_DYES + glsl`
  float scaleFlutes() {
    float aspect=u_resolution.x/u_resolution.y;
    float base=max(1.0,aspect*941.0/1672.0);
    return base*(1.0+0.371*pow(max(0.0,(u_p.y-0.15)/1.4),1.47));
  }
  vec2 flutesFrame(vec2 fn) {
    float scale=scaleFlutes();
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.873,4.13,aspect);
    float phone=1.0-smoothstep(0.637,1.719,aspect);
    vec2 halfSize=vec2(aspect,1.0)*(470.5/scale);
    vec2 pivot=vec2(831.0+121.0*phone,521.0+87.0*wide);
    pivot=clamp(pivot,halfSize,vec2(1672,941)-halfSize);
    return camera(fn,vec2(0.5),pivot,scale);
  }
  float aboveSill(vec2 p) {
    float sill=431.0+0.251*p.x;
    return 1.0-smoothstep(sill-7.0,sill+3.0,p.y);
  }
  // The two banks of uneven glass receive different parts of the
  // moving sky. A shaft and the window responsible for it share
  // coordinates, colour, and the same first frame at every speed.
  float skyLight(vec2 p) {
    float rate=max(1.0,max(u_osc,u_wind));
    float t=rate*u_theta;
    float u=(p.x-0.19*p.y)/(837.0+0.51*p.x);
    float west=0.413+u_p.x*(0.379*sin(t-1.31)+0.073*cos(u_theta+0.37));
    float east=0.953+u_p.x*(0.477*cos(t+0.813)+0.127*sin(u_theta-0.257));
    float a=bell((u-west)/0.119);
    float b=bell((u-east)/0.193);
    float eddy=brush(p*vec2(0.0067,0.0029)+u_seed.xy+0.813*orbit(t));
    return (0.241+1.217*a+1.47*b)*exp2(1.07*eddy);
  }
  vec3 projectedGlass(vec2 p,float blur) {
    vec3 plate=textureLod(u_material,p/vec2(1672,941),log2(blur)).rgb;
    float weight=smoothstep(0.021,0.237,peak3(plate));
    float limit=smoothstep(0.0,37.0,min(p.y+9.0,1672.0-p.x));
    return stainedGlass(plate)*weight*aboveSill(p)*limit;
  }
`;

// The inclined strip of light is the integral of the openings toward
// the sun's vanishing point. Filter each sample across the solid angle
// it covers so fine bars do not make a dotted line through the air.
export const COUNTER_AIR = CLERESTORY + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=flutesFrame(fn);
    float t=u_theta*max(1.0,u_osc);
    vec2 vanishing=vec2(1913.0+63.7*u_p.x*sin(t+0.53),-1693.0-37.1*cos(t));
    vec2 ray=normalize(vanishing-p);
    float start=max(0.0,(p.y-431.0-0.251*p.x)/(0.251*ray.x-ray.y));
    float span=min(0.681*p.x+281.0,p.y/(-ray.y));
    float stride=max(0.0,span-start)/19.0;
    float aa=detailFootprint(scaleFlutes());
    vec3 sum=vec3(0);
    for(int i=0;i<19;i++) {
      float distance=start+stride*(float(i)+0.5);
      vec2 source=p+ray*distance;
      float width=3.1+aa+0.81*stride*ray.x+0.013*distance;
      vec3 through=projectedGlass(source,width);
      float fall=exp(-distance*0.00179);
      sum+=through*skyLight(source)*fall;
    }
    vec2 wind=p*vec2(0.0031,0.0047)+u_seed.xw;
    float mist=carry(wind,vec2(-1.73,0.91),0.271);
    float haze=exp2(mist*1.37);
    vec3 scattered=sum*(0.00103*stride*haze);
    return sqrt(clamp(scattered,0.0,1.0));
  }
`;

export const HIGH_WINDOWS = CLERESTORY + FINE_DUST + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=flutesFrame(fn);
    float aa=detailFootprint(scaleFlutes());
    vec3 plate=negativeAt(p,plateFootprint(scaleFlutes()));
    float strength=peak3(plate);
    float open=aboveSill(p)*smoothstep(0.013,0.27,strength);
    float sky=skyLight(p);
    vec3 filterColor=stainedGlass(plate);
    vec3 glass=mix(plate,filterColor,open);
    vec3 wall=roomLight(plate,0.31);
    vec3 field=texture(u_lightField,fn).rgb;
    vec3 air=field*field;
    vec3 broad=projectedGlass(p,37.1+aa);
    vec3 nearField=projectedGlass(p,9.3+aa);
    float body=0.37+0.713*u_p.z;
    float key=(0.137+0.791*sky)*body;
    vec3 c=mix(wall*(0.417+0.301*sky),glass*key,open);
    c+=(air+(0.091*broad+0.137*nearField)*key)*u_p.w;
    float t=u_theta*max(1.0,u_osc)+0.29*sin(u_theta);
    float dust=fineDust(p/941.0,t,aa/941.0);
    c+=dust*(0.013+air*2.73)*u_p.w;
    float edge=smoothstep(0.141,0.493,abs(fn.x-0.5));
    float skyEdge=smoothstep(0.641,0.947,fn.y);
    float knee=0.103+0.267*edge+0.511*skyEdge;
    return c/(1.0+luma709(c)/knee);
  }
`;
