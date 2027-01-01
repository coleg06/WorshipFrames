// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { LANTERN_WASH } from './colour-wash.js';

// A lamp behind translucent, hand-poured layers of glass. The low
// arc of the melt catches a narrow, bright line. Deeper streaks fan
// out below the surface as the pool tips towards the lamp.
export const HORIZON_MELT = LANTERN_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.53,1.037);
    vec2 m=lampOrbit(u_seed.z+0.89,t,span);
    vec2 n=lampOrbit(u_seed.w+0.31,2.0*t,span);
    vec2 v=lampOrbit(u_seed.y-0.37,-t,span);
    vec2 p=lanternField(fn);
    float flow=u_p.y,breath=u_p.z;
    float centre=0.219+1.37*flow*m.x;
    float x=p.x-centre;
    float y=p.y+0.261/u_p.x-0.037*breath*m.y;
    // Keep the curve shallow on a long LED wall.
    float bend=p.x*inversesqrt(1.0+0.617*p.x*p.x);
    float line=y-(0.039+0.083*breath*v.x)*bend;
    line+=0.091*bend*bend+0.027*sin(4.31*bend+0.871*n.y);
    vec2 q=vec2(p.x-0.631*flow*n.x,line);
    float wave=brush(q*vec2(1.71,3.31)+u_seed.xy+0.31*v);
    float sway=brush(q*vec2(3.41,5.31)+u_seed.wz+0.439*wave+0.179*m);
    float d=line+0.029*wave+0.009*sway;
    vec2 shear=vec2(1.79*q.x,31.0*d+0.617*wave)+u_seed.zw-0.39*n;
    float stria=brush(shear);
    float flowLine=projectedBrush(shear*vec2(1.31,2.73)+0.53*stria+0.31*v);
    float fine=projectedGrain(0.057*shear,113.0);
    float slub=0.763*stria+0.43*flowLine+0.27*u_complexity*fine;
    float grain=grainField(framePoint(fn),391.0);
    vec3 plum=gel(u_pal[1]),coral=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 pink=dispersed(u_pal[1],0.619);
    vec3 dusk=dispersed(u_pal[1],-1.193);
    vec3 lamp=mix(amber,vec3(1.0),0.317);
    float heat=bell(1.99*x),core=bell(5.371*x);
    float lift=0.827+0.47*breath*n.y;
    float violet=spot(vec2(1.77*(p.x+0.439+flow*m.x),4.71*(y-0.71+0.371*bend+0.137*wave)));
    vec3 c=dusk*(0.009+0.191*violet)*exp2(0.93*wave+0.61*sway);
    float arch=d-0.137+0.079*bend+0.057*wave;
    float blush=bell(2.91*(q.x+0.31*v.y));
    float drift=arch+0.073*cos(4.31*p.x+0.41*n.x)+0.031*sway;
    c+=mix(pink,dusk,0.39)*edgeBloom(drift,0.061,0.211)*blush*0.119;
    c+=pink*edgeBloom(arch,0.123,0.317)*(0.017+0.051*heat)*exp2(0.71*wave);
    c+=plum*edgeBloom(d-0.029,0.091,0.291)*(0.023+0.079*lift);
    c+=coral*edgeBloom(d,0.079,0.197)*(0.011+0.361*heat)*lift;
    c+=plum*edgeCore(d+0.217,0.119)*exp2(1.137*slub)*(0.019+0.131*heat);
    vec3 hot=vec3(0.0);
    for(int i=0;i<4;i++){
      float k=float(i);
      float tilt=sin(2.31*k+1.13*bend+0.43*m.y);
      float shift=0.5+0.5*swingAt(k*1.77+u_seed.x,-t,span);
      float width=0.0017+0.00091*k*k;
      float gap=0.039+0.039*x*x+0.026*tilt+0.033*breath*shift;
      float distance=d+k*gap+0.009*k*wave+(0.0017+0.0037*k)*slub;
      float streak=bell((2.97+0.83*k)*(x+0.39*tilt));
      float lip=edgeBloom(distance,width*3.71,width);
      float gleam=edgeCore(distance+0.0017,width*0.63);
      vec3 glass=mix(amber,plum,0.309*k);
      float energy=(0.029+0.47*streak+0.319*heat)*lift/(1.0+0.439*k);
      float wake=distance+0.021+0.041*tilt+0.009*slub;
      float crescent=edgeBloom(wake,width*1.17,width*2.79);
      hot+=mix(plum,coral,0.471)*energy*crescent*(0.73+0.871*u_complexity);
      hot+=glass*lip*energy*exp2(0.63*slub);
      hot+=mix(pink,lamp,shift)*gleam*energy;
    }
    float slit=edgeCore(d,0.0019+0.0031*core);
    hot+=amber*edgeCore(d,0.033)*heat*lift*0.491;
    hot+=lamp*slit*(0.041+0.331*core)*lift;
    float icing=edgeBloom(d-0.017-0.19*abs(bend-0.23)*abs(bend-0.23)-0.009*wave,0.009,0.047);
    hot+=mix(pink,coral,0.573)*icing*(0.039+0.127*heat);
    float bed=d+0.109+0.039*v.y+0.009*slub;
    float depth=bell(bed*9.371)*exp2(0.977*slub);
    hot+=mix(pink,coral,0.397)*depth*heat*0.39;
    c*=1.0+0.391*grain*u_complexity;
    // Let the small, bright reflection keep its gold core below the
    // lyric band. Separate it from the wider washes before metering.
    float lens=sourceRadius();
    float edge=1.0-smoothstep(0.109,0.273,fn.y);
    float point=bell(5.371*x/lens);
    float reflection=edgeCore(d,0.011)*heat*0.227+slit*(0.057+1.811*point);
    vec3 glass=lanternPrint(c,0.527*hot,fn);
    vec3 gold=max(vec3(0.0),mix(vec3(luma709(lamp)),lamp,u_p.w));
    // Reserve one extra stop for this line source. Limit its
    // output in the lower third even when it swings to the edge.
    vec3 glint=2.0*glintExposure(gold*(0.5*reflection*lift),fn);
    return glass+glint*edge;
  }
