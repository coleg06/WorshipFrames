// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Woven lengths of shot silk with a raised metal thread at the selvedge.
// Work in the plane of the cloth, bending the two families together so
// the folds, threads and cast shadows all stay attached to the crossing.
export const RIBBON_INTERLACE = SPECTRAL_LIGHT + glsl`
  float drawThread(float d,float width,float px){
    float f=inversesqrt(width*width+px*px);
    return width*f*bell(d*f);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.437,1.137);
    vec2 m=lampOrbit(u_seed.x+0.193,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.631,-t,travel);
    float pitch=1.039/(0.713+0.859*u_p.x);
    vec2 p=framePoint(fn);
    vec2 q=turn(0.631+0.073*n.y)*(p/pitch)+0.237*m-0.137*n;
    q+=vec2(0.113,0.37)+0.129*sin(u_seed.zw);
    // Two successive shears leave the weave invertible even at the
    // largest amplitude. Bound the thread contrast by local coverage.
    float phaseA=2.13*q.y+0.71*m.x-0.73*n.y;
    q.x+=0.679*u_p.z*sin(phaseA);
    float phaseB=2.37*q.x-0.937*m.y+0.371*n.x;
    q.y+=0.53*u_p.z*sin(phaseB);
    float a=1.44627*u_p.z*cos(phaseA),b=1.2561*u_p.z*cos(phaseB);
    vec2 footprint=vec2(length(vec2(1,a)),length(vec2(b,1.0+a*b)))*opticalPixel()/pitch;
    vec2 cell=floor(q+0.5);
    float over=mod(cell.x+cell.y,2.0);
    vec3 jade=gel(u_pal[1]),green=gel(u_pal[2]);
    vec3 petrol=dispersed(u_pal[1],0.631);
    vec3 lip=mix(gel(u_pal[3]),vec3(1.0,0.691,0.293),0.93);
    vec2 plane=gelPoint(fn);
    float key=bell((plane.y-0.471*plane.x+0.517*m.y+0.131)/0.379);
    float fill=bell((plane.x+0.47*plane.y-0.673*n.x)/0.39);
    vec3 ground=dye(jade,petrol,0.739)*(0.009+0.037*key+0.053*fill);
    float dent=min(abs(q.x-cell.x),abs(q.y-cell.y));
    vec3 c=ground*(0.61+0.61*smoothstep(0.19,0.49,dent));
    vec3 shine=vec3(0);
    for(int layer=0;layer<2;layer++){
      float side=layer==0?over:1.0-over;
      vec2 axis=mix(q,q.yx,side);
      float index=mix(cell.x,cell.y,side);
      float px=mix(footprint.x,footprint.y,side);
      float across=axis.x-index,along=axis.y;
      float theta=PI*(along+index-side);
      float rise=cos(theta);
      float width=15.91*u_p.y*(1.0+0.097*rise);
      float u=across/width;
      float d=abs(across)-width;
      if(d>0.211+px)continue;
      float cover=1.0-smoothstep(-px,px,d);
      float incidence=sin(1.97*along+2.37*index+0.539*n.x-0.91*m.y);
      float slope=sin(theta);
      float opening=0.153+0.617*key+0.417*fill+0.239*incidence;
      float height=0.5+0.5*rise;
      float specular=u+0.719*slope-0.21*incidence+0.23*n.y;
      float light=bell((rise-0.79+0.257*m.x)/0.397);
      float lobe=bell(specular/0.471);
      float focus=bell((specular-0.11)/0.179);
      float returnLight=bell((specular+0.391)/0.17);
      float hem=bell((abs(u)-0.837)/0.081);
      float sheen=0.037+0.217*height+0.317*lobe+0.391*light+0.21*hem;
      float dyeAge=0.231+0.17*sin(index*1.13+along*0.61);
      vec3 ink=mix(dye(jade,green,dyeAge),dye(petrol,jade,dyeAge),side);
      // The grain runs down a strip and follows it through each bend.
      // Mirror past an end of the material without letting a tile join
      // change the colour or phase of the surface.
      vec2 extent=vec2(textureSize(u_material,0));
      vec2 local=vec2(0.271*along,0.271*across)*extent.y/extent;
      vec2 tex=local+vec2(0.391+0.371*side,0.591+0.173*index);
      tex=1.0-abs(mod(tex,2.0)-1.0);
      float rate=max(footprint.x,footprint.y)*0.283*extent.y;
      float level=log2(max(1.0,rate));
      float thread=luma709(textureLod(u_material,tex,level).rgb);
      float tone=luma709(textureLod(u_material,tex,max(level,5.0)).rgb);
      float nap=log2((0.053+thread)/(0.053+tone));
      float fibres=grainField(vec2(3.29*across,0.17*along)*pitch,96.0);
      float tooth=nap*inversesqrt(1.0+nap*nap)*(0.417+0.53*u_complexity);
      tooth+=(0.039+0.123*u_complexity)*fibres;
      float fold=1.0-0.717*bell((d+0.139*width)/(0.071*width+px));
      float exposure=0.093+0.713*max(0.0,opening);
      vec3 silk=ink*sheen*exposure*fold*(1.0+tooth);
      silk+=mix(ink,lip,0.279)*focus*light*exposure*0.619*(1.0+tooth);
      silk+=mix(ink,green,0.347)*returnLight*0.191*(0.13+key);
      float line=drawThread(d+0.069*width,0.023*width,px);
      float pair=drawThread(d+0.23*width,0.013*width,px);
      float pickup=bell((slope-0.511*n.x+0.217*sign(across))/0.36);
      vec3 trim=lip*(0.319+0.941*pickup+0.77*light)*(line+0.437*pair);
      trim+=mix(green,lip,0.317)*drawThread(d,0.006,px)*0.619*light;
      trim*=(0.093+u_p.w)*exposure;
      float contact=bell((d-0.009)/(0.037+0.013*height));
      float ambient=bell((d-0.017)/0.093);
      float shadow=1.0-0.537*contact-0.391*ambient;
      c=mix(c*shadow,silk,cover);
      shine=mix(shine*shadow,trim,cover);
    }
    float shade=0.291+0.973*smoothstep(0.131,0.791,length((fn-0.5)*vec2(1.13,1.97)));
    return negativeLight(c*shade,shine*shade,fn);
  }
`;
