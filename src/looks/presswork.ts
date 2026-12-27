// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Carry the grain with the paper. Meter the fibre against the same
// spot seen out of focus to separate tooth from the original exposure.
const PAPER_PRESS = SPECTRAL_LIGHT + glsl`
  float paperHeight(vec2 p,float magnification){
    vec2 extent=vec2(textureSize(u_material,0));
    vec2 q=vec2(0.437,0.537)+p*extent.y/extent*magnification;
    vec2 uv=1.0-abs(mod(q,2.0)-1.0);
    float lod=log2(max(1.0,extent.y*opticalPixel()*magnification));
    vec3 closeUp=textureLod(u_material,uv,lod).rgb;
    vec3 diffuse=textureLod(u_material,uv,max(lod,4.1)).rgb;
    float height=log2((0.021+luma709(closeUp))/(0.021+luma709(diffuse)));
    return height*inversesqrt(1.0+height*height);
  }
  float weightInk(vec2 fn){
    float radius=length((fn-0.5)*vec2(1.131,1.913));
    return 0.37+0.713*smoothstep(0.14,0.741,radius);
  }
`;

// Paired quarter circles meet at every edge of a Truchet tile. The
// colouring at the end of each arc is shared with the adjacent tile.
// The fine foil follows the strip through each turn.
export const BAUHAUS = PAPER_PRESS + glsl`
  float inkIndex(vec2 hub){
    float h=hash22(hub+u_seed.zw).x;
    return h<0.31?0.0:h<0.87?1.0:2.0;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.281,1.029);
    vec2 m=lampOrbit(u_seed.w+1.737,t,travel);
    vec2 n=lampOrbit(u_seed.x+0.613,-t,travel);
    vec2 p=framePoint(fn);
    float s=u_p.x*(0.491+0.237*u_complexity);
    float px=0.91*opticalPixel()*s;
    vec2 q=turn(0.047*m.x+0.031*n.y)*(p+vec2(0.139*m.x,0.113*n.y));
    vec2 grid=q*s+vec2(0.43,0.27);
    vec2 cell=floor(grid),part=fract(grid);
    vec2 seed=hash22(cell+u_seed.xy);
    // Start from rings centred on the even lattice points. Swap the
    // paired arcs only when both rings have the same spot colour.
    // Each connected band keeps its ink through every tile boundary.
    float parity=mod(cell.x+cell.y,2.0);
    vec2 hub=vec2(parity,0.0);
    float inkA=inkIndex(cell+hub),inkB=inkIndex(cell+1.0-hub);
    float flip=1.0-2.0*parity;
    if(inkA==inkB && seed.x<0.87)flip=-flip;
    vec2 point=vec2((part.x-0.5)*flip+0.5,part.y);
    vec2 at=point.x+point.y<1.0?point:point-1.0;
    float r=length(at);
    vec2 normal=at/max(0.001,r)*vec2(flip,1.0);
    vec2 paper=q*0.61;
    float fibre=paperHeight(paper,0.917);
    float grit=grainField(q,417.0)+0.49*grainField(q,173.0);
    float tooth=1.0+0.671*fibre+0.117*grit;
    float rim=(fibre*0.47+grit*0.33)*0.0061;
    float dist=r-0.5+rim;
    float halfWidth=0.157*u_p.y;
    float edge=abs(dist)-halfWidth;
    float amount=smoothstep(-px,px,-edge);
    vec2 k=gelPoint(fn);
    float lamp=bell((k.x+0.37*k.y-0.71*m.y+0.237*n.x)/0.37);
    float warm=bell((k.x-0.731*k.y+0.55*n.y)/0.217);
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]);
    vec3 gold=gel(u_pal[3]),foil=dye(gold,vec3(1.0),0.211);
    vec3 plum=dispersed(u_pal[2],-0.719);
    vec2 source=normalize(vec2(-0.571-0.39*m.x,0.971+0.139*n.y));
    float tilt=dot(source,normal);
    float facing=sign(dist)*tilt;
    float light=0.337+0.331*lamp+0.319*warm;
    float rise=0.417+0.217*sin(0.931*grid.x+1.793*grid.y+0.713*n.y);
    vec3 deep=dye(blue,plum,0.471);
    vec3 base=deep*(0.043+0.097*rise*lamp+0.043*warm);
    float castEdge=edge+0.017*facing;
    float contact=1.0-smoothstep(-0.021,0.039,castEdge);
    base*=1.0-0.881*contact;
    float colorId=point.x+point.y<1.0?inkA:inkB;
    vec3 chosen=colorId<0.5?pink:colorId<1.5?blue:gold;
    float roll=0.791+0.231*smoothstep(-0.137,-0.039,edge);
    float diffuse=(0.103+0.319*light+0.117*rise)*roll;
    float lip=penumbra((edge+0.011)/s,0.011/s);
    float bevel=0.93+0.61*facing*lip-0.19*bell((edge+0.031)/0.017);
    vec3 ink=chosen*diffuse*bevel;
    vec3 c=mix(base,ink,amount);
    float foilLine=penumbra((edge+0.031)/s,0.0027/s);
    c*=tooth;
    vec3 crest=mix(foil,chosen,0.319)*penumbra((edge+0.0031)/s,0.0031/s);
    float power=0.171+0.739*lamp+0.317*warm;
    float veil=0.119+0.873*weightInk(fn);
    vec3 glint=foil*foilLine*(0.131+0.347*lamp);
    glint+=crest*max(0.0,facing)*power;
    return negativeLight(c*veil*veil,glint*veil*veil,fn);
  }
`;

