// SPDX-License-Identifier: Apache-2.0
import { BEND } from './sway.js';
import { glsl } from './shared.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { RADIANCE } from './radiance.js';

// The pigment is transported in material coordinates. Offset vortices roll
// the boundaries into one another without a time-dependent noise texture.
export const MARBLE_FIELD = RADIANCE + BEND + glsl`
  vec2 eddy(vec2 p,vec2 center,float strength,float radius){
    vec2 q=p-center;
    return center+turn(strength*spot(q/radius))*q;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=turn(0.49)*framePoint(fn)*u_p.z;
    vec2 m=orbit(t+u_seed.z),n=orbit(t+u_seed.y+1.97);
    float motion=flexChange(u_wind);
    m=windBend(m,orbit(u_seed.z),motion);
    n=windBend(n,orbit(u_seed.y+1.97),motion);
    p+=0.045*m+0.025*reach()*orbit(t);
    float roll=windBend(cos(t+u_seed.x),cos(u_seed.x),motion);
    float spin=u_p.x*(3.6+0.43*roll);
    float curl=0.1*sin(u_seed.w);
    p=eddy(p,vec2(-0.43,0.21+curl)+0.133*m,spin,0.45);
    p=eddy(p,vec2(0.27,-0.18)+0.107*n,-spin*1.21,0.46);
    p=eddy(p,vec2(0.26,0.47-curl)+0.099*m,spin*1.14,0.31);
    p=eddy(p,vec2(-0.49,-0.51)+0.13*n,-spin*0.88,0.29);
    vec2 v=vec2(billow(1.95*p+0.34*m+u_seed.xy),billow(2.38*p+0.34*n+u_seed.zw));
    p+=v*(0.22+0.16*u_p.x);
    vec2 channel=vec2(1.0,2.6)*p;
    float pigment=billow(channel*2.14+u_seed.yw+0.29*m);
    float base=p.y+0.19*sin(4.12*p.x+1.21*p.y+0.42*n.y);
    // The visible pigment edges are within ±0.4 of the interface. Store
    // a bounded field on both float and RGBA8 fallback renderers.
    return clamp(vec3(0.5+base+0.17*pigment,0.5+pigment*0.51,0.5+v.x*0.45),0.0,1.0);
  }
`;

export const MARBLING = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec3 field=texture(u_lightField,fn).rgb-0.5;
    float cloud=field.y;
    float t=TAU*drift();
    float grain=brush(144.0*p+u_seed.zw);
    float grit=clamp(0.5+grainField(p,612.0),0.0,1.0);
    float d=field.x+0.0024*grain;
    // Central differences span a texel of the actual half-resolution
    // field. Derivatives on the upsampled quad stepped at every 2x2 block.
    vec2 texel=1.0/vec2(textureSize(u_lightField,0));
    vec2 dx=vec2(texel.x,0),dy=vec2(0,texel.y);
    vec2 gradient=vec2(texture(u_lightField,fn+dx).r-texture(u_lightField,fn-dx).r,
                       texture(u_lightField,fn+dy).r-texture(u_lightField,fn-dy).r);
    vec2 footprint=1.0/(texel*u_resolution);
    float contour=max(0.001,0.27*dot(abs(gradient),footprint));
    float vein=d+0.049-0.14*field.z;
    float aa=contour+0.0034;
    float shore=bell(vein/aa)*0.0034/aa;
    float band=bell((d+0.064)/0.037);
    float edge=bell((d-0.017)/0.026);
    float bleed=bell((d-0.11)/0.17);
    float haze=bell((d+0.18)/0.124);
    float lip=bell((d+0.27)/0.044);
    float lines=1.0-smoothstep(0.003,0.014,contour);
    float sediment=sin(118.0*d+6.0*cloud)*lines;
    float tint=smoothstep(-0.035,0.048,d);
    vec3 red=gel(u_pal[1]),blue=gel(u_pal[2]),metal=gel(u_pal[3]);
    vec3 dyeColor=dye(red,blue,tint);
    vec3 c=dyeColor*(0.058+0.178*bleed+0.16*haze+0.051*lip);
    c*=exp2(1.78*cloud+0.27*grain+0.39*sediment*(haze+bleed)-0.84*band);
    c+=mix(blue,u_pal[3],0.44)*0.124*edge;
    c+=mix(red,u_pal[3],0.76)*0.091*lip;
    float patchiness=brush(p*15.3+field.zy*2.7+u_seed.yw);
    float stripe=0.5+0.5*cos(23.7*vein+3.13*field.y);
    float speck=smoothstep(0.51,0.98,grit+0.21*grain);
    float deposits=smoothstep(-0.31,0.58,patchiness+1.25*field.z-0.32*cloud);
    float light=0.5+0.5*sin(7.67*p.x+4.2*p.y+4.1*field.y+t);
    float flecks=(0.35*band+0.29*lip+0.074*haze)*deposits*speck;
    float foil=shore*(0.32+0.61*deposits)+flecks*(0.33+1.86*stripe);
    c+=metal*foil*(0.57+0.85*light+0.54*grit)*u_p.y;
    c+=u_pal[3]*flecks*light*2.74*u_p.y;
    float illumination=diffuseKey(fn);
    float stop=0.122+0.041*light;
    c*=u_p.w*illumination;
    float x=luma709(c)/stop;
    return u_pal[0]+c*(1.0+0.12*x)/sqrt(1.0+x*x);
  }
