// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { GLINT_ZONE } from './glint-zone.js';
import { DOLLY } from './dolly.js';

// Successive square hoops are folded from deep U-channel. As a hoop
// turns, the strip lights graze the corners and cross the shadow cast
// by the recessed flange. Use the same emitter for the two returns.
export const DIAMOND_TUNNEL = RADIANCE + BOUNDED_LIGHT + DOLLY + GLINT_ZONE + glsl`
  float squareRim(vec2 q){
    vec2 a=abs(q)-0.643;
    return length(max(vec2(0),a))+min(0.0,max(a.x,a.y))-0.067;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_outputRes.x/u_outputRes.y;
    float lens=clamp(pow(aspect/1.777,0.497),0.493,2.137);
    float px=opticalPixel()/lens;
    float phase=lightPhase();
    float travel=boundedTravel(1.073,1.141);
    float pace=swingAt(u_seed.w+0.931,phase,travel);
    float sway=swingAt(u_seed.y,phase,travel);
    float cue=swingAt(u_seed.z,2.0*phase,travel);
    float tilt=0.079*sway+0.051*cue;
    vec2 target=vec2(0.141*sway+0.117,-0.019+0.039*cue);
    vec2 p=(fn-0.5)*vec2(aspect,1)/lens-target;
    float twist=(0.069+0.857*u_p.y)*(1.0+0.179*sway);
    float height=0.019+0.061*u_p.z;
    float pitch=mix(0.571,0.291,u_p.x);
    float shift=dolly(0.237,0.121);
    vec3 deep=gel(u_pal[1]),gold=gel(u_pal[2]),flame=gel(u_pal[3]);
    vec3 fog=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(fog,vec3(3.19,1.417,0.97)));
    vec3 mist=mix(deep,gold,0.491+0.211*pace);
    vec3 horizon=deep*(0.004+0.013*air)+mist*spot(p*vec2(3.417,4.913))*air*0.071;
    vec3 c=horizon;
    float hot=0.0;
    // Step over only the hoops that can meet this ray. The square
    // and its bloom lie between these enclosing circles. A near hoop
    // remains opaque until even its inner edge is outside the frame.
    float rayLength=max(0.00001,length(p));
    vec2 bounds=log2(vec2(0.137,1.83)*0.617/rayLength);
    ivec2 range=ivec2(floor(bounds/pitch+shift+3.19));
    // At the smallest pitch the 26th bay is beyond the haze.
    for(int i=min(26,range.y+1);i>=range.x;i--){
      float bay=float(i)-shift;
      float z=(bay-3.19)*pitch;
      float focus=1.0-smoothstep(2.371,5.171,z);
      if(focus==0.0)continue;
      float scale=0.617*exp2(-z);
      float angle=0.7854+tilt-twist*z;
      vec2 view=turn(angle)*p/scale;
      float width=squareRim(view);
      if(abs(width)>0.571)continue;
      float back=squareRim(view*(1.0+0.103+0.049*u_complexity));
      float alpha=focus*(1.0-smoothstep(0.39,0.561,abs(width)));
      float front=1.0-smoothstep(-1.97,-0.317,z);
      float aa=length(vec2(px/scale,0.0091*front));
      alpha*=1.0-smoothstep(0.093,0.317,aa);
      float lip=back+height;
      float inner=width+height;
      float outer=width-height;
      float body=smoothstep(-aa,aa,lip)*(1.0-smoothstep(-aa,aa,outer));
      float stripFace=smoothstep(-aa,aa,inner);
      float side=clamp(-inner/max(0.0007,back-width),0.0,1.0);
      float u=clamp(0.5+0.5*width/height,0.0,1.0);
      vec2 v=abs(view);
      float corner=abs(v.x-v.y);
      float cap=bell(8.719*corner);
      float face=0.5+0.5*tanh(clamp(19.71*(v.x-v.y),-8.0,8.0));
      float rake=dot(view,vec2(2.119,1.317))+0.39*cue;
      float travelLight=sin(rake+1.171*z+1.19*pace);
      float spark=bell(4.73*travelLight);
      float voltage=0.5+0.5*sin(3.713*z+0.79*pace+view.y);
      float intensity=0.141+0.91*voltage*voltage+0.771*spark;
      float win=sin(1.973*z+1.71*view.x-1.13*view.y+u_seed.x);
      vec3 ink=mix(deep,gold,smoothstep(-0.913,0.697,win));
      vec3 key=mix(ink,flame,0.293+0.391*spark+0.217*cap);
      float bevel=0.047+0.91*bell((u-0.21)*9.7)+0.513*bell((u-0.891)*14.7);
      float streak=0.071+0.91*bell(8.713*(u-0.57-0.29*travelLight));
      float shade=0.171+0.49*face+0.211*voltage;
      // The same sheet wraps each straight run. Mirror its length
      // at the centre, and hide the rotation of the brush at a mitre.
      float along=min(v.x,v.y);
      vec2 st=vec2(0.057+1.013*along,0.491+1.591*width);
      float lod=log2(max(1.0,aa*1331.0));
      float grain=textureLod(u_material,st,lod).g;
      float brushing=clamp(0.27+9.731*grain,0.391,1.71);
      float screwRadius=0.039*height+0.0067;
      vec2 local=vec2(along-0.569,width-height*0.117);
      float screw=length(local);
      float socket=1.0-smoothstep(screwRadius-aa,screwRadius+aa,screw);
      float lipLine=strip(screw-screwRadius*0.81,0.0017,aa);
      float slot=strip(local.x*0.8-local.y*0.6,0.0017,aa);
      float split=strip(corner,0.0031,aa);
      float catchLight=bell((rake+0.719*cue-0.913)*3.7);
      vec3 silver=mix(vec3(1),key,0.31);
      vec3 nickel=mix(ink,silver,0.079+0.29*catchLight);
      vec3 metal=nickel*(0.019+0.171*bevel*shade+0.079*streak)*brushing;
      metal+=key*bevel*(0.43*spark+0.111*cap);
      metal+=silver*strip(width-height*0.749,0.0017,aa)*(0.217+0.791*catchLight);
      metal*=1.0-0.91*split;
      float facet=smoothstep(-0.47,0.47,(local.x+local.y*0.71)/screwRadius);
      vec3 pin=mix(ink,silver,0.319+0.57*catchLight)
             *(0.021+(0.113+0.713*catchLight)*lipLine*facet+0.071*catchLight)*(1.0-0.93*slot);
      metal=mix(metal,pin,socket);
      float gutter=strip(side-0.63,0.17,aa*9.11);
      vec3 flange=ink*(0.009+0.073*gutter)*brushing;
      flange+=key*strip(side-0.213,0.041,aa*9.11)*0.217*intensity;
      flange+=silver*strip(side-0.091,0.013,aa*9.11)*(0.031+0.271*cap);
      float filament=strip(inner-0.19*height,0.0071,aa);
      float line=strip(outer+0.031*height,0.0023,aa);
      float returnLine=strip(lip,0.0037,aa);
      float cut=1.0-0.919*strip(along-0.519,0.017,aa);
      float band=0.91*filament*cut+0.193*line+0.47*returnLine;
      float halo=strip(inner,0.109,aa);
      float reflected=strip(width-0.113,0.0091,aa);
      float density=0.537+0.93*u_p.w;
      float room=exp(-max(0.0,z)*density);
      float light=alpha*room*exp(-1.311*front);
      float transmission=1.0-body*alpha*0.973;
      // The haze in front of an opaque frame remains visible.
      c=mix(horizon*(1.0-room),c,transmission);
      c+=light*(body*mix(flange,metal,stripFace)+2.41*key*band*intensity);
      c+=light*ink*intensity*(0.093*halo*air+0.291*reflected*cap);
      hot*=transmission;
      hot=max(hot,light*intensity*band);
    }
    float stop=0.113+1.173*glintZone(fn)*smoothstep(0.117,0.761,hot);
    float level=max(luma709(c),0.263*peak3(c))/stop;
    return u_pal[0]*0.197+c*inversesqrt(1.0+level*level);
  }
`;
