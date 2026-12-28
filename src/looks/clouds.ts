// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

const ABOVE = WIND_LOCATION + glsl`
  const float horizon=0.322;
  float skyFraction(){ return 0.312-0.508*(u_p.x+0.1); }
  float crop(float aspect){
    float top=skyFraction();
    return max(coverage(aspect),max(top/horizon,(1.0-top)/(1.0-horizon)));
  }
  vec2 flightGate(vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float scale=crop(aspect);
    float halfWidth=aspect/(scale*gate)*0.5;
    vec2 axis=vec2(max(halfWidth,0.299),horizon+(0.5-skyFraction())/scale);
    return filmGate(fn,scale,axis);
  }
`;

export const CLOUD_BANKS = ABOVE + glsl`
  // An oblique view across a stratocumulus deck. Intersect the eye ray
  // with successive levels in world space. A single wind then carries the
  // nearby vapour past the camera faster than the distant, lower mist.
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=flightGate(fn);
    vec2 p=metres(q-vec2(0.5,horizon));
    float tuft=windAt(p*vec2(1.79,6.69),0.93);
    float wisps=windAt(p*vec2(3.69,13.13)+vec2(-0.319,0.896)*tuft,1.63);
    float downhill=p.y+0.067*tuft+0.014*wisps;
    float cover=0.0, glow=0.0;
    float level=smoothstep(-0.014,0.203,downhill);
    if(level>0.001){
      vec2 dir=vec2(p.x,1.851)/max(0.091,downhill);
      vec2 towardSun=vec2(-0.873,0.437);
      float resolution=opticalPixel()/crop(u_resolution.x/u_resolution.y);
      float visibility=1.0;
      for(int i=0;i<7;i++){
        float z=(float(i)+0.5)/7.0;
        float h=0.126+0.568*z;
        vec2 st=dir*h*1.587;
        float wind=1.293-0.671*z;
        float swell=windAt(st,wind);
        float curl=windAt(st*2.613+vec2(0.31,0.417)*swell+0.471*z,wind*2.37);
        float fringe=windAt(5.369*st+0.47*curl+0.36*swell,wind*5.17);
        float footprint=length(dir)*resolution*47.9;
        float detail=0.146*fringe*(1.0-smoothstep(0.19,0.85,footprint));
        float windward=windAt(st+towardSun*0.139,wind);
        float depth=0.638*swell+0.316*curl+detail;
        float elevation=0.399-1.573*u_p.y*depth-0.18*wisps;
        float density=smoothstep(-0.067,0.17,z-elevation)*exp(-3.24*z);
        float light=exp(-2.23*max(0.0,z-0.571+0.847*windward));
        float scatter=1.0-exp(-density*(1.476+0.813*u_p.w));
        glow+=visibility*scatter*light*(0.75+0.33*curl);
        visibility*=1.0-scatter;
      }
      cover=1.0-visibility;
    }
    float cloud=0.29*tuft+0.38*wisps+0.219*windAt(p*vec2(10.1,23.9),2.63);
    return clamp(vec3(level*cover,level*glow,0.5+0.41*cloud),0.0,1.0);
  }
`;

export const CLOUD_SEA = ABOVE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 q=flightGate(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float aa=filmPixel()/crop(aspect);
    vec2 p=metres(q-vec2(0.5,horizon));
    vec3 photo=landscapeAt(q,941.0*aa);
    vec3 air=texture(u_lightField,fn).rgb;
    vec3 navy=mix(vec3(0.179,0.308,0.571),gel(u_pal[1]),0.197);
    vec3 pink=mix(vec3(1.0,0.337,0.291),gel(u_pal[2]),0.119);
    vec3 sunset=mix(vec3(1.0,0.547,0.246),gel(u_pal[3]),0.134);
    float west=exp(-3.093*max(q.x-0.031,0.0));
    float vapor=air.z-0.5;
    float scatter=air.g;
    float cover=air.r;
    float sundown=exp(-9.1*abs(p.y));
    float sky=1.0-smoothstep(-0.002,0.031,p.y);
    float rim=smoothstep(0.017,0.16,photo.r-photo.b*0.61);
    float towers=0.81*smoothstep(0.581,0.963,q.x)+0.39*west;
    // Only flying spray and veil cross the tall, shadowed towers.
    // Wind shadows play over the finer cloud faces, preserving texture.
    vec3 ambient=skylight(photo,0.256);
    float intensity=exp2(2.19*vapor*(1.0-0.47*towers)+0.689*scatter-1.186*cover);
    vec3 c=ambient*intensity*vec3(0.717,0.748,1.031);
    c*=mix(vec3(1.0),vec3(0.814+0.48*u_p.z,0.774+0.259*u_p.z,0.989),rim);
    float mist=(1.0-0.78*towers)*(0.083+0.121*u_p.w);
    vec3 airLight=mix(navy*0.037,pink*0.163,west*0.61);
    c=mix(c,airLight,cover*mist);
    c+=airLight*scatter*u_p.w*(0.541+0.379*west);
    c+=navy*0.0113*exp2(1.37*vapor)*smoothstep(0.031,0.67,p.y);
    vec3 soft=landscapeAt(q,14.9+aa*941.0);
    float lip=max(0.0,photo.r-0.917*soft.r);
    c+=pink*lip*(0.367+0.913*intensity)*u_p.z;
    c+=sunset*west*rim*(0.11+0.144*sundown)*(0.47+0.649*u_p.z)*intensity;
    c+=pink*sky*sundown*0.078*west*intensity;
    float head=sky*smoothstep(0.716,0.937,fn.y);
    float exposure=0.157+0.418*head+0.126*west*west;
    c*=0.916+0.278*u_p.w;
    return c/(1.0+luma709(c)/exposure);
  }
