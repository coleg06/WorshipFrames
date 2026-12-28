// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';
import { WIND_SHALLOWS } from './shallows.js';

// The film gate favours the source on a tall display and the impact
// pool on a wide wall. Both passes use the same lens and bank position.
const GORGE = WIND_LOCATION + glsl`
  const float bank=0.769;
  float lens(float aspect){ return (1.001+0.116*(u_p.x-0.08)/0.22)*coverage(aspect); }
  vec2 cascade(vec2 fn,float aspect){
    float scale=lens(aspect);
    float x=0.705-0.204*min(1.0,aspect/gate);
    float y=0.733-0.233/coverage(aspect);
    return filmGate(fn,scale,vec2(min(x,1.0-aspect/(2.0*gate*scale)),y));
  }
  float age(float height) {
    // t = (sqrt(v0² + 2gh) - v0) / g, normalized to the pool.
    return (sqrt(max(0.0,height)+0.0256)-0.16)*1.173;
  }
  float flights(){
    float duration=u_loopSec*u_speed/max(u_wind,1.0);
    return max(1.0,floor(0.43*duration+0.5));
  }
  // Follow individual parcels down the sheet, resetting only at zero
  // weight and zero velocity. Keep a separate clock for the wind.
  float sheet(vec2 p,float time,float distance){
    vec2 clock=fract(vec2(time,time+0.5))-0.5;
    float a=0.5-0.5*cos(TAU*time);
    vec2 samples=vec2(brush(p-vec2(0,distance*clock.x)+u_seed.zw),
                      brush(p-vec2(0,distance*clock.y)+u_seed.xy));
    return dot(normalize(vec2(a,1.0-a)),samples);
  }
  float axisAt(float y){ return 0.741-0.092*y+0.016*y*y; }

  // Project a particle launched upstream onto the original channel.
  // Estimate the water density from the local transmittance of that
  // section. Faster parcels near the pool occupy a longer vertical span.
  float parcel(float track,float ageAtPixel,float dt,float blur) {
    // Follow the flow up to the crest. Ahead of the lip and beyond
    // impact the stream thins; avoid holding the endpoint in place.
    float ageOnSheet=ageAtPixel-dt*0.43;
    float loading=smoothstep(-0.18,0.031,ageOnSheet)
      *(1.0-smoothstep(0.97,1.22,ageOnSheet));
    ageOnSheet=clamp(ageOnSheet,0.001,1.001);
    float fall=ageOnSheet/1.173+0.16;
    float y=0.094+0.655*(fall*fall-0.0256);
    float x=axisAt(ageOnSheet)+track*(0.47+0.53*ageOnSheet);
    vec3 water=landscapeAt(vec2(x,y),blur);
    return max(0.0,water.b*1.33-0.33*water.r)*loading;
  }
  float filmDensity(float track,float fallTime,float clock,float blur){
    vec2 ages=fract(vec2(clock,clock+0.5))-0.5;
    float a=0.5-0.5*cos(TAU*clock);
    float now=parcel(track,fallTime,ages.x,blur);
    float next=parcel(track,fallTime,ages.y,blur);
    return mix(next,now,a);
  }
`;

export const FALLS_MIST = GORGE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 q=cascade(fn,u_resolution.x/u_resolution.y);
    vec2 spray=metres(q-vec2(0.664,0.755));
    float noise=windAt(spray*vec2(4.21,7.63),1.41);
    float mist=windAt(spray*vec2(14.9,18.2)+0.48*noise+u_seed.wx,2.33);
    float h=clamp((q.y-0.094)/0.655,0.0,1.0);
    float y=age(h);
    float x=(q.x-axisAt(y))/(0.47+0.53*y);
    float current=0.0,foam=0.0;
    if(abs(x)<0.284 && q.y<=bank+0.021) {
      float time=cycle()*flights();
      float lobe=sheet(vec2(x*42.1,y*2.73),time,2.73);
      current=sheet(vec2(x*174.0+0.48*lobe,6.2*y),time+0.42,6.2);
      float px=filmPixel()/(gate*lens(u_resolution.x/u_resolution.y)*(0.47+0.53*y));
      foam=sheet(vec2(x*87.1+1.04*lobe,9.41*y),time+0.138,9.41);
      current*=1.0-smoothstep(0.48,1.09,174.0*px);
      current=0.54*lobe+0.39*current+0.21*foam;
    }
    return clamp(vec3(0.5+0.37*current,0.5+0.37*foam,0.5+0.33*noise+0.18*mist),0.0,1.0);
  }
