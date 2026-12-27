// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// Four fans opening on staggered pivots. Unfold the panels into a
// common cloth coordinate so the couching crosses each fold, then
// light the raised and recessed faces from opposite sides of the stage.
export const CROWN = SPECTRAL_LIGHT + RETURN_LIGHT + glsl`
  float piping(float d,float width,float px){
    float spread=inversesqrt(width*width+px*px);
    return width*spread*bell(d*spread);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.419,1.073);
    vec2 m=lampOrbit(0.31+u_seed.z,t,travel);
    vec2 n=lampOrbit(2.719+u_seed.x,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    float footprint=opticalPixel();
    float wide=max(0.0,ar-1.791);
    float panorama=smoothstep(0.0,2.19,wide);
    vec3 blue=gel(u_pal[1]),rose=gel(u_pal[2]);
    vec3 gold=gel(u_pal[3]),white=mix(gold,vec3(1),0.697);
    vec3 c=blue*(0.017+0.123*bell((p.x-0.61*m.y+p.y*0.43)/0.41));
    c+=rose*(0.017+0.149*bell((p.x+0.917*n.x-p.y*0.717)/0.491));
    c*=0.57+0.217*grainField(p,4.317);
    vec3 metallic=vec3(0.0);
    float silkBehind=0.0;
    vec2 size=vec2(textureSize(u_material,0));
    for(int i=0;i<4;i++){
      float k=3.0-float(i);
      vec2 move=turn(1.71*k)*m;
      vec2 light=turn(1.17*k)*n;
      vec2 origin=vec2(0.139*sin(k*2.17)+0.057*move.x,-0.877+0.031*k);
      // A second and third pivot fill the outside screens of a
      // panoramic stage without flattening the folds on the centre one.
      origin.x+=wide*(i==1?-0.41:(i==2?0.43:0.0));
      // On very wide screens the pivot sits further below the crop.
      // Increase the radius by the same amount, preserving the height
      // of each crest and the apparent pitch of its stitching.
      float setback=min(1.39,wide)*(i==3?0.21:0.59);
      origin.y-=setback;
      vec2 q=p-origin;
      float radius=length(q);
      float a=atan(q.x,q.y);
      float pivot=0.119*move.y+0.051*light.x;
      float opening=0.793+0.173*u_p.x*(1.0+0.637*move.x);
      float angle=(a-pivot)/opening;
      float count=(7.9+1.7*k)*(0.717+0.479*u_complexity)/(0.759+0.293*u_p.y);
      float tension=0.031*sin(3.19*angle+0.317*k)+0.023*light.x;
      count*=1.0+0.79*setback;
      float turns=count*(angle+tension*radius)+0.371*k;
      float px=footprint/(radius*opening);
      float resolution=count*px;
      float focus=1.0-smoothstep(0.163,0.517,resolution);
      // The tangent and the height share a continuous derivative,
      // including the valley of a fold seen on a short panoramic wall.
      float ridge=0.5+0.5*cos(TAU*turns);
      float face=0.5-0.5*focus*sin(TAU*turns);
      float height=0.237+0.431*u_p.z;
      float pitch=radius*opening/count;
      float rise=height*pitch*(ridge-0.5)*focus;
      float wing=mix(0.217,0.073,panorama)*(sqrt(a*a+0.073)-0.269);
      float wave=0.073*cos(5.31*angle+1.53*k)+0.057*move.x;
      float liftFan=i==1||i==2?0.061*min(wide,2.49):0.0;
      float crown=0.439+0.179*k+liftFan+wing+wave;
      float crest=crown+setback+0.059*u_p.x*light.y;
      float inset=crest-radius;
      float d=inset+0.191*rise;
      float aa=max(footprint,0.73*fwidth(d));
      // Integrate the fine weave before applying fold shadows. Lay the
      // embroidered border just inside the edge of the fan.
      float shuttle=i%2==0?1.0:-1.0;
      float selvedge=0.903+0.031*cos(2.31*k)+0.013*sin(4.37*angle);
      float u=0.5+0.083*sin(k*1.731)+shuttle*angle*(0.223+0.031*cos(k*3.73));
      vec2 sheet=vec2(u,selvedge-(inset+0.197*rise)*(1.53+0.27*k));
      vec2 uvStep=fwidth(sheet)*size;
      float lod=log2(max(1.0,0.721*length(uvStep)*(1.0+0.631*u_cameraSafe)));
      vec2 texel=1.0-abs(mod(sheet,2.0)-1.0);
      vec3 weave=textureLod(u_material,texel,lod).rgb;
      float thread=max(0.0,dot(weave,vec3(0.53,0.53,-0.063)));
      float cloth=0.131+1.71*weave.b+0.519*sqrt(weave.g);
      vec2 tangent=vec2(cos(a),-sin(a));
      vec2 radial=vec2(sin(a),cos(a));
      float slope=(2.0*face-1.0)*height*focus;
      vec3 normal=normalize(vec3(tangent*slope+radial*(0.31+rise/radius),1.0));
      vec3 source=normalize(vec3(1.31*move.x,0.57+0.71*light.y,0.59));
      float incident=max(0.0,dot(normal,source));
      float spec=bell((dot(normal.xy,tangent)-0.713*light.x+0.311*a)/0.229);
      float key=bell((a-0.97*move.y-0.51*light.x)/0.459);
      float peak=bell((a-0.97*move.y-0.51*light.x)/0.151);
      float back=ridge*focus+0.5*(1.0-focus);
      float body=0.119+0.331*back+0.813*incident*(0.35+0.65*back);
      float lift=0.063+0.439*key+0.517*bell(inset/0.161);
      vec3 silk=dye(blue,rose,0.413+0.431*cos(3.19*angle-2.613*k));
      vec3 layer=silk*(body*lift+0.31*spec*key)*cloth;
      // Measure arc distance from the crest. A height difference here
      // would square the falloff twice, flattening the top of the shine.
      float arc=sin(0.5*TAU*turns)*pitch/(0.5*TAU);
      float edge=piping(arc,0.00313,aa);
      layer+=mix(silk,white,0.319)*edge*focus*lift*height*0.513;
      float power=(0.157+1.413*u_p.w)*(0.153+1.03*incident+1.13*key);
      float stitch=0.411+0.771*thread+0.197*grainField(p,159.0);
      vec3 highlight=gold*power*thread*stitch*(0.269+1.037*peak+0.417*spec)*(0.113+0.817*back);
      highlight+=white*power*thread*thread*spec*0.763*body;
      float trim=0.00127+0.00197*u_p.y;
      float seam=piping(d-trim,trim,aa);
      float cord=piping(d-trim*0.571,0.271*trim,aa);
      float seamLight=0.619+0.319*face+0.109*grainField(p,107.0);
      float lip=piping(d-trim*1.619,0.39*trim,aa);
      layer*=1.0-0.713*seam;
      highlight+=power*seamLight*body*(gold*seam*0.191+white*cord*(0.131+0.913*peak+0.393*spec)+gold*lip*0.071);
      // A near fold can shadow its neighbour. The stage behind the
      // fans is too far away to catch a tight contact shadow.
      float shadow=silkBehind*bell(min(0.0,d)/0.049);
      c*=1.0-0.857*shadow;
      float cover=smoothstep(-aa,aa,d);
      silkBehind=mix(silkBehind,1.0,cover);
      c=mix(c,layer,cover);
      metallic=mix(metallic*(1.0-shadow*0.857),highlight,cover);
    }
    float area=length((fn-0.5)*vec2(1.19,1.97));
    float meter=0.163+1.13*smoothstep(0.159,0.713,area);
    float veil=0.109+0.971*smoothstep(0.13,0.737,area);
    return negativeLight(c*meter,metallic*veil,fn);
  }
`;
