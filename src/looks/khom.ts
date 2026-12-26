// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { glsl } from './shared.js';

// Lift a thin cap of paper from a wire hoop. An oblique line of sight
// intercepts the front wall above the burner, the far wall through the
// mouth. Both sides are irradiated by the flame inside that envelope.
export const LANTERN_DRIFT = LOCATION + glsl`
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
    float heat=1.0+0.108*cos(seed*3.71)+0.079*sin(11.0*t+seed)+0.041*sin(23.0*t-seed);
    vec2 mouth=p+vec2(0.0,0.391*across);
    vec2 flare=mouth-vec2(0.013*sin(5.0*t+seed),0.093);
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
    float halfTurn=0.27*sin(t+seed)+0.679*cos(seed)+0.11*age;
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
    vec2 wick=vec2(0.037*sin(4.0*t+seed),0.117*heat);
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
    float wire=bell((mouth.y-0.31*p.x)/(aa+0.006))+bell((mouth.y+0.19*p.x)/(aa+0.006));
    float edgeShade=bell((p.x+0.13*hoop)/(0.917*hoop));
    float pooling=smoothstep(-hoop*rise,hoop*rise,mouth.y);
    vec3 chamber=mix(ember,fire,0.21)*(0.069+0.539*pooling*edgeShade)*heat;
    chamber*=exp2(0.477*paper);
    chamber*=1.0-0.711*wire*0.006/(aa+0.006);
    float rim=bell(aperture/(0.0059+aa))*0.0067/(0.0067+aa);
    shell=mix(shell,chamber,open);
    shell*=1.0-0.697*rim;
    float y=mouth.y/(0.201*heat);
    float draft=0.029*sin(6.0*t+seed)+0.017*cos(13.0*t-seed);
    float tongue=mouth.x-(draft+0.039*sin(6.7*y+t*3.0+seed))*clamp(y,0.0,1.0);
    tongue-=0.0087*sin(23.0*t+5.0*y+seed);
    float height=0.173*heat;
    float taper=clamp(mouth.y/height,0.0,1.0);
    float flicker=sin(19.0*t+11.71*taper+seed);
    float radius=(0.041+0.012*flicker)*(1.0-taper*taper);
    float cone=max(abs(tongue)-radius,max(-0.004-mouth.y,mouth.y-height));
    float flame=1.0-smoothstep(-1.31*aa-0.013,1.31*aa+0.013,cone);
    // Hide the far part of the wick behind the rim at shallow angles.
    float show=1.0-smoothstep(-0.011-aa,0.007+aa,aperture);
    float fuel=max(abs(mouth.x)-0.053,abs(mouth.y+0.019+mouth.x*0.173)-0.013);
    float occult=(1.0-smoothstep(-aa,aa,fuel))*(1.0-smoothstep(0.006,0.049,aa));
    shell*=1.0-0.891*occult;
    shell+=fire*0.979*spot(vec2(tongue,mouth.y-0.049)*vec2(8.31,9.9))*heat;
    vec3 hotCore=mix(fire,vec3(1.0),0.53*(1.0-taper));
    shell+=hotCore*6.73*flame*show*0.039/(0.039+aa)*heat;
    float spill=spot((mouth-vec2(0,0.049))*vec2(8.7,5.03));
    shell+=fire*spill*0.074;
    vec3 c=mix(bg,shell,body*opacity);
    return c+glow*opacity;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float clock=cycle();
    float t=TAU*clock;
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
    float mist=airAt(metres(q)*vec2(3.281,9.731),1.937);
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
      grid.x-=u_p.w*(0.196+0.117*k)*sin(t+3.431*k+2.161*p.y)/spacing;
      grid.y-=period*(clock+0.39*(u_p.x-0.2)*sin(t+1.39*k));
      grid.y+=hash12(vec2(floor(grid.x),k+u_seed.z));
      vec2 cell=floor(grid);
      vec2 h=hash22(vec2(cell.x,mod(cell.y,period))+u_seed.yw+5.6*k);
      vec2 d=fract(grid)-0.5-0.529*(h-0.5);
      float clusters=brush(p*vec2(3.11,4.81)+0.31*orbit(t)+u_seed.xy);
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
        float heat=0.77+0.271*h.x+0.113*sin(t*11.0+31.7*h.x);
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
      float age=fract(clock*2.0+h.x+0.717*k);
      float x=0.17+0.715*step(0.5,h.y)+0.081*sin(k*7.67+u_seed.w);
      x+=0.43*(h.x-0.5)-0.073*age;
      float sway=0.181*sin(t*2.0+7.71*k+u_seed.z)+0.147*sin(3.0*t+h.y*3.1);
      float size=(0.023+0.063*h.y*h.y)*u_p.y*fit;
      float y=(age-0.5)*(1.31+0.57*u_p.x);
      vec2 delta=p-vec2((x-0.5)*aspect+u_p.w*sway,y);
      if(dot(delta,delta)>3.81*size*size||horizon<=0.0)continue;
      float roll=0.19*sin(1.419*k+t+u_seed.z);
      vec2 local=turn(roll)*delta/size;
      c=lantern(c,local,0.361+0.49*age,age,t,k*6.37+u_seed.x,aa/size,0.024,horizon,ember,fire);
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
      float age=fract(clock+obj.y+0.037*sin(seed));
      float visible=smoothstep(0.0,0.063,age)*(1.0-smoothstep(0.941,1.0,age));
      float size=obj.z*u_p.y*fit*(1.07-0.23*age);
      float y=(age-0.51)*(1.33+1.436*(u_p.x-0.09)+0.49*obj.z);
      float wind=u_p.w*(0.71*sin(t+seed)+0.27*cos(2.0*t+seed))*fit;
      vec2 delta=p-vec2(obj.x*aspect+wind+0.219*age*obj.z,y);
      if(dot(delta,delta)>3.8*size*size)continue;
      float roll=0.197*sin(t+seed)+0.91*u_p.w*cos(t*2.0+seed)+0.039*sin(3.0*t);
      vec2 local=turn(roll)*delta/size;
      float blur=j<3?0.036:0.0047;
      float angle=0.391+0.437*age+0.079*sin(3.0*t+seed);
      vec3 shade=mix(paper,ember,0.57+0.37*cos(seed*7.37));
      c=lantern(c,local,angle,age,t,seed,aa/size,blur,visible,shade,fire);
    }
    return c;
  }
`;
