// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION } from './light-motion.js';

// Rows of independently flown fixtures over a polished black deck.
// Each has a diffusion sleeve around a slim emitter. Light under
// the sleeve falls through the haze and returns from the floor.
export const LIGHT_BARS = RADIANCE + LIGHT_MOTION + glsl`
  float lampLine(float d,float width,float blur) {
    float w=length(vec2(width,blur));
    return width/w*bell(d/w);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=min(1.19,lightTravel(1.071));
    float aspect=u_outputRes.x/u_outputRes.y;
    float lens=clamp(pow(aspect/1.777,0.379),0.671,1.931);
    vec2 p=(fn-0.5)*vec2(aspect/lens,1.0);
    float px=opticalPixel();
    float pitch=u_p.x/(0.79+0.613*u_complexity);
    float glow=u_p.z;
    vec3 mist=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(vec3(3.391,2.241,0.917),mist));
    float sway=swingAt(u_seed.z+0.471,phase,travel);
    float cue=swingAt(u_seed.w+1.271,phase,travel);
    float bank=swingAt(u_seed.y-0.731,2.0*phase,travel);
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]),key=gel(u_pal[3]);
    float ambient=bell((p.x-0.39*sway)*1.73);
    float height=p.y+0.239;
    float shine=1.0-smoothstep(-0.047,0.051,height);
    float tilt=sin(3.17*p.x+cue);
    float top=0.5+p.y;
    vec3 c=blue*(0.002+0.019*air*glow);
    c+=air*(blue*(0.021+0.084*ambient)*top*top+pink*(0.081+0.059*tilt)*bell(6.3*height))*glow;
    c*=1.0-0.69*shine;
    vec2 finish=p*vec2(1.0,4.19)+u_seed.xz;
    float grain=grainField(finish,73.9)+0.47*grainField(finish,139.1);
    float wet=brush(finish*17.91)+0.793*grain;
    float hot=0.0;
    for(int i=0;i<3;i++){
      float z=float(i);
      bool rear=i==0;
      bool low=i==2;
      float spacing=pitch*(rear?0.57:low?1.09:1.0);
      float pan=0.019*(z-1.0)*sway+0.023*cue;
      float pivot=low?-0.319:rear?-0.173:-0.221;
      float deck=p.y-pivot;
      float join=low?0.004:0.043;
      float mirror=1.0-smoothstep(-join-px,join+px,deck);
      float y=pivot+abs(deck);
      float along=min(1.0,4.371*abs(deck));
      float drift=mirror*wet*(0.003+0.013*along);
      float q=(p.x-pan+drift)*(1.0-0.033*p.y)/spacing+u_seed.x+0.397*z;
      float channel=floor(q);
      float x=(fract(q)-0.5)*spacing;
      vec2 h=hash22(vec2(channel+u_seed.y,z+u_seed.w));
      float stepAngle=0.717*channel+0.991*z+0.371*u_seed.w;
      float fall=swingAt(stepAngle,phase,travel);
      float follow=swingAt(3.733*h.y+0.291*channel+z,phase*2.0,travel);
      float beat=swingAt(1.53*h.x+stepAngle-1.67,phase,travel);
      float motion=0.083*fall+0.043*follow;
      float lengthY=0.147+0.079*beat+0.019*follow;
      float spacingY=(rear?0.131:0.219)+0.217*(h.x-0.5)+motion-pivot;
      float tip=pivot+(low?lengthY:length(vec2(spacingY,0.073)));
      float sourceY=low?tip-y:y-tip;
      float end=-sourceY;
      float nearHalf=spacing*u_p.y*(rear?0.151:low?0.169:0.209);
      float halo=rear?0.0097:low?0.00081:0.00037;
      float soft=halo+mirror*(0.0031+0.023*along);
      float blur=length(vec2(0.921*px/lens,soft));
      float endBlur=length(vec2(0.911*px,0.67*soft));
      float dimmer=0.061+0.939*smoothstep(-0.981,1.07,beat+0.227*bank);
      float peak=bell((sourceY-0.073+0.053*beat)*(low?21.71:9.713));
      float cap=clamp(x/max(nearHalf,soft),-1.6,1.6);
      float tipDepth=end+min(0.0023,0.49*nearHalf)*cap*cap;
      float fade=1.0-smoothstep(-0.0027-endBlur,0.0007+endBlur,tipDepth);
      float edge=1.0-smoothstep(0.311,0.497,abs(x)/spacing);
      float tube=lampLine(x,nearHalf,blur)*fade;
      float body=lampLine(x,nearHalf*1.43,blur);
      float core=lampLine(x+nearHalf*0.237,nearHalf*0.331,blur)*fade;
      float sidewall=lampLine(abs(x)-0.91*nearHalf,0.00117,blur)*fade;
      float strength=(rear?0.419:low?0.897:1.0)*dimmer;
      float hue=0.39+0.157*z+0.471*sin(0.531*channel+0.617*bank+z);
      vec3 gelled=mix(blue,pink,smoothstep(0.07,1.0,hue));
      float chord=length(vec2(x,0.293*max(0.0,end)));
      float shaft=bell(chord/(0.227*spacing+0.019))*(0.171+0.821*peak);
      float bloom=lampLine(chord,0.037+nearHalf,blur);
      float rayWidth=nearHalf*2.131+0.061*max(0.0,end);
      float beam=lampLine(x,rayWidth,blur)*exp(-max(0.0,end)*12.39);
      float density=shaft*0.137+0.117*bloom+0.417*beam;
      vec3 fog=gelled*strength*glow*air*density;
      vec3 fixture=gelled*(0.211*body*fade+1.07*tube);
      float hotTip=lampLine(tipDepth+0.0029,0.0027,endBlur)*tube;
      fixture+=key*(1.137*core+0.293*sidewall)+0.39*gelled*hotTip;
      fixture*=0.211+1.671*peak;
      float gleam=exp2(1.53*wet-2.297-2.97*along);
      float reflectance=mix(1.0,gleam,mirror);
      c*=1.0-0.751*body*fade*(1.0-mirror);
      c+=edge*reflectance*(fog+strength*fixture);
      if(low) {
        float contact=lampLine(deck,0.00179,px)*lampLine(x,0.031,blur);
        c+=gelled*edge*strength*(0.41*contact+0.143*bell(deck*34.71)*body);
      }
      hot=max(hot,reflectance*strength*edge*(core*peak+0.397*tube));
    }
    float ceiling=0.141+0.637*smoothstep(0.109,0.661,hot);
    float level=max(luma709(c),0.251*peak3(c))/ceiling;
    return u_pal[0]*0.179+c*inversesqrt(1.0+level*level);
  }
`;
