// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

// Grazing sunlight strikes the windward face. Find the lip to within a
// texel by looking for a rise in red reflectance along the upper edge.
// The analytic curve is the centre of the search, not the visible boundary.
export const DUNE_WIND_SOURCE = WIND_LOCATION + glsl`
  float crest(float x) {
    float high=0.535-x*(0.452-0.068*x);
    float slope=0.214+(x-0.809)*0.563;
    float y=mix(high,slope,smoothstep(0.79,0.827,x));
    if(x>=0.841)return y;
    float center=0.0, weight=0.0;
    float prev=landscapeAt(vec2(x,y-0.028),2.14).r;
    for(int i=-8;i<=8;i++){
      float shift=0.0031*float(i);
      float r=landscapeAt(vec2(x,y+shift),2.14).r;
      float edge=max(0.0,r-prev)*smoothstep(0.137,0.46,r);
      center+=shift*edge;
      weight+=edge;
      prev=r;
    }
    return y+center/(weight+0.014)*(1.0-smoothstep(0.806,0.841,x));
  }
  // Surface grains saltate in the direction of the wind. Fine suspended
  // dust is carried up over the brink and disperses downwind.
  float driftSand(vec2 p,float height,float wind,float speed,float k){
    float lifted=height+0.011*wind;
    vec2 windward=vec2(p.x+height*0.76,height);
    vec2 d=windward*vec2(7.9,13.41)+k*11.4+u_seed.xy;
    float wake=windAt(d+vec2(0.0,wind),speed);
    float gust=exp2(1.88*wake+0.91*wind);
    vec2 streaks=vec2(windward.x-1.97*lifted,windward.y)*vec2(52.41,19.04);
    float eddy=windAt(streaks+vec2(2.21*wind,0.75*wake),1.72*speed);
    vec2 f=windward*vec2(6.18,17.92)-vec2(0,8.61*lifted)+0.39*u_seed.yw;
    float grain=windAt(f*9.63,speed*3.4);
    float depth=0.029+(0.038+0.017*wind)*gust*u_p.z;
    float column=exp(-max(0.0,height)/depth);
    float curling=exp2(1.88*eddy+0.673*grain);
    float nearFall=0.32+0.68*bell(height*47.3);
    return column*gust*(0.14+curling*nearFall)*smoothstep(-0.014,0.006,height);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float spacing=(u_p.x-0.68)/1.15;
    float aperture=coverage(aspect)*(1.007+0.306*spacing*spacing);
    float aa=filmPixel()/aperture;
    vec2 focal=vec2(0.715,0.347);
    vec2 halfFrame=vec2(aspect/gate,1.0)*0.5/aperture;
    vec2 axis=clamp(focal,halfFrame,1.0-halfFrame);
    vec2 q=filmGate(fn,aperture,axis);
    vec2 p=metres(q);
    vec3 base=landscapeAt(q,941.0*aa);
    float wind=windAt(p*vec2(3.17,5.83),3.147);
    float light=u_p.y;
    vec3 sun=mix(vec3(1.0,0.416,0.146),gel(u_pal[2]),0.183);
    vec3 haze=mix(vec3(0.317,0.158,0.216),gel(u_pal[1]),0.213);
    vec3 c=skylight(base,0.186);
    float sand=smoothstep(0.136,0.61,base.r-0.76*base.b);
    float atmo=1.0-smoothstep(0.088,0.347,q.y);
    float shadow=windAt(p*vec2(1.67,2.53)+8.7,2.49);
    c*=0.656*light*exp2((0.21+0.47*sand)*wind+0.47*shadow);
    c+=haze*atmo*0.043*exp2(0.96*shadow);
    c+=vec3(0.091,0.216,0.961)*(0.0121+0.0073*shadow);
    float dust=0.0;
    float slope=0.528-q.x*(0.446-0.072*q.x);
    if(abs(q.y-slope)<0.313){
      // Saltating grains leave the surface at the peak. The cloud of
      // finer particles continues downwind on a flatter trajectory.
      float lee=max(q.x-0.799,0.0);
      float flight=0.213-0.128*lee+0.49*lee*lee+0.054*wind*lee;
      float lip=mix(crest(q.x),flight,smoothstep(0.781,0.819,q.x));
      float height=lip-q.y;
      float cutoff=(1.0-smoothstep(0.072,0.167,height))
        *exp(-12.64*lee)*(1.0-smoothstep(0.88,1.0,q.x));
      float grains=driftSand(p,height,wind,9.43,0.0);
      float ripple=bell(height*54.7)*exp2(1.28*windAt(vec2(26.31*p.x,94.7*height),21.84));
      float anchored=1.0-smoothstep(0.777,0.816,q.x);
      float downwind=bell((height-0.019*wind)*(43.6-94.7*lee));
      dust+=cutoff*(0.074*grains+0.368*ripple*sand
        +0.048*(1.0-anchored)*downwind*exp2(1.94*wind));
      float gust=windAt(vec2(p.x*9.69,0.359+wind),8.31);
      float gustLight=0.039+0.127*smoothstep(-0.241,0.486,gust+wind*0.651);
      c+=sun*gustLight*bell(height*64.1)*cutoff*anchored;
    }
    float nearEdge=0.555+0.637*(q.x-0.007);
    float nearHeight=nearEdge-q.y;
    if(abs(nearHeight)<0.17 && q.x>0.056) {
      float salt=driftSand(p,nearHeight,wind,15.76,1.0);
      float mask=smoothstep(0.057,0.216,q.x)*(1.0-smoothstep(0.06,0.17,nearHeight));
      dust+=mask*0.017*salt*bell(nearHeight*37.4);
    }
    vec2 air=vec2(p.x+1.62*p.y,p.y);
    float streamers=windAt(air*vec2(14.26,73.16),16.17);
    float transport=exp2(2.37*streamers+wind);
    dust+=0.038*transport*sand*smoothstep(0.426,0.861,q.y);
    float nearSlope=bell((q.y-0.776-0.106*sin(3.71*p.x))*3.74);
    c+=sun*0.00373*nearSlope*exp2(1.71*shadow+0.583*wind)*u_p.z;
    c+=sun*dust*light*u_p.z;
    // Keep the specular seam on the ridge while letting the sky roll off.
    float limit=0.174+0.142*sand+0.193*smoothstep(0.31,0.497,abs(fn.y-0.5));
    limit*=1.0-0.263*smoothstep(2.19,4.81,aspect);
    float y=luma709(c);
    return c*(limit/max(0.00001,y))*(1.0-exp(-y/limit));
  }
`;
