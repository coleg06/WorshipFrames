// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARS, STAR_LAYER } from './cosmos.js';
import { TERRAIN } from './highlands.js';
import { LIGHT_RESPONSE } from './radiance.js';

export const CATHEDRAL_DAWN = STARS + LIGHT_RESPONSE + glsl`
  float lancet(vec2 p,float width,float point){
    return length(vec2(abs(p.x)+point,max(p.y,0.0)))-width-point;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float aa=0.72/u_resolution.y;
    float horizon=u_p.x-0.41;
    float fit=mix(0.52,1.0,smoothstep(0.52,1.35,u_resolution.x/u_resolution.y));
    vec2 q=vec2(p.x/fit,p.y-horizon);
    float reflection=max(-q.y,0.0);
    float floorLight=brush(vec2(4.21*p.x,166.0*q.y)+u_seed.zw);
    q.y=abs(q.y)+reflection*floorLight*0.27;
    vec3 indigo=gel(u_pal[1]),rose=gel(u_pal[2]),amber=gel(u_pal[3]);
    float cloud=stream(q*vec2(2.15,5.11)+u_seed.xy,vec2(1.21,0.11),u_phase*u_osc+0.26);
    vec2 ray=q-vec2(-0.073+0.042*sin(t+u_seed.y),0.071+0.017*cos(t));
    float d=length(ray);
    float glow=exp(-4.9*d/u_p.y);
    float a=atan(ray.y,ray.x+0.0001);
    float air=brush(vec2(12.7*cos(a),12.7*sin(a))+0.34*orbit(t)+u_seed.wz);
    float shafts=(0.61+0.51*air)*exp2(1.13*cloud);
    vec3 c=u_pal[0]+indigo*(0.029+0.23*bell((q.y-0.46)*5.21))*exp2(1.76*cloud);
    c+=rose*(0.085+0.29*bell(q.y*6.63))*exp2(0.93*cloud);
    c+=amber*(1.1*glow+0.14*shafts);
    // Clustered lancets against the dawn. Mullions thin with distance.
    float back=abs(q.x);
    float window=lancet(vec2(back-0.117,q.y-0.232),0.104,0.052+u_p.w);
    float bar=abs(fract(q.x*17.1)-0.5)-0.052;
    float seam=min(abs(window),min(abs(q.y-0.124),abs(q.y-0.249)));
    c*=mix(0.12+0.24*glow,1.0,smoothstep(-0.002,0.004,-window));
    float lead=1.0-smoothstep(-0.061,0.082,bar);
    c*=1.0-0.78*lead*(1.0-smoothstep(-aa,aa,window));
    c*=1.0-0.79*bell(seam/(aa+0.0028))*(1.0-smoothstep(0.0,0.021,window));
    c+=rose*0.24*glow*bell((q.x+0.32)*13.5);
    for(int i=0;i<4;i++){
      float k=float(i);
      float width=0.231*exp(k*0.41);
      vec2 aisle=q-vec2(0,0.221+0.051*k);
      float arch=lancet(aisle,width,width*u_p.w*2.27);
      float span=width*0.22;
      float offset=arch/span;
      float stone=1.0-smoothstep(0.49-aa/span,0.51+aa/span,abs(offset-0.5));
      float faces=0.31+0.69*cos(19.62*offset);
      float light=0.63+0.36*sin(3.1*q.y+1.2*k+0.44*cos(t));
      vec3 wall=indigo*0.039+rose*0.017;
      vec3 column=wall*(0.53+0.41*faces)+amber*(0.018+0.13*glow)*bell(offset*6.14);
      float edge=bell((arch-0.014*width)/(aa+0.0031*width));
      c=mix(c,column,stone);
      c+=amber*(0.016+0.16*light)*(0.62*edge+0.24*bell(offset*4.51));
      c+=rose*0.076*bell((offset-1.53)*1.92)*exp2(1.18*cloud);
    }
    c+=amber*(0.37+0.44*u_p.z)*glow*shafts;
    c+=amber*2.6*starburst(ray,0.36,0.21);
    c+=mix(amber,vec3(1),0.48)*0.87*bell(d*36.0);
    float planks=0.81+0.18*floorLight;
    float floorMix=1.0-smoothstep(-0.067,0.042,p.y-horizon-0.014*floorLight);
    vec3 stone=mix(c,vec3(luma709(c)),0.39)*planks*0.23;
    stone+=indigo*0.021+amber*0.061*bell((q.x+0.071)*9.2)*(0.73+0.42*floorLight);
    c=mix(c,stone,floorMix);
    c+=stars(p+0.071*orbit(t),17.4,3.91,t,0.37*u_complexity,0.57*u_p.z,amber);
    c*=0.77+0.32*smoothstep(0.11,0.49,abs(fn.y-0.5));
    return exposeLight(balanceGel(c,mix(indigo,rose,0.43),fn),fn);
  }
`;

