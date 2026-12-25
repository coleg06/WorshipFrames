// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Light transport through the bank is evaluated at half size. The full
// pass samples this buffer back towards the sun for atmospheric scattering.
const AIR = RADIANCE + glsl`
  vec2 cloudSun(bool dawn) {
    float aspect=u_resolution.x/u_resolution.y;
    float x=dawn ? -0.235 : 0.267;
    float horizon=dawn ? u_p.x : 0.67*u_p.x;
    float t=u_theta*max(u_osc,u_wind);
    return vec2(x*aspect,horizon+0.054+0.012*sin(t));
  }
  vec3 cloudGel(){
    vec3 key=gel(u_pal[1]);
    return key*min(1.0,0.31/max(0.01,luma709(key)));
  }
`;

const BANKS = AIR + glsl`
  vec3 cloudscape(vec2 fn,bool dawn){
    vec2 p=framePoint(fn);
    float phase=u_phase*max(u_wind,u_osc), t=phase*TAU;
    vec2 wind=orbit(t)*min(u_R,1.2);
    vec2 r=p-cloudSun(dawn);
    float haze=dawn ? u_p.y : u_p.w;
    float bulge=dawn ? 0.44*haze : u_p.y;
    vec3 night=cloudGel(), sunset=gel(u_pal[2]), light=gel(u_pal[3]);
    sunset*=min(1.0,0.38/max(0.01,luma709(sunset)));
    float sunlit=exp(-abs(r.x)*2.66);
    float y=r.y+0.084;
    float sky=exp(-4.9*max(0.0,y));
    vec2 skyP=p*vec2(2.1,dawn ? 14.2 : 7.2)+u_seed.xy+wind*0.084;
    float wisp=stream(skyP+0.4*brush(skyP*1.3),vec2(1.2,0.13),phase+0.14);
    vec3 c=u_pal[0]+night*(0.034+0.034*sky);
    c+=sunset*(0.019+0.145*sky)*exp2(1.32*wisp);
    c+=light*sunlit*(0.165*sky+0.046*bell(r.y*8.3));
    float corona=(0.67*exp(-31.0*length(r))+1.54*(1.0-smoothstep(0.012,0.019,length(r))));
    c+=light*corona;
    if(dawn){
      // Crepuscular rays pass through small clearings on the horizon.
      float polar=atan(r.x,max(0.01,r.y));
      float aperture=brush(vec2(polar*6.1,u_seed.w)+wind*0.44);
      aperture+=0.55*brush(vec2(polar*18.5,u_seed.w)+wind*0.35);
      c+=light*0.147*u_p.z*max(aperture+0.48,0.0)*bell(length(r)*2.5)*smoothstep(0.02,0.16,r.y)*(0.83+wisp*0.6);
      for(int i=0;i<6;i++){
        float k=float(i);
        float horizon=0.072*brush(vec2(p.x*2.5+u_seed.z,k*9.3));
        horizon+=0.021*billow(vec2(p.x*6.3+u_seed.w,k*4.72));
        float v=y+0.061*k-horizon-0.082*abs(r.x);
        float bank=billow(p*vec2(3.6,23.0)+u_seed.xz+wind*0.34+6.41*k);
        float mask=1.0-smoothstep(-0.009,0.008,v);
        vec3 slope=(night*0.09+sunset*0.077+light*0.091*sunlit)*exp(-0.72*k);
        c=mix(c,slope+u_pal[0],mask);
        float scatter=bell((v+0.039+bank*0.076)*20.0)*haze*exp(-0.37*k);
        c+=(sunset*0.087+light*0.16*sunlit)*scatter;
      }
      return c;
    }
    for(int i=0;i<6;i++){
      float k=float(i),z=k*0.20;
      float h=0.062+0.48*z*z;
      float level=(y+z*z*0.45+0.036*sin(p.x*4.0+5.41*k+u_seed.x))/h;
      // The envelope and its slope reach zero before the early exit.
      float envelope=1.0-smoothstep(0.49,1.41,level);
      if(envelope<=0.0)continue;
      vec2 q=vec2(p.x/h,level)*vec2(1.45,1.92)+u_seed.zy+k*8.73;
      q+=wind*vec2(0.21+0.16*z,0.08);
      vec2 curl=vec2(brush(q*0.89+wind*0.41),brush(q.yx*0.85-0.21*wind));
      q+=0.24*curl;
      float field=billow(q*1.96)+0.23*curl.x;
      float mass=0.16-level+bulge*1.65*field;
      float cover=envelope*smoothstep(-0.22,0.15,mass);
      vec2 dir=vec2(-0.38*tanh(r.x*4.7),0.49);
      float occluder=0.16-level-0.24+bulge*1.65*(billow(q*1.96+dir)+0.23*curl.x);
      float facing=clamp(0.39+1.13*(mass-occluder),0.0,1.0);
      float rim=exp(-2.9*max(0.0,occluder+0.19*mass));
      float depth=exp(-1.55*max(0.0,mass));
      float bounce=exp(-(0.94+3.5*z)/max(haze,0.29));
      vec3 bank=night*(0.012+0.093*depth)+0.013*sunset;
      bank+=sunset*(0.032+0.105*rim)*depth*facing;
      bank+=mix(sunset,light,0.77)*sunlit*rim*depth*(0.19*facing+0.15*bell(6.1*mass));
      bank+=(sunset+light*sunlit)*bounce*0.18;
      c=mix(c,bank,cover);
    }
    return c;
  }
`;

