// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FINE_DUST } from './still-life.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { MOVING_AIR, STAGE_OPTICS } from './house-lights.js';

// Fixture position, distance to lens, pan bias and beam divergence.
// Distances are measured from a camera 260 units above a varnished deck.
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
  // The yoke stands still. As the barrel nods, the lens travels on
  // the same pivot in the haze pass and in the detailed foreground.
  vec3 spindle(vec4 lamp,float deck){
    return vec3(lamp.x*lamp.y*deck,31.0-FLOOR,lamp.y);
  }
  vec3 aperture(vec4 lamp,float deck,vec3 aim){
    return spindle(lamp,deck)+13.0*aim;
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
    float gas=0.379*room+0.257*cloud+0.113*local;
    float wash=0.5+0.5*sin(2.87*p.x+0.371*room);
    vec3 c=mix(a,b,wash)*exp2(2.71*gas)*(0.0097+0.0341*u_p.z);
    // Ambient moisture thins near the deck. The ray integrals below
    // already end where their view rays intersect the floor.
    c*=mix(0.29,1.0,smoothstep(-0.363,-0.207,p.y));
    for(int i=0;i<8;i++){
      vec4 lamp=fixture(i);
      vec2 h=hash22(vec2(float(i)+0.173,u_seed.w));
      vec3 aim=lampDirection(i,lamp,h,t,travel);
      vec3 source=aperture(lamp,deck,aim);
      float slope=u_p.y*lamp.w*1.17;
      Shaft beam=section(eye,source,aim,slope,stop);
      float fog=exp2(u_p.z*(1.791*gas+0.417*local+0.39*cloud*h.x));
      float flare=0.19*bell(beam.spread*0.413);
      float falloff=beam.attenuation*beam.attenuation;
      float forwardScatter=0.93-0.541*dot(eye,aim);
      float strength=lampPower(i,h,t,travel)*forwardScatter;
      float edgeRatio=beam.spread+0.073*local*u_p.z;
      float softBeam=bell(edgeRatio*0.731);
      float spread=smoothstep(0.0,0.069,beam.path)*(0.19+0.731*smoothstep(0.0,0.63,beam.path));
      float energy=strength*mix(beam.path,softBeam*spread,0.517)*falloff*fog;
      energy*=0.73+flare+0.311*bell(edgeRatio*2.13);
      vec2 offset=p-(source.xy/source.z-vec2(0,TILT));
      vec2 beamAxis=aim.xy-aim.z*source.xy/source.z;
      vec2 crossAxis=vec2(-beamAxis.y,beamAxis.x)*inversesqrt(max(0.0001,dot(beamAxis,beamAxis)));
      float slot=dot(offset,crossAxis)/max(0.13,length(offset));
      float band=brush(vec2(73.43*slot+0.19*local,h.x*19.31));
      float alias=1.0-smoothstep(0.21,0.71,73.43*opticalPixel()/max(0.13,length(offset)));
      energy*=exp2(0.21*alias*band+0.391*brush(vec2(15.37*slot,h.y)));
      vec3 tint=lampTint(i,h,a,b,key);
      float soft=(i==2||i==3||i==4)?0.519:0.93;
      c+=tint*energy*(0.271+0.881*u_p.z)*soft;
      c+=tint*strength*u_p.z*bell(length(offset)*5.37)*0.147*fog;
    }
    float edge=smoothstep(0.131,0.49,abs(fn.x-0.5)+0.317*abs(p.y));
    return wfPackRadiance(c*(0.39+0.763*edge));
  }
