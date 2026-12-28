// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { FILM_PIXEL } from './film-gate.js';
import { PARADE } from './parade.js';

// A thin film suspended under the ironwork of a glasshouse. Light from
// the roof is reflected by both faces of the soap film. A little liquid
// drains to the lower pole and circulates across the sides of the sphere.
export const BUBBLES = SPECTRAL_LIGHT + RETURN_LIGHT + FILM_PIXEL + PARADE + glsl`
  vec3 conservatory(vec2 st,float lod){
    return textureLod(u_material,st,lod).rgb;
  }
  float catchlight(vec2 p,vec2 halfSize,float softness) {
    vec2 w=halfSize*halfSize+softness*softness;
    vec2 area=halfSize*inversesqrt(w);
    return area.x*area.y*exp(-dot(p,p/w));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(1.071,1.051);
    float flow=returnPhase(phase);
    vec2 breeze=lampOrbit(u_seed.w+1.493,phase,travel);
    vec2 skylight=lampOrbit(0.437+u_seed.y,flow,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float span=min(939.0,1669.0/aspect);
    vec2 p=framePoint(fn);
    float extent=0.5*aspect*span;
    vec2 anchor=vec2(0.49*extent+427.0,max(0.501*span,0.413*span+43.0));
    vec2 st=(anchor+p*span*vec2(1.0,-1.0))/vec2(1672,941);
    vec3 sky=conservatory(st,log2(max(1.0,span*filmPixel())));
    vec3 frost=gel(u_pal[1]),pink=gel(u_pal[2]),white=lampColour();
    vec3 shade=dispersed(frost,-0.751);
    float through=bell((st.x-0.73+0.117*skylight.x)*3.81);
    float sun=spot((st-vec2(0.903+0.119*breeze.x,0.037))*vec2(4.57,3.79));
    float light=0.819+0.279*skylight.y;
    float leaf=brush(st*vec2(5.71,3.93)+u_seed.xy+breeze*0.53);
    float fill=0.597+0.343*through+0.261*leaf;
    vec3 tint=mix(frost,pink,smoothstep(0.479,0.939,st.x));
    vec3 c=fill*mix(sky,luma709(sky)*tint,0.413)*light;
    c+=pink*(0.079*sun+0.017*through+0.007);
    c+=shade*(0.0039+0.021*bell((p.y+0.519+0.117*breeze.x)*3.113));
    float px=opticalPixel();
    float diameter=0.101+0.113*u_p.x;
    float driftX=0.071+0.419*u_p.y;
    float split=u_p.z;
    float shine=0.317+1.037*u_p.w;
    vec3 key=vec3(0.0);
    for(int i=0;i<5;i++){
      float j=float(i),z=j*0.25;
      float pitch=6.31*exp(-1.79*z);
      float rows=max(2.0,floor(1.31*pitch+0.5));
      float yaw=0.417+j*2.89;
      float wind=swingAt(yaw,phase,travel);
      float wave=swingAt(yaw+2.073,flow,travel);
      vec2 field=p*pitch+u_seed.zy+vec2(j,0.413*j)*7.719;
      field+=vec2(driftX*(wind+0.337*wave),0.183*wave-rows*phase/TAU);
      vec2 id,h;
      vec2 inner=parcel(field,rows,j,id,h);
      vec2 seed=hash22(id.yx+u_seed.zx+5.113*j);
      float angle=swingAt(5.731*seed.x,phase,travel);
      vec2 offset=0.217*(seed-0.5)+vec2(0.057*driftX*angle,0.021*angle);
      // Evaluate the density at the centre, never partway across the
      // film. Leave room in the cell even for a defocused near edge.
      vec2 centre=p-(inner-offset)/pitch;
      float wings=smoothstep(0.137,0.591,length(centre*vec2(1.0/aspect,1.0)));
      float density=0.047+0.469*u_complexity+0.173*wings+0.271*z*z;
      float opacity=smoothstep(0.93,1.071,h.x+density);
      if(opacity<=0.0)continue;
      float radius=diameter*(0.431+0.631*h.y)*(0.827+0.173*z);
      vec2 q=(inner-offset)/radius;
      // Small oblate oscillations follow the air pressure around
      // the film. Avoid a mechanically perfect circular silhouette.
      float squash=z*(0.029*angle+0.037*wave);
      q*=vec2(1.0+squash,1.0-squash);
      q.x+=0.039*angle*q.y;
      float r=length(q);
      if(r>2.1)continue;
      float blur=0.013+0.097*pow(abs(z-0.831+0.23*seed.y)*2.813,2.0)+0.13*z*z*z*seed.x;
      float soft=length(vec2(blur,0.733*px*pitch/radius));
      float fade=1.0-smoothstep(0.437,0.499,max(abs(inner.x),abs(inner.y)));
      float shell=1.0-smoothstep(1.0-soft,1.0+soft,r);
      float band=length(vec2(0.019,soft));
      float rim=0.033/band*bell((r-0.973)/band);
      vec2 n=q/max(1.0,r);
      float cosine=sqrt(max(0.0,1.0-dot(n,n)));
      float fresnel=0.027+0.937*pow(1.0-cosine,4.0);
      // Sample the upper and lower glass roof reflections along the
      // two reflected directions. The back reflection is much fainter.
      vec2 view=vec2(0.161,-0.091)*centre+0.037*(seed-0.5);
      vec2 dome=(n*vec2(1,-1)*2.0*cosine+view)*0.381;
      float lod=max(5.197,log2(1.0+soft*463.0));
      vec3 reflected=conservatory(0.5+dome,lod)+0.41*conservatory(vec2(0.476,0.537)-mat2(0.929,0.31,-0.31,0.929)*dome,lod);
      vec2 film=turn(0.917*angle)*n;
      float swirl=brush(film*1.691+seed*13.73+0.317*skylight);
      float depth=0.251+0.147*(1.0-n.y)+0.231*h.y+0.079*swirl;
      float path=2.0*depth*sqrt(max(0.0,1.333*1.333-dot(n,n)));
      vec3 fringes=0.511-0.489*cos(TAU*path/vec3(0.643,0.527,0.447));
      float coating=0.471+0.453*sin(2.771*n.x+3.113*swirl+3.919*h.y);
      vec3 dyeLight=mix(frost,pink,coating);
      vec3 iridescence=mix(dyeLight,fringes,0.937*split*exp(-1.91*soft));
      float tilt=-0.681+0.417*view.x+0.093*wind;
      vec2 arc=turn(tilt)*q;
      vec2 underside=vec2(arc.x,arc.y-0.611*arc.x*arc.x);
      arc.y+=0.657*arc.x*arc.x;
      float roof=catchlight(arc-vec2(-0.009,0.711+0.239*view.y),vec2(0.339,0.077),soft);
      float strut=length(vec2(0.024,soft));
      float mullion=(bell((arc.x-0.103)/strut)+bell((arc.x+0.163)/strut))*0.024/strut;
      float spark=catchlight(arc-vec2(-0.219,0.719+0.27*view.y),vec2(0.061,0.037),soft);
      float bottom=catchlight(underside+vec2(0.179,0.839),vec2(0.213,0.043),soft);
      float facing=0.113+1.21*bell((n.y+0.619*n.x)*1.79);
      float sharp=0.059/length(vec2(0.059,soft));
      vec3 glass=(0.013+0.219*fresnel)*iridescence*shell;
      glass+=reflected*shell*(0.253+1.153*fresnel);
      glass+=iridescence*rim*facing*sharp*0.71;
      glass+=white*shell*(0.573*roof*(1.0-0.813*mullion)+3.219*spark);
      glass+=mix(white,pink,0.791)*bottom*shell*0.419;
      float weight=opacity*fade*(1.0-smoothstep(1.61,2.071,r));
      vec3 reflection=glass*shine*(0.617+0.719*wings)*(0.871+0.279*angle+0.151*wave);
      float transmission=weight*shell*smoothstep(0.391,1.043,r);
      c*=1.0-0.279*transmission;
      key=key*(1.0-0.373*transmission)+reflection*weight;
    }
    return negativeLight(c,key,fn);
  }
`;
