// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION } from './light-motion.js';
import { DOLLY } from './dolly.js';

// A brushed octagonal sleeve with polished glass ribs. Intersect
// the wall once, then composite the visible rims from back to front.
// Each pane has an illuminated front, a bevel and a recessed return.
export const GLASS_HALL = RADIANCE + LIGHT_MOTION + DOLLY + glsl`
  vec2 octagon(vec2 q){
    vec2 a=abs(q);
    float straight=max(a.x,a.y);
    float diagonal=0.70710678*(a.x+a.y);
    return vec2(max(straight,diagonal),abs(straight-diagonal));
  }
  float wallDepth(vec2 ray,vec2 eye) {
    const mat2 diagonal=mat2(0.70710678,0.70710678,-0.70710678,0.70710678);
    vec4 normal=vec4(ray,diagonal*ray);
    vec4 origin=vec4(eye,diagonal*eye);
    vec4 slope=abs(normal)/(1.07-sign(normal)*origin);
    vec2 m=max(slope.xy,slope.zw);
    return 1.0/max(0.037,max(m.x,m.y));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=min(1.137,lightTravel(1.031));
    float roll=swingAt(u_seed.w,phase,travel);
    float nod=swingAt(u_seed.y+0.791,phase,travel);
    float tilt=swingAt(u_seed.z,2.0*phase,travel);
    float aspect=u_outputRes.x/u_outputRes.y;
    float lens=clamp(pow(aspect/1.777,0.487),0.541,2.183);
    vec2 look=vec2(0.157*roll+0.103,0.063*nod);
    vec2 eye=vec2(0.217*nod,0.137*tilt);
    vec2 p=(fn-0.5)*vec2(aspect,1)/lens-look;
    vec2 ray=turn(0.239+0.139*tilt)*p;
    float px=opticalPixel()/lens;
    float shift=dolly(0.719,0.0991);
    float pitch=0.661+1.193*(u_p.x-1.2);
    float wire=0.819*u_p.y;
    float rails=u_p.z;
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 haze=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(haze,vec3(3.17,1.97,1.571)));
    // On the interior wall, scatter the light along the grain of
    // the brushed reflector. The seams run through all eight corners.
    float wall=wallDepth(ray,eye);
    vec2 where=eye+wall*ray;
    float corner=octagon(where).y;
    float xaa=px*wall;
    float wash=0.51+0.49*sin(2.137*wall+u_seed.x+1.107*nod+1.73*where.y);
    vec3 gelWall=mix(left,right,smoothstep(-0.79,0.79,where.x+0.27*where.y));
    float rim=strip(corner,0.0037,xaa);
    float seam=strip(corner-0.043,0.00173,xaa);
    float satin=strip(corner-0.19*wash,0.071,xaa);
    float brushLine=brush(vec2(177.0*corner,12.93)+u_seed.xy);
    float rail=rails*(0.137*rim+0.079*seam)*(0.29+wash);
    float grain=exp2(0.731*brushLine*(1.0-smoothstep(0.001,0.007,xaa)));
    float depth=exp(-0.259*wall);
    float ghost=bell((corner-0.093-0.027*sin(9.1*wall+tilt))*47.3);
    float washLight=0.69+0.31*sin(3.71*wall+0.713*nod);
    vec3 c=gelWall*(0.004+0.063*satin*grain+0.021*wash)*depth;
    c+=gelWall*depth*washLight*(0.091*ghost+0.051*bell(corner*5.41))*grain;
    c+=lamp*depth*rail;
    float hot=depth*rail;
    float thickness=0.091+0.139*u_complexity;
    for(int i=16;i>0;i--){
      float z=(float(i)-shift)*pitch;
      float alpha=smoothstep(0.077,0.257,z)*(1.0-smoothstep(8.0,15.91,z/pitch));
      if(z>wall||alpha==0.0)continue;
      vec2 front=eye+ray*z;
      vec2 crossSection=octagon(front);
      float d=crossSection.x-0.847;
      // Blend the frame into its socket before reaching the wall.
      // Both the light and its slope vanish at the visibility cut.
      alpha*=1.0-smoothstep(0.137,0.213,d);
      float back=octagon(front+thickness*ray).x-0.847;
      float aa=px*z;
      float reveal=smoothstep(-aa,aa,back)*(1.0-smoothstep(-aa,aa,d));
      float face=smoothstep(-aa,aa,d);
      float edge=strip(d+0.37*wire,wire,aa);
      float fillet=strip(back,0.431*wire,aa);
      float bevel=strip(d-0.031,0.271*wire,aa);
      float miter=strip(crossSection.y,0.00237,aa);
      float glint=strip(crossSection.y,0.059,aa);
      float angle=1.971*z+0.731*roll+u_seed.z;
      float arc=2.391*front.y+1.47*front.x;
      float pick=sin(arc-1.193*z+nod);
      float pulse=0.437+u_p.w*(0.273*cos(angle+arc)-0.141+0.97*bell(4.17*pick));
      float glow=bell((d+0.013)*11.57);
      float reflection=strip(d-0.079+0.091*pick,0.019,aa);
      float polish=strip(d-0.091,0.013,aa);
      float dial=0.81*front.x+0.37*front.y+0.771*sin(angle);
      float gleam=strip(d-0.047,0.0021,aa);
      float fire=bell(10.171*pick);
      float point=strip(crossSection.y,0.0091,aa);
      float cut=strip(d-0.017,0.0051,aa);
      float rimLight=clamp(glint+fire,0.0,1.0);
      float caustic=strip(d-0.111+0.114*crossSection.y,0.0021,aa);
      vec3 tint=mix(left,right,smoothstep(-0.73,0.71,dial));
      vec3 source=mix(tint,lamp,0.139+0.541*rimLight);
      vec3 facing=tint*(0.004+0.039*polish+0.021*reflection);
      facing+=source*(0.091*miter+0.071*reflection+0.819*bevel*rails);
      facing+=mix(right,left,smoothstep(-0.81,0.57,dial))*(0.319*cut+0.279*caustic*(glint+0.13))*(0.37+rimLight);
      facing+=lamp*(0.093*gleam+0.031*cut)*(0.29+rimLight);
      facing+=source*point*polish*(0.171+fire);
      float side=clamp(-d/max(0.001,back-d),0.0,1.0);
      vec3 lip=mix(tint,lamp,0.19*side)*(0.019+0.117*bell(6.73*(side-0.37)));
      float veil=alpha*exp(-0.279*z);
      float intensity=0.091+1.571*pulse;
      float transmission=1.0-alpha*(0.827*face+0.753*reveal);
      c*=transmission;
      c+=veil*(facing*face+lip*reveal)*(0.41+pulse);
      c+=veil*intensity*(source*(2.571*edge+1.131*fillet*rails)
                       +tint*glow*air*(0.083+0.247*rimLight));
      float key=0.49+0.49*cos(4.31*front.y-2.33*front.x+angle);
      float glisten=(point*strip(d,0.019,aa)+glint*edge)*(0.13+key);
      c+=lamp*(0.71+0.791*fire)*glisten*veil;
      hot*=transmission;
      hot=max(hot,veil*intensity*(edge+0.87*glisten+0.467*bevel*rails+0.31*fillet*rails));
    }
    c+=left*0.006*air+right*spot(p*vec2(4.7,6.3))*air*0.017;
    float ceiling=0.121+1.271*smoothstep(0.091,0.779,hot);
    float level=max(luma709(c),0.293*peak3(c))/ceiling;
    return u_pal[0]*0.231+c*inversesqrt(1.0+level*level);
  }
`;