`;

export const FOOTLIGHTS = RIG + FINE_DUST + glsl`
  // Side towers recede behind the beams. Both uprights share the
  // practicals' screen position. Render the cross braces in projection
  // so the back chords recede as they approach the optical axis.
  vec2 tower(vec2 p,float deck,float centre,float span,float blur){
    float z=1.0-0.091*(p.y+0.109);
    float x=abs(p.x)-centre*deck;
    float w=span*deck*z;
    float y=(p.y+0.147)/z;
    float dy=1.0-4.0*abs(fract(y/(2.13*span)+0.071)-0.5);
    float upright=abs(x)-w;
    float truss=abs(x+0.731*w)-0.39*w;
    float rod=abs(x-dy*w)/sqrt(1.0+deck*deck);
    float aa=blur+opticalPixel()*0.67;
    float cap=1.0-smoothstep(w,w+aa,abs(x));
    float front=bell(upright/aa);
    float stay=bell(rod/(0.83*aa))*cap;
    float crossTie=bell((0.951-abs(dy))*span/aa)*cap;
    float back=bell(truss/aa);
    float steel=0.83*front+0.67*stay+0.61*crossTie+0.39*back;
    float glint=bell((upright+0.89*aa)/(0.593*aa));
    float rim=0.47*glint+0.31*stay+0.171*crossTie;
    return vec2(steel,rim)*smoothstep(-0.253,-0.137,p.y);
  }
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
  // View-dependent varnish. Project fixed marks onto the deck, then
  // suppress frequencies finer than the grazing ray footprint. The
  // normals disturb the reflection, never the lamps or their feet.
  vec3 varnish(vec2 p,float px) {
    float slope=max(0.079,-p.y-TILT);
    float z=FLOOR/slope;
    vec2 q=vec2(z*p.x,z)*0.01+u_seed.zy;
    float dy=z*px*0.01/slope;
    float dry=brush(q*vec2(0.817,0.619));
    float drag=brush(q*vec2(1.33,4.17))*(1.0-smoothstep(0.39,1.3,4.17*dy));
    float tooth=brush(q*vec2(3.73,12.97))*(1.0-smoothstep(0.39,1.3,12.97*dy));
    float scuff=brush(turn(0.83)*q*vec2(0.61,7.13)+37.0);
    scuff*=1.0-smoothstep(0.37,1.19,7.13*dy);
    float joint=abs(fract(q.x/2.43+0.271)-0.5)*2.43;
    float footprint=length(vec2(z*0.01*px,dy*p.x));
    float seam=0.013/(0.013+footprint)*bell(joint/(0.013+footprint));
    float grain=brush(q*vec2(43.71,16.9))*(1.0-smoothstep(0.53,1.413,16.9*dy+43.71*footprint));
    float gain=exp2(0.23*dry+0.371*drag+0.479*tooth+0.331*grain-0.63*seam-0.231*scuff);
    return vec3(gain,0.005*drag+0.011*tooth+0.005*scuff,0.009*dry+0.012*tooth);
  }
  // The image of the lens is as far below the boards as the real lens
  // is above them. The reflected beam fans out in its own direction.
  float silver(vec2 v,vec3 source,vec3 aim,float slope,float focus,vec3 coat) {
    float offset=FLOOR+source.y;
    float height=offset/source.z;
    float depth=-v.y-height;
    vec2 point=vec2(v.x,depth-height)+coat.yz;
    // point.y is measured downwards. Reflect both the source and
    // its direction about the floor before perspective division.
    vec2 axis=aim.xy-aim.z*vec2(source.x,FLOOR+offset)/source.z;
    axis*=inversesqrt(max(0.001,dot(axis,axis)));
    float along=dot(point,axis);
    float crossBeam=dot(point,vec2(-axis.y,axis.x));
    float away=max(0.0,depth);
    float width=0.021+0.233*away+max(0.0,along)*slope;
    float beam=bell(crossBeam/width)*smoothstep(-0.027,0.051,along);
    float glimmer=bell(point.x/(0.013+0.119*away))*bell(point.y/0.037);
    float veil=bell(v.x/(0.071+0.271*away))*bell(point.y/0.159);
    float vignette=smoothstep(-focus,focus,depth)*exp(-5.73*away);
    return vignette*(0.239*beam+0.573*glimmer+0.099*veil);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.173,1.031);
    vec2 p=framePoint(fn);
    float deck=deckWidth(u_resolution.x/u_resolution.y);
    float px=opticalPixel();
    vec3 haze=wfUnpackRadiance(texture(u_lightField,fn).rgb);
    // Let the last few wisps pass in front of the fixtures, then
    // settle quickly to black at the near end of the stage.
    haze*=mix(0.119,1.0,smoothstep(-0.437,-0.29,p.y));
    vec3 violet=dispersed(u_pal[1],-0.377),pink=dispersed(u_pal[2],0.137),key=gel(u_pal[3]);
    float mist=0.79+0.217*brush(p*3.17+0.37*lampOrbit(0.371,t,travel)+u_seed.xy);
    vec2 frame=tower(p,deck,0.523,0.047,0.0139);
    frame+=tower(p,deck,0.826,0.097,0.0231);
    vec3 trim=p.x<0.0?violet:pink;
    vec3 c=haze*(1.0-0.179*min(frame.x,1.0));
    c+=frame.y*trim*mist*0.043;
    c+=practicals(p,deck,t,travel,mist);
    // Dust is picked out only where a shaft crosses the focus plane.
    // Use the same closed optical path as the lamps, with the fine
    // scatter disappearing at the deck and outside the beam.
    float flecks=fineDust(p*1.31,t,px*1.31);
    float scatter=smoothstep(0.031,0.173,peak3(haze))*smoothstep(-0.29,-0.181,p.y);
    c+=(haze+0.073*trim)*flecks*scatter*1.637;
    vec3 shine=vec3(0.0);
    if(p.y<0.183){
      vec3 coat=varnish(p,px);
      float skirt=FLOOR/(FOCAL*1.91)+TILT;
      float floorMask=1.0-smoothstep(-0.017,0.019,p.y+skirt);
      vec3 diffuse=0.43*u_pal[0];
      vec3 reflection=vec3(0);
      vec3 bulbs=vec3(0);
      for(int i=0;i<8;i++){
        vec4 lamp=fixture(i);
        vec2 h=hash22(vec2(float(i)+0.173,u_seed.w));
        vec3 aim=lampDirection(i,lamp,h,t,travel);
        vec3 source=aperture(lamp,deck,aim);
        vec3 joint=spindle(lamp,deck);
        vec2 v=p-source.xy/source.z+vec2(0,TILT);
        vec3 tint=lampTint(i,h,violet,pink,key);
        float outputPower=lampPower(i,h,t,travel);
        float size=15.1/source.z;
        vec2 lensSpace=pupil(aim,v,source.xy/source.z);
        float facing=-dot(aim,normalize(source));
        float foreshortening=0.29+0.71*smoothstep(-0.29,0.93,facing);
        float distanceToLens=length(lensSpace/vec2(1.0,foreshortening));
        float focus=0.00071+0.0011*abs(h.x-0.37)+px+0.0000041*abs(source.z-1437.0);
        float lens=1.0-smoothstep(size-focus,size+focus,distanceToLens);
        float falloff=bell(length(v)/(0.0117+2.39*focus));
        float veil=bell(length(v)/(0.059+focus));
        float flare=grazing(v.y,0.0017,0.0037)*bell(v.x/(0.131*min(deck,1.0)));
        bulbs+=outputPower*tint*(0.317*falloff+0.073*veil+0.311*flare);
        vec3 glass=mix(tint,vec3(1.0),0.39+0.361*h.y);
        float glint=smoothstep(-size,size,lensSpace.x+0.47*lensSpace.y);
        // Resolve the lens rim and louvres before the optical bloom.
        vec2 ground=(p+vec2(0.0,TILT))*joint.z-joint.xy;
        vec2 stand=ground/vec2(15.1,31.0);
        vec2 q=lensSpace/size;
        float diff=0.59*px/size+0.131;
        // The turntable and the saddle share one pivot in world
        // space. Give the cast base a rounded edge seen from above.
        float mount=length(vec2(stand.x*0.237,(stand.y+0.79)*2.07))-0.443;
        float saddle=length(vec2(stand.x,1.97*(stand.y+0.173)))-1.193;
        float barrel=max(abs(q.x)-1.219,abs(q.y+0.81)-0.829);
        barrel=max(barrel,length(vec2(q.x,q.y+0.63))-1.391);
        float radius=distanceToLens/size;
        float housing=min(min(mount,saddle),min(barrel,radius-1.31));
        float occlusion=1.0-smoothstep(-diff,diff,housing);
        float rib=bell((abs(q.x)-1.107)/(0.071+diff))*bell((q.y+0.831)/0.841);
        float vent=0.61+0.39*cos(q.y*19.13)*(1.0-smoothstep(0.059,0.19,diff));
        float rim=bell((radius-1.25)/(0.087+diff));
        float edge=bell((mount+0.091)/diff)*bell((stand.x+0.91)/0.571);
        float pin=bell(saddle/diff)*bell((stand.x-0.917)/0.35);
        float shadow=1.0-0.89*occlusion;
        // Only the light behind the shell is occluded. The remaining
        // veil comes from suspended haze closer to the camera.
        c*=1.0-0.49*occlusion;
        diffuse*=shadow;
        reflection*=shadow;
        float bounce=bell(stand.x/2.73)*bell((stand.y+1.01)/0.137);
        float metal=0.131*edge+0.173*rim+0.12*rib*vent+0.119*pin;
        bulbs+=tint*outputPower*(metal+0.057*bounce);
        // The dark baffle hides the emitting surface as it turns
        // away. Let a little spill from the housing remain visible.
        outputPower*=0.09+1.079*smoothstep(-0.071,0.719,facing);
        float core=bell(radius/0.61);
        float rings=bell((radius-0.817)/(0.091+diff));
        lens*=0.817+0.931*core+0.519*rings;
        shine+=outputPower*mix(glass,key,0.17)*lens*(1.171+0.97*glint);
        shine+=outputPower*tint*0.193*falloff;
        float returned=silver(v,source,aim,u_p.y*lamp.w*1.17,focus,coat);
        reflection+=tint*outputPower*returned*shadow;
      }
      diffuse+=reflection*coat.x*u_p.w;
      c+=diffuse*floorMask+bulbs;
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
