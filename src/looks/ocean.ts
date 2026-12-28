// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

// Horizon and source of specular reflections measured in the unprojected
// sky. Changing the pitch changes both at once, never their separation.
const SKY_DOME = WIND_LOCATION + glsl`
  float seaLevel(){
    if(place==0)return 0.5+u_p.y;
    if(place==1)return 0.542;
    if(place==2)return u_p.x;
    return 0.517;
  }
  float waterline(float x){
    if(place==0)return 796.61/941.0;
    if(place==1)return (866.3-11.67*smoothstep(0.0,0.641,x))/941.0;
    if(place==2)return (898.3-2.4*x)/941.0;
    return (771.9-4.32*x)/941.0;
  }
  vec2 source(){
    if(place==0)return vec2(842,778)/vec2(1672,941);
    if(place==1)return vec2(0.167,0.611);
    if(place==2)return vec2(361.0/1672.0,364.0/941.0);
    return vec2(1435.0/1672.0,654.0/941.0);
  }
  float lens(float aspect){
    if(place==0){
      vec2 margins=vec2(0.5+u_p.x,0.5-u_p.x);
      vec2 room=vec2(source().x,1.0-source().x);
      vec2 need=margins/room;
      // Use the clear aperture on the shorter side. A single focal
      // length keeps both clouds and the sun round at either limit.
      float full=1.009*aspect/gate*max(need.x,need.y);
      // Beyond this aperture use the angular wings of the vault.
      // The solar disc keeps a round profile on a three-projector wall.
      float excess=max(0.0,full-1.91);
      return max(1.017,min(1.91,full)+0.47*excess/(0.47+excess));
    }
    return max(1.009,aspect/gate);
  }
  float bearing(){
    if(place==0) return u_p.x;
    return place==1 ? -0.333 : (place==2 ? -0.281 : 0.354);
  }
  float filmScale(){
    float aspect=u_resolution.x/u_resolution.y;
    return lens(aspect);
  }
  vec2 lantern(){
    vec2 sky=source();
    float h=(waterline(sky.x)-sky.y)*filmScale();
    if(place==2)h=min(0.307*filmScale(),0.813*(1.0-seaLevel()));
    return vec2(bearing()*u_resolution.x/u_resolution.y,h);
  }
  // Keep a rectilinear view around the sun and moon. The edge of a
  // panoramic shot follows the curvature of the distant cloud deck.
  vec2 vault(vec2 p){
    vec2 sky=source();
    float d=(p.x-lantern().x)/(gate*filmScale());
    float side=d<0.0?sky.x:1.0-sky.x;
    float reach=(0.5-sign(d)*bearing())*u_resolution.x/(u_resolution.y*gate*filmScale()*side);
    float edge=abs(d)/side;
    // Unit derivative at the light source on both sides and a finite
    // angular footprint all the way to each edge of the film gate.
    float curvature=max(0.0,1.008-1.0/max(0.01,reach));
    float x=sky.x+d/(1.0+curvature*edge);
    float h=max(p.y,0.0)/filmScale();
    if(place==2){
      float elevation=lantern().y/filmScale();
      h+=(waterline(sky.x)-sky.y-elevation)*smoothstep(0.0,0.91*elevation,h);
    }
    float y=waterline(x)-h;
    return vec2(x,max(0.001,y));
  }
  vec3 skyTint(){
    if(place==0)return mix(vec3(1.0,0.419,0.089),gel(u_pal[2]),0.082);
    if(place==1)return mix(vec3(0.061,0.491,1.0),gel(u_pal[2]),0.14);
    if(place==2)return mix(vec3(0.93,0.391,0.521),gel(u_pal[2]),0.161);
    return mix(vec3(0.379,0.689,1.0),gel(u_pal[2]),0.137);
  }
  vec3 skyAtSea(vec2 p, float aa){
    vec2 q=vault(p);
    vec3 film=landscapeAt(q,941.0*aa/filmScale());
    vec2 r=(p-lantern())/filmScale();
    float d=length(r);
    vec2 wind=metres(q)*vec2(2.971,9.13);
    float weather=windAt(wind,1.23);
    float drift=windAt(wind*2.71+vec2(0.671,0.513)*weather,2.19);
    float bank=0.42+0.733*weather+0.413*drift;
    float shield=exp2(-0.883*bank);
    float salt=exp(-p.y*10.41);
    vec3 colour=skylight(film,0.237);
    vec3 tint=skyTint();
    if(place==0){
      vec3 pearl=vec3(1.0,0.871,0.681);
      float air=0.796+0.891*u_p.w;
      float gap=smoothstep(0.041,0.434,film.r);
      float flash=smoothstep(0.213,0.857,film.g);
      float rim=exp(-17.43*d);
      float cloud=0.497+0.531*shield;
      colour*=vec3(0.871,0.893,1.0)*cloud;
      colour+=gap*tint*air*(0.113+0.18*rim+0.038*salt)*shield;
      colour*=0.713+0.291*u_p.w;
      float cap=0.228+0.131*rim;
      colour/=1.0+luma709(colour)/cap;
      // A grazing wisp scatters part of the light across the upper
      // limb. Preserve that veil as the sun slips behind the cloud.
      float disc=1.0-smoothstep(0.009-0.53*aa,0.0114+aa,d);
      float penumbra=smoothstep(0.174,0.94,film.r);
      return colour+pearl*(flash*1.137+0.313*disc*penumbra)*air
         +tint*rim*(0.246+0.281*gap)*air*cloud;
    }
    if(place==1){
      float open=smoothstep(0.003,0.029,film.b);
      vec3 horizon=vec3(0.053,0.491,0.671);
      colour*=1.316+0.91*shield;
      colour+=vec3(0.041,0.166,0.584)*0.017;
      colour+=open*(0.011+0.037*salt)*horizon*shield;
      float galaxy=bell((q.x-0.07-0.239*q.y)*7.71);
      colour+=vec3(0.733,0.846,1.0)*galaxy*0.0131*exp2(1.371*drift)*open;
      return colour;
    }
    if(place==2){
      float moon=smoothstep(0.013,0.216,film.g-landscapeAt(q,11.43).g);
      moon*=1.0-smoothstep(0.051,0.079,d);
      float warmth=smoothstep(0.041,0.344,film.r-film.b*0.613);
      colour*=vec3(0.881,0.977,1.21)*(0.641+0.316*shield);
      colour+=tint*warmth*shield*0.079;
      colour/=1.0+luma709(colour)/0.213;
      return colour+vec3(1.0,0.946,0.876)*(0.059*exp(-17.21*d)+moon*1.819*exp(-5.73*d));
    }
    float nova=exp(-21.3*d);
    float star=smoothstep(0.273,0.941,film.g);
    colour*=0.361+0.684*shield;
    colour+=tint*0.013*salt;
    colour/=1.0+luma709(colour)/0.229;
    return colour+tint*nova*0.047*shield+star*vec3(0.81,0.93,1.0);
  }
`;

