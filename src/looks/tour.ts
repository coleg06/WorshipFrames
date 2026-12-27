// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE, FINE_DUST } from './still-life.js';
import { STAGE_OPTICS, stageOptics } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

// Lenses are surveyed in native pixels. The gap between the two
// banks can widen without distorting either the hardware or the beam.
// In a vertical crop, move the camera to the nearer bank.
const VENUE = LIGHT_MOTION + glsl`
  struct Venue {
    vec2 p;
    float wing;
    float lens;
    float pixel;
    vec3 base;
    vec3 eye;
  };
  // Use signed, overlapping strips. A reflection at the centreline
  // would turn every scratch on the deck into an identical V shape.
  vec3 insertBay(float x,float y,float wing,float width,float lod,bool arena) {
    float depth=smoothstep(0.0,179.0,wing-abs(x));
    float span=2.0*wing;
    float steps=max(1.0,floor(span/width+0.5));
    float u=(x+wing)/max(0.01,span);
    // For a narrow splice blend extensions of the two adjacent panels
    // so the deck grain keeps its native resolution at every width.
    if(span<0.71*width){
      vec3 a=negativeAt(vec2(836.0+x+wing,y),lod);
      vec3 b=negativeAt(vec2(836.0+x-wing,y),lod);
      return mix(a,b,smoothstep(0.233,0.733,u));
    }
    float run=width*steps*u;
    float floorLevel=arena?845.0:718.0;
    float deck=smoothstep(floorLevel+3.0,floorLevel+11.0,y);
    float weather=brush(vec2(0.0091*x,0.027*y)+u_seed.zw);
    float wearLine=sin(0.003713*x-0.971);
    float raised=run+depth*deck*(11.71*weather+13.43*sin(0.0097*x)+29.0*wearLine);
    float a=width*(fract(raised/width+0.5)-0.5);
    float b=width*(fract(raised/width)-0.5);
    float edge=smoothstep(0.271,0.491,abs(a)/width);
    float seam=y+deck*depth*3.11*weather;
    vec3 strip=negativeAt(vec2(836.0+a,seam),lod);
    vec3 overlap=negativeAt(vec2(836.0+b,seam),lod);
    vec3 c=mix(strip,overlap,edge);
    if(deck>0.0){
      vec2 worn=vec2(756.0+136.0*sin(0.00971*x+0.0037*y),y-3.31*weather);
      float wear=depth*deck*smoothstep(-0.419,0.337,weather);
      vec3 scuff=negativeAt(worn,lod);
      c=mix(c,scuff,wear*0.461);
      // Separate the non-repeating pool of reflected light from the
      // fine deck grain. Avoid tiling the same bright patch at each join.
      float tone=luma709(negativeAt(vec2(836.0+a,seam),47.0));
      float envelope=mix(0.0073,0.0161,0.49+0.31*wearLine+0.19*weather);
      float shift=clamp((0.0017+envelope)/(0.0017+tone),0.47,1.73);
      c*=mix(1.0,shift,deck*depth*(1.0-edge));
      if(arena){
        // Keep the alignment tape at the original stage edges only.
        float tape=smoothstep(0.083,0.31,luma709(c));
        c=mix(c,scuff,deck*depth*tape);
      }
    }
    if(arena) {
      // Keep the suspended fixtures distinct from the dark ceiling
      // behind them. The dimmer over the roof never touches the seats.
      float roof=1.0-smoothstep(146.0,181.0,y);
      // Continue the quiet portion between the two aisle entrances.
      // No repeated exit lamps above disconnected rows of seats.
      float balcony=smoothstep(409.0,451.0,y)*(1.0-smoothstep(614.0,643.0,y));
      float mid=clamp(x/(wing+1.0),-1.0,1.0);
      vec3 seats=negativeAt(vec2(836.0+mid*83.0,y),lod);
      float entrance=smoothstep(0.0,67.0,wing-abs(x));
      c=mix(c,seats,balcony*entrance);
      float voidZone=smoothstep(131.0,171.0,y)*(1.0-smoothstep(407.0,473.0,y));
      vec3 dark=mix(negativeAt(vec2(836.0+a,279.0+0.16*y),lod+3.01),
                    negativeAt(vec2(836.0+b,279.0+0.16*y),lod+3.01),edge);
      c=mix(c,dark,voidZone*depth);
      c*=1.0-0.49*depth*roof;
    }
    return c;
  }
  Venue stageCamera(vec2 fn,float focus,float principal,bool arena) {
    float aspect=u_outputRes.x/u_outputRes.y;
    float fit=smoothstep(0.571,1.693,aspect);
    float zoom=1.0+0.091*smoothstep(1.77,3.917,aspect);
    float wing=max(0.0,0.5*(941.0*aspect/zoom-1672.0));
    vec2 p=camera(fn,vec2(0.5),vec2(mix(focus,836.0,fit),470.5+211.0*(zoom-1.0)),zoom);
    float xx=p.x-836.0;
    float panel=abs(xx)-wing;
    float x=sign(xx)*max(0.0,panel);
    float lod=plateFootprint(zoom);
    vec3 plate;
    if(panel<0.0){
      float span=arena?371.0:529.0;
      plate=insertBay(xx,p.y,wing,span,lod,arena);
    }else{
      plate=negativeAt(vec2(836.0+x,p.y),lod);
    }
    float lens=1391.0+1.173*wing;
    vec3 eye=normalize(vec3(p-vec2(836.0,principal),lens));
    return Venue(p,wing,lens,detailFootprint(zoom),plate,eye);
  }
  float vapor(vec3 field,float density){
    float cloud=dot(field,vec3(3.417,2.719,1.793));
    return exp2((0.43+0.97*density)*cloud);
  }
  float throughAir(Shaft beam,float mist,float dust,float edge){
    float frost=0.131+0.317*mist;
    float flux=beam.path*beam.attenuation;
    float focus=1.0-edge*smoothstep(0.21,1.079,beam.spread);
    return flux*focus*(frost+1.91*dust)*(0.49+0.513*beam.attenuation);
  }
  vec3 developStage(vec3 c,float hot) {
    float knee=0.151+1.19*smoothstep(0.071,0.79,hot);
    float level=max(luma709(c),0.247*peak3(c))/knee;
    return c*inversesqrt(1.0+level*level);
  }
`;

