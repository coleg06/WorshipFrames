// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARS } from './cosmos.js';
import { RADIANCE } from './radiance.js';

// A fan of narrow spots just above a reflective floor. Integrate the cones
// and the two banks of smoke at half resolution. The floor uses the same
// radiance field, so each reflection follows its own fixture and haze.
export const AUDITORIUM = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    float stage=clamp(u_resolution.x/u_resolution.y/1.78,0.37,1.9);
    float rear=stream(p*vec2(2.15,3.63)+u_seed.xy,vec2(2.54,0.46),drift()+0.19);
    float front=stream(p*vec2(4.27,6.38)+u_seed.zw+rear*0.38,vec2(-1.81,0.71),drift());
    vec3 blue=gel(u_pal[1]),magenta=gel(u_pal[2]);
    vec3 ground=dye(blue,magenta,0.52+0.43*sin(2.3*p.x+1.2*rear+0.19*sin(t)));
    vec3 c=ground*0.021*exp2(1.94*rear+1.24*front);
    float light=exp2((1.57*rear+1.09*front)*u_p.z);
    for(int i=0;i<8;i++){
      float k=float(i%4);
      float side=i<4 ? -1.0 : 1.0;
      float h=hash12(vec2(k,u_seed.w+side));
      vec2 base=vec2(side*(0.47+0.096*k)*stage,-0.329+0.007*(h-0.5));
      vec2 v=p-base;
      float sweep=sin(t+1.94*side+u_seed.z+0.314*k)+0.23*cos(2.0*t+1.31*k);
      float heading=side*(0.58-0.21*k+u_p.x*0.53*sweep);
      vec2 s=turn(-heading)*v;
      float y=max(0.0,s.y);
      float w=(0.009+y*(0.039+0.047*h))*u_p.y;
      float shape=bell(s.x/w)+0.19*bell(s.x/(2.2*w))+0.041*bell(s.x/(5.4*w));
      float strength=(0.76+0.24*sin(t+4.2*h))*smoothstep(-0.006,0.013,s.y);
      float cone=shape*strength*exp(-0.92*y)/(0.76+3.4*y);
      float mist=exp(-3.47*length(v))*u_p.z*(0.038+0.156*bell((s.x-0.09*front)*6.1));
      float count=1.0-smoothstep(1.26+3.0*u_complexity,2.44+3.0*u_complexity,k);
      vec3 tint=mix(i<4?blue:magenta,u_pal[3],0.14*h);
      c+=tint*(0.49*cone+mist)*light*count;
      c+=tint*exp(-length(v)*35.0)*0.31;
    }
    return wfPackRadiance(u_pal[0]+c);
  }
`;

export const FOOTLIGHTS = STARS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    float y=p.y+0.35;
    float d=max(0.0,-y);
    float stage=clamp(u_resolution.x/u_resolution.y/1.78,0.37,1.9);
    float aa=0.77/u_resolution.y;
    vec3 room=wfUnpackRadiance(texture(u_lightField,fn).rgb);
    vec3 floorLight=vec3(0.0);
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]);
    float wet=u_p.w;
    // The mirror is visible below the stage edge. Leave a pixel on each
    // side of the edge for antialiasing and skip the ripple field above it.
    if(y<aa){
      vec2 tex=p*vec2(25.6,376.0)/(0.63+3.5*d);
      float bump=brush(tex+u_seed.xy);
      float rough=brush(0.39*tex+u_seed.zw);
      vec2 shift=vec2(0.043*bump,0.043*rough)*(0.21+5.3*d)*wet;
      vec2 st=vec2(fn.x,0.15+d)+shift*vec2(u_resolution.y/u_resolution.x,1);
      vec3 mirror=vec3(0);
      for(int i=-3;i<=3;i++){
        vec2 v=vec2(0.0039,0.023)*float(i)*(0.21+9.6*d);
        mirror+=wfUnpackRadiance(textureLod(u_lightField,st+v,0.0).rgb)*(4.0-abs(float(i)))/16.0;
      }
      mirror*=exp2(-8.2*d+0.84*bump+0.68*rough)*wet;
      floorLight=u_pal[0]+0.63*mirror;
      float glint=exp2(-26.3*d+1.41*rough+1.3*bump);
      for(int i=0;i<8;i++){
        float k=float(i%4);
        float side=i<4 ? -1.0 : 1.0;
        float x=p.x-side*(0.47+0.096*k)*stage;
        float shine=bell((x+0.73*shift.x)/(0.017+0.18*d));
        floorLight+=(i<4?left:right)*shine*glint*0.52*wet;
      }
    }
    // Above the lamps the maximum contribution drops below 0.000001
    // in linear light. The half-resolution cone field still fills the sky.
    if(y>-aa && y<0.52){
      float filterWidth=0.0024+aa;
      for(int i=0;i<8;i++){
        float k=float(i%4);
        float side=i<4 ? -1.0 : 1.0;
        float h=hash12(vec2(k,u_seed.w+side));
        vec2 v=p-vec2(side*(0.47+0.096*k)*stage,-0.329+0.007*(h-0.5));
        vec3 lamp=i<4?left:right;
        float focus=0.81+0.19*cos(t+1.37*k);
        float bloom=exp(-33.0*length(v));
        float streak=bell(v.y/filterWidth)*bell(v.x*5.94)*0.0024/filterWidth;
        room+=lamp*focus*(bloom+0.146*streak);
        room+=mix(lamp,u_pal[3],0.77)*focus*spot(v/vec2(0.011+aa,0.005+aa))*2.24;
      }
    }
    vec2 travel=0.055*orbit(t)*reach();
    room+=stars(p+travel,17.3,8.4,t,u_complexity*0.45,0.43,u_pal[3]);
    vec3 c=mix(floorLight,room,smoothstep(-aa,aa,y));
    float floorGain=1.0-smoothstep(-0.34,-0.063,p.y);
    float latitude=0.46+0.33*floorGain+0.21*smoothstep(0.14,0.47,abs(fn.x-0.5));
    // Foreshortened rigs overlap in a vertical crop. The lamps themselves
    // stay bright below the protected band.
    float narrow=1.0-smoothstep(0.6,1.61,u_resolution.x/u_resolution.y);
    float protectedBand=1.0-smoothstep(0.27,0.34,abs(p.y));
    float loss=0.252+0.34*smoothstep(0.19,0.68,luma709(right));
    c*=latitude*(1.0-narrow*protectedBand*loss);
    // Both banks light the same haze. Mid-tone gels can add as
    // much spill as a white pair before the individual beams peak.
    float pairLight=luma709(0.5*(left+right));
    float spill=smoothstep(0.25,0.325,pairLight)*(1.0-0.65*smoothstep(0.45,0.59,pairLight));
    c*=1.0-(0.23+0.102*narrow)*protectedBand*spill;
    return balanceGel(c,mix(left,right,fn.x),fn);
  }
`;
