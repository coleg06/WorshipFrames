// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A coloured strip light with a long frosted diffuser, a narrow white
// return and a darker flag. Sample this same room through every facet.
const SOFT_BOX = SPECTRAL_LIGHT + glsl`
  vec3 stripLight(float ray,float spread,vec3 gelA,vec3 gelB,vec3 source){
    float smoothRay=ray/(0.173+spread);
    float soft=bell(smoothRay);
    float side=bell((ray+0.371)/(0.071+spread));
    float sheen=grazing(0.019-ray,0.017+spread,0.071+spread);
    float flag=1.0-0.841*bell((ray+0.149)/(0.063+spread));
    vec3 guide=gelA*(0.031+0.237*soft+0.437*side);
    guide+=gelB*(0.017+0.153*bell((ray-0.417)/0.317));
    return guide*flag+source*sheen*0.369;
  }
  vec2 boxOrbit(vec2 uv){
    float tall=1.0-smoothstep(0.57,1.53,u_resolution.x/u_resolution.y);
    return gelPoint(uv)*vec2(1.0+0.99*tall,1.0);
  }
  float aperture(vec2 fn){
    float zone=length((fn-vec2(0.5))*vec2(1.131,2.21));
    return 0.231+0.819*smoothstep(0.17,0.671,zone);
  }
`;