const SWELL = glsl`
  float swellHeight(){
    if(place==0)return 0.067*u_p.z;
    if(place==1)return 1.49*u_p.x;
    if(place==2)return 0.049;
    return 0.879*u_p.x;
  }
  float wavelength(){
    if(place==0)return 6.59;
    if(place==1)return u_p.z;
    if(place==2)return 7.81;
    return u_p.y;
  }
  // A low shoal lifts a longer wave through the passing chop. The
  // front bends with the underlying slope. Use its phase again when
  // evaluating foam and plankton in the curl behind the leading edge.
  vec3 shoal(vec2 x,float t){
    float f=TAU/(wavelength()*1.179);
    float a=0.567*x.x+0.319*sin(0.719*x.x+t)+u_seed.w;
    float crest=0.731*sin(a)+0.174*cos(1.761*x.x+t*2.0);
    float dx=0.731*cos(a)*(0.567+0.22936*cos(0.719*x.x+t))-0.30641*sin(1.761*x.x+t*2.0);
    float crossWave=0.347*x.y-0.639*x.x+t*2.0;
    float phase=f*x.y+2.0*t+crest+u_seed.y+0.387*sin(crossWave);
    return vec3(dx-0.247293*cos(crossWave),f+0.134289*cos(crossWave),phase);
  }
  // Long, crossed waves determine the ray intersection. For each
  // component integrate the second harmonic along with the free surface
  // to get asymmetric crests and an analytic tangent. Round the angular
  // frequency to whole periods on the loop, retaining deep-water dispersion.
  vec3 undulation(vec2 x,float footprint,float t) {
    vec2 slope=vec2(0.0);
    float height=0.0;
    float wave=TAU/wavelength();
    vec2 axis=turn(-0.238+0.49*fract(u_seed.w))*vec2(0,1);
    float scale=swellHeight();
    float initial=u_seed.z;
    for(int i=0;i<7;i++){
      float k=float(i);
      vec2 d=vec2(0.623*axis.x,0.937+0.47*axis.y);
      vec2 normal=wave*d;
      float period=floor(2.731*sqrt(wave)+0.539+0.251*axis.x);
      float phase=dot(x,normal)+initial+t*period;
      float a=scale*(1.0-smoothstep(0.64,3.49,footprint*wave));
      float c=cos(phase),s=sin(phase);
      height+=a*(s+0.241*s*s-0.12);
      slope+=a*c*(1.0+0.482*s)*normal;
      wave*=1.273;
      initial+=4.361*u_seed.y+k*3.79;
      axis=turn(2.167)*axis;
      scale*=0.761;
    }
    if(place==1){
      vec3 breaker=shoal(x,t);
      float s=sin(breaker.z);
      float a=1.29*swellHeight()*(1.0-smoothstep(0.387,1.33,footprint));
      height+=a*(s+0.289*s*s-0.144);
      slope+=a*(1.0+0.578*s)*cos(breaker.z)*breaker.xy;
    }
    return vec3(slope,height);
  }
  struct Ocean {
    vec2 world;
    vec2 sky;
    float footprint;
    float fresnel;
    float height;
    float crest;
    float occlusion;
    float roughness;
    float pressure;
  };
  Ocean water(vec2 p,float px,float t,float focal){
    float altitude=place==1?1.674:(place==3?1.08:(place==2?1.36:1.043));
    float elevation=max(0.004,-p.y);
    vec2 towards=vec2(p.x,focal);
    float travel=altitude/elevation;
    float span=px*travel*length(towards)/elevation;
    // Project the swell along the camera ray. At a grazing angle a
    // single pixel integrates many waves. Reduce its resolved height
    // before solving the intersection, retaining the far-field slope
    // in the reflection lobe. A full Newton step jumps between crests.
    vec2 offset=u_seed.xz;
    float wind=swellHeight();
    float gradient=2.36*wind*(TAU/wavelength())*length(towards);
    float compressionAngle=elevation/(elevation+1.63*gradient);
    float rise=compressionAngle*(1.0-smoothstep(0.28,1.41,span));
    float depth=travel;
    for(int i=0;i<4;i++){
      vec3 swell=undulation(towards*depth+offset,span,t);
      float residual=(altitude-swell.z*rise)/elevation-depth;
      depth+=0.691*residual;
    }
    vec2 x=towards*depth+offset;
    vec3 surf=undulation(x,span,t);
    // Shorter capillary waves propagate along the local swell.
    // Remove unresolved frequencies independently in each direction.
    float count=0.539+0.821*u_complexity;
    float wave=5.41;
    vec2 axis=vec2(0.367,0.931);
    vec2 slope=surf.xy;
    float crest=surf.z;
    float scale=(place==2?0.036:0.044)+0.173*wind;
    float phase=u_seed.x*4.1;
    float roughness=0.0;
    float compression=0.0;
    vec2 crossSea=vec2(brush(x*1.19+u_seed.zx+orbit(t)),brush(x*0.897+u_seed.xz));
    vec2 q=x+0.096*surf.xy+0.093*crossSea;
    for(int i=0;i<18;i++){
      float k=float(i);
      vec2 normal=vec2(0.873*axis.x,0.947+0.947*axis.y);
      vec2 f=wave*normal;
      float size=px*depth*(abs(f.x)+abs(dot(f,towards))/elevation);
      float atten=1.0-smoothstep(0.69,3.37,size);
      float period=floor(2.461*sqrt(wave)+0.57+0.431*axis.y);
      float a=dot(f,q)+phase+period*t;
      float c=cos(a),s=sin(a);
      float steep=scale*(1.0+0.574*s);
      float value=steep*atten*count;
      slope+=value*c*normal;
      crest+=value*s/wave;
      compression+=scale*atten*(s+0.36*c*c-0.18);
      roughness+=scale*scale*(1.0-atten);
      phase+=3.762*u_seed.w+2.463*k;
      wave*=1.218;
      axis=turn(2.471)*axis;
      scale*=0.944;
    }
    // A cross sea adds a much shorter, less coherent population of
    // ripples. Resolve the angular variation of the normal separately
    // from displacement. Keep wave packets in the distance integrated.
    vec2 flow=q*vec2(3.81,6.67)+u_seed.wy;
    float rippleAA=1.0-smoothstep(0.25,0.72,span*6.67);
    float capAA=1.0-smoothstep(0.25,0.72,span*15.41);
    float ripples=brush(flow+orbit(t*3.0))*rippleAA;
    float capillary=brush(turn(0.973)*flow*2.31+orbit(t*4.0))*capAA;
    slope+=vec2(ripples,capillary)*(0.067+0.193*wind);
    vec3 normal=normalize(vec3(-slope.x,1.0,-slope.y));
    vec3 ray=normalize(vec3(p.x,-elevation,focal));
    vec3 reflected=reflect(ray,normal);
    vec2 sky=focal*reflected.xy/max(0.17,reflected.z);
    float grazing=clamp(dot(-ray,normal),0.0,1.0);
    float fresnel=0.0234+0.9766*pow(1.0-grazing,5.0);
    float reveal=smoothstep(-0.147,0.219+0.317*wind,reflected.y);
    float height=crest/max(0.01,wind);
    float pressure=0.51*height+5.61*compression;
    float ridge=pressure+1.49*surf.y+1.36*slope.y;
    float foam=smoothstep(0.636,2.79,ridge);
    float bounced=0.379+0.213*smoothstep(-1.0,1.79,height);
    return Ocean(x,sky,span,fresnel,height,foam,
        mix(bounced,1.0,reveal),sqrt(roughness),pressure);
  }
`;

