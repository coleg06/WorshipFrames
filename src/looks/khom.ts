// SPDX-License-Identifier: Apache-2.0
import { GUSTS } from './location.js';
import { glsl } from './shared.js';

// Lift a thin cap of paper from a wire hoop. An oblique line of sight
// intercepts the front wall above the burner, the far wall through the
// mouth. Both sides are irradiated by the flame inside that envelope.
export const LANTERN_DRIFT = GUSTS + glsl`
  // Time the flutter in seconds, independently of how long the lantern
  // takes to rise. Each component closes after a whole number of cycles.
  float flutter(float cycles,float seed) {
    float extra=max(0.0,u_speed-1.61);
    float speed=min(1.61,u_speed)+0.79*extra/(0.79+extra);
    float count=cycles*u_loopSec*speed/20.0;
    float angle=TAU*u_phase*max(1.0,floor(count+0.5));
    return windBend(sin(angle+seed),sin(seed),min(0.0,count-1.0));
  }
  // Complete flights pass above and below the view. A partial flight
  // rides a thermal close to the launch height instead. The residual
  // regulates lift over a drift, including between two whole flights.
  float ascent(float flights,float seed) {
    if (u_phase==0.0) return 0.0;
    float passes=floor(flights+0.5);
    // A hovering lantern moves just a little in the updraft. A
    // complete flight always rises, even on the slowest part of the
    // arc where its velocity is passes minus the residual.
    float residual=passes>0.0 ? flights-passes : 0.1*flights/(0.1+flights);
    float arc=sin(TAU*u_phase+seed)-sin(seed);
    return passes*u_phase+residual*arc/TAU;
  }
  float shellRadius(float z,float kind,float seed){
    float radius=mix(0.297,0.337,kind);
    radius+=mix(0.027,0.107,kind)*smoothstep(0.013,0.524,z);
    radius*=1.0-(0.041+0.083*kind)*smoothstep(0.647,1.039,z);
    return radius+0.005*sin(11.0*z+seed)+0.003*sin(32.93*z+seed);
  }
  vec3 lantern(vec3 bg,vec2 p,float angle,float age,float t,float seed,
               float pixel,float blur,float opacity,vec3 ember,vec3 fire){
    float radius2=dot(p,p);
    if(radius2>3.79||opacity<=0.0)return bg;
    float kind=0.5+0.47*cos(13.17*seed);
    float rise=sin(angle),across=cos(angle);
    float aa=0.681*pixel+blur;
    float heat=1.0+0.108*cos(seed*3.71)+0.079*flutter(11.0,seed)+0.041*flutter(23.0,-seed);
    vec2 mouth=p+vec2(0.0,0.391*across);
    vec2 flare=mouth-vec2(0.013*flutter(5.0,seed),0.093);
    float h=exp2(-dot(flare,flare)*11.37);
    float halo=0.157*u_p.z*h+0.057*u_p.z*exp2(-3.73*radius2);
    vec3 glow=halo*mix(ember,fire,0.34)*heat*(1.0-smoothstep(2.41,3.79,radius2));
    if(abs(p.x)>0.783||p.y>0.934||p.y< -0.871)return bg+opacity*glow;
    float hoop=shellRadius(0.0,kind,seed);
    float aperture=(length(mouth/vec2(1.0,rise))-hoop)*rise;
    float open=1.0-smoothstep(-aa,aa,aperture);
    // Project the expanding side wall. The second march corrects
    // the local height after intersecting the tapered section.
    float level=clamp(mouth.y/across,0.0,1.0);
    float r=hoop;
    float z=0.0;
    for(int i=0;i<3;i++){
      r=shellRadius(level,kind,seed);
      z=sqrt(max(0.0,r*r-p.x*p.x));
      level=clamp((mouth.y-z*rise)/across,0.0,1.0);
    }
    float halfTurn=0.27*windBend(sin(t+seed),sin(seed),gustChange())+0.679*cos(seed)+0.11*age;
    float theta=atan(p.x,max(z,0.0001))+halfTurn;
    float x=p.x/max(0.019,r);
    float hem=across+0.17*rise*z+0.023*sin(4.73*x+seed)+0.087*x*cos(seed)-0.047*x*x;
    float side=abs(p.x)-r*(1.0-0.071*smoothstep(0.67,1.0,level));
    vec2 fold=vec2(side,mouth.y-hem)+0.063;
    float contour=min(0.0,max(fold.x,fold.y))+length(max(vec2(0),fold))-0.063;
    contour=max(contour,-mouth.y);
    float body=1.0-smoothstep(-aa,aa,min(contour,aperture));
    if(body<=0.0)return bg+opacity*glow;
    float paper=0.0;
    float seam=0.0;
    if(aa<0.111){
      vec2 uv=vec2(theta,level)+vec2(seed,seed*1.361);
      float bulk=brush(uv*vec2(1.063,4.56));
      float crumple=brush(uv*vec2(5.13,12.61)+0.163*bulk);
      float fibre=brush(uv*vec2(12.31,36.7)+0.443*crumple);
      float detail=1.0-smoothstep(0.009,0.056,aa);
      // A paper crease catches light on one face of the fold and
      // shadows the other. Each one ends at the next large fold.
      vec2 pleat=vec2(theta*1.18,level*3.71)+0.049*crumple;
      float wrinkle=0.0;
      for(int j=0;j<3;j++){
        pleat=turn(1.029+0.57*kind)*pleat+vec2(0.31,seed);
        float dx=fract(pleat.x+0.063*bulk)-0.5;
        float tilt=0.49+0.63*cos(4.91*pleat.y+seed);
        float sharp=0.024+2.41*aa;
        wrinkle+=tilt*(0.83*bell((dx-0.041)/(sharp*1.39))-bell(dx/sharp))*0.031/sharp;
        pleat*=1.214;
      }
      paper=(0.49*bulk+0.47*crumple+0.29*fibre+1.493*wrinkle*detail)
            *(1.0-smoothstep(0.037,0.111,aa));
      float ribs=abs(fract(theta*0.69+0.5+0.016*bulk)-0.5);
      seam=bell(ribs/(0.019+1.91*aa))*0.019/(0.019+0.89*aa);
    }
    vec2 wick=vec2(0.037*flutter(4.0,seed),0.117*heat);
    vec3 light=vec3(p.x-wick.x,level-wick.y,z);
    float reach=max(0.031,dot(light,light));
    float incident=max(0.131,dot(light,vec3(p.x,0,z))/r)*inversesqrt(reach);
    float irradiance=heat*(0.013+0.067*incident/reach);
    float crimp=0.179*bell((level-0.523+0.067*x+0.011*paper)/(0.0079+aa));
    float thickness=(1.0-0.57*seam-crimp)*exp2(0.913*paper);
    vec3 shell=mix(ember,fire,0.23*smoothstep(0.11,0.961,irradiance))*irradiance*thickness;
    shell*=1.0-0.539*smoothstep(0.63,1.0,level);
    shell*=0.549+0.593*sqrt(max(0.0,1.0-x*x));
    float hot=bell((level-0.103)*6.31);
    shell+=fire*hot*0.084*heat;
    // Two lengths of wire span the hoop. Their projected crossing
    // angle closes up when the lantern is just above the horizon.
    float wire=bell((mouth.y-0.71*rise*p.x)/(aa+0.0037))+bell((mouth.y+0.89*rise*p.x)/(aa+0.0037));
    float edgeShade=bell((p.x+0.13*hoop)/(0.917*hoop));
    float pooling=smoothstep(-hoop*rise,hoop*rise,mouth.y);
    vec3 chamber=mix(ember,fire,0.21)*(0.043+0.479*pooling*edgeShade)*heat;
    chamber*=exp2(0.477*paper);
    chamber*=1.0-0.873*wire*0.0037/(aa+0.0037);
    float rim=bell(aperture/(0.0059+aa))*0.0067/(0.0067+aa);
    shell=mix(shell,chamber,open);
    shell*=1.0-0.697*rim;
    // A small fuel pad is suspended inside the wire hoop. Look
    // up through the opening into the flame. Integrate the luminous
    // path through hot soot, with cooler gas around the fuel.
    float height=0.231*across*heat;
    float y=(mouth.y+0.009)/height;
    float levelY=clamp(y,0.0,1.0);
    float breeze=0.026*flutter(6.0,seed)+0.018*flutter(13.0,-seed);
    float curl=0.013*flutter(8.0,seed+5.31*levelY);
    float tongue=mouth.x-levelY*((0.41+0.79*levelY)*breeze+curl);
    float edge=0.064*(1.0+0.093*flutter(19.0,seed+3.49*levelY));
    float radius=edge*sqrt(1.0-exp(-6.7*levelY))*pow(1.0-levelY,0.741);
    float wall=abs(tongue)-radius+height*max(-y,max(0.0,y-1.0));
    float blurEdge=aa+0.0054+0.0067*levelY;
    float bodyLight=1.0-smoothstep(-blurEdge,blurEdge,wall);
    float radial=abs(tongue)/max(0.003,radius+0.31*aa);
    float path=sqrt(max(0.0,1.0-radial*radial));
    float pocket=(1.0-smoothstep(0.013,0.47,levelY))*(1.0-smoothstep(0.13,0.84,radial));
    float ignition=smoothstep(-0.036,0.231,y)*(1.0-pocket);
    float core=path*(1.0-0.687*smoothstep(0.519,1.0,levelY));
    vec3 amber=mix(vec3(1.0,0.137,0.004),vec3(1.0,0.813,0.457),core);
    float show=1.0-smoothstep(-0.009-aa,0.006+aa,aperture);
    float fuel=max(abs(mouth.x)-0.051,abs(mouth.y+0.013+0.091*mouth.x)-0.011);
    float pad=(1.0-smoothstep(-aa,aa,fuel))*show*(1.0-smoothstep(0.011,0.053,aa));
    shell+=fire*0.531*spot(vec2(tongue,mouth.y-0.069)*vec2(9.63,8.97))*heat;
    shell*=1.0-0.86*pad;
    float power=heat*bodyLight*show*0.047/(0.047+aa);
    shell+=vec3(0.073,0.167,0.713)*bell((y-0.123)*8.31)*power*(1.0-path);
    shell+=amber*(0.313+3.21*core*core)*power*ignition;
    shell+=vec3(1.0,0.063,0.006)*0.31*pad*bell(21.1*mouth.x);
    vec3 c=mix(bg,shell,body*opacity);
    return c+glow*opacity;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float clock=cycle();
    float t=TAU*clock;
    // On very short takes no lamp has time to cross the frame. Let it
    // ride the draft around its opening height. Whole flights keep the
    // launch and disappearance off screen, including in a portrait crop.
    // Multiply before rounding so the 20 s half-speed preset hits
    // exactly half a flight even with approximate shader division.
    float flights=0.05*u_loopSec*u_speed;
    float motion=gustChange();
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(sqrt(aspect/gate),0.63,1.231);
    float aa=filmPixel();
    float aperture=coverage(aspect)*1.003;
    vec2 edge=0.5*vec2(aspect/gate,1.0)/aperture;
    vec2 q=filmGate(fn,aperture,clamp(vec2(0.616,0.716),edge,1.0-edge));
    vec2 p=framePoint(fn);
    vec3 plate=landscapeAt(q,941.0*aa/aperture);
    vec3 paper=mix(vec3(1.0,0.186,0.013),gel(u_pal[2]),0.09);
    vec3 ember=mix(vec3(1.0,0.217,0.008),gel(u_pal[3]),0.059);
    vec3 fire=vec3(1.0,0.537,0.081);
    vec3 dusk=skylight(plate,0.231);
    float mist=windAt(metres(q)*vec2(3.281,9.731),1.937);
    float glow=bell((q.y-0.747+0.061*mist)*6.31);
    float sky=smoothstep(0.016,0.077,plate.g);
    float ridge=smoothstep(0.025,0.039,plate.g);
    float horizon=mix(1.0,ridge,smoothstep(0.547,0.697,q.y));
    vec3 c=dusk*(0.296+0.086*mist)+0.00071*gel(u_pal[1]);
    c+=mix(vec3(0.421,0.211,0.573),ember,0.33)*glow*sky*0.021*exp2(mist);
    float slope=(fn.y-0.159);
    float path=fn.x+0.097*slope+0.037*sin(5.429*slope+u_seed.y);
    float launch=bell((path-0.847)/(0.153+0.057*fn.y));
    launch+=0.679*bell((path-0.157)/(0.097+0.119*fn.y));
    c+=ember*launch*glow*(0.031+0.025*mist)*horizon;

    // Far lights drift past one another at different projected speeds.
    // Derive an address modulo each flight, even for partially lit cells.
    for(int i=0;i<3;i++){
      float k=float(i);
      float spacing=(0.061+0.0471*k+0.0147*k*k)*fit;
      float period=7.0-k;
      vec2 grid=p/spacing+u_seed.yx+11.81*k;
      grid.x+=0.173*sin(3.391*p.y+k+u_seed.w);
      float crosswind=windBend(sin(t+3.431*k+2.161*p.y),sin(3.431*k+2.161*p.y),motion);
      grid.x-=u_p.w*(0.196+0.117*k)*crosswind/spacing;
      float lift=windBend(sin(t+1.39*k),sin(1.39*k),motion);
      float drift=ascent(flights,0.811*k);
      grid.y-=period*(drift+0.39*(u_p.x-0.2)*lift);
      grid.y+=hash12(vec2(floor(grid.x),k+u_seed.z));
      vec2 cell=floor(grid);
      vec2 h=hash22(vec2(cell.x,mod(cell.y,period))+u_seed.yw+5.6*k);
      vec2 d=fract(grid)-0.5-0.529*(h-0.5);
      float clusters=brush(p*vec2(3.11,4.81)+0.31*gustOrbit(t,0.0)+u_seed.xy);
      float tail=0.013+0.451*launch+0.11*u_complexity+0.339*clusters;
      float alive=smoothstep(0.993,1.253,h.x+tail);
      float light=alive*(1.0-smoothstep(0.171,0.231,length(d)));
      light*=smoothstep(0.0,0.097,fn.y)*horizon;
      if(light>0.0){
        // The lens resolves the whole lamp as a disc at this distance.
        // Integrate the edge over a pixel, conserving the light of
        // smaller lanterns without painting a bright point in each disc.
        float size=(0.033+0.0041*k+0.0017*k*k)*(0.79+0.63*h.y)*u_p.y;
        float pix=aa/spacing;
        float radius=sqrt(size*size+0.811*pix*pix);
        float feather=(0.409+0.211*h.x)*size+0.683*pix;
        float disc=1.0-smoothstep(radius-feather,radius+feather,length(d));
        float heat=0.77+0.271*h.x+0.113*flutter(11.0,31.7*h.x);
        float halo=spot(d/(1.39*radius));
        float power=(0.817*disc+0.281*halo)*size*size/(radius*radius);
        vec3 hue=mix(paper,fire,0.197+0.431*h.y*h.y);
        c+=hue*light*heat*power*(0.371+0.417*u_p.z);
      }
    }

    // Resolve the middle distance as complete objects. Their density
    // is a property of the launch site, never a per-pixel opacity mask.
    for(int i=0;i<17;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k,39.1)+u_seed.zw);
      // The middle distance crosses the view twice per ascent.
      // Use the same thermal as the nearer lamps on short loops.
      float age=fract(2.0*ascent(flights,3.67*k)+h.x+0.717*k);
      float fade=smoothstep(0.0,0.043,age)*(1.0-smoothstep(0.947,1.0,age));
      float x=0.17+0.715*step(0.5,h.y)+0.081*sin(k*7.67+u_seed.w);
      x+=0.43*(h.x-0.5)-0.073*age;
      float sway=0.181*sin(t*2.0+7.71*k+u_seed.z)+0.147*sin(3.0*t+h.y*3.1);
      float size=(0.023+0.063*h.y*h.y)*u_p.y*fit;
      float rest=0.181*sin(7.71*k+u_seed.z)+0.147*sin(h.y*3.1);
      sway=windBend(sway,rest,motion);
      float y=(age-0.5)*(1.31+0.57*u_p.x);
      vec2 delta=p-vec2((x-0.5)*aspect+u_p.w*sway,y);
      if(dot(delta,delta)>3.81*size*size||horizon<=0.0)continue;
      float roll=0.19*windBend(sin(1.419*k+t+u_seed.z),sin(1.419*k+u_seed.z),motion);
      vec2 local=turn(roll)*delta/size;
      c=lantern(c,local,0.361+0.49*age,age,t,k*6.37+u_seed.x,aa/size,0.024,horizon*fade,ember,fire);
    }

    // A lantern changes apparent size with distance, exposes more of
    // its hoop overhead and rolls when a gust catches the side wall.
    const vec3 lamps[7]=vec3[7](
      vec3(-0.17,0.716,0.051),vec3(0.137,0.29,0.041),
      vec3(-0.213,0.191,0.079),vec3(0.261,0.629,0.063),
      vec3(0.366,0.183,0.126),vec3(-0.347,0.479,0.141),
      vec3(0.286,0.953,0.197));
    for(int j=0;j<7;j++){
      vec3 obj=lamps[j];
      float seed=u_seed.z+3.42*float(j);
      float age=fract(ascent(flights,0.73*sin(seed))+obj.y+0.037*sin(seed));
      float visible=smoothstep(0.0,0.063,age)*(1.0-smoothstep(0.941,1.0,age));
      float size=obj.z*u_p.y*fit*(1.07-0.23*age);
      float y=(age-0.51)*(1.33+1.436*(u_p.x-0.09)+0.49*obj.z);
      float wind=u_p.w*(0.71*sin(t+seed)+0.27*cos(2.0*t+seed))*fit;
      wind=windBend(wind,u_p.w*(0.71*sin(seed)+0.27*cos(seed))*fit,motion);
      vec2 delta=p-vec2(obj.x*aspect+wind+0.219*age*obj.z,y);
      if(dot(delta,delta)>3.8*size*size)continue;
      float roll=0.197*sin(t+seed)+0.91*u_p.w*cos(t*2.0+seed)+0.039*sin(3.0*t);
      roll=windBend(roll,0.197*sin(seed)+0.91*u_p.w*cos(seed),motion);
      vec2 local=turn(roll)*delta/size;
      float blur=j<3?0.036:0.0047;
      float angle=0.391+0.437*age+0.079*windBend(sin(3.0*t+seed),sin(seed),motion);
      vec3 shade=mix(paper,ember,0.57+0.37*cos(seed*7.37));
      c=lantern(c,local,angle,age,t,seed,aa/size,blur,visible,shade,fire);
    }
    return c;
  }
`;
