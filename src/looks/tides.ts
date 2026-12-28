// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { BOUNDED_LIGHT } from './light-motion.js';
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

// Trace a packet of travelling waves on a guard band around the frame.
// The first two channels are the signed horizontal throw of a ray on
// the bottom. The last is the height of the surface above that point.
export const WATER_NORMALS = RADIANCE + BOUNDED_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float scale=u_p.x*(0.63+0.71*u_complexity);
    float t=lightPhase(), travel=boundedTravel(1.943,1.115);
    vec2 p=framePoint(fn)*scale*1.613+u_seed.yx;
    vec2 wash=travel*orbit(t);
    p+=0.149*vec2(brush(p*0.91+0.31*wash+u_seed.zy),
                  brush(p.yx*0.73-0.27*wash+u_seed.xz));
    vec3 swell=vec3(0);
    for(int i=0;i<16;i++){
      float k=float(i);
      float a=2.399963*k+u_seed.z;
      vec2 dir=vec2(cos(a),sin(a));
      float freq=5.1+0.841*k;
      float phase=dot(p,dir)*freq+u_seed.w*k;
      float lag=-t*(1.0+floor(k/8.0));
      float height=swingAt(phase,lag,travel);
      float wave=swingAt(phase+1.5707963,lag,travel);
      float visible=1.0-smoothstep(1.17,2.69,1.613*freq*scale/u_resolution.y);
      swell+=vec3(dir*wave*(1.0-0.137*height),height)*(0.073-0.0021*k)*visible;
    }
    // Cap steep slopes smoothly so two large swells do not drive the
    // receiver across a discontinuity in the finite light field.
    swell.xy*=inversesqrt(1.0+3.411*dot(swell.xy,swell.xy));
    return clamp(0.5+swell,0.0,1.0);
  }
`;

export const CAUSTIC_POOL = RADIANCE + glsl`
  // The bed is in world space. Keep the size of the grains and the
  // slope of the ripples as the viewport grows wider than the bed.
  float sand(vec2 p,float plane){
    vec2 q=p*vec2(0.433,-0.783)+vec2(0.5,0.524);
    // Join adjoining patches with a half turn. A mirror would send
    // the furrows back the other way on a panoramic screen.
    float lod=log2(max(1.0,733.0*plane*opticalPixel()));
    float tile=floor((q.x-0.5)/0.813);
    vec2 here=q-vec2(0.813*tile,0.0);
    vec2 next=here-vec2(0.813,0.0);
    float t=smoothstep(0.821,0.989,here.x);
    if(mod(tile,2.0)>0.5) here=1.0-here;
    else next=1.0-next;
    vec3 rock=mix(textureLod(u_material,here,lod).rgb,textureLod(u_material,next,lod).rgb,t);
    return clamp(0.077+2.317*luma709(rock),0.29,1.71);
  }
  // Back-project an aperture through the waves. Rays diverge going
  // up from a caustic. The area covered by their four intercepts
  // measures the energy that falls on the same patch of sand.
  vec2 intercept(vec2 q,vec2 stepSize,float depth){
    // Preserve a guard band for the entire aperture at shallow
    // incidence and near the corners of a portrait screen.
    vec2 reserve=max(vec2(0),min(q,1.0-q)-0.011);
    stepSize=min(stepSize,reserve/(0.491*depth));
    vec2 x=vec2(0);
    for(int i=0;i<5;i++){
      vec2 ray=texture(u_lightField,q+x*stepSize).rg-0.5;
      x=mix(x,-ray*depth,0.551);
    }
    return x;
  }
  mat2 aperture(vec2 q,vec2 stepSize,float r,float depth){
    vec2 a=vec2(r,0.0);
    vec2 b=vec2(0.0,r);
    vec2 x=a+a+intercept(q+a*stepSize,stepSize,depth)-intercept(q-a*stepSize,stepSize,depth);
    vec2 y=b+b+intercept(q+b*stepSize,stepSize,depth)-intercept(q-b*stepSize,stepSize,depth);
    return mat2(x,y)/(2.0*r);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    // Both the sediment and the light live on the same tilted plane.
    float plane=1.0/(1.0-0.363*(fn.y-0.5));
    vec2 p=framePoint(fn)*plane;
    float scale=u_p.x*(0.63+0.71*u_complexity);
    vec2 q=0.5+(fn-0.5)*plane/1.613;
    vec2 stepSize=vec2(u_resolution.y/u_resolution.x,1.0)/(1.613*scale);
    float r=length(vec2(0.051/u_p.z,0.691*plane*scale*opticalPixel()));
    vec3 field=texture(u_lightField,q).rgb-0.5;
    float split=0.279*u_p.y;
    float depth=0.651+0.033*field.b;
    // Interpolate the centre wavelength in aperture space so a
    // broad prism split still has a single green band.
    mat2 red=aperture(q,stepSize,r,depth-split);
    mat2 blue=aperture(q,stepSize,r,depth+split);
    mat2 green=(red+blue)*0.5;
    // A ray bundle can also arrive with its orientation reversed.
    // The finite sun gives even a collapsing patch a little fill.
    vec3 area=vec3(determinant(red),determinant(green),determinant(blue));
    vec3 flux=sqrt(area*area+0.071);
    flux=flux*inversesqrt(1.0+0.0031*flux*flux);
    vec3 pool=gel(u_pal[1]), rim=gel(u_pal[2]);
    float sun=spot((fn-vec2(0.14,1.06))*vec2(1.75,2.3));
    float bounce=spot((fn-vec2(0.85,0.05))*vec2(2.5,2.8));
    float edge=(0.127+1.063*sun+0.69*bounce)*(0.571+0.43*smoothstep(0.071,0.319,abs(fn.y-0.5)));
    vec3 tint=dye(pool,rim,fn.x+0.277*field.b-0.093);
    float albedo=sand(p,plane);
    vec3 c=u_pal[0]+tint*(0.017+0.13*edge)*(0.27+0.73*albedo);
    c+=tint*albedo*edge*0.0491*u_p.w;
    vec3 key=mix(tint,gel(u_pal[3]),smoothstep(0.279,5.37,flux.g)*0.581);
    c+=mix(key,vec3(1.0),0.193)*flux*albedo*edge*0.279*u_p.w;
    c+=u_pal[3]*0.023*sun;
    c=balanceGel(c,tint,fn);
    float border=smoothstep(0.113,0.417,length((fn-0.5)*vec2(0.513,1)));
    float level=luma709(c)/(0.141+1.383*border*border);
    return c*inversesqrt(1.0+level*level);
  }
`;
