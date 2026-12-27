// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';

// Five chased gold scrolls laid into blue labradorite. At unit opening
// each quarter turn changes the radius by phi. The face, raised bead and
// shadow of each scroll share the same centre line, including at a joint.
export const GOLDEN_SPIRALS = FOUNDRY + GLINT_ZONE + glsl`
  vec3 inlayMaterial(vec2 pos,float footprint) {
    return textureLod(u_material,pos/vec2(1672,941),log2(clamp(footprint,1.0,41.0))).rgb;
  }
  vec3 domedJewel(vec2 at,float size,float aa,vec3 tint,vec3 gold,
                  vec3 white,vec3 eye,float spin,int index,out float glint) {
    const float centres[5]=float[5](177.0,510.0,838.0,1168.0,1500.0);
    vec2 local=at/size;
    float d=length(local);
    float cone=aa/size;
    vec3 mineral=inlayMaterial(vec2(centres[index],723.0)+local*vec2(121,-124),113.0*cone);
    vec3 normal=normalize(vec3(turn(-spin)*local,sqrt(max(0.0,1.0-dot(local,local)))));
    vec3 reflected=reflect(eye,normal);
    // A soft, divided skylight reflected in a shallow polished dome.
    vec2 pane=turn(-0.417)*(reflected.xy-vec2(-0.391,0.571));
    float blur=0.073+1.79*cone;
    float mullion=1.0-0.79*softTrace(pane.x+0.039,0.031,blur);
    float highlight=softTrace(pane.y,0.087,blur)*softTrace(pane.x,0.351,blur);
    highlight*=mullion*smoothstep(0.13,0.617,reflected.z);
    float crown=softTrace(d-0.979,0.031,cone);
    float mount=smoothstep(0.613-cone,0.79+cone,d);
    float cabochon=bell((reflected.x+0.47*reflected.y+0.31)*4.73);
    float fire=bell((reflected.y-0.139*eye.y)*2.71);
    vec3 light=mineral*(0.41+0.49*fire+1.131*cabochon);
    glint=crown+0.79*peak3(light)+highlight;
    vec3 glass=light+mineral*tint*(0.417+0.937*cabochon);
    vec3 rim=light*gold+gold*(0.071+0.41*crown);
    return mix(glass,rim,mount)+white*(0.783*highlight+0.13*crown);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.317,1.109);
    vec2 m=lampOrbit(0.17*u_seed.z+0.37,t,travel);
    vec2 n=lampOrbit(0.21*u_seed.y+1.071,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.611,1.137,aspect);
    float wide=smoothstep(1.927,5.171,aspect);
    float scale=min(1.163,aspect*(0.657+0.221*tall));
    vec2 center=vec2(-(0.133+0.071*wide)*aspect*(1.0-tall),0.047-0.153*tall);
    vec2 p=(framePoint(fn)-center)/scale+vec2(0.037,0.013)*n;
    float view=0.741+0.107*m.y;
    float spin=0.217*u_seed.z+1.113*m.x;
    float perspective=max(0.613,1.0-0.29*p.y+0.073*p.x);
    vec2 face=p*vec2(1.0,1.0/view)/perspective;
    vec2 q=turn(spin)*face;
    float r=length(q);
    float angle=atan(q.y,q.x+0.000001);
    float px=opticalPixel()/(scale*view*perspective);
    float aa=length(vec2(px,0.00047+0.013*(p.y+0.071)*(p.y+0.071)));
    float span=u_p.x;
    float growth=log(1.618034)*2.0/PI*u_p.y;
    float winding=log(max(0.00001,r/span))/growth;
    float meter=0.0;
    vec3 blue=gel(u_pal[1]),cyan=gel(u_pal[2]);
    vec3 white=mix(lampColour(),vec3(1),0.73);
    vec3 gold=mix(gel(u_pal[3]),vec3(1,0.491,0.119),0.73);
    vec3 lapis=mix(cyan,vec3(0.047,0.317,0.79),0.671);
    vec3 eye=normalize(vec3(0.39*n.x,0.297-0.237*n.y,-1.0));
    // Cut a whole piece of labradorite for the projected frame, using
    // its long edge vertically for a portrait. Keep the cut fixed in
    // object space, even at the most oblique camera angle.
    vec2 reach=(0.5*vec2(aspect,1.0)+abs(center))/scale+vec2(0.046,0.017);
    reach/=max(0.613,1.0-dot(reach,vec2(0.073,0.29)));
    reach.y/=0.61;
    vec2 stoneAxis=aspect<1.0?vec2(face.y,-face.x):face;
    vec2 room=vec2(781.0,159.0)/(aspect<1.0?reach.yx:reach);
    float density=min(room.x,room.y);
    vec2 slab=vec2(836.0,189.0)+min(room,vec2(1.47*density,density))*vec2(stoneAxis.x,-stoneAxis.y);
    vec3 wall=inlayMaterial(slab,px*density*1.31);
    wall*=1.0+0.27*grainField(face,211.0);
    float sweep=bell((face.x+0.317*face.y+0.317*m.x)*3.137);
    vec3 c=wall*(0.69+1.137*sweep)+lapis*(0.013*sweep+0.0031);
    c+=blue*bell((r/span-0.43)*1.391)*0.011;
    float hub=0.193*span;
    vec3 inlay=vec3(0);
    float maskAll=0.0,shadowAll=0.0;
    vec3 gems=vec3(0);
    float gemMask=0.0,gemShade=0.0,gemLight=0.0;
    if(r<span+0.121&&r>hub-2.0*aa) {
      for(int i=0;i<5;i++) {
        float k=float(i);
        float start=TAU*k/5.0;
        float local=angle-start;
        float u=local+TAU*floor(0.5+(winding-local)/TAU);
        float expected=span*exp(growth*min(0.0,u));
        float correction=growth*(r-expected)/(expected*(1.0+growth*growth));
        float phase=min(0.0,u+clamp(correction,-0.23,0.23));
        vec2 direction=vec2(cos(phase+start),sin(phase+start));
        float radius=span*exp(phase*growth);
        vec2 error=q-radius*direction;
        vec2 across=normalize(direction+growth*vec2(direction.y,-direction.x));
        float signedD=dot(error,across);
        float d=length(error);
        float size=u_p.z*(1.71+1.371*radius/span);
        size*=inversesqrt(1.0+5.71*size*size/(radius*radius*growth*growth));
        // The stations are defined on the gold curve. They cannot drift
        // away from it when arm spacing or the viewing angle changes.
        float interval=1.87-0.67*u_complexity;
        float stop=min(0.0,interval*floor(phase/interval+0.5));
        float sr=span*exp(stop*growth);
        vec2 gem=q-sr*vec2(cos(stop+start),sin(stop+start));
        float stopWidth=u_p.z*(1.71+1.371*sr/span);
        float pin=u_p.w*(0.771+1.317*sr/span)+0.713*stopWidth;
        pin*=inversesqrt(1.0+3.97*pin*pin/(sr*sr*growth*growth));
        // Leave the raised centre bezel clear. A station too close
        // to its edge is omitted as a whole, never clipped mid-stone.
        float stone=sr-pin>1.073*hub?length(gem):1.0;
        if(d>size+0.079+aa&&stone>pin+0.057+aa)continue;
        vec2 screen=turn(-spin)*across;
        float h=clamp(signedD/size,-1.0,1.0);
        float arch=sqrt(max(0.0,1.0-h*h));
        vec3 normal=vec3(h*screen,arch);
        vec3 ray=reflect(eye,normal);
        float rough=0.031+1.971*aa/(size*max(0.31,arch));
        // Arclength on a logarithmic spiral is linear in radius.
        // Carry the engraved strip around each turn in object space.
        float speed=sqrt(1.0+growth*growth)/growth;
        float repeats=0.0517*speed*(radius-span)/(2.73*u_p.z)+0.237*k;
        float along=abs(2.0*fract(repeats)-1.0);
        vec2 plate=vec2(17.0+1631.0*along,476.0-83.0*h);
        vec3 scroll=inlayMaterial(plate,81.0*aa/size);
        float key=0.5+0.5*cos(2.0*phase+2.0*start+4.13*n.x);
        float strip=studioBox(ray,normalize(vec3(0.437*m.x,0.61,0.37)),0.23,rough);
        float bevel=softTrace(d-0.913*size,0.061*size,aa);
        float collar=softTrace(d-0.747*size,0.061*size,aa);
        float gloss=bell((h-0.739*m.x)*2.71);
        float highlight=bell((h+0.37-0.31*n.x)*8.917);
        float blaze=bell((cos(phase+start+0.139)-0.27*m.x)*5.71);
        float spec=0.079+0.517*key*key+0.371*sweep+0.171*gloss+1.71*blaze*highlight;
        vec3 metal=scroll*(0.43+0.571*gold)*spec;
        // Reflection follows the engraved relief. Gold stays warm
        // along the crest, even with an almost white light source.
        vec3 edging=mix(gold,white,0.241)*(0.37+0.63*scroll);
        metal+=edging*(0.691*strip+(0.113+0.631*key+0.537*blaze)*bevel);
        metal*=1.0-0.573*collar;
        float mask=1.0-smoothstep(size-aa,size+aa,d);
        vec2 push=turn(spin)*vec2(0.317,-0.573)*size;
        float shade=bell(max(0.0,d-size)/(0.413*size));
        float castShade=bell(max(0.0,abs(signedD-dot(push,across))-size)/(0.579*size));
        castShade*=bell(max(0.0,d-size)/(1.171*size));
        shadowAll=max(shadowAll,max(shade,castShade));
        inlay=mix(inlay,metal,mask);
        maskAll=mix(maskAll,1.0,mask);
        meter=mix(meter,0.271+0.731*strip+0.631*peak3(scroll)*spec+(0.39+key)*bevel,mask);
        if(stone<pin+0.019+aa) {
          float glint=0.0;
          vec3 mineral=mix(lapis,blue,0.5+0.39*sin(3.0*start));
          vec3 jewel=domedJewel(gem,pin,aa,mineral,gold,white,eye,spin,i,glint);
          float cover=1.0-smoothstep(pin-aa,pin+aa,stone);
          float shadow=bell(max(0.0,stone-pin)/(0.147*pin));
          gems=mix(gems,jewel,cover);
          gemMask=mix(gemMask,1.0,cover);
          gemShade=max(gemShade,shadow);
          gemLight=mix(gemLight,glint,cover);
        }
      }
    }
    // Equal-height scrolls all cast shadows on the same slab. Set the
    // stones above them, then seat the centre boss over the cut ends.
    c=inlay+c*(1.0-0.629*shadowAll)*(1.0-maskAll);
    c=gems+c*(1.0-0.83*gemShade)*(1.0-gemMask);
    meter=gemLight+meter*(1.0-gemMask);
    float glint=0.0;
    vec3 centre=domedJewel(q,hub,aa,lapis,gold,white,eye,spin,1,glint);
    float cover=1.0-smoothstep(hub-aa,hub+aa,r);
    c=mix(c*(1.0-0.713*bell((r-hub)/(0.119*hub))),centre,cover);
    meter=mix(meter,glint,cover);
    float cap=0.087+0.613*glintZone(fn)*smoothstep(0.413,1.413,meter);
    float level=luma709(c)/cap;
    return u_pal[0]*0.291+c*inversesqrt(1.0+level*level);
  }
`;