// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// A backlit wall of square step-cut glass. The centre transmits the
// long streak of light behind the wall. The eight pavilion facets
// see it from different angles. At each cut, mix the two images
// rather than sweeping the sampling point through the entire field.
export const PRISM_GRID = FOUNDRY + GLINT_ZONE + glsl`
  vec3 spectralField(vec2 st,vec2 slope,float lod) {
    vec2 d=st+slope-0.5;
    vec2 at=0.5+1.073*d*inversesqrt(1.0+5.17*d*d);
    vec2 fringe=slope*0.027;
    vec3 ray=textureLod(u_material,at,lod).rgb;
    ray.r=textureLod(u_material,at+fringe,lod).r;
    ray.b=textureLod(u_material,at-fringe,lod).b;
    return ray*exp(-0.71*dot(d,d));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.271,1.093);
    vec2 m=lampOrbit(0.317*u_seed.y,t,travel);
    vec2 n=lampOrbit(0.319*u_seed.z+1.717,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.631,1.239,aspect);
    float pitch=(0.111+0.363*u_p.x)*(0.991-0.39*u_complexity)*(1.0-0.291*tall);
    float intensity=0.331+1.19*u_p.w;
    vec2 p=framePoint(fn);
    vec2 lens=turn((u_p.y-0.719)*1.139+0.039*m.x)*(p+0.071*n);
    // Keep the vanishing line outside the wall, even on a wide LED strip.
    vec2 slope=vec2(0.217,-0.113)*min(1.0,3.19/length(vec2(aspect,1.0)));
    float depth=1.0+dot(slope,lens);
    vec2 scale=vec2(1.271,1.0)/depth;
    vec2 grid=lens*scale/pitch+0.071*m+u_seed.xz;
    vec2 id=floor(grid);
    vec2 v=fract(grid)-0.5;
    vec2 a=abs(v),side=sign(v);
    vec2 rnd=hash22(id+u_seed.zy);
    float focus=lens.y-0.17*lens.x+0.19*m.y;
    float blur=0.00081+0.013*focus*focus;
    // Footprints along each axis of the projected pane.
    vec2 jacX=scale.x*(vec2(1,0)-lens.x*slope/depth);
    vec2 jacY=scale.y*(vec2(0,1)-lens.y*slope/depth);
    vec2 stepXY=opticalPixel()*vec2(length(jacX),length(jacY));
    float px=max(stepXY.x,stepXY.y);
    vec2 footprint=sqrt(stepXY*stepXY+blur*blur)/pitch;
    float aa=min(0.39,max(footprint.x,footprint.y));
    float lod=log2(max(1.0,1317.0*(blur+px*0.617+0.171*aa)));
    float rate=0.291+1.137*u_p.z;
    vec2 phase=vec2(id.x-0.47*id.y,0.79*id.x+id.y)*rate+u_seed.yz;
    vec2 wave=cos(phase)*m+sin(phase)*n;
    vec2 lean=0.071*wave+0.071*(rnd-0.5);
    float rise=0.77*wave.x-0.471*wave.y;
    float broad=max(a.x,a.y);
    float diagonal=(a.x+a.y)*0.537;
    float dist=max(broad,diagonal);
    float shoulder=0.361+0.033*rise;
    // Integrate the narrow lead strip across both sides of each join.
    vec2 span=min(vec2(0.39),footprint);
    vec2 gap=0.5-a;
    vec2 seam=smoothstep(-span,span,gap+0.017)-smoothstep(-span,span,gap-0.017);
    float face=(1.0-seam.x)*(1.0-seam.y)*(1.0-smoothstep(0.483-aa,0.483+aa,diagonal));
    float bevel=smoothstep(shoulder-aa,shoulder+aa,dist);
    float cut=smoothstep(-aa,aa,diagonal-broad);
    float vertical=smoothstep(-aa,aa,a.y-a.x);
    vec2 field=vec2(0.471,0.437)+vec2(0.417,-0.571)*p+0.183*m;
    field+=v*vec2(0.247,-0.319);
    vec2 beam=vec2(0.117*n.x,-0.097*m.x)+lean;
    vec3 clearRay=spectralField(field,beam,lod);
    vec2 deflect=side*vec2(0.117,-0.251);
    vec3 x=spectralField(field,beam+vec2(deflect.x,0.0),lod);
    vec3 y=spectralField(field,beam+vec2(0.0,deflect.y),lod);
    vec3 corner=spectralField(field,beam+0.731*deflect,lod);
    vec3 reflected=mix(mix(x,y,vertical),corner,cut);
    vec3 ruby=gel(u_pal[1]),plum=gel(u_pal[2]);
    vec3 warm=mix(gel(u_pal[3]),vec3(1.0,0.471,0.093),0.531);
    vec3 aqua=mix(dispersed(u_pal[2],-1.637),vec3(0.017,0.271,1.0),0.39);
    vec3 white=mix(lampColour(),vec3(1),0.79);
    vec3 tint=mix(ruby,plum,0.5+0.41*sin(1.73*rise+0.71*rnd.x));
    vec3 sky=workshopDye(clearRay,mix(tint,aqua,0.39),warm,mix(tint,white,0.571));
    vec3 rim=workshopDye(reflected,aqua,warm,white);
    float sweep=bell(5.31*(p.x+0.713*p.y+0.43*n.x));
    float key=bell(5.173*(rise+0.391*n.x))*(0.371+1.313*sweep);
    float edge=softTrace(dist-0.457,0.0097,aa);
    float line=softTrace(dist-shoulder,0.0051,aa);
    float glint=softTrace(diagonal-broad,0.0071,aa)*bevel;
    // Two opposing long strip lights. The wave in the glass
    // offsets the position of the reflected strip on each tile.
    float rake=p.y+0.413*p.x+0.287*n.x+0.129*rise;
    rake+=0.131*v.y-0.071*v.x+0.023*wave.y;
    float fp=0.761*px+0.159*aa;
    float arc=softTrace(rake,0.037,fp);
    float lead=softTrace(rake-0.061,0.0047,fp);
    float bloom=bell((rake+0.013)*4.971);
    float blue=softTrace(rake-0.271-0.069*wave.x,0.111,fp);
    vec3 split=mix(aqua,ruby,smoothstep(-0.47,0.37,p.x+0.37*m.x));
    float flare=key+0.78*peak3(reflected)+0.471*bloom;
    float hot=(0.819*glint+0.331*line+0.591*edge)*flare;
    vec3 c=mix(sky,0.731*rim+0.213*sky,bevel);
    float roll=bell((v.x+v.y-0.317*rise)*4.717);
    c=c*(0.113+0.317*roll+0.719*key+0.271*bloom)+tint*(0.003+0.011*roll+0.019*sweep);
    float depthLight=0.137+0.913*(0.5+0.49*sin(3.11*rise+1.71*m.x));
    c+=depthLight*(1.0-0.731*bevel)*(split*(0.057*bloom+0.23*arc)
       +aqua*0.113*blue+white*0.217*lead);
    c+=warm*bevel*(0.117*bloom+0.29*arc)*depthLight;
    c+=white*hot*intensity+tint*(0.117+0.137*key)*(line+0.813*edge);
    c=mix(0.007*ruby,c*intensity,face);
    float diffusion=smoothstep(0.051,0.267,aa);
    // Once several facets fit inside a viewing cone, their individual
    // lamp directions merge into the long streak behind the glass.
    float stripe=bell(3.19*(p.y+0.413*p.x+0.287*n.x));
    vec3 average=spectralField(field-vec2(0.247,-0.319)*v,beam-lean,4.13);
    vec3 glow=workshopDye(average,mix(plum,aqua,0.51),warm,white);
    c=mix(c,glow*0.417+(0.013+0.049*stripe)*split*intensity+c*0.137,diffusion);
    hot=(hot+0.419*lead*depthLight)*face*(1.0-diffusion);
    float cap=0.103+glintZone(fn)*smoothstep(0.079,0.917,hot);
    float meter=luma709(c)/cap;
    return c*inversesqrt(1.0+meter*meter)+u_pal[0]*0.237;
  }
`;