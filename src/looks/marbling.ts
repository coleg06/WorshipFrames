// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// The pigment is transported in material coordinates. Offset vortices roll
// the boundaries into one another without a time-dependent noise texture.
export const MARBLE_FIELD = RADIANCE + glsl`
  vec2 eddy(vec2 p,vec2 center,float strength,float radius){
    vec2 q=p-center;
    return center+turn(strength*spot(q/radius))*q;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=turn(0.49)*framePoint(fn)*u_p.z;
    vec2 m=orbit(t+u_seed.z),n=orbit(t+u_seed.y+1.97);
    p+=0.045*m+0.025*reach()*orbit(t);
    float spin=u_p.x*(3.6+0.43*cos(t+u_seed.x));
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

// Violet and rose light through an almost completely defocused cloud bank.
export const CLOUD_GRADIENT = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=turn(0.59)*(framePoint(fn)/u_p.x);
    vec2 m=orbit(t+u_seed.y)*u_p.y;
    vec2 n=orbit(t+u_seed.x)*u_p.y;
    p+=0.42*m+0.051*reach()*orbit(t);
    float height=brush(1.43*p+u_seed.xy+m);
    float fold=brush(2.98*p+u_seed.wz+height*0.38-n);
    vec2 v=p+vec2(height,fold)*u_p.z*(0.59+0.79*u_complexity);
    float arc=0.51*sin(1.95*v.x+0.47+n.x);
    float depth=0.18+0.084*height;
    float q=v.y-0.49*arc;
    float rose=bell((q+0.39)/(0.29+depth))*bell((v.x-0.19)*1.4);
    float blue=bell((q-0.39)/0.35)*bell((v.x+0.24)*1.74);
    float light=bell((q+0.58)/(0.14+0.064*fold))*bell((v.x-0.45+n.y)*3.16);
    float air=spot((v+vec2(0.41,0.74)+0.25*m)*vec2(1.42,2.87));
    vec3 iris=gel(u_pal[1]),pink=gel(u_pal[2]);
    vec3 c=iris*(0.032+0.46*blue+0.31*air)+pink*(0.021+0.33*rose);
    c+=gel(u_pal[3])*light*0.38;
    c+=dye(iris,pink,0.59)*0.37*spot((v-vec2(0.65,0.57))*vec2(2.4,3.31));
    c*=u_p.w*exp2(0.48*height-0.52*fold);
    c*=diffuseKey(fn);
    float knee=0.17+0.042*air;
    float y=luma709(c)/knee;
    return u_pal[0]+c/sqrt(1.0+y*y);
  }
`;
