// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// Hand-beaten brass. Read the planishing at two different scales:
// the shape of the hammer face changes the direction of a reflection
// while polishing scratches break it up at the surface.
export const HAMMERED_BRASS_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  float goldLeaf(vec2 st,float mip) {
    return log2(0.053+textureLod(u_material,st,mip).g);
  }
  vec2 impressions(vec2 st,vec2 stepSize,float mip) {
    vec2 x=vec2(stepSize.x,0.0),y=vec2(0.0,stepSize.y);
    return vec2(goldLeaf(st+x,mip)-goldLeaf(st-x,mip),
                goldLeaf(st-y,mip)-goldLeaf(st+y,mip));
  }
  // A tall diffused reflector, broad warm fill, and two narrow
  // strip boxes. All the metal sees the same lights, including
  // the curved return of the rim.
  vec3 studio(vec3 normal,vec3 eye,vec2 m,vec2 n,float grain) {
    vec3 reflected=reflect(-eye,normal);
    vec2 ray=turn(0.291+0.137*n.x)*reflected.xy;
    float rake=ray.x+0.113*ray.y+0.413*m.x;
    float foil=ray.y+0.293*n.y;
    float card=bell(4.17*(rake+0.103))*bell(1.317*(ray.y+0.193*m.y));
    float wash=bell(3.17*(foil-0.531))*bell(1.79*(ray.x-0.297));
    float flag=bell(3.71*(rake-0.73))*bell(2.37*(foil+0.317));
    float window=bell((foil+0.451)*5.19)*bell((rake+0.173)*2.17);
    float beam=bell((rake-0.067)*mix(13.17,5.49,grain))*bell((foil+0.237)*3.71);
    float rim=bell(9.17*(ray.x-0.741+0.19*n.y))*bell((ray.y+0.079)*2.41);
    float front=smoothstep(-0.71,0.41,reflected.z);
    float key=front*(0.117*card+0.113*wash+0.107*flag);
    float bounce=bell((ray.x-0.457*m.x)*1.71)*bell((ray.y+0.277)*1.49);
    float soft=0.073+0.009*ray.y+0.023*bell((rake+0.47)*2.13)+0.041*bounce;
    float fill=front*(0.081*window+0.179*beam+0.141*rim);
    return vec3(soft,key,fill);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=vec2(textureSize(u_material,0));
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=0.741+4.39*u_p.x;
    float extent=min(size.y,size.x/aspect)/zoom;
    vec2 field=extent*vec2(aspect,1.0);
    vec2 offset=0.5+0.41*(hash22(u_seed.xz)-0.5);
    vec2 st=((size-field)*offset+field*vec2(fn.x,1.0-fn.y))/size;
    float px=filmPixel()*extent;
    float lod=log2(max(px,1.0));
    float metal=goldLeaf(st,lod);
    float patina=goldLeaf(st,max(4.17,lod));
    vec2 dent=impressions(st,vec2(8.71)/size,max(2.89,lod));
    vec2 scratch=impressions(st,vec2(1.79+0.21*px)/size,max(lod,0.739));
    vec2 p=framePoint(fn);
    float t=lightPhase(),travel=boundedTravel(1.29,1.037);
    vec2 m=lampOrbit(0.617+0.137*u_seed.x,t,travel);
    vec2 n=lampOrbit(2.319+0.21*u_seed.y,-t,travel);
    float detail=sqrt(wfDensity());
    float sheen=u_p.z;
    vec2 q=turn(-0.41)*p;
    // The sheet curves into a low bowl. Trace broad cards and a
    // strip of direct light in the same reflected direction.
    vec2 arc=q-vec2(0.713,-1.537);
    float r=length(arc);
    float edge=r-1.717;
    vec2 radial=arc/max(0.001,r);
    // A continuous change in the surface normal keeps the reflected
    // light from spreading across an entire band of constant slope.
    vec2 bent=radial*(0.657*edge+0.117*edge*abs(edge));
    float flaw=brush(2.51*p+u_seed.xz);
    vec2 work=turn(-0.41)*(0.237*dent+(0.029+0.059*detail)*scratch);
    float rough=smoothstep(0.071,1.4,u_p.y);
    vec2 slope=bent+work*(0.79*u_p.y+0.039)+0.021*flaw;
    vec3 normal=normalize(vec3(slope,1.0));
    vec3 eye=normalize(vec3(-0.391*q,1.0));
    float patinated=exp2(0.919*(metal-patina)+0.317*(patina+1.1));
    vec3 bronze=gel(u_pal[1]),gold=gel(u_pal[2]),white=lampColour();
    vec3 amber=dye(bronze,gold,0.511);
    vec3 brass=mix(amber,gold,smoothstep(-1.619,-0.513,metal));
    vec3 L=studio(normal,eye,m,n,0.423+0.417*rough);
    float polished=0.317+0.67*min(1.29,patinated);
    vec3 glint=mix(gold,white,0.071)*(0.073+0.683*sheen)*polished*L.z;
    // A glancing reflection catches the high ridges of a hammer
    // strike. Keep the bare metal visible through the broad source.
    float crest=smoothstep(0.057,0.619,metal-patina);
    glint+=mix(gold,white,0.37)*crest*(0.097+0.719*sheen)*L.y;
    vec3 c=(amber*L.x+brass*L.y)*patinated;
    float aa=opticalPixel();
    float lip=edge-0.403+0.0017*flaw;
    float along=dot(radial,vec2(0.819,0.573));
    float lines=grainField(vec2(r,along*0.057),149.71);
    float hair=grainField(vec2(1.57*r,0.051*along),261.79);
    // Two fine concentric scores are pressed into the brass. The
    // lower face sits in the shadow of the spun return.
    float channel=min(abs(lip+0.083),abs(lip+0.101));
    float flute=penumbra(channel,0.0037);
    float roll=penumbra(lip+0.051,0.018)+0.43*penumbra(lip+0.063,0.031);
    float shadow=max(0.117,1.0-0.819*roll-0.773*flute);
    c*=shadow;glint*=shadow;
    float trim=penumbra(lip+0.088,0.0023)+penumbra(lip+0.106,0.0017);
    glint+=trim*gold*(0.039+0.191*sheen+L.y);
    float tilt=clamp(lip/0.047,-1.0,1.0);
    float rise=sqrt(max(0.0,1.0-tilt*tilt));
    vec3 turned=normalize(vec3(radial*(tilt+0.009*lines)+0.043*work,rise));
    vec3 gloss=studio(turned,eye,m,n,0.093);
    float rim=smoothstep(-0.047-aa,-0.047+aa,lip);
    float scuff=0.89+0.173*lines+0.139*(metal-patina);
    float fresnel=pow(1.0-clamp(dot(eye,turned),0.0,1.0),2.0);
    vec3 rail=gold*(gloss.x*0.61+gloss.y*1.67+0.037*fresnel)*scuff;
    vec3 flash=mix(gold,white,0.53)*gloss.z*scuff*(1.631+sheen);
    // A darker polished skirt turns down at the very edge.
    float skirt=smoothstep(0.037-aa,0.041+aa,lip);
    float burnish=0.023+0.419*bell((lip-0.061-0.013*n.x)*61.71);
    float bright=0.271+0.979*bell((along-0.337*m.y)*4.37);
    vec3 flange=amber*burnish*(0.47+bright)*(1.0+0.417*hair);
    c=mix(c,mix(rail,flange,skirt),rim);
    glint=mix(glint,flash*(1.0-skirt),rim);
    glint+=gold*(0.137+bright*0.53)*penumbra(lip-0.081,0.0027);
    float beyond=smoothstep(0.087-aa,0.087+aa,lip);
    vec3 surround=bronze*(0.011+0.031*bell((q.x+0.779+0.17*n.x)*4.831))*(0.831+0.261*flaw);
    return lanternExposure(mix(c,surround,beyond),glint*(1.0-beyond),fn,1.173);
  }
`;
