// SPDX-License-Identifier: Apache-2.0
import { GUSTS } from './location.js';
import { glsl } from './shared.js';

// A palm outside a courtyard. Track separately the angular coverage of
// the sun, the warm light coming through thinner leaves and the light
// reaching the wall between more distant trees.
export const PALM_SUN = GUSTS + glsl`
  float cover(float d,float w,float penumbra) {
    float edge=sqrt(w*w+penumbra*penumbra);
    return (w/edge)*(1.0-smoothstep(0.273*edge,1.69*edge,abs(d)));
  }
  vec3 palm(vec2 p,vec2 foot,vec2 tip,float bend,float seed,float blur,float t) {
    vec2 axis=tip-foot;
    float span=length(axis);
    float rest=0.071*u_seed.z;
    float wind=u_p.x*(sin(t+seed)+0.279*cos(2.0*t+seed)+0.079*sin(3.0*t+2.71*seed));
    float still=u_p.x*(sin(rest+seed)+0.279*cos(2.0*rest+seed)+0.079*sin(3.0*rest+2.71*seed));
    wind+=gustChange()*(wind-still);
    vec2 along=turn(0.067*wind)*(axis/span);
    vec2 across=vec2(-along.y,along.x);
    vec2 q=vec2(dot(p-foot,along),dot(p-foot,across))/span;
    if(q.x< -0.73||q.x>1.683||abs(q.y)>1.313)return vec3(1);
    float radius=(blur+0.53*filmPixel())/span;
    float bow=bend+0.047*wind;
    float arc=4.0*bow*q.x*(1.0-q.x);
    float halfStem=0.0017+0.0133*clamp(1.0-q.x,0.0,1.0);
    float stem=cover(q.y-arc,halfStem,radius)*(1.0-smoothstep(0.94,1.031,q.x));
    float shade=1.0-stem;
    float gold=shade;
    float air=shade;
    // Alternate pinnae on the two sides of a bending rachis. The
    // tangent at the attachment point sets a blade's initial heading.
    // Project the sun ray into that blade's frame to measure occlusion.
    for(int i=0;i<42;i++){
      float n=float(i);
      vec2 h=hash22(vec2(n+0.273,seed+u_seed.x));
      float s=(n+0.779*h.y)/42.0;
      vec2 joint=vec2(s,4.0*bow*s*(1.0-s));
      vec2 delta=q-joint;
      float len=(0.287+0.286*u_p.y)*(1.0-0.709*s*s)*(0.637+0.629*h.x);
      if(dot(delta,delta)>(len*1.21+0.079)*(len*1.21+0.079))continue;
      vec2 k=hash22(vec2(n+h.y,seed+5.019));
      float flank=mod(n,2.0)*2.0-1.0;
      vec2 tangent=normalize(vec2(1.0,4.0*bow*(1.0-2.0*s)));
      vec2 normal=vec2(-tangent.y,tangent.x);
      float fan=0.197+1.37*s+0.411*k.x;
      vec2 dir=normalize(fan*tangent+normal*flank);
      float flutter=u_p.x*sin(2.0*t+seed-4.671*s+2.731*k.x);
      flutter+=gustChange()*(flutter-u_p.x*sin(2.0*rest+seed-4.671*s+2.731*k.x));
      float x=dot(delta,dir);
      float a=clamp(x/len,0.0,1.0);
      float d=dot(delta,vec2(-dir.y,dir.x));
      float sweep=flank*(0.243+0.189*h.y+0.11*flutter);
      float curl=0.073*(k.x-0.5)*sin(5.73*a+seed);
      d+=x*(a*sweep+curl);
      float taper=(0.57+0.431*sin(3.37*a))*(1.0-smoothstep(0.391,1.0,a));
      float projection=0.37+0.86*abs(sin(3.97*s+1.873*h.x+flank+0.27*wind));
      float width=(0.0113+0.0089*k.x)*(1.0-0.49*s)*projection*taper;
      float scatter=radius*(0.691+0.413*k.x+0.339*a);
      float base=smoothstep(-scatter,scatter,x);
      float leaf=base*cover(d,width,scatter);
      float thin=0.091+0.243*(1.0-projection);
      shade*=1.0-leaf;
      gold*=1.0-leaf*(1.0-thin);
      air*=1.0-base*cover(d,width,scatter*2.63);
    }
    return vec3(shade,gold,air);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float crop=coverage(aspect);
    float scale=sqrt(aspect/(gate*crop));
    vec2 p=framePoint(fn)/(scale*crop);
    float halfWidth=0.5*aspect/(scale*crop);
    float t=TAU*cycle()+0.071*u_seed.z;
    float softness=0.619+0.831*u_p.z;
    vec2 right=vec2(halfWidth+0.169,-0.319);
    vec2 left=vec2(-halfWidth-0.193,0.517);
    vec3 light=palm(p,right,vec2(halfWidth-0.516,0.673),-0.053,2.16,0.0061*softness,t);
    light*=palm(p,right,vec2(halfWidth-0.939,0.337),-0.126,5.97,0.012*softness,t);
    light*=palm(p,right+vec2(0.01,-0.241),vec2(halfWidth-0.896,-0.193),-0.116,0.62,0.0071*softness,t);
    light*=palm(p,left,vec2(0.897-halfWidth,0.431),0.051,2.79,0.0063*softness,t);
    light*=palm(p,left,vec2(0.416-halfWidth,-0.076),0.126,6.21,0.0137*softness,t);
    return light;
  }
`;

