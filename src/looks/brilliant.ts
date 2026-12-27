// SPDX-License-Identifier: Apache-2.0
import { MINERAL } from './mineral-light.js';
import { glsl } from './shared.js';

// An old mine cut on velvet. The metal and gems share the moving
// softbox. Interior faces return a dispersed image of the long window,
// while the claws give a broader, almost neutral reflection.
export const DIAMOND_SHIMMER_SOURCE = MINERAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float flash=(u_p.x-0.30)/0.70;
    float size=(u_p.y-0.06)/0.12;
    float spill=u_p.z;
    vec2 rnd=hash22(u_seed.xy)-0.5;
    float wide=smoothstep(1.93,4.7,u_resolution.x/u_resolution.y);
    float portrait=1.0-smoothstep(0.69,1.53,u_resolution.x/u_resolution.y);
    vec2 anchor=vec2(0.879-0.199*portrait,0.513);
    Stone ring=stoneAt(fn,anchor,vec2(0.82,0.521)+0.053*rnd,0.989-(0.423-0.197*portrait)*size);
    vec3 c=textureLod(u_material,ring.st,ring.lod).rgb;
    float broad=strata(ring.st,max(ring.lod,3.47));
    float sharp=log2(0.007+luma709(c));
    float flake=sharp-broad;
    float metal=smoothstep(-0.031,0.11,(c.r-c.b)/(peak3(c)+0.071));
    float gem=smoothstep(-6.29,-3.79,broad);
    vec2 large=cleavage(ring,6.73,2.69);
    vec2 small=cleavage(ring,1.391,0.0);
    float tilt=0.119+0.071*sqrt(wfDensity());
    vec2 table=vec2(c.b-c.r,sharp+2.1);
    vec2 angle=0.139*table+0.091*large+tilt*small;
    vec3 normal=normalize(vec3(-angle,1));
    vec3 eye=normalize(vec3(-0.713*ring.p,1));
    vec3 ray=reflect(-eye,normal);
    float phase=lightPhase(),travel=boundedTravel(1.073,1.039);
    vec2 key=lampOrbit(0.391+0.193*u_seed.w,phase,travel);
    vec2 fill=lampOrbit(2.391+0.139*u_seed.z,returnPhase(phase),travel);
    vec2 light=turn(0.491+0.23*fill.x)*ray.xy+vec2(0.319*key.y,0.419*key.x);
    float width=0.091+0.013*min(5.0,ring.px);
    float source=bell(light.x/width)*bell(light.y*1.891);
    float edge=bell((light.x+0.097)/width)*bell(light.y*1.891);
    float card=bell(4.19*(light.y-0.271))*bell(1.731*(light.x+0.317));
    // A return card above the key keeps the table legible as the
    // main strip passes behind it, without filling the dark velvet.
    float kick=bell(7.31*(light.y+0.31*light.x+0.391))*bell(1.93*(light.x-0.271));
    float tint=0.5+0.5*sin(1.717*sharp-1.93*light.y);
    vec3 shadow=gel(u_pal[1]),silver=gel(u_pal[2]),white=lampColour();
    vec3 sapphire=dispersed(u_pal[1],0.437);
    vec3 warm=dispersed(u_pal[2],-2.793);
    vec3 specular=mix(silver,white,0.43+0.47*metal);
    vec3 stone=mix(sapphire,silver,0.391+0.371*tint);
    vec3 surface=mix(stone,mix(warm,silver,0.43),0.53*metal);
    vec2 p=gelPoint(fn);
    float spotLeft=bell((p.x+0.371-0.431*key.x+0.317*p.y)*2.73);
    float pool=bell((p.x-0.391+0.53*fill.y+0.219*p.y)*3.43);
    float level=exp2(1.047*(broad+2.19)+1.081*flake);
    vec3 body=surface*level*gem*(0.031+0.09*pool+0.047*spotLeft+0.133*card);
    float fire=smoothstep(-0.053,0.537,flake+0.41*c.b);
    float gleam=gem*(0.19+0.77*fire)*(0.093+flash*0.971);
    vec3 sparks=(white*source+specular*0.573*card)*gleam;
    sparks+=mix(sapphire,white,0.671)*gleam*kick*(0.431+0.671*fire);
    sparks+=mix(warm,sapphire,tint)*edge*gleam*0.791*(1.0-metal);
    // The stone sends a soft net of light back onto the dark fabric.
    vec2 cloth=p+vec2(0.13*key.y,0.13*fill.y);
    vec2 sampleRay=turn(0.271+0.119*key.y)*(cloth+vec2(0.369,0.0));
    vec2 image=sampleRay*inversesqrt(0.371+dot(sampleRay,sampleRay));
    vec2 glass=vec2(0.847,0.521)+image*vec2(0.137,0.389);
    float lod=max(ring.lod,4.23+0.53*fill.x);
    float diffuse=strata(glass,lod);
    float bright=strata(glass,lod+1.473);
    float web=smoothstep(0.031,1.37,diffuse-bright);
    float bounce=(0.023+0.719*spill)*sqrt(spotLeft)*bell((p.y+0.19*key.y)*1.61);
    float velvet=0.011+0.13*smoothstep(-7.03,-5.29,sharp);
    vec3 clothLight=shadow*(velvet+0.031*pool+0.021*(1.0+wide)*spotLeft);
    clothLight+=mix(silver,warm,0.31*web)*bounce*(0.027+0.093*web);
    body+=clothLight*(1.0-gem);
    float dispersion=source*(0.797+0.203*source)+0.29*card*edge+0.693*fire*kick;
    vec3 firelight=mix(white,warm,0.53*edge)*dispersion+silver*edge*edge*0.19;
    float polish=smoothstep(-3.391,-0.617,sharp);
    vec3 shine=firelight*polish*gem*flash*1.471;
    return facetReturn(body,sparks,shine,fn,1.139);
  }
`;