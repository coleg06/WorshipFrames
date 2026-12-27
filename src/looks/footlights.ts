// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { MOVING_AIR, STAGE_OPTICS } from './house-lights.js';

// Fixture position, distance to lens, pan bias and beam divergence.
// Distances are measured from a camera 260 units above a matte deck.
const RIG = LANTERN_LIGHT + glsl`
  const float FOCAL=1110.0;
  const float FLOOR=260.0;
  const float TILT=0.119;
  vec4 fixture(int i){
    if(i==0)return vec4(-0.794,1191,0.241,0.047);
    if(i==1)return vec4(-0.697,1407,-0.131,0.063);
    if(i==2)return vec4(-0.563,1501,0.311,0.123);
    if(i==3)return vec4(-0.399,1683,-0.237,0.097);
    if(i==4)return vec4( 0.389,1779,0.091,0.129);
    if(i==5)return vec4( 0.534,1483,-0.517,0.051);
    if(i==6)return vec4( 0.683,1367,-0.151,0.077);
    return vec4(0.801,1211,0.431,0.059);
  }
  float deckWidth(float a){
    return mix(0.557*a,1.0+0.487*max(0.0,a-1.791),smoothstep(1.29,1.819,a));
  }
  vec3 aperture(vec4 lamp,float deck){
    return vec3(lamp.x*lamp.y*deck,41.0-FLOOR,lamp.y);
  }
  vec3 lampDirection(int i,vec4 lamp,vec2 h,float t,float travel){
    float theta=1.391*h.x+(i<4?0.47:4.71)+float(i)*0.193;
    float pan=swingAt(theta,t,travel)+0.21*swingAt(2.43*theta,2.0*t,travel);
    float azimuth=lamp.z+(0.391+0.173*h.y)*u_p.x*pan;
    float tilt=-0.461+0.193*swingAt(theta+1.331,-t,travel);
    return normalize(vec3(sin(azimuth),cos(azimuth),tilt));
  }
  // A round aperture seen obliquely projects as an ellipse.
  // Resolve the casing and its lit face in the same coordinate system.
  vec2 pupil(vec3 dir,vec2 delta,vec2 position){
    vec2 axis=dir.xy-position*dir.z;
    float area=dot(axis,axis);
    vec2 major=axis*inversesqrt(max(0.00013,area));
    vec2 normal=vec2(-major.y,major.x);
    vec2 overscan=delta/(1.0+position*position*0.19);
    return vec2(dot(overscan,normal),dot(overscan,major));
  }
  float lampPower(int i,vec2 seed,float t,float travel){
    float k=float(i);
    float on=0.61+0.29*swingAt(seed.y*TAU,t,travel);
    float bank=(i==3||i==4)?0.39:(i==1||i==7)?0.69:1.07;
    if(i==0||i==4||i==6)bank*=smoothstep(0.0,0.69,u_complexity);
    return bank*on*(1.09+0.271*sin(1.71*k+u_seed.x));
  }
  vec3 lampTint(int i,vec2 h,vec3 violet,vec3 pink,vec3 key){
    float blend=(i<4?0.091:0.761)+0.229*(h.y-0.21);
    if(i==1)blend=0.237;
    if(i==5)blend=0.663;
    return mix(mix(violet,pink,blend),key,0.031+0.053*h.x);
  }
`;

