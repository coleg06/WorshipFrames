// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { RADIANCE } from './radiance.js';

// Wet marbling. Work backwards from the printing surface to the tray.
// Each swirl is a rotation on concentric rings, transporting colour
// and the suspended metallic specks without changing their local area.
export const EBRU = RADIANCE + LIGHT_MOTION + LIGHT_THROW + glsl`
  vec2 swirl(vec2 p,vec2 c,float radius,float spin) {
    vec2 d=p-c;
    float r=dot(d,d)/(radius*radius);
    return c+turn(spin/(1.0+r*r))*d;
  }
  // Unresolved hairlines keep their mean coverage at tight turns.
  float leaf(float h,float width,float aa){
    float radius=length(vec2(width,aa));
    float d=fract(h+0.5)-0.5;
    float area=1.77245*width;
    return mix(bell(d/radius)*width/radius,area,smoothstep(0.17,0.49,radius));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=lightThrow(1.017,1.13);
    float a=swingAt(0.51+u_seed.z,phase,travel);
    float b=swingAt(u_seed.w-2.131,phase,travel);
    float c=swingAt(u_seed.x,phase*2.0,travel);
    float aspect=u_outputRes.x/u_outputRes.y;
    float zoom=clamp(pow(aspect/1.777,0.41),0.57,1.79);
    vec2 p=(fn-0.5)*vec2(aspect/zoom,1)*u_p.x;
    float spread=u_p.z;
    float pigment=u_p.y;
    vec2 q=turn(-0.231+0.21*cos(u_seed.x))*p;
    q.y+=0.056*a+0.093*sin(q.x*3.29+0.497*b);
    q.x+=0.079*b+0.091*cos(q.y*5.97+0.371*a);
    q=swirl(q,vec2(-0.47+0.071*b,-0.23),0.329,-pigment*(2.72-0.361*a));
    q=swirl(q,vec2(0.36+0.037*a,0.19+0.063*c),0.421,pigment*(2.919+0.487*b));
    q=swirl(q,vec2(-0.13+0.047*a,0.391),0.211,pigment*(-1.917+0.223*c));
    q=swirl(q,vec2(0.57,-0.319+0.043*b),0.219,pigment*(1.719+0.241*c));
    float tooth=0.77+0.43*u_complexity;
    q.x+=0.017*tooth*cos(q.y*23.41+0.317*c);
    q.y+=0.043*tooth*sin(q.x*17.67-0.431*a);
    float px=opticalPixel();
    float size=length(vec2(length(dFdx(q)),length(dFdy(q))));
    float blur=max(size*0.71,px*0.147);
    vec2 g=q+u_seed.xy;
    float tide=brush(g*vec2(2.37,3.34));
    float dyeA=brush(g*vec2(5.49,7.57)+0.49*tide);
    float mixup=brush(g*21.47+0.51*dyeA);
    float filmGrain=brush(g*171.0+0.719*mixup)*(1.0-smoothstep(0.0037,0.011,blur));
    float mottling=brush(g*91.37+0.377*dyeA)*(1.0-smoothstep(0.0061,0.019,blur));
    float toothKey=brush(75.79*g+mixup)*(1.0-smoothstep(0.019,0.045,blur));
    float stripe=q.y+0.113*tide+0.041*dyeA+0.0051*mixup;
    stripe+=(0.0017+0.0017*spread)*toothKey;
    float h=stripe*(2.17+2.97*u_complexity)+0.31*sin(7.9*q.x+u_seed.w)+0.271;
    float aa=length(vec2(dFdx(h),dFdy(h)))*(0.571+0.411*u_cameraSafe);
    float wave=cos(h*TAU);
    float shadow=0.29*wave+0.641*tide+0.17*dyeA;
    float flow=cos(1.719*h+0.87*tide+u_seed.w);
    float surface=0.043+0.27*spread+2.01*aa;
    float bank=mix(0.5,smoothstep(-surface,surface,wave+0.41*dyeA),
                   1.0-smoothstep(0.13,0.41,aa));
    float stain=0.5+0.5*flow;
    float pool=smoothstep(0.41,0.81,stain+0.119*shadow);
    vec3 base=gel(u_pal[1]),lake=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 warm=mix(lake,base,0.131);
    vec3 ink=mix(base,warm,pool);
    // A separated marginal band pools next to each dense vein. Ragged
    // gaps in the gilding reveal the original ground through the leaf.
    float thin=0.0049+0.011*spread;
    float seam=leaf(h-0.269+0.0031*mottling,thin,aa);
    float edge=leaf(h-0.228+0.011*mixup,0.006,aa);
    float light=leaf(h+0.231,0.041+0.071*spread,aa);
    float lace=leaf(3.0*h+0.141*dyeA,0.019,3.0*aa);
    float striae=leaf(11.0*h-0.17*mixup,0.063,11.0*aa);
    float dyeLevel=0.169+0.831*bank;
    float grain=brush((p+0.037*vec2(a,b))*247.1+u_seed.zw)*(1.0-smoothstep(0.0019,0.006,px));
    float paperGrain=grainField(p+0.037*vec2(a,b),501.79);
    float sparkle=0.913*toothKey+0.773*mixup+0.273*dyeA+0.671*filmGrain;
    float floss=h-0.243+0.047*mixup+0.037*mottling;
    float edgeWidth=length(vec2(dFdx(floss),dFdy(floss)));
    float veiling=leaf(floss,0.023,0.611*edgeWidth);
    float mixed=leaf(-h-0.291+0.013*dyeA,thin,aa);
    float rake=leaf(h*2.0+0.33*tide+0.045*toothKey,0.0073,2.0*aa);
    float loss=smoothstep(-0.37,0.317,sparkle);
    float bite=smoothstep(-0.07,0.61,abs(0.71*mottling+0.71*filmGrain));
    float goldLayer=seam*(0.071+1.17*loss)+edge*loss*0.717;
    goldLayer+=veiling*bite*(0.237+1.237*loss)+mixed*0.91*(1.0-loss);
    goldLayer+=rake*0.331*smoothstep(-0.097,0.779,mixup-0.371*tide);
    float current=0.23+0.77*bell((p.x-0.39*p.y+0.47*b)*2.49);
    float depth=0.113+0.037*pool;
    vec3 film=ink*(0.007+depth*dyeLevel);
    film*=exp2(1.19*shadow+0.391*mixup+0.223*toothKey);
    film+=ink*(0.13*lace+0.093*striae)*dyeLevel;
    film+=mix(ink,gold,0.27)*0.097*light*(0.49+0.51*loss);
    film+=gold*goldLayer*(0.31+1.071*current);
    float headroom=0.129+0.377*smoothstep(0.319,1.01,goldLayer*current);
    film*=exp2(0.147*grain+0.141*paperGrain+0.471*filmGrain+0.211*mottling);
    float k=max(luma709(film),0.273*peak3(film))/headroom;
    return u_pal[0]*0.317+film*inversesqrt(1.0+k*k);
  }
`;