`;

const PARISH = WIND_LOCATION + glsl`
  const vec2 daybreak=vec2(0.128,0.196);
  const vec2 steeple=vec2(0.181,0.471);
  // At extreme widths keep the church, the shaft of low light and
  // the fog together. A vertical crop places the spire near the left.
  float framing(float aspect){
    float move=abs(u_p.x+0.22);
    return max(1.052+move*0.871,1.007*coverage(aspect));
  }
  vec2 churchGate(vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=framing(aspect);
    vec2 radius=vec2(aspect/gate,1.0)*0.5/zoom;
    // Pitch less as the screen gets wider. Above 4:1 bring the
    // belfry back into the frame as the sky drops out of the shot.
    float move=(u_p.x+0.22)*min(0.488,0.51/zoom);
    vec2 axis=steeple+vec2(0.276*radius.x,0.031+move);
    axis.y-=0.059*smoothstep(1.37,2.13,zoom)*(1.0-smoothstep(2.13,3.0,zoom));
    return filmGate(fn,zoom,clamp(axis,radius,1.0-radius));
  }
`;

export const DAWN_BANKS = PARISH + glsl`
  vec3 renderLook(vec2 uv, vec2 fn){
    vec2 q=churchGate(fn);
    vec2 p=metres(q-daybreak);
    float t=TAU*cycle();
    float distance=length(p);
    // Trace rays back through the first row of trees silhouetted
    // against the sun. The farther ridge filters the valley light.
    float film=941.0*filmPixel()/framing(u_resolution.x/u_resolution.y);
    float aperture=0.0;
    vec2 breeze=orbit(t+0.71*u_seed.x);
    float bearing=atan(p.x,max(0.003,p.y));
    vec2 dir=vec2(sin(bearing),cos(bearing));
    for(int i=0;i<12;i++){
      float ratio=(float(i)+0.5)/12.0;
      float radius=0.006+0.029*ratio;
      vec2 samplePoint=daybreak+radius*dir/vec2(gate,1.0);
      vec3 tree=landscapeAt(samplePoint,film+2.31*ratio);
      float opening=smoothstep(0.074,0.671,tree.r);
      aperture+=opening*(1.0-ratio*0.471);
    }
    float gap=brush(vec2(6.47*bearing,u_seed.w)+0.24*breeze);
    float leaf=brush(vec2(19.61*bearing,u_seed.x)+0.49*breeze);
    float sun=exp(-3.27*distance)*smoothstep(-0.061,0.211,p.y);
    float shaft=sun*(0.279+0.17*aperture)*exp2(1.27*gap+0.767*leaf);
    float fog=0.0;
    float fill=0.0;
    // Air drains along the wooded folds of three successively closer
    // ridges. A high tuft can billow out over the neighbouring pocket.
    for(int i=0;i<3;i++){
      float k=float(i);
      float dist=1.0-0.29*k;
      float level=0.094+0.076*k;
      float edge=0.036*sin(p.x*(8.17-2.11*k)+2.34*k)+0.034*p.x;
      vec2 parcel=vec2(p.x*4.79,(p.y-level-edge)*19.49)*dist;
      float flow=1.37+0.61*k;
      float cloud=windAt(parcel+3.49*k,flow);
      float eddy=windAt(parcel*2.69+vec2(-0.76,0.63)*cloud+8.37*k,flow*2.24);
      float height=p.y-level-edge+0.047*cloud+0.019*eddy;
      float envelope=bell(height*(19.97-1.93*k));
      float density=cloud+0.49*eddy+0.127;
      float air=1.0-exp(-max(0.0,density+0.049)*2.371*u_p.y*envelope);
      fog+=air*(1.0-fog);
      fill+=envelope*(0.097+0.27*cloud+0.11*eddy);
    }
    return clamp(vec3(fog,0.5+fill,shaft),0.0,1.0);
  }
