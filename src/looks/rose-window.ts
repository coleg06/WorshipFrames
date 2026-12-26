// SPDX-License-Identifier: Apache-2.0
import { WINDOW_DYES } from './window-dyes.js';
import { glsl } from './shared.js';
import { MOVING_AIR } from './house-lights.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';

// Keep one calibrated plane for the glass, stone reveal and light field.
// The camera coordinates include both the aspect crop and the size dial.
const ROSE_GEOMETRY = STILL_LIFE + WINDOW_DYES + glsl`
  const vec2 center=vec2(364,346);
  const vec2 radii=vec2(286,292);
  float roseScale() {
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.573,1.373,aspect);
    float wide=smoothstep(1.81,4.71,aspect);
    float size=(u_p.y-0.25)/0.25;
    return mix(1.0+0.357*size+0.057*wide,0.531+0.247*size,portrait);
  }
  vec2 stonePlane(vec2 fn) {
    float scale=roseScale();
    float height=941.0/scale;
    float width=height*u_resolution.x/u_resolution.y;
    vec2 pivot=min(vec2(31.0,23.0),center-vec2(0.229*width,0.331*height));
    pivot=clamp(pivot,vec2(0),max(vec2(1672,941)-vec2(width,height),vec2(0)));
    pivot.x=max(pivot.x,center.x-0.5*width);
    return camera(fn,vec2(0,1),pivot,scale);
  }
  float circulation() { return max(1.0,u_osc); }
  vec2 skyArc() {
    float t=u_theta*circulation();
    return vec2(0.371+0.379*sin(t+u_seed.y),0.217*cos(t*2.0+0.33*u_seed.w));
  }
  float opening(vec2 entry,vec2 arc) {
    float key=spot((entry-vec2(0.29+0.37*arc.x,-0.219+0.417*arc.y))*vec2(2.73,3.49));
    return key+0.49*spot((entry-vec2(0.193-0.471*arc.y,0.39+0.27*arc.x))*vec2(3.47,4.71));
  }
`;

// Intersect the camera ray with the cone passing through the circle.
// Integrate the transmitted spectrum over the visible chord. A piece
// of the window in shadow cannot light the dust behind it.
export const ROSE_AIR = ROSE_GEOMETRY + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=(stonePlane(fn)-center)/radii;
    float n=circulation();
    float t=u_theta*n;
    float tilt=0.541+0.019*sin(t+0.073*u_seed.y)+0.011*cos(u_theta);
    vec2 sun=vec2(cos(tilt),sin(tilt));
    vec2 normal=vec2(-sun.y,sun.x);
    float along=dot(sun,p);
    float across=dot(normal,p)/(1.0+0.117*max(0.0,along));
    if(abs(across)>1.0 || along< -1.0) return vec3(0);
    float halfWidth=sqrt(max(0.0,1.0-across*across));
    float span=clamp(along+halfWidth,0.0,halfWidth*2.0);
    if(span<=0.0) return vec3(0);
    float pixel=detailFootprint(roseScale());
    vec2 arc=skyArc();
    float stripe=brush(vec2(across*11.31+0.31*arc.y+0.13*arc.x,u_seed.x));
    float sky=1.0-smoothstep(0.711,1.0,abs(across));
    vec3 light=vec3(0);
    for(int i=0;i<16;i++){
      float x=span*((float(i)+0.5)/16.0)-halfWidth;
      float distance=along-x;
      vec2 entry=sun*x+normal*across;
      float blur=6.17+10.3*distance+pixel;
      vec3 pane=textureLod(u_material,(center+entry*radii)/vec2(1672,941),log2(blur)).rgb;
      float incident=0.047+2.17*opening(entry,arc);
      light+=pane*incident*exp2(0.59*stripe/(1.0+1.17*distance)-1.13*distance);
    }
    float mist=carry(p*1.83+u_seed.xw,vec2(1.41,-0.93),0.19);
    return min(vec3(1),sqrt(light*(0.161*span*sky*exp2(1.177*mist))));
  }
