// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// Gilt orbital scales recessed inside a turned brass bezel. The chapter
// rings, raised needle, pivot and cover glass sit at separate depths.
export const ORBITAL_COMPASS = FOUNDRY + glsl`
  // Tangential distance to the nearest graduation. Fade the contrast
  // before the divisions pass the sampling limit of a wall or camera.
  float division(float angle,float radius,float count,float pitch,float aa){
    float spacing=TAU*radius/count;
    float delta=(fract(angle*(count/TAU)+0.5)-0.5)*spacing;
    float visible=smoothstep(1.17,3.57,spacing/aa);
    float mean=min(1.0,1.77245*pitch/max(0.0001,spacing));
    return mix(mean,softTrace(delta,pitch,aa),visible);
  }
  float compassPoint(vec2 p,float reach,float halfWidth) {
    vec2 q=abs(p);
    return (q.x*reach+q.y*halfWidth-reach*halfWidth)/length(vec2(reach,halfWidth));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.167,1.071);
    vec2 m=lampOrbit(0.117*u_seed.y,t,travel);
    vec2 s=lampOrbit(0.93+0.261*u_seed.w,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.59,1.39,aspect);
    float wide=smoothstep(1.937,4.93,aspect);
    vec2 p=framePoint(fn);
    vec3 purple=gel(u_pal[1]),blue=gel(u_pal[2]),silver=lampColour();
    vec3 ivory=mix(vec3(1.0,0.841,0.613),silver,0.33);
    vec3 brass=mix(vec3(1.0,0.477,0.147),gel(u_pal[3]),0.179);
    float px=opticalPixel();
    float size=min(0.417-0.071*tall,aspect*0.423);
    vec2 focus=vec2(min(0.209*aspect,max(0.0,0.461*aspect-size)),0.027+0.179*tall);
    vec2 view=0.071*m+0.031*s;
    float tilt=-0.189+0.037*m.x;
    vec2 q=turn(-tilt)*(p-focus)/size-0.43*view;
    float aa=0.713*px/size;
    float r=length(q);
    // The two measured semi-axes of the case differ slightly in
    // the original macro exposure. Align the spindle to the bore.
    vec2 sampleAt=(vec2(612,607)+q*vec2(566,-578))/1254.0;
    float lod=log2(max(1.0,631.0*aa));
    vec3 film=textureLod(u_material,clamp(sampleAt,0.001,0.999),lod).rgb;
    float plate=1.0-smoothstep(1.003,1.067,r);
    float sweep=dot(p,vec2(0.713,-1.071))+0.39+0.27*m.x+0.079*s.y;
    float shaft=bell(sweep/0.237);
    float fill=bell((sweep+0.291)/0.097);
    float noise=grainField(p-0.017*view,147.0)+0.53*grainField(p,351.0);
    vec2 clothUv=vec2(0.091,0.093)+(fn-0.5)*vec2(0.169,-0.129)+view*0.031;
    vec3 pile=textureLod(u_material,clothUv,lod).rgb;
    float cloth=0.737+0.293*noise+0.49*brush((p-0.017*view)*9.71);
    cloth*=0.63+min(2.71,17.91*pile.b);
    float soft=bell((r-1.007)/0.073);
    float pool=spot((p-focus+vec2(0.631,0.279))*vec2(1.311,2.317));
    vec3 clothTone=mix(purple,silver,0.071);
    vec3 ground=clothTone*(0.0091+0.021*pool)+blue*(0.019*shaft+0.0071*fill);
    ground+=brass*0.023*soft*max(0.0,-q.x+q.y);
    ground*=cloth*(1.0-0.69*soft);
    vec3 c=ground;
    float sheen=bell(4.17*(q.x-0.37*q.y-0.797*m.y));
    if(plate>0.0){
      vec3 v=film*(0.597+0.31*shaft+0.051*wide);
      float key=bell(3.91*(0.31*q.x+q.y+0.517*s.x));
      float metal=max(0.0,film.r-film.b);
      v+=metal*(ivory*0.337*sheen+silver*0.231*key);
      v+=purple*0.013*film.b+blue*0.021*soft;
      c=mix(ground,v,plate);
    }
    if(r<0.777){
      vec2 dial=q+0.119*view;
      float h=length(dial);
      float a=atan(dial.y,dial.x+0.000001);
      float count=floor(u_p.x+0.5);
      float pitch=u_p.y*0.579;
      float jitter=grainField(dial,113.7);
      float depth=1.0-smoothstep(0.371,0.731,h);
      // Pick up the stone texture of the actual dial, including
      // its tiny pits. The edge sits in the shadow of the housing.
      float nap=min(2.731,0.391+19.7*film.b);
      float scratch=0.831+0.209*jitter+0.217*grainField(dial,197.7);
      float patina=0.691+0.173*grainField(dial,79.1)+0.217*nap;
      vec3 enamel=film*(0.371+0.171*sheen)+purple*(0.003+0.017*depth);
      enamel+=blue*0.023*bell(3.17*(dial.x+dial.y+0.21*m.y));
      vec3 face=enamel*(0.59+0.039*jitter+0.47*nap);
      float bounce=bell(3.71*(dial.x-0.29*dial.y+0.39+0.09*m.x));
      float reflectionBand=bell(16.39*(dial.x+0.317*dial.y+0.193*m.x));
      for(int i=0;i<6;i++){
        float k=float(i);
        if(k>=count)break;
        float z=k/(count-1.0);
        float radius=0.137+0.559*z;
        float d=h-radius;
        float turnAngle=1.731*k+0.147*u_seed.y;
        float rotation=0.93*swingAt(turnAngle,i%2==0?t:-t,travel);
        float position=a+rotation;
        float band=softTrace(d,pitch,aa);
        float rim=softTrace(d+0.013,0.00191,aa);
        float trough=softTrace(d-0.0031,0.013,aa);
        float faceLight=0.49+0.51*sin(a+0.517*k+1.13*m.y);
        float station=division(position,h,8.0,0.0051+0.003*z,aa);
        float subdivisions=1.0+floor(2.0*u_complexity+0.5);
        float marks=division(position,h,8.0*(subdivisions+k),0.00197,aa);
        float land=softTrace(d+0.019,0.011+0.003*z,aa);
        float segments=0.51+0.49*cos(position*(1.0+subdivisions*(1.0+k)));
        vec3 ring=mix(silver,brass,0.59+0.31*z)*scratch;
        float chased=0.57+0.431*segments+0.193*faceLight+0.331*bounce;
        ring*=chased;
        face*=1.0-0.57*trough;
        face+=ring*(0.079+0.171*faceLight+0.11*segments)*(band+0.41*rim);
        face+=mix(ivory,brass,0.719)*u_p.w*land*(0.691*station+0.231*marks);
        float pearl=0.039-0.019*z;
        vec2 small=dial-turn(-rotation)*vec2(radius,0.0);
        float gem=length(small);
        float socket=softTrace(gem-pearl,0.0037,aa);
        float fillGem=1.0-smoothstep(-aa,aa,gem-pearl);
        float flash=spot((small/pearl-vec2(-0.31,0.31))*4.71);
        float recessed=bell((gem-pearl)/0.013);
        vec2 stone=small/pearl;
        float shading=smoothstep(-1.11,0.837,stone.y-stone.x);
        vec3 cabochon=mix(blue,brass,z*z)*(0.013+0.241*shading*shading);
        float pin=bell((gem-pearl*0.631)/(aa+0.0013));
        face*=1.0-0.69*recessed;
        face=mix(face,cabochon+ivory*flash*2.31+0.29*pin*blue*(1.0-shading),fillGem);
        face+=socket*brass*patina*(0.057+0.73*shading);
      }
      // The four cardinal points have a darker half at the fold.
      vec2 crossLine=abs(dial);
      float d=compassPoint(vec2(min(crossLine.x,crossLine.y),max(crossLine.x,crossLine.y)),0.627,0.043);
      float split=sin(4.0*a);
      float seam=smoothstep(-aa,aa,split*h*0.25);
      float card=1.0-smoothstep(-aa,aa,d);
      vec3 fold=mix(brass,ivory,seam)*(0.019+0.127*seam)*patina;
      face=mix(face,fold,u_p.z*card)+u_p.z*0.29*brass*softTrace(d,0.0029,aa);
      float tick=division(a,h,60.0*(1.0+floor(2.0*u_complexity+0.5)),0.0027,aa)*softTrace(h-0.721,0.011,aa);
      face+=u_p.w*ivory*0.33*tick;
      vec2 spindle=q-0.023*view;
      float azimuth=-0.31+0.797*m.x+0.231*s.y;
      vec2 vector=turn(-azimuth)*spindle;
      float projectedBlade=compassPoint(turn(-azimuth)*(spindle-vec2(0.023,-0.039)),0.679,0.053);
      face*=1.0-0.81*smoothstep(-0.019,0.023,-projectedBlade);
      float width=0.053;
      float edge=compassPoint(vector,0.689,width);
      float cut=smoothstep(-aa,aa,vector.x);
      // Opposed polished faces. The file marks stay in the metal's
      // reference frame while the softbox crosses the ridge.
      float foldAngle=azimuth+tilt;
      float keyAt=cos(foldAngle-0.391)+0.27*vector.y;
      float left=0.119+0.231*keyAt*keyAt+0.83*bell(5.173*(keyAt-0.81));
      float right=0.031+0.071*keyAt*keyAt+0.37*bell(4.739*(keyAt-0.317));
      vec3 tip=mix(brass,vec3(0.93,0.27,0.031),0.319);
      vec3 bow=mix(silver,tip,smoothstep(-aa,aa,vector.y));
      float dust=grainField(vector,131.0);
      float groove=grainField(vector*vec2(1,0.139),137.0);
      float glare=bell(7.137*(vector.y-0.397*m.y));
      float keyLine=softTrace(edge+0.0021,0.0021,aa);
      float ridge=softTrace(vector.x,0.0027,aa);
      vec3 blade=bow*mix(left,right,cut)*(1.0+0.137*dust+0.239*groove);
      blade+=ivory*(0.317+0.731*glare)*(keyLine+0.53*ridge);
      face=mix(face,blade,1.0-smoothstep(-aa,aa,edge));
      float boss=length(spindle);
      float bevel=softTrace(boss-0.071,0.0051,aa);
      float ruby=softTrace(boss-0.041,0.0039,aa);
      float glint=spot((spindle-vec2(-0.017,0.013)+view*0.043)*137.0);
      float lathe=softTrace(boss-0.059,0.003,aa);
      float spin=dot(spindle,vec2(-0.713,0.701))/max(aa,boss);
      float keyway=0.21+0.79*spin*spin;
      vec3 pivot=brass*(0.013+0.47*lathe+0.271*keyway*keyway)*scratch;
      pivot+=ivory*(0.57*ruby+0.931*bevel)*keyway;
      vec3 pin=blue*(0.031+0.371*bell((boss-0.027)/0.009)*max(0.0,-spin));
      pivot=mix(pivot,pin,1.0-smoothstep(-aa,aa,boss-0.037))+ivory*3.91*glint;
      face*=1.0-0.93*softTrace(length(spindle-vec2(0.011,-0.019))-0.071,0.019,aa);
      face=mix(face,pivot,1.0-smoothstep(-aa,aa,boss-0.079));
      float mask=1.0-smoothstep(0.731,0.753,r);
      float occlusion=0.19+0.81*smoothstep(0.0,0.137,0.751-r);
      float reflection=bell((q.x-0.47*q.y-0.631*m.x)/0.131);
      vec3 glass=silver*(0.009*reflection+0.0061*shaft+0.037*bounce+0.0037*reflectionBand);
      glass+=ivory*0.141*softTrace(r-0.743,0.003,aa);
      c=mix(c,face*occlusion+glass,mask);
    }
    c+=u_pal[0]*0.51;
    float gate=length((fn-0.5)*vec2(1.071,1.173));
    float tone=luma709(c)/(0.181+0.671*smoothstep(0.201,0.591,gate));
    return c*inversesqrt(1.0+tone*tone);
  }
`;
