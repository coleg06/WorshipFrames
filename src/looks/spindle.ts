// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// A family of closed curves. Work in the plane of the loop, then
// convert the radial distances back to screen space before shading.
// There is no privileged starting spoke or time-dependent random seed.
const SPINDLE = SPECTRAL_LIGHT + glsl`
  float bearing(vec2 p){
    return dot(p,p)>1e-10?atan(p.y,p.x):0.0;
  }
  float ringMask(float d,float halfWidth,float softness){
    float sigma=length(vec2(softness,0.831*opticalPixel()));
    return (1.0-smoothstep(max(0.0,halfWidth-sigma),halfWidth+sigma,abs(d)))
         *min(1.0,1.31*halfWidth/sigma);
  }
  float ringGlint(float d,float width,float softness){
    float sigma=length(vec3(width,softness,0.869*opticalPixel()));
    return width/sigma*bell(d/sigma);
  }
  float radialScale(float angle,vec2 stretch,float radius,float incline){
    vec2 dir=vec2(cos(angle),sin(angle));
    vec2 normal=dir-vec2(-dir.y,dir.x)*incline/radius;
    return 1.0/max(0.071,length(normal*stretch));
  }
`;

// Tilted hoops suspended in separate planes, drawn back to front.
// Normalise the projected ellipse before adding the highlights so
// the tubes have a consistent width at the fast ends of the curve.
export const ORBIT_BRAID = SPINDLE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.24,1.063);
    vec2 m=lampOrbit(u_seed.y,t,travel);
    vec2 n=lampOrbit(u_seed.z+1.631,-t,travel);
    float ar=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    float wings=max(0.0,ar-1.79);
    p.x*=(1.0+0.57*(1.0-smoothstep(0.39,1.317,ar)))/(1.0+0.149*wings);
    vec2 axis=vec2(0.037+0.043*m.y,-0.087+0.047*n.y);
    p-=axis;
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]),light=lampColour();
    vec3 iris=dispersed(u_pal[1],0.79);
    vec3 copper=dispersed(u_pal[3],-0.931);
    float velvet=1.0+0.119*grainField(p,393.1)+0.097*grainField(p,151.7);
    float top=spot((p-vec2(-0.53+0.13*m.x,0.641))*vec2(2.461,5.71));
    float below=spot((p-vec2(0.61+0.191*n.y,-0.317))*vec2(2.43,6.51));
    vec3 c=iris*(0.017+0.077*below);
    c+=blue*(0.047*exp(-abs(p.y)*3.7)+0.571*top)+pink*0.267*below;
    vec3 lamp=vec3(0);
    for(int i=0;i<5;i++){
      if(float(i)>=u_p.x)break;
      float v=float(i)/u_p.x;
      float index=TAU*v;
      float tilt=0.217+0.117*m.x+(0.193+0.319*u_p.z)*cos(index+0.71*n.y);
      vec2 q=turn(tilt/(1.0+0.259*wings))*p;
      float stretch=mix(1.271,0.519,smoothstep(0.473,1.794,ar))/(1.0+0.197*wings);
      vec2 scale=vec2(stretch,1.0+0.131*sin(index+0.317*m.y));
      vec2 pos=q*scale;
      float r=length(pos),a=bearing(pos);
      float width=0.439+0.061*sin(index+0.191*n.x);
      float weave=2.0*a+index+0.179*m.x;
      float d=(r-width-0.031*u_p.z*sin(weave))*radialScale(a,scale,width,0.062*u_p.z*cos(weave));
      float h=cos(weave+0.231*n.y);
      float depth=0.5+0.5*h;
      float fold=0.49+0.49*cos(2.0*a+index+0.39*n.y);
      float w=u_p.y*(0.793+1.347*fold+0.511*depth);
      float soft=0.00071+0.013*(1.0-depth)*(1.0-depth);
      float proximity=(float(i)+1.0)/u_p.x;
      float mask=ringMask(d,w,soft);
      float phi=a-0.713*m.y+index;
      float key=bell(sin(phi)*2.843);
      float fire=bell((cos(phi-0.29)-0.963)*13.41);
      vec3 pigment=dye(blue,pink,0.531+0.437*sin(index+0.673+0.87*h));
      vec3 glint=mix(pigment,copper,0.043+0.63*key);
      // A strip softbox curves across the cylinder. Composite its
      // reflection with the glass below so rear lights stay occluded.
      float crown=sqrt(max(0.0,1.0-pow(clamp(abs(d)/w,0.0,1.0),2.0)));
      float shoulder=ringGlint(d+0.27*w,0.671*w,soft);
      float edge=ringGlint(d-0.641*w,0.197*w,soft);
      float reflection=ringGlint(d+0.511*w,0.227*w,soft);
      vec3 tube=pigment*(0.019+0.21*crown+0.197*shoulder)*(0.217+0.671*key+0.211*depth);
      tube+=glint*(0.117+0.671*key)*edge;
      float narrow=bell(sin(2.0*phi+0.19*n.x)*7.39);
      float bead=bell(sin(3.0*phi-0.191*m.x)*9.37)*key;
      float sheen=ringGlint(d+0.171*w,0.269*w,soft);
      vec3 reflected=mix(pigment,light,0.17+0.573*fire);
      float lamps=0.031+0.81*key+u_p.w*(1.071*bead+0.619*narrow);
      vec3 specular=reflected*(reflection*lamps+0.487*u_complexity*sheen*(0.21+0.79*key));
      // Blur the cast shadow separately from the front-facing rim.
      // A smooth depth average shows both surfaces at a crossing.
      float penumbraWidth=0.0073+0.353*w;
      float shade=1.0-0.681*ringMask(d+0.521*w,w*1.39,penumbraWidth);
      vec3 glow=glint*exp(-abs(d-w)/(0.026+soft))*fire*0.197;
      glow+=pigment*bell(d/0.119)*(0.019+0.101*key);
      c=mix(c*shade,tube*(0.711+0.347*proximity),mask);
      lamp=mix(lamp*shade+glow,specular,mask);
    }
    return negativeLight(c*velvet,lamp*velvet,fn);
  }
