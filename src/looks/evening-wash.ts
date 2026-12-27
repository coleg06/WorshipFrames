// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_WASH } from './colour-wash.js';

// A break in two layers of haze on the horizon. The narrow core
// sweeps along a shallow curve. Only faint glints reach the near
// layer. A cool veil moves the other way across the sky.
export const HORIZON_MELT = LANTERN_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.53,1.037);
    vec2 m=lampOrbit(u_seed.z+0.89,t,span);
    vec2 n=lampOrbit(u_seed.w+0.31,2.0*t,span);
    vec2 p=lanternField(fn);
    float flow=u_p.y,breath=u_p.z;
    float a=0.239+1.73*flow*m.x;
    float x=p.x-a;
    float bank=brush(vec2(1.57*p.x,3.37*p.y)+u_seed.zy-flow*n);
    float horizon=p.y+0.351-0.057*breath*m.y;
    float curve=(0.047+0.023*m.y)*p.x*p.x;
    float d=horizon+curve-(0.05+0.051*n.x)*p.x+0.013*bank;
    float heat=bell(2.191*x);
    float core=bell(4.11*x);
    float lift=0.671+0.519*breath*n.y;
    float dawn=grazing(d,0.097,0.271);
    float sky=grazing(d-0.127+0.057*p.x,0.131,0.247);
    float ray=grazing(d+0.039-0.117*p.x,0.119,0.081);
    float veil=spot(vec2((p.x+0.413+flow*m.x)*1.93,(horizon-0.73+0.293*p.x)*5.91));
    vec3 plum=gel(u_pal[1]),coral=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 dusk=dispersed(u_pal[1],-1.191);
    vec3 c=dusk*(0.009+0.271*veil);
    c+=plum*(sky*0.177+ray*0.341)*(0.379+0.619*bell(1.691*p.x+flow*n.y));
    c+=coral*dawn*(0.047+0.739*heat)*lift;
    float opening=grazing(d+0.011,0.047,0.079);
    vec3 hot=coral*opening*(0.139+0.731*heat);
    float slit=penumbra(d,0.021+0.019*core);
    hot+=amber*slit*(0.027+0.419*heat)*lift;
    float glow=penumbra(d+0.009*bank,0.049)*core;
    // Several low, defocused returns below the line of focus.
    float wave=brush(vec2(1.79*x,23.0*d)+u_seed.zx+0.719*n);
    float echo=d+0.091+0.071*p.x+0.017*wave;
    hot+=mix(coral,amber,0.27)*penumbra(echo,0.039)*core*lift*0.731;
    c+=coral*bell((d+0.23)*8.1)*heat*exp2(2.13*u_complexity*wave)*0.317;
    // The white-hot slit occupies a small part of the lower edge.
    // Give it a narrower penumbra than the orange return in the haze.
    float farEdge=1.0-smoothstep(0.139,0.241,fn.y);
    float slitLight=penumbra(d-0.007*bank,0.009+0.007*core);
    vec3 lamp=mix(amber,vec3(1.0),0.461);
    vec3 flare=(lamp*slitLight*heat*0.71+amber*glow*0.571)*lift;
    return lanternPrint(c,hot,fn)+flare*farEdge;
  }
