// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// Two luminous glass rods on a turning spindle. A rod is a circular
// tube, with its normal built in the plane perpendicular to the helix.
// Each tie has two sockets. Keep their positions fixed on the spindle.
export const SPIRAL_BEAMS = FOUNDRY + GLINT_ZONE + glsl`
  vec4 helixTube(vec2 p,float phase,float rate,float radius,float gauge,
                 float stepSize,float px,vec3 light,vec3 metal,vec3 white,
                 vec2 m,out float distanceZ,out vec3 scatter) {
    float s=p.x;
    float straight=p.y-radius*sin(rate*s+phase);
    distanceZ=radius*cos(rate*s+phase);
    float extent=gauge*1.219+0.007+2.13*px;
    // Blur the glow independently of the nearest surface. At a tight
    // bend the two sides contribute even where the closer one changes.
    float amp=radius*rate;
    float focusWidth=1.0+0.071*amp*amp;
    float scale=inversesqrt(focusWidth+distanceZ*distanceZ*rate*rate);
    float glow=bell(0.389*straight*scale/gauge);
    float drift=0.5+0.5*cos(4.13*s+2.97*m.x);
    float lightRun=0.5+0.5*cos(6.131*p.x+3.79*m.y-0.41*radius);
    scatter=light*glow*(0.013+0.079*drift*drift)+vec3(1)*0.023*glow*glow*lightRun;
    if(abs(straight)>extent*sqrt(1.0+amp*amp))return vec4(0);
    // Limit the search to points that could cover this sample. Keep
    // the outside radius below the radius of curvature at the tips.
    float lo=p.x-extent,hi=p.x+extent;
    for(int j=0;j<9;j++){
      float phi=s*rate+phase;
      float residual=(s-p.x)+(radius*sin(phi)-p.y)*amp*cos(phi);
      if(residual>0.0)hi=s;else lo=s;
      s=0.5*(lo+hi);
    }
    float slope=amp*cos(rate*s+phase);
    float ordinate=radius*sin(rate*s+phase);
    float denom=1.0+slope*slope+(p.y-ordinate)*ordinate*rate*rate;
    s=clamp(s+(p.x-s+(p.y-ordinate)*slope)/max(0.17,denom),lo,hi);
    float at=s*rate+phase;
    float y=radius*sin(at),z=radius*cos(at);
    distanceZ=z;
    vec2 delta=p-vec2(s,y);
    float dist=length(delta);
    float warm=0.5+0.5*cos(3.71*s+3.17*m.x);
    if(dist>extent)return vec4(0);
    vec3 tangent=normalize(vec3(1,rate*z,-rate*y));
    vec3 side=normalize(vec3(-tangent.y,tangent.x,0));
    vec3 front=cross(tangent,side);
    float aim=dot(delta,side.xy);
    // A socket occupies a fixed length of the 3D helix. Convert the
    // axial coordinate to arclength once. A pixel covers more of the
    // socket where the tube points away from the camera.
    // Leave glass between collars even on the densest setting.
    // A lighter bridge uses a shorter ferrule rather than a ghost.
    float link=smoothstep(0.0,0.617,u_p.w);
    float reach=min(0.00871+0.313*gauge,0.197*stepSize*sqrt(1.0+amp*amp))*link;
    float offset=(fract(s/stepSize+0.5)-0.5)*stepSize;
    float slot=abs(offset)*sqrt(1.0+amp*amp);
    float focus=0.013*(z-0.173)*(z-0.173);
    float aa=length(vec2(0.89*px,focus+0.000271));
    float footprint=aa/length(tangent.xy);
    float socket=smoothstep(-footprint,footprint,reach-slot)
                -smoothstep(-footprint,footprint,-reach-slot);
    float width=gauge*(1.0+0.173*socket);
    float height=clamp(aim/width,-1.0,1.0);
    float fillet=sqrt(max(0.0,1.0-height*height));
    vec3 normal=height*side+fillet*front;
    vec3 reflection=reflect(vec3(0,0,-1),normal);
    float blur=aa/width;
    // A change in the normal deflects the reflected window twice as
    // far. Account for the growth in angular footprint at grazing angles.
    float rough=0.037+2.139*blur/max(0.237,fillet);
    vec3 reflected=shopWindow(reflection,rough);
    vec3 ambience=workshopDye(reflected,light,metal,white);
    vec3 panel=normalize(vec3(0.63*m.x,0.713,0.317+0.317*m.y));
    float catchlight=studioBox(reflection,panel,0.213,rough);
    float rim=softTrace(dist-0.847*width,0.073*width,aa);
    float wire=softTrace(aim+0.133*width,0.107*width,aa);
    float edge=softTrace(aim-0.59*width,0.047*width,aa);
    float pipe=0.217+0.691*warm*warm+0.113*sin(5.71*s+3.1*m.y);
    vec3 glass=light*pipe*(0.047+0.179*fillet+0.591*rim)+ambience*1.137;
    float line=softTrace(aim-(0.34+0.27*m.y)*width,0.053*width,aa);
    float strip=0.17+0.83*bell((reflection.x-0.517*m.x)*2.83);
    glass+=white*((0.71*edge+0.471*wire)*strip+1.39*catchlight+0.717*line*warm);
    glass+=light*(0.147+0.91*pipe)*softTrace(aim+0.51*width,0.117*width,aa);
    glass+=metal*rim*0.17*(1.0-warm);
    // Refraction at the inside wall pulls the image of the filament
    // towards the shadowed edge of the glass as the tube turns.
    float curved=softTrace(aim+width*(0.19+0.39*front.y),0.217*width,aa);
    glass+=light*curved*(0.107+0.871*lightRun);
    glass+=white*wire*lightRun*lightRun*1.117;
    float engraved=softTrace(slot-0.691*reach,0.00117,footprint);
    float trim=softTrace(slot-0.83*reach,0.00137,footprint);
    vec3 alloy=metal*(0.027+0.271*rim+0.471*trim)+ambience*1.73;
    alloy+=metal*0.319*bell((height-0.139)*4.17);
    alloy+=white*(0.213*edge+catchlight);
    vec3 result=mix(glass,alloy*(1.0-0.913*engraved),socket);
    float mask=1.0-smoothstep(width-aa,width+aa,dist);
    return vec4(result*(0.673+0.321*clamp(z/abs(radius),-1.0,1.0)),mask);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.391,1.119);
    float orientation=0.17*u_seed.y+0.17;
    vec2 m=lampOrbit(orientation,t,travel);
    vec2 n=lampOrbit(0.13*u_seed.z+1.371,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.617,1.137,aspect);
    vec2 p=framePoint(fn);
    // Preserve a full span on LED walls. In wide layouts the
    // available rise is fixed even as the horizontal run grows.
    float sweep=0.331+0.81*tall+0.077*m.y;
    float tilt=sweep*min(1.0,1.79/aspect);
    vec2 v=turn(tilt)*(p+0.047*n);
    // The lamp can start anywhere in its orbit. Give the tubes
    // their own phase so a lamp turnaround cannot stall the whole
    // mechanism as it crosses the loop boundary.
    float crank=0.671+0.173*sin(0.719*u_seed.x);
    float stroke=2.0*travel*sin(0.5*t)*cos(crank+0.5*t);
    float phase=0.319*u_seed.y+1.773*(sin(orientation)+stroke);
    float rate=u_p.x*(1.0+0.317*tall);
    float radius=u_p.y*(1.0-0.281*tall);
    float gauge=(0.001+u_p.z*(1.241-0.491*smoothstep(12.0,23.0,radius*rate*rate)))*(1.0-0.239*tall);
    float stepSize=0.191-0.117*u_complexity;
    float px=opticalPixel();
    vec3 purple=gel(u_pal[1]),blue=gel(u_pal[2]);
    vec3 gold=mix(gel(u_pal[3]),vec3(1.0,0.47,0.13),0.691);
    vec3 white=mix(lampColour(),vec3(1),0.71);
    vec3 amber=mix(gold,blue,0.19);
    vec3 mauve=mix(purple,vec3(0.291,0.071,1.0),0.271);
    vec3 room=shopWindow(normalize(vec3(p-0.079*n,0.693)),0.029);
    vec3 c=workshopDye(room,mauve,gold,white)*0.197;
    c+=mix(blue,purple,0.5+0.5*n.x)*(0.003+0.017*bell(2.73*v.y));
    float za,zb;
    vec3 sa,sb;
    vec4 a=helixTube(v,phase,rate,radius,gauge,stepSize,px,amber,gold,white,m,za,sa);
    vec4 b=helixTube(v,phase,rate,-radius,gauge,stepSize,px,mauve,gold,white,m,zb,sb);
    vec4 nearTube=za>zb?a:b;
    vec4 farTube=za>zb?b:a;
    c+=sa+sb;
    float x=(fract(v.x/stepSize+0.5)-0.5)*stepSize;
    float reach=radius*sin(rate*(v.x-x)+phase);
    float axis=abs(reach);
    // Sink each tie into both sockets. Switching which socket faces
    // forward must not change the coverage of either connection.
    float d=length(vec2(x,max(0.0,abs(v.y)-max(0.0,axis-0.67*gauge))));
    float width=0.0013+0.139*gauge;
    float mask=softTrace(d,width,px);
    float end=softTrace(abs(v.y)-axis+gauge*1.417,0.0031,px);
    float spring=softTrace(x-0.471*width,width*0.271,px);
    vec3 colour=mix(mauve,amber,0.5+0.5*v.y*reach/(reach*reach+0.001));
    vec3 crosspiece=colour*0.117+white*spring*0.37+gold*(0.037+0.573*end);
    c=mix(c,crosspiece,u_p.w*mask*smoothstep(0.0,gauge,axis));
    c=mix(c,farTube.rgb,farTube.a);
    c=mix(c,nearTube.rgb,nearTube.a);
    float hot=max(max(spring*mask,0.31*peak3(c)),max(a.a,b.a)*luma709(c));
    float meter=luma709(c)/(0.109+0.713*glintZone(fn)*smoothstep(0.217,1.071,hot));
    return u_pal[0]*0.317+c*inversesqrt(1.0+meter*meter);
  }
`;