// Resolve light in the haze at half resolution. Intersect each shaft
// with the view ray. Its visible length ends at the floor or rear drape.
export const AUDITORIUM = RIG + MOVING_AIR + STAGE_OPTICS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.173,1.031);
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float deck=deckWidth(aspect);
    vec3 eye=normalize(vec3(p.x,p.y+TILT,1.0));
    float stop=min(FOCAL*1.91/eye.z,FLOOR/max(0.001,-eye.y));
    vec3 a=dispersed(u_pal[1],-0.377),b=dispersed(u_pal[2],0.137),key=gel(u_pal[3]);
    vec2 air=p*vec2(2.17,3.7)+u_seed.xy;
    float room=carry(air,vec2(1.61,0.73),0.371);
    float cloud=carry(air*2.731+0.67*room,vec2(-1.719,0.631),0.13);
    float local=carry(p*vec2(16.731,24.41)+vec2(cloud,-room)*0.691+u_seed.zy,vec2(3.17,2.71),0.711);
    float gas=0.417*room+0.317*cloud+0.119*local;
    float wash=0.5+0.5*sin(2.87*p.x+0.371*room);
    vec3 c=mix(a,b,wash)*exp2(2.71*gas)*(0.0097+0.0341*u_p.z);
    for(int i=0;i<8;i++){
      vec4 lamp=fixture(i);
      vec2 h=hash22(vec2(float(i)+0.173,u_seed.w));
      vec3 source=aperture(lamp,deck);
      vec3 aim=lampDirection(i,lamp,h,t,travel);
      float slope=u_p.y*lamp.w*1.17;
      Shaft beam=section(eye,source,aim,slope,stop);
      float fog=exp2(u_p.z*(1.97*gas+0.391*local+0.41*cloud*h.x));
      float flare=0.19*bell(beam.spread*0.413);
      float falloff=beam.attenuation*beam.attenuation;
      float forwardScatter=0.93-0.541*dot(eye,aim);
      float strength=lampPower(i,h,t,travel)*forwardScatter;
      float edgeRatio=beam.spread+0.073*local*u_p.z;
      float softBeam=bell(edgeRatio*0.731);
      float spread=smoothstep(0.0,0.069,beam.path)*(0.19+0.731*smoothstep(0.0,0.63,beam.path));
      float energy=strength*mix(beam.path,softBeam*spread,0.571)*falloff*fog;
      energy*=0.73+flare+0.311*bell(edgeRatio*2.13);
      vec2 offset=p-(source.xy/source.z-vec2(0,TILT));
      vec2 beamAxis=aim.xy-aim.z*source.xy/source.z;
      vec2 crossAxis=normalize(vec2(-beamAxis.y,beamAxis.x));
      float slot=dot(offset,crossAxis)/max(0.13,length(offset));
      float band=brush(vec2(73.43*slot+0.19*local,h.x*19.31));
      float alias=1.0-smoothstep(0.21,0.71,73.43*opticalPixel()/max(0.13,length(offset)));
      energy*=exp2(0.21*alias*band+0.391*brush(vec2(15.37*slot,h.y)));
      vec3 tint=lampTint(i,h,a,b,key);
      float soft=(i==2||i==3||i==4)?0.519:0.93;
      c+=tint*energy*(0.241+0.831*u_p.z)*soft;
      c+=tint*strength*u_p.z*bell(length(offset)*5.37)*0.147*fog;
    }
    float edge=smoothstep(0.131,0.49,abs(fn.x-0.5)+0.317*abs(p.y));
    return wfPackRadiance(c*(0.39+0.763*edge));
  }