// Five longitudinal facets and two sloping crowns. Track the two
// planes that bound the ray, including their outward-facing normals.
export const SHARDS = SOFT_BOX + glsl`
  struct Cut {
    vec4 enter;
    vec4 leave;
    vec4 adjacentIn;
    vec4 adjacentOut;
  };
  void clipPlane(inout Cut cut,vec3 normal,float offset,vec3 p,vec3 ray){
    float speed=dot(normal,ray);
    float side=speed<0.0?-1.0:1.0;
    float travel=side*(offset-dot(p,normal))/max(abs(speed),0.00001);
    vec4 plane=vec4(normal,travel);
    if(speed<0.0){
      if(travel>cut.enter.w){cut.adjacentIn=cut.enter;cut.enter=plane;}
      else if(travel>cut.adjacentIn.w)cut.adjacentIn=plane;
    }else{
      if(travel<cut.leave.w){cut.adjacentOut=cut.leave;cut.leave=plane;}
      else if(travel<cut.adjacentOut.w)cut.adjacentOut=plane;
    }
  }
  float facetCover(vec4 face,vec4 other,vec3 ray,float pixel){
    // Project the two competing hit distances into the image plane.
    // A cut edge occupies one pixel even when seen at a sharp angle.
    vec3 a=face.xyz/max(0.0001,abs(dot(face.xyz,ray)));
    vec3 b=other.xyz/max(0.0001,abs(dot(other.xyz,ray)));
    float edge=abs(face.w-other.w)/clamp(length(a-b),0.031,7.0);
    float blend=0.5*(1.0-smoothstep(0.0,pixel,edge));
    return blend;
  }
  Cut jewel(vec3 p,vec3 ray,float width,float height,float cutAngle){
    vec4 start=vec4(0,0,1,-20000.0),end=vec4(0,0,-1,20000.0);
    Cut cut=Cut(start,end,start,end);
    for(int j=0;j<5;j++){
      float a=cutAngle+float(j)*TAU/5.0;
      vec3 face=vec3(cos(a),0.0,sin(a));
      clipPlane(cut,face+vec3(0,0.037,0),width,p,ray);
      clipPlane(cut,face*1.239+vec3(0,1,0),height,p,ray);
      clipPlane(cut,face*0.839-vec3(0,1,0),0.791*height,p,ray);
    }
    return cut;
  }
  // Large tinted soft boxes with cutouts, visible both in reflection
  // and through the back of the crystal. Defocus follows the subject.
  vec3 sunset(vec3 ray,vec3 hit,vec3 pigment,vec3 edge,vec3 white,vec2 m,float blur){
    float a=dot(ray,vec3(0.713,0.91,0.319))+1.719*hit.y+0.351*m.y;
    float b=dot(ray,vec3(0.913,-0.791,-0.471))+0.713*hit.x-0.771*hit.y-0.411*m.x;
    vec3 light=stripLight(a,blur,pigment,edge,white);
    light+=stripLight(b+0.139,blur,edge,pigment,white)*0.671;
    light*=0.391+0.531*smoothstep(-0.53,0.871,ray.y+0.5*m.x);
    return light+edge*bell((b+0.39)/0.317)*0.173;
  }
  // Blend the light from both faces. A normal halfway between cut
  // faces points at the wrong source and can flash as a ridge moves.
  struct Room {
    vec3 tint;
    vec3 base;
    vec3 plum;
    vec3 ruby;
    vec3 orange;
    vec3 amber;
    vec3 white;
    vec2 key;
    vec2 fill;
    float focus;
    float pixel;
  };
  vec4 backLight(vec3 normal,vec3 inside,vec3 p,Room env){
    float cosine=dot(inside,normal);
    float trapped=1.0-smoothstep(0.773,0.873,cosine);
    vec3 beam=refract(inside,-normal,1.567);
    vec3 rear=sunset(beam,p,env.ruby,env.orange,env.amber,env.fill,env.focus);
    vec3 bounce=sunset(reflect(inside,normal),p,env.ruby,env.orange,env.amber,env.fill,env.focus);
    return vec4(mix(rear,bounce,trapped),trapped);
  }
  vec4 faceLight(vec3 front,vec3 hit,vec3 view,vec3 cut,Room env){
    vec3 inside=refract(view,front,1.0/1.567);
    Cut tail=jewel(hit,inside,cut.x,cut.y,cut.z);
    float path=clamp(tail.leave.w,0.0,2.0*cut.y);
    vec3 exitPoint=hit+inside*path;
    vec4 rear=backLight(normalize(tail.leave.xyz),inside,exitPoint,env);
    float portion=facetCover(tail.leave,tail.adjacentOut,inside,env.pixel);
    if(portion>0.0){
      vec3 normal=normalize(tail.adjacentOut.xyz);
      rear=mix(rear,backLight(normal,inside,exitPoint,env),portion);
    }
    float rim=1.0-abs(dot(front,view));
    float fresnel=0.049+0.951*pow(clamp(rim,0.0,1.0),5.0);
    vec3 passing=exp((env.tint-vec3(1.0))*path*(5.371+4.317*u_complexity));
    vec3 room=sunset(reflect(view,front),hit,env.tint,env.plum,env.white,env.key,env.focus);
    vec3 tinted=passing*(rear.rgb*mix(0.47,0.839,rear.w)+env.base*mix(0.619,0.17,rear.w));
    vec3 light=tinted+room*(0.531+0.731*fresnel);
    light*=0.37+1.49*smoothstep(0.019,0.481,peak3(light));
    float high=bell((exitPoint.x+0.31*hit.y-0.131*env.fill.x)/0.037);
    light+=mix(env.amber,env.white,0.37)*high*peak3(rear.rgb)*0.73;
    return vec4(light,0.039+0.739*peak3(room)+0.473*peak3(rear.rgb));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.233,1.037);
    vec2 m=lampOrbit(u_seed.x+2.217,t,travel);
    vec2 n=lampOrbit(u_seed.z+1.173,-t,travel);
    vec2 p=framePoint(fn);
    float ratio=u_resolution.x/u_resolution.y;
    float wide=max(0.0,ratio-1.791);
    float shift=0.397*wide;
    float zoom=1.0+0.219*(1.0-smoothstep(0.61,1.73,ratio));
    p*=zoom;
    float aa=zoom*1.113*opticalPixel();
    vec3 ruby=gel(u_pal[1]),tangerine=gel(u_pal[2]);
    vec3 plum=dispersed(u_pal[1],-0.671),amber=gel(u_pal[3]),white=lampColour();
    float shaft=bell((p.x+0.371*p.y+0.39*m.x-0.351)/0.213);
    float upper=spot((p-vec2(-0.591-shift+0.191*m.x,0.491))*vec2(3.1,4.171));
    float lower=spot((p-vec2(0.731+shift+0.19*n.y,-0.421))*vec2(2.531,3.639));
    vec3 c=plum*(0.019+0.19*upper)+tangerine*(0.009+0.189*lower)+ruby*(0.007+0.093*shaft);
    vec3 shine=vec3(0);
    for(int i=0;i<9;i++){
      float k=float(i),f=k/8.0,side=i%2==0?1.0:-1.0;
      vec2 seed=hash22(vec2(k+0.391,u_seed.y));
      float lift=sin(1.71*k+0.917*m.x-0.59*n.y);
      float tumble=0.39*m.x+0.217*n.y+0.39*lift;
      float depth=0.471+0.529*f;
      float focus=0.023*(1.0-smoothstep(0.0,0.461,f));
      float px=aa+focus;
      float angle=0.471+0.127*side+0.519*(seed.y-0.5)+0.191*tumble;
      float bank=fract(0.319*floor(k*0.5)+0.219+0.137*seed.x);
      float reach=min(1.0,0.231+0.43*ratio);
      vec2 center=vec2(side*((0.191+0.731*bank)*reach+shift*(0.571+0.813*bank)),0.93*(seed.y-0.5)-0.113*side);
      center.x+=side*0.091*(1.0-smoothstep(0.561,1.09,ratio));
      center+=depth*vec2(0.117*m.x-0.077*n.x,0.231*lift+0.093*m.y);
      vec2 q=turn(angle)*(p-center);
      float width=(0.171+0.217*seed.y)*depth*u_p.y/u_p.x;
      float height=0.139+0.117*seed.x+0.271*depth;
      float cut=0.371*k+0.237*lift+0.139*m.x;
      float tilt=0.197*side+0.093*n.y;
      float bound=max(abs(q.x)-1.49*width,abs(q.y)-height-width);
      if(bound>0.173)continue;
      vec3 o=vec3(q,0),view=vec3(0,0,-1);
      o.yz=turn(tilt)*o.yz;
      view.yz=turn(tilt)*view.yz;
      // Expand the solid by a subpixel, then filter inwards. Exterior
      // rays never see a reflection from an infinitely extended plane.
      vec3 shape=vec3(width+0.73*px,height+0.917*px,cut);
      Cut crystal=jewel(o,view,shape.x,shape.y,shape.z);
      float span=crystal.leave.w-crystal.enter.w;
      if(span<=0.0)continue;
      vec3 gradient=crystal.enter.xyz/min(-0.00001,dot(crystal.enter.xyz,view))
                   -crystal.leave.xyz/max(0.00001,dot(crystal.leave.xyz,view));
      // At grazing incidence a tiny distance on screen spans a long
      // path through glass. Keep the projected footprint unbounded.
      float distanceToEdge=span/max(length(gradient),1.0);
      float mask=smoothstep(0.0,1.57*px,distanceToEdge);
      vec3 tint=dye(plum,tangerine,0.171+0.691*seed.y);
      Room env=Room(tint,c,plum,ruby,tangerine,amber,white,m,n,focus,1.51*px);
      vec3 hit=o+view*clamp(crystal.enter.w,-height,height);
      float part=facetCover(crystal.enter,crystal.adjacentIn,view,env.pixel);
      vec4 light=faceLight(normalize(crystal.enter.xyz),hit,view,shape,env);
      if(part>0.0){
        vec3 facet=normalize(crystal.adjacentIn.xyz);
        light=mix(light,faceLight(facet,hit,view,shape,env),part);
      }
      float line=penumbra((distanceToEdge-0.937*px)/zoom,0.0023+focus)*0.0031/(0.0031+focus);
      vec3 key=mix(tint,white,0.57)*line*light.w;
      key+=tint*bell(distanceToEdge/(0.023+focus))*light.w*0.17;
      key*=smoothstep(0.0,0.941*px,distanceToEdge);
      c=mix(c,light.rgb,mask*depth);
      shine=shine*(1.0-0.791*mask)+key;
    }
    float veil=aperture(fn);
    return negativeLight(c*veil,shine*veil,fn);
  }
`;

