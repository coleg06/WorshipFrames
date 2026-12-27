// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// Nested loops of bent glass set off a plaster wall. The luminous
// gas, the dark casing, and the wider reflected light have different
// profiles. Only the last of these is carried by the wall texture.
export const HARMONIC_SPIRO_GRID = FOUNDRY + glsl`
  vec2 polar(float a) {
    return vec2(cos(a),sin(a));
  }
  // The two glass tubes sit at fixed offsets along a common normal.
  // Keep both offsets inside the bend radius at the deepest valley.
  float excursion(float radius,float amp,float count,float clearance) {
    float b=radius+0.5*clearance*(count*count+1.0);
    float c=radius*(radius+clearance);
    float limit=c/(b+sqrt(max(0.0,b*b-c)));
    float knee=0.71*limit;
    float excess=max(0.0,amp-knee);
    return min(amp,knee)+excess*(limit-knee)/(limit-knee+excess);
  }
  // The initial point lies on the radial line through the sample.
  // Minimise the distance along the tangent, including curvature so
  // that even a small tube stays round at the ends of a tight bend.
  vec3 glassAt(vec2 q,float a,float phase,float lobes,float radius,float swing,float offset) {
    float theta=a;
    for(int it=0;it<3;it++){
      vec2 axis=polar(theta);
      vec2 ortho=vec2(-axis.y,axis.x);
      vec2 wave=swing*polar(lobes*theta+phase);
      float r=radius+wave.x;
      float dr=-lobes*wave.y;
      vec2 tangent=dr*axis+r*ortho;
      vec2 bend=(-lobes*lobes*wave.x-r)*axis+2.0*dr*ortho;
      vec2 delta=q-r*axis;
      float scale=dot(tangent,tangent);
      float turnBy=dot(delta,tangent)/max(0.37*scale,scale-dot(delta,bend));
      theta+=clamp(turnBy,-0.139,0.139);
    }
    vec2 axis=polar(theta);
    vec2 wave=swing*polar(lobes*theta+phase);
    float r=radius+wave.x;
    vec2 normal=normalize(axis*r+vec2(-axis.y,axis.x)*lobes*wave.y);
    return vec3(sign(offset)*length(q-r*axis),normal);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.139,1.079);
    vec2 m=lampOrbit(0.169*u_seed.z,t,travel);
    vec2 n=lampOrbit(1.319+0.293*u_seed.x,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.531,1.217,aspect);
    vec2 p=framePoint(fn);
    float size=min(0.457,0.463*aspect);
    float angle=0.331+0.049*n.x;
    vec2 center=vec2(min(0.237*aspect,0.477*aspect-size),0.013+0.147*tall);
    center+=size*(0.021*m+0.027*n);
    float squash=0.879+0.071*m.y;
    vec2 sheet=turn(angle)*(p-center)/vec2(size*squash,size);
    float px=opticalPixel();
    float aa=0.739*px/(size*squash);
    vec3 violet=gel(u_pal[1]),pink=gel(u_pal[2]);
    vec3 ice=dispersed(u_pal[3],-0.917);
    vec3 rose=dispersed(u_pal[2],0.691);
    vec3 white=mix(lampColour(),vec3(1.0),0.391);
    vec2 plasterAt=0.5+(turn(0.079)*p+0.019*m)*vec2(0.429,-0.763);
    vec2 wallAt=1.0-abs(mod(plasterAt,2.0)-1.0);
    float mip=log2(max(1.0,763.0*px));
    vec3 plaster=textureLod(u_material,wallAt,mip).rgb;
    float lime=clamp((0.031+luma709(plaster))*2.417,0.217,1.97);
    vec2 grain=plasterAt*1.793;
    float tooth=grainField(grain,171.3)+0.391*grainField(grain,351.9);
    float side=bell((p.x+0.37*p.y+0.717+0.317*m.x)*3.19);
    float dark=bell(length(sheet)*1.19);
    vec3 wall=violet*(0.013+0.031*dark)+ice*(0.017*side);
    float layers=floor(u_p.x+0.5);
    float lobes=floor(u_p.z+0.5);
    float depth=(0.089+0.163*u_p.w)*(1.139-0.073*lobes)*pow(wfDensity(),0.37);
    float gauge=1.491*u_p.y;
    float gap=0.021+0.571*gauge;
    vec3 glass=vec3(0.0);
    float remain=1.0;
    vec3 air=vec3(0.0);
    vec2 parallax=vec2(0.047+0.023*m.x,-0.021+0.019*n.x);
    for(int i=0;i<3;i++) {
      float k=float(i);
      if(k>=layers)break;
      float balance=k-0.5*(layers-1.0);
      float signAt=i==1?-1.0:1.0;
      float phase=0.713*u_seed.y+signAt*(1.373*m.x+0.217*n.y)+2.19*k;
      float radius=0.603+0.081*balance;
      float lift=1.073-0.311*k;
      vec2 q=sheet-lift*parallax;
      float a=atan(q.y,q.x+0.000001);
      float r=length(q);
      if(r<0.117 || r>1.491)continue;
      float swing=excursion(radius,depth,lobes,1.171*(gap+gauge));
      float radial=r-radius;
      float phi=lobes*a+phase;
      float offset=radial-swing*cos(phi);
      float envelope=abs(radial)-swing;
      vec3 hit=vec3(radial,1.0,0.0);
      if(envelope<0.093){
        hit=glassAt(q,a,phase,lobes,radius,swing,offset);
      }
      float energy=0.517+0.483*cos(2.0*a+1.731*k+2.317*n.x);
      float current=0.117+0.71*energy*energy;
      vec3 tint=i==0?ice:(i==1?rose:pink);
      float chroma=0.679+0.317*cos(3.0*a-0.717*k+0.39*m.y);
      tint=mix(violet,tint,chroma);
      vec3 plasma=tint*(0.091+current);
      // A narrow footprint of coloured light on the wall. The
      // penumbra and its offset increase with the physical standoff.
      float spread=0.073+0.119*lift;
      // At greater distances light from adjacent lobes overlaps.
      // Integrate the broad penumbra on the plaster over a short arc.
      float arc=lobes*spread/(1.23*radius);
      float width=spread+0.031;
      float bounce=0.357*bell(offset/width);
      bounce+=0.247*bell((radial-swing*cos(phi-arc))/width);
      bounce+=0.247*bell((radial-swing*cos(phi+arc))/width);
      bounce+=0.0745*bell((radial-swing*cos(phi-2.0*arc))/width);
      bounce+=0.0745*bell((radial-swing*cos(phi+2.0*arc))/width);
      float broad=smoothstep(0.057,0.173,envelope);
      float inner=smoothstep(0.067,0.089,envelope);
      float shade=bell(hit.x/(0.029+0.031*lift))*(1.0-inner);
      float pool=mix(bounce,bell(radial/(width+0.39*swing)),broad);
      float mask=smoothstep(0.117,0.37,r)*(1.0-smoothstep(0.931,1.491,r));
      wall*=1.0-0.317*shade*mask;
      wall+=plasma*(0.293*pool+0.037*bell(radial*3.79))*mask;
      if(inner>=1.0)continue;
      for(int j=0;j<2;j++){
        float signAt=j==0?1.0:-1.0;
        float channel=hit.x-signAt*gap;
        vec2 normal=hit.yz;
        float blur=aa*(1.0+0.137*k);
        float opticalGauge=max(gauge,1.031*blur);
        float rim=abs(channel)-opticalGauge;
        float cover=(1.0-smoothstep(-blur,blur,rim))*gauge/opticalGauge;
        if(cover>0.0) {
          float f=clamp(channel/opticalGauge,-1.0,1.0);
          vec3 tube=vec3(normal*f,sqrt(max(0.0,1.0-f*f)));
          vec3 ray=reflect(vec3(0,0,-1),tube);
          float cone=blur/opticalGauge;
          float shine=softTrace(ray.y-0.57*ray.x-0.179*m.y,0.139,cone);
          float square=studioBox(ray,normalize(vec3(-0.317,0.493,0.713)),0.141,cone);
          float rimLight=softTrace(abs(channel)-0.839*opticalGauge,0.121*opticalGauge,blur);
          float filament=softTrace(channel,0.39*opticalGauge,blur);
          float outerTrack=0.71+0.29*signAt;
          vec3 light=mix(tint,white,0.121+0.517*filament);
          vec3 core=light*(0.117+1.239*filament)*outerTrack*(0.317+1.791*current);
          core+=white*(0.287*shine+1.37*square+0.21*rimLight);
          core+=plasma*rimLight;
          glass+=remain*core*cover;
          remain*=1.0-cover;
        }
        float halo=softTrace(channel,0.031,blur)+0.091*softTrace(channel,0.119,blur);
        air+=plasma*halo*0.103*mask*(1.0-inner);
      }
    }
    vec3 c=glass+air+remain*wall*lime*(0.93+0.23*tooth);
    float gate=length((fn-0.5)*vec2(0.813,1.391));
    float wing=smoothstep(0.137,0.533,gate);
    float lamp=1.0/(0.819+1.171*luma709(0.5*(ice+pink)));
    c*=lamp*(0.459+0.861*wing);
    c+=u_pal[0]*0.47;
    float meter=luma709(c)/(0.133+0.79*wing*wing);
    return c*inversesqrt(1.0+meter*meter);
  }
`;
