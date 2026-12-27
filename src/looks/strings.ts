// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION } from './light-motion.js';

// Three banks of luminous optical fibres in a black room. A shallow-focus
// lens sees the whole band at a distance and the individual filaments
// along the near edge. Preserve the light integral through a twist.
export const LIGHT_STRINGS = RADIANCE + LIGHT_MOTION + glsl`
  float streak(float y,float width,float radius){
    float lens=length(vec2(width,radius));
    return width/lens*bell(y/lens);
  }
  float filamentArray(float cell,float pitch,float wire,float blur){
    float sigma=length(vec2(wire,blur));
    float d=fract(cell+0.5)-0.5;
    float nearWire=streak(d*pitch,wire,blur);
    float area=min(1.0,1.77245*wire/pitch);
    return mix(nearWire,area,smoothstep(0.211,0.553,sigma/pitch));
  }
  // Mix complete pulses. Applying a sharp exponent to a blend of
  // phases would extinguish the cores between turns at slower speeds.
  float tracer(float start,float power,vec2 shift,float blend){
    vec2 band=0.5+0.5*sin(start-shift);
    vec2 pair=pow(max(vec2(0),band),vec2(power));
    return mix(pair.x,pair.y,blend);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=min(1.17,lightTravel(1.071));
    // Two offset cohorts. Each resets where its weight and slope are
    // zero. At one turn they coincide. Short loops travel only a short
    // segment with no reversal. Frame zero always sees the first cohort.
    float unit=phase/TAU;
    vec2 age=fract(unit+vec2(0.5,0.0))-0.5;
    float blend=0.5-0.5*cos(phase);
    vec2 shift=age*TAU*travel;
    shift.y+=0.5*TAU*smoothstep(0.17,0.81,travel);
    float aspect=u_outputRes.x/u_outputRes.y;
    float lens=clamp(pow(aspect/1.777,0.457),0.521,2.117);
    vec2 p=(fn-0.5)*vec2(aspect/lens,1);
    float pixel=opticalPixel();
    float x=p.x,drop=0.151+0.329*u_p.x;
    vec3 primary=gel(u_pal[1]),accent=gel(u_pal[2]),tip=gel(u_pal[3]);
    vec3 ambient=primary*0.009;
    float intensity=0.193+1.273*u_p.y;
    vec3 colour=vec3(0);
    for (int i=0;i<3;i++) {
      float k=float(i);
      float layer=k-1.0;
      float lead=0.47*u_seed.x+2.19*k;
      float offset=swingAt(lead,phase,travel);
      float flex=swingAt(1.93-1.17*k+u_seed.y,phase,travel);
      float lilt=swingAt(2.73*k+u_seed.z,2.0*phase,travel);
      float reach=2.931-0.33*layer;
      float arc=reach*x+0.513*offset+0.437*layer+0.229*flex;
      float turnRate=2.83+0.371*layer;
      float roll=x*turnRate+1.791*k+0.971*flex+0.171*lilt;
      float tension=5.437*x+1.91*layer+0.497*lilt;
      float centre=drop*(0.837*sin(arc)+0.191*cos(tension))+0.083*layer-0.133;
      float slope=drop*(0.837*reach*cos(arc)-1.039*sin(tension));
      float radius=0.197+0.071*cos(2.131*x+layer+0.391*offset);
      float span=radius*(0.673+0.31*cos(roll));
      float dy=p.y-centre;
      float side=dy/span;
      // The longitudinal glow crosses an edge-on twist smoothly.
      // No extrapolation of the end fibres across the rest of the lens.
      float u=clamp(side,-1.0,1.0);
      float dz=radius*u*sin(roll)+0.227*layer+0.167*sin(arc+2.091*k);
      float blur=0.021*dz*dz+0.00031;
      float tangent=slope-u*(0.31*radius*turnRate*sin(roll)+0.1513*sin(2.131*x+layer+0.391*offset)*(0.673+0.31*cos(roll)));
      float spread=span;
      float distance=abs(dy)-spread;
      float n=12.37+15.1*u_complexity+2.71*k;
      float g=8.937*u+2.171*x+0.37*flex;
      float h=13.13*u+1.49*x-0.79*offset;
      float bend=0.337*sin(g)+0.137*cos(h);
      // Local pitch contracts where fibres bunch up. Resolve against
      // the actual spacing, including the modulation of the strand.
      float density=0.5*n+3.01177*cos(g)-1.79881*sin(h);
      float pitch=spread/density;
      tangent-=pitch*(0.731627*cos(g)-0.20413*sin(h));
      float growth=length(vec2(1.0,tangent/lens));
      float filterSize=growth*length(vec2(0.951*pixel,blur));
      float face=1.0-smoothstep(-filterSize,filterSize,distance);
      float wire=(0.000631+0.000297*cos(3.73*u+lead))*growth;
      float lane=0.5*u*n+0.371*k+bend;
      float filaments=filamentArray(lane,pitch,wire,filterSize);
      float coherence=smoothstep(2.31,4.51,pitch/filterSize);
      float id=floor(lane+0.5);
      vec2 key=hash22(vec2(id+0.213*u_seed.y,k+u_seed.w));
      float front=2.271*x+0.89*k+0.179*offset+0.217;
      float point=front+0.717*(key.x-0.5)+0.179*u;
      float light=0.059+0.713*tracer(front*2.37,7.0,shift,blend);
      float flare=tracer(point*2.37,519.0,shift,blend)*pow(key.y,1.497);
      float glow=0.107+2.53*light;
      vec3 spectral=mix(primary,accent,smoothstep(-1.173,1.09,layer+0.231*u));
      vec3 lamp=mix(spectral,tip,0.27+0.71*light);
      float depth=1.0/(1.0+4.9*dz*dz);
      float halo=streak(max(0.0,distance),0.041,filterSize);
      float medium=streak(dy,0.069,spread+filterSize);
      float edge=streak(distance,0.0011*growth,filterSize);
      float variation=mix(0.491,0.041+key.x*key.x*1.479,coherence);
      float beam=filaments*face*variation;
      float sharp=filaments*face*coherence*flare;
      float scatter=light*(0.073*halo+0.371*medium);
      ambient+=mix(primary,accent,0.5*k)*0.051*glow*streak(dy,0.291,spread+pixel);
      vec3 bundle=spectral*(0.0021*face+0.217*scatter);
      bundle+=lamp*(1.031*beam+0.029*edge)*glow;
      // The projected point travels along the centre of a fibre.
      // Its halo widens as it falls out of the focal plane.
      float alongLane=abs(lane-id)*pitch;
      float flareR=length(vec2(0.00271,blur));
      float core=streak(alongLane,0.00197,filterSize);
      float sparkFalloff=1.0-smoothstep(0.259,0.5,abs(lane-id));
      float pointSpread=bell(alongLane/(flareR+0.001))*sparkFalloff;
      float glint=coherence*flare*face*sparkFalloff;
      bundle+=tip*(sharp*3.17+glint*(2.771*core+0.413*pointSpread));
      colour*=1.0-0.297*min(1.0,beam);
      colour+=bundle*(0.63+0.37*depth);
    }
    vec3 c=u_pal[0]+intensity*(colour+0.417*ambient);
    float highlight=smoothstep(0.133,1.773,peak3(colour));
    float white=0.133+0.657*highlight;
    float level=max(0.283*peak3(c),luma709(c));
    return c*inversesqrt(1.0+level*level/(white*white));
  }
`;
