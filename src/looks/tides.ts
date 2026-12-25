// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Integrate a Gaussian over a row of fibres. When the projected distance
// between points drops below a pixel, converge to coverage rather than moiré.
export const FILAMENT_TIDE = RADIANCE + glsl`
  float fibre(float x,float radius,float footprint){
    float w=sqrt(radius*radius+footprint*footprint*0.18);
    float d=fract(x+0.5)-0.5;
    float centre=bell(d/w)+bell((1.0-abs(d))/w);
    return mix(centre*radius/w,1.77245*radius,smoothstep(0.24,0.64,w));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float spread=0.85+0.5*u_complexity;
    float offset=(fract(u_seed.x)-0.5)*0.18;
    float slant=0.105+0.08*sin(u_seed.y);
    vec2 swell=reach()*orbit(t);
    vec2 q=turn(slant)*p;
    vec3 body=gel(u_pal[1]), key=gel(u_pal[2]);
    vec3 c=u_pal[0]*0.76+body*(0.014+0.036*spot((q-vec2(-0.35,0.34))*vec2(1.45,4.0)));
    float fog=0.5+0.5*billow(q*vec2(2.7,5.0)+u_seed.xy+0.37*swell);
    c+=key*(0.035*fog)*bell((q.y-0.14)*4.0);
    for(int layer=0;layer<3;layer++){
      float k=float(layer);
      vec2 v=q+vec2(0.23*k,0.11*k);
      float wave=brush(v*vec2(1.78,1.6)+u_seed.zw+0.21*swell);
      float ripple=brush(v*vec2(3.54,3.28)+u_seed.yx-0.38*swell.yx);
      float height=0.13*sin(3.1*v.x+1.4*k-t+offset)+0.068*sin(5.8*v.x-1.25*k+t);
      float y=q.y-0.26+k*0.213-offset+u_p.x*(height+0.155*wave+0.058*ripple);
      // Perspective pulls distant rows together. The transverse displacement
      // depends on depth so neighbouring lines slide around each other.
      float depth=0.5-0.5*tanh(4.4*y);
      float x=q.x+0.10*wave+0.15*depth*sin(2.7*q.x+t+0.4*sin(2.0*t));
      float spacing=spread*u_p.y;
      vec2 grid=vec2(x*(0.9+0.22*depth),0.43*depth+0.51*y*-1.0)*spacing;
      grid.x-=drift()*4.0;
      grid.y+=drift()*(2.0+k);
      float focus=abs(y+0.055+0.085*sin(2.17*q.x-t)+0.025*k);
      float defocus=u_p.z*(0.032+1.95*focus+0.045*abs(k-1.0));
      vec2 fw=fwidth(grid)*(1.0+1.35*u_cameraSafe)+defocus;
      float dots=fibre(grid.x,0.175,fw.x), line=fibre(grid.y,0.092,fw.y);
      float weave=line*(0.26+0.94*dots);
      float ridge=bell((y+0.035)/0.092);
      float veil=bell(y/0.171);
      float glint=0.42+0.58*pow(0.5+0.5*cos(11.0*x+6.3*depth-2.0*t+2.5*wave+1.8*k),2.0);
      float lighting=(0.33+0.53*k)*glint*(0.26*veil+0.74*ridge);
      vec3 tint=mix(body,key,0.33+0.29*k);
      tint=mix(tint,u_pal[3],0.51*ridge*glint);
      c*=1.0-0.48*veil;
      c+=tint*u_p.w*(weave*lighting*1.75+0.039*lighting+0.009*veil);
    }
    return c*(0.49+0.39*diffuseKey(fn));
  }
`;

// Two different turbulent motions shape the front and back of each ink
// bank. Store density, eddy displacement and transmission for full-resolution
// lighting. The field is shared by every sample along the light vector.
export const INK_FIELD = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float side=2.0*smoothstep(0.28,0.72,fn.x)-1.0;
    vec2 q=p*(2.35+1.45*u_complexity)+u_seed.xy;
    vec2 flow=vec2(-0.43*side,1.0);
    q+=orbit(TAU*drift())*reach()*0.21;
    float a=stream(q*0.72,flow,drift());
    float b=stream(q.yx*0.94+u_seed.zw,flow.yx*1.25,drift()+0.17);
    q+=vec2(a,b)*u_p.y;
    float folds=stream(q*1.26,flow*1.35,drift()+0.33);
    float curls=billow(q*2.9+vec2(1.2*b,0.65*folds)+0.45*reach()*orbit(TAU*drift()));
    float d=0.58*folds+0.29*b+0.18*curls+0.15*a;
    float edge=abs(fn.x-0.5)*1.95+0.25*cos(p.y*5.0+side*2.15);
    float density=smoothstep(-0.21,0.33,edge-u_p.x+0.82*d);
    return vec3(density,clamp(0.5+0.72*d,0.0,1.0),clamp(0.5+0.65*curls,0.0,1.0));
  }