`;

// Two rows of lamps seen through a fast lens at blue hour. Follow
// focus through the middle distance. The nearest highlights fill
// the frame just as their smaller neighbours start to sharpen.
export const TWILIGHT_ORBS = LANTERN_WASH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.529,1.037);
    vec2 m=lampOrbit(u_seed.z+0.713,t,span);
    vec2 n=lampOrbit(u_seed.x+1.273,2.0*t,span);
    vec2 v=lampOrbit(u_seed.w+0.317,-t,span);
    float flow=u_p.y,breath=u_p.z;
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    float scale=u_p.x*sourceRadius();
    vec2 pan=flow*vec2(0.571*m.x*min(aspect,1.61),0.273*m.y);
    vec2 q=p-pan;
    vec2 stage=q*vec2(1.391/aspect,1.0);
    vec3 ink=gel(u_pal[1]),violet=gel(u_pal[2]),cold=gel(u_pal[3]);
    vec3 lilac=dispersed(u_pal[2],0.883);
    vec3 sky=dispersed(u_pal[3],-0.721);
    vec3 pearl=mix(cold,vec3(1.0),0.437);
    float haze=brush(2.19*stage+u_seed.zx+0.21*n);
    float air=brush(vec2(3.71,6.31)*stage+0.731*haze+u_seed.xy+0.171*v);
    float grain=grainField(p,387.0);
    float band=stage.y-0.47*stage.x+0.071*haze;
    float mist=0.713*haze+0.43*air+0.119*grain;
    float blue=spot(vec2(1.79*(stage.x-0.589),3.71*(band-0.137+0.191*flow*n.x)));
    float orchid=spot(vec2(2.31*(stage.x+0.531),3.19*(band+0.071)));
    float twist=band-0.291*stage.x*stage.x+0.073*v.x;
    vec3 c=ink*(0.013+0.039*bell(2.73*twist));
    c+=violet*0.091*spot(vec2(1.37*stage.x,3.11*(stage.y-0.431)));
    c+=(sky*blue*0.091+lilac*orchid*0.111)*exp2(0.931*haze+0.47*air);
    vec3 hot=vec3(0.0);
    vec3 glimmer=vec3(0.0);
    float focus=0.319+breath*(0.331*v.x+0.073*n.y);
    for(int i=0;i<18;i++){
      float k=float(i);
      vec2 seed=hash22(vec2(2.371*k+u_seed.x,0.713*k+u_seed.w));
      float side=i%2==0?-1.0:1.0;
      float z=(floor(0.5*k)+0.931*seed.x)/9.0;
      float at=0.157+0.339*z+0.157*(seed.y-0.5);
      float height=0.159+0.141*z+0.317*(seed.x-0.413);
      vec2 drift=lampOrbit(3.71*k+u_seed.y,t,span);
      vec2 centre=side*vec2(at*aspect,height);
      centre+=pan*(0.619+0.937*z)+flow*scale*(0.071+0.231*z)*drift;
      // The cone misses the sensor by more at either side of
      // focus. Conserve the light as the pupil opens, limiting
      // the gain of the small, nearly in-focus images.
      float miss=z-focus;
      float blur=sqrt(miss*miss+0.0031);
      float opening=0.011+0.013*z+(0.121+0.211*z)*blur;
      float radius=scale*opening*(0.719+0.59*seed.y);
      float gain=0.013/(0.0061+opening*opening);
      // Clip the pupil with the near rim of the lens barrel.
      // The long axis is tangent to a circle around the lens.
      vec2 radial=centre*inversesqrt(0.0001+dot(centre,centre));
      vec2 r=(p-centre)/radius;
      vec2 a=vec2(dot(r,radial),dot(r,vec2(-radial.y,radial.x)));
      float clip=0.303*smoothstep(0.0,0.913,length(centre));
      float front=length(a+vec2(clip,0.0))-1.0;
      float back=length(a-vec2(clip,0.0))-1.0;
      float d=0.5*(front+back+sqrt((front-back)*(front-back)+0.001));
      float fuzz=0.023+0.213*seed.x*seed.x+0.079*blur;
      float pixel=0.877*opticalPixel()/radius;
      float soft=sqrt(fuzz*fuzz+pixel*pixel);
      float pupil=1.0-smoothstep(-soft,soft,d);
      float scaleAtRim=surfaceScale(d);
      float margin=edgeBloom(d,0.173+0.37*fuzz,0.063+0.39*fuzz,scaleAtRim);
      float crown=edgeCore(d+0.037,0.021+0.27*fuzz,scaleAtRim);
      float light=bell(2.167*(a.y+0.479*seed.x-0.241*drift.x));
      float ring=edgeCore(d+0.117,0.031+0.419*fuzz,scaleAtRim)*light;
      vec3 tint=i%6==0?lilac:i%6==3?sky:i%6==1?cold:i%2==0?violet:ink;
      vec3 glass=mix(tint,pearl,0.117+0.431*seed.y);
      vec3 rim=mix(lilac,sky,0.5+0.5*tanh(5.31*miss));
      float energy=0.081+0.239*seed.y+0.051*drift.y;
      vec2 source=a-vec2(0.13*miss,0.071*drift.y);
      float diffusion=spot(source*0.811);
      float iris=1.0-0.39*smoothstep(0.13,1.13,length(source+0.23*drift));
      float central=bell(8.19*blur);
      float level=gain*energy*(0.591+0.73*u_complexity);
      c+=tint*level*(spot(a*0.371)*0.109+pupil*(0.61+0.179*light)*iris);
      c+=glass*level*diffusion*0.139;
      c+=glass*margin*level*0.157;
      hot+=level*(0.079+0.771*light)*(glass*crown+rim*ring*0.411);
      hot+=glass*level*0.571*pupil*iris;
      // A short, horizontal bloom only forms on the small,
      // bright lamps that are passing through focus.
      float flash=level*(0.319+0.731*seed.y)*central;
      // The streak loses height first, the point spreads on both
      // axes. Conserve their energy as they slip below a pixel.
      vec2 widths=vec2(1.0/3.71,1.0/2.319);
      vec2 sharp=inversesqrt(widths*widths+pixel*pixel);
      vec2 gainAtFocus=widths*sharp;
      float line=spot(r*vec2(0.221,sharp.x))*gainAtFocus.x;
      float pin=spot(source*sharp.y)*gainAtFocus.y*gainAtFocus.y;
      glimmer+=pearl*flash*(pin*1.51+line*0.039);
      hot+=glass*flash*spot(a*0.737)*0.31;
    }
    // A distant band stays near focus. The apertures fit inside
    // their cells including the blur at the limits of the gate.
    vec2 grid=turn(0.391)*(p-0.513*pan+0.043*flow*n)*9.31/scale;
    vec2 cell=hash22(floor(grid)+u_seed.xy);
    vec2 local=fract(grid)-0.5+0.551*(cell-0.5);
    float size=0.013+0.079*cell.x*cell.x+0.03*focus;
    float spread=0.021+0.061*cell.y;
    float l=length(local);
    float pixel=opticalPixel()*9.31/scale;
    float aperture=1.0-smoothstep(0.217-min(0.213,0.026+pixel),0.217,l);
    float width=length(vec2(size,pixel));
    float scatter=bell(l/width)*size*size/(width*width);
    // A smooth disc with penumbra s has area proportional to
    // size*size + s*s/5 until the penumbra reaches its centre.
    float soft=length(vec2(spread,pixel));
    float power=size*size+0.2*spread*spread;
    float body=1.0-smoothstep(size-soft,size+soft,l);
    body*=power/(power+0.2*pixel*pixel);
    float glow=bell((twist-0.071*m.x)*4.171);
    float fall=0.591+0.317*swingAt(TAU*cell.y,t,span);
    float density=smoothstep(0.359,0.921,cell.y);
    vec3 point=mix(lilac,pearl,cell.y);
    hot+=point*glow*fall*density*aperture*(0.871*scatter+0.113*body)*u_complexity;
    c*=exp2(0.313*mist+grain*0.17*u_complexity);
    return lanternPrint(c,hot+glintExposure(glimmer,fn)*0.73,fn);
  }
`;
