// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// A contour model cut from indigo stock. Carry the gradient with the
// height so the same contour defines a cut, its riser and a gilded lip.
export const SCULPTED_WAVES = LANTERN_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  vec3 striation(vec2 p,vec2 rate,float shift){
    float v=dot(p,rate)+shift;
    return vec3(sin(v),rate*cos(v));
  }
  vec3 summit(vec2 p,vec2 shape){
    float height=spot(p*shape);
    return height*vec3(1.0,-2.0*p*shape*shape);
  }
  vec3 modelAt(vec2 q,vec2 m,vec2 n){
    vec3 longWave=0.117*striation(q,vec2(3.47,1.91),0.19*u_seed.z+0.619*m.y);
    vec3 fold=0.059*striation(q,vec2(7.31,-3.17),0.137*u_seed.w+0.713*n.x);
    vec3 ripple=0.031*striation(q,vec2(9.31,6.19),0.171*u_seed.y+0.591*n.y);
    vec3 hill=summit(q-vec2(-0.471,0.101)-0.111*m,vec2(3.97,3.21));
    vec3 valley=summit(q-vec2(0.513,-0.17)+0.137*n,vec2(3.49,5.71));
    float relief=0.39+0.823*u_p.y;
    return vec3(0.769*q.y,0.0,0.769)+relief*(longWave+fold+ripple+0.291*hill-0.173*valley);
  }
  vec2 indigo(vec2 q,float z,float lod){
    vec2 jitter=vec2(sin(39.1*z),cos(29.13*z));
    // Keep a continuous patch even in the wings of a panoramic crop.
    vec2 delta=vec2(0.337,-0.491)*q+0.071*jitter;
    vec2 excess=max(vec2(0),abs(delta)-0.347);
    vec2 st=0.5+delta-sign(delta)*excess*excess/(0.131+excess);
    vec3 paper=textureLod(u_material,st,lod).rgb;
    float base=textureLod(u_material,st,max(lod,3.831)).g;
    float tooth=log2((0.013+paper.g)/(0.013+base));
    float leaf=smoothstep(0.071,0.371,paper.r-paper.b);
    return vec2(exp2(0.451*tooth),leaf);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase(),travel=boundedTravel(1.239,1.043);
    vec2 m=lampOrbit(0.171*u_seed.y+0.71,phase,travel);
    vec2 n=lampOrbit(0.193*u_seed.w-0.73,returnPhase(phase),travel);
    vec2 p=turn(-0.457+0.091*m.y)*gelPoint(fn)+0.057*m;
    float px=opticalPixel();
    float pitch=(0.037+0.103*u_p.x)/sqrt(wfDensity());
    vec2 view=vec2(0.037+0.021*n.x,-0.051-0.119*u_p.y);
    // Intersect the continuous slope first. Along this shallow viewing
    // ray the difference between surface height and ray height strictly
    // decreases. The next lower plane is the visible horizontal tread.
    float z=modelAt(p,m,n).x;
    for(int it=0;it<2;it++){
      vec3 here=modelAt(p+z*view,m,n);
      z+=(here.x-z)/(1.0-dot(view,here.yz));
    }
    vec3 surface=modelAt(p+z*view,m,n);
    float level=floor(z/pitch+0.5)*pitch;
    float slope=max(0.153,length(surface.yz));
    float cosView=dot(view,surface.yz);
    float scale=(1.0-cosView)/slope;
    float delta=z-level;
    float run=delta*scale;
    vec2 normal=surface.yz/slope;
    float width=max(0.0,-dot(view,normal))*pitch;
    float lip=smoothstep(-px,px,run);
    float stepFace=smoothstep(-px,px,run+width)-lip;
    float footprint=filmPixel()*float(textureSize(u_material,0).y);
    float lod=log2(max(1.0,0.731*footprint));
    vec2 below=indigo(p+(level-pitch)*view,level-pitch,lod);
    vec2 above=indigo(p+level*view,level,lod);
    vec2 fibre=mix(below,above,lip);

    vec2 light=normalize(vec2(-0.831+0.577*m.x,0.619+0.431*m.y));
    float facing=dot(-normal,light);
    float tilt=0.63*p.x-0.43*p.y;
    float wash=bell((tilt+0.47*n.x)*3.19);
    float gleam=bell((tilt-0.371*m.y+0.073*p.y)*7.93);
    float sky=0.57+0.43*sin(0.57+3.73*p.y-2.19*p.x+0.591*n.y);
    float lamp=(0.207+0.817*wash+0.697*gleam)*(0.419+0.581*sky);
    float bounce=bell((0.719*p.x+0.41*p.y-0.49+0.171*m.x)*3.13);
    float fill=0.19+0.81*bounce;
    float band=0.5+0.5*cos(4.791*z+0.919*m.x);
    vec3 blue=gel(u_pal[1]),amber=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 dark=dispersed(u_pal[1],-0.591);
    vec3 ultramarine=mix(dark,blue,0.171+0.829*band);
    float colour=0.5+0.5*sin(3.31*(level-pitch*(1.0-lip))+0.217);
    vec3 dye=mix(ultramarine,amber,0.031+0.213*colour*colour);
    float tone=0.037+0.117*lamp+0.027*sky+0.037*fill;
    float fade=1.0-smoothstep(0.331,0.5,abs(delta)/pitch);
    float key=clamp(0.51+0.49*facing,0.0,1.0);
    float shadow=smoothstep(-px,px,-run)*fade*exp(-max(0.0,-run-width)*39.1);
    float diffuse=(1.0-(0.21+0.677*u_p.w)*shadow)*(1.0-0.79*stepFace);
    vec3 ground=dye*tone*fibre.x*diffuse;
    ground+=gold*fibre.y*lamp*(0.091+0.347*key)*diffuse;
    ground+=dark*fill*fibre.x*diffuse*(0.013+0.051*(1.0-sky));
    float polish=bell((facing-0.731+0.217*n.x)*5.31);
    vec3 edge=mix(amber,gold,0.173+0.73*polish);
    float weight=0.269+0.731*u_p.z;
    float leaf=penumbra(run,0.00071+0.00299*weight);
    float rail=penumbra(run-0.0093,0.00139)*weight;
    float trace=bell((facing+0.27+0.19*m.x)*9.71);
    float turnLight=0.191+0.827*key+1.03*polish+0.431*trace;
    vec3 lining=edge*(leaf+0.53*rail)*weight*turnLight*(0.831*lamp+0.297*fill)*fade;
    lining+=lampColour()*trace*leaf*lamp*weight*0.273*fade;
    lining+=edge*stepFace*fade*lamp*(0.029+0.271*weight)*(0.139+0.861*key*key);
    return lanternExposure(ground,lining,fn,1.113);
  }
`;