`;

export const DAWN = PARISH + glsl`
  vec3 renderLook(vec2 uv, vec2 fn){
    vec2 q=churchGate(fn);
    vec2 p=metres(q-daybreak);
    float aspect=u_resolution.x/u_resolution.y;
    float aa=filmPixel()/framing(aspect);
    vec3 photo=landscapeAt(q,941.0*aa);
    vec3 air=texture(u_lightField,fn).rgb;
    float fog=air.r;
    float fill=air.g-0.5;
    float d=length(p);
    float dawn=exp(-3.81*d);
    float gust=windAt(p*vec2(2.74,6.73),1.03);
    float sun=exp2(1.41*gust-0.63*fog);
    vec3 gold=mix(vec3(1.0,0.548,0.163),gel(u_pal[3]),0.091);
    vec3 blue=mix(vec3(0.247,0.441,0.792),gel(u_pal[1]),0.213);
    vec3 bronze=mix(vec3(1.0,0.347,0.112),gel(u_pal[2]),0.114);
    // Cool, nearly black needles and the roof occlude warm valley air.
    // A broader footprint estimates the local veil behind these edges.
    float dark=smoothstep(0.006,0.047,0.61*photo.r+0.39*photo.b);
    float valley=smoothstep(0.171,0.292,q.y)*(1.0-smoothstep(0.476,0.611,q.y));
    float ridge=1.0-smoothstep(0.419,0.777,q.x);
    float silhouette=1.0-smoothstep(0.013,0.063,photo.g);
    float chapel=spot(metres(q-steeple-vec2(0.013,0.122))*vec2(9.7,9.49));
    float warm=smoothstep(0.013,0.496,photo.r-photo.b*0.737);
    float sky=smoothstep(0.107,0.37,photo.b+0.26*photo.r)
       *(1.0-smoothstep(0.15,0.28,q.y));
    float veil=valley*dark*(1.0-0.96*chapel);
    float back=0.217+0.783*ridge;
    float light=(0.213+u_p.w*0.967)*sun;
    vec3 c=skylight(photo,0.21)*vec3(0.831,0.937,1.104);
    c*=0.72+0.18*gust+0.14*fill;
    c*=1.0+warm*0.476*light;
    float exposure=0.193+0.093*ridge+0.44*sky;
    c+=blue*photo.b*(0.16+0.41*silhouette);
    vec3 mist=mix(blue*0.214,gold*0.547*light,smoothstep(0.097,0.62,dawn));
    c=mix(c,mist,0.729*fog*veil*back);
    c+=gold*(air.b*0.429+0.138*dawn)*veil*(0.46+0.71*fog)*u_p.z*light;
    c+=bronze*back*dawn*(0.074*fog+0.034*fill)*dark;
    c+=gold*light*dawn*0.39*sky;
    // Early sunlight on the white belfry, with branches in front.
    float clapboard=smoothstep(0.036,0.143,photo.b)*chapel;
    vec2 finial=metres(q-vec2(0.181,0.458));
    float spire=spot(finial*vec2(31.0,21.93));
    c*=1.0-0.77*spire*(1.0-smoothstep(0.024,0.094,photo.r));
    c+=clapboard*(0.071+0.107*light)*gold;
    c+=gold*light*0.099*dawn*dark;
    float wide=smoothstep(1.96,3.7,aspect);
    float head=smoothstep(0.641,0.941,fn.y);
    float space=0.126+0.531*head+0.177*ridge*ridge;
    float cap=mix(0.317,0.161,wide);
    exposure=min(exposure,space+0.092*sky);
    exposure=mix(exposure,min(cap,exposure),max(wide,1.0-smoothstep(0.773,1.413,aspect)));
    float glow=spot(p*vec2(16.1,49.71));
    return c/(1.0+luma709(c)/exposure)+gold*glow*light*0.437*dark;
  }
`;
