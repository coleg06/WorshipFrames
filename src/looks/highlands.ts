// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Heights and projected silhouettes in units of frame height. Each octave
// changes both the slope and the shape of the skyline. The camera travels
// farther against nearby ridges than against distant summits.
export const TERRAIN = RADIANCE + glsl`
  float ridge(float x, float layer) {
    vec2 q=vec2(x,layer*6.31)+u_seed.zy;
    float f=0.0, a=0.60;
    for(int k=0;k<7;k++){
      f+=a*(0.27-abs(brush(q)));
      a*=0.49+u_complexity*0.09;
      q=mat2(1.92,0.84,-0.84,1.92)*q+vec2(10.2,0.6);
    }
    return f;
  }

  // Fine boughs, irregular crowns and negative space between tree tops.
  float forest(vec2 p, float pitch, float seed, float aa) {
    vec2 q=p*pitch;
    float cell=floor(q.x);
    vec2 h=hash22(vec2(cell,seed)+u_seed.xy);
    float x=fract(q.x)-0.5+0.21*(h.x-0.5);
    float y=q.y/(1.15+2.62*h.y);
    float branch=0.5+0.5*sin((64.0+23.0*h.y)*y+seed+8.0*h.x-8.0*abs(x));
    float width=(0.23+0.245*branch)*(1.0-y)+0.061*brush(q*vec2(17.0,9.0))*smoothstep(0.0,0.29,1.0-y);
    float b=max(0.014,aa*pitch*0.56);
    return (1.0-smoothstep(width-b,width+b,abs(x)))*(1.0-smoothstep(0.92,1.0,y));
  }

  vec3 sunGlow(vec2 ray,vec3 light,float radius) {
    float d=length(ray);
    float w=0.0012+0.7/u_resolution.y;
    float disk=1.0-smoothstep(radius-w,radius+w,d);
    vec3 core=mix(light,vec3(peak3(light)),0.66);
    return 2.1*core*disk+light*(0.80*exp(-35.0*d)+0.032*bell(d*5.6));
  }
`;

// One height per screen column and ridge. Six skyline profiles cost
// 6 × width evaluations instead of 6 × width × height. Ripples shift the
// reflected ray sideways, so that small area still samples the terrain
// continuously at the distorted x coordinate.
const PROFILE = glsl`
  float layerX(float x, float k, float camera) {
    float near=k/5.0;
    return x+0.012*camera*(0.15+near*near);
  }
  float profile(float x, float k) {
    return ridge(x*terrainScale()*(0.83+0.14*k)+k*0.9+variant*4.76,k+1.0);
  }
  // Pack the signed height into two normalized components. The coarse
  // digit is exactly representable on the selected texture format.
  #ifdef WF_RGBA8
    const float radix=255.0;
  #else
    const float radix=256.0;
  #endif
`;

const SKYLINES = glsl`
  uniform float u_frameAspect;
  vec3 renderLook(vec2 uv, vec2 fn) {
    float k=floor(gl_FragCoord.y);
    float camera=sin(u_theta*max(u_osc,u_wind))*min(1.2,u_R);
    float x=layerX((fn.x-0.5)*u_frameAspect,k,camera);
    float digits=(0.5+0.25*profile(x,k))*radix;
    return vec3(floor(digits)/radix,fract(digits),0.0);
  }
`;