const SCATTERING = AIR + glsl`
  vec3 scatteredLight(vec2 fn,bool dawn){
    vec2 p=framePoint(fn);
    vec2 sun=cloudSun(dawn);
    vec2 ray=sun-p;
    vec2 delta=ray*vec2(u_resolution.y/u_resolution.x,1.0);
    float energy=dawn ? u_p.w : u_p.z;
    float shaft=dawn ? u_p.z : 0.42;
    vec3 key=gel(u_pal[3]);
    vec3 c=wfUnpackRadiance(texture(u_lightField,fn).rgb);
    float transmission=0.0;
    for(int i=1;i<=18;i++){
      float z=float(i)/19.0;
      vec3 air=wfUnpackRadiance(texture(u_lightField,fn+delta*z*0.93).rgb);
      transmission+=smoothstep(0.076,0.34,luma709(air))/18.0;
    }
    float beam=bell(length(ray)*2.62);
    float vapor=shaft*transmission*transmission*beam;
    vec3 luster=key*(0.15*vapor+0.044*beam)*energy;
    // Fine silver lining from the direction of the incident light.
    vec2 stepUV=delta/(length(ray)+0.015)*0.0064;
    vec3 lit=wfUnpackRadiance(texture(u_lightField,fn+stepUV).rgb);
    float edge=max(0.0,luma709(lit-c));
    vec2 wind=orbit(u_theta*max(u_wind,u_osc))*min(1.0,u_R);
    float flake=brush(p*147.0+u_seed.wz+wind);
    c+=key*edge*0.61*(0.68+0.44*flake);
    c*=0.71+0.37*energy+flake*0.045;
    float portrait=1.0-smoothstep(0.56,1.56,u_resolution.x/u_resolution.y);
    float exposure=(0.67-0.22*portrait)*(1.0-0.43*smoothstep(0.34,0.77,luma709(gel(u_pal[1]))));
    if(dawn)exposure*=0.86;
    return (c+luster)*mix(exposure,1.0,smoothstep(0.32,0.88,luma709(c)));
  }
`;
export const CLOUD_BANKS = BANKS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return wfPackRadiance(cloudscape(fn,false));}
`;
export const CLOUD_SEA = SCATTERING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return scatteredLight(fn,false);}
`;
export const DAWN_BANKS = BANKS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return wfPackRadiance(cloudscape(fn,true));}
`;
export const DAWN = SCATTERING + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){return scatteredLight(fn,true);}
`;