const SEAS = glsl`
  // Unresolved surface normals spread the reflection over a finite
  // solid angle. Gather more of the sky where ripples are subpixel.
  // In the far field a pixel contains many reflected sky directions.
  // Integrate the horizon against a broad lobe with fine, wind-streaked
  // changes in roughness. Fade from this estimate to resolved facets.
  float wake(vec2 p,float driftSpeed,float frequency){
    float flow=cycle();
    float span=opticalPixel()*frequency;
    float keep=1.0-smoothstep(0.25,0.77,span);
    vec2 travel=vec2(0.23,1.0)*driftSpeed;
    return keep*windStream(p+u_seed.xy,travel,flow);
  }
  vec3 distant(vec2 p,float depth,float height){
    float angle=atan(p.x,1.37*filmScale());
    float r=log(1.0+21.0*depth);
    vec2 m=vec2(angle*21.73,16.49*r);
    float f=346.29/(1.0+21.0*depth);
    float haze=wake(vec2(angle*3.17,r*7.33),2.391,0.447*f);
    m+=vec2(0.679,0.899)*haze;
    float broad=wake(m+u_seed.zx,3.631,f);
    float crests=wake(m*vec2(2.71,1.76)+broad*0.39,4.71,1.76*f);
    float chop=wake(m*vec2(5.93,3.69)+0.517*crests,6.97,3.69*f);
    float slope=0.591*broad+0.459*crests+0.376*chop+0.273*haze;
    float sheen=exp2(2.38*slope+0.329*height);
    float glint=smoothstep(0.073,0.543,slope);
    vec2 ref=vault(vec2(p.x+0.089*chop,0.116+0.169*slope));
    vec3 sky=skylight(landscapeAt(ref,14.16),0.169);
    vec3 air=skylight(landscapeAt(vault(vec2(p.x,0.003+0.021*depth)),4.13),0.169);
    float angleToLight=abs(p.x-lantern().x+0.019*chop);
    vec3 wave=vec3(0.006,0.009,0.016)*sheen;
    vec3 path=vec3(0.0);
    if(place==0){
      float sun=bell((p.x-lantern().x+0.037*chop)/(0.031+0.779*depth));
      float glitter=wake(m*vec2(2.319,5.31)+0.39*crests,7.91,5.31*f);
      sun*=exp2(0.863*glitter+0.393*chop);
      path=skyTint()*sun*(0.017+0.127*sheen)*u_p.w;
      path+=vec3(1.0,0.837,0.441)*sun*glint*(0.76+0.23*sheen)*u_p.w;
      wave+=sky*0.119*sheen;
    }else if(place==1){
      path=vec3(0.001,0.19,0.31)*0.014*glint*glint*u_p.y;
      float reflected=1.0-smoothstep(0.003,0.053,depth);
      wave=vec3(0.002,0.004,0.009)*sheen+mix(sky,air,reflected)*0.37*sheen;
    }else if(place==2){
      float cone=bell(angleToLight/(0.063+0.627*depth));
      vec3 rose=mix(skyTint(),vec3(0.763,0.487,0.892),0.31);
      path=vec3(1.0,0.873,0.677)*cone*(0.019*sheen+0.031*glint);
      wave=sky*sheen*0.201+vec3(0.006,0.009,0.016)*sheen;
      wave+=rose*(0.061+0.049*slope)*exp(-6.39*depth);
      path*=u_p.y;
      wave*=u_p.y;
    }else{
      wave+=sky*0.241*sheen;
      wave+=skyTint()*0.023*exp(-depth/u_p.z)*(0.611+0.427*slope);
    }
    float hazeBand=exp(-depth*69.7);
    return mix(wave+path,air*0.59,0.49*hazeBand);
  }
  // Spatial frequencies here are cycles per surface unit. Remove a
  // band as soon as the projected footprint spans about half a cycle.
  float waveBand(float frequency,float span){
    return 1.0-smoothstep(0.239,0.691,frequency*span);
  }
  vec3 oceanLight(vec2 p,float aa) {
    float phase=TAU*cycle();
    float focal=1.39*sqrt(max(1.0,filmScale()*0.877));
    Ocean s=water(p,aa,phase,focal);
    vec2 key=lantern();
    vec2 sky=s.sky;
    float depth=max(0.0,-p.y);
    float rough=s.roughness;
    vec3 tint=skyTint();
    vec3 waterCol=place==2?vec3(0.134,0.163,0.287):vec3(0.034,0.293,0.481);
    waterCol=mix(waterCol,gel(u_pal[1]),0.191);
    float bubbles=s.crest;
    float salt=exp(-17.89*depth);
    float incidence=smoothstep(-0.163,0.219,sky.y);
    float scatter=exp(-6.39*depth);
    float range=smoothstep(0.037,0.316,depth);
    float foot=3.1+0.37*aa*941.0+97.13*rough;
    // A downward reflected ray sees the back of another swell.
    // Give the horizon a soft foot to avoid tracing a bright contour.
    float calm=place==0 ? 1.0-smoothstep(0.183,1.14,u_p.z) : 0.0;
    foot+=calm*31.7*exp(-7.39*max(0.0,sky.y));
    float apparent=0.5*(sky.y+sqrt(sky.y*sky.y+0.0053+0.023*calm));
    vec2 q=vault(vec2(sky.x,apparent));
    vec3 film=landscapeAt(q,foot);
    vec3 env=skylight(film,0.169)*smoothstep(-0.121,0.073,sky.y);
    float mirror=s.occlusion*(0.169+0.691*s.fresnel);
    float surface=0.337+0.721*incidence;
    float height=0.59*s.height+1.33*brush(s.world*1.41+orbit(phase));
    float swellShade=0.79+0.279*tanh(height*1.37);
    vec3 c=waterCol*(0.009+0.023*range+0.005*scatter)*exp2(0.463*height);
    c+=env*mirror*surface*0.917*swellShade;
    float offset=abs(p.x-key.x);
    vec2 solar=sky-key;
    float cone=(0.021+0.29*rough)*filmScale();
    float amp=0.021/cone;
    float disc=spot(solar/vec2(cone,1.33*cone))*amp;
    float path=spot(solar/vec2(0.071+0.39*rough,0.13+0.51*rough));
    float fire=exp(-4.6*length(solar))*s.occlusion;
    if(place==0){
      float power=0.19+u_p.w*0.91;
      vec3 pearl=vec3(1.0,0.857,0.57);
      vec3 copper=mix(tint,pearl,0.369);
      c*=vec3(0.779,0.697,0.611);
      float guide=bell(offset/(0.06+0.631*depth));
      c+=tint*(0.147*fire+0.053*scatter*exp(-4.749*offset))*power;
      c+=env*vec3(1.0,0.684,0.429)*(0.041+0.29*guide)*surface*power;
      c+=copper*path*0.363*mirror*power*(0.61+0.541*guide);
      c+=pearl*disc*3.97*power*mirror;
      c+=bubbles*copper*0.034*fire;
      c+=tint*salt*0.029;
    }else if(place==1){
      // Luminous plankton live just under the free surface. Emit in
      // patches where breaking crests entrain air, modulated by local
      // foam and a slower advected population in the water column.
      // A packet steepens as it meets the shoal. Its trailing foam
      // spreads from the crest, entrained by short crossing wavelets.
      vec2 parcel=0.69*s.world+u_seed.xw;
      vec2 orbiting=orbit(phase);
      float bloom=brush(parcel*0.487+0.513*orbiting);
      float eddy=brush(parcel*2.817+0.431*orbiting+vec2(0.231*s.height,0.39*bloom));
      float span=0.69*s.footprint;
      float spray=brush(parcel*7.71+vec2(0.519*eddy,0.47*bloom))*waveBand(7.71,span);
      float froth=brush(parcel*16.3+0.429*spray+u_seed.yw)*waveBand(16.3,span);
      float detail=brush(parcel*38.1+0.471*froth+eddy+0.371*orbiting)*waveBand(38.1,span);
      // The footprint is longer along the sightline than across it.
      // Integrate shear parallel to the horizon in both directions.
      vec2 direction=normalize(vec2(p.x,focal));
      float slopeAA=span*max(0.087,depth/length(vec2(p.x,focal)));
      vec2 bands=vec2(13.79,4.32),fine=vec2(36.57,8.16);
      float windRow=brush(parcel*bands+0.369*spray+0.419*orbiting);
      windRow*=waveBand(bands.x,slopeAA)*waveBand(length(bands*direction),span);
      float tiny=brush(parcel*fine+0.313*windRow+0.217*orbiting);
      tiny*=waveBand(fine.x,slopeAA)*waveBand(length(fine*direction),span);
      float foamDetail=0.6*spray+0.5*froth+0.31*detail+0.463*windRow+0.37*tiny;
      float impact=0.37*s.height+0.823*s.pressure+0.46*eddy;
      float colony=smoothstep(-0.237,0.53,bloom+0.31*bubbles);
      float steep=smoothstep(0.59,1.731,impact+0.36*foamDetail);
      float lip=bell((sky.y-0.319+0.141*foamDetail)/(0.141+0.671*rough));
      float breaking=steep*bubbles*colony*(0.216+1.173*lip);
      float foam=breaking*smoothstep(-0.136,0.881,foamDetail+0.531*eddy+0.161*bubbles);
      vec3 blue=mix(vec3(0.002,0.356,0.931),tint,0.071);
      vec3 aqua=vec3(0.033,0.911,1.0);
      float activation=smoothstep(0.049,0.217,depth)*u_p.y;
      float chatter=exp2(1.391*foamDetail);
      float wake=steep*colony*(0.059+0.109*bubbles);
      float angle=shoal(s.world,phase).z;
      float displacement=0.343*eddy+0.207*foamDetail+0.109*s.height;
      float roller=angle+displacement;
      float z=sin(roller);
      float face=smoothstep(-0.63,0.177,cos(roller));
      // A shoal only breaks in a narrow strip. Its footprint decides
      // where crests light up. Wind-blown foam cools behind the curl.
      float heave=brush(parcel*vec2(0.689,1.17)+u_seed.xx+orbiting*0.463);
      float reef=brush(vec2(parcel.x*0.237,2.67+0.147*parcel.y)+u_seed.yx);
      float slope=cos(roller);
      float wide=smoothstep(2.1,4.79,u_resolution.x/u_resolution.y);
      float shoaling=smoothstep(0.197+0.063*wide,0.327+0.023*wide,depth+0.047*heave+0.023*bloom);
      float shelf=bell((depth-0.358-0.041*heave-0.013*reef)/(0.141-0.051*wide))*shoaling;
      float shoals=smoothstep(-0.217,0.406,0.67*reef+0.84*bloom+0.861*heave+0.47*eddy);
      float gap=brush(vec2(parcel.x*0.613,1.71)+0.461*orbiting+u_seed.yx);
      shoals*=mix(1.0,smoothstep(-0.203,0.279,gap+0.41*heave),wide);
      float lift=smoothstep(-0.631,0.913,s.height+0.47*s.pressure+0.28*heave);
      float packet=shelf*(0.003+1.371*shoals)*(0.59+0.61*lift)*waveBand(0.37,s.footprint);
      float oxygen=clamp(1.0+0.771*foamDetail+0.491*eddy,0.127,1.931);
      float compression=smoothstep(0.79-0.071*heave,0.986,z);
      float whitewater=smoothstep(0.899-0.091*clamp(foamDetail,-1.0,1.0),1.0,z);
      float peak=whitewater*packet*face*(0.471+0.69*lift);
      float light=compression*packet;
      // A spreading fan of broken reflections below the luminous lip.
      float striation=brush(parcel*vec2(2.73,29.71)+vec2(0.17,0.311)*tiny+orbiting*0.73);
      float streak=0.713*striation*waveBand(29.71,span)+0.421*windRow;
      float shiver=smoothstep(-0.19,0.611,0.671*streak+0.189*foamDetail+0.231*eddy)*incidence;
      float reflection=bell((slope-0.719)*2.29)*shiver*smoothstep(-0.17,0.69,z);
      float tangent=bell((slope+0.134-0.189*foamDetail)*8.27)*smoothstep(0.487,0.991,z);
      c*=vec3(0.301,0.397,0.531);
      c+=mix(blue,aqua,0.31)*reflection*packet*activation*0.379;
      c+=blue*light*(0.281+0.473*face)*activation;
      c+=mix(blue,aqua,0.941)*peak*activation*oxygen*(0.43+u_p.w*1.11);
      c+=aqua*activation*u_p.w*light*max(0.0,oxygen-0.39)*bubbles*0.819;
      c+=aqua*tangent*packet*oxygen*activation*0.537;
      float disturbed=activation*(0.037+0.371*light+peak+0.054*reflection);
      c+=blue*(wake+breaking*(0.571+0.319*chatter))*disturbed;
      c+=aqua*breaking*(0.137+0.31*lip)*chatter*disturbed;
      c+=aqua*foam*disturbed*(0.813+0.469*chatter)*u_p.w;
      c+=blue*0.0028*scatter*u_p.y*colony;
    }else if(place==2){
      vec3 rose=mix(tint,vec3(0.763,0.487,0.892),0.31);
      c+=rose*scatter*(0.021+0.079*incidence)*(0.611+0.519*mirror);
      c+=vec3(1.0,0.891,0.775)*mirror*(0.038*fire+0.113*path+1.13*disc);
      c+=vec3(0.131,0.047,0.391)*0.071*bubbles;
      c*=u_p.y;
    }else{
      float depthMask=exp(-depth/u_p.z);
      vec3 soft=vec3(0.669,0.867,1.0);
      float shine=depthMask*(0.149*path+0.646*disc+0.058*fire);
      vec2 phaseUV=u_seed.zx+orbit(phase)*0.571;
      float lace=brush(s.world*vec2(5.3,8.41)+phaseUV)*waveBand(8.41,s.footprint);
      float spume=brush(s.world*18.73+0.41*lace+0.61*phaseUV)*waveBand(18.73,s.footprint);
      float micro=brush(s.world*43.91+lace+0.37*spume+u_seed.wx)*waveBand(43.91,s.footprint);
      float bay=smoothstep(0.06,0.839,brush(1.79*s.world+phaseUV)+bubbles*0.531);
      float chop=0.71*spume+0.683*micro;
      float froth=smoothstep(0.171,1.061,lace+chop+0.307*bubbles);
      float foam=bay*froth*bubbles*bubbles*smoothstep(0.092,0.203,depth);
      // The cold key rakes across the steep slopes. Dark troughs retain
      // some sky reflection, and silver picks out only the crest lip.
      float lift=smoothstep(-0.59,1.89,s.height+0.387*lace);
      float face=bell((sky.y-0.217)/(0.171+0.181*rough));
      float pearl=face*(0.21+0.873*lift)*exp2(0.649*chop);
      float gloss=0.417+0.526*lift+0.419*pearl;
      c*=mix(1.0,gloss,0.847*range);
      c*=vec3(0.786,0.593,0.861);
      c+=soft*(shine*mirror+0.171*foam*u_p.w)*swellShade;
      c+=soft*pearl*(0.027+0.167*foam)*u_p.w*range;
      c+=vec3(0.327,0.647,0.904)*0.093*env.b*range;
      c+=vec3(0.513,0.787,0.97)*pow(incidence,3.0)*0.038*mirror*exp2(0.911*chop);
      c+=soft*0.019*s.occlusion*range*exp2(1.93*chop)*u_p.w*bubbles;
      c+=tint*(0.031*depthMask+0.026*mirror)*surface;
    }
    float shallow=0.021*brush(s.world*0.376+u_seed.wy);
    float offshore=1.0-smoothstep(0.019,0.208,depth+range*shallow+0.011*s.height);
    if(offshore>0.0)c=mix(c,distant(p,depth,s.height),offshore);
    return c;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    p.y=fn.y-seaLevel();
    float aa=filmPixel();
    vec3 sky=vec3(0),waterCol=vec3(0);
    if(p.y>-2.0*aa) sky=skyAtSea(p,aa);
    if(p.y<2.0*aa) waterCol=oceanLight(p,aa);
    float edge=smoothstep(-1.47*aa,1.47*aa,p.y);
    vec3 c=mix(waterCol,sky,edge);
    if(place==2)c*=0.69+0.31*u_p.y;
    // Balance reflected sky and open water together. A cool gel
    // turns a hot sunset into the blue hour; leave its white core.
    float mid=bell((fn.y-0.491)*3.61);
    vec3 deep=gel(u_pal[1]);
    vec3 gelMid=gel(u_pal[2]);
    vec3 gelHi=gel(u_pal[3]);
    float light=luma709(c);
    float cool=smoothstep(0.16,0.86,max(gelMid.g,gelMid.b)-gelMid.r);
    vec3 ink=mix(deep,gelMid,smoothstep(0.004,0.157,light));
    ink=mix(ink,gelHi,smoothstep(0.097,0.496,light));
    ink=mix(vec3(0.61),ink,0.73);
    float colour=(place==0||place==2)?0.167+0.723*cool:(place==1?0.087:0.223);
    c=mix(c,ink*(light/max(0.141,luma709(ink))),colour);
    float mask=1.0-0.226*mid;
    if(place==0){
      float wide=smoothstep(1.96,4.62,aspect);
      float crop=max(wide,1.0-smoothstep(0.733,1.69,aspect));
      mask*=1.0-crop*(0.296+0.147*mid);
      float closeUp=smoothstep(0.19,0.42,abs(u_p.x));
      mask*=1.0-closeUp*(0.071+0.119*mid)*(1.0-0.47*crop);
    }
    return c*mask;
  }
`;

const sea = (place: number): string => 'const int place=' + place + ';\n' + SKY_DOME + SWELL + SEAS;
export const LAST_LIGHT = sea(0);
export const BIOLUMINESCENCE = sea(1);
export const TWILIGHT_SWELL_SOURCE = sea(2);
export const STARLIT_SWELL = sea(3);
