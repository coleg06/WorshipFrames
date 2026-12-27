// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Enamel set into a dark metal lattice. A travelling spot catches
// neighbouring stones in sequence. The small flaws and facets stay
// registered to each tile as the camera moves.
export const LATTICE = SPECTRAL_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.11,1.037);
    vec2 m=lampOrbit(1.717+u_seed.w,t,travel);
    vec2 n=lampOrbit(1.13+u_seed.x,-t,travel);
    vec2 p=framePoint(fn);
    float extent=u_resolution.x/u_resolution.y;
    float zoom=u_p.x*(0.693+0.479*u_complexity);
    float scale=zoom*(0.917+0.147*(1.0-smoothstep(0.617,1.391,extent)));
    float tilt=0.051*m.y+0.037*n.x;
    vec2 q=turn(tilt)*(p+vec2(0.093*m.x,0.069*n.y));
    q.x*=1.27;
    vec2 grid=turn(PI*0.25)*q*scale+vec2(0.317,0.531);
    vec2 cell=floor(grid),v=fract(grid)-0.5;
    vec2 h=hash22(cell+u_seed.xy);
    float px=opticalPixel()*scale*1.119;
    float w=0.0391*u_p.y;
    vec2 corner=abs(v)-vec2(0.437);
    float d=0.063-min(0.0,max(corner.x,corner.y))-length(max(corner,vec2(0)));
    float slab=smoothstep(w-px,w+px,d);
    float wall=smoothstep(0.053,0.137,d);
    float band=bell((d-0.019)/(0.013+px));
    float outline=penumbra((d-0.023)/scale,0.0037/scale);
    float seam=penumbra((d-w-0.021)/scale,0.007/scale);
    float pick=smoothstep(-px,px,abs(v.x)-abs(v.y));
    vec2 normal=vec2(pick,1.0-pick)*sign(v);
    float face=dot(normal,normalize(vec2(0.371*m.x-0.439,0.771+0.171*n.y)));
    vec3 emerald=gel(u_pal[1]),cobalt=gel(u_pal[2]);
    vec3 deep=dispersed(u_pal[2],0.471),pale=lampColour();
    float mixKey=0.831*h.x+0.131*sin(1.71*cell.x+0.379*cell.y);
    vec3 body=dye(emerald,cobalt,smoothstep(0.147,0.773,mixKey));
    vec3 glass=dye(body,deep,0.179*h.y);
    vec2 spread=gelPoint(fn);
    float passage=spread.x+0.447*spread.y-0.671*m.x+0.113*n.y;
    float sweep=bell(passage/0.217);
    float returnLight=bell((spread.y-0.591*spread.x+0.471*n.x)/0.337);
    float area=0.153+0.773*sweep+0.531*returnLight;
    float wavering=sin(1.37*cell.y+0.729*cell.x+1.31*n.y+0.371*m.y);
    float moving=0.49+0.417*wavering;
    vec2 at=v+7.1*h;
    float haze=brush(2.731*at+u_seed.zy)+0.317*brush(9.73*at);
    float grit=grainField(q,237.0)+0.217*grainField(q,519.0);
    // Map the gilded ground below the translucent glaze. Use the
    // scattered glints at the dark edges of the paper as inclusions.
    vec2 mark=hash22(1.137*cell+u_seed.zw);
    vec2 chip=turn(TAU*mark.x)*v;
    chip.x*=mark.y<0.5?-1.0:1.0;
    vec2 atTile=mix(vec2(0.171,0.283),vec2(0.829,0.717),fract(7.13*h));
    atTile+=vec2(0.211,0.377)*chip;
    vec2 size=vec2(textureSize(u_material,0));
    float lod=log2(max(1.0,0.393*size.y*px));
    vec3 ground=textureLod(u_material,atTile,lod).rgb;
    float chips=smoothstep(0.039,0.671,ground.r);
    float backing=0.917+0.383*smoothstep(0.007,0.163,ground.b);
    float rill=v.y-0.371*v.x+0.131*haze+0.117*wavering;
    float diffusion=backing*(0.971+0.173*haze+0.119*grit);
    float glint=bell((rill+0.117)/0.113);
    float facet=0.517+0.47*face;
    float inc=bell((d-0.109)/0.067);
    float drop=1.0-0.871*bell((d-w)/0.039);
    vec3 colour=glass*(0.041+area*(0.083+0.411*moving+0.193*glint));
    colour*=drop*diffusion*(0.491+0.541*wall);
    colour+=body*(0.037+0.331*area)*facet*inc*(0.39+0.57*moving);
    vec3 flake=mix(pale,vec3(1.0,0.691,0.337),0.47);
    colour+=flake*chips*slab*area*(0.047+0.239*facet);
    vec3 metal=mix(emerald,cobalt,0.819);
    vec3 rail=metal*(0.007+0.071*band*area);
    vec3 c=mix(rail,colour,slab);
    float returnAngle=dot(normal,vec2(0.871,-0.413));
    float foil=bell((returnAngle+0.731*m.y)/0.217);
    vec3 shine=pale*(0.157+1.29*foil)*outline;
    shine+=mix(body,pale,0.317)*seam*facet*(0.193+0.319*area);
    shine+=mix(pale,glass,0.619)*glint*inc*slab*0.079*facet;
    float shade=0.391+0.771*smoothstep(0.173,0.831,length((fn-0.5)*vec2(1.13,1.89)));
    return negativeLight(c*shade,shine*(0.093+0.891*sweep+0.397*returnLight)*shade,fn);
  }
`;
