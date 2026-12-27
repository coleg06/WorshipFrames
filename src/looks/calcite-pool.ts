// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { SHALLOWS } from './shallows.js';
import { glsl } from './shared.js';

// Three suspended sheets of calcite above a shallow reflecting pool.
// Use the entry and exit points through the chamfered solid for both
// the silhouette and the path through the translucent mineral.
export const MONOLITHS = LANTERN_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  const float gate=1672.0/941.0;
  float cycle(){ return max(u_osc,u_wind)*u_phase; }
` + SHALLOWS + glsl`
  struct Chord {
    // Clip an inset ray footprint, the central ray and an outset
    // footprint in parallel. Near a corner, different pairs of faces
    // can limit each interval, especially at grazing incidence.
    vec3 entry;
    vec3 leave;
    vec3 filterSpan;
    vec3 front;
    vec3 back;
  };
  void planes(inout Chord hit,vec3 eye,vec3 dir,vec3 axis,float extent){
    float d=dot(dir,axis);
    float sense=d<0.0?-1.0:1.0;
    float inv=1.0/max(0.000001,abs(d));
    float mid=-sense*dot(eye,axis);
    float across=sqrt(max(0.0,dot(axis,axis)-d*d));
    vec3 radius=extent+hit.filterSpan*across;
    vec3 a=(mid-radius)*inv,b=(mid+radius)*inv;
    if(a.y>hit.entry.y)hit.front=-sense*axis;
    if(b.y<hit.leave.y)hit.back=sense*axis;
    hit.entry=max(hit.entry,a);
    hit.leave=min(hit.leave,b);
  }
  mat3 suspension(float yaw,float pitch,float roll){
    vec3 x=vec3(cos(yaw),0,-sin(yaw));
    vec3 z=vec3(sin(yaw),0,cos(yaw));
    vec3 up=vec3(0,1,0);
    vec3 y=cos(pitch)*up+sin(pitch)*z;
    z=cos(pitch)*z-sin(pitch)*up;
    return mat3(cos(roll)*x+sin(roll)*y,cos(roll)*y-sin(roll)*x,z);
  }
  float quietAbs(float value){
    return sqrt(value*value+0.00071);
  }
  vec3 inlet(vec2 p,float level,float light,vec3 indigo,vec3 blue,vec3 white){
    float width=max(gate,u_resolution.x/u_resolution.y);
    float air=max(0.0,p.y+0.15393);
    vec2 st=vec2(0.5+0.991*p.x/width,0.887-1.061*air);
    st=clamp(st,vec2(0.003),vec2(0.997,0.887));
    st.y=(960.0+941.0*st.y)/1901.0;
    vec3 sky=textureLod(u_material,st,level).rgb;
    float cloud=smoothstep(0.031,0.41,sky.g);
    float sun=smoothstep(-0.037,0.171,sky.r-sky.g);
    float glow=bell((st.x-0.71+0.17*light)*4.1);
    vec3 twilight=mix(indigo,blue,0.171+0.79*cloud);
    vec3 lining=mix(twilight,white,0.073+0.193*glow+0.217*sun);
    vec3 day=sky*sky*(0.031+0.103*glow);
    return day*2.31+lining*(0.009+0.47*sky.g*sky.g+0.091*sun);
  }
  void calcite(inout vec4 image,vec3 eye,vec3 ray,vec3 centre,mat3 basis,
      vec3 radius,float angle,float fog,vec2 light,vec3 indigo,vec3 cyan,vec3 white){
    vec3 offset=centre-eye;
    float proj=dot(offset,ray);
    vec3 closest=offset-ray*proj;
    if(proj<0.0||dot(closest,closest)>dot(radius,radius)+0.017) return;
    vec3 start=-offset*basis;
    vec3 dir=ray*basis;
    float fillet=(0.027+0.173*u_p.z)*radius.z;
    float px=max(0.71,proj)*opticalPixel()/2.37+fog;
    Chord hit=Chord(vec3(0),vec3(50),vec3(-px,0.0,px),vec3(0),vec3(0));
    planes(hit,start,dir,vec3(1,0,0),radius.x);
    planes(hit,start,dir,vec3(0,1,0),radius.y);
    planes(hit,start,dir,vec3(0,0,1),radius.z);
    if(hit.entry.z>=hit.leave.z) return;
    planes(hit,start,dir,vec3(1,0,1),radius.x+radius.z-fillet);
    planes(hit,start,dir,vec3(1,0,-1),radius.x+radius.z-fillet);
    planes(hit,start,dir,vec3(0,1,1),radius.y+radius.z-fillet);
    planes(hit,start,dir,vec3(0,1,-1),radius.y+radius.z-fillet);
    planes(hit,start,dir,vec3(1,1,0),radius.x+radius.y-fillet);
    planes(hit,start,dir,vec3(1,-1,0),radius.x+radius.y-fillet);
    vec3 gap=hit.leave-hit.entry;
    if(gap.z<=0.0 || hit.leave.y<=0.0 || hit.entry.y>=50.0) return;
    float path=gap.y;
    float support=path<0.0?gap.z-path:path-gap.x;
    float cover=gap.x>0.0?1.0:smoothstep(-1.0,1.0,path/max(0.000001,support));
    if(cover<=0.0)return;
    float first=dot(hit.front,dir),last=dot(hit.back,dir);
    float gradient=length(hit.front*last-hit.back*first);
    float distanceIn=-path*first*last/max(0.0001,gradient);
    float depth=clamp(hit.entry.y,hit.entry.z,hit.leave.z);
    vec3 point=clamp(start+dir*depth,-radius,radius);
    vec3 margin=radius-abs(point);
    float a=min(margin.x,margin.y),b=max(margin.x,margin.y);
    float midFace=max(a,min(b,margin.z));
    float edge=1.0-smoothstep(fillet-0.73*px,fillet+0.73*px,midFace);
    vec3 local=normalize(hit.front);
    vec3 normal=basis*local;
    vec3 reflection=reflect(ray,normal);
    float face=abs(first)/length(hit.front);
    float thickness=clamp(path/(radius.z*2.0),0.0,3.31);
    vec2 delta=vec2(point.x-point.z*0.741,point.y+point.z*0.073);
    delta.x*=cos(angle)>0.0?1.0:-1.0;
    vec2 st=0.5+vec2(0.187*sin(angle),0.059*cos(angle))+vec2(0.797,-0.819)*delta;
    st.y=clamp(st.y,0.019,0.977)*(941.0/1901.0);
    float footprint=filmPixel()*941.0*max(1.0,depth)/2.37;
    float lod=log2(max(1.0,(footprint+fog*891.0)/max(0.073,face)));
    vec3 stone=textureLod(u_material,st,lod).rgb;
    vec3 cloud=textureLod(u_material,st,max(4.93,lod)).rgb;
    float impurity=log2((0.013+stone.b)/(0.013+cloud.b));
    float density=(1.31-stone.g)*(0.81+0.291*cloud.r);
    float transmission=exp(-2.137*density*thickness);
    float dust=exp2(1.341*impurity);
    float grain=exp2(3.97*(stone.g-0.47));
    float vein=smoothstep(0.013,0.113,stone.r-stone.b);
    float height=point.y/radius.y;
    float crossLight=height*0.619+point.x*1.81+0.613*light.y;
    float window=bell(3.71*(crossLight-0.19));
    float rayLight=bell((reflection.x+0.53*light.x+height*0.23)*4.31);
    float direct=max(0.0,dot(normal,normalize(vec3(-0.73+0.39*light.x,0.73,0.571))));
    float source=0.019+0.371*rayLight+0.697*window+0.371*direct;
    float skyLine=bell((reflection.y+0.161)*15.7);
    float strip=reflection.x-0.73*reflection.y+0.439*light.x+0.671*height;
    float lightbox=bell(6.37*strip)+0.431*bell(23.1*(strip-0.231));
    float seam=bell((crossLight-0.51)*13.71);
    float corner=bell((crossLight+0.29)*11.79);
    float attenuation=0.53+0.53*smoothstep(-1.31,0.0,centre.z);
    float key=0.231+1.37*u_p.w;
    float polished=1.0-face;
    float mirror=0.021+0.731*polished*polished*polished;
    float diffuser=bell((height-0.831)*2.19)+0.51*bell((height+0.913)*3.17);
    float split=height+0.417*light.y+0.29*local.x+0.71*sin(angle);
    vec3 body=mix(indigo,cyan,smoothstep(-0.731,0.631,split));
    vec3 milk=mix(cyan,white,0.19+0.53*stone.r);
    float through=0.021+0.173*direct+0.213*window+0.117*diffuser;
    vec3 inner=body*through*dust*grain;
    inner+=body*grain*grain*transmission*(0.431*window+0.173*seam);
    inner+=milk*(0.019+0.219*window+0.09*corner)*transmission*dust;
    inner+=milk*(0.039+0.219*seam)*vein;
    inner+=mix(cyan,white,0.11)*key*exp(-17.13*(height+1.0))*grain*(0.061+0.671*lightbox);
    inner+=mix(white,body,0.69)*pow(abs(stone.r),4.13)*dust*0.419;
    inner*=0.231+0.769*(0.319+0.681*abs(local.z));
    vec3 rim=mix(white,cyan,0.31*face)*source;
    vec3 coat=inner+mirror*rim*(0.117+0.897*lightbox);
    float blade=bell(distanceIn/(0.00217+px));
    float hair=bell((midFace-fillet)/(0.00139+px));
    vec3 glint=mix(white,cyan,0.49);
    float litEdge=0.219+0.781*direct;
    vec3 fleck=mix(glint,body,0.79*(1.0-lightbox));
    coat=mix(coat,coat*0.63+fleck*litEdge*key*(0.027+1.39*lightbox+1.37*seam+0.39*corner),edge);
    coat+=mix(white,cyan,0.39)*hair*litEdge*key*(0.093+0.379*window+0.57*lightbox);
    coat+=rim*blade*key*litEdge*(0.41+0.591*window)*smoothstep(0.0,px,path);
    coat+=white*lightbox*window*0.19*key+glint*skyLine*(0.041+0.191*mirror);
    float haze=clamp(-centre.z*0.173,0.0,0.39);
    vec3 solid=coat*attenuation+mix(cyan,indigo,0.47)*haze*0.087;
    image=mix(image,vec4(solid,1),cover);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float scale=sourceRadius();
    float phase=lightPhase(),travel=boundedTravel(1.19,1.037);
    vec2 m=lampOrbit(1.37+0.19*u_seed.y,phase,travel);
    vec2 n=lampOrbit(1.31+0.173*u_seed.w,returnPhase(phase),travel);
    vec3 indigo=gel(u_pal[1]),cyan=gel(u_pal[2]),white=lampColour();
    vec3 blue=dispersed(u_pal[1],-0.531);
    vec3 eye=vec3(0,0.153,2.571);
    vec3 ray=normalize(vec3(p.x,p.y+0.097,-2.37));
    float air=p.y+0.097;
    float line=p.x+0.49*p.y-0.391*n.x;
    float sky=bell((air-0.271)*3.11)*bell(1.93*line);
    float level=log2(max(1.0,941.0*filmPixel()));
    vec3 c=inlet(p,level,n.x,indigo,blue,white);
    vec3 mirrorSky=c;
    float belowBank=-air/2.37;
    float rise=0.153/6.37;
    float waterline=smoothstep(rise-0.0037,rise+0.0037,belowBank);
    vec3 plane=eye;
    vec3 reflected=ray;
    float crest=0.0,fresnel=0.0;
    if(waterline>0.0){
      float horizon=0.5+0.097/2.37;
      vec2 q=vec2(0.5+p.x/(2.37*gate),horizon+max(rise,belowBank));
      MirrorRay pool=poolRay(q,horizon+rise,rise,4.91,0.47,0.439,0.817,1.17,true);
      plane=eye+ray*(0.153/max(0.0001,-ray.y));
      vec3 bank=6.37*vec3((pool.hit.x-0.5)*gate,horizon-pool.hit.y,-1.0);
      reflected=normalize(bank-(plane-eye));
      fresnel=pool.fresnel;
      crest=pool.foam;
      vec2 hit=vec2((pool.hit.x-0.5)*gate,0.5-pool.hit.y)*2.37;
      mirrorSky=inlet(hit,level+1.37+0.39*abs(crest),n.x,indigo,blue,white);
    }
    float mist=brush(vec2(2.71*p.x,7.91*abs(air))+u_seed.zw+0.39*n);
    float night=brush(vec2(5.37*p.x,21.91*abs(air))+u_seed.xy+0.671*m+0.439*mist);
    float haze=bell(6.39*air)*smoothstep(-0.67,0.73,mist+0.471*night);
    c+=mix(blue,cyan,0.27)*haze*(0.009+0.011*sky);
    vec4 water=vec4(mirrorSky*(0.53+0.271*fresnel)+blue*(0.007+0.017*crest*crest),1);
    vec4 solids=vec4(0);
    float mirrorFog=0.0033+0.0017*abs(crest);
    for(int j=0;j<3;j++){
      float k=float(j);
      float shift=0.193*u_seed.x+1.719*k;
      vec2 move=lampOrbit(shift,phase,travel);
      float drift=0.017+0.143*u_p.y;
      float lane=j==0?-0.573:(j==1?0.613:0.23);
      float offset=lane*aspect;
      if(j==1)offset*=1.047+0.111*(1.0-scale);
      float deck=j==0?-1.73:(j==1?-1.19:0.0);
      float height=(j==0?0.307:(j==1?0.219:0.253))*(0.619+0.381*u_p.x);
      float thickness=j==2?0.083:0.063;
      float width=j==2?0.143:0.109;
      vec3 size=scale*vec3(width,height,thickness)*(j==2?1.0:0.627+0.739*u_complexity);
      float yaw=1.37+0.351*move.y-0.981*k-0.191*m.y;
      float tilt=0.071+0.059*move.x;
      float banking=(j==0?-0.091:0.047)+0.061*move.y;
      mat3 basis=suspension(yaw,tilt,banking);
      float lift=dot(size,vec3(quietAbs(basis[0].y),quietAbs(basis[1].y),quietAbs(basis[2].y)));
      float floorY=0.077+0.043*move.x+0.009*n.y+0.027*(2.0-k);
      float x=offset+scale*drift*(0.691*move.x+0.37*n.x);
      vec3 pivot=vec3(x,floorY+lift,deck+0.063*move.y);
      vec2 foot=plane.xz-pivot.xz;
      float contact=spot(foot*vec2(3.53/scale,2.71));
      float wake=bell(foot.x*4.17/scale)*bell((foot.y-0.171)*1.43);
      vec2 rimPoint=pivot.xy-eye.xy-vec2(0,0.43*lift);
      vec2 screen=2.37*rimPoint/(eye.z-pivot.z);
      float fall=spot((vec2(p.x,air)-screen)*vec2(4.31,5.17)/scale);
      float halo=0.039+0.137*u_p.w;
      c+=cyan*halo*fall*(0.139+0.069*move.y);
      if(waterline>0.0){
        vec3 reflection=mix(indigo,cyan,0.49+0.391*move.y);
        float flicker=smoothstep(-0.471,1.39,crest);
        float sparkle=bell(21.1*(reflected.y-0.119+0.047*move.y));
        water.rgb+=reflection*(0.017+0.191*flicker*flicker+0.123*sparkle)*wake;
        water.rgb*=1.0-0.47*contact;
        calcite(water,plane,reflected,pivot,basis,size,shift,mirrorFog,n,indigo,cyan,white);
      }
      calcite(solids,eye,ray,pivot,basis,size,shift,0.0047*(2.0-k),n,indigo,cyan,white);
    }
    c=mix(c,water.rgb*(0.413+0.417*fresnel),waterline);
    c=c*(1.0-solids.a)+solids.rgb;
    return exposeGel((0.37+0.841*smoothstep(0.007,0.219,peak3(c)))*c+u_pal[0]*0.39,fn);
  }
`;