export const TOUR = STILL_LIFE + FINE_DUST + STAGE_OPTICS + VENUE;
// The downstage fixtures use a wider aperture than the flown rig.
export const HAZE_BEAMS = STILL_LIFE + FINE_DUST + stageOptics(18.97) + VENUE + glsl`
  vec2 socket(int i){
    if(i==0)return vec2(166.5,609.4);
    if(i==1)return vec2(297.5,610.0);
    if(i==2)return vec2(419.1,611.0);
    if(i==3)return vec2(1252.7,610.9);
    if(i==4)return vec2(1374.1,610.3);
    return vec2(1502.0,610.0);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    Venue stage=stageCamera(fn,363.0,447.0,false);
    vec2 p=stage.p;
    float px=stage.pixel;
    float phase=lightPhase();
    float travel=min(1.13,lightTravel(1.81));
    vec3 sky=texture(u_lightField,fn).rgb-0.5;
    float mist=vapor(sky,u_p.z);
    float dust=fineDust(p/941.0,phase,px/941.0);
    float deck=smoothstep(717.0-px,720.0+px,p.y);
    float air=bell((p.y-671.0)/191.0);
    float haze=0.029+0.121*u_p.z;
    vec3 night=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 plate=stage.base;
    vec3 c=roomLight(plate,0.39)*(1.033-0.529*deck);
    c+=night*(0.0037+mist*(0.067+0.231*air)*haze)*(1.0-deck);
    float hot=0.0;
    float reach=stage.lens*1.119/stage.eye.z;
    float wrap=stage.wing/(stage.wing+713.0);
    for(int i=0;i<6;i++){
      float side=i<3?-1.0:1.0;
      float k=float(i);
      float row=i<3?k:5.0-k;
      vec2 aperture=socket(i)+vec2(side*stage.wing,0.0);
      vec2 d=p-aperture;
      float angle=u_seed.w+0.371*k;
      float pan=swingAt(0.473*row+0.71*side+u_seed.y,phase,travel);
      float tilt=swingAt(angle+2.713,phase*2.0,travel);
      float follow=swingAt(2.127*k+u_seed.z,phase,travel);
      float aim=0.269+0.429*u_p.x+(row-1.0)*(0.017+0.117*u_p.y);
      aim+=0.061*pan+0.019*tilt+(0.039+0.037*row)*wrap;
      float shoulder=(0.029+0.069*u_p.y+0.013*row)*(1.0+0.231*wrap);
      vec3 origin=vec3(aperture-vec2(836,447),stage.lens);
      // The angle on the sensor is the angle of the lens. Invert the
      // perspective divide before steering toward the audience.
      float lean=-0.437-0.107*tilt;
      float panX=origin.x*lean/stage.lens-side*aim*(1.0+origin.y*lean/stage.lens);
      vec3 direction=normalize(vec3(panX,-1,lean));
      Shaft beam=section(stage.eye,origin,direction,shoulder,reach);
      float drive=0.789+0.317*follow+0.179*tilt;
      float level=(0.131+1.371*u_p.w)*drive;
      float weight=0.117+0.231*row+0.171*side+0.319*follow;
      vec3 lamp=dye(night,rose,smoothstep(0.097,0.891,weight));
      lamp=dye(lamp,gold,0.023+0.113*bell((row-1.0)*3.7)*smoothstep(-0.31,0.97,pan));
      float shaftFlux=throughAir(beam,mist,dust,0.53);
      // The interruption from the vanes inside each light is angular.
      float height=max(31.0,-d.y);
      float ray=(d.x+side*aim*height)/height;
      float facets=brush(vec2(91.317*ray+1.71*sky.y,angle));
      float feather=1.0-smoothstep(0.211,0.811,91.317*px/height);
      float leaf=brush(vec2(17.1*ray+sky.y,angle+0.31*sky.z));
      shaftFlux*=exp2(0.161*facets*feather+0.19*leaf+0.41*sky.x+0.37*sky.z);
      float glass=spot(d/vec2(23.0,21.0));
      float lens=glass*smoothstep(0.031,0.211,plate.r);
      float flare=spot(d/31.0)+0.173*spot(d/127.0);
      float mask=spot((d-vec2(-side*7.0,37.0))/vec2(51.0,43.0))*smoothstep(0.0,19.0,d.y);
      c*=1.0-0.691*mask;
      c+=plate*lamp*mask*(1.13+2.37*level);
      flare*=1.0-0.71*mask;
      float bloom=spot(d/vec2(103.0,3.9+px))*3.9/(px+3.9);
      c+=level*lamp*(shaftFlux+0.413*flare+0.053*bloom);
      c+=level*mix(lamp,gold,0.37)*(1.917*lens+0.47*glass);
      hot=max(hot,(1.91*lens+0.21*glass)*level);
      // The moving head sits well above its base. Its upright reflection
      // crosses the floor at the base, where scuffs catch the wash.
      float distance=max(0.0,p.y-716.0);
      float dx=d.x-side*distance*0.00107*(abs(aperture.x-836.0)-stage.wing-147.0);
      float spread=0.63*bell(dx/(37.0+0.319*distance))+0.37*bell(dx/157.0);
      float rough=sqrt(plate.r+0.003);
      c+=lamp*level*deck*spread*(0.039+0.691*rough)*exp(-0.00313*distance);
    }
    return developStage(c,hot);
  }
`;
