// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { glsl } from './shared.js';

// Stagger the cuts across a sheet of stock. The image of each material
// stays fixed to its face as the source moves past the gilded edges.
const WORKSHOP = STILL_LIFE + BOUNDED_LIGHT + glsl`
  float band(float d,float width,float px) {
    float w=length(vec2(width,px));
    return width/w*bell(d/w);
  }
  vec3 stock(vec2 p,vec2 id,float pitch,float scale) {
    vec2 seed=hash22(id+u_seed.zw);
    vec2 f=vec2(0.5)+(p+0.431*(seed-0.5))*pitch*vec2(0.5628,1);
    // Cross the margins with another section of the sheet. Blend
    // each axis separately so even at a corner every texture wrap
    // falls entirely inside a region with zero weight for that tap.
    float lod=log2(max(1.0,plateFootprint(scale/pitch)));
    vec2 a=fract(f);
    vec2 b=fract(f+0.5);
    vec2 w=smoothstep(vec2(0),vec2(0.151),min(a,1.0-a));
    vec3 c=textureLod(u_material,a,lod).rgb;
    if(w.x<1.0) c=mix(textureLod(u_material,vec2(b.x,a.y),lod).rgb,c,w.x);
    if(w.y<1.0){
      vec3 extra=textureLod(u_material,vec2(a.x,b.y),lod).rgb;
      if(w.x<1.0) extra=mix(textureLod(u_material,b,lod).rgb,extra,w.x);
      c=mix(extra,c,w.y);
    }
    return c;
  }
  vec3 meter(vec3 c,float hot){
    float y=max(luma709(c),0.153*peak3(c));
    float knee=0.139+0.677*smoothstep(0.11,0.91,hot);
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;

// Die-cut arches in a ground of dark paper. Each overlay casts a
// shadow into the reveal below. Gold leaf has its own moving reflection
// and the gilded edge is rolled into the face at the inside of the cut.
export const ARCH_FRAMES = WORKSHOP + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=boundedTravel(1.149,1.191);
    float key=swingAt(u_seed.x,phase,travel);
    float roll=swingAt(1.417+u_seed.x,phase,travel);
    float glint=swingAt(2.911+u_seed.z,-phase,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(pow(aspect/1.777,0.473),0.613,1.711);
    vec2 p=framePoint(fn)/fit;
    float left=0.131*smoothstep(0.693,1.631,aspect);
    vec2 a=p+vec2(left*aspect/fit,0.143);
    float px=opticalPixel()/fit;
    vec2 uvArch=vec2(a.x,max(0.0,a.y));
    float r=length(uvArch);
    vec2 n=uvArch/max(0.001,r);
    float radius=0.161+0.331*u_p.x;
    float pitch=(0.079+0.111*u_p.y)*(1.231-0.471*u_complexity);
    float cut=(r-radius)/pitch;
    float slot=floor(cut);
    float dist=fract(cut)*pitch;
    float layer=max(-1.0,slot);
    float depth=0.019+0.069*u_p.z;
    vec3 piece=stock(turn(0.217*layer)*p,vec2(layer,1),0.791,fit);
    vec3 back=stock(p,vec2(-1.0,1),0.791,fit);
    vec3 pigment=gel(u_pal[1]),tone=gel(u_pal[2]);
    vec3 gold=mix(vec3(1.0,0.57,0.161),gel(u_pal[3]),0.711);
    float streak=dot(p,vec2(0.879,0.47))-0.531*key;
    float sky=bell(streak/0.43)+0.29*bell((streak-0.614)/0.117);
    float window=bell((streak+0.691)/0.19);
    float sun=dot(n,normalize(vec2(-0.39+0.83*roll,1.0)));
    float lip=0.5+0.5*sun;
    float shadow=0.273+0.727*smoothstep(0.0,depth*(0.471+1.43*lip),pitch-dist);
    float cavity=0.57+0.43*smoothstep(0.0,0.143,radius-r);
    float base=0.291+0.131*sky;
    vec3 backing=pigment*(0.013+0.117*spot((a-vec2(-0.237*key,0.061))*3.37));
    backing+=back.b*base*mix(pigment,tone,0.391);
    backing+=gold*0.039*smoothstep(0.11,0.57,back.r)*sky;
    backing*=cavity;
    float fibres=piece.b;
    float mica=smoothstep(0.061,0.431,piece.r)*smoothstep(-0.017,0.149,piece.r-piece.b);
    float weight=0.5+0.49*cos(1.373*layer+1.179);
    vec3 ink=dye(pigment,tone,0.139+0.731*weight);
    vec3 face=ink*(0.023+0.587*fibres)*(0.491+1.37*sky+0.31*window);
    face+=fibres*(0.019+0.031*sky);
    face*=shadow*(0.791+0.331*lip);
    float gleam=dot(n,vec2(0.789,0.641))+0.761*a.y;
    float sweep=0.917*(0.117+u_p.w)*glint;
    float flash=bell((gleam-sweep-0.373+0.091*layer)/0.19);
    // Resolve the gilded lip on both sides of its sample footprint.
    // The ink falls to a common, dark crease at each layer boundary.
    float d=dist<pitch*0.5?dist:dist-pitch;
    float crease=smoothstep(0.0,1.13*px,abs(d));
    face=mix(vec3(0.0019),face,crease);
    float edge=band(d-0.003,0.0027,px);
    float score=band(d-0.0167,0.00071,px);
    float shoulder=band(d-0.0063,0.0037,px);
    float nearest=max(0.0,floor(cut+0.5));
    float bounce=bell((gleam-sweep-0.373+0.091*nearest)/0.19);
    float foil=0.5+0.49*cos(1.373*nearest+1.179);
    float leaf=(0.31+0.23*lip+1.341*bounce)*(0.59+0.411*foil);
    float tooth=mix(0.079,fibres,crease);
    face+=gold*mica*(0.371+0.53*sky+1.231*flash)*crease;
    face+=gold*(edge+0.379*score)*leaf;
    face+=gold*shoulder*(0.139+0.493*min(1.0,tooth*5.71))*leaf;
    face+=gold*0.079*band(d,0.013,px)*bounce;
    float aa=0.79*px;
    float open=smoothstep(radius-aa,radius+aa,r);
    vec3 c=mix(backing,face,open)+u_pal[0]*0.317;
    return meter(c,open*(edge*leaf+0.67*mica*crease));
  }
`;

