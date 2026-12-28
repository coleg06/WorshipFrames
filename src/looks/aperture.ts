// SPDX-License-Identifier: Apache-2.0
import { GUSTS } from './location.js';
import { glsl } from './shared.js';

// Out-of-focus points stay anchored to the world. A marginal ray
// can see only the intersection of the pupil and the barrel, giving
// highlights away from the optical axis their characteristic shape.
const APERTURE = GUSTS + glsl`
  vec3 pupil(vec2 p,vec2 centre,float size,float softness,float rim,float aa) {
    vec2 d=(p-centre)/size;
    if(dot(d,d)>7.0)return vec3(0);
    float f=length(centre);
    vec2 axis=centre/max(0.001,f);
    vec2 lateral=vec2(axis.y,-axis.x);
    vec2 q=vec2(dot(axis,d),dot(lateral,d));
    float angle=atan(q.y,q.x+0.00001);
    float blades=1.0-0.29*(1.0-cos(0.69813*(fract(angle/0.69813+0.5)-0.5)));
    float distance=length(vec2(abs(q.x)+0.33*f,q.y))/blades;
    float blur=softness+0.733*aa/size;
    float body=1.0-smoothstep(1.0-blur,1.0+blur,distance);
    float edge=bell((distance-0.89)/(0.081+blur))*rim;
    float glass=0.023*(0.617+rim)*exp(-0.77*dot(q,q));
    vec3 fringe=vec3(1.0,0.987,0.971)+vec3(0.047,0.006,-0.037)*q.x;
    float falloff=1.0-smoothstep(2.1,2.6,length(d));
    return (fringe*(0.743+edge*0.289)*body+glass)*falloff;
  }
`;

export const CANOPY_BOKEH_SOURCE = APERTURE + glsl`
  // Points of transmitted sunlight move with the canopy above.
  vec3 scatterPoints(vec2 p,float aa,float z,float k,vec3 hue,float size,
                     float edge,float motion,float blink) {
    float phase=TAU*cycle();
    float pitch=(0.171+0.169*z);
    vec2 cell=p/pitch+u_seed.xw+k*2.731;
    vec2 id=floor(cell)+u_seed.zy;
    vec2 h=hash22(id+vec2(k*5.731,17.73));
    vec2 j=hash22(id.yx+7.47*k);
    // Complexity controls the density of the out-of-focus lamps.
    float density=smoothstep(0.491,0.669,h.x+0.617*u_complexity);
    if(density<=0.0)return vec3(0.0);
    vec2 offset=(j-0.5)*0.361;
    float t=phase+TAU*h.x+u_seed.z;
    vec2 wind=vec2(sin(t),cos(t*2.0+k))+0.31*sin(3.0*t+j.x);
    float rest=TAU*h.x+u_seed.z;
    vec2 initial=vec2(sin(rest),cos(rest*2.0+k))+0.31*sin(3.0*rest+j.x);
    wind+=gustChange()*(wind-initial);
    offset+=wind*(0.047*motion);
    vec2 centre=p-(fract(cell)-0.5-offset)*pitch;
    float r=size*pitch*(0.049+0.081*h.y);
    float soft=0.069+0.273*j.y*j.y;
    float incidence=0.561+0.321*sin(phase*3.0+17.3*j.x+1.87*cos(t))+0.119*sin(7.0*t);
    float sun=0.561+0.321*sin(17.3*j.x+1.87*cos(rest))+0.119*sin(7.0*rest);
    incidence=windBend(incidence,sun,min(0.0,gustChange()));
    float intensity=pow(incidence*incidence+0.001,blink);
    vec3 image=pupil(p,centre,r,soft,edge,aa);
    float fade=1.0-smoothstep(0.411,0.497,max(abs(fract(cell.x)-0.5),abs(fract(cell.y)-0.5)));
    return image*hue*intensity*fade*density*exp2(3.91*(j.y-0.731));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=coverage(aspect)*1.006;
    vec2 margin=0.5*vec2(aspect/gate,1.0)/zoom;
    vec2 q=filmGate(fn,zoom,clamp(vec2(0.389,0.323),margin,1.0-margin));
    vec2 p=metres(q-0.5);
    float aa=filmPixel()/zoom;
    float t=TAU*cycle();
    vec3 plate=landscapeAt(q,941.0*aa);
    float sun=spot((q-vec2(0.901,0.079))*vec2(2.91,2.39));
    float foliage=smoothstep(0.002,0.047,plate.g-plate.b);
    // Only openings in the canopy can transmit a defocused source.
    // A dark occluder can be bark as well as the reverse of a leaf.
    float openingMask=smoothstep(0.019,0.213,luma709(plate));
    float foreground=(1.0-smoothstep(0.319,0.547,q.x))*max(foliage,1.0-openingMask);
    float flash=smoothstep(0.087,0.413,plate.g);
    // Moving gaps high in the canopy sweep the nearby leaves with
    // sunlight. Veins and insect damage stay fixed as the light moves.
    vec2 bough=p*vec2(3.73,6.71)+u_seed.zw;
    float breeze=windAt(bough+0.39*gustOrbit(t,0.0),1.27);
    float rustle=windAt(bough*1.97+0.471*breeze-0.291*gustOrbit(3.0*t,0.0),2.46);
    float opening=smoothstep(-0.413,0.63,breeze+0.43*rustle);
    float skim=smoothstep(0.067,0.781,0.639*rustle+0.539*breeze+0.91*flash);
    vec3 green=mix(vec3(0.523,0.881,0.289),gel(u_pal[1]),0.177);
    vec3 sky=mix(vec3(0.811,0.913,1.0),gel(u_pal[2]),0.123);
    vec3 gold=mix(vec3(1.0,0.741,0.273),gel(u_pal[3]),0.143);
    float transmission=0.27+0.716*opening+0.281*skim;
    vec3 c=skylight(plate,0.147)*vec3(0.736,0.897,0.94);
    c*=0.579+0.611*u_p.y*transmission;
    c*=1.0+flash*(0.379*rustle-0.317);
    c+=green*foliage*skim*0.057*u_p.y;
    c+=sky*(0.014*sun+0.0031)*(0.671+0.721*opening);
    vec3 sources=vec3(0.0);
    for(int i=0;i<5;i++){
      float k=float(i);
      vec3 hue=i==2 ? vec3(0.913,0.971,0.439) : mix(green,gold,k/4.0);
      sources+=scatterPoints(p,aa,k/4.0,k,hue,u_p.x,u_p.z,1.0,0.649);
    }
    float gap=openingMask*(0.249+0.847*sun);
    c+=sources*(1.0-foreground)*gap*0.51*u_p.y;
    vec3 halo=vec3(0.829,0.867,0.687)*sun*opening;
    c+=halo*(0.031+0.109*flash)*u_p.y;
    // Opaque leaves remain detailed while the sky is allowed to bloom.
    float centre=1.0-smoothstep(0.217,0.51,length(fn-0.5));
    float exposure=0.789-0.249*centre;
    return c*exposure;
  }
`;