`;

export const ROSE_WINDOW = ROSE_GEOMETRY + FINE_DUST + glsl`
  vec3 gallery(vec2 p,float pixel,float width) {
    float extra=max(0.0,width-1672.0);
    float drop=max(0.0,p.y-927.0);
    float visibility=exp(-drop*0.013);
    p.y-=drop*drop/(drop+13.0);
    pixel+=min(23.0,0.193*drop);
    // Extend the shadow between the distant column and the foreground
    // pier. Both reveals keep their native widths. The recess is a
    // single dark bay with a continuous, one-to-one coordinate map.
    if(extra>0.0 && p.x>1071.0) {
      float span=303.0+extra;
      float x=p.x-1071.0;
      if(x<span){
        float d=min(x,span-x);
        float fall=1.0+d*(2.0/303.0-2.0/span);
        float end=d/fall;
        float depth=d-end;
        p.x=1071.0+(x<0.5*span?end:303.0-end);
        pixel+=31.0*(1.0-exp(-depth*0.0041));
        visibility*=exp(-0.0117*depth);
      } else {
        p.x-=extra;
      }
    }
    return negativeAt(p,pixel)*visibility;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=stonePlane(fn);
    vec2 q=(p-center)/radii;
    float radius=length(q);
    float pixel=plateFootprint(roseScale());
    float width=941.0*(u_resolution.x/u_resolution.y)/roseScale();
    vec3 plate=gallery(p,pixel,width);
    float n=circulation();
    float wind=1.0-exp(-0.147*u_loopSec*u_speed/n);
    float t=u_theta*n;
    vec2 air=q*vec2(0.813,1.217)+u_seed.yx;
    float cloud=stream(air,vec2(1.973,-0.217)*wind,u_phase*n);
    float shade=brush(air*2.173+u_seed.zw+0.57*orbit(t)*wind);
    float sky=exp2(1.57*cloud+0.39*shade);
    float sun=opening(q,skyArc());
    float amount=u_p.x*sky;
    vec3 blue=mix(vec3(0.093,0.217,0.611),gel(u_pal[1]),0.537);
    vec3 bounce=mix(vec3(0.203,0.497,1.0),gel(u_pal[1]),0.619);
    vec3 amber=mix(vec3(1.0,0.693,0.273),gel(u_pal[3]),0.173);
    vec3 spill=texture(u_lightField,fn).rgb;
    spill=stainedGlass(spill*spill);
    float surround=1.0-smoothstep(1.03,1.17,radius);
    float window=smoothstep(0.017,0.171,peak3(plate))*surround;
    float sill=bell((p.y-777.0)/23.0)*(1.0-smoothstep(711.0,793.0,p.x));
    float daylight=0.233+0.391*amount;
    vec3 tint=stainedGlass(plate);
    vec3 c=roomLight(mix(plate,tint,max(surround,sill)),0.137)*daylight;
    c+=blue*(0.0073+0.007*sky);
    if(radius<1.18){
      vec3 broad=negativeAt(p,pixel+9.17);
      vec3 glass=max(vec3(0),plate+(plate-broad)*(u_p.w-0.419)*0.63);
      vec3 color=stainedGlass(glass);
      float glaze=grainField(q,93.0);
      float shimmer=0.54*shade+0.31*glaze;
      float spec=exp2(shimmer*u_p.w);
      c+=color*window*amount*spec*(0.713+0.913*sun);
      c+=stainedGlass(broad)*window*amount*u_p.z*0.073;
    }
    // A low grazing light travels over the worn moulding. The cast
    // light on the ledge shares its exposure with the active petals.
    float rim=bell((radius-1.139)/0.183);
    float back=smoothstep(821.0,1031.0,p.x)*(1.0-smoothstep(width-317.0,width-159.0,p.x));
    c+=plate*bounce*back*(1.31+0.713*sky);
    c+=plate*amber*(1.0-window)*rim*(0.73+1.47*amount);
    c+=tint*bounce*sill*u_p.z*(0.117+1.73*amount);
    float depth=smoothstep(0.39,1.31,radius);
    c+=spill*amount*u_p.z*(0.073+1.13*depth);
    c+=blue*sky*bell((radius-0.93)/0.831)*(0.0021+0.011*u_p.z);
    float dust=fineDust(p/941.0,t+0.37*sin(u_theta),detailFootprint(roseScale())/941.0);
    c+=(spill*4.17+amber*0.031)*dust*amount*u_p.z;
    float y=luma709(c);
    float knee=0.149+0.091*surround+0.059*window;
    return c/(1.0+y/knee);
  }
`;
