// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// Polished porphyry pendants seen from above. Each turns about its
// own vertical suspension. The cable, ferrule and stone share one axis.
export const STELAE = LANTERN_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  float giltLine(float x,float size,float px) {
    return size*inversesqrt(size*size+px*px)*exp(-x*x/(size*size+px*px));
  }
  void pendant(inout vec3 plate,vec2 point,float level,float index,float side,
      vec2 motion,vec2 light,float tilt,vec3 plum,vec3 zinc,vec3 brass){
    float r=1.19*index+u_seed.x+0.831*side;
    float k=0.43+0.57*level;
    float sf=sin(tilt), cf=cos(tilt);
    float size=k*mix(0.637,1.179,smoothstep(0.49,1.691,u_resolution.x/u_resolution.y));
    size*=1.0+0.127*(wfDensity()-1.0);
    vec2 p=point/size;
    float halfW=0.107+0.027*cos(r+u_seed.w);
    float halfD=0.051+0.017*sin(r);
    float halfH=0.293+0.107*sin(1.71*r);
    float angle=0.779+0.291*sin(r+0.73)+0.173*motion.y;
    float sa=sin(angle),ca=cos(angle);
    float px=opticalPixel()/size+0.0091*(1.0-level)*(1.0-level);
    float width=ca*halfW+sa*halfD;
    if(abs(p.x)>width+2.0*px || p.y < -halfH-0.143) return;

    // Intersect the viewing ray with the two pairs of vertical
    // planes. Project the top and bottom along the resulting chord.
    float front=(halfD-p.x*sa)/ca,flank=(halfW+p.x*ca)/sa;
    float nearZ=min(front,flank);
    float farZ=max((-halfD-p.x*sa)/ca,(-halfW+p.x*ca)/sa);
    float edge=width-abs(p.x);
    float crown=p.y-cf*halfH;
    float upper=-crown-sf*farZ,lower=p.y+cf*halfH+sf*nearZ;
    float inside=min(edge,min(upper,lower));
    float power=0.241+1.691*u_p.y;
    float sun=spot((point-vec2(0.197*light.x,0.231*light.y))*vec2(2.19,1.87));
    vec3 lamp=lampColour();
    vec3 rim=mix(brass,lamp,0.37);
    float cover=smoothstep(-px,px,inside);
    if(cover>0.0){
      float top=smoothstep(-px,px,crown+sf*nearZ);
      float left=smoothstep(-px,px,sa*halfD-ca*halfW-p.x);
      float z=min(nearZ,-crown/sf);
      vec3 q=vec3(p.x*ca-z*sa,(p.y+sf*z)/cf,p.x*sa+z*ca);
      float v=halfH-q.y;
      float middle=p.x+ca*halfW-sa*halfD;
      float run=mix(q.x+halfW,q.z-halfD,left);
      vec2 uv=vec2(mix(run,q.x,top),mix(v,q.z,top));
      vec2 st=vec2(0.5+0.209*cos(2.91*r),0.29+0.137*sin(3.7*r))+uv*vec2(0.61,0.67);
      float face=mix(mix(ca,sa,left),sf,top);
      float blur=filmPixel()/size+0.0093*(1.0-level)*(1.0-level);
      float lod=log2(max(1.0,blur*901.0/face));
      vec3 mineral=textureLod(u_material,st,lod).rgb;
      vec3 ground=textureLod(u_material,st,max(lod,4.19)).rgb;
      float crystals=log2((0.011+mineral.r)/(0.011+ground.r));
      float vein=smoothstep(0.269,0.771,mineral.r);
      vec3 N=vec3(mix(sa,-ca,left),0.0,mix(ca,sa,left));
      vec3 eye=normalize(vec3(-0.139*point.x,sf,cf));
      float bevel=giltLine(middle,0.0047,px);
      N=normalize(mix(N,vec3(0.0,1.0,0.0),top)+vec3(0.0,0.0,0.527*bevel));
      vec3 L=normalize(vec3(-0.71+0.67*light.x,0.831+0.571*light.y,0.51));
      float key=max(0.0,dot(N,L));
      vec3 reflection=reflect(-eye,N);
      float strip=reflection.x-0.819*light.x+1.93*point.y-0.197*cos(r);
      float rake=point.y-0.459*point.x+0.27*light.y+0.213*sin(r);
      float window=bell(7.51*rake)+0.419*bell(31.73*(rake+0.18));
      float shine=bell(6.131*strip);
      float scrim=bell(2.91*(strip-0.23));
      float box=bell(9.3*(strip+0.503));
      float lip=giltLine(crown+sf*nearZ,0.0013,px);
      float frame=giltLine(middle,0.0019,px)*(1.0-top);
      float sideLine=giltLine(edge,0.0019,opticalPixel()/size);
      sideLine*=mix(0.137,1.0,level)*(0.27+0.73*key);
      float foot=2.0*halfH-v;
      float band=min(v,foot);
      float cycle=smoothstep(-px,px,0.023-band);
      float fillet=giltLine(band-0.039,0.0017,px);
      float ring=giltLine(band-0.017,0.0023,px);
      float seam=giltLine(band-0.023,0.0043,px);
      float relief=0.71+0.29*bell(3.79*(q.y+0.179*motion.x));
      vec3 body=mix(plum,zinc,0.17+0.29*vein)*(0.009+0.069*key+0.069*sun+0.103*window*key);
      body*=exp2(0.739*crystals)*relief*(1.0-0.71*seam);
      body+=zinc*(0.009+0.061*scrim+0.039*box)*power*sun;
      body+=lamp*(0.049*shine+0.061*vein*(0.19+shine+key))*power;
      body+=mix(plum,lamp,0.271)*window*power*(0.013+0.053*scrim+0.059*shine)*exp2(0.51*crystals);
      body+=rim*vein*(0.017+0.097*window+0.067*shine);
      vec3 trim=mix(brass,rim,0.19+0.43*shine);
      vec3 metal=trim*(0.049+0.241*key+0.313*scrim+0.66*shine+0.461*ring)*power;
      float casting=0.59+0.41*bell((strip+0.097*q.x)*9.3);
      float shineAt=run*13.1+strip+0.69*light.y;
      float polished=bell(4.31*shineAt)+0.71*bell(19.9*(shineAt-0.297));
      metal*=casting*(0.71+0.291*relief)*exp2(0.29*crystals);
      metal+=rim*polished*power*(0.371+0.519*ring);
      metal+=rim*(0.053+0.613*window)*(shine+0.21*key)*power;
      // A raking reflection on the turned cap follows its own axes.
      float sweep=6.71*q.x-4.31*q.z-0.63*light.x+0.41*motion.x;
      float wear=exp2(0.491*crystals);
      float glancing=bell(5.3*sweep)+0.53*bell(21.7*(sweep-0.219));
      float rebate=giltLine(min(halfW-abs(q.x),halfD-abs(q.z))-0.009,0.0027,px);
      vec3 cap=brass*(0.027+0.263*bell(2.79*(sweep+0.531)));
      cap+=rim*(0.617*glancing+0.047*key);
      cap*=wear*power*(1.0-0.719*rebate);
      metal=mix(metal,cap,top);
      float footShadow=spot((q.xz-vec2(0.013,-0.007))*vec2(25.3,49.1));
      vec3 coat=mix(body,metal,max(cycle,fillet))*(1.0-0.769*top*footShadow);
      coat+=rim*(lip+0.53*sideLine+frame)*(0.039+0.213*sun+1.17*window+0.73*shine)*power;
      float scatter=0.21*window*(1.0-level);
      plate=mix(plate,coat*(0.51+0.57*level)+scatter*plate,cover);
    }
    // Turned brass ferrule above the slab, with a flared seating
    // foot and a separate shoulder. The wire disappears into the neck.
    if(abs(p.x)>0.031+px || crown < -0.014-px) return;
    float wire=giltLine(p.x,0.00121,px)*smoothstep(-px,px,crown-0.043);
    vec3 strand=brass*(0.063+0.37*sun)*power;
    plate=mix(plate,strand,wire);
    float height=crown/cf;
    float rad=0.0079+0.0091*(1.0-smoothstep(0.003,0.021,height))
        +0.0071*bell((height-0.003)*157.0)+0.0049*bell((height-0.031)*271.0);
    float arch=sqrt(max(0.0,rad*rad-p.x*p.x))*sf;
    float border=min(rad-abs(p.x),min(crown+arch,0.047-crown+arch));
    float highlight=giltLine(p.x+rad*(0.39-0.53*light.x),0.0037,px);
    float stepLine=giltLine(crown-0.032+arch,0.0029,px);
    float nx=clamp(p.x/rad,-1.0,1.0);
    float nz=sqrt(1.0-nx*nx);
    vec2 lampDir=normalize(vec2(-0.731+0.671*light.x,0.57));
    float roll=max(0.0,dot(vec2(nx,nz),lampDir));
    vec3 socket=brass*(0.031+0.187*roll+0.39*stepLine*roll);
    socket+=rim*(0.037*nz+0.91*highlight*roll);
    plate=mix(plate,socket*power*(0.41+0.61*level),smoothstep(-px,px,border));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float phase=lightPhase(),travel=boundedTravel(1.31,1.061);
    vec2 light=lampOrbit(0.713*u_seed.y,returnPhase(phase),travel);
    vec3 violet=mix(gel(u_pal[1]),lampColour(),0.093);
    vec3 plum=dispersed(u_pal[1],-0.617);
    vec3 zinc=dispersed(u_pal[3],0.471);
    vec3 brass=mix(dispersed(u_pal[3],2.389),lampColour(),0.187);
    vec2 cone=vec2(p.x+0.531*p.y+0.593*light.x,p.y+0.297);
    float pool=spot(cone*vec2(2.31,3.39));
    vec2 wall=vec2(0.51,0.49)+gelPoint(fn)*vec2(0.41,0.731);
    vec3 surface=textureLod(u_material,wall,4.31).rgb;
    float path=p.x+0.71*p.y+0.51*light.x;
    float haze=bell(3.71*(path-0.339))+0.53*bell(7.9*(path+0.139));
    float shaft=bell(19.31*(path-0.112))+0.619*bell(31.7*(path-0.029));
    float reflection=0.031+0.039*pool+0.17*haze+0.037*shaft;
    vec3 wallLight=mix(plum,zinc,0.47+0.29*sin(4.93*path-0.39));
    vec3 plate=violet*(0.009+0.033*pool)+wallLight*reflection*(0.173+surface.r);
    float tilt=0.261+0.057*light.y;
    for(int i=0;i<8;i++){
      float row=float(i/2);
      float side=i%2==0?-1.0:1.0;
      float depth=row/3.0;
      float order=row==0.0?0.0:row==1.0?2.0:row==2.0?1.0:3.0;
      float offset=0.111*aspect+order*(0.107*aspect+0.003);
      offset-=max(0.0,aspect-1.83)*0.077*(1.49-order*0.5);
      float seed=1.79*float(i)+u_seed.z+0.791;
      vec2 motion=lampOrbit(seed,phase,travel);
      float span=0.037+0.179*u_p.x;
      float x=side*offset+0.027*motion.y*min(1.0,aspect);
      float y=0.039+0.139*sin(seed+1.19)+span*motion.x;
      vec2 d=p-vec2(x,y);
      pendant(plate,d,depth,float(i),side,motion,light,tilt,plum,zinc,brass);
    }
    return lanternExposure(plate,vec3(0.0),fn,0.953);
  }
`;