export const PALM_SHADOWS = GUSTS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float crop=coverage(aspect);
    float anchor=0.5+0.231*(1.0-min(1.0,aspect/gate));
    vec2 q=filmGate(fn,1.003*crop,vec2(anchor,0.5));
    float aa=filmPixel()/crop;
    vec3 wall=landscapeAt(q,941.0*aa);
    vec3 plaster=landscapeAt(q,21.1);
    // Stone and trowel marks displace an oblique shadow relative
    // to the limewash. Keep the camera and all surface detail fixed.
    float roughness=luma709(wall-plaster);
    vec2 shift=vec2(0.021,-0.0031)*roughness*crop;
    vec3 shadow=textureLod(u_lightField,fn+shift,0.0).rgb;
    float t=TAU*cycle();
    vec2 p=metres(q-0.5);
    float edge=p.x-0.391*p.y+u_p.x*0.071*cos(t-1.31);
    edge+=u_p.x*0.071*gustChange()*(cos(t-1.31)-cos(1.31));
    float shaft=bell((edge+0.417)*2.791)+0.639*bell((edge-0.619)*4.91);
    float portico=smoothstep(-0.77,0.371,p.y-0.396*p.x);
    float key=0.741+0.361*bell((edge+0.653)*4.117);
    float light=0.096+0.156*portico+0.241*u_p.w*key*shaft;
    light*=0.616+0.411*smoothstep(0.234,0.559,length(fn-0.5));
    vec3 reflected=mix(vec3(0.519,0.673,0.981),gel(u_pal[1]),0.217);
    vec3 sun=mix(vec3(1.0,0.833,0.596),gel(u_pal[3]),0.231);
    vec3 veil=mix(vec3(1,0.641,0.173),gel(u_pal[2]),0.193);
    vec3 color=mix(wall,vec3(luma709(wall)),0.261);
    vec3 c=color*reflected*(0.049+0.041*shadow.z);
    c+=color*light*(shadow.r*sun+0.319*(shadow.g-shadow.r)*veil);
    c+=veil*(0.013+0.023*shadow.z)*shaft*u_p.w;
    c+=reflected*(0.0016+0.003*u_complexity);
    // Let the light run hotter above and below the lyric lines.
    float shoulder=0.374+0.791*smoothstep(0.251,0.501,abs(fn.y-0.5));
    float luminance=luma709(c);
    return c*shoulder*(1.0-exp(-luminance/shoulder))/max(luminance,0.00001);
  }
`;
