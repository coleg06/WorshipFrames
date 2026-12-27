// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A lathe-cut surface. The hairlines have a finite physical width
// and disappear together as a group below the preview's resolution.
const TURNTABLE = SPECTRAL_LIGHT + glsl`
  float turning(float r,float density,float metric) {
    float footprint=opticalPixel()*density*metric;
    float visible=1.0-smoothstep(0.173,0.447,footprint);
    return visible*cos(TAU*r*density);
  }
  float onPlate(float d,float width) {
    float px=0.79*opticalPixel();
    return 1.0-smoothstep(width-px,width+px,abs(d));
  }
  float engraved(float scale,float pitch,float width) {
    // Angular pitch in frame heights. Integrate fine lines toward
    // average coverage when their spacing is subpixel.
    float offset=(fract(scale+0.5)-0.5)*pitch;
    float coverage=penumbra(offset,width);
    float mean=min(1.0,1.77245*width/pitch);
    return mix(coverage,mean,smoothstep(0.23,0.67,opticalPixel()/pitch));
  }
  float orbitAngle(vec2 q){
    return dot(q,q)>1e-10 ? atan(q.y,q.x) : 0.0;
  }
`;

// A kinetic bezel cut into dark anodised stock. The groups of fine
// index marks turn inside the edge; the narrow key and the reflection
// on the brushed metal move independently of the engraved marks.
export const KINETIC_RINGS = TURNTABLE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.419,1.051);
    vec2 m=lampOrbit(u_seed.x+0.319,t,travel);
    vec2 n=lampOrbit(u_seed.w+0.717,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.537,1.357,aspect);
    float stage=max(0.0,aspect-1.79);
    vec2 p=framePoint(fn);
    vec2 q=p-vec2(-0.421*aspect,-0.311-0.059*tall);
    q=turn(-0.191)*q;
    float size=(1.0+0.373*tall)/(1.0+0.207*stage);
    vec2 plane=size*vec2(max(0.49,0.779-0.031*stage),1.141);
    q*=plane;
    float r=length(q);
    vec2 dir=q/max(0.001,r);
    float angle=orbitAngle(q);
    float metric=max(0.19,length(dir*plane));
    float pitch=0.171-0.011*(u_p.x-3.0);
    float gap=0.157+pitch*(u_p.x-1.0);
    float end=gap+0.081;
    vec3 jade=gel(u_pal[1]),magenta=gel(u_pal[2]);
    vec3 bronze=gel(u_pal[3]),white=lampColour();
    vec3 ground=dispersed(u_pal[1],0.391);
    float wash=bell((p.y+0.111*p.x-0.317*m.x-0.171)/0.219);
    float top=spot((fn-vec2(0.901+0.109*n.y,1.041))*vec2(4.1,4.7));
    float wing=bell((fn.y-0.391*fn.x+0.193-0.171*m.y)/0.219);
    vec3 c=ground*(0.011+0.039*wash)+magenta*(0.147*top+0.043*wing);
    float shaft=sin(angle-0.711-0.53*n.x);
    float key=bell(shaft/0.261);
    float flash=bell((shaft+0.13)/0.091);
    float score=turning(r,243.0,metric)+0.431*turning(r,397.0,metric);
    float sanding=1.0+(0.107+0.139*u_complexity)*score+0.293*grainField(p,391.7);
    float plate=onPlate(r,end);
    float fall=smoothstep(0.031,0.139,r);
    c*=1.0-0.771*bell((r-end)/0.093);
    vec3 disc=ground*(0.011+0.139*key+0.059*flash)*fall;
    disc+=jade*bell((r-0.071)/0.149)*(0.041+0.131*wash);
    disc+=magenta*(0.019+0.113*wing)*bell((r-end+0.131)/0.171);
    c=mix(c,disc*sanding,plate);
    vec3 lamp=vec3(0);
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float z=(k+0.5)/u_p.x;
      float radius=0.157+pitch*k;
      float d=(r-radius)/metric;
      float phase=angle+1.137*k+0.309*m.y+0.271*sin(k*3.11)*n.x;
      float light=bell(sin(phase-0.81)*2.731);
      float open=0.5+0.5*cos(2.0*phase+0.231*n.x);
      float edge=smoothstep(0.21,0.531,open);
      float off=0.107+0.671*edge+0.441*key;
      float width=u_p.y*(1.39+0.231*z);
      vec3 coat=dye(jade,magenta,0.21+0.591*z+0.211*cos(2.191*k+0.73*m.x));
      float relief=penumbra(d+0.31*width,0.571*width);
      float lip=grazing(d-0.523*width,0.317*width,0.119*width);
      float crown=penumbra(d+0.871*width,0.131*width);
      float shadow=1.0-0.817*penumbra(d-width*1.151,0.019);
      c*=shadow;
      vec3 face=coat*(0.019+0.183*relief+0.217*lip)*off;
      c=mix(c,face*sanding,onPlate(d,width));
      lamp+=mix(coat,white,0.163+0.421*light)*off*(lip*(0.21+0.713*light)+0.17*crown);
      // Keep every division integral around the complete turn.
      float major=7.0+floor(3.0*k+14.0*u_p.z);
      float sector=(angle+1.137*k+0.053*m.y+0.081*sin(k*3.11)*n.x)*major/TAU;
      float steps=TAU*radius/major;
      float mark=engraved(sector,steps,0.00217);
      float number=3.0+floor(3.0*u_complexity);
      float ticks=engraved(sector*number,steps/number,0.00103);
      float guide=(0.461*pitch+0.017*u_p.z)*(i==0?0.671:1.0);
      float longCut=onPlate((r-radius)+guide*0.829,0.011+0.009*u_p.z);
      float shortCut=onPlate((r-radius)+guide,0.0041+0.007*u_p.z);
      float etch=mark*longCut+ticks*shortCut*(0.17+0.63*u_complexity);
      float slit=bell((cos(phase)-0.971)/0.139);
      vec3 gold=mix(bronze,white,0.63*light);
      c+=gold*etch*(0.081+0.317*key+0.173*light)*sanding;
      float backing=penumbra((r-radius+1.191*guide)/metric,0.0049);
      c+=coat*backing*u_complexity*(0.069+0.347*open);
      lamp+=gold*(0.431+0.61*edge)*light*crown*u_complexity;
      lamp+=gold*(0.197+0.891*u_p.w)*slit*(lip+0.411*etch+0.213*relief);
      lamp+=coat*bell(d/0.069)*edge*(0.037+0.091*light);
    }
    float border=penumbra((r-end)/metric,0.0027);
    lamp+=jade*border*(0.117+0.31*key);
    c+=magenta*bell((p.y+0.271*p.x+0.131*n.x-0.561)/0.083)*0.059;
    return negativeLight(c,lamp,fn);
  }
