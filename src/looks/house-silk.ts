// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// A traveller in front of a suspended silk drop. The embroidery is
// attached to the moving leading edge. Gather from the rail and let
// the longer folds follow the draw with a lag at the bottom.
export const FLYTOWER = LANTERN_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  struct Drape {
    vec3 body;
    vec3 glint;
  };
  // Project the cloth coordinate s with dx/ds = 1-g*sin(theta)^2.
  // This is monotone even at the tightest gather. Invert that integral
  // to place every thread on its fold, including those seen edge-on.
  vec3 gather(float x,float frequency,float angle,float g){
    float mean=1.0-0.5*g;
    float spacing=0.25*g/frequency;
    float start=sin(2.0*angle);
    float s=x/mean;
    for(int i=0;i<3;i++){
      float turnAt=2.0*(s*frequency+angle);
      float residual=mean*s+spacing*(sin(turnAt)-start)-x;
      s-=residual/(mean+0.5*g*cos(turnAt));
    }
    float q=frequency*s+angle;
    float dx=1.0-g*sin(q)*sin(q);
    float dz=sin(q)*sqrt(g*(1.0+dx));
    return vec3(s,dz/dx,cos(q));
  }
  Drape velvet(vec2 p,float x,float front,vec2 m,vec2 n,float pull){
    float fall=0.5-p.y;
    float arc=0.731*fall+1.319*front;
    float angle=3.71*front+0.291*u_seed.y+arc;
    angle+=0.471*n.x+0.191*m.x+0.371*sin(fall*4.13+u_seed.z);
    float g=0.471+0.067*n.y+0.061*front*pull;
    float freq=mix(18.71,23.17,front)*sqrt(wfDensity());
    vec3 shawl=gather(x,freq,angle,g);
    float s=shawl.x;
    float broad=7.31*s-2.71*p.y+0.67*m.y;
    float fine=2.31*freq*s+0.471*u_seed.x+1.319*p.y;
    float bias=0.291*sin(broad)+0.117*sin(fine);
    bias+=0.137*sin(1.119*freq*s+7.31*fall+0.391*m.y);
    float slope=shawl.y+bias;
    float tilt=0.113*slope*(0.419-0.931*n.x-0.619*fall)+0.097*sin(broad);
    vec3 normal=normalize(vec3(-slope,-tilt,1.0));
    vec3 eye=normalize(vec3(-0.231*p,1.0));
    vec3 ray=reflect(-eye,normal);
    vec2 size=vec2(textureSize(u_material,0));
    // Only the front traveller shows its orphrey. There is a margin
    // of unembroidered cloth on both sides of the stripe.
    float edge=max(0.0,s)*size.y/size.x;
    float field=0.043+0.749*abs(mod((0.27+s*0.617)/0.749,2.0)-1.0);
    float lead=0.023+abs(mod(edge-0.967+0.743,1.486)-0.743);
    float hem=edge<0.967?0.99-edge:lead;
    vec2 st=vec2(mix(field,hem,front),0.029+0.941*fall+0.011*sin(broad));
    float footprint=filmPixel()*size.y*sqrt(1.0+shawl.y*shawl.y);
    float lod=log2(max(1.0,footprint+1.37*(1.0-front)));
    vec3 silk=textureLod(u_material,st,lod).rgb;
    vec3 tone=textureLod(u_material,st,max(3.39,lod)).rgb;
    float tooth=log2((0.007+silk.r)/(0.007+tone.r));
    float nap=exp2(0.63*tooth);
    float filigree=smoothstep(0.013,0.17,silk.g)*front;
    float scale=size.x*filmPixel()/footprint;
    float edging=penumbra((edge-0.009)*scale,0.0031*scale);
    edging+=0.57*penumbra((edge-0.019)*scale,0.0037*scale);
    float satin=0.5+0.5*cos(broad+0.273*m.x);
    float groove=0.53-0.39*shawl.z+0.13*satin;
    float shine=bell((ray.x+0.519*n.x+0.143*p.y+0.13*front)*4.73);
    float reflection=bell((ray.x-0.437*m.y+0.713)*2.71);
    float rim=bell((ray.x+0.391*n.x-0.83)*10.39);
    float oval=bell(1.71*(p.y+0.49*n.y-0.07*s));
    float traverse=bell((p.x+0.53*m.x+0.47*p.y)*2.491);
    float pool=0.23+0.77*traverse+0.271*oval;
    float key=max(0.0,dot(normal,normalize(vec3(-0.691+0.273*m.y,0.439,0.617))));
    float intensity=0.191+1.169*u_p.y;
    vec3 wine=gel(u_pal[1]),ruby=gel(u_pal[2]),shell=gel(u_pal[3]);
    vec3 weave=dispersed(u_pal[1],-0.919);
    vec3 colour=mix(wine,weave,0.39+0.391*satin);
    vec3 c=colour*(0.017+0.031*key+0.047*reflection);
    c+=ruby*(0.027+0.079*oval)*intensity*key;
    c*=nap*groove*(0.531+0.619*pool);
    float soft=bell((ray.x+0.419*n.x+0.323*p.y+0.071*front)*2.39);
    vec3 glint=mix(ruby,shell,0.553)*(soft*0.119+shine*0.23+rim*0.071);
    glint+=lampColour()*(0.067*shine+0.039*rim)*oval;
    glint*=intensity*pool*nap*(0.191+0.71*groove);
    vec3 gold=mix(dispersed(u_pal[3],1.651),lampColour(),0.213);
    float stitchLight=bell((ray.x+0.39*m.y+0.131*sin(73.1*st.y)*filigree)*2.51);
    vec3 braid=mix(gold,lampColour(),0.191+0.491*stitchLight);
    float stitch=filigree+0.209*front*edging;
    vec3 brocade=braid*(0.119+0.419*key)*groove*nap;
    c=mix(c,brocade,clamp(stitch,0.0,1.0));
    glint+=braid*stitch*nap*(0.047+0.629*stitchLight)*pool*intensity;
    return Drape(c,glint);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float draw=u_p.x;
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float phase=lightPhase(),travel=boundedTravel(1.071,1.017);
    float fall=0.5-p.y;
    vec2 motion=lampOrbit(u_seed.x-0.13,phase,travel);
    vec2 lag=lampOrbit(u_seed.x-0.13-0.617*fall,phase,travel);
    vec2 fill=lampOrbit(0.231*u_seed.z+0.371,returnPhase(phase),travel);
    float gatherAt=0.39*motion.x+0.61*lag.x;
    float slide=0.303-0.063*draw+0.117*draw*gatherAt;
    float belly=0.127*fall*fall+0.057*fall*lag.y;
    float edge=aspect*slide+min(1.0,aspect)*(belly-0.053);
    float x=p.x-edge;
    float sway=0.031*fill.x+fall*(0.041*lag.y+0.061*fall);
    Drape back=velvet(p,p.x+sway,0.0,fill,motion,0.0);
    Drape wing=velvet(p,x,1.0,lag,fill,gatherAt);
    float px=opticalPixel();
    float shade=1.0-0.791*smoothstep(-0.041,-0.001,x);
    float gate=smoothstep(-px,px,x);
    vec3 body=mix(back.body*shade,wing.body,gate);
    vec3 shine=mix(back.glint*shade,wing.glint,gate);
    return lanternExposure(body,shine,fn,1.011);
  }
`;