// A stack of smoked filters. The image retained through a filter
// depends on distance through its coating. Catch the strip box again
// in the polished lip a few millimetres below the first reflection.
export const PLANES = SOFT_BOX + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.231,1.067);
    vec2 m=lampOrbit(u_seed.y+2.591,t,travel);
    vec2 n=lampOrbit(u_seed.w+1.217,-t,travel);
    vec2 p=boxOrbit(fn);
    vec3 violet=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 blue=dispersed(u_pal[1],-0.991),pale=lampColour();
    float roof=spot((p-vec2(-0.39+0.271*m.y,0.517))*vec2(2.53,4.913));
    float bed=spot((p-vec2(0.531+0.311*n.y,-0.493))*vec2(2.17,3.971));
    vec3 c=blue*(0.017+0.139*roof)+copper*(0.019+0.219*bed);
    vec3 caustic=vec3(0);
    float aa=0.917*opticalPixel();
    float scale=u_p.x*(0.793+0.411*u_complexity)/3.0;
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0,hand=i%2==0?1.0:-1.0;
      float phase=0.493+1.131*k;
      float axis=hand*(0.231+0.413*z)+0.191+0.139*cos(phase+0.371*n.y);
      vec2 camera=vec2(0.247*m.x,0.137*n.y)*(z-0.27);
      vec2 q=turn(axis+0.13*m.y*z)*(p-camera);
      float lift=0.147*sin(phase+0.671*m.y)+0.057*n.x;
      float gap=0.279+0.393*z;
      float y=q.y-hand*(lift+gap/scale);
      float width=(0.291+0.137*sin(phase+0.317*m.y))*u_p.y;
      float d=abs(y)-width;
      float focus=0.031*pow(1.0-z,3.0);
      float px=aa+focus;
      float mask=1.0-smoothstep(-px,px,d);
      float sweep=q.x+hand*y*0.873+0.171*k+0.591*m.x-0.37+0.371*n.y;
      float key=bell(sweep/0.171);
      float warm=0.5+0.49*sin(phase-0.719*n.x);
      vec3 tint=i%2==0?dye(blue,violet,warm):dye(copper,violet,0.271*warm);
      vec3 glass=stripLight(sweep,focus,tint,blue,pale);
      float oblique=0.511+0.347*sin(phase+0.39*m.x);
      float thickness=0.017+0.019*oblique;
      float edge=1.0-smoothstep(0.0,thickness+px,abs(d));
      float density=0.731+0.211*y/width;
      float reflection=bell((d+0.141*width)/(0.731*width));
      vec3 transmission=exp(-max(0.0,density)*(vec3(1.0)-tint)*(0.453+1.239*oblique));
      vec3 flag=c*transmission*0.891;
      flag+=tint*(0.009+0.103*reflection+0.051*key);
      flag+=glass*(0.331+0.217*edge+0.231*oblique);
      float rim=penumbra(d+0.003,0.0027+focus);
      float ghost=penumbra(d+thickness,0.0023+focus);
      float shine=0.117+0.871*key+0.393*bell((sweep-0.237)/0.37);
      float area=0.006/(0.006+focus);
      vec3 lip=mix(pale,tint,0.331)*rim*shine*area;
      lip+=mix(copper,tint,warm)*ghost*shine*area*0.437;
      lip+=tint*edge*shine*(0.171+0.557*oblique);
      lip+=glass*bell((d-0.017)/(0.051+focus))*0.171;
      float dust=1.0+0.071*grainField(vec2(q.x,y),181.0);
      c=mix(c,flag*dust,mask);
      caustic=mix(caustic,caustic*transmission,mask)+lip;
    }
    float veil=aperture(fn);
    return negativeLight(0.87*c*veil,caustic*veil*veil,fn);
  }
`;