`;
export const PIGMENT = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 a=vec2(u_resolution.y/u_resolution.x,1.0);
    float side=smoothstep(0.35,0.65,fn.x);
    vec2 source=mix(vec2(-0.06,0.85),vec2(1.09,0.09),side);
    vec2 dir=mix(normalize((vec2(-0.06,0.85)-fn)/a),normalize((vec2(1.09,0.09)-fn)/a),side)*a;
    vec3 f=texture(u_lightField,fn).rgb;
    vec2 grain=p*28.0+u_seed.zy+f.yz*2.3+0.74*orbit(TAU*drift())*reach();
    float wisps=billow(grain);
    float detail=0.075*wisps;
    float mass=clamp(f.x+detail,0.0,1.0);
    float back=0.0;
    for(int i=1;i<=9;i++){
      float z=float(i)/9.0;
      vec3 neighbour=texture(u_lightField,fn+dir*(0.002+0.164*z*z)).rgb;
      back+=(neighbour.x*0.48+neighbour.y*0.52)*(1.6-z)/9.9;
    }
    float shade=mass*0.48+f.y*0.52;
    float rim=clamp((shade-back)*3.4+0.18,0.0,1.0);
    float distant=0.24+0.76*spot((fn-source)*vec2(2.85,2.5))*(0.25+0.75*abs(2.0*side-1.0));
    float scattering=(0.036+0.52*rim*rim+0.21*f.z*f.z)*exp(-1.55*back);
    float filaments=bell((f.y+detail-0.6)*7.5)*rim;
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),clamp(side*0.8+0.22*f.y+0.42*rim,0.0,1.0));
    vec3 c=u_pal[0]*(0.8+0.6*f.y)+gel(u_pal[1])*(0.011+0.036*f.y);
    c+=tint*distant*(0.075*f.y+0.06*mass+0.095*back);
    float light=mass*(scattering+0.42*filaments*u_p.z)*distant;
    c+=glow(tint,3.35*u_p.w*light);
    c+=u_pal[3]*(0.43*mass*rim*rim*distant*distant*u_p.z);
    return balanceGel(c,tint,fn)*(0.86+0.14*smoothstep(0.12,0.48,abs(fn.y-0.5)));
  }
`;

// Project waves travelling in different directions onto the pool floor.
// Different integral harmonics model dispersion without a cut at the seam.
// Store slope as a signed offset about .5 for the RGBA8 fallback.
export const WATER_NORMALS = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float scale=u_p.x*(0.63+0.71*u_complexity);
    float t=u_theta*u_osc;
    vec2 p=framePoint(fn)*1.48*scale+u_seed.yx;
    p+=0.22*vec2(brush(p*0.8+min(1.0,u_R)*orbit(t)),brush(p.yx*0.84+u_seed.xz));
    vec2 slope=vec2(0);
    float height=0.0;
    for(int i=0;i<12;i++){
      float k=float(i);
      float a=2.399963*k+u_seed.z;
      vec2 dir=vec2(cos(a),sin(a));
      float wave=dot(p,dir)*(3.5+0.82*k)+u_seed.w*k-t*(1.0+floor(k/5.0));
      slope+=dir*cos(wave)*(0.105-0.004*k);
      height+=sin(wave)/(10.0+k);
    }
    return clamp(vec3(slope,height)*0.72+0.5,0.0,1.0);
  }
`;

export const CAUSTIC_POOL = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn), aspect=vec2(u_resolution.y/u_resolution.x,1.0);
    float scale=u_p.x*(0.63+0.71*u_complexity);
    float radius=0.44/scale;
    float size=0.073+0.16/u_p.z+0.38/(radius*u_resolution.y);
    vec2 st=(fn-0.5)/1.48+0.5;
    vec3 field=texture(u_lightField,st).rgb-0.5;
    // Gather refracted rays over a sunflower disc. A source ray contributes
    // in proportion to its overlap with the receiver's finite footprint.
    vec2 dir=vec2(1.0,0.0);
    vec2 flux=vec2(0);
    const int samples=21;
    for(int i=0;i<samples;i++){
      float r=sqrt((float(i)+0.5)/float(samples));
      vec2 offset=dir*r;
      vec2 slope=texture(u_lightField,st+offset*aspect*radius/1.48).rg-0.5;
      vec2 ray=offset+1.74*slope;
      flux+=vec2(spot((ray-u_p.y*slope)/size),spot((ray+u_p.y*slope)/size));
      dir=mat2(-0.7373689,0.6754903,-0.6754903,-0.7373689)*dir;
    }
    flux/=float(samples)*size*size;
    vec3 pool=gel(u_pal[1]), rim=gel(u_pal[2]);
    float sun=spot((fn-vec2(0.14,1.06))*vec2(1.75,2.3));
    float bounce=spot((fn-vec2(0.85,0.05))*vec2(2.5,2.8));
    float edge=0.28+0.95*sun+0.67*bounce;
    vec3 tint=dye(pool,rim,fn.x+field.b-0.25);
    vec3 c=u_pal[0]+tint*(0.061+0.05*field.b+0.045*edge);
    vec3 ray=0.5*(mix(pool,tint,0.53)*flux.x+mix(tint,rim,0.68)*flux.y);
    c+=ray*edge*0.14*u_p.w;
    float focus=max(0.0,0.5*(flux.x+flux.y)-1.12);
    c+=mix(tint,u_pal[3],0.69)*focus*focus*0.14*edge*u_p.w;
    c+=u_pal[3]*0.051*sun;
    c*=0.82+0.22*billow(p*12.0+u_seed.xy+0.75*field.rg)+0.30*sun;
    return balanceGel(c,tint,fn)*(0.81+0.19*smoothstep(0.23,0.45,abs(fn.y-0.5)));
  }
`;
