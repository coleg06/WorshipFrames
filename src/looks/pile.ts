// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';

// Heavy velvet is suspended by a row of gathers. The head stays put
// while each hanging strip catches a travelling draft at a different
// time. A napped material scatters most at grazing incidence.
export const PORTIERE = LOCATION + LIGHT_MOTION + LIGHT_THROW + glsl`
  struct Hem {
    float height;
    float yarn;
    float valley;
  };
  Hem drapeAt(vec2 p,float pitch,float t,float span) {
    float drop=0.693-p.y;
    float freedom=smoothstep(-0.16,1.371,drop);
    float wind=swingAt(1.57*p.x+2.717*p.y+0.277*u_seed.y,t,span);
    float eddy=swingAt(1.871*p.x-3.617*p.y+2.34,2.0*t,span);
    float billow=u_p.y*(wind+0.371*eddy);
    float sway=pitch*(0.23*billow*freedom+0.091*sin(2.71*p.y+u_seed.z));
    float x=p.x-sway;
    float gather=sin(3.491*x+1.46*p.y+0.71*u_seed.w);
    x-=0.079*freedom*gather;
    // A tie draws the right side under tension. Deep gathers near it
    // fan open beneath the pinch instead of moving as parallel rolls.
    float draw=smoothstep(-0.617,0.861,x)*bell(2.647*(p.y+0.319));
    x-=0.217*draw;
    // A narrow gathered flank and a broad, lit shoulder. Project a
    // pleat with its own local gathering, inverting the projection to
    // place the fibres on the cloth instead of the camera plane.
    float pinch=0.239+0.197*freedom+0.137*draw;
    float centre=TAU*x/pitch+0.537*drop*drop;
    float knot=0.921*sin(2.77*x+0.33*u_seed.x)+0.593*cos(6.72*x-2.61*p.y);
    knot+=0.19*sin(8.79*x+6.13*p.y+0.261*billow);
    float z=centre+knot;
    float a=z;
    for(int j=0;j<4;j++){
      a-=(a-0.5*pinch*sin(2.0*a)-z)/(1.0-pinch*cos(2.0*a));
    }
    float roll=sin(a);
    float neck=0.73*sin(5.19*x+0.731*drop)+0.273*cos(1.39*a+1.39*p.y);
    float spread=0.81+0.17*sin(3.41*x-0.89*drop)+0.19*freedom*billow;
    float split=sin(a*2.0+neck+0.76*freedom*eddy);
    float crease=0.251+0.241*sin(7.14*x+5.37*drop);
    float smaller=0.117*u_complexity*sin(a*3.0+4.193*drop+0.619*wind);
    float ripple=0.026*sin(a*5.413+3.11*gather+7.641*drop);
    smaller+=ripple*(0.319+0.941*draw);
    float shape=spread*(roll+split*crease+smaller);
    float valley=smoothstep(-1.33,0.783,shape);
    float sag=0.271*pitch*cos(3.61*x+3.11*drop+0.71*wind);
    float depth=pitch*(0.249*shape+0.094*neck)+sag;
    float thread=x+0.81*(a-z)*pitch/TAU;
    return Hem(depth,thread,valley);
  }
  float pileShade(vec2 p,vec3 sun,float height,float t,float pitch,float span) {
    float slope=sun.z/length(sun.xy);
    float high=-1.0;
    for(int j=1;j<=6;j++){
      float k=float(j),stepSize=pitch*k*(0.044+0.019*k);
      vec2 probe=p+normalize(sun.xy)*stepSize;
      float z=drapeAt(probe,pitch,t,span).height;
      high=max(high,(z-height)/stepSize);
    }
    return 1.0-0.86*smoothstep(slope-0.47,slope+0.73,high);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float ratio=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(ratio/gate,0.403),0.649,1.643);
    vec2 p=framePoint(fn)/scale;
    float pitch=u_p.x*(1.147-0.243*u_complexity);
    float t=lightPhase();
    float rate=lightThrow(1.051,1.49);
    float span=1.417*rate/(1.0+0.573*rate);
    float wind=swingAt(1.753,t,span);
    float draw=swingAt(0.313,t,span);
    Hem pleat=drapeAt(p,pitch,t,span);
    // Independent centred differences avoid a single normal being
    // shared by adjacent pixels at a grazing highlight. Carry the
    // fibre coordinates through the same samples to filter the nap.
    float px=filmPixel()/scale;
    vec2 e=vec2(max(0.000239,0.627*px),0.0);
    Hem east=drapeAt(p+e,pitch,t,span);
    Hem west=drapeAt(p-e,pitch,t,span);
    Hem north=drapeAt(p+e.yx,pitch,t,span);
    Hem south=drapeAt(p-e.yx,pitch,t,span);
    vec2 grad=vec2(east.height-west.height,north.height-south.height)*(0.5/e.x);
    vec2 acrossYarn=vec2(east.yarn-west.yarn,north.yarn-south.yarn)*(0.5/e.x);
    vec3 n=normalize(vec3(-grad,1));
    vec3 sun=normalize(vec3(-0.861+0.133*draw,0.31+0.163*wind,0.49));
    vec3 rim=normalize(vec3(0.937,-0.237,0.371));
    // Follow a coarse strip down as the folds sag and calculate the
    // changing pixel footprint in the two directions of the pile.
    float phase=1.763*pleat.yarn+0.13*u_seed.y+0.233*wind;
    vec2 st=vec2(pleat.yarn,-p.y+0.039*sin(phase));
    vec2 alongYarn=0.039*1.763*cos(phase)*acrossYarn-vec2(0.0,1.0);
    float spread=max(length(vec2(acrossYarn.x,alongYarn.x)),length(vec2(acrossYarn.y,alongYarn.y)));
    // Hold fibre size constant in both directions, reflecting the
    // selvedge outside the cloth on portrait and panoramic screens.
    vec2 pixels=vec2(textureSize(u_material,0));
    float density=pixels.y/1.117;
    vec2 q=0.5+(st+vec2(0.057,0.0))*density/pixels;
    float mip=log2(max(1.0,density*px*spread))+0.393*u_cameraSafe;
    q=1.0-abs(1.0-mod(q,vec2(2.0)));
    float coat=textureLod(u_material,q,max(mip,4.91)).g;
    float fleck=textureLod(u_material,q,mip).g;
    float nap=log2((0.013+fleck)/(0.013+coat));
    float lay=log2((0.021+coat)/0.079);
    float sky=0.119+0.871*pleat.valley;
    float shadow=pileShade(p,sun,pleat.height,t,pitch,span);
    float incidence=max(0.0,dot(n,sun));
    float second=max(0.0,dot(n,rim));
    float across=dot(n,vec3(0.991,0.137,0));
    float sheen=pow(1.0-n.z,1.61)*0.91+0.179*across*across;
    vec2 point=p-sun.xy*pleat.height/sun.z;
    float line=point.y+0.643*point.x-0.137*draw-0.057;
    float cut=smoothstep(-0.127,0.111,line);
    float spotLight=spot((p-vec2(0.329*draw-0.397,0.417+0.157*wind))*vec2(1.071,1.17));
    float glow=0.091+0.361*spotLight+(1.239*cut+0.561*bell(6.31*(line+0.261)))*spotLight;
    float through=0.051+0.713*spot((p-vec2(0.73,-0.319))*vec2(1.81,1.417));
    vec3 violet=gel(u_pal[1]),plum=gel(u_pal[2]),ivory=gel(u_pal[3]);
    vec3 dye=pow(mix(violet,plum,0.613),vec3(2.391));
    float direct=shadow*glow;
    float edge=second*through;
    vec3 dyeLight=dye*(incidence*direct+edge);
    float tips=sheen*(direct*smoothstep(-0.15,0.69,dot(n,sun))+edge);
    vec3 pearl=mix(plum,ivory,0.281+0.429*sheen);
    float fibre=exp2(0.267*nap+0.421*lay);
    float scatter=bell((dot(n,sun)-0.45)*2.417)*glow*shadow;
    vec3 c=violet*(0.006+0.031*sky);
    c+=u_p.z*fibre*(0.439*dyeLight+0.952*pearl*tips+0.217*plum*scatter)*sky;
    c=balanceGel(c,plum,fn);
    float y=luma709(c)/(0.149+0.17*sheen);
    return c*(1.0+0.08*y)*inversesqrt(1.0+y*y)+0.147*u_pal[0];
  }
`;