const PASS = glsl`
  vec3 valley(vec2 fn,float sunX,float summit,float mist,float shafts,
              float water,float ripples,float mirror,float snow){
    float scale=terrainScale();
    float t=u_theta*max(u_osc,u_wind);
    float phase=max(u_osc,u_wind)*u_phase;
    vec2 camera=orbit(t)*min(1.2,u_R);
    vec2 p=framePoint(fn);
    float px=1.0/u_resolution.y, aspect=u_resolution.x/u_resolution.y;
    float originalY=p.y;
    float depth=max(0.0,water-p.y);
    float ripple=0.0;
    if(depth>0.0){
      vec2 lake=vec2(p.x*9.7,1.0/(0.24+depth)*13.0);
      ripple=brush(lake+0.31*camera+u_seed.xy)+0.6*brush(lake*2.61-0.62*camera);
      p.y=water+depth+depth*ripples*ripple*0.265;
      p.x+=depth*ripple*ripples*0.053;
    }
    float horizon=water< -0.5 ? (variant<0.5 ? -0.226 : -0.114) : water+0.071;
    vec2 sun=vec2(aspect*sunX,horizon+0.078+0.017*sin(t));
    vec2 r=p-sun;
    float d=dot(r,r);
    float light=exp(-d*8.7);
    float height=max(p.y-horizon,0.0);
    vec3 shade=gel(u_pal[1]), sunset=gel(u_pal[2]), gold=gel(u_pal[3]);
    float neutral=luma709(shade);
    shade*=0.30/max(0.30,neutral);
    sunset*=0.43/max(0.43,luma709(sunset));
    vec2 skyP=p*vec2(2.08,10.7)+u_seed.zw+vec2(variant*2.72,variant*5.3);
    float skyNoise=stream(skyP+0.75*brush(skyP*0.66),vec2(1.4,-0.11),phase);
    float veil=smoothstep(-0.06,0.47,skyNoise);
    vec3 air=mix(sunset,shade,smoothstep(0.0,0.45,height+0.045*skyNoise));
    vec3 c=u_pal[0]+air*(0.039+0.089*exp(-height*5.3));
    c+=sunset*(0.034+0.072*light)*veil;
    c+=gold*light*(0.041+0.048*veil);
    c+=sunGlow(r,gold,0.019)*(0.98-0.82*veil);
    float ray=atan(r.x,-r.y+0.0001);
    float shaftsField=0.5+0.5*brush(vec2(12.0*ray,u_seed.w)+0.22*camera);
    float rays=exp(-abs(r.x)*3.5)*shaftsField*shafts*(1.0-smoothstep(-0.14,0.0,r.y));
    for(int i=0;i<6;i++){
      float k=float(i), near=k/5.0;
      float x=layerX(p.x,k,camera.x);
      vec2 digits=texelFetch(u_lightField,ivec2(int(gl_FragCoord.x),i),0).rg;
      float n=4.0*(digits.x-0.5+digits.y/radix);
      if(depth>0.0)n=profile(x,k);
      float shoulder=abs(x-sun.x*0.65);
      float heightGain=0.24+0.77*smoothstep(0.0,0.79,shoulder);
      float sweep=0.058*sin(x*3.9+0.67*u_seed.x+2.54*k+2.16*variant);
      if(variant==1.0)sweep+=0.08*sin(x*2.1+k*1.22);
      float y=horizon-(variant==0.0?0.047:0.067)*k+summit*(n*0.86+heightGain*0.49-0.17)+sweep;
      y+=near*near*((variant==0.0?0.30:0.20)*smoothstep(0.22,0.56,abs(fn.x-0.5))-0.034);
      float z=p.y-y;
      float fogDistance=exp(-near*2.15);
      float cover=1.0-smoothstep(-px,px,z);
      if(i>=3 && z>-px){
        float pitch=121.0-20.0*k+19.0*u_complexity+7.0*variant;
        if (z*pitch<3.78) {
          float tree=forest(vec2(x,z),pitch,6.3*k,px);
          tree=max(tree,forest(vec2(x+0.15,z),pitch*1.51,1.8*k,px));
          cover=max(cover,tree*smoothstep(0.0,0.047,summit));
        }
      }
      // Valley mist is lit through the previous ridge. A warm edge recedes
      // into a cool face, with long narrow gullies cut into the snow.
      float slope=exp(-max(0.0,-z)*11.0);
      float illumination=exp(-abs(r.x)*3.5)*exp(-near*1.2);
      vec3 stone=shade*(0.005+0.081*fogDistance)+u_pal[0]*(0.28+0.4*near);
      stone+=sunset*fogDistance*(0.015+0.055*slope+0.055*light);
      if(snow>0.0 && i<3 && cover>0.0){
        vec2 rock=vec2(x-0.66*z+0.008*brush(p*62.0),p.y)*scale;
        float gully=0.25+0.84*billow(rock*vec2(14.8,3.9)+k*7.0);
        float cap=smoothstep(0.0,0.095,z+0.055+0.10*n+0.071*gully);
        stone+=mix(shade,gold,0.62)*cap*max(gully,0.0)*snow*0.34;
      }
      float bank=brush(vec2(x*5.2,p.y*22.0)+u_seed.xz+0.54*camera+8.1*k);
      float vapour=mist*bell((z+0.063+0.032*bank)/0.049)*(0.21+0.79*pow(max(0.0,bank+0.61),2.0));
      stone+=gold*illumination*(0.061*slope+0.089*vapour);
      stone+=mix(shade,sunset,0.48)*vapour*fogDistance*0.112;
      c=mix(c,stone,cover);
      c+=gold*(rays*0.036+0.016*illumination*mist*light)*(1.0-near*0.69);
    }
    c+=gold*(0.027*light+0.066*exp(-d*85.0))*mist;
    if(depth>0.0){
      vec3 reflection=(c/(1.0+0.96*luma709(c)))*mirror+shade*0.019+u_pal[0];
      float streak=bell((p.x-sun.x)/(0.026+depth*0.44));
      reflection+=gold*streak*(0.038+1.17*smoothstep(0.38,0.80,ripple))*ripples;
      c=mix(c,reflection*(0.83+0.26*ripple),smoothstep(0.0,px*2.0,water-originalY));
    }
    float film=1.0-0.37*smoothstep(0.34,0.79,neutral);
    film*=0.63+0.37*smoothstep(0.54,1.67,aspect);
    return c*mix(film,1.0,0.78*smoothstep(0.35,1.1,luma709(c)));
  }
`;

function mountainScene(scale: string, variant: number, scene: string) {
  const settings = `float terrainScale(){ return ${scale}; }
const float variant=${variant}.0;
`;
  const base = TERRAIN + settings + PROFILE;
  return {
    lightProfileRows: 6,
    lightSource: base + SKYLINES,
    fragmentSource: base + PASS + scene,
  };
}

export const DAYBREAK = mountainScene('2.42', 0, glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    return valley(fn,u_p.x,u_p.y,u_p.z,u_p.w,-1.0,0.0,0.0,0.0);
  }
`);
export const MISTY_RIDGES = mountainScene('u_p.z', 1, glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    return valley(fn,-0.21,u_p.x*0.83,u_p.y,0.39,-1.0,0.0,0.0,0.18)*(0.44+0.58*u_p.w);
  }
`);
export const ALPINE_LAKE = mountainScene('2.4', 2, glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    return valley(fn,-0.26,u_p.x*1.85,u_p.w,0.06,-0.195,u_p.z,u_p.y,0.96);
  }
`);
export const MOUNTAIN_LAKE = mountainScene('2.15', 3, glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    return valley(fn,0.15,0.25,u_p.w,0.45,u_p.x-0.56,u_p.y*0.052,0.42+u_p.z*0.56,0.15);
  }
`);
