// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';
import { WOVEN_LIGHT } from './woven-light.js';

// A shallow studio set. Resolve the twist of three separate bands in
// depth, so the crossings carry a shadow onto whichever one passes below.
export const BRAID = WOVEN_LIGHT + RETURN_LIGHT + glsl`
  struct Band {
    vec3 face;
    float alpha;
    float depth;
    float occlusion;
    vec3 bounce;
  };
  Band silk(float phase,vec2 p,vec2 m,vec2 n,float k,vec3 tint,vec3 fill,float rate) {
    float arch=sin(phase),depth=cos(phase);
    float wave=2.817*p.x+0.631*m.x+0.43;
    float radius=0.241+0.069*cos(wave);
    float y=p.y-radius*arch;
    float slope=rate*radius*depth-0.19437*sin(wave)*arch;
    vec2 along=normalize(vec2(1.0,slope));
    vec2 across=vec2(-along.y,along.x);

    // The wide face of the tape turns edge-on at the return. Its cut
    // edge stays narrow even at the steepest part of the helix.
    float twist=phase+1.19*sin(3.21*p.x+k)+0.729*n.x;
    float roll=1.029*sin(0.547*twist+0.913*k)+0.383*sin(3.347*p.x+1.73*k+0.57*m.y);
    float oblique=cos(roll);
    float w=(0.006+0.135*oblique)*u_p.y;
    float h=y*sqrt(along.x);
    float flutter=0.5+0.5*sin(1.79*phase+0.49*m.y+0.837*k);
    float wind=2.213*p.x+0.673*m.y+0.813*k;
    // A loose selvedge is longer than the inside of a turn.
    float drag=0.141*sin(wind)+0.079*sin(phase*2.043+0.719*n.x);
    h+=w*drag;
    w*=0.811+0.311*flutter;
    float f=h/w;
    float nearPlane=smoothstep(-0.83,0.81,depth);
    float blur=0.017*(1.0-nearPlane)*(1.0-nearPlane);
    // Measure across the projected edge, including the turn of the
    // ribbon and portrait framing. Filter both hems at the same scale.
    float distanceToHem=abs(h)-w;
    float area=length(vec2(dFdx(distanceToHem),dFdy(distanceToHem)));
    float projected=area*opticalPixel()*u_resolution.y;
    float aa=length(vec2(max(0.79*opticalPixel(),0.89*projected),blur));
    float cover=smoothstep(-aa,aa,w-abs(h));
    float edge=clamp(f,-1.0,1.0);
    float tangentRate=rate*radius;
    float bulge=tangentRate*tangentRate/(2.0+tangentRate*tangentRate);
    float u=(phase+0.239*bulge*sin(2.0*phase))/rate;
    vec2 yarn=vec2(0.791*u+0.137*k,0.091*f+0.319*k);
    vec3 thread=textile(yarn,1.0+11.9*(1.0-nearPlane));
    float grain=clamp(0.721+3.917*thread.b+0.567*thread.r,0.701,1.783);
    float turns=0.117*(1.0+sin(2.973*u+1.731*k))*edge;
    float rib=18.13*f+0.129*sin(4.17*u+0.57*k)+turns;
    float visible=1.0-smoothstep(0.101,0.429,fwidth(rib)*opticalPixel()*u_resolution.y);
    float satin=1.0+0.159*visible*cos(TAU*rib)*nearPlane;
    float edgeWidth=length(vec2(0.00143,0.86*aa));
    float selvedge=(0.00143/edgeWidth)*bell((abs(h)-0.951*w)/edgeWidth);
    float stitchWidth=length(vec2(0.00093,0.86*aa));
    float stitch=(0.00093/stitchWidth)*bell((abs(h)-0.889*w)/stitchWidth);
    float picks=117.0*u+0.217*sin(5.37*u);
    float sa=1.0-smoothstep(0.161,0.421,fwidth(picks)*opticalPixel()*u_resolution.y);
    stitch*=1.0+0.57*sa*cos(TAU*picks);
    float density=0.041+0.84*nearPlane;
    float alongFold=3.719*u+2.119*k+0.619*sin(1.157*u+k);
    float fold=5.211*edge+1.147*sin(alongFold);
    float wrinkle=12.371*edge+1.471*cos(6.717*u+1.17*k);
    float flank=0.891*roll+0.457*cos(fold)+0.211*sin(wrinkle)+0.211*edge;
    vec3 normal=vec3(across*sin(flank),cos(flank));
    vec3 warp=yarnTangent(normal,along);
    vec3 weft=cross(normal,warp);
    vec3 rake=normalize(vec3(-0.39+0.219*m.y,0.773,0.479));
    vec3 sky=normalize(vec3(0.49,-0.327+0.173*n.x,0.83));
    float shine=silkLobe(normal,weft,rake,vec2(0.221,0.833));
    float catchLight=silkLobe(normal,warp,sky,vec2(0.391,0.231));
    float pearl=0.5+0.49*cos(2.791*u+0.713*n.x+1.13*k);
    float graze=1.0-smoothstep(0.119,0.891,abs(normal.z));
    float back=0.37+0.61*smoothstep(-0.871,0.617,dot(normal,rake));
    float trim=0.61+0.371*cos(0.79*sin(alongFold)+2.13*edge+u_seed.x);
    vec3 dye=mix(tint,fill,0.113+0.083*sin(fold));
    vec3 filament=mix(dye,vec3(1.0),0.323+0.195*pearl);
    vec3 trans=mix(tint,fill,0.319)*back*(0.041+0.109*pearl);
    vec3 face=dye*(0.039+0.137*graze+0.049*back)+trans;
    // Backlight grazing across folded yarn concentrates on the raised
    // edge. The weft highlight spreads out behind the point of focus.
    float crest=0.81*sin(alongFold*1.26+0.391*n.x+1.18*k);
    float shaft=penumbra((edge-crest)*w,0.079*w+0.371*blur);
    float shoulder=bell((edge-crest)*2.83);
    float sheet=0.5+0.497*cos(2.37*u+0.69*m.y+0.83*k);
    float strength=sheet*(0.173+0.659*graze);
    face+=filament*(0.191*shoulder+0.519*shaft)*strength;
    face+=dye*shoulder*(0.081+0.21*pearl);
    face+=filament*(0.797*shine+0.513*catchLight)*(0.57+0.491*pearl);
    float turnWidth=0.021*w+0.89*aa;
    float border=smoothstep(-turnWidth,turnWidth,abs(h)-0.903*w);
    float tension=(0.89+0.37*abs(roll))*smoothstep(1.0,6.3,w/aa);
    face*=1.0-(0.379+0.211*graze)*border;
    face+=filament*(0.419+1.31*graze)*(selvedge+0.671*stitch)*tension*nearPlane;
    face+=mix(filament,dye,0.53)*trim*nearPlane*border*(0.131+0.219*back);
    face*=grain*satin*(0.31+0.91*density);
    vec3 spill=dye*(0.019+0.061*sheet)*bell((h-0.033)*7.371);
    float fog=bell(h*3.19)*(1.0-nearPlane);
    float alpha=cover*clamp(0.413+0.123*graze+0.147*grain+0.29*border,0.39,0.957);
    float drop=0.211*smoothstep(-0.033,0.017,w-abs(h+0.021));
    float contact=0.171*smoothstep(-0.031,0.011,w-abs(h+0.015));
    return Band(face,alpha,depth,(drop+contact)*density,spill+fill*0.021*fog);
  }
  void inOrder(inout Band a,inout Band b) {
    if(a.depth>b.depth){
      Band tmp=a;
      a=b;
      b=tmp;
    }
  }
  vec3 layerSilk(vec3 base,Band strand){
    return mix(base*(1.0-strand.occlusion),strand.face,strand.alpha);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.071,1.17);
    vec2 m=lampOrbit(u_seed.z+2.391,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.391,returnPhase(t),travel);
    vec2 p=gelPoint(fn);
    p.x*=1.0+0.891*(1.0-smoothstep(0.59,1.33,u_resolution.x/u_resolution.y));
    vec2 q=turn(-0.291+0.073*m.y)*p;
    q.y-=0.141*sin(2.813*q.x+0.719*n.y)+0.051*m.x;
    float rate=u_p.x*(1.169+0.873*u_complexity);
    float u=q.x*rate+0.791*m.x+0.279*n.y+0.239*sin(2.617*q.x+0.821*n.x)+0.391*u_seed.w;
    vec3 blue=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    Band a=silk(u,q,m,n,0.0,blue,rose,rate);
    Band b=silk(u+TAU/3.0,q,m,n,1.0,rose,gold,rate);
    Band c=silk(u-TAU/3.0,q,m,n,2.0,gold,blue,rate);
    inOrder(a,b);inOrder(b,c);inOrder(a,b);
    float high=spot((p-vec2(0.561+0.251*m.x,0.631))*vec2(2.71,5.31));
    float low=spot((p-vec2(-0.73+0.319*n.y,-0.517))*vec2(2.91,3.73));
    vec3 pad=rose*(0.011+0.271*high)+blue*(0.023+0.371*low);
    float studio=bell((p.x-0.31*n.x-0.217*p.y)/0.519);
    pad+=mix(blue,rose,0.47)*studio*0.057;
    // Broad light scatter exists between the bands and the backdrop.
    // Accumulate it before covering the backdrop, independent of draw order.
    vec3 wall=textile(vec2(0.47*p.x-0.331*p.y,0.51*p.y+0.131*p.x),9.0);
    pad*=0.269+0.121*grainField(p,2.1)+3.617*wall.b;
    pad+=a.bounce+b.bounce+c.bounce;
    vec3 color=layerSilk(layerSilk(layerSilk(pad,a),b),c);
    return negativeLight(color,vec3(0.0),fn);
  }
`;