export const LANTERN_DRIFT = STARS + LIGHT_RESPONSE + glsl`
  // View the paper envelope from below. Flame and skylight illuminate the
  // folded sides, while the cut-out mouth reveals the wire frame and wick.
  vec3 skyLantern(vec3 bg,vec2 p,vec3 paper,vec3 fire,float t,float seed,
                  float px,float blur,float light){
    float d=dot(p,p);
    if(d>4.0 || light<=0.0)return bg;
    float halo=0.88*u_p.z;
    vec2 s=p+vec2(0.0,0.34);
    float heat=0.94+0.075*sin(11.0*t+seed)+0.039*sin(23.0*t-seed);
    vec3 glow=paper*(0.089*exp(-2.95*d)+0.021*exp(-1.38*d));
    glow+=mix(paper,fire,0.51)*0.30*spot(s*2.53)*heat;
    glow*=halo*(1.0-smoothstep(2.7,4.0,d));
    if(d>0.71)return bg+light*glow;

    float aa=px+blur;
    float height=clamp(p.y+0.46,0.0,1.0);
    float bulge=0.267+0.096*smoothstep(-0.48,0.28,p.y);
    bulge+=0.021*sin(3.54*height)+0.007*sin(14.08*p.y+seed);
    float u=p.x/bulge;
    float x=abs(u);
    float crown=0.47-0.069*x*x;
    vec2 box=vec2(abs(p.x)-bulge,p.y-crown)+0.086;
    float sides=min(0.0,max(box.x,box.y))+length(max(vec2(0),box))-0.086;
    float skirt=max(sides,-0.433-p.y);
    float mouth=(length(vec2(p.x,3.26*(p.y+0.433)))-0.269)/3.26;
    float body=1.0-smoothstep(-aa,aa,min(skirt,mouth));
    if(body<=0.0)return bg+light*glow;
    float halfTurn=0.25*sin(t+seed)+0.49*cos(seed);
    float theta=asin(clamp(u,-1.0,1.0))+halfTurn;
    float ribs=abs(fract(theta*0.955+0.5)-0.5);
    float seam=bell(ribs/(0.023+2.1*aa))*0.024/(0.024+1.15*aa);
    float pleat=0.91+0.11*sin(10.0*theta+0.46*height)+0.042*sin(23.0*theta);
    float fiber=0.0;
    if(aa<0.077){
      vec2 uv=p+vec2(seed,1.67*seed);
      fiber=(0.34*brush(uv*vec2(25.0,9.0))+0.42*brush(uv*vec2(8.6,38.0))
           +0.20*brush(uv*75.1))*(1.0-smoothstep(0.008,0.077,aa));
    }
    float front=0.21+0.79*bell((u-0.16*sin(halfTurn))*1.05);
    float hot=bell((height-0.062)*2.97)*heat;
    vec3 shell=paper*(0.072+0.49*bell((height-0.27)*1.98));
    shell+=fire*(0.012+0.49*hot);
    shell*=front*(1.0-0.48*seam)*(pleat+0.32*fiber);
    float lip=bell((height-0.76-0.031*u*u)/(0.006+aa));
    shell*=1.0-0.22*lip*0.006/(0.006+aa);
    shell+=paper*0.057*bell(sides/(0.009+aa));

    // Rolled hoop, crossed support wires and a flame tapered by the draft.
    float inside=1.0-smoothstep(-aa,aa,mouth);
    vec3 amber=mix(paper,fire,0.50);
    vec3 interior=amber*(0.035+0.31*bell((p.x-0.042)*6.48))*heat;
    float wire=bell((s.y+0.11-0.11*p.x)/(aa+0.007))
              +bell((s.y+0.11+0.17*p.x)/(aa+0.006));
    interior*=1.0-0.51*wire*0.007/(aa+0.007);
    float rim=bell(mouth/(0.008+aa))*0.008/(0.008+aa);
    shell=mix(shell,interior,inside);
    shell*=1.0-0.79*rim;
    shell+=fire*0.63*bell((mouth-0.011)/(0.007+aa))*0.007/(aa+0.007);
    vec2 wick=p+vec2(0.0,0.46);
    float flame=wick.y/(0.14*heat);
    float draft=0.021*sin(3.0*t+seed)+0.011*cos(11.0*t-seed);
    float tip=wick.x-draft*clamp(flame,0.0,1.0)-0.006*sin(19.0*t+4.0*flame);
    float tongue=(length(vec2(tip*(1.0+0.86*max(0.0,flame)),0.52*(wick.y-0.055)))-0.036);
    float core=1.0-smoothstep(-aa,aa,tongue);
    shell+=fire*0.57*spot(vec2(tip,wick.y-0.043)*vec2(10.2,12.5))*heat;
    shell+=mix(fire,vec3(1),0.46)*2.49*core*0.044/(0.044+aa)*heat;
    float burner=length(vec2(p.x,2.9*(wick.y+0.018)))-0.056;
    shell*=0.15+0.85*smoothstep(-1.5*aa,1.5*aa,burner);
    return mix(bg,shell,body*light)+light*glow;
  }

  vec3 renderLook(vec2 uv,vec2 fn){
    float a=u_phase*u_osc;
    float t=TAU*a;
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float fit=clamp(sqrt(ar/1.74),0.55,1.13);
    float px=0.66*opticalPixel();
    vec3 dusk=gel(u_pal[1]),heat=gel(u_pal[2]),fire=gel(u_pal[3]);
    fire*=mix(vec3(1),fire,0.38);
    // Clear and neutral paper transmits more luminance than dyed tissue.
    float meter=1.0-0.66*smoothstep(0.34,0.94,luma709(mix(heat,fire,0.27)));
    heat*=meter;
    fire*=meter;
    dusk*=mix(1.0,meter,0.72);
    vec2 sky=p*vec2(2.55,5.78)+u_seed.zw;
    vec2 arc=orbit(t);
    float fog=0.67*brush(sky+0.41*arc);
    fog+=0.36*brush(2.17*sky+0.82*fog-0.27*arc.yx);
    fog+=0.23*brush(4.68*sky+0.95*fog+0.58*arc);
    float haze=bell((p.y+0.23+0.064*sin(3.4*p.x)+0.074*fog)*4.1);
    vec3 c=u_pal[0]+dusk*(0.011+0.082*haze)*exp2(2.31*fog);
    c+=heat*(0.015+0.15*haze)*bell((p.y+0.38)*3.57);
    c+=stars(p+0.005*arc,20.4,2.71,t,0.081+0.19*u_complexity,0.28,fire);
    // Dusk over the valley. Localise the launch light in the drifting fog.
    float subject=fn.x-0.5+0.043*sin(5.4*p.y+0.31*arc.x);
    float path=0.189+0.112*sin(3.94*p.y+0.46);
    float density=bell((subject-path)*10.7)+0.72*bell((subject+0.32-0.27*p.y)*12.0);
    c+=mix(heat,fire,0.26)*0.023*density*exp2(1.34*fog);
    float rock=brush(vec2(p.x*9.18,u_seed.x))+0.37*brush(vec2(p.x*38.0,u_seed.z));
    float ridge=-0.341+0.046*sin(4.38*p.x+u_seed.y)+0.029*rock;
    float layer=smoothstep(0.0,px+0.01,ridge-p.y);
    c=mix(c,u_pal[0]+dusk*(0.053+0.016*fog)+heat*0.036,layer);
    c+=mix(fire,heat,0.72)*0.14*bell((p.y+0.36)*11.2)*density*exp2(1.46*fog);
    // The village lights are behind the front ridges, in scattered groups.
    float valley=p.y+0.393+0.013*sin(11.4*p.x)-0.019*rock;
    if(abs(valley)<0.049){
      vec2 village=vec2(p.x,valley)*124.0;
      vec2 house=hash22(floor(village)+u_seed.wy);
      float live=smoothstep(0.61,0.94,house.x+0.47*density+0.14*rock);
      vec2 beacon=fract(village)-0.5-0.62*(house-0.5);
      float footprint=0.12+px*87.0;
      float pulse=bell(village.y*0.52)*spot(beacon/footprint)*0.12/footprint;
      c+=fire*(0.21+0.81*density)*live*pulse;
    }
    for(int k=0;k<2;k++){
      float i=float(k);
      float hill=-0.433-0.045*i+0.049*sin(5.7*p.x+u_seed.z+3.1*i)-0.022*rock;
      float earth=1.0-smoothstep(-px,px+0.003,p.y-hill);
      vec3 ground=u_pal[0]+dusk*(0.022-0.017*i)+heat*(0.012-0.011*i);
      c=mix(c,ground,earth);
    }
    c=exposeLight(c,fn);

    // Distant columns advance by one repeat. Let the trail boundaries
    // and dispersal over the valley vary continuously in world space.
    float mist=smoothstep(-0.412,-0.344,p.y);
    for(int i=0;i<3;i++){
      float k=float(i);
      float pitch=(0.026+0.042*k+0.013*k*k)*fit;
      float period=7.0-2.0*k;
      vec2 grid=p/pitch+u_seed.xy+11.91*k;
      grid.x+=0.13*sin(4.8*p.y+k);
      grid.x-=u_p.w*(0.16+0.22*k)*sin(t+3.42*k+2.16*p.y)/pitch;
      grid.y-=period*(a+0.32*(u_p.x-0.2)*sin(t+1.39*k));
      grid.y+=hash12(vec2(floor(grid.x),k+u_seed.z));
      vec2 cell=floor(grid);
      vec2 h=hash22(vec2(cell.x,mod(cell.y,period))+u_seed.yw+5.6*k);
      vec2 d=fract(grid)-0.5-0.54*(h-0.5);
      float tail=0.068+0.75*density+0.27*u_complexity;
      float alive=smoothstep(0.96,1.15,h.x+tail)*mist;
      float size=min(0.31,(0.096+0.043*k+0.032*k*k)*(0.55+0.64*h.y*h.y)*u_p.y);
      float glow=(1.0-smoothstep(0.181,0.228,length(d)))*alive;
      if(glow>0.0){
        vec2 local=turn(0.19*sin(t+h.y*7.6))*d/size;
        float aa=px/(size*pitch);
        vec3 paper=mix(heat,fire,0.14+0.35*h.y);
        if(i==2)c=skyLantern(c,local,paper,fire,t,h.y*31.4,aa,0.016,(0.43+0.36*h.y)*glow);
        else {
          float hot=spot((local+vec2(0.0,0.23))*vec2(4.54,3.91)/(1.0+aa));
          float light=spot(local*vec2(1.87,1.36));
          float flicker=0.84+0.16*cos(4.0*t+h.x*26.0);
          c+=(fire*hot*1.34/(1.0+aa*aa)+paper*(0.19+u_p.z*0.34)*light)*glow*flicker;
        }
      }
    }

    // Wrapped rise uses overscan. Every reset is outside the gate and
    // at zero weight, so the paper never reverses or pops across the cut.
    // Anchor, initial phase and projected height at the plane of focus.
    const vec3 lamps[7]=vec3[7](
      vec3(-0.17,0.76,0.095),vec3(0.166,0.13,0.115),
      vec3(-0.321,0.316,0.185),vec3(0.215,0.936,0.176),vec3(0.317,0.611,0.226),
      vec3(0.523,0.279,0.427),vec3(-0.516,0.803,0.39));
    for(int j=0;j<7;j++){
      vec3 lamp=lamps[j];
      float seed=u_seed.z+3.42*float(j);
      float age=fract(a+lamp.y+0.027*sin(seed));
      float visible=smoothstep(0.0,0.096,age)*(1.0-smoothstep(0.904,1.0,age));
      float size=lamp.z*u_p.y*fit*(1.02-0.14*(age-0.5));
      float y=(age-0.5)*(1.31+1.62*(u_p.x-0.09)+0.74*lamp.z);
      float wind=u_p.w*(0.84*sin(t+seed)+0.21*cos(2.0*t+seed))*fit;
      vec2 delta=p-vec2(lamp.x*ar+wind,y);
      if(dot(delta,delta)>4.0*size*size)continue;
      float roll=0.135*sin(2.0*t+seed)+0.87*u_p.w*cos(t+seed);
      vec2 local=turn(roll)*delta/size;
      float blur=j<2?0.014:(j<5?0.0:0.089);
      vec3 paper=mix(heat,fire,0.09+0.07*cos(seed));
      paper*=mix(vec3(1),paper,0.39);
      c=skyLantern(c,local,paper,fire,t,seed,px/size,blur,visible*(j<5?1.0:0.41));
    }
    return c;
  }
`;

