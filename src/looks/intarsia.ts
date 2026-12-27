// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// A bookmatched rosette. Blades of figured walnut turn on concentric
// brass tracks. Every other sector is the reverse of the same cut and
// the grain catches a moving window at a slightly different angle.
export const COUNTER_SPIN_WEDGES = FOUNDRY + glsl`
  float veneerAt(vec2 p,float lod) {
    vec3 wood=textureLod(u_material,p,lod).rgb;
    return clamp(0.071+dot(wood,vec3(2.93,3.67,1.39)),0.23,2.19);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float time=lightPhase(),travel=boundedTravel(1.079,1.059);
    vec2 m=lampOrbit(0.311*u_seed.y,time,travel);
    vec2 n=lampOrbit(1.137+0.227*u_seed.w,-time,travel);
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.571,1.173,aspect);
    float wide=smoothstep(2.301,4.731,aspect);
    float tiers=floor(u_p.x+0.5);
    float band=u_p.y;
    float hub=0.107;
    float radius=hub+tiers*band;
    float size=min(0.417+0.139*(radius-0.41),min(0.437,0.447*aspect));
    float scale=size/radius;
    vec2 center=vec2(min(aspect*0.237,aspect*0.481-size),0.031+0.161*tall);
    // Reserve space for the bevel and the entire orbit before
    // animating it, including on square and portrait displays.
    center.y=min(center.y,0.479-1.061*size);
    center+=size*(0.039*m+0.013*n);
    float yaw=0.163+0.047*n.y;
    float incline=0.827+0.093*m.x;
    vec2 at=turn(yaw)*(p-center)/scale;
    vec2 q=at/vec2(incline,1);
    float aa=0.817*opticalPixel()/(scale*incline);
    float r=length(q);
    float a=atan(q.y,q.x+0.000001);
    vec2 normal=q/max(r,0.00001);
    vec3 amber=gel(u_pal[1]),honey=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 pearl=mix(lampColour(),vec3(1.0,0.973,0.843),0.531);
    float width=u_p.z*(0.701+0.277*band/0.091);
    vec2 axis=normalize(vec2(-0.539+0.347*m.y,0.839+0.197*n.x));
    float facing=dot(normal,axis);
    float sky=bell((dot(q,axis)-0.191*n.y)/0.183);
    float shaft=bell((q.y+0.39*q.x+0.211*m.x)/0.069);
    float strip=bell((q.y+0.39*q.x+0.211*m.x+0.107)/0.013);
    float hot=bell(5.71*(facing-0.79+0.073*m.x));
    float returnLight=bell((facing+0.917)*7.17);
    float shine=0.069+0.403*sky+0.379*shaft+0.713*hot+0.571*returnLight;
    float key=0.47+1.331*u_p.w;
    vec3 leaf=mix(honey,pearl,smoothstep(0.213,1.139,shine));
    float fall=0.39+0.51*bell((facing+0.53)*4.291)+0.393*sky;
    vec3 accent=leaf*shine*key*fall;
    float sunlight=bell((p.x+0.781*p.y-0.421+0.327*m.x)*4.371);
    vec3 ivory=mix(pearl,vec3(0.617,0.813,1.0),0.71);
    float rake=bell((p.x+0.731*p.y-0.717+0.327*m.x)*17.73);
    // A single walnut panel spans the camera gate. The shadow and
    // the bevel follow the spindle but never shift the panel beneath it.
    vec2 panel=0.5+vec2(0.371,-0.657)*(turn(-0.133)*gelPoint(fn));
    float fine=log2(max(1.0,633.0*opticalPixel()));
    float grain=veneerAt(panel,fine);
    float d=p.x+0.319*p.y+0.731+0.267*n.x;
    float sun=bell(d*3.17)+0.297*bell((d-0.41)*13.71);
    float bounce=spot((p-center-vec2(0,0.119))*vec2(1.39,1.57));
    float shadowDistance=length(q+vec2(0.073,0.037))-radius;
    float shade=0.137+0.863*smoothstep(-0.049,0.117,shadowDistance);
    vec3 wall=mix(amber,honey,0.39*sun)*grain*(0.009+0.043*sun+0.047*bounce)*shade;
    float crossGrain=brush(9.739*panel+u_seed.xz);
    wall*=0.579+0.319*crossGrain+0.111*wide;
    wall+=shade*grain*ivory*(0.023*sunlight+0.0097*rake);
    float thickness=0.051*sqrt(max(0.0,1.0-incline*incline))/incline;
    float fold=length(q+vec2(thickness,0))-radius;
    float mount=1.0-smoothstep(-aa,aa,fold);
    vec3 side=amber*(0.027+0.079*shine)+accent*0.39*softTrace(fold+0.009,0.0019,aa);
    float shineAt=softTrace(facing-0.27,0.111,aa/radius);
    float darker=softTrace(fold+0.0149,0.00097,aa);
    float scratchAt=grainField(vec2(fold*1.73,q.y*0.417),347.0);
    side*=0.637+0.327*scratchAt-0.217*darker;
    side+=gold*shineAt*(0.037+0.41*bell((fold+0.019)/0.009))*(0.819+0.31*scratchAt);
    vec3 c=mix(wall,side,mount);
    float lip=r-radius;
    float face=1.0-smoothstep(-aa,aa,lip);
    vec3 dial=amber*0.007;
    float layer=clamp(floor((r-hub)/band),0.0,tiers-1.0);
    float stripCenter=hub+(layer+0.5)*band;
    float track=r-stripCenter;
    float margin=band*0.5-abs(track);
    if(margin> -aa) {
      float parity=mod(layer,2.0)*2.0-1.0;
      float count=2.0*(4.0+floor(4.0*u_complexity)+layer);
      float angle=0.317*layer+u_seed.y+parity*(0.791*m.x+0.097*n.y);
      float arc=TAU/count;
      float sector=mod((a+angle)/arc,count);
      float panelId=floor(sector);
      float across=(fract(sector)-0.5)*arc;
      float along=r*sin(across);
      float dist=r*sin(0.5*arc-abs(across));
      float hand=mod(panelId,2.0)*2.0-1.0;
      vec2 rnd=hash22(vec2(floor(0.5*panelId),layer)+u_seed.zx);
      vec2 local=vec2(along*hand,r*cos(across)-stripCenter);
      vec2 sawn=turn(0.497+0.479*rnd.y)*local;
      vec2 address=vec2(0.191,0.307)+vec2(0.617,0.383)*rnd+sawn*vec2(0.937,-1.667);
      float lod=log2(max(1.0,1713.0*aa));
      float figure=veneerAt(address,lod);
      float dye=0.213+0.139*parity+0.31*rnd.x;
      vec3 timber=mix(amber,honey,dye);
      vec2 fibre=turn(-angle+arc*(panelId+0.5)+hand*(0.397+0.719*rnd.y))*vec2(1,0);
      float flash=bell(3.139*dot(fibre,axis));
      vec3 varnish=timber*(0.053+0.189*sky+0.071*shaft+0.173*flash);
      varnish+=mix(honey,pearl,0.733)*flash*key*(0.071*sky+0.093*strip);
      float edge=min(dist,margin);
      float taper=smoothstep(width*0.23,width*1.69,edge);
      vec3 tile=varnish*figure*(0.47+0.61*rnd.x)*taper;
      // Inlaid brass lines run around each tier. Their central
      // oxidised channel stays visible even in backlight.
      float rim=softTrace(margin-0.731*width,0.273*width,aa);
      float bead=softTrace(margin-1.197*width,0.091*width,aa);
      float seam=softTrace(dist,0.097*width,aa)*smoothstep(0.0,1.3*width,margin);
      float scratch=grainField(local+vec2(layer,panelId),318.0);
      float fillet=0.693+0.317*scratch;
      vec3 brass=accent*(rim*0.79+bead+seam*0.57)*fillet;
      float facet=softTrace(dist-width*0.671,0.189*width,aa)*taper;
      brass+=gold*flash*facet*(0.23+0.357*shaft);
      float trace=softTrace(margin-1.71*width,0.093*width,aa);
      float nick=softTrace(margin-1.439*width,0.097*width,aa);
      float ridge=softTrace(dist-1.039*width,0.237*width,aa)*taper;
      float clearcoat=(0.039+0.361*flash)*taper;
      tile+=ivory*clearcoat*(0.361*sunlight+0.071*rake)*figure;
      tile*=1.0-0.67*trace;
      brass+=key*leaf*nick*flash*0.23;
      brass+=gold*(0.031+0.387*flash)*ridge*fillet;
      brass+=ivory*(0.023+1.731*sunlight)*(0.31*seam+0.517*bead)*fillet;
      dial+=tile+brass;
    }
    // A recess in the centre contains a turned boss with two
    // concentric steps and a convex cap.
    float z=r-hub;
    float cover=1.0-smoothstep(-aa,aa,z);
    float boss=softTrace(r-0.931*hub,0.39*width,aa)+softTrace(r-0.827*hub,0.091*width,aa);
    float cap=0.273*hub;
    vec2 st=q/cap;
    float roundness=sqrt(max(0.0,1.0-dot(st,st)));
    vec3 head=normalize(vec3(st,roundness));
    vec3 ray=reflect(vec3(0,0,-1),head);
    float horizon=dot(ray.xy,axis)+0.327*ray.z;
    float cone=aa/(cap*max(roundness,0.23));
    float window=softTrace(horizon-0.431,0.23,cone);
    float flag=softTrace(horizon+0.239,0.179,cone);
    float reflection=softTrace(ray.z+0.719,0.107,cone);
    float burnish=spot((st-0.37*axis)*vec2(11.41,7.971));
    vec3 button=honey*(0.073+0.271*max(horizon,0.0))+pearl*1.91*burnish;
    button+=gold*0.79*window+ivory*0.47*reflection+amber*0.43*max(-horizon,0.0);
    button*=1.0-0.739*flag;
    button+=pearl*softTrace(horizon+0.391,0.057,cone)*0.79;
    // Radially engraved bed. Keep the fractional angular distance
    // in circumference units so the marks soften toward the cap.
    float flutes=24.0;
    float sector=(fract((a+0.391*m.x)*flutes/TAU)-0.5)*TAU/flutes;
    float inner=0.763*hub;
    float reach=(r-cap)/(inner-cap);
    float distance=abs(sector)*r;
    float cut=distance-0.097*min(inner-cap,r)*sin(PI*clamp(reach,0.0,1.0));
    float petal=softTrace(cut,0.00137,aa)*smoothstep(0.0,0.23,reach);
    float shadow=softTrace(cut+0.0011,0.00193,aa);
    float glint=0.517+0.483*sin(a*2.0-0.61*m.x);
    float patina=0.69+0.31*grainField(q,431.0);
    vec3 disk=mix(honey,gold,0.13+0.439*glint)*(0.031+0.157*glint);
    disk*=1.0-0.639*shadow;
    disk+=mix(pearl,gold,0.57)*petal*shine*(0.31+0.89*glint)*key;
    disk+=leaf*softTrace(r-inner+0.0013,0.00139,aa)*shine;
    vec3 socket=amber*(0.013+0.019*sky)+accent*boss;
    socket=mix(socket,disk*patina,1.0-smoothstep(-aa,aa,r-inner));
    socket+=leaf*shine*softTrace(r-cap-0.0031,0.00137,aa);
    socket=mix(socket,button,1.0-smoothstep(-aa,aa,r-cap));
    dial=mix(dial,socket,cover);
    dial+=accent*softTrace(lip,0.513*width,aa);
    c=mix(c,dial,face);
    float wing=smoothstep(0.179,0.493,length((fn-0.5)*vec2(1.071,1.39)));
    return glintExposure(c*(0.593+0.617*wing)+0.39*u_pal[0],fn);
  }
`;