// Five pieces of opal glass wrap a common spindle. The stretched
// inclusions are fixed to the pull of the molten ribbon. A grazing
// strip light finds the rolled edge before crossing the face.
// Distances are in frame heights so a narrow inner fold resolves as
// a single soft reflection, without the sparkle of a polar singularity.
export const VORTEX = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.29,1.071);
    vec2 m=lampOrbit(u_seed.z+0.39,t,travel);
    vec2 n=lampOrbit(u_seed.x+1.219,-t,travel);
    float wide=smoothstep(0.57,1.61,u_resolution.x/u_resolution.y);
    vec2 p=gelPoint(fn);
    p.x*=1.39-0.39*wide;
    vec2 v=p-vec2(0.213+0.379*wide+0.037*m.x,-0.149+0.067*n.y);
    v.y*=1.173+0.057*m.y;
    float r=sqrt(dot(v,v)+0.0000001);
    vec2 dir=v/r;
    float angle=r<0.001?0.0:atan(v.y,v.x);
    float twist=u_p.x*(0.159+0.187*u_complexity);
    float spindle=log(r+0.073);
    float sweep=angle+twist*spindle+0.271*m.y+0.139*n.x;
    float aa=1.177*opticalPixel();
    float metric=r*inversesqrt(1.0+twist*twist);
    vec2 pixels=vec2(textureSize(u_material,0));
    float pull=1.0-exp(-1.139*r);
    float vanishing=smoothstep(aa,0.193+aa,r);
    vec3 green=gel(u_pal[1]),purple=gel(u_pal[2]),aqua=gel(u_pal[3]);
    vec3 deep=dispersed(green,1.117),pearl=lampColour();
    vec3 c=mix(deep,purple,0.5+0.43*dir.y)*(0.009+0.011*vanishing);
    vec3 shine=vec3(0);
    float lamp=dot(dir,vec2(cos(0.791+m.x),sin(0.791+m.x)));
    for(int i=0;i<5;i++){
      float k=float(i),hand=(i%2==0?1.0:-1.0);
      float turnPhase=0.913*k+0.731*spindle+0.517*n.y;
      float ripple=cos(turnPhase+0.717*m.x);
      float angleDelta=sweep-TAU*k/5.0+0.123*ripple+0.057*hand*sin(3.731*r-0.419*m.x);
      float offset=atan(sin(angleDelta),cos(angleDelta));
      float width=(0.681+0.137*sin(turnPhase+0.419)+0.117*ripple)*u_p.y;
      float s=offset/width;
      float d=(abs(offset)-width)*metric;
      float mask=1.0-smoothstep(-aa,aa,d);
      float edge=penumbra(d+min(0.0073,0.061*metric),min(0.0063,0.057*metric));
      float shadow=smoothstep(-aa,0.083+aa,-d+0.071);
      float support=1.0-0.893*shadow;
      vec2 at=vec2(0.071+0.859*pull,0.497+0.313*hand*s);
      at+=vec2(0.045*sin(4.19*k),0.139*cos(3.091*k));
      at.y+=0.017*sin(17.93*r+3.91*k);
      vec2 dx=dFdx(at)*pixels,dy=dFdy(at)*pixels;
      float mip=log2(max(2.71,1.119*aa*u_resolution.y*max(length(dx),length(dy))));
      vec3 streak=textureLod(u_material,at,mip).rgb;
      vec3 strata=textureLod(u_material,at,max(mip,4.57)).rgb;
      float flow=luma709(strata);
      float stria=luma709(streak-strata);
      float depth=clamp(0.29+2.917*flow+2.071*stria,0.197,1.83);
      float caustic=smoothstep(0.013,0.651,streak.r-streak.b+0.411*stria);
      float fire=smoothstep(0.173,0.897,streak.r+0.391*stria);
      float flare=smoothstep(0.071,0.417,streak.g+0.317*stria);
      float lift=sin(1.531*turnPhase+0.61*m.y+0.219*r);
      float fold=hand*s+(0.39+0.137*ripple)*lift+0.27*(flow-0.23);
      float facing=0.137*lamp+0.53*lift+0.173*ripple;
      float tube=bell((fold-0.173-0.117*facing)/0.103);
      float falloff=bell((fold-0.231-0.119*facing)/0.479);
      float side=bell((fold+0.839+0.217*lamp)/0.237);
      float body=bell((fold+0.37)*1.73);
      float gleam=bell((fold-0.193)*3.97);
      float lampKey=0.53+0.317*lamp+0.219*lift;
      // Veins scatter a second colour from the intersecting sheet.
      // Keep the hue of the body tied to its own palette stop.
      float pigment=0.173+0.131*sin(2.71*k+1.331);
      vec3 ink=i%2==0?dye(purple,deep,pigment):dye(green,aqua,pigment);
      vec3 border=mix(ink,pearl,0.319+0.183*lamp);
      vec3 flash=mix(ink,pearl,0.197);
      vec3 vein=dye(ink,i%2==0?aqua:purple,0.679*caustic);
      vec3 oxide=mix(vein,mix(gel(u_pal[3]),vec3(1.0,0.731,0.319),0.757),0.659+0.237*lamp);
      float bright=0.791+0.471*lampKey;
      vec3 panel=vein*(0.021+0.217*body+0.191*gleam)*depth*bright;
      panel+=ink*(0.071+0.21*falloff+0.117*side)*(0.617+0.537*lampKey)*flow;
      panel+=flash*(0.031+0.153*tube+0.297*side)*caustic*bright;
      panel+=oxide*fire*(0.097+0.139*body+0.119*lampKey)*bright;
      panel+=mix(vein,flash,0.47)*(0.029+0.371*gleam+0.173*side)*flare;
      panel+=mix(aqua,deep,0.371+0.217*lift)*(0.017+0.147*gleam)*max(0.0,lampKey);
      panel*=1.0-0.347*bell((abs(s)-0.917)*11.3);
      float rake=bell((facing+0.139)/0.237);
      float spark=bell((lamp-0.53+0.239*lift)/0.137);
      vec3 reflection=border*(0.053+0.671*rake+0.443*spark)*edge;
      reflection+=flash*(0.037+0.291*spark+0.113*rake)*tube*mask*(0.59+depth);
      reflection+=vein*(0.071+0.391*caustic)*rake*falloff*mask;
      reflection+=oxide*fire*(0.117+0.719*rake+1.751*spark)*(0.719*flare+0.347*caustic)*mask;
      c=mix(c*support,panel,mask);
      shine=shine*(1.0-mask)*support+reflection;
    }
    float field=length((fn-vec2(0.47,0.49))*vec2(1.113,2.471));
    float veil=0.327+0.761*smoothstep(0.153,0.831,field);
    // The vanishing point sees the back of the box. A diffuse light
    // held below the last turn avoids a hard black aperture.
    vec3 core=mix(deep,purple,0.37+0.17*m.x);
    vec3 seat=core*(0.057+0.091*bell(r/0.069))+aqua*0.027;
    return negativeLight(mix(seat,c,vanishing)*veil,shine*vanishing*veil,fn);
  }
`;
