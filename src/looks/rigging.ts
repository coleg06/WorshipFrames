// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// The two rig studies share the same round tubing, truss joints and
// spotlight lenses. Measure all of them in local rack coordinates.
export const RIGGING = glsl`
  vec3 tube(vec3 bg,float d,float radius,float aa,vec3 tint,vec3 strip){
    float side=clamp(d/radius,-1.0,1.0);
    float normal=sqrt(max(0.0,1.0-side*side));
    float hot=bell((side-0.66)/(0.17+aa/radius))*radius/(radius+aa);
    float kick=bell((side+0.77)/(0.14+aa/radius));
    vec3 metal=tint*(0.009+0.051*normal+0.17*kick)+strip*(0.022*normal+0.42*hot);
    float cover=(1.0-smoothstep(radius-aa,radius+aa,abs(d)))*min(1.0,radius/aa);
    return mix(bg,metal,cover);
  }
  vec3 rig(vec3 bg,vec2 p,float h,float r,float braces,float aa,vec3 a,vec3 b,float light){
    float bay=h*4.52;
    float k=abs(fract(p.x/bay)-0.5);
    float bar=(k*4.0-1.0)*h;
    float edge=abs(p.y)-h;
    float inside=1.0-smoothstep(0.0,aa,edge);
    vec3 tint=mix(a,b,smoothstep(-h,h,p.y));
    vec3 strip=mix(tint,vec3(1.0),0.37)*light;
    vec3 panel=bg;
    if(edge<aa+2.2*r){
      // A second, darker triangular chord behind the front diagonals.
      float rear=0.84*p.y+0.74*bar-0.033;
      panel=tube(panel,rear,r*0.54,aa,tint*0.36,strip*0.19);
      panel=tube(panel,(p.y-bar)*0.707,r*0.61,aa,tint,strip*0.63);
      panel=tube(panel,(min(k,0.5-k)-0.011)*bay,r*0.33,aa,tint,strip*0.74);
      panel=mix(bg,panel,inside*braces);
      panel=tube(panel,edge,r,aa,tint,strip);
      float socket=1.0-smoothstep(1.9*r-aa,1.9*r+aa,abs(k-0.245)*bay);
      panel=mix(panel,tube(panel,edge,r*1.65,aa,tint*0.41,strip*0.68),socket);
    }
    return panel;
  }
  // A collimated cone with a softened edge. The axis of the beam always
  // follows the tilt of its lens and starts just below the housing.
  float shaft(vec2 d,float tilt,float spread,float falloff){
    float width=0.0088+spread*max(0.0,d.y);
    float x=(d.x-tilt*d.y)/width;
    float front=smoothstep(-0.004,0.012,d.y);
    return front*(bell(x)*0.77+bell(0.41*x)*0.23)*exp(-falloff*max(0.0,d.y));
  }
  vec3 fixture(vec3 bg,vec2 d,float aa,vec3 tint,vec3 hot,float power){
    // A yoke bolted to the rail, a dark drum and the lip of the lens.
    float mount=max(abs(abs(d.x)-0.024)-0.0025,abs(d.y+0.031)-0.017);
    float body=max(abs(d.x)-0.020,abs(d.y+0.017)-0.018);
    float cut=1.0-smoothstep(-aa,aa,min(mount,body));
    vec3 c=mix(bg,tint*(0.006+0.025*bell((d.x+0.014)*268.0)),cut);
    float rim=bell((length(d*vec2(1,2.7))-0.018)/(0.0012+aa*1.17));
    c+=hot*0.074*rim*power;
    c+=tint*power*(0.77*spot(d*25.0)+0.17*spot(d*15.7));
    return c;
  }
  vec3 lensCore(vec2 d,float aa,vec3 tint,float power){
    float core=spot(d/vec2(0.017+aa,0.005+aa))*0.0066/(0.0066+aa);
    float flare=spot(d/vec2(0.079,0.0012+aa))*0.0020/(0.0020+aa);
    vec3 frost=mix(tint,vec3(1.0),0.67);
    return frost*power*(2.13*core+0.34*flare);
  }
`;