`;

export const WATERFALL_SILK_VEIL = GORGE + WIND_SHALLOWS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    vec2 q=cascade(fn,aspect);
    float aa=941.0*filmPixel()/lens(aspect);
    vec3 base=landscapeAt(q,aa);
    vec3 field=texture(u_lightField,fn).rgb-0.5;
    float t=TAU*cycle();
    float wind=0.79+0.14*sin(t+0.27*u_seed.z)+0.061*cos(t*2.0+u_seed.x);
    vec3 cold=mix(vec3(0.43,0.644,0.87),gel(u_pal[1]),0.29);
    vec3 white=mix(vec3(0.824,0.932,1.0),gel(u_pal[3]),0.077);
    float sun=exp2(field.b*0.81);
    // Keep colour in the moss and the deep pool. The suspended
    // droplets reflect a largely neutral overcast sky.
    float mistLight=spot(metres(q-vec2(0.687,0.738))*vec2(3.92,8.43));
    vec3 rock=skylight(base,0.33-0.318*mistLight)*(0.43+0.29*wind+0.29*sun);
    float glint=0.0;
    vec3 col=rock;
    float veil=(u_p.x-0.08)/0.22;
    if(q.y<=bank+0.019 && q.x>0.55 && q.x<0.84) {
      // A broad primary and a broken, narrower side fall spill from the
      // lip. Use the photographed channel to keep the wet edges ragged.
      float h=clamp((q.y-0.094)/0.655,0.0,1.1);
      float y=age(h);
      float x=(q.x-axisAt(y))/(0.47+0.53*y);
      float width=0.028+0.080*veil;
      float edge=1.0-smoothstep(width*0.54,width*1.27,abs(x));
      float lip=smoothstep(0.076,0.138,q.y);
      float time=flights()*cycle();
      vec3 channel=landscapeAt(q,aa+6.8);
      float loading=smoothstep(0.027,0.193,channel.b)*lip;
      float shade=smoothstep(0.018,0.081,channel.b-0.61*channel.r);
      float px=aa/(1672.0*(0.47+0.53*y));
      float small=sheet(vec2(x*391.1+1.81*field.r,10.8*y),time+0.138,10.8);
      float strand=sheet(vec2(x*739.0+0.43*field.r,y*13.4),time+0.576,13.4);
      float spray=field.g+0.31*small*(1.0-smoothstep(0.46,1.09,391.1*px));
      spray+=0.185*strand*(1.0-smoothstep(0.46,1.09,739.0*px));
      float speed=field.r+0.32*spray;
      float surge=exp2(1.989*speed+1.37*spray*u_p.y);
      float silk=smoothstep(-0.29,0.36,field.r+0.51*spray);
      float flow=(0.46+0.53*silk+0.48*surge)*u_p.y;
      float band=bell((q.x-0.773)*73.1)*lip;
      // A stream's width and spread evolve with time of flight. The
      // outside rivulets leave the ledge with slightly less momentum.
      float filament=x+(field.r*0.0047+0.00271*spray)*(0.24+y);
      float volume=filmDensity(filament,y,time*2.0,aa+0.34);
      float fine=0.37*band*shade+loading*edge;
      float water=clamp(0.901*loading*shade+0.32*fine+0.44*lip*smoothstep(0.027,0.223,base.b),0.0,1.0);
      vec3 wet=channel*(0.144+0.104*sun)+cold*0.021;
      float density=0.26+0.669*edge+0.33*veil;
      vec3 froth=white*(0.021+0.67*volume+0.041*shade)*flow*density;
      col=mix(rock,wet+froth,water);
      glint=water*(0.021+0.159*min(1.2,volume*surge*silk))*u_p.y;
      glint*=0.54+0.81*u_p.w;
      col+=white*edge*shade*lip*max(0.0,surge-1.13)*0.038;
    }
    float plume=bell((q.x-0.669)*11.47);
    float shore=bank+(1.0-plume)*(
        0.0127*brush(vec2(q.x*11.9,7.29))
       +0.0071*brush(vec2(q.x*41.6,2.79))
       +0.0028*brush(vec2(q.x*127.8,4.51)));
    float impact=smoothstep(0.708,shore,q.y+0.027*field.b+0.024*field.g)*plume;
    glint*=1.0-0.71*impact;
    col=mix(col,white*(0.112+0.236*sun+0.19*field.g),0.64*impact);
    // The lower surface is drawn from reflected rays, with no
    // photographic surface highlights frozen in place.
    if(q.y>shore-0.009) {
      MirrorRay r=poolRay(vec2(q.x,max(shore,q.y)),shore,0.168,10.37,0.971,0.65,0.0,1.0);
      float foot=max(0.0,q.y-shore);
      vec3 reflectance=landscapeAt(r.hit,aa+4.13*r.rough);
      float sparkle=smoothstep(0.13,0.47,reflectance.b);
      float path=bell((q.x-0.69)/(0.118+0.33*foot));
      float crests=smoothstep(1.11,2.547,r.foam);
      float mistReflection=spot(metres(q-vec2(0.674,shore))*vec2(5.6,27.8));
      mistReflection*=0.87+0.71*field.b+0.166*r.foam;
      vec3 deep=mix(vec3(0.006,0.016,0.012),cold*0.009,0.24);
      vec3 surface=deep*(0.49+0.51*wind+0.096*r.foam);
      vec3 view=skylight(reflectance,0.32-0.29*path);
      view=mix(view,white*luma709(view),0.44*path);
      surface+=view*(0.079+0.91*r.fresnel)*(0.81+0.148*field.b);
      surface+=white*(path*crests*(0.014+0.214*sparkle)+0.16*mistReflection)*u_p.w;
      col=mix(col,surface,smoothstep(-0.007,0.006,q.y-shore));
      col*=1.0-0.17*(1.0-plume)*bell((q.y-shore)*211.3);
      glint=mix(glint,crests*sparkle*u_p.w*0.157,smoothstep(-0.007,0.006,q.y-shore));
    }
    vec2 vapor=metres(q-vec2(0.664,0.751));
    float plumeMotion=0.62*field.b+0.38*field.g;
    float lift=max(0.034,0.088+0.086*plumeMotion);
    float boil=windAt(vapor*vec2(18.17,31.6)+field.bg*0.79,7.437);
    vapor+=vec2(0.053*field.b,0.023*plumeMotion);
    float cloud=spot((vapor+boil*vec2(0.028,0.033))/vec2(0.21+0.17*veil,lift))*(1.0-smoothstep(0.757,0.816,q.y));
    cloud*=0.91+0.47*boil;
    float whitewater=spot((vapor+boil*vec2(0.031,0.014))/
        vec2(0.154+0.068*field.b,0.023+0.017*plumeMotion));
    whitewater*=(0.79+0.62*plumeMotion)*exp2(0.76*boil);
    // Short ballistic arcs of backlit droplets are only visible close
    // to the rocks. Scale the footprint as a drop goes below one pixel.
    float spray=0.0;
    if(abs(vapor.x)<0.348 && abs(vapor.y)<0.16) {
      float px=filmPixel()/lens(aspect);
      float velocity=flights()*cycle();
      for(int i=0;i<3;i++) {
        float k=float(i);
        float cell=vapor.x*34.0+u_seed.x+k*25.42;
        vec2 dice=hash22(vec2(floor(cell),k)+u_seed.zy);
        float life=fract(velocity*(1.0+floor(dice.x*2.23))+dice.y);
        float flight=4.0*life*(1.0-life);
        float direction=sign(floor(cell)+0.5-u_seed.x-k*25.42);
        float dx=(fract(cell)-0.5-direction*0.69*(life-0.5))/34.0;
        float dy=vapor.y+flight*(0.023+0.091*dice.y*dice.y)-0.009;
        float area=0.00000079*(0.18+dice.x);
        float radius=area+px*px*0.52;
        spray+=flight*area/radius*exp(-(dx*dx+dy*dy*0.41)/radius);
      }
      spray*=bell(vapor.x/0.196);
    }
    float fog=cloud*smoothstep(-0.35,0.43,field.b+0.13)*u_p.z;
    col+=white*(0.189*fog+whitewater*(0.083+0.25*u_p.w)*(0.69+field.b));
    vec3 c=col*0.92/(1.0+3.61*luma709(col));
    c+=white*(glint+0.153*spray*(0.57+0.91*u_p.w)+0.091*whitewater*(0.45+field.g));
    // An ultra-wide crop puts the impact cloud right behind the lyrics.
    // Roll off just the reflected whitewater and the brightest spray.
    c/=1.0+0.92*smoothstep(2.01,4.47,aspect)*luma709(c);
    return c*mix(0.704,1.0,smoothstep(0.67,1.54,aspect));
  }
`;
