// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

export const FIREFLIES = WIND_LOCATION + glsl`
  // Fly through the focal plane in a loose rising arc. Centres are
  // expressed in cells on four different planes, in camera space.
  vec3 swarm(vec2 p,float t,float aa,float k,float cover,vec3 reflected) {
    float pitch=0.113*exp2(0.791*k);
    vec2 lattice=p/pitch+u_seed.wx+k*6.378;
    vec2 base=floor(lattice);
    vec2 uv=fract(lattice);
    vec3 result=vec3(0);
    for(int i=0;i<4;i++){
      vec2 neighbour=vec2(i/2,i%2);
      vec2 id=base+neighbour;
      vec2 a=hash22(id+u_seed.xw+0.136*k);
      vec2 b=hash22(id.yx+u_seed.yz+1.312*k);
      vec2 c=hash22(id+u_seed.zx+11.796*k);
      float visible=smoothstep(0.398,0.698,b.x+0.391*u_complexity);
      if(visible<=0.0)continue;
      float yaw=TAU*c.x;
      float h=t*(1.0+floor(1.78*a.x))+yaw;
      float phase=h+0.489*sin(2.0*t+TAU*a.y);
      float breadth=0.12+0.272*u_p.y;
      vec3 flight=vec3(sin(phase),-0.641*cos(h+0.74*sin(phase)),sin(h+6.2*b.y));
      flight.xy+=0.219*vec2(cos(t*3.0+yaw),sin(t*3.0+7.3*a.x));
      flight.xy=turn(1.32*(b.y-0.5))*flight.xy;
      float focus=0.478+0.302*k+0.317*(c.y-0.5)+0.159*flight.z;
      vec2 pos=0.53*(a-0.5)+breadth*flight.xy;
      // Neighbours beyond the four nearest cells have no footprint.
      pos*=0.736/max(0.736,length(pos));
      vec2 d=uv-neighbour-pos;
      float radial=length(d);
      float cutoff=1.0-smoothstep(0.162,0.257,radial);
      if(cutoff<=0.0)continue;
      d*=pitch;
      vec2 center=p-d;
      float y=center.y-(0.111+0.059*k+0.164*(u_p.x-0.5)+0.099*sin(center.x*4.74+0.86*k));
      float crowd=bell(y*(6.37-1.34*k));
      // Short, asymmetric pale yellow flashes at irregular intervals.
      // Each insect has its own rhythm, independent of the flight cycle.
      float cadence=2.0+floor(c.y*4.987);
      float tick=t*cadence+6.283*b.y+1.53*sin(t+6.47*a.y)+0.617*sin(h+2.04*a.y);
      float wave=0.5+0.5*sin(tick+0.51*cos(tick));
      float emission=(0.009+0.991*pow(max(0.000001,wave),3.86))*(0.64+0.36*cos(h-0.31));
      float intensity=cutoff*crowd*visible*emission*(0.34+0.119*k);
      if(intensity<0.00029)continue;
      float radius=focus*(0.00091+0.00242*u_p.z)*(0.74+0.6*a.x);
      float lensBlur=(0.0089+0.00231*k+0.0121*b.y)*abs(focus-1.0);
      // Integrate over the aperture, with a tighter PSF for insects
      // close to focus. Hold the flux steady when the core is subpixel.
      float size=radius*radius;
      float filterWidth=aa*aa*0.53;
      float crisp=size+filterWidth;
      float disk=sqrt(crisp+lensBlur*lensBlur);
      vec2 lens=d*turn(atan(center.y,abs(center.x)<1e-6?1e-6:center.x));
      lens.x*=1.0+0.493*dot(center,center);
      float r=length(lens);
      float edge=sqrt(crisp)+0.41*lensBlur;
      float face=1.0-smoothstep(disk-edge,disk+edge,r);
      float rim=bell((r-disk+edge*0.87)/edge)*0.114;
      float body=(face+rim)*min(1.0,size/(disk*disk))*18.3;
      float sharp=exp(-lensBlur*lensBlur/crisp);
      // The lens has a six-bladed iris. Diffraction is visible only on
      // the hottest, in-focus points. Spread it out as focus falls off.
      float pupil=min(0.119*pitch,0.0039+2.31*disk);
      vec2 iris=turn(0.14)*lens;
      float star=0.0;
      for(int blade=0;blade<3;blade++){
        star+=bell(iris.x/(edge*0.441+0.183*r))*bell(iris.y/pupil);
        iris=turn(1.04719755)*iris;
      }
      float rays=0.318*star*pow(max(0.000001,u_p.w),2.39)*sharp*emission;
      // The atmosphere is imaged through the same aperture. A distant
      // light cannot have both a resolved core and an out-of-focus rim.
      float air=size*exp(-39.71*sqrt(r*r+disk*disk))/
        (disk*disk*2.81+0.000067+0.071*r*r);
      float spread=min(pitch*0.107,0.0046+1.79*disk);
      float halo=spot(d/spread)*0.449*focus;
      float aureole=halo+2.91*air;
      vec3 luciferin=mix(vec3(0.801,1.0,0.116),vec3(1.0,0.613,0.084),a.y);
      luciferin=mix(luciferin,gel(u_pal[3]),0.129);
      float occlusion=1.0-(focus<1.0?cover:0.0);
      vec3 spark=mix(luciferin,vec3(1.0,1.0,0.69),0.631*sharp);
      result+=intensity*((spark*body+luciferin*rays)*occlusion
        +luciferin*(aureole*(0.42+0.58*occlusion)+halo*reflected));
    }
    return result;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float lens=coverage(aspect)*1.05;
    float aa=filmPixel()/lens;
    float halfView=aspect/(2.0*gate*lens);
    vec2 axis=vec2(min(0.715,1.0-halfView),0.5+0.116*(1.0-1.0/lens));
    vec2 q=filmGate(fn,lens,axis);
    vec2 p=metres(q-0.5);
    vec3 meadow=landscapeAt(q,941.0*aa);
    float veil=bell((q.y-0.526-0.021*sin(4.76*q.x))*9.71);
    float t=TAU*cycle();
    float wind=windAt(p*vec2(3.71,10.31),3.96);
    float mist=exp2(2.04*wind);
    vec3 field=skylight(meadow,0.219)*(0.869+0.197*wind);
    vec3 haze=mix(vec3(0.164,0.494,0.583),gel(u_pal[2]),0.18);
    float growth=(0.197+0.74*smoothstep(0.396,0.715,q.y))*smoothstep(0.012,0.078,meadow.g);
    float breeze=windAt(p*vec2(7.8,12.4),6.17);
    float swell=(0.336+0.962*u_p.x)*breeze;
    field+=haze*(0.023*veil*mist+0.0019);
    field+=vec3(0.106,0.661,0.319)*meadow.g*(0.491+swell);
    vec3 light=vec3(0);
    for(int i=0;i<4;i++)
      light+=swarm(p,t,aa,float(i),growth,meadow*6.71);
    return field+light;
  }
`;
