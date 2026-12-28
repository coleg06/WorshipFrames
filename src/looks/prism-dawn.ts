// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// A chapel on a rocky island. The waterline is 773 texels from
// the top, the sun at (1073,681). Keep the shore and the architecture
// still. Only incident light, moving air and the lake change with time.
export const PRISM_DAWN = SPECTRAL_LIGHT + FILM_PIXEL + RETURN_LIGHT + glsl`
  const vec2 sunAt=vec2(237.0,92.0)/941.0;
  vec3 islandLight(vec2 v,float blur) {
    // No reflection painted into the plate is used as a source ray.
    vec2 q=vec2(836.0,773.0)+v*vec2(941.0,-941.0);
    float margin=0.571*blur;
    q=clamp(q,vec2(0.5),vec2(1671.5,773.0-margin));
    return textureLod(u_material,q/vec2(1672,941),log2(max(1.0,blur))).rgb;
  }
  vec3 mountainMist(vec2 v,vec2 wind,vec2 drift) {
    float cloud=brush(v*vec2(4.17,9.17)+wind*vec2(0.47,0.291)+u_seed.xy);
    float veil=brush(v*vec2(8.39,26.91)+drift*vec2(0.77,0.243)+u_seed.zw);
    float vapour=brush(v*vec2(17.17,99.71)+wind*vec2(1.437,0.317)+u_seed.xz);
    return vec3(cloud,veil,vapour);
  }
  vec3 dawnExposure(vec3 scene,vec2 v,vec3 atmosphere,vec2 wind) {
    vec2 sun=v-sunAt;
    float radius=u_p.x;
    float dispersion=u_p.z;
    vec3 dusk=gel(u_pal[1]);
    vec3 amber=gel(u_pal[2]);
    vec3 key=gel(u_pal[3]);
    vec3 daylight=mix(vec3(1.0,0.593,0.291),key,0.397);
    float density=0.733*atmosphere.x+0.537*atmosphere.y;
    float sky=smoothstep(0.079,0.157,v.y);
    float veil=sky*smoothstep(0.017,0.093,luma709(scene));
    float edge=smoothstep(0.023,0.079,luma709(scene));
    float aperture=0.693+0.173*wind.y-0.171*density;
    float distance=length(sun);
    float corona=bell(distance/(0.27*radius));
    float scatter=bell(distance/(0.97*radius));
    float tint=smoothstep(0.031,0.19,luma709(scene));
    vec3 film=mix(dusk,amber,tint);
    vec3 image=scene*(vec3(1)+0.311*(film-luma709(film)));
    image*=exp2(-0.541*veil*density+0.239*wind.y*scatter);
    // Thin ice crystals in the sunward cloud deck show a little
    // wavelength separation. The disc itself stays the same size.
    float arc=distance-radius*(0.837+0.077*wind.x);
    float width=dispersion+0.013;
    vec3 halo=dusk*bell((arc-dispersion)/width);
    halo+=amber*bell(arc/width)+key*bell((arc+dispersion)/width);
    image+=halo*veil*max(0.0,0.021+0.033*density);
    image+=daylight*corona*edge*aperture*0.231;
    image+=mix(amber,daylight,0.519)*scatter*edge*aperture*0.079;
    image+=dusk*sky*0.009*max(0.0,0.593+0.673*density);
    // The mist passes behind the island at the foot of the ridge.
    float fog=bell((v.y-0.017-0.007*atmosphere.y)/0.026);
    vec3 mist=mix(vec3(0.357,0.367,0.427),daylight,scatter*0.613);
    float air=exp2(0.77*atmosphere.z+0.79*atmosphere.y);
    return mix(image,mist,fog*edge*min(0.317,0.117*air));
  }
  // A shallow wind-driven ripple field. Project a ray to the plane,
  // then integrate the slopes of crossing wave trains. The smallest
  // ripples broaden the reflected light when the pixel spans a crest.
  vec4 islandWater(vec2 q,float footprint,vec2 wind,float t,float travel) {
    float height=0.793;
    float focal=1.853;
    float elevation=max(0.004,-q.y);
    vec2 towards=vec2(q.x,focal);
    float reach=height/elevation;
    vec2 world=towards*reach;
    float span=footprint*reach*length(towards)/elevation;
    float phase=u_seed.x;
    float frequency=2.971;
    float amplitude=0.00217;
    vec2 axis=turn(u_seed.w)*vec2(1,0);
    vec2 slope=vec2(0);
    float unseen=0.0;
    float complexity=0.71+u_complexity*0.539;
    for(int i=0;i<9;i++){
      vec2 dir=normalize(vec2(axis.x*0.511,0.911+axis.y*0.61));
      float cycles=floor(1.791*sqrt(frequency)+0.83);
      float a=dot(world,dir)*frequency+phase+0.53*sin(dot(world,vec2(-dir.y,dir.x))*frequency*0.437+phase);
      float coverage=1.0-smoothstep(0.37,2.573,frequency*span);
      float crest=swingAt(a,t*cycles,travel);
      slope+=amplitude*dir*crest*coverage;
      unseen+=amplitude*amplitude*(1.0-coverage);
      amplitude*=0.933;
      frequency*=1.433;
      phase+=1.719*float(i)+u_seed.z;
      axis=turn(2.391)*axis;
    }
    float breeze=0.917+0.147*wind.y;
    float eddy=brush(world*vec2(1.673,0.517)+0.831*wind+u_seed.xy);
    float resolved=1.0-smoothstep(0.143,0.731,span);
    slope*=1.0+0.537*eddy*resolved;
    slope.y+=0.0019*resolved*eddy;
    // A cross-breeze roughens short stretches of a long crest. Project
    // these small ripples into logarithmic depth bands so each octave
    // covers the same fraction of the distance to the far bank.
    float band=log(elevation+0.013);
    vec2 crosswind=vec2(39.17*q.x,17.09*band)+u_seed.xy+1.317*wind;
    float cover=1.0-smoothstep(0.181,0.597,footprint*17.09/(elevation+0.013));
    float ripples=brush(crosswind+0.339*eddy*resolved);
    slope+=vec2(0.00077,0.00213)*ripples*cover;
    unseen+=0.00000053*(1.0-cover);
    vec3 n=normalize(vec3(-slope.x*complexity*breeze,1,-slope.y*complexity*breeze));
    vec3 incident=normalize(vec3(q.x,-elevation,focal));
    vec3 reflected=reflect(incident,n);
    vec2 v=reflected.xy*focal/max(0.25,reflected.z);
    v.y=max(0.003,v.y);
    float fresnel=0.021+0.979*pow(1.0-clamp(-dot(n,incident),0.0,1.0),5.0);
    float vista=smoothstep(0.009,0.053,elevation);
    float blur=(0.319+0.657*vista)*2.0*focal*sqrt(unseen+0.000000591)*breeze*complexity;
    return vec4(v,fresnel,blur);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.273,1.031);
    vec2 wind=lampOrbit(u_seed.z+1.17,t,travel);
    vec2 drift=lampOrbit(u_seed.w+0.73,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float horizon=u_p.y;
    float scale=min(min(1.049,0.81/(0.5-horizon)),1.763/aspect);
    float centre=clamp(0.741-0.471*aspect*scale,0.0,0.437);
    vec2 q=vec2(centre,0.0)+vec2(p.x,p.y-horizon)*scale;
    float px=filmPixel()*scale;
    float footprint=opticalPixel()*scale;
    float surface=1.0-smoothstep(-px,px,q.y);
    vec2 sampleAt=q;
    float mirror=1.0;
    float roughness=0.0;
    if(surface>0.0){
      vec4 ray=islandWater(q,footprint,wind,t,travel);
      sampleAt=mix(q,ray.xy,surface);
      mirror=ray.z;
      roughness=surface*ray.w;
    }
    float distance=max(0.0,-q.y);
    float aperture=length(vec2(941.0*px,311.0*roughness));
    vec3 film=islandLight(sampleAt,aperture);
    if(surface>0.0){
      // At grazing angles the reflected image spreads mostly in
      // elevation. Integrate along that axis to keep the cypresses
      // and the island edge recognisable on the far water.
      vec2 dy=vec2(0,0.711*roughness);
      vec3 nearPair=islandLight(sampleAt+dy,aperture)+islandLight(sampleAt-dy,aperture);
      vec3 farPair=islandLight(sampleAt+1.87*dy,aperture)+islandLight(sampleAt-1.87*dy,aperture);
      film=film*0.337+nearPair*0.223+farPair*0.1085;
    }
    vec3 mist=mountainMist(sampleAt,wind,drift);
    vec3 image=dawnExposure(film,sampleAt,mist,wind);
    vec3 key=mix(vec3(1.0,0.597,0.253),gel(u_pal[3]),0.293);
    vec2 fromSun=sampleAt-sunAt;
    float sun=1.0/(1.0+3511.0*dot(fromSun,fromSun));
    float ray=spot(fromSun/vec2(0.139,0.047));
    float core=smoothstep(0.391,0.917,luma709(film))*sun;
    float day=0.89+0.157*wind.y;
    // Warm light spreads along the cloud bank above the ridge.
    image=mix(image,vec3(1.517,0.853,0.491)*luma709(image),0.51*ray);
    image+=key*day*(0.137*sun+0.079*ray)+vec3(2.193,1.781,1.391)*core;
    // Expose the incident sky before applying Fresnel losses. A
    // bottom vignette must not make the reflection outshine the sun.
    float farY=horizon+sampleAt.y/scale;
    float opening=length(vec2(0.631*(fn.x-0.5),1.71*farY));
    float wing=smoothstep(0.223,0.817,opening);
    // A graduated camera filter reduces veiling glare behind the
    // longest centred slides. Keep the disc, narrow its skirt. The
    // reflection sees the same sky as the eye.
    float clearance=smoothstep(0.011,0.243,abs(horizon+sunAt.y/scale));
    float halo=0.239+0.761*clearance;
    float capacity=0.117+0.237*wing*wing+(0.537*sun+0.073*ray)*halo;
    capacity+=1.37*core;
    image*=0.573+0.313*wing+(0.191+0.213*halo)*ray;
    float value=luma709(image)/capacity;
    image*=inversesqrt(1.0+value*value);
    if(surface>0.0){
      float gleam=spot(fromSun/vec2(0.011+0.023*distance,0.031+0.073*distance));
      vec3 water=vec3(0.003,0.007,0.013)+0.007*gel(u_pal[1]);
      float reflected=u_p.w*(0.197+0.677*mirror);
      // Wind patches on the far water change the fraction of
      // microfacets facing the sky at a grazing angle.
      float dz=distance+0.041;
      vec2 fetch=vec2(31.317*q.x,log(dz)*22.13)+u_seed.wx+0.713*wind;
      float fringe=brush(fetch+0.631*drift);
      float detail=1.0-smoothstep(0.151,0.621,footprint*22.13/dz);
      float sheen=0.213*detail*fringe;
      vec3 lake=water*(0.781-0.53*mirror)+image*min(0.977,(0.139+reflected)*(1.0+sheen));
      lake+=key*gleam*reflected*(0.099+0.351*sheen);
      image=mix(image,lake,surface);
    }
    return image+u_pal[0]*0.109;
  }
`;