// Fracture the stone on elongated planes. Within a cut the distance
// from the actual bisector gives a straight, constant-width chamfer.
// Tilt each face separately under the moving gallery lights.
export const OBSIDIAN = WORKSHOP + glsl`
  struct Facet {
    vec2 normal;
    vec2 seed;
    float border;
  };
  vec2 crystal(vec2 id) {
    ivec2 v=ivec2(id);
    uint h=wfHash(uint(v.x)*1597334677u+uint(v.y)*3812015801u
        +floatBitsToUint(u_seed.z));
    return id+0.5+0.611*(vec2(h&65535u,h>>16)/65535.0-0.5);
  }
  Facet fracture(vec2 q,float px) {
    // The farthest a point can be from a site in its own cell
    // is sqrt(2)*0.806. The next but one cell starts at 1.194.
    vec2 id=floor(q),site=id;
    float d=81.0;
    for(int i=-1;i<=1;i++){
      for(int j=-1;j<=1;j++){
        vec2 candidate=floor(q)+vec2(float(i),float(j));
        vec2 v=crystal(candidate);
        float metric=dot(q-v,q-v);
        if(metric<d){
          d=metric; site=v; id=candidate;
        }
      }
    }
    // The second nearest site can be on the wrong side of the
    // stone. Intersect all its half-planes in *screen* distance.
    // Sites three cells apart cannot share an edge (2.389 > 2*1.14).
    float edge=81.0,next=81.0;
    vec2 n=vec2(0),other=vec2(0);
    for(int i=-2;i<=2;i++){
      for(int j=-2;j<=2;j++){
        if(i==0 && j==0) continue;
        vec2 v=crystal(id+vec2(float(i),float(j)))-site;
        vec2 projected=v*vec2(1.0,0.379);
        float invLen=inversesqrt(dot(projected,projected));
        float gap=dot(site-q+0.5*v,v)*invLen;
        if(gap<edge){
          next=edge; other=n;
          edge=gap; n=projected*invLen;
        }else if(gap<next){
          next=gap; other=projected*invLen;
        }
      }
    }
    // At an internal miter several walls cover the same pixel.
    // Project the pixel footprint onto their difference in slope.
    float span=max(0.00001,px*length(n-other));
    float blend=0.5*(1.0-smoothstep(0.0,0.971*span,next-edge));
    vec2 slope=mix(n,other,blend);
    if(dot(slope,slope)>0.0001) n=normalize(slope);
    return Facet(n,hash22(id+u_seed.xw),max(0.0,edge));
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase();
    float travel=boundedTravel(1.137,1.217);
    float slide=swingAt(u_seed.w+0.517,phase,travel);
    float lift=swingAt(u_seed.w+1.731,phase,travel);
    vec2 p=framePoint(fn);
    float scale=(0.191+0.341*u_p.x)/(0.739+0.517*u_complexity);
    float px=opticalPixel()/scale;
    vec2 q=turn(0.117+1.143*u_p.y)*p/scale;
    Facet plane=fracture(q*vec2(1.0,0.379)+u_seed.xy,px);
    vec2 offset=plane.seed-0.5;
    float width=0.017+0.127*u_p.z;
    float polish=u_p.w;
    float cut=plane.border;
    float wall=1.0-smoothstep(0.79*width,0.87*width+px,cut);
    float roll=1.0-smoothstep(0.0,width,cut);
    vec2 n=plane.normal;
    // Mineral inclusions are visible through both the face and the cut.
    vec2 grainUV=turn(3.173*offset.x+0.27)*(p*0.637+offset);
    vec3 grain=stock(grainUV+n*roll*0.027,plane.seed,0.713,1.0/0.637);
    float silver=luma709(grain);
    vec3 a=gel(u_pal[1]),b=gel(u_pal[2]),key=gel(u_pal[3]);
    vec2 lamp=p+offset*0.973-vec2(0.671*slide,0.511*lift);
    float strike=dot(lamp,vec2(0.731,0.517));
    float reflection=dot(lamp,vec2(0.61,-1.37));
    float sky=bell(strike*3.971)+0.61*bell((strike-0.37)*19.1);
    float beam=bell(reflection*6.73)+0.39*bell((reflection+0.71)*26.17);
    // The two edges of a polished cut face different parts of
    // the room. Roll the angular response through the chamfer.
    float ridge=clamp(cut/width,0.0,1.0);
    float turnBack=0.39+0.61*bell((ridge-0.417)/0.33);
    float angle=dot(n,vec2(-0.891,0.43));
    float glass=strike-0.411*angle+(ridge-0.71)*0.231;
    float flag=reflection+0.37*n.y+0.193*(ridge-0.3);
    float blur=length(vec2(0.025+0.041*(1.0-polish),0.213*px/width));
    float sheen=bell(glass*10.17)+0.717*bell(flag*13.79);
    float softbox=0.041/blur*bell((glass-0.197)/blur)+0.731*bell((flag+0.19)*11.71);
    float lap=0.211+0.57*plane.seed.y;
    vec3 color=mix(a,b,0.093+0.391*plane.seed.x);
    vec3 c=color*(0.0093+0.137*sky*lap);
    c+=grain*(0.341+0.451*lap)+b*silver*(0.731*sky+1.37*beam);
    c+=key*beam*(0.027+0.071*polish)*lap;
    vec3 side=mix(b,key,0.131+0.371*polish);
    float ground=0.003+0.041*pow(0.5+0.5*angle,2.0);
    float facet=ground+0.079*sky+sheen*0.197+0.411*softbox;
    float edgeLight=0.417+0.583*turnBack;
    c=mix(c,c*0.371+side*facet*edgeLight*(0.391+0.489*angle*angle),wall);
    float lip=band(cut-0.131*width,0.0031,px);
    float edge=band(cut-0.853*width,0.0027,px);
    float reflectionLine=0.081+1.37*sheen+1.43*softbox+0.371*beam;
    float glint=(lip+0.931*edge)*(0.061+2.19*polish)*reflectionLine;
    c+=key*(glint+wall*0.071*polish*softbox);
    float grout=smoothstep(0.0,max(0.007,1.17*px),cut);
    return meter(c*grout+u_pal[0]*0.311,(glint+wall*0.491*softbox)*grout);
  }
`;
