// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { LIGHT_MOTION } from './light-motion.js';
import { FALLING_SNOW } from './snow-layer.js';
import { glsl } from './shared.js';

// Each view has its own mip border. Keep the distant slope sharp
// where the west ridge meets the churchyard on a panoramic screen.
export const FIRST_SNOW = LOCATION + LIGHT_MOTION + FALLING_SNOW + glsl`
  vec3 churchyard(vec2 pos,float px) {
    float guard=clamp(1.7*px,1.5,47.0);
    vec2 size=vec2(2048,1684);
    vec2 q=clamp(pos,vec2(0.0),vec2(1672,941)-guard);
    vec3 mainView=landscapeAt(q/size,px);
    if(pos.x<273.0){
      // Match the measured slopes of the two banks before blending.
      float rise=0.027*clamp(pos.x,0.0,273.0);
      vec2 west=vec2(1850,16)+pos*vec2(0.693,0.776)+vec2(0.0,rise);
      west.y+=960.0;
      west.y=max(960.0+guard,west.y);
      vec3 spruce=landscapeAt(west/size,px*0.776);
      spruce*=mix(vec3(0.709,0.727,0.69),vec3(0.901,0.877,0.821),smoothstep(197.0,611.0,pos.y));
      float blend=smoothstep(1.0,263.0,pos.x);
      // A short transition keeps individual crowns intact in the middle distance.
      float trees=smoothstep(389.0,521.0,pos.y)*(1.0-smoothstep(711.0,783.0,pos.y));
      float edge=143.0+47.0*hazePatch(pos*0.017);
      mainView=mix(spruce,mainView,mix(blend,smoothstep(edge-33.0,edge+33.0,pos.x),trees));
    }
    if(pos.y<81.0) {
      // A portrait includes cloud cover above the tip of the steeple.
      vec2 sky=vec2(0.79*pos.x,1061.0+0.611*pos.y);
      vec3 cloud=landscapeAt(sky/size,px*0.79);
      mainView=mix(cloud*vec3(0.791,0.699,0.673),mainView,smoothstep(-7.0,81.0,pos.y));
    }
    return mainView;
  }
  // The measured roof, gable and spire separate the nearest flakes
  // from those falling behind the meetinghouse.
  float roofMask(vec2 pos,float aa){
    float x=pos.x;
    float roof=max(428.0-0.181*(x-1117.0),max(429.0-1.213*(x-1117.0),389.0+1.531*(x-1394.0)));
    float eaves=max(roof-pos.y,max(1016.0-x,x-1471.0));
    float spire=max(137.0-pos.y,abs(x-1361.0)-0.109*(pos.y-137.0));
    float bellTower=max(316.0-pos.y,abs(x-1363.0)-33.0);
    float wall=max(pos.y-709.0,min(eaves,min(spire,bellTower)));
    return 1.0-smoothstep(-aa,aa,wall);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.61,1.43,aspect);
    float high=0.97+0.163*tall;
    float height=941.0*min(4.57/aspect,max(0.853,min(high,gate/aspect)));
    vec2 field=height*vec2(aspect,1.0);
    vec2 corner=vec2(min(1672.0-field.x,1251.0-0.5*field.x),min(941.0-height,0.131*(941.0-height)));
    corner.y+=0.057*(941.0-height)*tall;
    vec2 pos=corner+vec2(fn.x,1.0-fn.y)*field;
    float px=filmPixel()*height;
    vec2 p=pos/941.0;
    vec3 plate=churchyard(pos,px);
    float t=lightPhase(),travel=lightTravel(1.173);
    float draft=swingAt(0.931,t,travel);
    float sway=swingAt(2.833,t,travel);
    float turnOfWind=0.291+1.291*u_p.z;
    float wind=airAt(p*vec2(2.571,5.931),turnOfWind*1.631);
    float gust=airAt(p*vec2(4.39,9.71)+0.17*wind,turnOfWind*2.417);
    float veil=0.531*wind+0.317*gust;
    float church=roofMask(pos,3.17+px);
    float pine=smoothstep(1.503,1.711,p.x)*(1.0-smoothstep(0.039,0.113,plate.b));
    float solid=max(church,pine);
    vec3 sky=mix(gel(u_pal[1]),gel(u_pal[2]),smoothstep(0.17,0.591,p.y));
    vec3 warmth=mix(gel(u_pal[3]),vec3(1,0.493,0.191),0.41);
    vec3 frost=mix(vec3(0.543,0.673,1.0),sky,0.231);
    float sunset=spot((p-vec2(1.039+0.223*sway,0.373))*vec2(1.71,6.39));
    float glow=u_p.w;
    float wash=1.0-smoothstep(0.39,0.831,p.y);
    vec3 c=skylight(plate,0.427+0.211*wash)*(0.237+0.147*glow);
    c*=1.0+0.263*(sky-luma709(sky))*(1.0-0.831*solid);
    float valley=1.0-smoothstep(0.571,0.813,p.y);
    c*=exp2((0.319+0.617*valley)*veil*(1.0-0.839*solid));
    c+=frost*(1.0-solid)*bell((p.y-0.603)*7.93)*0.009*exp2(1.337*veil);
    c+=warmth*sunset*0.073*(1.0-solid)*glow*exp2(wind);
    float windows=church*smoothstep(0.103,0.531,plate.r-plate.b);
    float lit=(0.41+1.731*glow)*(0.93+0.091*draft+0.037*sway);
    c+=plate*windows*lit;
    for(int i=0;i<4;i++){
      vec2 pane=pos-vec2(1078.0+53.7*float(i),613.0-2.71*float(i));
      c+=warmth*lit*(0.039*spot(pane/vec2(23,71))+0.067*spot(pane/vec2(13,37)));
      vec2 pool=pane-vec2(-31.0,113.0+2.71*float(i));
      c+=warmth*lit*0.019*spot(pool/vec2(39,23))*smoothstep(704.0,727.0,pos.y);
    }
    float level=0.211+0.733*glow;
    float clock=cycle();
    float focus=0.37+1.471*u_p.y;
    vec2 optics=vec2(1.713-0.771*u_p.x,0.873+0.267*u_p.x);
    vec2 screen=snowGate(fn);
    float fall=0.0;
    for(int i=0;i<12;i++){
      float k=float(i),z=(k+0.417)/11.97;
      float mask=i<5?1.0-0.973*solid:1.0;
      float altitude=smoothstep(-0.113,0.397,p.y)*(1.0-z);
      mask*=(0.631+0.369*altitude+0.23*z)*exp2(0.193*gust);
      float reach=0.84-0.08*smoothstep(0.0,1.2,p.x)+0.55*z*z;
      mask*=1.0-smoothstep(reach-0.037,reach+0.031,p.y);
      float flux=flake(screen,k,z,turnOfWind,focus,filmPixel(),clock,optics);
      fall+=mask*flux*(0.323+0.617*z);
    }
    float beam=spot((p-vec2(1.217,0.717))*vec2(3.393,7.39));
    vec3 ice=mix(frost,warmth,beam*0.317+0.119*sunset);
    float light=0.491+0.337*sunset+0.713*beam+0.327*smoothstep(0.013,0.117,luma709(c));
    vec3 snow=fall*ice*(0.573+0.591*u_p.x)*level*light*exp2(0.417*veil);
    c+=snow;
    // Keep the lit glass and the closest flakes bright against the dusk.
    float stop=0.117+windows*0.739+0.231*smoothstep(0.01,0.573,peak3(snow));
    float y=luma709(c)/stop;
    c*=inversesqrt(1.0+y*y)*(1.0+0.051*y);
    return c;
  }
`;
