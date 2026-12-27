// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// The stepped optic is held in a deep brass sleeve. Project the sunrise
// through the bull's-eye and the six glass rings, then trace the lantern
// as it sweeps over the bevels. The dimensions are fractions of the
// radius of this particular lens.
export const FRESNEL = FOUNDRY + GLINT_ZONE + glsl`
  float ringCentre(int stepIndex){
    if(stepIndex==0) return 0.167;
    if(stepIndex==1) return 0.295;
    if(stepIndex==2) return 0.423;
    if(stepIndex==3) return 0.547;
    if(stepIndex==4) return 0.673;
    if(stepIndex==5) return 0.806;
    return 0.951;
  }
  vec2 portView(vec2 offset,vec2 principal) {
    vec2 room=mix(principal,1.0-principal,step(vec2(0.0),offset))-0.043;
    vec2 d=offset/room;
    return principal+offset*inversesqrt(1.0+d*d);
  }
  vec3 portLight(vec2 point,float lod) {
    return textureLod(u_material,vec2(point.x,(2.0+point.y)/3.0),min(lod,5.13)).rgb;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.483,1.117);
    vec2 m=lampOrbit(0.171*u_seed.y+0.713,t,travel);
    vec2 n=lampOrbit(0.173*u_seed.z,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.981,5.13,aspect);
    float portrait=1.0-smoothstep(0.61,1.273,aspect);
    vec2 p=framePoint(fn);
    float pitch=(0.383+4.61*u_p.x)*(1.13-0.271*u_complexity);
    float size=pitch*(1.0+0.77*wide-0.37*portrait)*(1.0+0.043*m.y);
    vec2 center=vec2(u_p.z*aspect*0.729,0.097-0.317*portrait);
    center+=size*(0.063*m+0.017*n);
    vec2 image=turn(0.031+0.013*m.x)*(p-center)/size;
    float view=0.699+0.091*n.x;
    float perspective=max(0.641,1.0-0.237*image.x);
    vec2 q=image*vec2(1.0/view,1.0)/perspective;
    float r=length(q);
    float px=opticalPixel()/(size*view*perspective);
    float focus=0.317*q.x-0.519*q.y+0.137*n.y;
    float aa=length(vec2(px,0.00091+0.013*focus*focus));
    vec3 blue=gel(u_pal[1]),honey=gel(u_pal[2]);
    vec3 white=mix(lampColour(),vec3(1.0),0.731);
    vec3 copper=mix(honey,vec3(1.0,0.441,0.093),0.673);
    vec3 teal=mix(blue,vec3(0.097,0.451,0.971),0.417);

    // Locate the distant sun by projecting the point where the
    // central horizon meets the far side of the stepped lens.
    vec2 solar=vec2(-0.739*view,-0.023);
    vec2 anchor=center+size*turn(-0.031-0.013*m.x)*solar/(1.0+0.237*solar.x);
    vec2 frame=(p-anchor+0.019*n)*vec2(0.53,-1.0)/max(1.17,0.317*aspect);
    vec2 atSun=vec2(0.211,0.553);
    // The outer bays overlap across the seaward view. Blend the
    // matching sections of railing and sky before the entrance pupil.
    vec2 window=vec2(atSun.x+0.493*atan(2.397*frame.x),portView(frame,atSun).y);
    // Integrate the entrance pupil instead of magnifying the blurred
    // edges of individual texels on a panoramic wall.
    vec3 room=vec3(0);
    vec2 pupil=vec2(1,0);
    for(int j=0;j<11;j++){
      vec2 delta=vec2(0.0087,0.0174)*pupil*sqrt(float(j)/10.0);
      vec2 coord=window+delta;
      if(coord.x<0.107){
        vec3 around=portLight(coord+vec2(0.861,0),3.49);
        float f=smoothstep(0.032,0.107,coord.x);
        room+=mix(around,portLight(coord,3.49),f);
      }else room+=portLight(coord,3.49);
      pupil=turn(2.399963)*pupil;
    }
    room/=11.0;
    vec3 c=(room*0.153+workshopDye(room,teal,copper,white)*0.279+0.0041*blue);
    c*=0.49+0.51*smoothstep(0.941,1.41,r);
    float hot=0.0;
    if(r<1.39){
      float bevel=u_p.w*0.129;
      float opening=0.059+0.347*u_p.y;
      vec2 dir=q/max(r,0.00001);
      float key=q.y+0.317*q.x-0.169+0.537*m.x;
      float bounce=bell(key*7.371);
      float grazing=bell(13.17*(key+0.419));
      float lamp=bounce+0.19*grazing;
      // The side of the barrel runs back towards the far window.
      float depth=0.137*sqrt(1.0-view*view)/view;
      float back=length(q-vec2(depth,0.013));
      float body=1.0-smoothstep(1.017-aa,1.017+aa,back);
      float draw=softTrace(back-1.0,0.0067,aa)+softTrace(back-0.977,0.0047,aa);
      float rib=softTrace(back-0.953,0.0047,aa)+softTrace(back-0.961,0.0017,aa);
      float sunline=bell(53.71*(key-0.043));
      vec3 sleeve=copper*(0.019+lamp*0.27+sunline*0.17)*(0.27+1.31*draw+0.39*rib);
      c=mix(c,sleeve,body);
      float rim=0.0;
      float crest=0.0;
      float shine=0.0;
      float sky=0.0;
      float returnSlope=0.0;
      for(int i=0;i<7;i++) {
        float radius=ringCentre(i);
        float d=r-radius;
        float slope=0.043*radius+0.029*n.x;
        float guide=dir.y+dir.x*(0.21-0.317*n.y)+0.537*m.x+slope;
        float beam=bell(guide/opening);
        float flank=bell((guide+0.49-0.317*radius)/(0.73*opening));
        float edge=softTrace(d,bevel,aa);
        float light=softTrace(d-bevel,0.0029,aa);
        float prism=softTrace(d+0.031+0.011*n.x,0.0097,aa);
        returnSlope+=d*bell(d/0.039);
        rim+=edge;
        crest+=light*(beam+0.51*flank);
        sky+=prism*flank;
        shine+=(0.037+0.57*beam)*edge;
      }
      // The optical axis changes as the lamp moves past the camera.
      // Trace the part of the ray that passes through the glass and
      // reflect the lantern window from the curved front surface.
      vec3 normal=normalize(vec3(dir*(0.873*r+5.79*returnSlope),1.0));
      vec3 eye=normalize(vec3(-0.317+0.259*n.x,0.131*m.y,-1.0));
      vec3 ray=reflect(eye,normal);
      vec3 through=refract(eye,normal,0.657);
      vec2 delta=(through.xy+0.317*normal.xy+vec2(0.17,0.0))*vec2(0.059,0.093);
      float loosen=1.0-smoothstep(0.13,0.871,rim);
      vec2 shift=delta-0.81*dir*dot(delta,dir)*smoothstep(0.113,0.173,r);
      vec2 glassUV=0.5+0.5*(q+loosen*shift)*vec2(1.0,-1.0);
      float lod=log2(max(1.59,581.0*aa));
      vec3 source=textureLod(u_material,glassUV*vec2(1254.0/1280.0,1254.0/1920.0),lod).rgb;
      float cone=log2(max(2.13,2731.0*aa));
      vec2 reflected=portView(vec2(0.391,-0.437)*ray.xy,vec2(0.5));
      vec3 flash=portLight(reflected,cone);
      float coating=0.087+0.179*(1.0-abs(dot(normal,eye)));
      vec3 daylight=portLight(portView(frame+through.xy*0.29,atSun),cone);
      source=source*(0.831+0.49*peak3(daylight))+coating*flash+0.057*daylight;
      vec3 glass=mix(source,workshopDye(source,teal,copper,white),0.57);
      float sweep=bell((key-0.27*q.x)/(0.229+opening));
      float tint=0.411+0.371*lamp+0.491*sweep;
      float disc=luma709(source);
      vec3 optic=glass*tint*(1.0-0.547*rim);
      optic+=teal*(0.179*sky+0.047*grazing)+copper*shine+white*(0.791*crest);
      optic+=white*(0.17*disc*disc);
      float lip=softTrace(r-0.973,0.0037,aa)+softTrace(r-1.011,0.0037,aa);
      vec3 trim=copper*(0.013+(0.13+0.73*lamp)*(lip+0.19*lamp))+white*lamp*lip*0.53;
      float mount=smoothstep(0.965-aa,0.965+aa,r);
      float cover=1.0-smoothstep(1.017-aa,1.017+aa,r);
      hot=cover*mix(0.831*(shine+crest)+0.171*peak3(source)+0.971*disc*disc,lip*lamp,mount);
      c=mix(c,mix(optic,trim,mount),cover);
    }
    float limit=0.089+0.581*glintZone(fn)*hot*hot/(0.881+hot*hot);
    float meter=luma709(c)/limit;
    return u_pal[0]*0.137+c*inversesqrt(1.0+meter*meter);
  }
`;