// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// Gilded star chart with four independent celestial indicators. The
// supporting rings, hour divisions and polished planets all cast
// shadows on the enamel. The small sun belongs to the stationary dial.
export const CLOCKWORK = FOUNDRY + GLINT_ZONE + glsl`
  vec3 dialAt(vec2 point,float width) {
    float r=length(point);
    float band=smoothstep(0.217,0.41,r);
    float edge=smoothstep(0.771,0.857,r);
    vec2 origin=mix(vec2(622,603),vec2(615,615),band);
    vec2 rim=mix(origin,vec2(617.0,622.0),edge);
    vec2 axes=mix(vec2(603.0,610.0),vec2(606.0,615.0),edge);
    vec2 uv=(rim+vec2(1,-1)*axes*point)/1254.0;
    float lod=log2(max(1.0,611.0*width));
    return textureLod(u_material,uv,lod).rgb;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(), travel=boundedTravel(1.071,1.093);
    vec2 m=lampOrbit(0.19*u_seed.z,t,travel);
    vec2 n=lampOrbit(1.171+u_seed.y,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.571,1.393,aspect);
    float wide=smoothstep(1.971,4.791,aspect);
    float radius=u_p.x*mix(1.071,1.519,wide)*mix(1.0,0.937*aspect,tall);
    vec2 center=vec2((1.0-tall)*0.237*aspect,-0.121-0.067*tall);
    center+=radius*vec2(0.039*m.x,0.047*n.y);
    vec2 p=framePoint(fn);
    vec2 shot=turn(-0.191+0.039*n.x)*(p-center)/radius;
    float view=0.237+0.157*n.x;
    vec2 ray=vec2(sin(view),0.193*m.y);
    vec2 q=shot/vec2(cos(view),1.0);
    q/=max(0.639,1.0-dot(q,ray)*0.157);
    float r=length(q);
    float angle=atan(q.y,q.x+0.000001);
    float px=opticalPixel()/radius;
    float focus=abs(dot(ray,q)+0.093*n.y);
    float blur=length(vec2(px,0.053*focus*focus));
    float tilt=angle+0.271*m.x;
    vec3 blue=gel(u_pal[1]),red=gel(u_pal[2]),hot=gel(u_pal[3]);
    vec3 gold=mix(hot,vec3(1.0,0.417,0.113),0.751);
    vec3 silver=mix(lampColour(),vec3(1),0.47);
    vec3 iron=mix(blue,red,0.17);
    float left=spot(vec2((p.x+0.671-0.137*n.y)*1.71,(p.y-0.19)*2.39));
    vec3 c=iron*(0.011+0.039*left)*(0.817+0.183*brush(p*11.3+m*0.13));
    // The far end of the same mount, well out of focus.
    float echo=length(q+vec2(2.873,-0.617)+0.27*ray);
    float side=bell(4.91*(echo-1.371))+0.37*bell(11.73*(echo-1.691));
    c+=gold*side*left*0.071+red*0.019*left;
    float burn=0.0;
    if(r<1.31) {
      float sideR=length(q-0.19*ray);
      float groove=softTrace(sideR-0.99,0.0037,blur);
      float polish=0.093+0.839*bell(3.71*cos(tilt-0.291));
      float knurl=softTrace(cos(113.0*angle),0.47,113.0*blur);
      vec3 edge=gold*(0.023+0.217*groove+0.09*knurl)*polish;
      edge+=iron*0.009;
      c=mix(c,edge,1.0-smoothstep(0.991-blur,0.991+blur,sideR));
    }
    if(r<1.079){
      vec3 stock=dialAt(q,blur);
      float relief=smoothstep(0.043,0.357,stock.r-stock.b);
      float callout=bell(1.391*(q.x+0.47*q.y+0.391*m.y));
      float spotAt=bell(8.17*(0.731*q.x+0.691*q.y+0.279*m.x));
      float glint=bell((0.217*q.x-0.73*q.y-0.491*n.y)*7.31);
      float raised=0.119+0.317*callout+0.47*spotAt+0.71*glint;
      vec3 ink=mix(blue,red,smoothstep(-0.371,0.731,q.x+q.y));
      float scale=0.813+0.177*cos(3.71*q.y+0.31*m.y);
      vec3 dial=stock*(0.217+raised*0.73)*scale;
      dial+=ink*(0.009+0.071*stock.b)*(1.0-relief);
      dial+=gold*relief*raised*(0.071+0.717*stock.r*stock.r);
      dial+=silver*softTrace(r-0.829,0.0021,blur)*(0.031+glint*0.471);
      burn=stock.r*raised;
      c=mix(c,dial,1.0-smoothstep(0.991,1.011,r));
      // The convex surface catches a soft horizon and two narrow
      // strips of light that move with the viewpoint.
      vec2 pupil=q+0.57*ray;
      float dist=length(pupil-vec2(-0.279,0.157));
      float edgeLight=bell((dist-0.883)*13.37)*callout;
      float glass=bell((dist-0.93)*3.79);
      c+=(blue*0.051*glass+hot*0.079*edgeLight)*(1.0-smoothstep(0.753,0.839,r));
    }
    float count=floor(u_p.z+0.5);
    float gauge=0.471*u_p.y/max(radius,0.353);
    float brightness=u_p.w;
    float sweep=floor(u_speed*u_loopSec/19.1+0.317)*u_theta;
    float assist=0.39*swingAt(0.317*u_seed.x,t,travel);
    float first=0.277;
    float spacing=0.153;
    for(int i=0;i<4;i++) {
      float k=float(i);
      float distanceAt=first+k*spacing;
      float height=0.017+0.009*k;
      vec2 at=q+height*ray;
      float lengthAt=length(at);
      float d=lengthAt-distanceAt;
      if(abs(d)>0.139)continue;
      float signAt=i==1 || i==3?-1.0:1.0;
      float anchor=0.479*u_seed.y+2.39*k;
      float phase=anchor+signAt*(sweep+assist+0.731*swingAt(anchor+0.311,t,travel));
      vec2 axis=vec2(cos(phase),sin(phase));
      vec2 node=axis*distanceAt;
      float aa=length(vec2(0.731*px,0.026*focus*focus));
      float space=gauge*(0.661+0.079*k);
      float sector=dot(at,axis)/distanceAt;
      float shade=0.17+0.813*smoothstep(-0.091,0.137,sector-0.113*cos(2.317*k));
      float halo=softTrace(d,0.031,aa);
      float bead=softTrace(d,space,aa);
      float line=softTrace(d+space*1.171,0.0017,aa);
      float facets=1.0+floor(4.0*u_complexity+0.5);
      float rumble=0.49+0.49*cos(2.73*k+facets*angle+0.491*n.y);
      vec3 metal=mix(blue,red,0.5+0.47*cos(1.73*k));
      float tickCount=max(2.0,floor(count*wfDensity()+0.5))*(1.0+mod(k,2.0));
      float arcs=atan(at.y,at.x+0.000001)+0.571*k;
      float off=2.0*distanceAt*sin(0.5*arcs*tickCount)/tickCount;
      float ticks=softTrace(off,0.0023,aa)*softTrace(d+space+0.013,0.011,aa);
      vec2 shadowOffset=vec2(-0.017,0.021);
      float groove=softTrace(length(at+shadowOffset)-distanceAt,1.39*space,aa);
      c*=1.0-0.731*groove;
      // Model the rolled edge of the carrier separately from the
      // planet, including a return glint on the shaded side.
      float crownLight=0.073+0.927*rumble*rumble;
      float glint=softTrace(d+0.37*space,space*0.213,aa);
      float bevel=softTrace(d-0.79*space,space*0.193,aa);
      float recessed=1.0-smoothstep(space-aa,space+aa,abs(d));
      vec3 path=metal*0.063+gold*(0.037+0.271*rumble)*bead;
      path+=silver*glint*(0.139+0.971*crownLight)+gold*bevel*crownLight;
      c=mix(c,path,shade*recessed);
      c+=metal*halo*shade*0.021;
      c+=gold*(0.171*line+0.537*ticks)*(0.31+rumble);
      float size=0.0293+0.0031*k;
      vec2 relative=at-node;
      float nearNode=length(relative);
      vec2 unit=relative/size;
      float shadow=softTrace(length(relative+shadowOffset*1.53),size*1.437,aa);
      float mask=1.0-smoothstep(size-aa,size+aa,nearNode);
      float setting=1.0-smoothstep(1.279*size-aa,1.279*size+aa,nearNode);
      vec3 normal=vec3(unit,sqrt(max(0.0,1.0-dot(unit,unit))));
      vec3 rayAt=reflect(vec3(0,0,-1),normal);
      float cone=1.79*aa/size;
      float box=studioBox(rayAt,normalize(vec3(-0.71,0.493,0.791)),0.37,cone);
      float horizon=softTrace(rayAt.y-0.31*rayAt.x-0.571,0.193,cone);
      float crown=softTrace(nearNode-size*1.129,0.0033,aa);
      float rimLight=clamp(0.49-0.43*unit.x+0.319*unit.y,0.0,1.0);
      float rim=0.031+0.719*rimLight;
      vec3 gem=metal*(0.019+0.17*rimLight*normal.z);
      gem+=gold*0.139*bell(4.37*(unit.y+0.69+0.171*unit.x));
      gem+=silver*(0.139*horizon+0.039*rimLight);
      float power=brightness*(0.517+0.43*cos(phase-0.731));
      c=mix(c*(1.0-0.891*shadow),gold*(0.051+0.093*rim),setting);
      c=mix(c,gem,mask);
      c+=gold*(0.137+1.73*power)*crown*rim;
      c+=silver*box*mask*(0.917+9.71*power);
      c+=metal*power*softTrace(nearNode,0.053,aa)*(0.109+0.079*mask);
      burn=max(burn,1.79*box*mask+power*crown*rim+0.47*glint*shade);
    }
    float cap=0.111+1.19*glintZone(fn)*smoothstep(0.117,0.97,burn);
    float meter=luma709(c)/cap;
    return c*inversesqrt(1.0+meter*meter)+u_pal[0]*0.337;
  }
`;