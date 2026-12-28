// SPDX-License-Identifier: Apache-2.0
import { WIND_LOCATION } from './location.js';
import { glsl } from './shared.js';

// Look straight through the surface of a shallow rock pool. Work in
// the plane of the water, in units of one film-gate height.
const BASIN = WIND_LOCATION + glsl`
  const float eta=1.0/1.333;
  float lens(float aspect) {return 1.081*coverage(aspect);}
  vec2 shore(vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float width=aspect/(gate*lens(aspect));
    vec2 centre=vec2(min(0.679,0.963-0.5*width),0.487);
    return filmGate(fn,lens(aspect),centre);
  }
  vec2 bottomHit(vec2 slope,float depth){
    vec3 normal=normalize(vec3(-slope,1.0));
    vec3 ray=refract(vec3(0,0,-1),normal,eta);
    return depth*ray.xy/max(0.57,-ray.z);
  }
`;

export const RIPPLE_LIGHT = BASIN + glsl`
  // The first and second radial derivatives give refraction and focus
  // from the same outward-moving wave packet. The wave train behind
  // the front becomes longer and fainter as the disturbance spreads.
  void wavelet(vec2 delta,float age,float distanceAge,float scale,float strength,float pixel,
               inout vec2 slope,inout mat2 curve) {
    float r=sqrt(dot(delta,delta)+0.000139);
    vec2 dir=delta/r;
    float travel=distanceAge*u_p.y*scale*1.17;
    float offset=r-travel;
    float width=0.051+0.127*travel;
    if(abs(offset)>3.47*width)return;
    float k=3.79*u_p.x/(0.93+0.49*travel);
    float activeWave=smoothstep(0.0,0.164,age)*(1.0-smoothstep(0.529,1.0,age));
    float focus=1.0-smoothstep(0.71,2.371,pixel*k);
    float phase=k*(offset-0.37*travel);
    float s=sin(phase),c=cos(phase);
    // Shorter wavelengths turn more sharply. Limit their slope
    // accordingly so the near side of a ring never folds the bed.
    float amplitude=strength*activeWave*focus/(1.0+5.71*travel);
    amplitude*=min(1.0,114.0/k);
    float envelope=amplitude*bell(offset/width)/k;
    float gradient=-2.0*offset/(width*width);
    float derivative=envelope*(gradient*s+k*c);
    float bend=envelope*((gradient*gradient-2.0/(width*width)-k*k)*s+2.0*k*gradient*c);
    slope+=derivative*dir;
    float radial=derivative/r;
    curve+=mat2(radial)+(bend-radial)*outerProduct(dir,dir);
  }
  void water(vec2 p,float t,float pixel,out vec2 slope,out mat2 curve){
    vec2 axis=vec2(0.67,-0.743);
    // Speed changes the frequency of the swell, not the height of
    // the surface or its caustics at the start of the loop.
    float amplitude=0.02653;
    float k=15.37+u_p.x*0.17;
    float phase=u_seed.z;
    slope=vec2(0.0);
    curve=mat2(0.0);
    for(int j=0;j<9;j++){
      float turns=0.643*sqrt(k)*u_loopSec*u_speed/20.0;
      // Each mode travels by whole wavelengths or stays in place.
      // Distribute fractional cycles across the spectrum to avoid a
      // simultaneous loss of wave height halfway through short loops.
      float threshold=fract(0.237+0.618034*float(j));
      float count=turns<1.0?step(threshold,turns):floor(turns+0.5);
      float a=amplitude*(1.0-smoothstep(0.617,2.31,pixel*k));
      float theta=k*dot(p,axis)+phase-count*t;
      slope+=a*cos(theta)*axis;
      curve-=a*sin(theta)*k*outerProduct(axis,axis);
      phase+=3.81+u_seed.x*1.93;
      axis=turn(2.17+0.591*sin(float(j)*4.871))*axis;
      k*=1.317;
      amplitude*=0.821;
    }
    // Reflected waves from the edges arrive at irregular intervals.
    // A disturbance is fully out of view or at rest when its age wraps.
    for(int j=0;j<8;j++){
      float i=float(j);
      vec2 h=hash22(vec2(i,15.3)+u_seed.zw);
      vec2 site=mix(vec2(0.063,0.109),vec2(0.937,0.913),h);
      if(j==0)site=vec2(0.19,0.241);
      if(j==1)site=vec2(0.726,0.467);
      // Widely separated falls along one overhanging branch. Retain
      // a sequence of impacts when the sides of the basin are cropped.
      if(j==4)site=vec2(0.629,0.763);
      if(j==6)site=vec2(0.647,0.204);
      // A short loop sees only a segment of each expanding ring.
      // Fade its ends independently of the distance travelled.
      float start=fract(0.157*i+0.077*h.x);
      float age=fract(cycle()+start);
      float reachTime=min(1.0,u_loopSec*u_speed/(20.0*max(1.0,u_wind)));
      float distanceAge=start+reachTime*(age-start);
      float power=0.137+0.071*h.y;
      if(j>2)power*=0.397+0.693*u_complexity;
      wavelet(p-metres(site),age,distanceAge,0.761+0.539*h.x,power,pixel,slope,curve);
    }
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*u_phase;
    vec2 p=metres(shore(fn));
    float pixel=1.0/(u_resolution.y*lens(u_resolution.x/u_resolution.y));
    vec2 slope;
    mat2 curve;
    water(p,t,pixel,slope,curve);
    float depth=0.094+0.027*bell((p.x-0.847)*3.13);
    // Backtrace the incoming sunlight separately. Its footprint
    // changes with curvature, including in intersecting ripple rings.
    // A low sun travels farther through the water than the
    // vertical camera ray. The focus and view footprints differ.
    float path=depth*1.934;
    vec2 intercept=p+vec2(-0.039,-0.067)-0.831*bottomHit(slope,path);
    vec2 incoming;
    water(intercept,t,pixel,incoming,curve);
    float area=determinant(mat2(1.0)+path*(1.0-eta)*curve);
    area=max(area,0.341);
    float irradiance=1.029*inversesqrt(area*area+0.067);
    return vec3(irradiance*0.251,0.5+0.479*tanh(slope*2.813));
  }
`;