`;

// Filaments circle a much softer luminous band. Equidistant phase
// offsets give a rosette without a discontinuity at the first petal.
// Keep the diffusion wider in screen space on the side out of focus.
export const SPIROGRAPH_HALO = SPINDLE + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.47,1.083);
    vec2 m=lampOrbit(u_seed.y,t,travel);
    vec2 n=lampOrbit(u_seed.x,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    // Express the rotation in the plane of the rosette. A rotation of
    // the screen plane first shears the curve on tall or panoramic crops.
    float gate=0.937+0.069*(1.0-smoothstep(0.57,1.47,ar));
    vec2 stretch=vec2(gate/ar,1.0);
    float tilt=-0.139+0.061*n.x;
    vec2 q=p*stretch+vec2(-0.003+0.011*m.x,0.003+0.013*n.y);
    float a=bearing(q),r=length(q);
    float count=4.0+floor(3.0*u_complexity);
    float centre=0.384+0.011*n.x-0.021*u_p.z;
    float haze=bell((r-centre)/0.139);
    vec3 teal=gel(u_pal[1]),rose=gel(u_pal[2]),lamp=lampColour();
    vec3 blue=dispersed(u_pal[1],1.173);
    float edge=smoothstep(-0.39,0.39,q.x+0.397*q.y+0.19*m.y);
    vec3 pool=dye(blue,rose,edge);
    vec3 c=blue*0.021+pool*(0.039+0.027*m.y)*haze;
    vec3 shine=vec3(0);
    vec2 dir=q/max(r,0.01);
    float visible=smoothstep(0.153,0.263,r)*(1.0-smoothstep(0.697,0.811,r));
    float darkSide=0.5+0.5*dot(dir,vec2(cos(0.69*n.y),sin(0.69*n.y)));
    float amber=bell((q.x-0.17*m.x+0.173*q.y+0.413)/0.117);
    // Correct the first harmonic of the ellipse's arc length. Avoid
    // compressing every petal into the two narrow ends of a wide stage.
    float beta=clamp((1.0-stretch.x)/(1.0+stretch.x),-0.57,0.69);
    float sweep=a-0.5*beta*sin(2.0*a);
    float stride=1.0-beta*cos(2.0*a);
    float projection=max(0.047,length(dir*stretch));
    float change=dir.x*dir.y*(1.0-stretch.x*stretch.x)/projection;
    // As petals get closer, keep their slopes bounded. A wide strand
    // would otherwise crease where adjacent troughs turn tightly.
    float amplitude=(0.017+0.017*u_complexity+0.057*u_p.z)*mix(0.61,1.0,smoothstep(0.51,1.035,ar));
    amplitude*=4.0/count;
    float density=0.0;
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float index=k/u_p.x;
      float phase=TAU*index+count*(sweep+tilt)+1.717*m.y+0.79*n.x;
      float bulge=cos(phase);
      float b=sin(phase);
      float r0=centre+amplitude*projection*bulge;
      float incline=amplitude*(change*bulge-count*projection*stride*b);
      float d=(r-r0)*radialScale(a,stretch,r0,incline);
      float lift=0.5+0.5*b;
      float soft=0.00031+0.00317*lift*lift;
      float width=u_p.y*(0.831+0.719*lift);
      float arc=0.5+0.5*dot(dir,vec2(cos(4.13*index-1.077*m.y),sin(4.13*index-1.077*m.y)));
      float key=0.5+0.5*sin(phase-2.191*index-0.741*n.x);
      float hot=bell((b+0.57-0.17*m.x)/0.369);
      float direct=bell((arc-0.763)/0.31)*key*key;
      vec3 tint=dye(teal,rose,0.163+0.671*edge+0.393*cos(4.93*index+a));
      tint=dye(tint,blue,0.243+0.227*sin(a+index+0.391*m.x));
      vec3 fibre=mix(tint,lamp,0.053+0.369*hot);
      // Fold a ribbon of silk around the curve. The bright thread
      // follows its crest and spreads out as the silk turns away.
      float roll=0.59*cos(a+0.51*m.y+TAU*index)+0.34*b;
      float reflection=ringGlint(d-width*roll,width*(0.113+0.079*lift),soft);
      float ribbon=ringGlint(d,width*1.17,soft);
      float fold=ringGlint(d-0.57*width*roll,width*0.467,soft);
      float facing=0.133+0.29*key+0.439*arc;
      float flare=bell(d/(0.033+0.019*lift));
      // Light grazes the twisted edge. The far side passes
      // through the coloured face before reaching the lens.
      float lip=width*(0.731+0.391*lift);
      float offset=d-0.171*width*roll;
      float pane=ringMask(offset,lip,soft);
      float crown=ringGlint(offset+lip*roll,0.00131,soft);
      float returnEdge=ringGlint(abs(offset)-lip,0.00091,soft);
      float backlight=0.5+0.5*cos(2.0*a+3.171*index+0.917*n.y);
      vec3 surface=mix(tint,dispersed(tint,0.719),0.389*backlight);
      // Add the optical densities before attenuating the internal
      // reflections. A crossing must not depend on the drawing order.
      density+=(0.049*pane+0.093*fold)*visible;
      c+=surface*visible*facing*(0.023*flare+0.137*ribbon+0.139*fold+0.029*pane);
      float wave=sin(a+0.719*n.x+index*TAU);
      float filament=ringGlint(d+width*(1.339*wave-0.21*roll),width*0.071,soft);
      float film=0.237+0.73*arc+1.273*direct;
      shine+=fibre*visible*film*(reflection*(0.249+1.279*u_p.w)+0.171*fold*hot);
      float fire=(0.019+0.851*u_p.w)*visible*film;
      float catchLight=bell((sin(2.0*a+index*4.91)-0.79*m.y)/0.143);
      shine+=mix(tint,lamp,0.439)*fire*(0.137+0.839*catchLight)*crown;
      shine+=fibre*fire*(0.079+0.419*backlight+1.117*catchLight)*returnEdge;
      shine+=tint*visible*(hot*flare*0.051+filament*film*(0.217+0.73*key))*u_p.w;
    }
    float transmittance=exp(-density);
    shine*=transmittance;
    c*=sqrt(transmittance);
    float flare=spot((q+vec2(0.29*m.x,0.459))*vec2(4.31,6.19));
    float grain=1.0+0.081*grainField(p,421.7);
    c+=mix(blue,lamp,0.211)*flare*0.117+teal*haze*amber*0.083;
    c+=rose*darkSide*haze*0.037;
    return negativeLight(c*grain,shine*grain,fn);
  }
`;
