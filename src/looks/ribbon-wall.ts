// SPDX-License-Identifier: Apache-2.0
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';

// The transom and sill converge to a common vanishing point just
// beyond the wall. Rectify this plane on long screens so that the
// clerestory still runs along the upper edge of the composition.
const RIBBON_VIEW = STILL_LIFE + glsl`
  vec3 elevation(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float rotation=smoothstep(1.797,4.89,aspect);
    float height=min(941.0,1672.0/(1.0-0.349*rotation)/aspect);
    vec2 p=vec2(fn.x*aspect,1.0-fn.y)*height;
    p.x+=0.321*max(1672.0-aspect*height,0.0);
    p.y+=rotation*(27.0+0.139*p.x);
    float magnify=1.0/(1.0+0.00020873*p.x*rotation);
    return vec3(p*magnify,height*magnify);
  }
  float period() { return max(1.0,u_osc); }
  vec3 passingGaps() {
    float phase=period()*u_theta+u_seed.z*0.173;
    return vec3(123,514,1041)+vec3(97,207,153)*sin(phase+vec3(0,1.73,4.913))
          +vec3(31,71,-43)*cos(2.0*phase+vec3(1.0,3.73,1.87));
  }
  float directSun(float x, vec3 gaps) {
    vec3 d=(vec3(x)-gaps)/(u_p.z*vec3(101,157,71));
    vec3 transmission=exp(-d*d);
    float aperture=dot(vec3(1.13,0.89,1.47),transmission);
    float broken=bell((x-gaps.y-151.0)/(u_p.z*49.0));
    broken+=0.64*bell((x-gaps.x+79.0)/(u_p.z*31.0));
    return 0.021+aperture*(0.71+0.61*aperture)+0.69*broken;
  }
`;

export const RIBBON_AIR = RIBBON_VIEW + MOVING_AIR + glsl`
  // Integrate the part of the sloped ribbon visible along the ray.
  // Sample the cast glass, including its dark vertical steel mullions.
  vec3 section(vec2 p,float slope,float pixel) {
    float entry=max(0.0,(p.y-127.0-0.117*p.x)/(1.0-0.117*slope));
    float exit=(p.y-21.0-0.136*p.x)/(1.0-0.136*slope);
    if(exit<=entry) return vec3(0);
    float run=exit-entry;
    float z=(entry+exit)*0.5;
    float lod=log2(2.31+pixel+0.031*z+0.073*run*slope);
    float edge=5.0+0.023*z;
    vec3 light=vec3(0);
    vec3 gaps=passingGaps();
    for(int i=0;i<11;i++) {
      float h=entry+run*(float(i)+0.5)/11.0;
      vec2 q=p-h*vec2(slope,1.0);
      float gate=smoothstep(-edge,edge,min(q.x,1361.0-q.x));
      vec3 pane=textureLod(u_material,q/vec2(1672,941),lod).rgb;
      light+=pane*gate*directSun(q.x,gaps);
    }
    // Farther from the textured glass, individual flutes wash out
    // and the broader imperfections in the pour are still visible.
    float u=p.x-p.y*slope;
    float warp=brush(vec2(0.017*u,u_seed.w));
    float fine=brush(vec2(0.073*u+warp,u_seed.z));
    float cloudEdge=brush(vec2(0.0097*u+0.173*warp,0.007*dot(gaps,vec3(0.39,0.81,0.28))));
    float shade=0.793+0.381*smoothstep(-0.531,0.71,cloudEdge);
    float glaze=0.49*warp+0.57*fine*exp(-0.0019*z)+1.79*cloudEdge;
    float thickness=run/(117.0+0.11*run);
    return light*(shade*thickness/11.0)*exp2(glaze-0.002973*z);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 point=elevation(fn);
    vec2 p=point.xy;
    float n=period();
    float lean=u_p.y+0.017*sin(u_theta*n+0.13*u_seed.x)+0.009*sin(u_theta);
    // The solar vanishing point is behind the window plane. Rays
    // through distant panes spread apart on the way into the room.
    vec2 sun=vec2(719.0-3901.0*tan(lean),-3731.0);
    float slope=(p.x-sun.x)/(p.y-sun.y);
    vec3 beam=section(p,slope,point.z*opticalPixel());
    vec2 q=p*vec2(0.0031,0.0047)+u_seed.xy;
    float cloud=carry(q,vec2(1.719,-0.793),0.083);
    float smoke=carry(2.71*q+cloud*0.737,vec2(3.19,-1.071),0.237);
    vec3 mist=vec3(0.097,0.153,0.293)*exp2(cloud);
    return min(vec3(1),sqrt(0.539*beam*exp2(cloud*1.013+smoke*0.571)+0.013*mist));
  }
`;

export const RIBBON_SHAFTS = RIBBON_VIEW + FINE_DUST + WINDOW_DYES + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 point=elevation(fn);
    vec2 p=point.xy;
    float pixel=point.z*opticalPixel();
    vec3 plate=negativeAt(p,point.z*filmPixel());
    vec3 air=texture(u_lightField,fn).rgb;
    air=air*air/0.539;
    float sun=directSun(p.x,passingGaps());
    float base=128.0+0.117*p.x;
    float head=19.0+0.136*p.x;
    float side=min(p.x+15.0,1361.0-p.x);
    float pane=smoothstep(-pixel,pixel,min(min(base-p.y,p.y-head),side));
    float bounce=exp(-abs(p.y-base)*0.013)*smoothstep(-129.0,61.0,side);
    vec3 shade=mix(vec3(0.211,0.197,0.439),gel(u_pal[1]),0.239);
    vec3 blue=mix(vec3(0.497,0.571,1.0),gel(u_pal[2]),0.257);
    vec3 honey=mix(vec3(1.0,0.713,0.439),gel(u_pal[3]),0.193);
    float warmth=smoothstep(-0.071,0.133,air.r-air.b);
    vec3 incident=mix(blue,honey,warmth);
    plate=mix(plate,stainedGlass(plate),0.83*max(pane,0.47*bounce));
    air=mix(air,stainedGlass(air),0.827);
    vec3 light=air*mix(vec3(1.0),incident,0.319)*u_p.x;
    float t=period()*u_theta;
    vec3 c=roomLight(plate,0.179)*(0.463+0.239*sun*bounce);
    c+=shade*0.009;
    c+=u_p.x*plate*(0.079+sun)*(0.17*bounce+0.51*pane);
    c+=u_p.x*honey*bounce*(0.0031+0.019*sun);
    c+=light*0.713;
    float dust=dustAt(p/941.0,t+0.41*cos(u_theta),pixel/941.0,u_p.w);
    c+=dust*mix(incident,honey,0.309)*u_p.w*(0.017+0.053*bounce+2.91*peak3(light));
    float y=luma709(c);
    float knee=0.189+1.179*smoothstep(0.749,0.927,fn.y);
    return c/(1.0+y/knee);
  }
`;
