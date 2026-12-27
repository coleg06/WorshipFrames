// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// A concert hall diffuser, with a wave travelling under a bed of
// square timber pistons. Image-space Y is half the sum of the two
// parquet coordinates plus height, so all faces have equal area.
export const ISO_CUBE_CASCADE = FOUNDRY + glsl`
  float liftAt(vec2 id,vec2 m,vec2 n) {
    vec2 rnd=hash22(id+u_seed.zx);
    float density=smoothstep(-0.19,0.21,u_p.z-rnd.x);
    float a=0.931*id.x-0.473*id.y+0.917*rnd.y;
    float b=0.431*id.x+1.191*id.y;
    float drive=dot(m,vec2(sin(a),cos(a)));
    float echo=dot(n,vec2(sin(b),cos(b)));
    float wave=0.5+0.31*drive+0.187*echo;
    return 0.047+0.137*rnd.y+0.111*wave+density*(0.209+0.437*wave);
  }
  float timber(vec2 uv,vec2 seed,float lod) {
    vec2 at=vec2(0.131,0.197)+seed*vec2(0.731,0.593);
    vec3 sampleAt=textureLod(u_material,at+uv*vec2(0.197,0.35),lod).rgb;
    return dot(sampleAt,vec3(0.29,0.59,0.12));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.179,1.073);
    vec2 m=lampOrbit(u_seed.x*0.47,t,travel);
    vec2 n=lampOrbit(0.137*u_seed.w+1.37,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.57,1.33,aspect);
    float pitch=u_p.x*(1.017-0.391*u_complexity)*(1.0-0.317*portrait);
    vec2 p=framePoint(fn);
    vec2 q=(p+vec2(0.093,0.037)*n+0.027*m)/pitch;
    vec2 base=q.y+q.x*vec2(0.57735027,-0.57735027);
    float aa=0.911*opticalPixel()/pitch;
    float lod=log2(max(1.0,397.0*aa));
    float gap=0.011+0.237*u_p.y/pitch;
    float bevel=0.013+0.419*u_p.y/pitch;
    vec3 navy=gel(u_pal[1]),blue=gel(u_pal[2]),aqua=gel(u_pal[3]);
    vec3 ice=lampColour();
    vec3 warm=mix(ice,vec3(1.0,0.433,0.139),0.873);
    float slope=0.671+0.231*m.x;
    float shaft=bell((p.x-0.591*p.y-0.63*m.y)*3.139);
    float edge=bell((p.x+0.49*p.y-0.53*n.x+0.317)*4.79);
    float sky=spot(vec2(p.x+0.719-0.31*m.x,p.y-0.67)*1.497);
    float wing=smoothstep(0.137,0.531,length((fn-0.5)*vec2(0.931,1.23)));
    vec3 c=vec3(0.0);
    float trans=1.0;
    // The ray runs through base-z on both axes. Heights below one
    // pitch bound its candidates to four cells, visited front to back.
    for(int i=3;i>=0;i--) {
      vec2 id=floor(base)-vec2(i&1,i>>1);
      vec2 r=base-id;
      float h=liftAt(id,m,n);
      vec3 bound=vec3(r-gap,h);
      float top=min(bound.x,min(bound.y,bound.z));
      float bottom=max(0.0,max(r.x,r.y)-1.0+gap);
      float cover=smoothstep(-aa,aa,top-bottom);
      if(cover<=0.0)continue;
      vec2 rnd=hash22(id+u_seed.zx);
      vec2 seed=hash22(id.yx+19.731+u_seed.yw);
      vec3 local=vec3(r-top,top);
      // The visible sides are the low X and low Y faces. Wrap the
      // veneer down their walls in the local space of a moving block.
      vec3 d=bound-top;
      vec3 f=max(vec3(0),1.0-d/(0.73*aa+bevel));
      vec3 normal=normalize(f);
      vec2 face=local.xy-0.5;
      vec2 cut=seed.x>0.5?face:face.yx;
      float grain=timber(cut,rnd,lod);
      if(normal.z<1.0) {
        // Unfold the two adjoining sides around their shared corner.
        float along=face.y-face.x;
        float side=timber(vec2(0.61*along,h-top-0.5),seed,lod);
        grain=mix(side,grain,normal.z*normal.z);
      }
      float stain=clamp((0.017+grain)/0.139,0.19,2.53);
      float left=liftAt(id-vec2(1,0),m,n)-top;
      float right=liftAt(id-vec2(0,1),m,n)-top;
      float l=local.x+gap,rim=local.y+gap;
      float contact=smoothstep(-0.09,0.37,left)*bell(l*3.91)
                   +smoothstep(-0.09,0.37,right)*bell(rim*3.91);
      float ao=exp(-1.51*contact);
      float blur=aa+0.079*l+0.013;
      float sun=smoothstep(-blur,blur,slope*l-left);
      float glint=softTrace(length(d.xz),0.71*bevel,aa);
      float corner=softTrace(length(d.yz),0.71*bevel,aa);
      float peak=softTrace(length(d),1.391*bevel,aa);
      float scratch=grainField((local.xy+local.z*vec2(0,-1)+id)*pitch,277.0);
      float shine=0.93+0.39*scratch;
      float focus=0.481+0.93*wing;
      float crown=smoothstep(0.273,0.889,h);
      float brass=smoothstep(0.889,0.967,seed.y);
      vec3 pigment=mix(navy,blue,0.231+0.717*seed.x);
      pigment=mix(pigment,aqua,0.431*crown);
      pigment=mix(pigment,warm,0.961*brass);
      float key=dot(normal,normalize(vec3(1,0.047,slope)));
      float lamp=0.073+0.53*shaft+0.439*sky;
      float fill=0.017+0.103*edge;
      vec3 surface=pigment*(0.011+fill*normal.y+lamp*sun*key);
      vec3 ref=reflect(-normalize(vec3(1)),normal);
      float reflection=bell((ref.z-0.431+0.233*m.y)*2.73);
      float streak=softTrace(ref.x-0.371*ref.y+0.17*n.x,0.173,aa/bevel*0.37);
      float side=softTrace(length(d.xy),0.39*bevel,aa);
      surface+=mix(aqua,warm,brass)*side*(0.09+0.43*shaft)*shine;
      surface+=ice*(0.19+0.73*edge+0.21*sky)*streak*shine*max(glint,corner);
      surface+=ice*reflection*sun*lamp*(1.31*glint+0.137*corner);
      surface+=mix(aqua,warm,brass)*corner*fill*0.739;
      float halo=softTrace(length(d),0.107,aa);
      vec3 flare=mix(aqua,warm,brass);
      surface+=(flare*(0.49*halo+0.71*glint+0.33*corner)+ice*1.93*peak)*shine*
               (0.51+1.391*shaft+0.87*edge)*u_p.w*crown;
      surface*=stain*(0.469+0.659*seed.y)*ao*focus;
      c+=surface*cover*trans;
      trans*=1.0-cover;
      if(trans<0.0001)break;
    }
    c+=0.47*u_pal[0];
    return glintExposure(c,fn);
  }
`;
