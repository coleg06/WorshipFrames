// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Backlit glass. Expose the set once, including the space outside the
// camera gate. A dark flag cuts across the wash and narrow lights at
// two depths travel past the opening at different rates.
export const STAND = RADIANCE + BOUNDED_LIGHT + glsl`
  // Use the same extents for the half-resolution lamp and full-size
  // camera. An ultrawide set needs room for rays past its frame edges.
  vec2 roomSize(){
    float wide=smoothstep(2.013,5.33,u_outputRes.x/u_outputRes.y);
    return vec2(3.137+1.537*wide,1.931);
  }
  float sweepDistance(){
    // Preserve the original path at normal speed. Approach the end
    // stops gradually so a faster cue still moves the reflector farther
    // before the lamp has enough time to complete a second turn.
    float rate=boundedTravel(1.147,1.553);
    return 1.373*rate/(1.0+0.537*rate);
  }
`;
export const LIGHT_TABLE = STAND + glsl`
  float softBar(float x,float width,float blur){
    return 1.0-smoothstep(width-blur,width+blur,abs(x));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=(fn-0.5)*roomSize();
    float t=lightPhase(),range=sweepDistance();
    float slide=swingAt(0.711,t,range);
    float tilt=swingAt(2.183,t,range);
    float lift=swingAt(4.363,2.0*t,range);
    vec2 box=turn(-0.61+0.119*tilt)*(p-vec2(0.173*slide,0.131*tilt));
    vec3 ink=gel(u_pal[1]), body=gel(u_pal[2]), pale=gel(u_pal[3]);
    vec3 sun=mix(body,pale,0.781);
    float flood=spot((p-vec2(-0.57+0.193*slide,0.31+0.127*tilt))*vec2(1.673,2.63));
    float pool=spot((p-vec2(0.681-0.163*tilt,-0.211+0.117*lift))*vec2(1.403,2.711));
    float f=box.y+0.137*box.x-0.041*lift;
    float shadow=0.061+0.939*smoothstep(0.091,0.391,abs(f));
    float halo=bell((f-0.417)*3.17)*bell((box.x+0.43)*0.917);
    vec3 c=0.0037*ink+0.019*u_pal[0];
    c+=shadow*(flood*0.193*body+pool*0.213*ink+halo*0.113*body);
    float width=0.021+2.1/u_resolution.y;
    float door=softBar(box.x+0.433-0.081*lift,0.157,0.121);
    float window=softBar(f-0.521,0.167,0.061);
    float jamb=softBar(box.x+0.371-0.081*lift,0.027,0.037);
    c+=door*window*sun*(0.596-0.479*jamb);
    float tube=bell((f-0.241)/(width+0.036))*bell((box.x-0.237)*1.79);
    float edge=bell((f-0.357)/width)*bell((box.x+0.471)*1.63);
    c+=sun*(0.479*tube+1.391*edge);
    vec2 flag=turn(0.47+0.113*slide)*(p-vec2(0.287*tilt,0.119*lift));
    float strip=bell((flag.y+0.571+0.051*slide)/(width+0.017))*bell((flag.x-0.539)*1.741);
    float spill=softBar(flag.x-0.617,0.179,0.067)*bell((flag.y+0.411)*3.69);
    c+=body*spill*0.493+mix(ink,pale,0.837)*strip*1.863;
    // Irregular distant lamps sit beyond the softbox. Their aperture
    // shapes are resolved here before any glass bends a ray.
    for(int i=0;i<7;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k+9.37,u_seed.x));
      float side=i<3?-1.0:1.0;
      vec2 light=vec2(side*(0.49+0.471*h.x),-side*(0.126+0.329*h.y));
      light+=vec2(0.051*tilt-0.079*slide,0.071*lift);
      float d=length(p-light);
      float radius=0.013+0.037*h.x;
      float blur=0.017+0.071*h.y+1.31/u_resolution.y;
      float halo=bell(d/(radius+2.2*blur));
      float lamp=softBar(d,radius,blur);
      c+=mix(body,pale,h.y)*(0.093*halo+lamp*0.691)*radius/(radius+blur);
    }
    // Small return from the ends of the stage, beyond the side flags.
    float wings=bell(3.71*(abs(p.x)-1.443-0.113*tilt));
    float bounce=bell(3.77*(p.y+0.233*p.x-0.141*slide));
    c+=wings*(0.071*body+0.037*sun)*bounce;
    return wfPackRadiance(c);
  }
`;

export const OPTICAL_BENCH = STAND + glsl`
  vec3 fieldAt(vec2 pos) {
    vec2 address=pos/roomSize();
    vec2 spill=max(vec2(0.0),abs(address)-0.497);
    vec3 c=wfUnpackRadiance(texture(u_lightField,0.5+address).rgb);
    return c*exp(-127.0*dot(spill,spill));
  }
  // The refractive index rises towards blue. Keep the effect subtle
  // with pale gels, and don't split achromatic Frame Codes into a rainbow.
  vec3 prismAt(vec2 p,vec2 spread) {
    vec3 red=fieldAt(p-spread);
    vec3 mid=fieldAt(p);
    vec3 blue=fieldAt(p+spread);
    vec3 core=gel(u_pal[2]);
    float saturation=peak3(core)-min(core.r,min(core.g,core.b));
    return mix((red+mid+blue)/3.0,vec3(red.r,mid.g,blue.b),0.77*saturation);
  }
  float reflectionAt(float cosine) {
    float c=clamp(1.0-cosine,0.0,1.0);
    return 0.041+0.959*c*c*c*c*c;
  }
  vec3 printGlass(vec3 c,vec2 fn,float shine) {
    vec3 dye=gel(u_pal[2]);
    c=balanceGel(c,dye,fn);
    float shoulder=0.141+0.217*shine;
    float y=luma709(c)/shoulder;
    return c*(1.0+0.053*y)*inversesqrt(1.0+y*y)+0.087*u_pal[0];
  }
`;
