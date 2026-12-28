// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

const SKYLIGHT = WIND_LOCATION + glsl`
  const vec2 opening=vec2(0.814,0.315);
  float elevation(){ return 0.218+0.855*u_p.x; }
  float lens(float aspect){
    // Cover the entire pitch range (0.560 to 0.945) at one focal
    // length. A varying crop makes the cloud bank breathe and moves
    // the sun sideways as the camera runs out of space on the right.
    return max(1.427,1.012*coverage(aspect));
  }
  vec2 compose(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=lens(aspect);
    float halfView=0.5*aspect/(gate*scale);
    float x=clamp(opening.x-0.769*halfView,halfView,1.0-halfView);
    return filmGate(fn,scale,vec2(x,opening.y+(elevation()-0.5)/scale));
  }
`;

export const GLORIA_CLOUDS = SKYLIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=compose(fn);
    vec2 p=metres(q-opening);
    float phase=TAU*cycle();
    vec2 flow=turn(-0.318)*p*vec2(2.46,3.74);
    float air=windAt(flow+u_seed.wy,1.61);
    float rift=windAt(flow*1.731+vec2(-0.72,0.361)*air,2.61);
    float eddy=windAt(flow*3.16+vec2(0.419*rift,-0.47*air),3.57);
    float depth=0.61*air+0.38*rift+0.21*eddy;
    // Fine front-lit tufts are smaller and move faster than the
    // body of vapour. They modulate the gaps as they pass the light.
    float rough=windAt(p*vec2(26.74,39.19)+vec2(eddy,depth),5.81);
    float thick=0.731+1.26*depth+0.23*rough;
    float cloud=1.0-exp(-max(0.0,thick)*u_p.z*6.43);
    float distance=length(p);
    vec2 ray=p/max(0.0001,distance);
    float aperture=0.41+5.361*u_p.w;
    float cosA=dot(ray,normalize(vec2(-0.761,0.632)));
    float cone=smoothstep(0.87-0.43*aperture,0.987,cosA);
    float shadow=0.0;
    if(cone>0.001){
      float angle=atan(-ray.x,ray.y);
      vec2 wind=orbit(phase+u_seed.z*0.14);
      float bearing=angle*u_p.y*0.671;
      float drift=brush(ray*1.79+wind+u_seed.xy);
      float front=brush(vec2(bearing*0.363,4.113)+0.949*wind+u_seed.yx);
      float line=brush(vec2(bearing+0.49*drift,8.712)+1.19*wind+u_seed.wz);
      float fine=brush(vec2(bearing*3.86,1.79)+1.317*wind+u_seed.zy);
      float cutoff=0.599*front+0.271*line+0.079*fine;
      // Integrate the broken edge around the gap. Sampling farther
      // along the near face gives a soft penumbra, never a hard star.
      float filterRadius=2.91+1.93*distance;
      for(int i=0;i<8;i++){
        float f=(float(i)+0.5)/8.0;
        vec2 v=opening+ray*vec2(1.0/gate,1.0)*(0.017+0.136*f);
        float warm=landscapeAt(v,filterRadius).r;
        shadow+=smoothstep(0.091,0.711,warm)*(1.0-0.617*f);
      }
      shadow=cone*(0.112+0.149*shadow)*(0.173+0.969*smoothstep(-0.239,0.631,cutoff));
    }
    return clamp(vec3(cloud,0.5+0.361*(depth+0.293*rough),shadow),0.0,1.0);
  }
`;

export const GLORIA = SKYLIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 q=compose(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float aa=filmPixel()/lens(aspect);
    vec3 plate=landscapeAt(q,941.0*aa);
    vec2 p=metres(q-opening);
    float d=length(p);
    vec3 cell=texture(u_lightField,fn).rgb;
    float air=cell.g-0.5;
    float drift=windAt(p*vec2(3.46,11.27)+0.61*air,2.316);
    float rift=smoothstep(0.041,0.397,plate.r-plate.b*0.643);
    vec3 cool=mix(vec3(0.183,0.287,0.433),gel(u_pal[1]),0.139);
    vec3 warm=mix(vec3(1.0,0.651,0.314),gel(u_pal[2]),0.164);
    vec3 ivory=mix(vec3(1.0,0.826,0.567),gel(u_pal[3]),0.124);
    float sunlight=exp2(-1.617*air-0.437*drift);
    float corona=exp(-4.717*d);
    float broad=bell(d*1.497);
    float volume=0.101+u_p.z*(1.21+0.63*drift);
    float foreground=cell.r*(0.361+0.451*broad);
    float mask=smoothstep(0.019,0.214,plate.r);
    vec3 c=skylight(plate,0.23)*mix(vec3(0.431,0.617,0.826),vec3(0.901,0.847,0.813),rift);
    c*=0.669+0.188*sunlight;
    vec3 vapour=mix(cool*0.084,warm*(0.073+0.309*corona),broad);
    c=mix(c,vapour,foreground*(0.719-0.47*rift));
    c+=warm*(0.064*broad+0.238*corona)*mask*(1.0-0.729*cell.r);
    // Scatter light along the shaft through blue rain and thin cloud.
    // The path fades out at the break and again near the camera.
    float lengthFactor=smoothstep(0.052,0.231,d)*exp(-2.44*d);
    float cloud=windAt(1.74*vec2(drift,air)+p*vec2(6.43,12.71),2.41);
    float shaft=exp2(1.613*cloud+0.511*drift-1.46*cell.r);
    lengthFactor*=shaft*(0.317+0.793*mask);
    float haze=(0.429+0.58*mask+0.141*drift)*lengthFactor;
    c+=mix(warm,ivory,0.48)*cell.b*haze*sunlight*volume*2.39;
    float side=smoothstep(0.741,0.989,fn.x);
    float top=smoothstep(0.718,0.943,fn.y);
    float crop=smoothstep(0.74,1.48,aspect)*(1.0-smoothstep(2.41,4.641,aspect));
    float limit=0.139+(0.037*side+0.413*top)*(0.07+0.93*crop);
    float glint=smoothstep(0.224,0.995,plate.r);
    c+=0.13*ivory*glint*plate.r;
    c/=1.0+luma709(c)/limit;
    // Concentrate the silver lining on the cloud lip where the
    // daylight actually clips through, leaving the intervening sky blue.
    float diffusion=landscapeAt(q,aa*941.0+4.317).g;
    float clip=smoothstep(0.431,0.903,mix(plate.g,diffusion,0.412));
    float white=clip*(0.91-0.393*cell.r)*(0.161+0.839*crop);
    c+=mix(ivory,vec3(1.0),0.39)*white*(0.343+0.171*sunlight);
    // Keep the sun just behind the billowing line. The fringe of
    // forward scatter is wide. Only a narrow gap lights up to white.
    float fringe=bell(d/0.081);
    float core=bell(d/0.0179);
    float transmission=(0.13+0.87*glint)*(1.0-0.41*cell.r);
    vec3 direct=ivory*(fringe*0.371+core*1.97);
    c+=direct*transmission*(0.096+0.904*crop);
    return c/(1.0+max(0.0,luma709(c)-0.317)*0.631);
  }
`;
