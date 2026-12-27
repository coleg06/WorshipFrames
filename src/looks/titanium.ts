// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// Roll-formed titanium. The sheets run across the horizon. Each one
// has a polished cut edge, a rolled shoulder and a brushed body. All
// three reflect the same moving strips in the studio.
export const TITANIUM_HORIZON_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  struct Foil {
    vec3 body;
    vec3 edge;
  };
  Foil sheet(vec2 p,float d,float slope,float depth,vec2 gaffer,vec2 flag,
             vec3 ground,vec3 alloy,vec3 oxide,vec3 pearl) {
    vec2 size=vec2(textureSize(u_material,0));
    float pitch=u_p.x/80.0;
    float sheen=u_p.z;
    float run=max(0.0,d);
    float shoulder=0.053+0.031*depth;
    float area=atan(run*(1.17+0.739*pitch));
    // Map the source in the rolling direction. A broader footprint
    // integrates scratches on the steep turn without softening the lip.
    float horizon=1.0/(1.0+run*run*(1.17+0.739*pitch)*(1.17+0.739*pitch));
    vec2 st=vec2(1.0-abs(1.0-mod(0.473+0.317*p.x,2.0)),0.089+0.519*area+0.031*depth);
    float footprint=max(1.0,filmPixel()*size.y*max(0.61,(0.69+0.519*pitch)*horizon));
    float lod=log2(footprint);
    float grit=log2(0.027+textureLod(u_material,st,lod).g);
    float base=log2(0.027+textureLod(u_material,st,max(4.731,lod)).g);
    float scratch=grit-base;
    float grit2=grainField(vec2(0.039*p.x,area),191.37*pitch);
    float density=sqrt(wfDensity());
    float tooth=scratch*(0.211+0.817*density)+0.221*grit2;
    vec3 eye=normalize(vec3(-0.439*p,1.0));
    float bend=0.631*exp(-run/shoulder)-0.973*area+0.029*tooth;
    vec3 normal=normalize(vec3(0.157*p.x-slope*bend,bend,1.0));
    vec3 ray=reflect(-eye,normal);
    vec2 q=turn(0.271+0.271*flag.x)*ray.xy;
    float a=q.x-0.301*gaffer.x;
    float b=q.y+0.273*gaffer.y;
    float anisotropic=tooth*0.069*density;
    float skylight=bell(2.73*(a+0.491))*bell((b-0.237+anisotropic)*1.973);
    float card=bell((a-0.397)*3.91)*bell(1.739*(b+0.319));
    float soft=bell((b+0.519+0.271*a+anisotropic)*4.31);
    float highlight=bell((b+0.431+0.271*a+anisotropic)*(7.31+6.53*density));
    float bounce=bell(3.119*(ray.x+0.539*flag.y))*bell(4.17*(ray.y-0.531));
    float front=smoothstep(-0.619,0.27,ray.z);
    float fresnel=pow(1.0-clamp(dot(eye,normal),0.0,1.0),3.0);
    float gleam=0.137+0.863*sheen;
    float fade=1.0-0.331*smoothstep(0.297,0.831,run);
    float light=(0.121*card+0.073*bounce+0.037*skylight)*fade;
    float colour=0.5+0.5*cos(2.831*ray.y+1.713*ray.x+0.491*depth);
    vec3 metal=mix(alloy,oxide,colour*0.719);
    float sand=exp2((0.157+0.217*u_complexity)*tooth);
    vec3 c=ground*(0.019+0.043*front+0.041*fresnel);
    c+=metal*front*(light+soft*(0.071+0.231*skylight));
    vec3 glint=pearl*gleam*front*(highlight*(0.061+0.391*skylight)+0.031*soft);
    // Two fine reflected lines share a strip of cold shadow on the
    // cut edge. Keep the chamfer visible even at poster resolution.
    float edge=0.00187+0.00053*depth;
    float rim=penumbra(d,edge);
    float ridge=penumbra(d-1.973*edge,0.341*edge);
    float bevel=penumbra(d-1.49*edge,0.827*edge);
    float guide=ray.x+0.317*ray.y+0.41*slope;
    float lip=0.017+0.279*bell(5.71*(guide+0.207-0.369*gaffer.x));
    float hit=0.013+0.317*bell(6.89*(guide-0.33+0.497*flag.x));
    c*=1.0-0.817*bevel;
    c+=metal*(0.031+0.089*skylight)*rim;
    glint+=pearl*gleam*(lip*rim+0.731*hit*ridge);
    return Foil(c*sand,glint*exp2(0.491*tooth));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float gate=1.0+0.497*max(aspect-1.81,0.0);
    float portrait=1.0-smoothstep(0.671,1.539,aspect);
    float span=1.0/gate+0.691*portrait;
    float phase=lightPhase(),travel=boundedTravel(1.17,1.027);
    vec2 m=lampOrbit(0.43+u_seed.w,phase,travel);
    vec2 n=lampOrbit(1.79+0.173*u_seed.z,-phase,travel);
    float arc=0.381*(hash12(u_seed.xy)-0.5);
    float x=p.x*span+arc;
    float y=p.y-(u_p.y-0.5);
    vec3 ground=gel(u_pal[1]),alloy=gel(u_pal[2]);
    vec3 oxide=dispersed(u_pal[1],-0.823);
    vec3 pearl=lampColour();
    float sky=bell((p.x+0.461*n.x-0.137)*3.17)*bell((y-0.21)*4.73);
    vec3 c=ground*(0.011+0.071*sky);
    vec3 shine=vec3(0);
    float px=0.831*opticalPixel();
    for(int i=0;i<3;i++) {
      float part=float(i);
      float side=1.0-2.0*mod(part,2.0);
      float wave=1.71+0.273*part+0.417*portrait;
      float angle=x*wave+0.193*part+portrait*(0.973-1.07*part);
      float sweep=0.197+0.037*portrait-part*0.203+side*(0.131*sin(angle)+0.097*x);
      float slope=side*(0.131*cos(angle)*wave+0.097)*span;
      float distanceToEdge=(sweep-y)*inversesqrt(1.0+slope*slope);
      Foil f=sheet(p,distanceToEdge,slope,part,m,n,ground,alloy,oxide,pearl);
      float coverage=smoothstep(-px,px,distanceToEdge);
      float shadow=1.0-0.819*bell((distanceToEdge+0.023)*16.21);
      c=mix(c*shadow,f.body,coverage);
      shine=mix(shine*shadow,f.edge,coverage);
    }
    return lanternExposure(c,shine,fn,1.173);
  }
`;
