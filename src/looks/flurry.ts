// SPDX-License-Identifier: Apache-2.0
import { WAX } from './candle.js';
import { LOCATION } from './location.js';
import { glsl } from './shared.js';

// Resolve a few metres of air at several focal distances. Flakes fall
// at their own speed through wind shear. Stagger replacement of the
// columns so short loops need neither fast snow nor a repeated grid.
const SNOW = glsl`
  float flake(vec2 p,float k,float z,float driftX,float softness,float aa,float clock) {
    float pitch=(0.043+0.193*z*z)*(1.179-0.319*u_complexity);
    float rows=1.27*pitch;
    float descent=(0.069+0.209*z)*(0.93+0.177*sin(k*14.71+u_seed.w));
    float seconds=u_loopSec*u_speed/max(1.0,u_wind);
    float base=u_seed.w+1.354*k;
    float angle=base+TAU*clock;
    float span=min(1.0,seconds*0.1);
    float wind=driftX*(0.129+0.129*z+0.163*cos(7.17*k));
    // A short exposure samples a smaller gust around the same initial
    // streamline. Apply the same weighting to its derivative below.
    vec2 startAngle=vec2(base+2.43*p.y,2.0*base-3.39*p.y);
    vec2 windAngle=vec2(angle+2.43*p.y,2.0*angle-3.39*p.y);
    vec2 initial=sin(startAngle);
    vec2 sway=initial+span*(sin(windAngle)-initial);
    float gust=driftX*(0.033+0.079*z)*(sway.x+0.41*sway.y);
    float x=(p.x-wind*p.y-gust)/pitch+3.09*k+u_seed.z;
    float lane=floor(x);
    vec2 column=vec2(lane,k)+u_seed.yw;
    // Track a finite column of airborne snow into and out of
    // focus. Hide its reset on both sides of the wrap. Measure the
    // fall from the same initial position at every playback speed.
    vec2 start=hash22(column+vec2(7.19,31.37));
    float position=clock+start.x;
    float age=fract(position);
    // A new set of flakes enters at the hidden end of each column.
    // Cycle the identities only after a complete export.
    float columnIndex=mod(floor(position),max(1.0,u_wind));
    float visible=smoothstep(0.013,0.149,min(age,1.0-age));
    float y=(p.y-descent*seconds*(age-start.x))/rows+start.y*19.73;
    vec2 cell=vec2(lane,floor(y))+u_seed.xz+vec2(7.39,12.63)*k+vec2(19.73,32.49)*columnIndex;
    vec2 seed=hash22(cell);
    vec2 jitter=hash22(cell.yx+u_seed.zw);
    vec2 d=fract(vec2(x,y))-0.5-0.397*(jitter-0.5);
    // Tumble with the falling flake, independent of the clip length.
    float spin=TAU*(seed.y+(0.106+0.219*seed.x)*seconds*(age-start.x));
    d+=vec2(0.069*cos(spin),0.046*sin(spin));
    if(max(abs(d.x),abs(d.y))>0.22||seed.x<0.149)return 0.0;
    float size=(0.00083+0.0034*z)*(0.31+0.831*seed.y+0.371*seed.x);
    float plane=abs(1.79*z-0.73);
    float focus=softness*(0.009+0.0089*z*z)*plane*plane;
    float blur2=focus*focus+0.41*aa*aa;
    float radius=sqrt(size*size+blur2);
    float openness=0.763+0.237*cos(2.0*spin);
    float shutter=0.0097*descent;
    vec2 delta=d*vec2(pitch,rows);
    // Undo the shear over a flake's own small footprint. The shutter
    // stretches a travelling speck, not the circle of confusion.
    vec2 origin=cos(startAngle);
    vec2 change=origin+span*(cos(windAngle)-origin);
    float crosswind=wind+driftX*(0.033+0.079*z)*(2.43*change.x-1.3899*change.y);
    float motion=sqrt(radius*radius+shutter*shutter);
    delta.x+=delta.y*crosswind*radius*radius/(motion*motion);
    float r=length(delta/vec2(radius,motion));
    float body=spot(delta/vec2(radius*openness,motion));
    float disc=1.0-smoothstep(0.439,1.19,r);
    float transmission=size*size/(motion*radius);
    float flux=mix(body,disc,smoothstep(0.41,1.61,focus/size));
    float trim=1.0-smoothstep(0.147,0.217,max(abs(d.x),abs(d.y)));
    return 1.13*visible*flux*sqrt(transmission)*openness*trim*(0.183+0.937*seed.y);
  }

  vec2 flurry(vec2 p,float breeze,float softness,float aa,float clock) {
    vec2 snow=vec2(0.0);
    for(int j=0;j<11;j++){
      float k=float(j);
      float z=(k+0.449)/10.91;
      float ice=flake(p,k,z,breeze,softness,aa,clock)*(0.37+0.96*z);
      if(j<5)snow.x+=ice;
      else snow.y+=ice;
    }
    return snow;
  }
`;

