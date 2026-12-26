// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// All studies share mouth-blown glass, recessed lead cames and moving
// illumination. Geometry is built in frame heights so circles stay circular.
export const TRACERY = RADIANCE + glsl`
  float sgTime(){return u_theta*max(u_osc,u_wind);}
  vec2 sgWind(){return orbit(sgTime())*min(1.2,u_R);}
  float sgPx(){return 0.84/u_resolution.y;}
  float sgEdge(float d,float width){
    float aa=sgPx();
    return 1.0-smoothstep(width-aa,width+aa,abs(d));
  }
  float sgArch(vec2 p,float r,float point){
    // Two arcs meet on the centreline, tangent to the side jambs.
    return length(vec2(abs(p.x)+r*point,max(0.0,p.y)))-r*(1.0+point);
  }
  vec3 sgTint(float tile){
    float h=fract(tile*0.618034+u_seed.z*0.27);
    vec3 cold=gel(u_pal[1]),warm=gel(u_pal[2]);
    vec3 c=dye(cold,warm,smoothstep(0.22,0.79,h));
    return mix(c,gel(u_pal[3]),0.94*smoothstep(0.78,0.98,h));
  }
  vec3 sgGlass(vec2 p,float seam,float width,float tile,float roughness){
    float t=sgTime();
    vec2 q=p+u_seed.xy;
    float gas=brush(q*34.0)+0.44*brush(q*96.0);
    float stria=brush(vec2(q.x*123.0+gas*1.3,q.y*32.0));
    float ripple=gas*0.56+stria*0.34;
    float beam=sin(p.x*5.8+2.5*p.y+t+1.1*sin(p.y*5.1+u_seed.x));
    float hot=bell(3.6*(beam+0.21*ripple));
    float variation=0.12+0.82*roughness;
    float focus=exp2(clamp(variation*ripple*1.83,-2.2,1.7));
    float beamX=p.x+0.76*p.y-0.36*sin(t+u_seed.z);
    float spill=bell((beamX-0.14)*3.45)+0.46*bell((beamX+0.82)*4.3);
    float backlight=0.42+1.92*spill+0.31*hot;
    float flux=(0.109+0.204*hot+0.072*beam*beam)*focus*backlight;
    flux*=0.38+0.84*fract(tile*0.41421+0.2);
    float aa=sgPx();
    float lead=sgEdge(seam,width);
    float bevel=bell((abs(seam)-width-0.002)/(0.0018+aa));
    float bevelGain=0.0021/(0.0015+aa);
    float glint=bell((p.y+0.2*p.x-0.29*sin(t+tile))*15.0);
    vec3 tint=sgTint(tile);
    vec3 glass=tint*flux+u_pal[0]*0.38;
    glass+=mix(tint,u_pal[3],0.43)*bevel*bevelGain*(0.11+glint*1.17);
    glass+=u_pal[3]*(0.04*spill+0.12*hot)*spill;
    glass*=0.37+0.63*smoothstep(width,width+0.012,abs(seam));
    vec3 metal=u_pal[0]*0.42+u_pal[3]*(0.006+0.025*glint)*bevelGain;
    return mix(glass,metal,lead);
  }
  vec3 sgAir(vec2 p) {
    vec2 q=p*vec2(2.6,4.1)+u_seed.yw+sgWind()*0.45;
    float cloud=billow(q);
    return u_pal[0]+mix(gel(u_pal[1]),gel(u_pal[2]),0.34+0.42*cloud)*0.023*exp2(2.2*cloud);
  }
  vec3 sgDust(vec2 p,float light){
    float t=sgTime();
    vec2 q=(p+0.038*orbit(t))*vec2(18,21)+u_seed.yw;
    vec2 cell=floor(q),h=hash22(cell);
    vec2 d=fract(q)-0.17-h*0.66;
    float aa=sgPx()*20.0;
    float glint=spot(d/(0.024+aa))*0.039/(aa+0.036);
    return u_pal[3]*light*glint*pow(hash12(cell+7.5),3.0)*(0.58+0.42*sin(t+h.y*TAU));
  }
  vec3 sgDiamonds(vec2 p,float scale,float seed,float width){
    vec2 grid=turn(PI*0.25)*p*scale;
    vec2 f=fract(grid)-0.5;
    float frame=(0.5-max(abs(f.x),abs(f.y)))/scale;
    float jewel=length(f)-0.294;
    float d=min(frame,abs(jewel)/scale);
    vec2 index=floor(grid);
    float tile=seed+hash12(index+u_seed.zw)*29.0+step(jewel,0.0)*3.31;
    return sgGlass(p,d,width,tile,0.69);
  }
`;