`;

// Enamel segments in concentric tracks. Measure both distances in
// screen units so the short gold end faces match the long, curved
// bevel. Each segment throws its own shadow across the plate.
export const CONCENTRIC_ARC_ARRAY = TURNTABLE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.311,1.063);
    vec2 m=lampOrbit(u_seed.x-0.109,t,travel);
    vec2 n=lampOrbit(u_seed.z+0.137,-t,travel);
    float ar=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.491,1.497,ar);
    float stage=max(ar-1.819,0.0);
    vec2 p=framePoint(fn);
    float shift=0.487-0.091*portrait;
    vec2 q=p-vec2(shift*ar,-0.593-0.113*portrait);
    vec2 scale=vec2(0.631/(1.0+0.337*stage),0.831)*(1.0+0.171*portrait);
    q*=scale;
    float r=length(q),a=orbitAngle(q);
    vec2 dir=vec2(cos(a),sin(a));
    // The radius and the rail end see different pixel footprints on
    // an elliptical track. Convert both before rounding the corners.
    float radial=length(scale*dir);
    float axial=length(scale*dir.yx);
    float px=0.83*opticalPixel();
    float pitch=0.811/(u_p.x-1.0);
    vec3 indigo=gel(u_pal[1]),brass=gel(u_pal[2]);
    vec3 pale=lampColour(),violet=dispersed(u_pal[1],-0.307);
    float polished=1.0+0.227*grainField(p,433.0)+0.117*turning(r,311.0,radial)+0.069*grainField(p,157.0);
    float arch=bell((r-0.58-0.171*m.x)/0.291);
    float roof=spot((fn-vec2(0.093+0.093*n.y,1.069))*vec2(3.31,4.17));
    float floorLamp=spot((fn-vec2(0.61-0.19*m.x,-0.163))*vec2(3.89,6.21));
    float diagonal=p.y-0.471*p.x+0.319*m.x;
    float stripe=bell((diagonal-0.171)/0.187);
    vec3 c=indigo*(0.011+0.051*arch+0.039*stripe)+violet*roof*0.117;
    c+=brass*(0.179*floorLamp+0.009*stripe);
    vec3 shine=vec3(0);
    for(int i=0;i<9;i++){
      float k=float(i);
      if(k>=u_p.x) break;
      float fraction=k/(u_p.x-1.0);
      float radius=0.211+0.811*fraction;
      float hand=(i%2==0?1.0:-1.0);
      float twist=sin(k*2.73+0.39);
      float alpha=2.191+twist*0.621+hand*(0.791+0.197*m.y)+0.227*n.x;
      float sweep=0.631+1.179*u_p.w+0.167*twist;
      float along=cos(a-alpha);
      float angle=abs(orbitAngle(vec2(along,sin(a-alpha))));
      float rim=(angle-sweep)*radius/axial;
      float width=min(0.383*pitch/scale.y,(0.013+3.097*u_p.y)*(1.0+0.311*twist));
      float d=(r-radius)/radial;
      vec2 distances=vec2(abs(d)-width,rim);
      float fillet=0.531*width;
      vec2 contour=distances+fillet;
      float sdf=min(max(contour.x,contour.y),0.0)+length(max(contour,0.0))-fillet;
      float coverage=1.0-smoothstep(-px,px,sdf);
      float face=1.0-smoothstep(-0.171*width-px,-0.171*width+px,sdf);
      float shoulder=penumbra(sdf+0.097*width,0.111*width);
      float cap=bell((rim+0.59*width)/(0.731*width))*coverage;
      float beam=sin(a-2.417-0.491*m.x+0.059*k);
      float light=bell(beam/0.291);
      float hit=bell((beam-0.21)/0.067);
      float soft=bell((diagonal+0.051*k-0.291*n.y)/0.227);
      float room=0.413+0.321*along+0.213*soft;
      bool gold=i%3==1 || i==0;
      vec3 paint=gold?dye(brass,pale,0.169):dye(indigo,violet,0.47+0.411*twist);
      vec3 lip=gold?mix(brass,pale,0.531):dye(paint,pale,0.317);
      // Bound the exponential on drivers that expand tanh to exp.
      // Distant empty pixels also evaluate this expression.
      float slope=0.5+0.5*tanh(clamp(2.071*d/width,-9.0,9.0));
      float core=0.021+0.107*slope+0.177*soft+0.311*light;
      float reflection=penumbra(d-(0.217+0.217*twist)*width,0.41*width);
      float under=bell((d+0.873*width)/(0.013+0.731*width));
      float shadow=1.0-0.831*exp(-max(0.0,sdf)/(0.013+0.273*width));
      shadow*=1.0-0.719*under*smoothstep(-0.13,0.011,-rim);
      float lightBox=0.071+0.277*light+0.231*soft+0.531*hit;
      vec3 panel=paint*core*(0.171+0.713*room);
      panel+=lip*reflection*lightBox*(0.217+0.49*u_complexity);
      // Light catches the face up to the rounded edge. Leave the
      // narrow underside in the same cast shadow all the way round.
      panel+=mix(paint,pale,0.237)*cap*lightBox*u_p.z*0.471;
      c=mix(c*shadow,paint*(0.037+0.13*slope),coverage);
      c=mix(c,panel*polished,face);
      float facing=0.573+0.417*cos(a+1.371);
      shine+=lip*lightBox*shoulder*(facing+0.57*cap*u_p.z);
    }
    float raking=length((fn-0.5)*vec2(0.913,1.971));
    float twilight=0.573+0.431*smoothstep(0.131,0.737,raking);
    return negativeLight(c*twilight,shine*twilight,fn);
  }
`;
