// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARLIGHT } from './starlight.js';
import { NIGHT_GATE, NIGHT_LENS, nightAir } from './watchstar.js';

const FRAMING = glsl`
  vec2 viewCenter(vec2 size) {
    // Keep the crown silhouetted against open sky on narrow screens.
    float y=mix(487.0,631.0,smoothstep(313.0,617.0,size.y));
    return vec2(1410.0-0.189*size.x,y);
  }
`;

export const DRY_AIR = nightAir(FRAMING);

export const METEOR_SHOWER = FRAMING + NIGHT_GATE + NIGHT_LENS + STARLIGHT + glsl`
  // Project a family of incoming trajectories from one radiant.
  // Each luminous head burns out first. The ionised wake persists
  // a little longer and widens as it cools.
  vec3 trail(vec2 p,float aspect,float k,float time,vec3 fire,vec3 after) {
    float turns=max(1.0,u_wind);
    vec2 s=hash22(u_seed.xz+vec2(17.1,k));
    // Interleave the events so the sparse setting also spans a
    // complete recording. Relight each repeat only in the dark gap.
    float slot=mod(k*3.0,7.0);
    float phase=turns*time-slot/7.0+0.017*(s.x-0.5)*step(0.5,k);
    float repeat=floor(phase+0.5);
    float pass=mod(repeat,turns);
    vec2 h=hash22(vec2(39.3*k+pass,11.731)+u_seed.yw);
    // At natural pace a head crosses the sky in about a second.
    // Measure the passage around the same instant in every speed
    // setting. Adjacent events are always dark at the anchor frame.
    float stride=u_loopSec*u_speed/turns;
    float life=(0.149+0.023*h.x)/(1.0+0.031*stride);
    float t=0.237+(phase-repeat)/life;
    if(t<0.0 || t>1.0)return vec3(0);
    float ruler=min(1.0,aspect);
    float distanceToSky=max(1.0,aspect/1.97);
    vec2 radiant=vec2(0.279*aspect,(0.679+0.51*u_p.y)*distanceToSky);
    float lane=fract(k*0.618034+0.277*h.y+0.319*pass);
    vec2 mid=vec2((lane-0.5)*0.839*aspect,0.107+0.379*(s.y-0.5));
    if(k<0.5)mid=vec2(-0.131*aspect,0.259);
    mid.y+=(u_p.y-0.131)*(0.573+0.37*s.x);
    vec2 direction=normalize(mid-radiant);
    vec2 point=p-mid;
    float along=dot(point,direction);
    float across=dot(point,vec2(-direction.y,direction.x));
    float extent=ruler*(0.319+0.329*s.x);
    // Downward acceleration projects onto the local normal with
    // opposite signs on the two sides of the radiant.
    float arc=-direction.x*u_p.y*along*along*0.417;
    float path=along/extent+0.5;
    float head=1.571*t;
    float past=head-path;
    float tail=0.773*u_p.x;
    float cool=max(0.0,past)/tail;
    float pixel=opticalPixel();
    float radius=0.00083+0.00079*s.y;
    float sigma=radius*(1.0+0.711*cool);
    float width=sqrt(sigma*sigma+0.49*pixel*pixel);
    float transverse=(across-arc)/width;
    float soft=sqrt(pixel*pixel+radius*radius)/extent;
    float intensity=smoothstep(0.0,0.31,path)*(1.0-smoothstep(0.611,1.0,path));
    float fade=smoothstep(0.0,0.19,t)*(1.0-smoothstep(0.661,1.0,t));
    float burning=smoothstep(-soft,soft,past)*exp(-cool*2.51);
    float light=fade*intensity;
    float plasma=bell(transverse)+0.093*bell(transverse*0.319);
    float lead=past*extent;
    float core=bell((across-arc)/(1.319*width));
    // A brief exposure spreads some of the nucleus energy along
    // its trajectory. Longer crossings leave a longer impression.
    float focus=0.0027+1.17*pixel;
    float widthAlong=sqrt(focus*focus+0.000081*extent*extent);
    float front=bell(lead/widthAlong)*focus/widthAlong;
    float radiusSq=lead*lead+(across-arc)*(across-arc);
    float scatter=0.157*exp(-sqrt(radiusSq)/0.0097);
    float gain=0.243+0.469*h.y+0.413*s.x;
    vec3 colour=mix(fire,after,smoothstep(0.0,0.53,cool));
    vec3 nucleus=vec3(1.0,0.997,0.917)*(core*front*radius/width*2.91+scatter);
    float smoke=0.013*bell((across-arc)*147.1);
    return gain*light*(colour*burning*(plasma*radius/width+smoke)+nucleus*u_p.w);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=nightPoint(fn);
    vec2 loc=skyPosition(fn);
    float height=fieldSize().y/941.0;
    vec3 film=negativeAt(q,plateFootprint(1.0/height));
    vec3 mist=textureLod(u_lightField,fn,0.0).rgb-0.5;
    float t=lightPhase();
    float y=q.y/941.0;
    float horizon=smoothstep(0.613,0.883,y);
    float mask=smoothstep(0.011,0.279,film.b);
    float sky=mix(1.0,mask,smoothstep(0.37,0.45,y));
    float clarity=sky*(1.0-horizon);
    float cold=1.0-smoothstep(0.591,0.919,y);
    float air=exp2(1.73*mist.r+0.671*mist.b);
    vec3 blue=mix(vec3(0.231,0.413,0.917),gel(u_pal[1]),0.379);
    vec3 copper=mix(vec3(1.0,0.251,0.119),gel(u_pal[2]),0.241);
    vec3 ice=mix(vec3(0.681,0.961,1.0),gel(u_pal[3]),0.193);
    vec3 base=mix(film,mix(copper,blue,cold)*luma709(film),0.421);
    vec3 c=base*(0.181+0.073*(1.0-cold));
    c+=blue*clarity*(0.0037+0.0097*air);
    c+=copper*horizon*mask*0.023*exp2(mist.g*2.199);
    float stars=u_p.z;
    float aa=opticalPixel()*height;
    vec3 dots=photographStars(loc,t,aa,18.317,0.719)
            +photographStars(loc+vec2(-1.3,0.71),t,aa,45.197,0.473);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    vec3 tracks=vec3(0.0);
    for(int i=0;i<7;i++){
      float k=float(i);
      float presence=smoothstep(k-1.0,k,3.419+3.59*u_complexity);
      tracks+=presence*trail(p,aspect,k,u_phase,ice,copper);
    }
    float visible=clarity*exp(-0.451*air);
    c+=visible*(dots*1.913*stars+tracks);
    c+=u_pal[0]*0.317+vec3(0.00079,0.00061,0.0019);
    float l=luma709(c);
    float knee=0.173+0.873*smoothstep(0.197,1.143,l);
    return c*inversesqrt(1.0+pow(l/knee,2.0));
  }
`;