export const TIDE_POOL_SOURCE = BASIN + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float view=lens(aspect);
    vec2 q=shore(fn);
    vec2 p=metres(q);
    float aa=filmPixel()/view;
    vec3 field=textureLod(u_lightField,fn,0.0).rgb;
    vec2 slope=atanh(clamp((field.gb-0.5)/0.479,-0.989,0.989))/2.813;
    float depth=0.094+0.027*bell((p.x-0.847)*3.13);
    vec2 hit=bottomHit(slope,depth)/vec2(gate,1.0);
    vec2 floorPos=q+hit;
    // The optical footprint expands at sharp changes in refraction.
    vec2 filterSpan=fwidth(metres(floorPos));
    float pixel=clamp(0.671*max(filterSpan.x,filterSpan.y),aa,1.63*aa);
    vec3 floorColor=landscapeAt(floorPos,941.0*pixel);
    vec2 lightPoint=clamp(fn+hit*vec2(gate/aspect,-1.0)*view,vec2(0),vec2(1));
    float irradiance=textureLod(u_lightField,lightPoint,0.0).r*3.984;
    vec3 sun=mix(vec3(1,0.913,0.684),gel(u_pal[3]),0.129);
    vec3 jade=mix(vec3(0.019,0.293,0.371),gel(u_pal[1]),0.17);
    vec3 sky=mix(vec3(0.137,0.429,0.837),gel(u_pal[2]),0.21);
    vec3 transmission=exp(-depth*vec3(1.047,0.13,0.39));
    float flicker=windAt(p*vec2(3.19,2.77)+0.71*slope,1.347);
    float wash=smoothstep(-0.19,0.739,flicker+0.071+0.719*abs(q.x-0.5));
    vec3 direct=mix(sun,vec3(1.0,0.791,0.494),0.473)*(0.313+1.481*wash)*irradiance;
    vec3 c=skylight(floorColor,0.091)*transmission*(0.514+u_p.z*direct);
    // Fresnel reflection from the blue sky and a sunlit opening in
    // the rim of the cove. Both move with the same surface normal.
    vec3 n=normalize(vec3(-slope,1.0));
    vec3 reflection=reflect(vec3(0,0,-1),n);
    vec2 sight=reflection.xy-vec2(0.137,-0.124)+0.151*(q-0.5);
    // Narrow sun and long reflection of sky between the rock walls.
    // Integrate the specular lobe over the output pixel to avoid
    // aliasing at intersecting wavefronts.
    float width=length(fwidth(reflection.xy));
    float lobe=0.000481+0.31*width*width;
    float highlight=exp(-dot(sight,sight)/lobe)*(0.000481/lobe);
    vec2 window=turn(0.53)*(reflection.xy+vec2(0.157,-0.021)+0.041*(q-0.5));
    float arc=spot(window*vec2(23.47,9.649));
    float bounce=0.5+0.37*reflection.x+0.21*reflection.y;
    float silver=smoothstep(1.149,2.353,irradiance);
    c+=sky*bounce*0.021+jade*0.019;
    c+=sun*silver*(0.021+0.097*wash)*u_p.z;
    float luminance=luma709(c);
    float roll=0.263+0.129*abs(fn.y-0.5);
    c*=roll*(1.0-exp(-luminance/roll))/max(luminance,0.00001);
    // Light reflected into the lens has not travelled through the
    // water or the rocks. Do not tone-map it with transmitted light.
    float skim=smoothstep(0.083,0.147,length(slope));
    vec3 cloud=mix(sky,vec3(0.651,0.779,0.891),0.769);
    c+=u_p.z*(sun*highlight*0.421+cloud*(0.043*arc+0.027*skim));
    return c;
  }
`;