`;

export const FOOTLIGHTS = RIG + glsl`
  // Two distant banks of dimmable lamps, beyond the focus plane.
  // Only the dimmers travel along the rails. Keep the tessellation
  // and the circles of confusion fixed to the room.
  vec3 practicals(vec2 p,float deck,float t,float travel,float mist){
    float side=sign(p.x);
    float x=abs(p.x)/deck;
    float spread=smoothstep(0.253,0.461,x);
    vec3 a=dispersed(u_pal[1],-0.491),b=dispersed(u_pal[2],0.391);
    vec3 cool=side<0.0?a:b;
    vec3 glow=vec3(0);
    for(int j=0;j<2;j++){
      float k=float(j);
      float centre=j==0?0.523:0.826;
      float scale=(0.033+0.031*k)*max(1.0,0.817/deck);
      float height=(j==0?0.041:0.107)*mix(0.789,1.0,smoothstep(0.33,1.0,deck));
      float z=1.0-0.249*k;
      // The quotient in the vertical coordinate is evaluated at the
      // lane centre so the lens discs do not shear on narrow screens.
      float u=(x-centre)/scale+side*0.617;
      float vx=(floor(u)+0.5-0.617*side)*scale;
      float row=1.0+vx*0.493;
      float y=p.y+0.109;
      vec2 st=vec2(u,y*row/height+k*0.43);
      vec2 cell=floor(st);
      vec2 h=hash22(cell+vec2(u_seed.z+side,31.0*k));
      vec2 local=fract(st)-0.5;
      vec2 delta=local*vec2(scale*deck,height/row);
      float px=opticalPixel();
      // Integrate a circular pupil inside the projected spacing.
      // Leave room for the soft rim on all sides of the disc.
      float pitch=min(scale*deck,height/row);
      float radius=min((0.0091+0.0137*k)*(0.91+0.19*h.x),0.281*pitch);
      float aa=min(px+0.0027+0.0017*k,0.59*radius);
      float d=length(delta);
      float pupil=1.0-smoothstep(radius-aa,radius+aa,d);
      float rim=bell((d-0.87*radius)/(0.31*radius+aa));
      float falloff=bell(d/(radius*2.17));
      float vy=(cell.y+0.5-k*0.43)*height/row;
      float gate=bell(vx/(0.041+0.023*k))*(0.23+0.77*smoothstep(0.23,0.671,h.y));
      float pulse=swingAt(vx*8.13+side*1.71+k+u_seed.x,t,travel);
      float bar=bell((vy-0.173-0.391*pulse)/(0.167+0.091*k));
      float end=smoothstep(-0.137,0.071,vy);
      float clip=1.0-smoothstep(0.31,0.477,d/pitch);
      float transmission=gate*end*(0.073+0.79*bar)*(0.23+0.77*h.y);
      vec3 tint=mix(cool,lampColour(),(0.171+0.17*k)*h.x);
      glow+=tint*transmission*z*clip*(pupil*0.57+0.13*rim+0.13*falloff);
      // The broad halo is continuous across the bank. Never apply
      // one lamp's brightness to the whole of its rectangular cell.
      float centrePhase=swingAt(side*1.71+k+u_seed.x,t,travel);
      float fill=bell((y-0.173-0.391*centrePhase)/(0.227+0.109*k));
      float base=smoothstep(-0.131,0.043,y);
      glow+=cool*0.083*bell((x-centre)/(0.091+0.067*k))*fill*base;
    }
    float dimmer=0.143+0.677*smoothstep(0.09,1.13,u_p.z);
    return dimmer*mist*spread*glow;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.173,1.031);
    vec2 p=framePoint(fn);
    float deck=deckWidth(u_resolution.x/u_resolution.y);
    float px=opticalPixel();
    float a=p.y+0.307;
    vec3 haze=wfUnpackRadiance(texture(u_lightField,fn).rgb);
    vec3 violet=dispersed(u_pal[1],-0.377),pink=dispersed(u_pal[2],0.137),key=gel(u_pal[3]);
    float mist=0.79+0.217*brush(p*3.17+0.37*lampOrbit(0.371,t,travel)+u_seed.xy);
    vec3 c=haze+practicals(p,deck,t,travel,mist);
    vec3 shine=vec3(0.0);
    if(a<0.49){
      // The highlight from each aperture spreads towards the viewer.
      // Gloss varies along the grain while the deck itself stays still.
      float distanceZ=FLOOR/max(0.079,-p.y-TILT);
      vec2 floorPoint=vec2(distanceZ*p.x,distanceZ)*0.01;
      float rough=brush(floorPoint*vec2(0.713,9.37)+u_seed.zy);
      float grain=grainField(p*vec2(0.397,1),391.0);
      float textureGain=clamp(0.97+0.357*rough+0.277*grain,0.27,1.61);
      float floorMask=1.0-smoothstep(-0.019,0.045,a);
      vec3 diffuse=0.91*u_pal[0]+haze*0.159;
      vec3 reflection=vec3(0);
      vec3 bulbs=vec3(0);
      for(int i=0;i<8;i++){
        vec4 lamp=fixture(i);
        vec3 source=aperture(lamp,deck);
        vec2 h=hash22(vec2(float(i)+0.173,u_seed.w));
        vec2 v=p-source.xy/source.z+vec2(0,TILT);
        vec3 tint=lampTint(i,h,violet,pink,key);
        float outputPower=lampPower(i,h,t,travel);
        float size=15.71/source.z;
        vec3 aim=lampDirection(i,lamp,h,t,travel);
        vec2 lensSpace=pupil(aim,v,source.xy/source.z);
        float facing=-dot(aim,normalize(source));
        float foreshortening=0.29+0.71*smoothstep(-0.29,0.93,facing);
        float distanceToLens=length(lensSpace/vec2(1.0,foreshortening));
        float focus=0.00113+0.0027*abs(h.x-0.37)+px+0.0000097*abs(source.z-1437.0);
        float lens=1.0-smoothstep(size-focus,size+focus,distanceToLens);
        float falloff=bell(length(v)/(0.0117+2.39*focus));
        float veil=bell(length(v)/(0.059+focus));
        float flare=grazing(v.y,0.0013,0.0019)*bell(v.x/(0.113*min(deck,1.0)));
        bulbs+=outputPower*tint*(0.571*falloff+0.097*veil+0.189*flare);
        vec3 glass=mix(tint,vec3(1.0),0.39+0.417*h.y);
        float glint=smoothstep(-size,size,lensSpace.x+0.47*lensSpace.y);
        // A rough reflection sits one lens height below the foot.
        float foot=41.0/source.z;
        vec2 bracket=v/vec2(size,foot);
        float diff=focus/size;
        float body=length(vec2(bracket.x+0.23*aim.x,2.43*(bracket.y+0.289)));
        float base=max(abs(bracket.x),abs(7.39*(bracket.y+0.849)));
        float housing=min(body,base*0.81);
        float occlusion=1.0-smoothstep(1.13-diff,1.47+diff,housing);
        float casing=1.0-smoothstep(1.19-diff,1.47+diff,distanceToLens/size);
        float gap=smoothstep(-0.359,0.0,bracket.y);
        float rim=bell((distanceToLens-1.32*size)/(0.0017+px));
        float shadow=1.0-0.691*max(occlusion,casing);
        c*=shadow;
        diffuse*=shadow;
        bulbs+=0.071*rim*gap*tint*outputPower;
        outputPower*=0.61+0.61*smoothstep(-0.27,0.93,facing);
        shine+=outputPower*mix(glass,key,0.17)*lens*(1.171+0.97*glint);
        shine+=outputPower*tint*0.157*falloff;
        float down=max(0.0,-v.y-foot);
        float reflected=bell((down-foot)/0.119)*exp(-8.47*down);
        float broad=bell(v.x/(0.019+down*0.417));
        float soft=bell(v.x/(0.071+down*0.37));
        float gate=1.0-smoothstep(-focus,focus,v.y+foot);
        reflection+=tint*outputPower*reflected*gate*(0.317*broad+0.091*soft);
      }
      diffuse+=reflection*textureGain*u_p.w;
      c=mix(c,diffuse,floorMask)+bulbs;
    }
    // Keep the warm core of the aperture distinct from the veil.
    // Roll its peak into the remaining headroom in each channel.
    vec3 light=lanternExposure(c,0.173*shine,fn,1.217);
    // Meter the mist independently of the much smaller emitters.
    float shoulder=mix(0.137,0.241,smoothstep(0.67,1.57,u_resolution.x/u_resolution.y));
    shoulder+=0.917*smoothstep(0.223,0.437,abs(p.y));
    float level=luma709(light)/shoulder;
    light*=inversesqrt(1.0+level*level);
    vec3 headroom=max(vec3(0.0),vec3(1.0)-light);
    return light+headroom*shine*inversesqrt(vec3(0.71)+shine*shine);
  }
`;
