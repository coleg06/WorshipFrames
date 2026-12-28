// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Polished, slightly twisted stock photographed between two banks of
// strip lights. The source is a room reflected across the whole surface.
// A rounded shoulder catches the room a second time at grazing incidence.
export const MERCURY = RADIANCE + BOUNDED_LIGHT + glsl`
  float lampStrip(float d,float width,float radius){
    float lens=length(vec2(width,radius));
    return width/lens*bell(d/lens);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=boundedTravel(1.13,1.477);
    float tide=swingAt(u_seed.z+0.795,phase,travel);
    float drift=swingAt(2.317+u_seed.w,phase,travel);
    float under=swingAt(u_seed.y,2.0*phase,travel);
    float aspect=u_outputRes.x/u_outputRes.y;
    float lens=clamp(pow(aspect/1.777,0.427),0.537,2.19);
    vec2 p=(fn-0.5)*vec2(aspect/lens,1);
    mat2 cant=turn(-0.513+0.047*under);
    vec2 q=cant*p;
    float pitch=mix(0.793,0.239,u_complexity);
    float bend=0.071+0.219*u_p.x;
    float bow=3.138*q.y+0.853*q.x+0.37*tide;
    float fold=4.397*q.x-1.153*q.y+0.697*drift+u_seed.x;
    float fan=sin(bow)+0.187*sin(fold);
    float lane=(q.x+bend*fan+0.083*tide)/pitch+fract(u_seed.y);
    float slab=floor(lane);
    float x=fract(lane)-0.5;
    float seam=0.5-abs(x);
    float px=opticalPixel();
    vec2 gradient=vec2(1,0)+bend*(vec2(0.853,3.138)*cos(bow)+vec2(0.822,-0.216)*cos(fold));
    vec2 screen=transpose(cant)*gradient;
    float aa=px*length(screen/vec2(lens,1.0))/pitch;
    float twist=2.131*slab+u_seed.z;
    float lean=0.37*sin(twist);
    float curl=3.253*q.y+0.917*slab+0.791*drift;
    float spec=1.93*q.y+twist+0.437*under;
    float roll=1.317*x+0.223*sin(curl)+lean;
    float bevel=1.0-smoothstep(0.003,0.057,seam);
    // The sides roll away from the lens, without ever flipping the
    // normal behind the polished face at maximum twist.
    float turnOff=roll+0.613*sign(x)*bevel;
    float stop=clamp(turnOff,-0.791,0.791);
    float shoulder=tanh((turnOff-stop)/0.591);
    float tilt=stop+0.591*shoulder;
    vec2 axis=normalize(gradient);
    vec2 tangent=vec2(-axis.y,axis.x);
    float slope=0.457*cos(curl)+0.131*sin(spec)-0.067*q.y;
    vec3 n=normalize(vec3(sin(tilt)*axis+slope*tangent,cos(tilt)));
    vec3 reflected=reflect(normalize(vec3(0.29*q,-1.0)),n);
    // Integrate the lamps over the reflected angle subtended by a pixel.
    // Derive the fast section on the lip without crossing a blade joint.
    float u=clamp((seam-0.003)/0.054,0.0,1.0);
    float blur=aa*(2.63+136.2*u*(1.0-u))*(1.0-shoulder*shoulder)+px*2.17/min(lens,1.0);
    float aim=0.539*drift-0.273*tide+0.27;
    vec2 rail=turn(aim)*reflected.xy;
    // Inside the reflection cone the long wall of the studio fills
    // the front hemisphere. Match the blur to the reflected footprint,
    // especially at the sharply turning lip of each blade.
    // Include the point the ray leaves. The near wall of the room
    // shifts between adjacent fins even at the same incident angle.
    vec2 room=0.5+vec2(0.409,-0.513)*rail/(1.0+0.287*reflected.z);
    room+=vec2(0.119,-0.137)*q;
    float window=smoothstep(-0.137,0.317,reflected.z);
    float roughness=0.0831+0.0311*bell((rail.y-0.019)/0.49);
    float spread=0.191*blur+roughness+0.017*bevel;
    float plate=float(textureSize(u_material,0).y);
    float lod=log2(max(64.0,plate*spread));
    // A rough chrome finish spreads each point in the reflected set
    // over a lobe. Keep bright windows luminous without their frames.
    vec2 sweepRoom=vec2(0.039+0.031*bevel,0.007);
    vec3 studio=textureLod(u_material,room,lod).rgb*0.39;
    studio+=textureLod(u_material,room+sweepRoom,lod).rgb*0.305;
    studio+=textureLod(u_material,room-sweepRoom,lod).rgb*0.305;
    vec3 lift=textureLod(u_material,room,max(lod,7.13)).rgb;
    vec2 fringe=min(room,1.0-room);
    float fade=smoothstep(0.0,0.097,min(fringe.x,fringe.y));
    float glow=window*dot(mix(studio,lift,0.791),vec3(1,0,1))*fade;
    // The satin finish and the tiny variation of the rolled stock
    // follow the metal, rather than sliding with the image of the room.
    vec2 grainAxis=vec2(x*pitch,q.y);
    float brushWidth=aa*pitch;
    float satin=brush(vec2(157.9,5.71)*grainAxis+twist)*
        (1.0-smoothstep(0.217,0.817,brushWidth*157.9));
    float bowing=brush(vec2(13.17,3.77)*grainAxis+twist+u_seed.yz);
    float height=rail.y+0.143*rail.x+0.141*tide+0.017*bowing;
    float angle=rail.x-0.217*reflected.z+0.013*bowing+0.0047*satin;
    float face=smoothstep(-0.47,0.35,reflected.z);
    float wall=bell((angle+0.437)*2.91);
    float cut=smoothstep(-0.129-blur,0.069+blur,height-0.107);
    float sky=face*cut*(0.33+0.67*wall);
    float canopy=lampStrip(height-0.179,0.111,blur)*sky;
    float floorLight=lampStrip(height+0.41,0.197,blur)*(1.0-cut);
    float flag=0.271+0.729*smoothstep(0.083,0.293+blur,abs(angle+0.181));
    float longBox=lampStrip(angle+0.529,0.173,blur)*face;
    float pole=lampStrip(angle+0.617,0.039,blur)*face;
    float blade=lampStrip(height-0.133,0.049,blur)*face;
    float kick=lampStrip(angle-0.581,0.077,blur);
    float rim=lampStrip(angle-0.487,0.037,blur);
    float bounce=lampStrip(height+0.479,0.026,blur);
    vec3 cold=gel(u_pal[1]),warm=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 silver=mix(cold,vec3(1.0),0.237);
    vec3 gold=mix(warm,tip,0.073);
    float panel=bell((rail.y-0.29)*1.79);
    float sweep=0.21+0.79*panel;
    float corner=bell((rail.y-0.551)*8.7)*wall;
    float rib=lampStrip(angle+0.731,0.033,blur)*corner;
    float wash=longBox*(0.023+0.227*cut)*sweep;
    vec3 c=cold*(0.002+0.027*sky+0.013*floorLight);
    c+=silver*flag*(wash+0.215*canopy);
    c+=gold*(0.219*kick+0.009*(1.0-face)+0.056*floorLight)*(1.0-0.813*cut);
    float daylight=smoothstep(-0.013,0.061,studio.b-studio.r);
    vec3 sun=mix(tip,vec3(1.0,0.653,0.299),0.441);
    vec3 lamp=mix(sun,silver,daylight);
    c+=silver*0.173*rib;
    c+=lamp*glow*(0.151+0.417*flag);
    c+=mix(studio,lift,0.81)*window*(0.237+0.219*wall)*fade;
    c+=silver*lampStrip(height-0.149,0.023,blur)*glow;
    c*=1.0-0.719*lampStrip(height+0.037,0.093,blur);
    float glint=blade*flag*(0.027+0.37*wall)+pole*sweep*(0.021+0.837*cut*cut);
    float gilding=rim*(0.089+0.793*floorLight);
    float warmRake=bounce*bell((angle-0.353)*2.1);
    c+=mix(silver,vec3(1),0.73)*glint*0.917+tip*(gilding*1.017+warmRake*0.107);
    // A broad return at the rolled edge, interrupted by a moving
    // highlight on the bevel facing the key. At low resolution a
    // single soft glint spans the shoulder.
    float w=0.0049/pitch;
    float flash=0.117+0.891*bell((cos(curl+0.93*x)-0.17*tide)*2.17);
    float inset=max(0.027,1.37*aa);
    float strip=lampStrip(seam-inset,0.671*w,1.231*aa);
    float foil=lampStrip(seam-inset,w*2.97,1.31*aa);
    float dark=lampStrip(seam-0.061,0.011,1.53*aa);
    c*=1.0-0.27*dark;
    float edge=flash*strip*smoothstep(-0.19,0.27,x);
    c+=mix(tip,silver,0.27)*(edge*0.513+0.219*foil*flash);
    float polish=brush(vec2(x*pitch*313.0,19.1*q.y)+twist);
    c*=1.0+0.263*polish*(1.0-smoothstep(0.181,0.543,aa*pitch*313.0));
    c*=exp2(0.13*satin+0.103*bowing)*(0.151+1.23*u_p.y);
    float border=smoothstep(0.139,0.61,length((fn-0.5)*vec2(1.03,1.731)));
    c*=0.513+0.817*border;
    float hot=max(max(glint,gilding),max(edge,0.617*glow*border));
    float headroom=0.133+0.313*smoothstep(0.349,0.817,hot);
    float y=max(0.327*peak3(c),luma709(c))/headroom;
    float open=smoothstep(0.171*aa,0.0027+1.381*aa,seam);
    return 0.247*u_pal[0]+c*open*inversesqrt(1.0+y*y);
  }
`;
