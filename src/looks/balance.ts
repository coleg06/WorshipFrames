// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// Cut arcs of brushed sheet hung in front of a plaster wall. A second
// plate on a swivel is suspended from the crown of the arch. The
// projected cut edges, holes and shadows follow the turn of each part.
export const ARC_MOBILE = FOUNDRY + glsl`
  // A circular arc with a square cut at each foot. Use a full disc
  // for the counterweight. Return its signed distance and face gradient.
  vec3 blank(vec2 point,float radius,float bore,float edge) {
    float r=length(point);
    vec2 outward=point/max(0.00001,r);
    float d=r-radius;
    if(bore>0.0&&bore-r>d) {
      d=bore-r;
      outward=-outward;
    }
    if(edge-point.y>d)return vec3(edge-point.y,0,-1);
    return vec3(d,outward);
  }
  float projection(vec3 blankFace,float face) {
    return inversesqrt(max(0.001,1.0+blankFace.y*blankFace.y*(1.0/(face*face)-1.0)));
  }
  float brushMarks(vec2 uv,float footprint){
    float lod=log2(max(1.0,footprint*float(textureSize(u_material,0).y)));
    return textureLod(u_material,clamp(uv,0.01,0.99),lod).g;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.237,1.081);
    vec2 m=lampOrbit(0.213*u_seed.z,t,travel);
    vec2 breeze=lampOrbit(2.11+0.331*u_seed.y,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.51,1.51,aspect);
    float wide=smoothstep(1.81,4.71,aspect);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    float key=u_p.y;
    vec3 rust=dispersed(u_pal[1],-0.171);
    vec3 brass=dispersed(u_pal[2],0.079);
    vec3 edge=gel(u_pal[3]);
    vec3 soft=lampColour();
    vec3 dark=mix(rust,brass,0.331);
    vec3 neutral=mix(dark,soft,0.41);
    vec3 burnish=mix(brass,soft,0.539);
    float distance=p.x+0.71*p.y+0.091*m.x;
    float opening=bell((distance+0.673)*2.197);
    float returnLight=bell((distance-0.731)*4.379);
    float grain=grainField(p,163.1)+0.317*grainField(p,369.71);
    float plaster=0.317*brush(p*6.73+u_seed.xz)+0.431*brush(p*37.1)+0.633*grain;
    float bounce=0.013+0.013*bell((p.y+0.39)*3.137);
    float slat=0.317+0.683*smoothstep(-0.371,0.937,sin(29.17*wfDensity()*distance));
    float lamp=(0.19+1.37*key);
    vec3 wall=neutral*(bounce+lamp*(0.17*opening*slat+0.107*returnLight));
    wall*=max(0.31,0.917+0.19*plaster);
    wall+=rust*0.017*spot((p-vec2(0.19,-0.17))*2.39);
    vec3 object=vec3(0);
    float clear=1.0;
    float cut=mix(-0.871,0.379,u_p.x);
    // Distant to near, keeping the frame centre free. A taller image
    // hangs the largest mobile high and moves its companion down.
    for(int i=0;i<3;i++){
      float k=float(i);
      float z=0.5*k;
      float start=(2.171+0.13*u_seed.x)*k+0.0731*u_seed.y;
      float swing=swingAt(start,t,travel);
      float drift=swingAt(1.77+0.93*start,-t,travel);
      float position=i==0?0.157:i==1?0.319:-0.311;
      float nearScale=min(1.0-0.37*tall+0.137*wide,1.39*aspect);
      float size=(i==0?0.137:i==1?0.239:0.297)*nearScale;
      float x=position*aspect;
      float y=i==0?0.239:i==1?-0.157:0.071;
      x+=tall*(i==0?0.063:i==1?-0.101:0.119);
      y+=tall*(i==0?0.137:i==1?-0.091:0.101);
      float maxHang=max(0.0,0.487*aspect-size-0.041*nearScale);
      x=clamp(x,-maxHang,maxHang);
      float angle=(0.043*swing+0.013*m.y)*(1.0-0.59*tall);
      float hang=0.927-y;
      vec2 anchor=vec2(x,0.927);
      vec2 center=anchor+turn(angle)*vec2(0,-hang);
      vec2 q=turn(-angle)*(p-center)/size;
      float focus=i==0?0.0051:i==1?0.0013:0.00043;
      float aa=length(vec2(px,focus))/size;
      float halfWidth=0.00123/size;
      float bore=i==0?0.69:i==1?0.57:0.641;
      float twist=0.073*swing;
      vec2 bearing=vec2(0,bore+0.071);
      vec2 bob=turn(-twist)*(q-bearing)+bearing;
      vec2 line=q.y>bearing.y?q:bob;
      float pin=softTrace(line.x,halfWidth,aa);
      float cap=softTrace(line.x,0.019,aa);
      float join=softTrace(q.y-0.99,0.039,aa);
      float filament=smoothstep(0.13,0.23,line.y)*pin;
      float fitting=cap*(join+0.47*softTrace(q.y-1.019,0.091,aa));
      float cord=clamp(filament+fitting,0.0,1.0);
      float hit=bell((q.y-1.071-0.37*swing)*5.31);
      object=mix(object,brass*0.031+burnish*(0.073+0.171*hit),cord);
      clear*=1.0-cord;
      vec2 toWall=vec2(0.093+0.059*z,-0.071-0.073*z)/size;
      float threadShadow=softTrace(q.x-toWall.x,halfWidth,0.071)*smoothstep(0.19,0.31,q.y-toWall.y);
      wall*=1.0-0.53*threadShadow;
      for(int j=0;j<2;j++){
        bool token=j==1;
        float radius=token?bore*0.543:1.0;
        float openingRadius=token?0.0:bore;
        float bottom=token?-1.0:cut+0.117*(1.0-k);
        float yaw=token?-0.397+0.431*swing:0.461+0.479*drift;
        if(i==1)yaw=-yaw;
        float facing=cos(yaw),reveal=sin(yaw);
        float gauge=token?0.037:0.027;
        float pivot=token?twist:0.0;
        vec2 local=token?bob:q;
        vec2 point=vec2((local.x-gauge*reveal)/facing,local.y);
        vec2 shadow=(q-toWall);
        shadow=turn(-pivot)*(shadow-bearing)+bearing;
        // The lamp sees a different projected width than the eye.
        vec2 shade=vec2(shadow.x/max(0.179,facing+0.231*reveal),shadow.y);
        vec3 ink=blank(shade,radius,openingRadius,bottom);
        float feather=(0.039+0.091*z)/size*0.29;
        wall*=0.33+0.67*smoothstep(-feather,feather,ink.x);
        vec3 part=blank(point,radius,openingRadius,bottom);
        float adjust=projection(part,facing);
        float faceDistance=part.x*adjust;
        // Sweep the annulus through its full thickness. Projecting
        // each silhouette independently keeps the cut square even
        // where the near bevel meets the side of the plate.
        float reach=abs(gauge*reveal);
        float farX=(abs(local.x)+reach)/facing;
        float nearX=max(0.0,abs(local.x)-reach)/facing;
        float inner=length(vec2(farX,local.y));
        float outer=length(vec2(nearX,local.y));
        float lip=outer-radius;
        float boreLip=openingRadius-inner;
        float rimDistance=max(lip,boreLip);
        float normalX=lip>boreLip?nearX/max(0.0001,outer):farX/max(0.0001,inner);
        float width=inversesqrt(1.0+normalX*normalX*(1.0/(facing*facing)-1.0));
        rimDistance=max(rimDistance*width,bottom-local.y);
        if(rimDistance>aa)continue;
        float mask=1.0-smoothstep(-aa,aa,rimDistance);
        float face=min(1.0,(1.0-smoothstep(-aa,aa,faceDistance))/max(0.0001,mask));
        float thickness=token?0.013:0.021;
        float bevel=softTrace(faceDistance+0.47*thickness,thickness,aa);
        float round=smoothstep(-thickness-aa,-0.29*aa,faceDistance);
        vec2 tip=part.yz;
        float roll=angle+pivot;
        vec3 normal=normalize(vec3(tip*(0.741*round),1.0-0.431*round));
        normal.xz=turn(-yaw)*normal.xz;
        normal.xy=turn(roll)*normal.xy;
        vec3 L=normalize(vec3(-0.791,0.611,0.459));
        vec3 V=normalize(vec3(-p.x,-p.y,2.17));
        vec3 reflected=reflect(-V,normal);
        float diffuse=max(0.0,dot(normal,L));
        float sheen=0.291+0.709*smoothstep(-0.731,0.39,reflected.x);
        // Include the angular spread across a bevel in every
        // narrow return. A subpixel mirror loses peak intensity.
        float blur=min(1.891,5.31*round*(1.0-round)*aa/thickness);
        float strip=softTrace(reflected.x-0.691+0.21*reflected.y,0.113,0.71*aa+blur);
        float softbox=studioBox(reflected,L,0.273,0.097+0.49*aa+blur);
        vec2 axis=turn(0.213*k+0.391*float(j))*point;
        vec2 sampleAt=vec2(0.479+0.061*sin(k),0.519)+axis*vec2(0.237,-0.431);
        float trace=brushMarks(sampleAt,0.431*aa/facing);
        float streak=clamp(0.37+3.87*trace,0.39,2.37);
        float hot=bell((axis.x-0.347*axis.y+0.019+0.91*reveal)*5.117);
        float hair=softTrace(abs(faceDistance)-0.053*adjust,0.0043*adjust,aa);
        float occlusion=1.0-0.69*spot((point-vec2(0,radius))*vec2(14.17,27.1));
        vec3 base=token?rust:brass;
        vec3 hue=mix(base,burnish,token?0.37:0.17);
        // The main window lies to the left. The slatted fill and
        // the dark flag are fixed in the room, so the two independent
        // swivels do not light up in unison.
        float keyPath=reflected.x+0.19*reflected.y;
        float flag=0.41+0.59*smoothstep(0.37,0.691,abs(keyPath+0.291));
        float band=softTrace(keyPath+0.573,0.129,blur)+0.13*softTrace(keyPath-0.43,0.053,blur);
        float rho=length(axis);
        float polish=0.0;
        if(token){
          // Radial brushing on the weight catches a pair of
          // opposite fans that move with the revolving spindle.
          vec2 h=turn(-yaw*1.37+0.279)*axis/max(aa,rho);
          float ripples=0.5+0.5*cos(231.0*rho)*exp(-13791.0*aa*aa);
          polish=(0.137*bell(5.91*h.x)+0.027*ripples)*smoothstep(0.0,0.049,rho);
        }
        float glint=0.019+0.571*strip+0.439*softbox+0.173*hot+polish;
        float flare=bell((axis.x+0.537*axis.y+0.371+0.731*reveal)*3.117);
        vec3 body=mix(rust,hue,0.29)*(0.019+0.107*diffuse+0.007*sheen)*flag;
        body+=mix(brass,soft,0.573)*(glint*sheen+0.37*band)*streak;
        body+=burnish*(0.0091+0.137*flare+0.031*hot)*(1.0-sheen)*streak;
        body*=max(0.53,0.631+0.329*streak);
        body+=burnish*(0.037+0.191*sheen)*softTrace(abs(faceDistance)-0.061*adjust,0.0043*adjust,aa);
        body*=1.0-0.69*hair;
        body+=burnish*bevel*(0.051+0.471*diffuse);
        vec3 side=dark*(0.013+0.131*max(0.0,-tip.x*reveal)+0.157*hot);
        vec3 surface=mix(side,body,face)*occlusion*lamp;
        object=mix(object,surface,mask);
        clear*=1.0-mask;
        // A riveted eye on each plate catches a narrow return.
        vec2 stud=point-vec2(0,radius-0.061);
        float edgeR=length(stud)-0.027;
        float rivet=1.0-smoothstep(-aa,aa,edgeR);
        vec3 seed=dark*0.019+burnish*(0.317*softTrace(edgeR,0.007,aa)+0.97*spot((stud+vec2(0.009,-0.011))*79.1));
        object=mix(object,seed*lamp,rivet*mask);
      }
    }
    vec3 c=object+clear*wall+0.291*u_pal[0];
    float field=length((fn-vec2(0.5))*vec2(1.17,1.31));
    float level=luma709(c)/(0.131+0.531*smoothstep(0.279,0.631,field));
    return c*inversesqrt(1.0+level*level);
  }
`;
