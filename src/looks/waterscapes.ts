// SPDX-License-Identifier: Apache-2.0
import { RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

// The waterfall has three depth planes. Strands travel down the rock face,
// mist drifts across the pool and their reflections shear over the ripples.
export const FALLS_MIST = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    p.x+=0.007*orbit(TAU*drift()).x*reach();
    float mist=stream(p*vec2(4.0,7.16)+u_seed.yz,vec2(1.82,0.73),drift()+0.21);
    float plume=stream(p*vec2(10.3,16.3)+u_seed.xw,vec2(1.26,3.84),drift()+0.42);
    return clamp(vec3(0.5+0.25*mist,0.5+0.25*plume,0),0.0,1.0);
  }
`;
export const WATERFALL_SILK_VEIL = RADIANCE + glsl`
  float fallingWater(vec2 grid,float phase){
    vec2 age=fract(phase+vec2(0,0.5))-0.5;
    vec2 speed=vec2(0.14,3.87);
    float a=0.5-0.5*cos(TAU*phase);
    vec2 v=grid-age.x*speed+vec2(37.0,19.0);
    vec2 w=grid-age.y*speed;
    mat2 fine=mat2(1.63,1.275,-1.275,1.63);
    vec2 turbulence=0.62*vec2(brush(v),brush(w))
      +0.34*vec2(brush(fine*v+vec2(9.1,5.7)),brush(fine*w+vec2(9.1,5.7)));
    return dot(normalize(vec2(a,1.0-a)),turbulence);
  }
  float cliff(vec2 p,float depth){
    vec2 q=p*vec2(7.26,5.1)+u_seed.zy+depth*13.4;
    float groove=brush(q*vec2(1.47,0.38));
    float slab=brush(q+0.67*groove);
    float grain=billow(q*vec2(3.26,2.16)+slab);
    return 0.54*slab+0.46*groove+0.121*grain;
  }
  vec3 rock(vec2 p,float depth,float cloud,vec3 shade,vec3 sky){
    float h=cliff(p,depth);
    vec2 slope=vec2(dFdx(h),dFdy(h))*min(u_resolution.y,720.0);
    float y=dot(normalize(vec3(slope*0.036,1.0)),vec3(-0.38,0.82,0.38));
    float wet=smoothstep(0.44,0.94,y);
    float moss=0.49+0.44*brush(p*vec2(6.4,13.8)+u_seed.xz+h);
    vec3 c=shade*(0.014+0.034*wet)*exp2(4.78*h);
    c+=sky*0.029*wet*moss*exp2(2.47*h+cloud);
    return c;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*drift();
    float aa=0.68/u_resolution.y;
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(aspect/1.78,0.42,1.46);
    vec2 p=framePoint(fn);
    vec2 wind=orbit(t)*reach();
    p.x+=0.007*wind.x;
    vec3 river=gel(u_pal[1]),rockLight=gel(u_pal[2]);
    vec3 pearl=mix(gel(u_pal[3]),vec3(peak3(u_pal[3])),0.53);
    vec3 blue=dye(river,rockLight,0.26);
    vec2 humidity=(texture(u_lightField,fn).rg-0.5)*4.0;
    float mist=humidity.x;
    float impact=p.y+0.328;
    float column=0.211*fit;
    float spray=bell((p.x-column)*3.81)*exp(-7.3*abs(impact))*exp2(mist*1.77);
    float top=smoothstep(-0.36,0.54,p.y);
    vec3 c=u_pal[0]+rock(p,0.0,mist,river,rockLight);
    float wall=brush(p*vec2(4.06,1.67)+u_seed.xw);
    c+=blue*0.011*exp2(3.51*wall)*top;
    c+=pearl*0.023*top*exp2(1.9*mist);
    float spill=0.0;
    float highlight=0.0;
    for(int i=0;i<6;i++){
      float k=float(i);
      vec2 h=hash22(vec2(2.63*k,u_seed.y));
      float broad=i==0?1.04:(i==1?0.48:0.14+0.25*h.x);
      float offset=i==0?0.0:(i==1?0.143:(i==2?-0.27:(i==3?-0.69:(i==4?0.34:-0.14))));
      float drop=clamp(0.565-p.y,0.0,1.01);
      float width=u_p.x*broad*(0.74+0.77*drop)*sqrt(fit);
      float center=column+fit*offset+(h.x-0.59)*0.17*drop*drop;
      float bend=0.016*sin(4.47*drop+1.2*k+t)*drop;
      float flow=0.012*brush(vec2(4.63*p.y,1.2*k+u_seed.z)+0.48*wind);
      float x=(p.x-center+bend+flow)/width;
      // The strand mask and its slope are zero outside these bounds.
      if(abs(x)>3.04 || impact< -0.12)continue;
      float y=sqrt(drop+0.22)*3.16;
      vec2 grid=vec2(18.7*x*sqrt(broad),y)-u_seed.zy+k*4.12;
      float ribbons=brush(grid+0.41*orbit(t+2.05*k));
      float water=fallingWater(grid*vec2(0.53,1.52)+ribbons*0.21,drift()+0.16*k);
      float detail=brush(grid*vec2(2.59,3.28)+0.37*wind+water*0.47);
      float v=abs(x)+0.36*water+0.31*ribbons+0.13*detail;
      float mask=(1.0-smoothstep(0.46,1.09,v))*smoothstep(-0.044,0.014,impact+0.023*detail);
      float textureFlow=brush(vec2(grid.x*0.138,grid.y*1.45)+0.81*orbit(t+1.71*k));
      float body=exp2(ribbons*0.86+water*1.49+detail*0.66*u_complexity+1.14*textureFlow);
      mask*=0.32+0.68*smoothstep(-0.57,0.18,textureFlow+0.78*broad);
      spill+=mask*(0.028+0.159*body)*u_p.y;
      highlight+=mask*bell((water-0.33)*5.6)*body*0.068;
    }
    c+=mix(river,pearl,0.52)*spill+pearl*highlight;
    c+=pearl*0.17*spray*u_p.z;
    c+=pearl*0.048*spot((p-vec2(0.44*fit,0.47))*vec2(2.9,3.61));
    float streambed=0.019*brush(vec2(5.0*p.x,u_seed.w));
    vec2 q=vec2(p.x*14.5,149.0*impact)+u_seed.xy;
    float pool=brush(q+wind)+0.44*brush(2.73*q+2.16*wind);
    float path=bell((p.x-column+0.09*pool)*4.35);
    vec3 poolLight=river*(0.019+0.043*path)+pearl*path*0.111*exp2(2.86*pool)*u_p.w;
    float shore=smoothstep(0.42,0.72,abs(p.x-column));
    c=mix(c,poolLight,1.0-smoothstep(-aa,aa,impact+streambed*shore));
    c+=pearl*spray*bell(17.0*impact)*0.157*u_p.z;
    float plume=humidity.y;
    c+=pearl*0.061*exp2(2.21*plume)*bell((impact-0.009)*12.56)*bell(3.2*(p.x-column))*u_p.z;
    c+=blue*0.036*spray;
    vec3 nearRock=rock(p+vec2(0.24,0.39),1.0,mist,blue,rockLight);
    float ledge=-0.66+0.478*smoothstep(0.26,0.66,abs(p.x)+0.07+0.27*max(0.0,-p.x));
    ledge+=0.156*billow(p*vec2(6.29,4.1)+u_seed.wx);
    float foreground=1.0-smoothstep(-aa,aa,p.y-ledge);
    c=mix(c,u_pal[0]*0.56+nearRock*0.54,foreground);
    float slope=smoothstep(0.12,0.57,abs(fn.y-0.5));
    float y=luma709(c);
    float knee=0.148+0.32*slope;
    return c*(0.83+0.17*slope)/sqrt(1.0+y*y/(knee*knee));
  }
`;