export const SNOW_DRIFT_SOURCE = LOCATION + SNOW + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect)*1.003;
    vec2 edge=0.5*vec2(aspect/gate,1.0)/aperture;
    vec2 q=filmGate(fn,aperture,clamp(vec2(0.702,0.479),edge,1.0-edge));
    float aa=filmPixel()/aperture;
    vec2 p=metres(q);
    vec3 film=landscapeAt(q,941.0*aa);
    float tree=smoothstep(0.649,0.847,q.x)*(1.0-smoothstep(0.063,0.177,film.g));
    float mist=airAt(p*vec2(2.43,4.1),2.1*u_p.x);
    float driftAir=airAt(p*vec2(4.7,7.3)+0.479*mist,3.71*u_p.x);
    float chill=0.41*mist+0.34*driftAir;
    vec3 blue=mix(vec3(0.313,0.447,0.773),gel(u_pal[1]),0.269);
    vec3 frost=mix(vec3(0.697,0.847,1.0),gel(u_pal[3]),0.143);
    vec3 light=mix(blue,frost,smoothstep(0.23,0.913,1.0-q.y));
    vec3 c=skylight(film,0.263)*(0.321+0.131*u_p.z);
    c*=vec3(0.891,0.946,1.073)*exp2(0.371*chill);
    c+=light*(0.014+0.021*exp2(1.189*chill))*(1.0-tree);
    float glow=spot((q-vec2(0.044,0.076))*vec2(2.41,4.93));
    c+=vec3(0.89,0.496,0.356)*glow*0.097*exp2(mist);
    vec2 snow=flurry(p,u_p.x,u_p.y,aa,cycle());
    float fall=0.47*snow.x*(1.0-0.961*tree)+snow.y;
    float sun=u_p.z*(0.541+0.134*glow)*exp2(0.739*chill);
    c+=frost*sun*fall;
    return c*(0.833+0.147*smoothstep(0.27,0.61,length(fn-0.5)));
  }