// Accordion-folded sheets. One family of creases changes the edge,
// and the other changes which side of a fold receives the lamp.
export const CHEVRONS = PAPER_PRESS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.31,1.073);
    vec2 m=lampOrbit(u_seed.x+2.93,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.519,-t,travel);
    vec2 p=framePoint(fn);
    vec2 q=turn(-0.331+0.037*m.y)*(p+vec2(0.061*n.x,-0.081*m.x));
    float zoom=u_p.x*(0.791+0.417*u_complexity);
    float pitch=0.561/zoom;
    float aa=1.171*opticalPixel();
    float fabric=paperHeight(q,1.179);
    float fine=grainField(q,279.0);
    float grain=1.0+0.153*fabric+0.097*fine;
    float across=q.x*zoom*0.51+0.093*m.x+0.131*n.y;
    float crossFold=abs(fract(across)-0.5)-0.25;
    float tooth=cos(TAU*across);
    float narrow=0.037*bell(tooth/0.29);
    float blur=aa*zoom*0.51*TAU;
    float cut=2.0*smoothstep(-blur,blur,-sin(TAU*across))-1.0;
    float d1=0.5-abs(fract(across)-0.5);
    float first=penumbra(d1/(zoom*0.51),0.0031);
    float second=penumbra((crossFold+0.25)/(zoom*0.51),0.0027);
    float fold=q.y+pitch*(1.671*crossFold+0.319*n.y);
    float rise=fract(fold/pitch);
    float index=floor(fold/pitch);
    float edge=pitch*min(rise,1.0-rise);
    vec3 indigo=gel(u_pal[1]),coral=gel(u_pal[2]),peach=gel(u_pal[3]);
    vec3 plum=dispersed(u_pal[2],-0.83);
    vec2 field=gelPoint(fn);
    float beam=field.x-0.371*field.y-0.613*m.y+0.127*n.x;
    float mainKey=bell(beam/0.313);
    float side=bell((field.y+0.513*field.x-0.391*n.y)/0.231);
    float phase=0.713*index+0.917*q.x-0.817*m.x-0.071*n.x;
    float pigment=0.5+0.5*sin(phase);
    vec3 paper=pigment<0.53?dye(indigo,plum,pigment/0.53):dye(plum,coral,(pigment-0.53)/0.47);
    vec3 foil=mix(peach,paper,0.49);
    float hard=0.5+0.5*cut*(0.631+0.269*n.y);
    float crest=pitch*(1.0-rise);
    float rebound=0.391+0.391*mainKey+0.19*side;
    float light=0.19+0.437*mainKey+0.53*side+0.131*hard;
    float thickness=0.011*u_p.y;
    float shadow=1.0-0.861*exp(-pitch*rise/(0.017+0.027*hard));
    float drape=bell((crest-0.017)/0.071);
    vec3 card=paper*(0.037+0.193*light+0.179*rebound*drape);
    card*=shadow*(0.51+0.73*hard+narrow);
    vec3 edgeInk=foil*(0.021+0.171*light+0.179*hard*side);
    float stack=smoothstep(-aa,aa,thickness-crest);
    vec3 c=mix(card,edgeInk,stack)*grain;
    c*=1.0-0.517*second;
    float crease=penumbra(edge,0.0023);
    vec3 shine=foil*crease*rebound*(0.13+0.47*hard);
    c+=paper*first*(0.029+0.073*light);
    shine+=coral*penumbra(crest-thickness,0.0037)*side*0.239;
    float veil=weightInk(fn);
    return negativeLight(c*veil,shine*veil,fn);
  }
