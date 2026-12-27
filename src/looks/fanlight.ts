// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { CAUSTIC_ROOM } from './stage-optics.js';
import { RETURN_LIGHT } from './spectral-light.js';

// A transom at the spring line splits a fan of crown glass from
// the straight reeds. Use the local tangent of each pane to refract
// a common moving light. The floor sees the same glass from below.
export const FANLIGHT = CAUSTIC_ROOM + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.03,1.037);
    vec2 m=lampOrbit(0.331+u_seed.x,t,travel);
    vec2 n=lampOrbit(0.89+u_seed.z,returnPhase(t),travel);
    // Send the view ray to an oblique wall and its mirror, using
    // the same distance for the glass, threshold and reflection.
    vec2 screen=framePoint(fn);
    float span=max(1.0,(u_resolution.x/u_resolution.y)/1.77778);
    vec2 crane=lampOrbit(0.891+0.107*sin(u_seed.y),t,travel);
    float yaw=(0.21+0.017*crane.x)/span;
    float range=1.0/(1.0+screen.x*tan(yaw)*0.811);
    vec2 p=screen*vec2(range/cos(yaw),range);
    float pitch=1.287*u_p.x;
    float dx=p.x+pitch*(0.081*crane.y+0.093*sin(u_seed.y));
    float id=floor(dx/pitch+0.5);
    vec2 seed=hash22(vec2(id,u_seed.w));
    float x=dx-id*pitch;
    p.y-=0.011*crane.x;
    float base=-0.293;
    vec2 flagstone=vec2(dx,p.y);
    float depth=max(0.0,base-p.y);
    float stone=grainField(flagstone*vec2(0.18,1.0),337.0);
    float scuff=brush(flagstone*vec2(11.9,83.1))+0.379*stone;
    float y=abs(p.y-base)+base+depth*0.117*scuff;
    float aa=opticalPixel()*range+depth*0.031;
    float r=0.399*pitch;
    float top=0.119+0.503*u_p.y+0.041*bell(1.173*id);
    vec2 w=vec2(x,y-(top-r));
    float radial=length(w);
    float arch=r-length(vec2(x,max(0.0,w.y)));
    float sill=y-base-0.019;
    float boundary=min(arch,sill);
    float transom=abs(w.y);
    float fan=step(0.0,w.y);
    float count=u_p.z;
    float angle=atan(max(0.00001,w.y),w.x);
    vec2 ray=w/max(0.0001,radial);
    vec2 across=mix(vec2(1.0,0.0),vec2(-ray.y,ray.x),fan);
    float cell=mix(0.5*(1.0+x/r),angle/PI,fan)*count;
    float phase=fract(cell)-0.5;
    float spacing=mix(2.0*r,PI*radial,fan)/count;
    float rib=(0.5-abs(phase))*spacing;
    float lead=min(0.273*spacing,0.317*u_p.w);
    float hub=radial-0.119*r;
    float band=abs(radial-0.781*r);
    float crown=mix(1.0,min(hub,band-lead),fan);
    float edge=min(min(boundary,transom-0.431*u_p.w),crown);
    float inside=min(edge,rib-lead);
    float glass=smoothstep(-aa,aa,inside);
    float detail=0.531+0.469*u_complexity;
    vec2 a=vec2(dx,y);
    float drawn=grainField(a,47.7)+0.469*grainField(a,279.0);
    float seeds=grainField(a,713.0);
    float ripple=brush(a*vec2(37.1,12.7))+0.26*grainField(a,111.0);
    float dapple=brush(a*vec2(9.1,17.3)+0.311*m);
    float curve=phase*(0.51+1.41*phase*phase);
    vec2 offset=across*(curve+0.081*ripple*detail)+0.071*drawn*detail;
    offset.y+=0.099*dapple;
    vec2 at=a*vec2(0.749/span,0.85)+vec2(0.237*m.x+0.11*n.y,0.156*m.y);
    at+=0.077*(seed-0.5)+0.119*fan*ray;
    float blur=0.0037+0.271*depth+0.003*abs(phase);
    vec3 violet=gel(u_pal[1]),ruby=gel(u_pal[2]),ivory=lampColour();
    vec3 blue=dispersed(violet,-1.37),amber=dispersed(ruby,2.431);
    vec3 nearLight=lightField(at+0.469*offset,blur,blue,mix(ruby,amber,0.81),ivory);
    vec3 farLight=lightField(at+0.397*offset,blur*1.77,violet,ruby,ivory);
    float beam=0.31+0.69*bell(1.97*(at.x-0.53*n.x)+at.y);
    vec3 enamel=mix(violet,ruby,0.5+0.409*sin(3.71*cell-3.71*phase+id));
    vec3 body=0.036*enamel*(0.53+0.47*beam+0.31*drawn+0.14*dapple);
    float glint=smoothstep(0.031,0.21,abs(phase));
    vec3 light=(1.33*nearLight+0.517*farLight)*(0.47+beam);
    vec3 gold=mix(ivory,amber,0.71);
    float lip=(0.13+0.87*bell(2.91*(phase-0.237*m.x-0.177*n.x)));
    light+=enamel*(0.009+0.097*lip)*beam;
    float stop=0.47+0.53*smoothstep(0.0,0.147*r,boundary);
    vec3 pane=(body+light*1.089)*(0.793+0.351*glint+0.19*ripple+0.153*seeds)*stop;
    vec2 centre=vec2(x,max(0.0,w.y));
    vec2 direction=centre/max(0.0001,length(centre));
    vec2 sun=normalize(vec2(-0.711+0.391*m.x,0.491+0.33*n.y));
    float flare=dot(direction,sun);
    float tilt=0.73*flare+0.27*ripple;
    float grain=grainField(a,279.1);
    float outerKey=0.091+0.643*bell(2.79*(a.x*0.61+a.y-0.17*n.x));
    pane+=gold*penumbra(phase*spacing-0.381*spacing,0.0017)*(0.03+0.19*outerKey)*lip;
    pane*=0.37+0.63*smoothstep(-0.001,0.009,edge);
    // Flashed brass on the leading. A separate, much deeper series
    // of archivolts picks up the source above the glass.
    float key=0.079+0.91*bell(6.71*(a.x*0.371+a.y+0.19*n.x));
    float metal=penumbra(inside+0.29*lead,0.00087);
    float rebate=penumbra(arch+0.011*pitch,0.0011);
    float outside=penumbra(arch+0.061*pitch,0.00093);
    float bevel=penumbra(arch+0.039*pitch,0.012*pitch);
    float wall=grainField(a,99.0)+0.71*grainField(a,368.0);
    vec3 ground=0.37*u_pal[0]+violet*(0.009+0.017*beam)*(1.0+0.47*wall+0.33*grain);
    float face=penumbra(arch+0.071*pitch,0.0171*pitch);
    float fillet=penumbra(arch+0.026*pitch,0.0031*pitch);
    ground*=1.0-0.69*face;
    float reveal=bevel*(0.71+0.67*tilt)+fillet*(0.73-0.67*tilt);
    float cap=penumbra(sill+0.006,0.0017);
    float lipKey=bell(4.9*(direction.x-0.527*m.x-0.37))*smoothstep(0.0,0.13*r,w.y);
    vec3 brass=gold*(0.021+0.079*key+0.009*wall);
    ground+=brass*(1.29*reveal+0.57*bell(inside/0.007));
    ground+=gold*(fillet+0.59*outside+rebate)*(0.171+0.233*grain)*lipKey;
    ground+=gold*cap*(0.021+0.29*outerKey);
    ground+=gold*(0.047+0.519*key)*(0.59*metal+rebate+0.471*outside);
    float over=smoothstep(-0.011,-0.007,sill);
    vec3 plinth=violet*(0.003+0.002*grain)+0.429*u_pal[0];
    vec3 c=mix(plinth,mix(ground,pane,glass),over);
    c+=(0.127+0.049*grain)*lightField(a*vec2(0.88/span,0.88)+0.177*m,0.101,blue,ruby,ivory);
    float tile=smoothstep(-aa,aa,base-p.y);
    // Meter the reflection where the light originated, then apply
    // stone reflectance. Otherwise the brighter edge of the print
    // can turn the floor into a second, stronger source.
    vec2 incident=fn+vec2(0.0,(y-p.y)*tile/range);
    float reflectance=(0.619+0.077*scuff+0.119*stone)*exp(-1.67*depth);
    c+=gold*penumbra(base-p.y,0.00119)*(0.017+0.071*beam);
    return exposeGel(c,incident)*mix(1.0,reflectance,tile);
  }
`;