`;

// A distant, curving line of lights. The nearer defocused lamps sit
// low at one end, the smaller lamps climb the opposite edge. Focus
// moves between them. Keep the middle of each light filled as the
// image of the aperture shifts and becomes slightly oval off axis.
export const TWILIGHT_ORBS = LANTERN_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.529,1.037);
    vec2 m=lampOrbit(u_seed.z+0.713,t,span);
    vec2 n=lampOrbit(u_seed.x+1.273,2.0*t,span);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    float scale=u_p.x*mix(0.731,1.0,smoothstep(0.53,1.71,aspect));
    float flow=u_p.y,breath=u_p.z;
    float wind=flow*0.519*m.x;
    vec2 q=(fn-0.5)*vec2(1.391,1.0)+flow*(0.479*m+0.191*n);
    vec3 ink=gel(u_pal[1]),violet=gel(u_pal[2]),cold=gel(u_pal[3]);
    vec3 lilac=dispersed(u_pal[2],0.759);
    float air=brush(q*1.57+u_seed.wx+0.173*n);
    float low=spot((q-vec2(-0.579,-0.331))*vec2(2.331,2.713));
    float high=spot((q-vec2(0.391,0.519))*vec2(1.71,2.17));
    float banner=q.y-0.391*q.x+0.131*air;
    vec3 c=ink*(0.017+0.109*bell(banner*2.73))*exp2(air*0.63);
    c+=lilac*0.257*low+cold*0.291*high;
    c+=violet*0.139*spot((q-vec2(-0.671,0.531))*vec2(1.391,2.39));
    vec3 hot=vec3(0.0);
    for(int i=0;i<12;i++){
      float k=float(i);
      vec2 h=hash22(u_seed.xy+vec2(k*0.617,k*3.731));
      float depth=k<5.0?0.0:k<9.0?1.0:2.0;
      float side=i%2==0?-1.0:1.0;
      float at=0.113+0.391*h.x;
      vec2 drift=lampOrbit(k*2.317+u_seed.w,t,span);
      vec2 centre=side*vec2(at*aspect,0.129+0.179*at+0.213*h.y);
      centre+=vec2(wind,flow*0.417*m.y)+flow*(0.117+0.179*depth)*drift;
      float outOfFocus=0.497+0.413*breath*drift.x+0.071*n.y;
      float radius=(0.059+0.053*depth)*(0.531+0.819*outOfFocus+0.41*h.y)*scale;
      vec2 u=turn(-0.771*side)*(p-centre)/radius;
      float d=length(u*vec2(1.0+0.39*at,1.0));
      float blur=0.219+0.179*depth+0.217*outOfFocus+0.117*h.y;
      float body=1.0-smoothstep(0.91-blur,0.91+blur,d);
      // Resolve the out-of-focus pupil before the fine points appear.
      // Its aperture remains visible even on a thumbnail.
      float glass=mix(bell(d*1.317),body,0.31+0.44*u_complexity);
      glass*=1.0+0.47*(u_complexity-0.5)*(1.0-depth);
      float gain=1.37/(0.819+1.573*outOfFocus);
      vec3 tint=i%4==0?lilac:i%4==1?cold:i%4==2?violet:ink;
      float lamp=(0.069+0.213*h.x+0.057*drift.y)*gain;
      c+=tint*lamp*glass*(1.0+0.37*depth);
      float aberration=bell((d-0.791)/(0.073+0.39*blur));
      c+=mix(tint,cold,0.377)*aberration*lamp*0.071;
      float pin=1.0-smoothstep(0.0,0.779,depth);
      vec3 pearl=mix(tint,vec3(1.0),0.179);
      hot+=pearl*pin*glass*gain*(0.097+0.311*h.x+0.171*drift.y);
      hot+=tint*bell(d*0.41)*lamp*0.169;
    }
    // Fine points at a third, distant plane. Each occupies its own
    // cell with a margin for its falloff. Vary the number of points
    // with field of view so they do not form a stripe on a wide wall.
    float width=smoothstep(1.79,5.33,aspect);
    vec2 small=turn(-0.317)*vec2(p.x-wind,p.y-flow*0.271*m.y)*7.3/scale;
    vec2 cell=floor(small),h=hash22(cell+u_seed.zw);
    vec2 dotAt=fract(small)-0.5+0.579*(h-0.5);
    float pin=spot(dotAt/(0.023+0.073*h.y*h.y))*(1.0-smoothstep(0.139,0.209,length(dotAt)));
    float zone=bell((banner+0.113+0.047*n.x)*4.71);
    float twinkle=0.591+0.391*swingAt(h.x*TAU,t,span);
    hot+=mix(cold,lilac,h.y)*pin*zone*twinkle*u_complexity*smoothstep(0.43+0.251*width,0.911,h.x)*0.317;
    vec2 nearDust=turn(0.897)*(p+0.231*flow*n)*5.971/scale;
    vec2 glass=hash22(floor(nearDust)+u_seed.yw);
    vec2 loc=fract(nearDust)-0.5+0.591*(glass-0.5);
    float soft=0.039+0.103*glass.x*glass.x;
    float lights=spot(loc/soft)*(0.239+0.213*n.x)*(1.0-smoothstep(0.137,0.199,length(loc)));
    float scatter=bell((banner-0.137-0.231*m.x)*5.831);
    hot+=mix(cold,vec3(1.0),0.133)*scatter*lights*smoothstep(0.317+0.337*width,0.819,glass.y);
    return lanternPrint(c,hot,fn);
  }
`;
