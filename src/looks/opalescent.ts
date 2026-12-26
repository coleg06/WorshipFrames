// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';
import { LEADING } from './leading.js';

// Cut the flowing pieces in world space. Each one is taken from a
// different part of a full sheet of streaky glass, with its own grain
// direction. No part of the solder or glass moves with the light.
export const TIFFANY = RADIANCE + FILM_PIXEL + MOVING_AIR + WINDOW_DYES + LEADING + glsl`
  float arcHeight(float x) {
    return u_p.y*(0.123*sin(4.17*x+0.31)+0.069*sin(7.91*x+1.31)+0.027*sin(12.1*x));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=u_theta*max(1.0,u_osc);
    vec2 q=turn(-0.291)*p;
    float h=u_p.z/(3.07+1.69*u_complexity+1.31*u_p.w);
    float y=(q.y-arcHeight(q.x))/h;
    float row=floor(y);
    float shift=fract(0.381*row+0.171*u_seed.z+0.069*sin(3.91*row));
    float pitch=(0.823-0.291*u_p.w+0.143*sin(row*2.83))*u_p.z;
    float strand=fract(y);
    float rift=strand-0.5;
    // Break the joints like the ends of bent strips of glass. Each
    // crosscut meets a face of the long ribbon, never its pointed tip.
    float stagger=0.391*sign(rift)+0.093*sin(0.97*row);
    float x=q.x/pitch+shift+stagger;
    float bend=0.147+0.0231*cos(3.71*row);
    float sweep=TAU*(x+0.167*sign(rift)+0.137*row);
    float bow=0.253+bend*cos(sweep);
    float petal=abs(rift)-bow;
    float endOffset=0.431*step(0.0,petal);
    x+=endOffset;
    float cut=fract(x);
    float band=min(strand,1.0-strand)*h;
    float crosscut=min(cut,1.0-cut)*pitch;
    float spine=abs(rift)*h;
    float leaf=abs(petal)*h;
    // Convert the distance to a bent edge back to film units. Derive
    // the slope from continuous coordinates to keep lead thickness
    // uniform at the join between cells.
    vec2 axis=turn(0.291)*vec2(1,0);
    float slope=u_p.y*(0.123*4.17*cos(4.17*q.x+0.31)
      +0.069*7.91*cos(7.91*q.x+1.31)+0.027*12.1*cos(12.1*q.x));
    vec2 dy=turn(0.291)*vec2(-slope,1.0);
    vec2 curve=sign(rift)*dy+axis*(bend*TAU*sin(sweep)*h/pitch);
    float dyLength=max(0.01,length(dy)),curveLength=max(0.01,length(curve));
    float d=min(band,spine)/dyLength;
    vec2 across=dy/dyLength*(band<spine?-sign(rift):sign(rift));
    if(leaf/curveLength<d) {
      across=sign(petal)*curve/curveLength;
      d=leaf/curveLength;
    }
    if(crosscut<d) {
      across=sign(0.5-cut)*axis;
      d=crosscut;
    }
    vec2 index=vec2(floor(x),row);
    float piece=step(0.0,rift)+2.0*step(0.0,petal);
    vec2 seed=hash22(index+u_seed.xw+vec2(4.97,1.73)*piece);
    float mid=(index.x+0.5-shift-stagger-endOffset)*pitch;
    vec2 offset=q-vec2(mid,(row+0.5)*h+arcHeight(mid));
    float rake=atan((arcHeight(mid+0.217)-arcHeight(mid-0.217))/0.434);
    vec2 sheet=turn(0.397-rake+0.783*(seed.x-0.5))*offset;
    // Bound the furthest tip of the cut before selecting its origin
    // on the sheet. Sampling through a fold would crease the grain.
    float stock=length(vec2(0.5*pitch,0.5*h+0.438*u_p.y));
    float fit=0.431/stock;
    vec2 coord=0.5+(seed-0.5)*0.123+fit*sheet*vec2(0.563,-1.0);
    float lod=log2(max(1.0,941.0*fit*filmPixel()));
    vec3 sampleColor=textureLod(u_material,coord,lod).rgb;
    vec3 pale=textureLod(u_material,coord,lod+2.93).rgb;
    vec3 warm=gel(u_pal[2]),cool=gel(u_pal[1]),gold=gel(u_pal[3]);
    float dyeIndex=fract(seed.y+0.471*u_p.w);
    float honey=smoothstep(0.833,0.99,dyeIndex);
    vec3 pigment=mix(cool,warm,smoothstep(0.439,0.911,dyeIndex));
    pigment=mix(pigment,gold,honey);
    float depth=luma709(sampleColor);
    float opacity=0.77+0.71*seed.x;
    vec3 pearl=stainedGlass(sampleColor);
    vec3 tint=mix(pearl,pigment*depth*3.83,0.817);
    tint+=min(sampleColor.r,min(sampleColor.g,sampleColor.b))*vec3(0.573,0.517,0.447);
    float cloud=carry(p*vec2(1.77,2.39)+u_seed.xw,vec2(1.31,-0.61),0.317);
    float light=p.x-0.51*p.y-0.67*sin(t+0.937)-0.083*sin(u_theta-0.79);
    float soleil=bell(light*3.47)+0.417*bell((light+1.013)*7.1);
    float key=(0.351+1.77*soleil)*exp2(1.41*cloud);
    float relief=depth-luma709(pale);
    float spark=bell(6.19*(0.513*sin(t+seed.y*TAU)+relief*2.37+offset.x));
    vec3 opal=mix(pigment,gold,0.417);
    vec3 c=tint*key*opacity;
    c+=opal*max(0.0,relief)*spark*key*0.971;
    vec3 sun=normalize(vec3(0.81*cos(t+0.697),sin(t),0.83));
    c=joint(c,q,d,across,0.00291+0.00031*brush(q*93.0),sun,key);
    c+=mix(cool,warm,0.31)*0.0063*key+u_pal[0]*0.211;
    c*=u_p.x;
    float side=smoothstep(0.137,0.497,abs(fn.x-0.5));
    float knee=0.157+0.39*side+0.41*smoothstep(0.641,1.0,fn.y);
    return c/(1.0+luma709(c)/knee);
  }
`;
