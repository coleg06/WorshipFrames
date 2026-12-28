// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Cut each triangular mirror around a recessed flat table. The three
// facets see the same lighting rig at different angles. Resolve their
// shared edges in the plane of the mirror before applying the finish.
export const TESSELLATED_PRISM = SPECTRAL_LIGHT + glsl`
  vec3 reflector(vec2 r,vec3 ink,vec3 gelB,vec3 chalk,vec2 fill,float polish){
    float streak=r.x-0.27*r.y-0.459*fill.x;
    float flag=streak+0.077+0.153*r.y;
    float curtain=1.0-0.873*bell(flag/(0.137+polish));
    float shade=0.493+0.419*smoothstep(-0.317,0.231,r.y-0.51*fill.y);
    float key=bell(streak/(0.223+polish));
    float kicker=grazing(0.091-streak,0.017+polish,0.117+polish);
    float side=bell((r.y+0.51*r.x-0.37*fill.y+0.251)/(0.197+polish));
    vec3 wash=ink*(0.073+0.471*key+0.231*side);
    wash+=gelB*(0.029+0.557*bell((streak+0.461)/0.347));
    return wash*curtain*shade+kicker*mix(chalk,ink,0.43)*0.71*shade;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.47,1.117);
    vec2 m=lampOrbit(u_seed.y+2.11,t,travel);
    vec2 n=lampOrbit(u_seed.x+0.379,-t,travel);
    float pixel=opticalPixel();
    float span=u_p.x*(1.031-0.119*u_complexity);
    vec2 v=framePoint(fn);
    vec2 q=turn(0.317+0.017*m.y)*(v+vec2(0.069*m.x,0.043*n.y));
    vec2 grid=vec2(q.x-q.y*0.57735027,q.y*1.15470054)/span+u_seed.xz;
    vec2 b=fract(grid);
    float up=step(1.0,b.x+b.y);
    vec2 seed=hash22(floor(grid)+up*3.719);
    b=mix(b,1.0-b,up);
    vec3 sides=vec3(b,1.0-b.x-b.y)*(0.8660254*span);
    float d=min(sides.x,min(sides.y,sides.z));
    vec3 weights=1.0-smoothstep(vec3(0),vec3(1.73*pixel),sides-d);
    weights/=dot(weights,vec3(1));
    // Keep the black joint independent of the colour in adjacent panes.
    float seat=0.0007+0.27*u_p.y;
    float mask=smoothstep(seat-pixel,seat+pixel,d);
    float cut=1.0-smoothstep(u_p.z-0.097,u_p.z+0.097,seed.x);
    float width=span*(0.019+cut*(0.019+0.087*seed.y));
    float edge=d-width-seat;
    float facet=1.0-smoothstep(-pixel,pixel,edge);
    vec2 local=(1.0-2.0*up)*vec2(b.x+0.5*b.y-0.5,0.8660254*(b.y-0.333333));
    float grain=grainField(q,217.0)+0.37*grainField(q,476.0);
    float tilt=sin(TAU*seed.y+0.819*m.x+0.371*n.y);
    float line=0.23*seed.x+dot(gelPoint(fn),vec2(0.71,-0.37));
    float source=line+0.317*tilt-0.53*m.y;
    // An uneven backing beneath each mirror. Project it into the
    // plane of this cut so the veins never slide through a joint.
    vec2 size=vec2(textureSize(u_material,0));
    vec2 st=turn(TAU*seed.y)*local*vec2(size.y/size.x,-1.0)*0.499;
    st+=vec2(0.5)+0.327*(seed-0.5);
    float lod=log2(max(1.0,size.y*0.499*pixel/span));
    vec3 shell=textureLod(u_material,st,lod).rgb;
    vec3 broad=textureLod(u_material,st,max(lod,4.91)).rgb;
    float ripple=luma709(shell-broad);
    float pearl=luma709(broad);
    float depth=0.51+0.39*seed.x+0.071*tilt;
    vec2 lean=turn(TAU*seed.x+0.17*n.y)*vec2(0.073+0.337*cut,0.0);
    float axle=(0.49+1.711*cut)*(seed.y-0.5)+0.193*tilt;
    vec2 ray=turn(0.19)*gelPoint(fn)+0.551*turn(axle)*local+lean+vec2(-0.371*m.y,0.17*n.x);
    ray+=vec2(0.179,-0.147)*(pearl+0.517*ripple);
    // Light behind a clear facet takes the next two swatches. On
    // split palettes keep the opposing colour in the dark silvering,
    // so that adding the two lights cannot wash out the glass.
    vec3 backing=gel(u_pal[1]),middle=gel(u_pal[2]);
    float separation=smoothstep(0.231,1.017,length(middle-backing));
    vec3 primary=mix(backing,middle,separation);
    vec3 gold=mix(middle,gel(u_pal[3]),0.891*separation);
    vec3 light=lampColour();
    vec3 ink=dye(primary,gold,0.037+0.417*seed.y+0.417*smoothstep(-0.317,0.13,source));
    vec3 slate=dye(primary,dispersed(primary,-0.713),smoothstep(0.21,0.71,seed.y));
    ink=mix(ink,slate,0.137+0.49*smoothstep(0.37,0.93,seed.x));
    vec3 reflected=dye(gold,dispersed(primary,-0.53),0.171+0.71*seed.x);
    ink=mix(ink,backing,0.103*bell(3.91*(tilt+0.627)));
    slate=mix(slate,backing,0.39*separation);
    float soft=0.011+0.073*seed.y*(1.0-0.79*u_complexity);
    // The junction of two cuts has no intermediate normal. Blend
    // their reflections, otherwise the seam flashes as the light
    // crosses an angle that belongs to neither of the mirrors.
    vec3 crown=vec3(0);
    float facing=0.0,glare=0.0;
    const vec2 directions[3]=vec2[3](vec2(0.8660254,-0.5),vec2(0,1),vec2(-0.8660254,-0.5));
    for(int j=0;j<3;j++){
      if(weights[j]<=0.0)continue;
      vec2 dir=directions[j]*(1.0-2.0*up);
      float miscut=0.33*(seed.x-0.5)+0.093*tilt;
      float roll=miscut+0.119*cos(TAU*seed.y+2.731*float(j));
      vec2 polish=turn(roll)*dir;
      float incidence=dot(polish,turn(0.379*m.y)*vec2(0.79,-0.59));
      float angle=0.51+0.489*incidence;
      facing+=weights[j]*angle;
      glare+=weights[j]*bell((incidence-0.913*n.x)/0.23);
      if(facet>0.0){
        float bevel=0.41+0.419*seed.y+0.139*cos(float(j)*2.91+tilt);
        vec3 reflection=reflector(ray+bevel*polish,ink,reflected,light,n,0.5*soft);
        vec3 second=reflector(ray+(bevel+0.141)*polish,reflected,ink,light,n,soft);
        float order=0.319+0.59*smoothstep(-0.271,0.431,incidence);
        crown+=weights[j]*(0.23+0.931*angle)*mix(second,reflection,order);
      }
    }
    vec3 table=reflector(ray,ink,reflected,light,n,soft);
    float lift=0.329+0.63*smoothstep(-0.671,0.77,tilt);
    float glow=bell((source+0.117)/0.23);
    float valley=bell((d-seat)/(0.379*width+0.003));
    // Light from the coloured backing passes through twice.
    // The fresher cut near the edge transmits a narrower image.
    float fire=ray.x+0.51*ray.y-0.437*m.y-0.317*n.x+0.43*local.y;
    float lobe=bell((fire+0.173)/0.193);
    float hot=grazing(fire+0.197,0.029+soft,0.113+soft);
    float flash=0.73*lobe+0.317*hot;
    vec3 under=mix(ink,reflected,0.47+0.391*tilt)*(0.091+0.79*pearl);
    float flame=clamp(0.519+1.17*pearl+2.413*ripple,0.017,2.471);
    vec3 enamel=mix(ink,light,0.039+0.19*hot);
    vec3 face=table*(1.0-0.239*bell(edge/0.019))+under*flame*(0.217+1.19*flash);
    float streak=ray.y-0.571*ray.x+0.219*n.x+0.137*m.y;
    float mirror=bell((streak-0.297)/(0.091+soft));
    float frost=bell((streak-0.391)/(0.021+soft));
    float filigree=clamp(0.319+1.53*pearl+1.19*ripple,0.041,1.317);
    face+=enamel*(0.31*mirror+0.119*frost)*filigree;
    face*=0.961+0.087*flame;
    vec3 surface=mix(face,crown,facet);
    surface*=lift*(1.0-0.57*valley)*(1.0+grain*(0.047+0.113*u_complexity));
    surface+=ink*(0.017+0.171*glow*lift)*bell((edge+width*0.39)/(0.37*width));
    float hairline=penumbra(edge,0.17*u_p.y);
    float trim=penumbra(d-seat-0.53*u_p.y,0.391*u_p.y);
    float flare=glare*(0.47*glow+1.371*flash);
    float corner=1.0-max(b.x,max(b.y,1.0-b.x-b.y));
    float spark=bell(corner*9.0)*(0.27*facet+1.19*trim)*glow*(0.19+0.991*hot);
    vec3 key=mix(ink,light,0.591)*(trim*0.21+hairline*0.139)*(0.049+0.51*facing+flare);
    key+=light*(0.41*flare*trim+0.63*spark)*(0.093+1.317*u_p.w);
    key+=ink*penumbra(edge+0.47*width,0.29*u_p.y)*flare*flame*0.417;
    float sheen=bell((fire-0.071)/0.091);
    float cornerLight=bell((streak-0.29)/0.17);
    key+=mix(reflected,light,0.371)*(0.41*trim+0.59*hairline)*cornerLight*(0.37+2.31*sheen);
    key+=light*penumbra(edge+0.113*width,0.21*width)*sheen*frost*u_p.w;
    key+=slate*penumbra(edge,0.53*width)*sheen*cornerLight*0.157;
    key+=mix(ink,light,0.29)*penumbra(edge,0.287*width)*hot*depth*0.173;
    float spanLight=dot(gelPoint(fn),vec2(1.13,0.719))-0.31*n.x;
    float band=bell((abs(spanLight)-0.517)/0.31);
    float shade=0.117+0.931*smoothstep(0.137,0.831,length((fn-0.5)*vec2(1.317,1.89)));
    // The lead absorbs the coloured spill. Only the facet and its
    // silvered bevel return the broad reflection of the softbox.
    surface+=mix(backing,gold,0.43)*0.023*band;
    vec3 bed=mix(vec3(0.0047),surface,mask);
    return negativeLight(bed*shade*(0.679+0.587*band),key*mask*shade,fn);
  }
`;
