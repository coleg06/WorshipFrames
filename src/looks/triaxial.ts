// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { glsl } from './shared.js';

// Three sets of satin bindings, threaded through one another at 60
// degrees. Bend the entire cloth before measuring any of the yarns.
// A half pitch of offset prevents a third band covering a crossing.
export const TRI_WAVE = FOUNDRY + glsl`
  // Map the herringbone and both decorative edge cords along a
  // single strip. The physical pattern repeat scales with its width.
  vec3 galloon(float lengthAt,float axis,float width,float blur) {
    float u=lengthAt/(7.971*width);
    vec2 at=vec2(0.017+0.966*(1.0-abs(mod(u,2.0)-1.0)),0.499+0.307*axis);
    float lod=log2(max(1.0,271.0*blur/width));
    return textureLod(u_material,at,lod).rgb;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.193,1.093);
    vec2 m=lampOrbit(u_seed.z,t,travel);
    vec2 n=lampOrbit(1.19+u_seed.y,-t,travel);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    float pitch=u_p.x*(1.153-0.339*u_complexity);
    float extra=max(0.0,u_p.y-0.117);
    float warp=min(u_p.y,0.117)+extra/(1.0+extra/0.237);
    // Successive shears are invertible, even at the largest wave.
    vec2 q=turn(u_p.w+0.039*m.x)*p+0.053*n;
    q.x+=0.419*warp*sin(3.79*q.y+1.19*m.y+u_seed.x);
    q.y+=0.713*warp*sin(3.131*q.x+1.117*n.x+u_seed.w);
    q.x+=0.231*warp*sin(7.137*q.y+1.031*m.x);
    vec3 coord=vec3(q.y,0.8660254*q.x-0.5*q.y,-0.8660254*q.x-0.5*q.y)/pitch;
    coord.z+=0.5;
    vec3 band=floor(coord+0.5);
    vec3 center=(coord-band)*pitch;
    vec3 phase=cos(TAU*coord);
    vec3 height=0.047*pitch*(phase.yzx-phase.zxy);
    vec3 dx=dFdx(coord)*pitch,dy=dFdy(coord)*pitch;
    vec3 hx=dFdx(height),hy=dFdy(height);
    float dof=abs(p.x*0.73+p.y-0.139*m.y);
    float focus=smoothstep(0.171,0.917,dof);
    vec3 sigma=sqrt(dx*dx+dy*dy)*0.771*(1.0+1.35*u_cameraSafe);
    sigma=sqrt(sigma*sigma+vec3(0.00000871*focus*focus));
    float strand=1.19*u_p.z;
    float ratio=strand/(0.177*pitch);
    float repeatWidth=strand*inversesqrt(1.0+ratio*ratio);
    // Allow a little stretch through the turns. Project each width
    // along its own screen normal while keeping all three bands
    // clear of the centre of a knot. The pattern repeat is fixed.
    vec3 stretch=0.231+0.769*u_resolution.y*sqrt(dx*dx+dy*dy);
    vec3 gauge=strand*stretch*inversesqrt(1.0+ratio*ratio*stretch*stretch);
    vec3 cover=1.0-smoothstep(gauge-sigma,gauge+sigma,abs(center));
    vec3 overlap=smoothstep(vec3(-0.013*pitch),vec3(0.013*pitch),height-height.yzx);
    vec3 clear=(1.0-cover.yzx*(1.0-overlap))*(1.0-cover.zxy*overlap.zxy);
    vec3 wine=gel(u_pal[1]),jade=gel(u_pal[2]),lamp=gel(u_pal[3]);
    vec3 turquoise=dispersed(u_pal[1],0.617);
    vec3 white=lampColour(),gold=mix(lamp,vec3(1.0,0.59,0.231),0.591);
    vec3 key=normalize(vec3(-0.671+0.27*m.x,0.617,0.413+0.21*n.x));
    float pool=bell((p.x+0.591*p.y+0.739*m.y)*3.1);
    float shade=brush(q*7.31+u_seed.xz);
    float beam=bell((p.x+0.239*p.y+0.619*n.y)*4.31);
    vec3 rear=mix(wine,jade,0.43+0.37*n.x);
    vec3 ground=rear*(0.009+0.037*pool)*(0.817+0.37*shade);
    // The shadow crosses its cell boundary at a different point
    // from the binding. Phase it before finding the nearest band.
    vec3 offset=vec3(0.121,-0.091,0.047)+0.029*m.x;
    vec3 gap=sin(PI*(coord-offset))/(0.189*PI);
    float shadow=dot(exp(-gap*gap),vec3(0.53));
    ground*=exp(-1.617*shadow);
    ground+=rear*beam*0.007;
    vec3 c=ground*(1.0-cover.x)*(1.0-cover.y)*(1.0-cover.z);
    for(int i=0;i<3;i++) {
      int next=(i+1)%3,prior=(i+2)%3;
      float mask=cover[i]*clear[i];
      if(mask<0.0001)continue;
      float k=float(i);
      float phaseAt=0.419*band[i]+1.379*k;
      float along=0.57735027*pitch*(coord[next]-coord[prior]);
      float d=center[i];
      float width=gauge[i];
      float axis=clamp(d/width,-1.0,1.0);
      vec2 slope=vec2(hx[i],hy[i])-0.437*axis*vec2(dx[i],dy[i]);
      vec3 normal=normalize(vec3(-slope*u_resolution.y,1));
      vec3 reflection=reflect(vec3(0,0,-1),normal);
      float shine=dot(reflection,normalize(vec3(-0.531,0.73,0.79)));
      float aa=sigma[i];
      vec2 advance=0.57735027*vec2(dx[next]-dx[prior],dy[next]-dy[prior]);
      float footprint=max(aa,0.57*length(advance));
      vec3 thread=galloon(along+phaseAt,axis,repeatWidth,footprint*max(1.0,repeatWidth/width));
      float cord=max(thread.r-thread.b,0.0);
      float trim=softTrace(abs(d)-width*0.841,0.039*width,aa);
      float hem=softTrace(abs(d)-width*0.93,0.037*width,aa);
      float grain=clamp(2.117*luma709(thread),0.079,1.719);
      float under=softTrace(center[next],gauge[next]+0.091*pitch,sigma[next])*(1.0-overlap[i]);
      float over=softTrace(center[prior],gauge[prior]+0.091*pitch,sigma[prior])*overlap[prior];
      float shadeAt=1.0-0.951*max(under,over);
      float diffuse=max(0.0,dot(key,normal));
      float highlight=softTrace(shine-0.931,0.123,aa/max(width,0.003));
      vec3 silk=i==0?turquoise:(i==1?jade:wine);
      float dye=0.117+0.079*sin(phaseAt);
      vec3 colour=mix(silk,gold,dye);
      float light=0.417+0.491*pool+0.39*sin(3.31*along+0.217*k+n.y);
      float rim=bell(3.717*(reflection.x+0.371*reflection.y-0.313*m.y));
      vec3 cloth=colour*(0.137+0.437*diffuse)*(0.439+1.391*height[i]/pitch);
      cloth+=mix(white,silk,0.713)*highlight*(0.079+0.219*light);
      cloth*=grain;
      cloth+=gold*(0.041+0.73*diffuse+0.317*highlight)*(0.491*trim+0.239*hem+0.97*cord);
      cloth+=white*(0.039+0.151*beam)*rim*grain*grain;
      c+=mask*cloth*shadeAt*(0.279+0.913*light);
    }
    c+=0.317*u_pal[0];
    return glintExposure(c,fn);
  }
`;