`;

// A veil of high cirrus around an opening in a bank of violet cloud.
// Tilt the lit face upwards and let the shadow of the near bank
// drift slowly over it. Cloud softness sets the penumbra width.
export const CLOUD_GRADIENT = LANTERN_LIGHT + glsl`
  float velvetAir(vec2 p){
    float a=brush(p);
    vec2 q=2.039*turn(0.931)*p+0.39*a;
    float b=brush(q);
    float c=brush(turn(-0.639)*q*2.041+0.53*b);
    return 0.71*a+0.39*b+0.179*u_complexity*c;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),span=boundedTravel(1.417,1.051);
    vec2 m=lampOrbit(u_seed.y+0.671,t,span);
    vec2 n=lampOrbit(u_seed.x+1.39,2.0*t,span);
    float soft=u_p.x,flow=u_p.y,rise=u_p.z;
    float aspect=u_resolution.x/u_resolution.y;
    float scale=0.739+0.951*smoothstep(0.49,1.87,aspect);
    vec2 p=turn(0.37+0.091*m.y)*((fn-0.5)*vec2(scale,1.0));
    vec2 wind=flow*(m+0.39*n);
    // Light grazes the crest of a bank travelling obliquely.
    // A second billow between it and the camera catches the spill.
    vec2 air=p*vec2(2.219,1.913)+u_seed.zx+wind;
    float crest=velvetAir(air);
    float curl=velvetAir(1.127*air.yx+u_seed.yw+0.479*crest-1.251*wind);
    vec2 gust=vec2(crest,curl);
    float fine=velvetAir(2.097*air+1.41*gust+0.617*wind);
    vec2 r=p+rise*(0.47*gust+0.119*fine);
    float height=r.y-0.167+0.183*cos(3.97*r.x-0.437*m.x)-0.31*wind.y;
    float back=height+rise*(0.331*curl+0.103*fine);
    float fold=brush(4.173*air+2.71*gust+0.871*fine+0.591*wind);
    float trail=brush(6.713*air+4.31*gust+0.717*fold+1.319*wind);
    float silk=0.791*fold+0.419*trail;
    back+=rise*0.113*silk*u_complexity;
    float farCloud=smoothstep(-0.271*soft,0.349*soft,back);
    float silver=grazing(back,0.087*soft,0.173*soft);
    vec2 v=turn(-0.519)*p;
    float lace=velvetAir(v*vec2(3.137,3.713)+u_seed.wz+0.637*gust-1.41*wind);
    float rim=v.y+0.173+0.19*v.x+rise*(0.439*lace+0.513*curl)-0.39*wind.x;
    float veil=1.0-smoothstep(-0.283*soft,0.167*soft,rim);
    float spill=grazing(rim,0.31*soft,0.093*soft);
    float key=spot((p-vec2(0.351+0.519*wind.x,0.339+0.131*n.y))*vec2(2.219,1.617));
    float cool=spot((v-vec2(-0.531,-0.137)+0.439*wind)*vec2(1.89,2.31));
    float density=exp2(1.371*crest+0.911*fine+0.473*silk*u_complexity);
    vec3 iris=gel(u_pal[1]),rose=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 plum=dispersed(u_pal[1],0.829);
    vec3 sky=mix(iris,plum,smoothstep(-0.331,0.419,r.x+0.41*r.y));
    vec3 c=sky*(0.021+0.091*farCloud)*density;
    c+=rose*(0.037+0.193*farCloud)*key*exp2(1.41*curl);
    c+=iris*(0.049+0.29*spill)*cool*exp2(1.791*lace);
    vec3 hot=dye(rose,amber,0.159*key)*silver*key*density*0.491;
    hot+=dye(rose,amber,0.337)*penumbra(back-0.039*fine,0.037*soft)*key*0.261*exp2(1.69*silk);
    hot+=mix(iris,plum,0.73)*silver*cool*density*0.219;
    vec3 shadow=mix(plum,iris,0.17)*(0.017+0.219*cool)*exp2(1.471*lace);
    c=mix(c,shadow,0.691*veil);
    hot*=1.0-0.81*veil;
    hot+=mix(plum,rose,0.191)*spill*exp2(1.47*curl)*(0.021+0.271*cool);
    return lanternExposure(c*u_p.w,hot*u_p.w,fn,1.071);
  }
`;
