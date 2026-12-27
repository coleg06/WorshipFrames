// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// Six annular slabs, five pins, the axle and the counterweight. Preserve
// the fractional coverage of each silhouette when two edges cross. Most
// rays see only the wall, so only sort the intersections that exist.
export const GYROSCOPE = FOUNDRY + glsl`
  vec4 surfaces[13];
  float distances[13];
  int hitCount=0;
  void recordHit(vec3 surface,float mask,float depth) {
    if(mask<=0.0)return;
    int i=hitCount;
    while(i>0 && distances[i-1]<depth) {
      distances[i]=distances[i-1];
      surfaces[i]=surfaces[i-1];
      i--;
    }
    distances[i]=depth;
    surfaces[i]=vec4(surface,mask);
    hitCount++;
  }
  vec3 assemble(vec3 wall) {
    vec4 c=vec4(0,0,0,1);
    for(int i=0;i<13;i++){
      if(i>=hitCount||c.a<=0.0)break;
      c.rgb+=surfaces[i].rgb*surfaces[i].a*c.a;
      c.a*=1.0-surfaces[i].a;
    }
    return c.rgb+wall*c.a;
  }
  vec3 chrome(vec3 normal,vec3 tint,vec3 blue,vec3 silver,vec3 view,float cone,float offset) {
    vec3 ray=reflect(-view,normal);
    ray.xz=turn(offset)*ray.xz;
    vec3 room=shopWindow(ray,cone);
    vec3 reflection=workshopDye(room,silver,mix(tint,vec3(1.0,0.71,0.43),0.37),mix(tint,silver,0.437));
    vec3 north=normalize(vec3(-0.493,0.719,0.437));
    vec3 south=normalize(vec3(0.517,-0.317,-0.71));
    float key=studioBox(ray,north,0.219,cone);
    float bounce=studioBox(ray,south,0.239,cone);
    float stripe=softTrace(ray.y-0.213*ray.x+0.331,0.047,cone);
    float flag=softTrace(ray.y+0.17*ray.x-0.53,0.317,cone);
    float grazing=1.0-max(0.0,dot(view,normal));
    vec3 wash=tint*(0.005+0.021*max(normal.y,0.0)+0.057*grazing*grazing+0.027*flag);
    return wash+reflection*0.793+silver*(1.497*key+0.231*stripe)+blue*0.43*bounce;
  }
  float wallDistance(vec2 offset,float radius,float squash) {
    float r=length(offset);
    vec2 grad=vec2(offset.x,offset.y/squash);
    float factor=r<0.00001?squash:r/max(0.00001,length(grad));
    return (r-radius)*factor;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float time=lightPhase(),travel=boundedTravel(1.179,1.063);
    vec2 m=lampOrbit(0.213*u_seed.y,time,travel);
    vec2 secondary=lampOrbit(2.139+0.157*u_seed.w,-time,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.581,1.297,aspect);
    vec2 p=framePoint(fn);
    float size=min(0.431,0.401*aspect);
    vec2 center=vec2(-min(0.217*aspect,0.467*aspect-size),min(0.013+0.137*tall,0.485-1.117*size));
    center+=0.039*size*m;
    vec2 q=(p-center)/size;
    float px=opticalPixel(),aa=px/size;
    float count=floor(u_p.x+0.5);
    float spacing=0.619/(count-1.0);
    float gauge=(u_p.y-0.003)/0.007;
    float halfBand=0.019+0.027*gauge;
    float height=0.017+0.029*gauge;
    float lens=length(q);
    vec3 blue=gel(u_pal[1]),cyan=dispersed(u_pal[2],-0.219);
    vec3 ice=gel(u_pal[3]),silver=lampColour();
    float sweep=0.239*m.y+0.169*secondary.x;
    vec2 window=vec2(0.351,0.477)+gelPoint(fn)*vec2(0.227,-0.379)+0.017*m;
    vec2 aperture=vec2(0.0021,0);
    vec3 room=vec3(0);
    for(int j=0;j<13;j++){
      vec2 offset=vec2(1,2)*aperture*sqrt(0.37+float(j));
      room+=textureLod(u_material,window+offset,2.91).rgb;
      aperture=turn(2.39996)*aperture;
    }
    room/=13.0;
    float mask=bell(1.59*(p.x+0.47-0.57*p.y+0.17*m.x));
    float sheen=bell(3.971*(p.x-0.973+0.17*p.y+0.37*secondary.y));
    vec3 wall=blue*(0.013+0.039*mask)+cyan*(0.017*sheen+0.023*bell(2.31*(lens-0.831)));
    wall+=workshopDye(room,silver,mix(silver,vec3(1.0,0.491,0.19),0.67),blue)*0.313;
    float air=brush(p*3.131+u_seed.xw+0.391*m);
    wall*=0.41+0.139*air;
    // The outer hoop turns on a fixed vertical spindle. Keep
    // the suspension attached to its top throughout the turn.
    float top=0.957+halfBand;
    float wire=softTrace(q.x,0.0037,aa)*smoothstep(top,top+0.039,q.y);
    vec2 post=abs(vec2(q.x,q.y-top-0.017))-vec2(0.029,0.024);
    float collar=max(post.x,post.y);
    float cap=1.0-smoothstep(-aa,aa,collar);
    vec3 back=mix(wall,ice*0.173,wire);
    float rim=softTrace(post.y+0.007,0.0031,aa);
    float key=softTrace(q.x+0.011-0.007*sweep,0.0057,aa);
    back=mix(back,silver*(0.061+0.41*key+0.193*rim),cap);
    vec3 view=normalize(vec3(-p*0.19,1));
    vec3 last=vec3(0,0,1);
    float angle0=1.5707963;
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=count)break;
      float z=k/(count-1.0);
      float radius=0.957-spacing*k;
      float outer=radius+halfBand;
      float inner=radius-halfBand;
      float yaw=angle0+1.139*sqrt(wfDensity())*k;
      if(i>0)yaw+=0.19*m.y+0.219*swingAt(0.917*k,-time,travel);
      float pitch=0.793+0.419*swingAt(2.17*k+0.093*u_seed.x,time,travel);
      float tilt=cos(pitch),rise=sin(pitch);
      mat2 roll=turn(yaw);
      vec3 axis=vec3(roll*vec2(0,-rise),tilt);
      vec3 titanium=mix(blue,silver,0.591);
      vec3 tint=mix(titanium,mix(ice,blue,0.39),0.43+0.419*cos(3.17*k));
      if(i>0) {
        // Sliding pins lie on the physical intersection of successive
        // planes. Keep the heads and their reflections on the same axis.
        vec3 intersection=cross(last,axis);
        vec3 direction=length(intersection)<0.00001?vec3(roll[0],0):normalize(intersection);
        float rod=0.5*spacing;
        float support=radius+rod;
        float pinRadius=min(rod-halfBand,0.041+0.007*u_p.w);
        float side=dot(q,direction.xy)>=0.0?1.0:-1.0;
        vec3 pin=direction*side;
        vec2 v=q-pin.xy*support;
        float along=clamp(dot(v,pin.xy)/max(0.00001,dot(pin.xy,pin.xy)),-rod,rod);
        vec2 offset=v-pin.xy*along;
        float gaugePin=(0.413+0.167*u_p.w)*pinRadius;
        float d=length(offset)-gaugePin;
        // The post stays in place with the optional knob turned off.
        float knob=pinRadius*sqrt(u_p.w);
        float joint=u_p.w>0.0?length(v)-knob:1.0;
        if(min(joint,d)<aa) {
          vec3 alloy=mix(cyan,silver,u_p.w);
          vec3 tangent=vec3(-pin.y,pin.x,0.0);
          tangent=length(tangent)<0.00001?vec3(1,0,0):normalize(tangent);
          vec3 front=cross(pin,tangent);
          float cut=clamp(dot(offset,tangent.xy)/gaugePin,-1.0,1.0);
          vec3 sideN=tangent*cut+front*sqrt(max(0.0,1.0-cut*cut));
          vec3 lamp=chrome(sideN,alloy,cyan,silver,view,0.093+0.57*aa/gaugePin,sweep);
          lamp+=alloy*(0.091+0.31*softTrace(cut+0.41,0.273,aa/gaugePin));
          float depth=(support+along)*pin.z;
          if(joint<aa){
            vec2 unit=v/max(0.00001,knob);
            vec3 normal=normalize(vec3(unit,sqrt(max(0.0,1.0-dot(unit,unit)))));
            depth=support*pin.z+knob*normal.z;
            vec3 bolt=chrome(normal,alloy,cyan,silver,view,0.031+aa/pinRadius,sweep);
            lamp=mix(lamp,bolt*(0.39+1.13*u_p.w),1.0-smoothstep(-aa,aa,joint));
          }
          float cover=1.0-smoothstep(-aa,aa,min(d,joint));
          recordHit(lamp,cover,depth);
        }
      }
      last=axis;
      vec2 v=turn(-yaw)*q;
      // Project an annular slab. Intersect the ray first with the
      // front face, then the outside cylinder or the far bore wall.
      float reach=rise*height;
      vec2 nearest=vec2(v.x,max(0.0,abs(v.y)-reach)/tilt);
      vec2 farthest=vec2(v.x,(abs(v.y)+reach)/tilt);
      float outerDist=wallDistance(nearest,outer,tilt);
      float innerDist=-wallDistance(farthest,inner,tilt);
      float d=max(outerDist,innerDist);
      if(d>aa)continue;
      float facet=0.0;
      float x=clamp(v.x,-outer,outer);
      float outerY=sqrt(max(0.0,outer*outer-x*x));
      float innerY=sqrt(max(0.0,inner*inner-x*x));
      float y=(v.y+reach)/tilt;
      float topR=length(vec2(x,y));
      float faceDistance=abs(topR-radius)-halfBand;
      if(y>outerY){y=outerY;facet=1.0;}
      else if(y< -outerY)y=-outerY;
      else if(abs(y)<innerY) {
        // A ray that enters the hole can still hit the rear bore.
        // Outside the bore silhouette, continue the nearer lip into
        // its AA fringe instead of jumping to the opposite wall.
        bool backWall=v.y<0.0;
        y=backWall?-innerY:innerY;
        facet=-1.0;
      }
      vec2 point=vec2(x,y);
      float radiusAt=length(point);
      vec2 outward=point/max(0.00001,radiusAt);
      vec3 radial=vec3(roll*vec2(outward.x,outward.y*tilt),outward.y*rise);
      float along=atan(outward.y,outward.x+0.000001);
      float depth=(y-tilt*v.y)/rise;
      float bevel=0.41*halfBand;
      float signAt=facet==0.0?sign(radiusAt-radius):facet;
      float arcAA=aa*length(vec2(outward.x,outward.y/tilt));
      // The turned face is just convex. A light makes a sweep
      // across the face instead of filling the entire ring at once.
      float fraction=clamp((radiusAt-radius)/halfBand,-1.0,1.0);
      vec3 faceN=normalize(axis+0.219*fraction*radial);
      float edgeWidth=bevel+0.771*arcAA;
      float corner=smoothstep(-edgeWidth,edgeWidth,faceDistance);
      float bevelBlur=4.0*corner*(1.0-corner);
      vec3 normal=normalize(mix(faceN,signAt*radial,corner));
      float roughness=0.027+0.031*z+0.271*arcAA/halfBand;
      roughness+=min(1.37,1.19*bevelBlur*arcAA/edgeWidth);
      vec3 eye=normalize(vec3(-q*0.71,1.37-depth*0.697));
      vec3 steel=chrome(normal,tint,cyan,silver,eye,roughness,sweep);
      float brushed=0.57+0.43*cos(4.0*along+0.731*k+0.47*m.x);
      float gloss=softTrace(fraction-0.47*brushed,0.237,arcAA/halfBand);
      float amber=bell((normal.y-0.731*normal.x+0.097*sweep)*4.13);
      vec3 gold=mix(silver,vec3(1.0,0.651,0.273),0.793);
      steel+=gold*amber*(0.041+0.731*gloss)*brushed;
      steel+=silver*(0.03+0.191*brushed)*gloss;
      float support=abs(depth)/radius;
      float track=softTrace(abs(radiusAt-radius)-0.67*halfBand,0.071*halfBand,arcAA);
      float edgeLight=softTrace(faceDistance,0.113*halfBand,arcAA);
      float grain=grainField(point,91.0);
      steel*=(1.0-0.57*track)*(0.79+0.17*grain);
      steel+=silver*edgeLight*(0.117+0.617*support);
      steel*=0.79+0.211*smoothstep(0.03,0.71,support);
      float inlay=softTrace(radiusAt-radius,0.21*halfBand,arcAA);
      float mark=along+0.317*k+0.77*sin(k);
      float segment=(fract(mark*12.0/TAU+0.5)-0.5)*TAU*radius/12.0;
      // Small enamel cabochons fill the inlaid track. Their polished
      // bezels and the light they scatter over the metal are visible
      // even when a whole stone falls inside one preview pixel.
      float inset=length(vec2(segment,radiusAt-radius))-0.697*halfBand;
      float socket=1.0-smoothstep(-arcAA,arcAA,inset);
      float edge=softTrace(inset,0.117*halfBand,arcAA);
      float light=bell((segment+0.29*halfBand*radial.y)/(0.303*halfBand+arcAA));
      float fire=0.59+0.41*cos(mark*3.0);
      steel*=1.0-0.53*inlay;
      steel+=cyan*(0.013+0.17*fire)*inlay;
      // The cutters stop at the bevel. Shade the stones in the
      // ring's own coordinates, with a catchlight from the key.
      float face=facet==0.0?1.0-corner:0.0;
      float spill=softTrace(segment,1.23*halfBand,arcAA);
      float field=softTrace(radiusAt-radius,0.639*halfBand,arcAA);
      float depthLight=clamp(dot(normal,eye),0.0,1.0);
      float bounce=smoothstep(-0.39,0.77,dot(normal,normalize(vec3(-0.59,0.71,0.493))));
      float gain=(0.21+0.79*depthLight)*(0.67+0.59*bounce);
      vec3 enamel=ice*(0.073+1.17*light*fire)+silver*edge*0.431;
      steel=mix(steel,enamel*gain,socket*face*u_p.z);
      steel+=u_p.z*face*gain*(silver*0.517*edge+cyan*0.473*spill*field*fire);
      float cover=1.0-smoothstep(-aa,aa,d);
      recordHit(steel,cover,depth);
    }
    // A silver counterweight on the inner axle. Its environment
    // includes a reflection of the rim immediately around it.
    float axleLength=0.343;
    vec2 axis=normalize(vec2(-last.y,last.x));
    float run=clamp(dot(q,axis),-axleLength,axleLength);
    float shaft=length(q-run*axis);
    float rod=1.0-smoothstep(-aa,aa,shaft-0.019);
    float gleam=softTrace(dot(q,vec2(-axis.y,axis.x))+0.009,0.005,aa);
    recordHit(silver*(0.031+0.371*gleam),rod,0.0);
    float core=0.177;
    if(lens<core+aa){
      vec2 pos=q/core;
      float nz=sqrt(max(0.0,1.0-dot(pos,pos)));
      vec3 normal=normalize(vec3(pos,nz));
      float cone=0.013+0.79*aa/(core*max(nz,0.317));
      vec3 golden=mix(silver,vec3(1.0,0.593,0.173),0.679);
      vec3 ray=reflect(vec3(0,0,-1),normal);
      vec3 shell=chrome(normal,golden,cyan,silver,vec3(0,0,1),cone,sweep);
      vec3 lamp=shopWindow(ray,cone);
      shell+=workshopDye(lamp,silver,golden,golden)*0.673;
      shell+=golden*(0.057+0.117*max(normal.y,0.0));
      vec3 virtualRing=pos.x*vec3(1,0,0)+vec3(0,pos.y,nz)+ray*1.017;
      float reflected=softTrace(dot(last,virtualRing),0.113,cone);
      shell=mix(shell,blue*(0.013+0.21*gleam),0.773*reflected);
      float rim=softTrace(lens-core,0.0037,aa);
      shell+=golden*rim*(0.051+0.43*max(0.0,normal.y));
      recordHit(shell,1.0-smoothstep(-aa,aa,lens-core),core*nz);
    }
    vec3 c=assemble(back);
    c+=0.43*u_pal[0];
    float spread=length((fn-0.5)*vec2(1.013,1.37));
    float l=luma709(c)/(0.147+0.713*smoothstep(0.317,0.607,spread));
    return c*inversesqrt(1.0+l*l);
  }
`;
