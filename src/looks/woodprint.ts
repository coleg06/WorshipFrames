// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// A miniature sea theatre. A carved foreground wave rocks on a pin
// with the tide. Fine hatching, a distant sea, and a printed moon sit
// on successive cards behind it. The open spaces reveal the next layer.
export const WOODBLOCK_WAVES_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  float cutLine(float x,float period,float width,float aa) {
    float edge=abs(fract(x/period)-0.5)*period;
    float stamp=smoothstep(-aa,aa,width-edge);
    return mix(2.0*width/period,stamp,smoothstep(2.91,5.79,period/aa));
  }
  // Lower the outer curl of the inked silhouette through the edge
  // of the stock. Sample the cut face and its shadow on the same curve.
  vec2 printFace(vec2 at) {
    float curl=1.0-smoothstep(0.0,0.279,at.x);
    return at-vec2(0.0,0.327*curl);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float px=opticalPixel();
    vec2 rnd=hash22(u_seed.xz);
    float scale=(u_p.x-0.1)/0.24;
    float swell=u_p.y,ink=(u_p.z-0.015)/0.075;
    float t=lightPhase(),travel=boundedTravel(1.123,1.019);
    vec2 tide=lampOrbit(0.133*u_seed.x,t,travel);
    vec2 wind=lampOrbit(0.173*u_seed.z,-t,travel);
    float fibre=grainField(p,317.73)+0.391*grainField(vec2(0.193*p.x,p.y),113.37);
    float tooth=0.00237*fibre;
    float coast=-0.117+0.047*(rnd.x-0.5);
    float air=p.y-coast;
    float portrait=1.0-smoothstep(0.627,1.413,aspect);
    float gate=min(aspect,3.71);
    vec3 dark=gel(u_pal[1]),blue=gel(u_pal[2]),paper=gel(u_pal[3]);
    vec3 shadow=mix(dark,dispersed(u_pal[1],0.493),0.71);
    vec3 copper=dispersed(u_pal[1],-2.971);
    vec3 moonInk=dye(copper,paper,0.283);
    float grad=exp(-4.17*max(0.0,air));
    float streak=brush(vec2(1.39*p.x+u_seed.y,47.1*air));
    float line=grainField(vec2(0.039*p.x,air),247.0);
    vec3 sky=mix(shadow*0.031,blue*0.171,grad);
    sky*=0.927+0.157*streak+0.187*line;
    vec2 centre=vec2(-gate*(0.239-0.049*portrait),0.197+0.113*rnd.y);
    vec2 moon=p-centre;
    float radius=0.097-0.039*portrait;
    float disc=smoothstep(-px,px,radius-length(moon)+tooth);
    float vapour=brush(vec2(2.17*p.x+0.491*wind.x,53.3*air+u_seed.w));
    float plume=brush(vec2(1.491*p.x+0.371*tide.x,13.411*air+u_seed.y));
    float cloud=smoothstep(0.137,0.219,plume+0.173*vapour+0.711*tooth);
    float veil=0.317+0.391*smoothstep(0.091,0.153,0.419-air);
    float cutout=smoothstep(0.491,0.631,vapour);
    float mask=cloud*(1.0-0.539*cutout);
    sky+=moonInk*0.117*spot(moon/(2.73*radius));
    float moonShade=smoothstep(-radius,0.117*radius,moon.y+0.019*streak+0.163*radius*line);
    vec3 pigment=dye(dispersed(u_pal[1],2.793),moonInk,moonShade);
    float fall=0.91+0.337*streak+0.291*line+0.191*plume;
    sky=mix(sky,pigment*max(0.073,0.43*fall+0.27*moon.y/radius),disc);
    sky=mix(sky,mix(blue,moonInk,0.29)*0.103,veil*mask);
    // Long gouge marks at the horizon. The intervals open up and
    // the reflected moon breaks into wider pools nearer the viewer.
    float aa=px*0.81;
    float depth=max(0.0,-air);
    float slip=0.023*tide.y;
    float density=sqrt(wfDensity());
    float small=brush(vec2(21.37*p.x+wind.y,181.19*air)+u_seed.zy);
    float surf=brush(vec2(9.73*p.x+wind.x,73.17*air)+u_seed.yz);
    float path=moon.x+(0.059+0.61*depth)*surf+slip;
    float glimmer=bell(path*7.35)*smoothstep(-0.071,0.479,small+0.451*surf);
    float swellAt=sin(p.x*11.37+tide.x*1.73+1.113*surf);
    float pressure=0.617+0.431*surf+0.337*small;
    float lines=depth*(1.0+0.103*sin(8.17*p.x+7.91*depth+tide.y));
    lines+=0.0073*surf;
    float hatch=log(1.0+7.31*lines);
    float score=cutLine(hatch,0.079/density,0.007+0.009*ink,max(aa*2.13,fwidth(hatch)*0.49));
    float fadeDepth=exp(-4.19*depth);
    vec3 water=dark*(0.153+0.049*surf)+paper*(0.193*glimmer+0.113*score*pressure);
    water*=0.673+0.327*fadeDepth;
    // Between the rollers, hatch a set of long sloping tongues of foam.
    for(int i=0;i<4;i++){
      float layer=float(i);
      float spring=0.137*u_seed.y+layer*2.391;
      float shoal=brush(vec2(1.471*p.x,0.619+layer)+u_seed.xy);
      float a=15.91*p.x/(1.0+0.291*layer)+spring+1.237*shoal;
      float lift=cos(a+0.731*tide.x)+0.511*sin(1.711*a-0.897*wind.x);
      lift*=0.93+0.491*brush(vec2(p.x*2.13,layer+0.391)+u_seed.yz);
      float rise=0.019+0.039*layer+0.019*layer*layer;
      rise+=0.0037*layer*brush(vec2(7.17*p.x,1.91*layer));
      float curl=sin(1.63*a+1.17*lift+wind.y);
      float deep=air+rise-(0.0073+0.013*layer)*(lift+0.173*curl)*(0.63+0.49*swell);
      float bevel=deep+0.0027*surf+tooth;
      float ridge=penumbra(bevel,0.0017+0.0017*layer);
      float weight=bell((bevel+0.011+0.009*layer)*29.1);
      float contour=bevel*(1.0+0.291*sin(1.619*a+1.037*tide.y))+0.0019*surf;
      float carve=cutLine(contour,(0.00517+0.0031*layer)/density,0.001+0.00107*ink,max(aa,0.639*fwidth(contour)));
      float fold=smoothstep(-aa,aa,-bevel);
      water=mix(water,mix(dark,blue,0.37)*(0.043+0.083*weight)+moonInk*glimmer*0.217,fold);
      water+=paper*pressure*(0.119*weight*carve+ridge*(0.119+0.091*swellAt));
    }
    vec3 scene=mix(sky,water,smoothstep(-aa,aa,-air+tooth));
    // Intersect the sight line with a rigid rocking panel. A small
    // depth offset at the cut edge reveals a sliver of dyed stock.
    vec2 size=vec2(textureSize(u_material,0));
    float wide=smoothstep(1.63,2.77,aspect);
    float height=1.111+0.231*scale+0.191*wide-0.237*portrait;
    float surge=swell*(0.021*tide.x+0.009*wind.y);
    float tilt=0.137+0.113*swell*wind.x;
    float roll=0.017+0.041*swell*tide.y;
    // Leave stock past the bottom left corner throughout the turn.
    float heel=0.577+0.029*scale+0.83*height*(sqrt(0.0001+roll*roll)-roll);
    vec2 foot=vec2(0.5*aspect-0.199*height,-heel+surge);
    vec3 right=vec3(cos(roll),sin(roll),0);
    vec3 up=vec3(vec2(-right.y,right.x)*cos(tilt),sin(tilt));
    vec3 front=cross(right,up);
    vec3 eye=vec3(0,0,3.197);
    vec3 direction=vec3(p,-eye.z);
    float lambda=dot(front,vec3(foot,0)-eye)/min(-0.217,dot(front,direction));
    vec3 local=eye+lambda*direction-vec3(foot,0);
    vec2 block=vec2(dot(local,right),dot(local,up))/height;
    vec2 st=vec2(0.811,1.0)+block*vec2(size.y/size.x,-1.0);
    float printPx=size.y*filmPixel()/height;
    float lod=log2(max(1.0,printPx));
    vec2 axes=vec2(size.y/size.x,-1.0)/height;
    vec2 faceAt=printFace(st);
    vec3 colour=textureLod(u_material,faceAt,lod).rgb;
    float mass=peak3(colour);
    float shape=smoothstep(0.0019,0.029,mass)*step(0.0,st.x);
    vec2 view=vec2(dot(right,direction),dot(up,direction));
    vec2 back=st-0.0067*axes*view/min(-0.217,dot(front,direction));
    vec3 edge=textureLod(u_material,printFace(back),lod).rgb;
    float bevel=smoothstep(0.0019,0.029,peak3(edge))*step(0.0,back.x);
    // Trace from the painted sea towards the moon. The shadow meets
    // the stock at the hinge and separates as the crest tips forward.
    vec3 ray=vec3(-0.419,0.739,1.0);
    vec3 deck=vec3(p-foot,0.0);
    float reach=max(0.0,-dot(front,deck)/dot(front,ray));
    vec3 screen=deck+reach*ray;
    vec2 pen=vec2(0.811,1.0)+axes*vec2(dot(right,screen),dot(up,screen));
    float softness=log2(9.0+139.0*reach);
    float castShadow=peak3(textureLod(u_material,printFace(pen),max(lod,softness)).rgb);
    float shade=step(0.0,pen.x)*smoothstep(0.007,0.421,castShadow);
    scene*=1.0-0.379*shade;
    scene=mix(scene,shadow*0.049,bevel);
    float froth=smoothstep(0.11,0.617,colour.r);
    float cut=log2(0.013+mass);
    float depthInk=exp2(cut*(0.753+0.619*ink));
    vec3 face=mix(shadow,blue,smoothstep(-4.17,-1.371,cut));
    face=mix(face,mix(paper,moonInk,0.239),froth);
    float key=bell((block.x-0.331*wind.y+0.73*block.y)*2.39);
    float pressureInk=0.411+0.573*key;
    float contour=log2((0.031+colour.g)/(0.031+textureLod(u_material,faceAt,max(lod,2.49)).g));
    vec3 wave=face*depthInk*pressureInk*exp2(0.731*contour);
    float curlInk=smoothstep(0.023,0.191,colour.r)*smoothstep(-0.153,0.371,contour);
    wave+=paper*0.231*curlInk*bell((block.x-0.319*tide.y-0.19*block.y)*2.83);
    scene=mix(scene,wave,shape);
    float grain=exp2(0.417*fibre+0.217*line);
    return lanternExposure(scene*grain,vec3(0.0),fn,1.137);
  }
`;