// Candle-coloured, defocused tree lights against velvet. Firelight
// comes from just below the far end of the mantel. The same gust
// catches the hearth, the berries, and the nap of the ribbon.
export const HEARTHSIDE = APERTURE + glsl`
  // Two strands attached to the upper garland. Depth sets the
  // circle of confusion. The bulbs overlap at the bend of the wire.
  const vec3 sockets[10]=vec3[10](
    vec3(0.574,0.011,0.34),vec3(0.607,0.057,0.34),
    vec3(0.626,0.123,0.34),vec3(0.667,0.179,0.34),
    vec3(0.696,0.193,0.34),vec3(0.754,0.172,0.34),
    vec3(0.681,0.027,0.81),vec3(0.693,0.074,0.81),
    vec3(0.735,0.109,0.81),vec3(0.842,0.056,0.81));
  vec3 garland(vec2 p,vec3 hue,vec3 hot,float t,float aa) {
    vec3 lights=vec3(0.0);
    for(int i=0;i<10;i++){
      vec3 bulb=sockets[i];
      vec2 centre=metres(bulb.xy-0.5);
      vec2 h=hash22(vec2(float(i),3.713)+u_seed.zw);
      float r=(0.027+0.011*bulb.z+0.003*h.y)*u_p.x;
      float phase=t*float(2+i%3)+h.x*TAU;
      float flicker=sin(phase+0.861*sin(t+7.91*h.y));
      float first=sin(h.x*TAU+0.861*sin(7.91*h.y));
      flicker=windBend(flicker,first,min(0.0,gustChange()));
      float lamp=exp2(0.497*flicker+1.91*(h.y-0.67));
      // Light interleaved sections of the string. Use the wiring order,
      // not a random threshold that can switch every bulb on by halfway.
      float circuit=fract(0.7*float(i)+0.057);
      float lit=smoothstep(-0.111,0.111,0.33+0.747*u_complexity-circuit);
      float soft=0.391-0.217*bulb.z;
      vec3 disc=pupil(p,centre,r,soft,0.193,aa);
      lights+=mix(hue,hot,h.x)*disc*lamp*lit;
    }
    return lights;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect)*1.013;
    vec2 edge=0.5*vec2(aspect/gate,1.0)/aperture;
    float axis=mix(0.466,0.289,smoothstep(1.89,4.21,aspect));
    vec2 q=filmGate(fn,aperture,clamp(vec2(0.309,axis),edge,1.0-edge));
    float aa=filmPixel()/aperture;
    vec2 p=metres(q-0.5);
    float t=TAU*cycle();
    vec3 plate=landscapeAt(q,941.0*aa);
    float red=smoothstep(0.001,0.137,plate.r-2.47*plate.g);
    float glare=smoothstep(0.021,0.447,plate.g);
    float central=1.0-smoothstep(0.169,0.457,length(fn-0.5));
    float high=max(0.0,u_speed-1.39);
    float duration=u_loopSec*(min(u_speed,1.39)+1.31*high/(1.31+high));
    float fire=(TAU*u_phase)*max(1.0,floor(0.471*duration+0.5));
    float fan=(TAU*u_phase)*max(2.0,floor(1.131*duration+0.5));
    float draft=sin(2.0*t+u_seed.y)+0.39*sin(3.0*t+u_seed.x);
    float rest=sin(u_seed.y)+0.39*sin(u_seed.x);
    draft=windBend(draft,rest,gustChange());
    float flame=0.791*sin(fire+u_seed.w+draft)+0.473*sin(fan+0.53*draft);
    float initial=0.791*sin(u_seed.w+rest)+0.473*sin(0.53*rest);
    float change=gustChange();
    flame=windBend(flame,initial,min(0.0,change)+0.63*max(0.0,change));
    float spark=windAt(p*vec2(3.73,2.71)+0.741*gustOrbit(fire,0.0),3.61);
    float flicker=0.163+4.173*u_p.z;
    float warm=exp2(flicker*(0.276*flame+0.143*draft+0.231*spark));
    float flare=smoothstep(0.673,0.961,q.x)*smoothstep(0.321,0.789,q.y);
    float firebox=spot((q-vec2(1.043,0.911))*vec2(7.71,4.93));
    float amber=smoothstep(0.721,0.979,q.x)*bell((q.y-0.13)*7.11);
    vec3 gold=mix(vec3(1.0,0.237,0.021),gel(u_pal[3]),0.039);
    vec3 pearl=mix(vec3(1.0,0.319,0.047),gel(u_pal[3]),0.027);
    vec3 velvet=mix(vec3(0.659,0.029,0.054),gel(u_pal[1]),0.249);
    vec3 c=skylight(plate,0.219);
    float nap=smoothstep(0.0,0.39,q.y+0.17*p.x);
    float berries=smoothstep(0.004,0.121,plate.r)*(1.0-smoothstep(0.213,0.591,q.x));
    c*=0.793+0.493*(warm-0.397)*(0.371+berries*0.431+flare*0.679);
    c*=1.0-0.249*central;
    c*=1.0+(u_p.w-0.889)*red;
    c+=velvet*nap*red*0.129*u_p.w*warm;
    c+=gold*(glare*0.079+0.029*berries)*(0.273+warm)*u_p.w;
    float twinkle=windAt(p*vec2(11.31,7.23),3.11);
    c+=pearl*amber*glare*(0.247+0.171*twinkle)*u_p.y;
    // The bright lamps bloom onto velvet and into the lens even
    // when the garland itself lies outside a portrait crop.
    vec3 bloom=textureLod(u_material,q,log2(19.91*u_p.x)).rgb;
    c+=gold*bloom.r*(0.031+0.27*amber)*u_p.y*warm;
    // In narrow crops most of the string is outside the frame.
    // Its light also picks out raised fibres and glossy berry skins.
    float facets=max(0.0,plate.r-bloom.r);
    float glints=facets*berries*(0.139+0.673*u_complexity);
    c+=pearl*(glare*berries*0.197+glints*0.31)*warm;
    // Wide screens see the light from the fire but may crop out the
    // bottom of the grate. Keep the luminous edge in the composition.
    float glow=spot((fn-vec2(1.037,0.031))*vec2(7.3,4.07));
    float crop=max(1.0-smoothstep(0.791,1.627,aspect),smoothstep(1.9,3.431,aspect));
    vec2 seat=vec2((fn.x-1.041)*aspect,fn.y+0.013);
    float air=windStream(seat*vec2(9.311,5.01)+u_seed.xy,vec2(-0.471,6.09),cycle());
    float flutter=exp2(flicker*(0.617*air+0.39*spark+0.273*flame));
    c+=gold*glow*(0.179*crop+0.051*warm)*flutter;
    c+=gold*firebox*(0.039+0.283*glare)*warm*flutter;
    c+=gold*(0.023+0.053*flare)*warm*exp(-2.316*length(seat));
    if(q.y<0.38 && q.x>0.469) {
      c+=garland(p,gold,pearl,t,aa)*u_p.y*0.211;
    }
    c+=velvet*0.007*(0.731+u_p.w);
    return c*(0.857-0.147*central);
  }
`;