export const STARLIT_ALPINE = TERRAIN + STAR_LAYER + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn);
    float aa=0.83/u_resolution.y;
    vec3 green=gel(u_pal[1]),violet=gel(u_pal[2]),ice=gel(u_pal[3]);
    float wind=brush(vec2(p.x*2.74+0.39*sin(t),0.54*cos(t))+u_seed.zw);
    float x=p.x+0.073*wind+0.049*sin(t+p.y*4.23)+0.39*p.x*p.y;
    float y=p.y-u_p.y+0.61+u_p.z*sin(3.7*x+1.21*sin(t+u_seed.w))+0.065*wind;
    float noise=brush(vec2(x*38.6,1.41+0.41*cos(t))+u_seed.xy);
    float beam=0.61+0.42*noise+0.18*brush(vec2(114.0*x,0.51*sin(t)));
    float glow=bell((y-0.07)*8.47)+0.45*bell((y-0.18)*3.94);
    float mist=billow(p*vec2(2.47,4.11)+u_seed.yx+0.28*orbit(t));
    vec3 c=u_pal[0]+violet*(0.016+0.067*bell((p.y+0.18)*4.93))*exp2(1.87*mist);
    c+=green*(0.019+0.34*beam*glow)*smoothstep(-0.06,0.083,y);
    c+=ice*0.19*bell((y+0.003)*24.31)*beam;
    c+=violet*0.12*bell((y-0.28)*7.13)*exp2(1.67*wind);
    vec2 sky=turn(0.037*sin(t))*(p+vec2(0,0.29));
    c+=stars(sky,25.2,0.81,t,0.74,0.65*u_p.w,ice);
    c+=stars(sky,9.2,1.76,t,0.56,1.03*u_p.w,ice);
    c+=ice*u_p.w*starburst(sky-vec2(-0.254*u_resolution.x/u_resolution.y,0.56),0.186,0.17);
    for(int i=0;i<4;i++){
      float k=float(i);
      float u=p.x+0.022*k*sin(t);
      float height=u_p.x*(1.01+1.38*ridge(u*2.68,k+0.45))-0.312-0.084*k;
      height+=0.17*abs(u)+0.069*abs(sin(u*3.6+1.76*k));
      float d=p.y-height;
      float mask=1.0-smoothstep(-aa,aa,d);
      float snow=brush(vec2((p.x+0.76*d)*33.61,p.y*5.2)+u_seed.zy);
      vec3 rock=violet*max(0.003,0.049+0.037*mist)+ice*0.063*bell(d*9.12);
      rock+=ice*0.25*smoothstep(-0.093,0.01,d+0.122*snow)*smoothstep(-0.23,0.16,height);
      if(i==3)mask=max(mask,forest(vec2(u,d),89.7,11.4,aa));
      c=mix(c,rock*exp(-1.07*k)+0.38*u_pal[0],mask);
    }
    return exposeLight(c,fn);
  }
`;
