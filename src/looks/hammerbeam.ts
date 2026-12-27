// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { SPECTRAL_LIGHT } from './spectral-light.js';
import { DOLLY } from './dolly.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// A ridge and two eaves carry the pitched roof. Each pair of folded
// bronze frames has its own face, recessed channel, lit inside edge
// and solid return. Continue the ray below the polished flagstones
// so that the same window, frame and light appear in the reflection.
export const CHEVRON_HALL = SPECTRAL_LIGHT + DOLLY + GLINT_ZONE + glsl`
  const float halfWidth=0.813;
  const float eave=0.919;
  const float frameWidth=0.143;
  // Spacing can halve the length in view. Extinguish the ridge
  // and the runner in the same bays as the last visible rafters.
  float endOfHall(float z,float pitch){
    return 1.0-smoothstep(7.731,13.39,z/pitch);
  }
  float nearest(float x){
    return abs(fract(x+0.5)-0.5);
  }
  float stone(vec2 p,float footprint){
    vec2 at=vec2(0.067,0.039)+vec2(0.713,1.71)*vec2(nearest(p.x),nearest(p.y));
    vec3 sampleAt=textureLod(u_material,at,log2(max(1.0,1731.0*footprint))).rgb;
    return clamp(3.37*luma709(sampleAt),0.17,1.91);
  }
  float chevron(vec2 q,float pitch,float cosine){
    float wall=abs(q.x)-halfWidth;
    float roof=abs(q.y)-eave+wall*pitch;
    return frameWidth+max(wall,roof*cosine);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.093,1.137);
    vec2 m=lampOrbit(u_seed.z,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.117,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(aspect/1.777,0.553),0.569,1.961);
    vec2 p=framePoint(fn)/scale-vec2(0.043*m.y,u_p.z+0.021*n.x);
    float pixel=opticalPixel()/scale;
    float rise=u_p.x,cosine=inversesqrt(1.0+rise*rise);
    float pitch=2.031/u_p.y;
    float key=u_p.w;
    float shift=dolly(0.183,0.077);
    float eye=0.043*m.x;
    float height=0.391+0.017*n.y;
    vec3 violet=gel(u_pal[1]),ruby=gel(u_pal[2]);
    vec3 pearl=lampColour(),amber=mix(gel(u_pal[3]),vec3(1.0,0.413,0.171),0.57);
    vec3 blue=dispersed(u_pal[1],0.37);
    vec3 smoke=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(smoke,vec3(1.87,0.87,0.317)));
    float wallZ=(halfWidth-sign(p.x)*eye)/max(0.001,abs(p.x));
    float floorZ=height/max(0.019,-p.y);
    float x=eye+p.x*floorZ;
    float zAt=floorZ/pitch+shift;
    float footprint=floorZ*floorZ*pixel/(pitch*height);
    float floorX=nearest(x*2.1+0.5);
    float joint=strip(floorX,0.0039,pixel*floorZ*2.1);
    float jointZ=strip(nearest(zAt),0.0091,footprint);
    float finish=stone(vec2(x*0.813,zAt+0.083),footprint);
    float speck=(finish-0.73)*(1.0-smoothstep(0.013,0.079,footprint));
    float runner=strip(abs(x)-0.391,0.0071,pixel*floorZ);
    float kick=strip(abs(x)-0.491,0.071,pixel*floorZ);
    float crossLight=strip(nearest(zAt-0.5+0.131*(abs(x)-halfWidth)),0.139,footprint);
    float floorGlow=bell((abs(x)-0.59)*4.73)*(0.071+crossLight)*exp(-0.191*floorZ);
    float side=smoothstep(-0.171,0.171,x);
    float move=0.5+0.49*cos(1.719*floorZ-1.37*m.y);
    vec3 reflected=mix(blue,ruby,side);
    vec3 ground=violet*0.006+reflected*(0.11+0.339*move)*floorGlow;
    ground+=amber*(0.013+0.231*crossLight)*key*runner;
    ground+=pearl*kick*0.033*move*move;
    ground*=exp(-0.53*floorZ)*(0.413+0.57*finish)*endOfHall(floorZ,pitch);
    float depth=0.073+0.093*u_complexity;
    float floorMix=p.y<0.0?1.0-smoothstep(halfWidth-pixel*floorZ,halfWidth+pixel*floorZ,abs(x)):0.0;
    bool mirror=p.y<0.0 && floorZ<wallZ;
    vec2 ray=vec2(p.x,mirror?-p.y:p.y);
    vec2 origin=vec2(eye,mirror?-height:height);
    if(mirror){
      vec2 deviation=speck*vec2(0.0037,0.011);
      ray+=deviation;
      origin-=deviation*floorZ;
    }
    // Intersect each roof plane separately, including the one on
    // the far side of the ridge when looking across the passage.
    float ridge=eave+halfWidth*rise;
    float leftZ=(ridge+rise*origin.x-origin.y)/max(0.001,ray.y-rise*ray.x);
    float rightZ=(ridge-rise*origin.x-origin.y)/max(0.001,ray.y+rise*ray.x);
    float roofZ=min(leftZ,rightZ);
    float limit=min(14.31,min(roofZ,wallZ));
    vec2 hit=origin+limit*ray;
    float along=limit/pitch+shift;
    float frac=fract(along);
    float shine=0.513+0.47*sin(2.31*limit-0.79*m.y+1.07*hit.x);
    float blur=limit*pixel+(mirror?0.031*max(0.0,limit-floorZ):0.0);
    float cone=blur*(1.0+0.79*limit)/pitch;
    float fall=exp(-0.351*limit)*(1.0-smoothstep(5.0,11.31,limit))*endOfHall(limit,pitch);
    float shade=smoothstep(0.031,0.29,nearest(along));
    vec3 dyeAt=mix(violet,ruby,smoothstep(-0.591,0.591,hit.x));
    float bulb=0.0;
    vec3 room=vec3(0);
    if(roofZ<wallZ){
      float slant=abs(hit.x)/cosine;
      float joist=strip(nearest(slant*7.71),0.071,7.71*blur);
      float lip=strip(nearest(slant*7.71+0.139),0.036,7.71*blur);
      float soffit=strip(nearest(along-0.57),0.073,cone);
      float warm=0.031+0.111*shade*shine;
      float plank=stone(vec2(frac,slant),cone);
      float slot=strip(hit.x,0.047,blur);
      room=dyeAt*plank*(1.0-0.831*joist)*(0.013+warm*shade);
      room+=amber*plank*key*(0.037*lip+0.231*slot)*shine;
      room+=blue*0.039*soffit;
      room+=pearl*key*strip(hit.x,0.0049,blur)*(0.37+0.913*shine);
    }else{
      vec2 at=vec2(829.0+(frac-0.5)*983.0,933.0-1001.0*hit.y);
      float lod=log2(max(1.0,1001.0*max(cone,blur)));
      vec3 elevation=textureLod(u_material,at/vec2(1672,941),lod).rgb;
      float rock=luma709(elevation);
      float shaft=strip(frac-0.5,0.107,cone);
      float light=spot(vec2((frac-0.5)*3.7,(hit.y-0.517)*1.39));
      vec3 glass=mix(dyeAt,pearl,0.197+0.43*shine);
      float reveal=0.139+1.137*shade;
      vec3 sideLight=mix(dyeAt,pearl,0.231);
      room=rock*reveal*(violet*0.043+sideLight*(0.131+light*0.673*shine));
      room*=0.33+0.67*smoothstep(0.0,0.191,eave-hit.y);
      float gleam=smoothstep(0.49,0.871,rock)*shaft*light;
      bulb=gleam*(0.439+0.557*shine);
      float clarity=1.0-smoothstep(1.93,4.73,aspect);
      room+=glass*bulb*(0.49+2.13*clarity)+glass*0.117*light*light*shine;
      float rail=strip(hit.y-0.091,0.007,blur);
      room+=amber*rail*key*(0.011+0.513*light);
      room*=1.0-0.937*strip(hit.y-0.073,0.011,blur);
      room*=smoothstep(-0.073,0.173,hit.y);
    }
    vec3 c=room*fall;
    float hot=bulb*fall*(1.0-smoothstep(1.87,3.731,aspect));
    float distanceAt=mirror?floorZ:limit;
    for(int i=15;i>=1;i--){
      float z=(float(i)-shift)*pitch;
      float fade=smoothstep(0.149,0.351,z)*(1.0-smoothstep(9.0,14.87,z/pitch));
      fade*=1.0-smoothstep(limit,limit+0.039,z);
      if(fade<=0.0)continue;
      vec2 q=origin+ray*z;
      float reflectAt=mirror?smoothstep(-0.019,0.019,q.y):0.0;
      if(mirror && z<floorZ)q=vec2(eye,height)+p*z;
      float aa=length(vec2(pixel*z,0.053*reflectAt*smoothstep(0.0,0.67,z-floorZ)));
      float front=chevron(q,rise,cosine);
      vec2 direction=mirror && z<floorZ?p:ray;
      float back=chevron(q+direction*depth,rise,cosine);
      if(max(front,back)<-0.173)continue;
      float cover=smoothstep(-aa,aa,max(front,back));
      float face=smoothstep(-aa,aa,front);
      float bevel=strip(front-0.017,0.0091,aa);
      float bore=strip(front-0.059,0.021,aa);
      float wire=strip(front-0.097,0.0031,aa);
      float edge=strip(front-0.0017,0.0029,aa);
      float returnAt=clamp(-front/max(0.001,back-front),0.0,1.0);
      float corner=abs(q.y)-eave+(abs(q.x)-halfWidth)*rise;
      float join=(abs(q.x)-halfWidth)-corner*cosine;
      float crease=strip(join,0.0031,aa);
      float fastener=length(vec2(abs(join)-0.059,front-0.057));
      float recess=1.0-smoothstep(0.013-aa,0.013+aa,fastener);
      float trim=strip(fastener-0.011,0.0023,aa);
      float brass=strip(fastener,0.0077,aa);
      float nose=strip(front-0.037,0.0023,aa);
      float cove=strip(front-0.121,0.0137,aa);
      float stepAt=strip(front-0.079,0.0041,aa);
      float beam=0.53+0.461*sin(1.713*z+1.73*q.x-0.719*n.y);
      float lamp=bell(4.13*(q.x+0.371*m.x-0.319*sin(1.93*z)));
      float pool=spot(vec2(1.217*q.x+0.17*n.y,(abs(q.y)-0.79-0.391*m.y)*3.1));
      float glow=0.017+0.471*pool+0.771*lamp;
      vec3 metal=mix(blue,ruby,smoothstep(-0.437,0.437,q.x));
      float cut=0.23+0.77*beam;
      // Edge-lit brushed bronze over a black recess. The inset
      // rivets catch the key just before the broader rolled lip.
      float grain=stone(vec2(front*3.131+0.517,q.x*0.317+abs(q.y)),aa*2.13);
      float skim=bell((q.x+0.617*abs(q.y)+0.617*sin(z*1.713+0.73*n.x))*7.13);
      float head=0.173+0.917*skim+0.31*glow;
      float foot=1.0-smoothstep(0.0,0.219,abs(q.y));
      vec3 lacquer=mix(metal,amber,0.153+0.279*skim)*grain;
      vec3 frame=lacquer*(0.039+0.219*bevel+0.091*bore)*cut;
      frame+=pearl*(0.091*bore+0.331*nose+0.131*wire)*head*grain;
      frame+=amber*key*(0.373*bevel+0.71*wire+0.17*bore)*glow;
      frame*=1.0-0.931*max(max(crease,recess),max(stepAt,cove));
      frame+=amber*key*(0.471*trim+1.719*brass)*head;
      frame*=1.0-0.731*foot;
      float channel=strip(returnAt-0.531,0.23,aa/max(0.001,back-front));
      vec3 lining=mix(metal,amber,0.179)*grain*cut*(0.031+0.217*channel);
      lining+=amber*key*strip(back,0.0031,aa)*(0.391+glow+skim);
      vec3 body=mix(lining,frame,face);
      float intensity=key*cut*(0.317+3.79*glow+2.71*skim);
      vec3 light=mix(amber,pearl,0.53)*edge*intensity;
      light+=metal*(0.011+0.091*glow)*strip(front,0.043,aa)*air;
      float dim=exp(-0.417*z);
      c=mix(c,dim*body,cover*fade)+fade*dim*light;
      hot=max(hot*(1.0-cover*fade),dim*edge*intensity*fade);
      float opaque=cover*fade*(1.0-reflectAt);
      floorMix*=1.0-opaque;
      distanceAt=mix(distanceAt,z,opaque);
    }
    float coat=0.191+0.23*speck+0.39*pow(floorZ/(floorZ+1.0),3.0);
    float grout=1.0-0.79*max(joint,jointZ);
    c=mix(c,(ground+max(0.031,coat)*c)*grout,floorMix);
    hot*=1.0-0.619*floorMix;
    float fog=(1.0-exp(-0.271*distanceAt))*air;
    c+=fog*mix(violet,ruby,0.217)*(0.013+0.057*spot(p*5.71));
    float cap=0.113+0.917*glintZone(fn)*smoothstep(0.139,0.871,hot);
    float meter=luma709(c)/cap;
    return c*inversesqrt(1.0+meter*meter)+u_pal[0]*0.173;
  }
`;