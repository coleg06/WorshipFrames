// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { glsl } from './shared.js';

export const CAMPFIRE_SOURCE = LOCATION + glsl`
  float grate(float x){
    float heel=bell((x-0.436)*4.76);
    return 0.693+0.111*heel-0.173*smoothstep(0.637,0.913,x);
  }
  // A chip breaks off, rises in a column of hot air, then cools.
  // Each flight has a new origin, mass and launch angle. Cell IDs
  // repeat on a whole number of flights, while the draught continues.
  vec2 cinder(vec2 p,float k,float z,float clock,float wind,float aa) {
    float lane=0.293+0.109*z;
    float x=p.x/lane+u_seed.y+3.371*k;
    vec2 id=vec2(floor(x),k)+u_seed.xz;
    float spin=TAU*clock+u_seed.z+1.247*k;
    float elapsed=u_speed*u_loopSec/max(1.0,u_wind);
    float flights=max(1.0,floor(elapsed*(0.317+0.349*hash12(id))+0.5));
    float tick=flights*clock+hash12(id+93.47);
    vec2 chip=id+vec2(11.71,3.19)*mod(floor(tick),flights);
    vec2 seed=hash22(chip+u_seed.wz);
    vec2 impact=hash22(chip.yx-u_seed.yx);
    float age=fract(tick);
    float depth=abs(z-0.39);
    float fuel=0.71+0.39*seed.x;
    float launch=0.5+0.413*(impact.x-0.5);
    float origin=(p.x+(launch-fract(x))*lane)/gate;
    float lift=grate(origin)+0.061*(impact.y-0.5);
    float hot=(0.087+0.82*seed.y*seed.y)*u_p.x;
    float y=lift-hot*(1.83-0.83*age)*age;
    float curl=TAU*age+3.473*impact.y;
    float eddy=sin(curl+0.37*sin(spin))+0.319*sin(2.0*curl+spin);
    float offset=age*((impact.x-0.5)*0.211+0.069*wind)+0.031*eddy;
    vec2 d=vec2((fract(x)-launch-offset)*lane,p.y-y);
    float speed=hot*(1.83-1.66*age);
    float slope=lane*(0.197*cos(curl)+0.117*cos(2.0*curl+spin));
    d.x+=d.y*clamp(slope/max(0.119,speed),-0.617,0.617);
    if(abs(d.x)>0.047||abs(d.y)>0.079)return vec2(0);
    float size=0.0014+0.00181*seed.x;
    float blur=0.049*depth*depth*u_p.y;
    float width=sqrt(0.31*aa*aa+size*size+blur*blur);
    float lengthY=width+0.0119*speed;
    float ratio=size/sqrt(width*lengthY);
    float r=length(d/vec2(width,lengthY));
    float pin=exp(-r*r)+0.219*(1.0-smoothstep(0.47,1.13,r));
    float bloom=spot(d/(2.717*width+0.0031));
    float envelope=smoothstep(0.0,0.061,age)*(1.0-smoothstep(0.247,0.981,age));
    envelope*=1.0-smoothstep(0.391,0.497,abs(fract(x)-0.5));
    envelope*=1.0-smoothstep(0.027,0.046,abs(d.x));
    float tumble=0.79+0.19*cos(5.0*curl+spin);
    float energy=fuel*envelope*tumble*(0.391+1.076*impact.y);
    return vec2(pin*ratio,bloom*0.119*ratio)*energy;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect)*1.007;
    vec2 halfView=0.5*vec2(aspect/gate,1.0)/aperture;
    vec2 axis=clamp(vec2(0.726,0.551),halfView,1.0-halfView);
    vec2 q=filmGate(fn,aperture,axis);
    vec2 p=metres(q);
    float aa=filmPixel()/aperture;
    float clock=cycle();
    float t=TAU*clock;
    float eddy=airAt(p*vec2(3.11,1.83),1.47);
    float draught=airAt(p*vec2(4.716,2.87)+0.313*eddy,2.67);
    float fuel=airAt(p*vec2(6.91,5.743)+0.237*eddy,3.107)+0.397*draught;
    float distance=grate(q.x)-q.y;
    float wind=sin(t+u_seed.x)+0.23*sin(3.0*t+u_seed.z);
    vec3 film=landscapeAt(q,941.0*aa);
    vec3 base=skylight(film,0.131);
    float fire=smoothstep(0.017,0.43,film.r-0.83*film.g);
    float ash=smoothstep(0.002,0.031,film.g);
    float oxygen=exp2(1.691*fuel+0.357*sin(t*5.0+2.31*draught));
    float activity=u_p.z*(0.223+0.617*oxygen);
    vec3 orange=mix(vec3(1.0,0.207,0.013),gel(u_pal[2]),0.137);
    vec3 amber=mix(vec3(1.0,0.571,0.136),gel(u_pal[3]),0.087);
    vec3 firelight=mix(orange,amber,smoothstep(0.047,0.379,film.g));
    vec3 c=base*(0.637+fire*0.41*activity+0.14*ash*oxygen);
    c+=firelight*fire*pow(film.r,1.61)*0.447*activity;
    c+=orange*ash*0.109*activity;
    // Narrow smoke gathers in a rising column. Its edge is lit by
    // the same coal bed as the underside of the falling ash.
    float distanceToCoal=max(0.0,distance);
    vec2 gas=vec2(p.x+0.051*draught+0.079*wind*distanceToCoal,p.y);
    float mist=stream(gas*vec2(5.719,2.967)+u_seed.wy,vec2(1.17,-5.91),clock);
    float twist=stream(gas*vec2(11.1,5.39)+vec2(0.91,0.16)*mist,vec2(-0.71,-9.17),clock);
    float air=smoothstep(-0.029,0.257,distance);
    float smoke=air*exp2(1.47*mist+0.691*twist)*bell((p.x-1.41+0.261*eddy)*1.94);
    float spill=exp(-3.71*distanceToCoal)*exp2(0.491*fuel);
    vec3 night=mix(vec3(0.37,0.429,0.569),gel(u_pal[1]),0.149);
    c+=night*(0.014+0.027*smoke)*air;
    c+=orange*(0.019+0.017*smoke)*spill*air*u_p.z;
    vec2 sparks=vec2(0.0);
    for(int i=0;i<7;i++){
      float k=float(i);
      sparks+=cinder(p,k,(k+0.271)/6.7,clock,wind,aa);
    }
    vec3 glint=mix(orange,amber,0.419+0.531*smoothstep(0.083,0.91,sparks.x));
    c+=u_p.z*(glint*sparks.x+orange*sparks.y)*(0.417+0.937*u_complexity);
    return c;
  }
`;