`;

// A stack of individually cut sheets. Evaluate the front ones first.
// The edge of a sheet just below a pixel casts two shadows on the next
// exposed sheet, a short contact shadow and a softer directional one.
export const PAPER_WAVES = PAPER_PRESS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.239,1.047);
    vec2 m=lampOrbit(u_seed.z+0.317,t,travel);
    vec2 n=lampOrbit(u_seed.y+0.71,-t,travel);
    vec2 p=framePoint(fn);
    float px=opticalPixel();
    float coverage=min(1.0,1.719*u_resolution.y/u_resolution.x);
    float gap=(0.107+0.081*u_p.y)*(1.017-0.231*u_complexity);
    float rise=0.043+0.101*u_p.x;
    float depth=0.073+0.157*u_p.z;
    vec2 film=gelPoint(fn);
    vec3 violet=gel(u_pal[1]),copper=gel(u_pal[2]),brass=gel(u_pal[3]);
    vec3 plum=dispersed(u_pal[1],0.517);
    float wash=bell((film.x-0.617*m.x+0.371*film.y)/0.419);
    float bounce=bell((film.x+0.433*n.x-0.471*film.y)/0.271);
    vec3 c=vec3(0),gloss=vec3(0);
    float visible=1.0;
    float shadow=1.0;
    for(int i=0;i<22;i++){
      if(visible<0.001)break;
      float index=float(i);
      float layer=(index-9.0)*gap;
      float front=-0.513*layer;
      vec2 shift=vec2(0.079*m.x+0.137*n.x*front,0.047*n.y+0.079*front*m.y);
      vec2 q=p-shift;
      float h=q.y-layer;
      if(h>rise*1.61+0.283)continue;
      vec2 seed=hash22(vec2(index+0.37,u_seed.w));
      float offset=2.973*q.x-0.413*index+0.391*u_seed.y+0.451*m.y;
      float turnBy=1.677*q.x+0.671*index-0.791*n.x+0.993*seed.y;
      float fold=sin(offset)+0.517*sin(turnBy);
      float slope=rise*(2.973*cos(offset)+0.867*cos(turnBy));
      float dist=(h-rise*fold)*inversesqrt(1.0+slope*slope);
      vec2 site=vec2(q.x,dist)+4.71*seed;
      float pulp=brush(site*37.0)+0.417*grainField(site,197.0);
      dist+=0.0031*pulp;
      float blur=px+0.0073*smoothstep(0.31,0.913,layer);
      float cover=1.0-smoothstep(-blur,blur,dist);
      float lift=0.017+depth*(0.079+0.061*m.y);
      if(cover>0.0){
        // Keep each strip inside the deckle sample. A mirror seam
        // through the middle of a cut is easy to see on a wide wall.
        vec2 grainPoint=vec2(q.x*coverage,clamp(h,-0.61,0.53));
        grainPoint+=vec2(0.17,-0.05)+0.139*(seed-0.5);
        float fibres=paperHeight(grainPoint,0.637);
        float fibre=1.0+0.913*fibres+0.081*grainField(q+seed,237.0);
        float phase=0.847*index+0.779*seed.x+0.919*q.x+0.39*m.x;
        float shade=0.5+0.491*sin(phase);
        vec3 ink=dye(violet,copper,smoothstep(0.127,0.847,shade));
        ink=dye(ink,plum,0.517*smoothstep(0.71,0.97,seed.y));
        float light=0.151+0.237*seed.x+0.571*wash+0.471*bounce;
        float face=0.5+0.437*sin(0.71*turnBy+0.77*m.y);
        float lip=bell((dist+0.017)/(0.019+depth*0.117));
        float field=0.159+0.271*face+0.253*lip;
        float thickness=0.0017+0.019*depth;
        float tint=0.317+0.471*smoothstep(-0.379,0.519,slope+0.17*m.y);
        float edge=1.0-smoothstep(thickness-blur,thickness+blur,-dist);
        vec3 paper=ink*(0.041+light*field);
        vec3 bevel=dye(ink,brass,0.63)*(0.219+light*tint);
        float weight=visible*cover*shadow;
        c+=mix(paper,bevel,edge)*weight*fibre;
        float foil=grazing(dist+thickness,0.0023,0.0037);
        vec3 shine=mix(brass,ink,0.393)*tint*foil*(0.371+0.917*wash);
        gloss+=shine*weight*u_p.w*max(0.0,1.0+pulp);
        visible*=1.0-cover;
      }
      float contact=0.617*bell(dist/(0.0039+0.023*depth));
      float castOff=dist/(lift*(1.231+0.831*slope));
      float occlusion=0.671*bell(castOff-0.331);
      shadow*=max(0.051,(1.0-contact)*(1.0-occlusion));
    }
    float veil=weightInk(fn);
    return negativeLight((c+visible*copper*0.093)*veil,gloss*veil,fn);
  }
`;