`;

export const WINTER_LANTERN = WAX + SNOW + glsl`
  float inside(vec2 p,vec2 mid,vec2 halfSize,float aa){
    vec2 d=abs(p-mid)-halfSize;
    return 1.0-smoothstep(-aa,aa,max(d.x,d.y));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float t=TAU*drift();
    float span=0.63+0.841*u_p.z;
    float narrow=1.0-smoothstep(0.589,1.177,aspect);
    float scale=(1.017+0.087*(0.57-u_p.z))*(1.0-0.321*narrow);
    float x=mix(0.639,0.842,smoothstep(0.563,1.749,aspect));
    x+=0.059*smoothstep(1.881,3.79,aspect);
    x=min(x,1.0-0.279*scale/aspect);
    const vec2 tip=vec2(1404,595);
    const vec2 well=vec2(1406,613);
    vec2 p=camera(fn,vec2(x,mix(0.368,0.224,narrow)),tip,scale);
    float aa=detailFootprint(scale);
    float soft=1.0+1.67*u_p.y;
    vec3 cold=mix(gel(u_pal[1]),vec3(0.297,0.511,0.947),0.831);
    vec3 plate=roomAt(p,plateFootprint(scale),cold,LAMPS_LEFT);
    // On a vertical canvas reserve the sky over the lantern for type.
    // A distant bank of warm window light falls away into the night.
    if(p.y<107.0){
      vec2 far=vec2((p.x-942.0)*0.363,198.0+0.39*(p.y+471.0));
      float night=1.0-smoothstep(-67.0,107.0,p.y);
      vec3 backdrop=negativeAt(far,14.73)*(0.077+0.118*bell((p.y+176.0)/203.0));
      plate=mix(plate,backdrop,night*narrow);
    }
    if(p.x>1577.0) {
      float fade=smoothstep(1577.0,1749.0,p.x)*(1.0-smoothstep(0.0,161.0,p.y));
      plate=mix(plate,cold*0.0043,fade);
    }
    vec3 c=roomLight(plate,0.213);
    float glass=inside(p,vec2(1398,585),vec2(122,187),aa+1.3);
    float jar=inside(p,vec2(1395,609),vec2(161,233),aa+3.9);
    float cap=inside(p,vec2(1395,309),vec2(131,78),aa+17.6);
    float rim=max(0.0,jar-glass);
    vec2 v=p-tip;
    vec3 warm=mix(vec3(1.0,0.454,0.127),fireLight(),0.37);
    float depth=spot((v+vec2(0,43))/vec2(136,179));
    // Sheltered under the cap, the flame also responds to the slower
    // pressure change over the whole shot, across successive gusts.
    float draft=sin(TAU*u_phase+u_seed.x);
    Burn b=combustion(1.39,0.369+0.271*u_complexity+0.093*draft);
    float radiance=(0.319+1.079*u_p.w)*b.heat;
    float amber=smoothstep(0.009,0.121,plate.r-0.83*plate.g);
    float yard=bell((p.x-174.0)/361.0);
    float lamplight=0.163+0.049*sin(2.0*t+u_seed.w+0.539*draft);
    c*=0.873+yard*amber*span*(0.437+lamplight);
    c+=cold*(0.006+0.007*bell((p.y-467.0)/179.0))*(1.0-jar);
    // Light transmitted through beeswax is warmest at the shoulder.
    float wax=inside(p,vec2(1404,693),vec2(76,88),aa+4.7)*amber;
    float melt=spot((v-vec2(1.391*b.lean,13))/vec2(72,44));
    float waxLight=0.183*bell((v.y-19.0)/87.0)+0.731*melt;
    float metal=0.847*smoothstep(0.001,0.056,plate.r)*amber*rim;
    float chin=bell((p.y-394.0)/12.0);
    c+=warm*(wax*waxLight+metal*(0.079+0.137*chin))*radiance;
    float scatterGlass=smoothstep(0.006,0.037,luma709(plate));
    float mirror=spot((p-vec2(1508,561.0+3.1*b.rise))/vec2(8,43));
    float halo=0.034*glass+(0.183*mirror+0.167*scatterGlass)*glass;
    c+=warm*halo*depth*radiance;
    // A long, cool shadow survives underneath the foot. Its edge
    // catches diffuse light scattered from within the snow.
    float spill=spot((p-vec2(1157,849))/vec2(329.0*span,69));
    float outside=smoothstep(0.019,0.141,plate.b);
    c+=warm*outside*(1.0-jar)*spill*0.137*radiance;
    float height=70.0+17.0*u_p.w;
    float wick=1.0-smoothstep(0.001,0.013,plate.r);
    vec3 fire=plume(p,tip,well,height,b,aa+soft,wick);
    fire+=scatter(p,tip,height*(1.0+0.231*u_p.y),b,1.41+u_p.w);
    c+=fire*(0.411+0.831*u_p.w);
    // Far flakes vanish behind the lamp. Near flakes briefly pick
    // up warm light from the burner as they cross the glass.
    vec2 snow=flurry((p-vec2(937,321))/941.0,0.917,0.61+1.13*u_p.y,aa/941.0,drift());
    float behind=1.0-max(jar,cap);
    float ice=0.581*behind*snow.x+snow.y;
    vec3 frost=mix(vec3(0.669,0.777,1.0),warm,smoothstep(0.01,0.871,depth));
    c+=frost*ice*(0.067+0.607*u_p.x)*(0.39+depth*radiance+0.169*yard);
    return c;
  }
`;
