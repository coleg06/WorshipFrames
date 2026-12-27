// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// Hexagonal blanks cut from a rolled glass sheet. The backlight moves
// behind the assembly. The bubbles travel with the glass, and the
// metallised seams reflect the changing light on the camera side.
export const HEX_GRID_PULSE = FOUNDRY + glsl`
  vec2 paneCenter(vec2 q) {
    vec2 pitch=vec2(1.0,1.73205081);
    vec2 odd=(floor(q/pitch)+0.5)*pitch;
    vec2 even=floor(q/pitch+0.5)*pitch;
    vec2 a=q-odd,b=q-even;
    return dot(a,a)<dot(b,b)?odd:even;
  }
  // Rounded intersections of three strips. The gradients cross-fade
  // near a vertex instead of flipping the normal on the bisector.
  vec3 meet(vec3 a,vec3 b,float radius) {
    float x=clamp(0.5+0.5*(a.x-b.x)/radius,0.0,1.0);
    vec3 c=mix(b,a,x);
    c.x+=radius*x*(1.0-x);
    return c;
  }
  vec3 planeDistance(vec2 q,float fillet) {
    vec2 left=vec2(0.5,0.8660254),right=vec2(-0.5,0.8660254);
    vec3 a=vec3(abs(q.x),sign(q.x),0);
    float u=dot(left,q),v=dot(right,q);
    vec3 b=vec3(abs(u),sign(u)*left);
    vec3 c=vec3(abs(v),sign(v)*right);
    return meet(meet(a,b,fillet),c,fillet);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.261,1.039);
    vec2 m=lampOrbit(0.237*u_seed.x,t,travel);
    vec2 n=lampOrbit(1.719+0.171*u_seed.y,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.997,4.39,aspect);
    float tall=1.0-smoothstep(0.57,1.29,aspect);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    float spacing=u_p.x*(1.071-0.217*u_complexity)*(1.0-0.27*tall);
    float perspective=(0.331+0.071*n.y)/max(1.0,0.39*aspect);
    mat2 view=turn(-0.127+0.041*m.x);
    vec2 screen=view*p;
    float denom=max(0.219,1.0-screen.x*perspective);
    float turnScale=1.137+0.073*n.x;
    vec2 drift=vec2(0.079,0.041)*m+0.017*n;
    vec2 sheet=screen*vec2(turnScale,1)/denom+drift;
    float footprint=px*max(1.0/denom,turnScale/(denom*denom));
    float aa=0.791*footprint;
    float width=u_p.y*(0.771+0.229*spacing/0.191);
    float bevel=min(0.069*spacing,0.0121);
    vec2 pixel=sheet/spacing;
    vec2 id=paneCenter(pixel);
    vec2 local=pixel-id;
    vec2 pos=id*spacing;
    // Integer addresses for both staggered rows. Avoid asking two
    // adjacent panes for the same piece of the glass negative.
    vec2 index=round(id*vec2(2.0,1.15470054));
    vec2 rnd=hash22(index+u_seed.zx);
    vec2 other=hash22(index.yx+17.913+u_seed.wz);
    mat2 cut=turn(TAU*rnd.y);
    vec2 uvScale=vec2(0.191,-0.339)*(0.87+0.31*other.x);
    vec2 origin=vec2(0.17,0.251)+rnd*vec2(0.66,0.497);
    vec2 location=origin+uvScale*(cut*local);
    float size=float(textureSize(u_material,0).y);
    float lod=log2(max(1.0,size*footprint*abs(uvScale.y)/spacing));
    vec3 glass=textureLod(u_material,location,lod).rgb;
    vec3 mask=planeDistance(local,0.093);
    float margin=(0.5-mask.x)*spacing;
    float gap=margin-width;
    float body=smoothstep(-aa,aa,gap);
    vec2 normal=mask.yz*inversesqrt(max(0.001,dot(mask.yz,mask.yz)));
    float ribs=bell((gap-0.473*bevel)/(0.61*bevel+aa));
    vec2 bend=normal*(0.047*spacing*ribs);
    float energy=luma709(glass);
    float clarity=clamp(1.71*glass.b+0.73*energy,0.0,1.0);
    float veins=glass.g+0.37*glass.r;
    float seed=other.y;
    float depth=0.5+0.5*brush(1.591*pos+u_seed.xw);
    float violet=smoothstep(0.23,0.817,0.63*seed+0.37*depth);
    vec3 sapphire=dispersed(u_pal[1],-0.713);
    vec3 violetGlass=gel(u_pal[1]);
    vec3 rose=dispersed(u_pal[2],0.341);
    vec3 ice=gel(u_pal[3]),white=lampColour();
    vec3 tint=mix(sapphire,violetGlass,smoothstep(0.09,0.67,rnd.x));
    tint=mix(tint,rose,0.891*violet);
    vec2 source=vec2(0.591*m.x,0.37+0.257*n.y);
    vec2 sampleAt=sheet+bend-0.039*(rnd-0.5);
    float dist=length(sampleAt-source);
    float phase=0.837+0.47*n.x;
    float pulse=bell((dist-phase)/(0.097+0.361*u_p.z));
    float pool=spot((sampleAt-source)*vec2(1.63,1.37));
    float window=sampleAt.x+0.57*sampleAt.y+0.381*m.y;
    float reflection=bell((window+0.719)*5.31)+0.73*bell((window-0.491)*7.31);
    float hot=smoothstep(0.671,0.991,rnd.x);
    float falloff=0.831+0.39*wide*bell(2.73*(p.y-0.39));
    float lamp=0.019+falloff*(0.619*pool+0.77*pulse+0.271*hot);
    float core=bell(length(local)*3.071);
    lamp*=0.731+u_p.w*(0.37+1.57*core);
    float center=0.39+0.83*smoothstep(0.073,0.391,abs(p.y));
    lamp*=center;
    vec3 interior=tint*(0.041+0.71*clarity);
    interior+=mix(ice,white,0.17)*veins*(0.21+0.47*clarity);
    interior*=0.271+0.931*other.x;
    vec3 c=interior*lamp;
    float shadow=bell(gap/(bevel+aa));
    c*=1.0-0.679*shadow;
    c+=ice*reflection*(0.0097+0.027*energy);
    float facing=dot(normal,normalize(vec2(0.697,-0.719+0.217*m.x)));
    float rim=smoothstep(-0.071,0.971,facing);
    float divergence=0.071+0.057*other.y;
    float tilt=0.631+0.237*sin(4.17*window+3.27*seed+1.73*n.x);
    float lobe=softTrace(facing-tilt,divergence,0.217*aa/bevel);
    float bounce=softTrace(facing+tilt,divergence*1.37,0.21*aa/bevel);
    float polish=0.891+0.29*grainField(sheet,191.31);
    float facet=0.731+0.417*brush(sheet*31.79+index);
    float light=softTrace(gap-0.719*bevel,0.173*bevel,aa);
    float lip=softTrace(gap-0.189*bevel,0.093*bevel,aa);
    c+=tint*lamp*(0.191*ribs+0.31*light)*(0.17+0.73*rim)*facet;
    c+=white*(0.041+0.19*rim)*lip*lamp*polish;
    c+=ice*ribs*reflection*(0.019+0.039*rim);
    c+=white*facet*polish*light*lobe*(0.391*reflection+1.11*lamp);
    c+=sapphire*lip*bounce*(0.37+0.937*lamp);
    // Deep soldered channels with a narrow, interrupted return along
    // one shoulder. The patina is fixed to the metal, not the camera.
    float patina=grainField(sheet,139.3)+0.73*grainField(sheet,297.1);
    float lead=softTrace(margin-width*0.47,width*0.219,aa);
    vec3 metal=mix(white,ice,0.53)*(0.007+0.005*patina);
    metal+=white*(0.031+0.31*reflection)*lead*(0.23*rim+0.71*lobe)*(1.0+0.53*patina);
    c=mix(metal,c,body);
    c+=u_pal[0]*0.31;
    float gate=length((fn-0.5)*vec2(0.731,1.31));
    float level=luma709(c)/(0.133+0.579*smoothstep(0.309,0.713,gate));
    return c*inversesqrt(1.0+level*level);
  }
`;
