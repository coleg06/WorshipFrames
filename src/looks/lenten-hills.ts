// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';

// The foreground stays rooted to the screen. Moving air at two depths
// modulates transmission through the valley, and the light on the ridge.
const HOLY_LAND = SMALL_REFLECTORS + glsl`
  vec3 hillsideExposure(vec3 c,vec2 fn) {
    float off=abs(fn.x-0.5);
    float top=smoothstep(0.71,1.0,fn.y);
    float shoulder=0.113+0.53*top+0.163*smoothstep(0.37,0.53,off);
    float level=luma709(c)/shoulder;
    return c*inversesqrt(1.0+level*level);
  }
  float valleyAir(vec2 p,float wind,float high) {
    vec2 q=p*vec2(0.00393,0.01413)+u_seed.yw;
    float back=billow(q+vec2(0.57*wind,0.091*high));
    float near=brush(2.137*q+vec2(1.19*wind,0.179*high));
    return exp2(1.491*back+0.47*near);
  }
`;

export const OLIVE_GROVE = HOLY_LAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 gate=closeUp(fn,vec2(1229.0,411.0),1.007+0.173*u_p.x);
    vec2 p=gate.xy;
    float t=lightPhase(),span=boundedTravel(1.797,1.113);
    float breeze=swingAt(u_seed.x,t,span);
    float ridge=swingAt(1.971*u_seed.y,t,span);
    float air=swingAt(0.89*u_seed.w,t*2.0,span);
    vec3 glass=negativeAt(p,gate.z);
    vec3 base=negativeAt(p,max(gate.z,19.71));
    vec3 blue=mix(vec3(0.167,0.471,1.0),gel(u_pal[2]),0.347);
    vec3 sky=mix(vec3(1.0,0.493,0.17),gel(u_pal[3]),0.213);
    float value=luma709(glass);
    float edge=value-luma709(base);
    float grove=1.0-smoothstep(1127.0,1323.0,p.x+0.647*max(0.0,p.y-523.0));
    float field=bell((p.y-543.0+0.061*(p.x-819.0))/111.0);
    float valley=valleyAir(p,breeze,air);
    // A pool of light passes behind the nearer tree. The exposed
    // slivers of sky warm before the silhouetted branches do.
    float dusk=bell((p.y-376.0+27.0*ridge)/117.0)*(1.0-smoothstep(37.0,593.0,p.x));
    float opening=smoothstep(0.019,0.063,value);
    float cool=0.73+0.191*ridge+0.307*air;
    float forward=bell((p.x-743.0+0.473*p.y-373.0*breeze)/519.0);
    vec3 c=roomLight(glass,0.217)*(0.597+0.437*cool+0.371*forward);
    c+=sky*dusk*opening*(0.037+0.147*u_p.w)*(1.0+0.613*ridge);
    c+=blue*field*grove*(0.057+0.913*u_p.y)*valley*(0.021+0.039*forward);
    // Silver olive leaves turn to the sky in small groups. Select the
    // bright exposed ridges, never the smooth sky between branches.
    vec2 canopy=p*vec2(0.023,0.019)+u_seed.xw;
    float branches=brush(canopy+vec2(air,breeze)*0.417);
    float catchLight=smoothstep(-0.03,0.713,branches+0.17*ridge);
    float crown=1.0-smoothstep(157.0,373.0,p.y);
    float face=smoothstep(937.0,1317.0,p.x);
    float silver=max(0.0,edge)*(1.19*crown+0.711*face);
    c+=mix(blue,vec3(0.73,0.89,1.0),0.63)*silver*catchLight*(0.31+2.91*u_p.z);
    c+=glass*face*bell((p.y-267.0-173.0*ridge)/173.0)*u_p.w;
    return hillsideExposure(c,fn);
  }
`;

export const WILDERNESS = HOLY_LAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 gate=closeUp(fn,vec2(1287,223),1.003+0.159*u_p.x);
    vec2 p=gate.xy;
    float t=lightPhase(),span=boundedTravel(1.85,1.071);
    float warm=swingAt(u_seed.z,t,span);
    float veil=swingAt(1.137*u_seed.w,t,span);
    float east=swingAt(0.853*u_seed.x,2.0*t,span);
    vec3 rock=negativeAt(p,gate.z);
    vec3 base=negativeAt(p,max(31.0,gate.z));
    vec3 sun=mix(vec3(1.0,0.461,0.139),gel(u_pal[3]),0.113);
    vec3 dust=mix(vec3(0.417,0.491,0.771),gel(u_pal[1]),0.313);
    // The nearer slope silhouettes the dust suspended in the valley.
    // Separate the warm face of the limestone from the cool shade.
    float edge=rock.r-base.r;
    float ochre=smoothstep(0.035,0.297,rock.r-rock.b);
    float line=p.x+0.911*max(0.0,p.y-0.191*p.x);
    float near=smoothstep(1287.0,1527.0,line);
    float ridge=bell((p.y-211.0+37.0*veil)/139.0);
    float road=bell((p.x-239.0)/173.0)*smoothstep(461.0,767.0,p.y);
    float sunlit=smoothstep(0.031,0.213,base.r);
    float veilLight=valleyAir(p,veil,east);
    float flank=bell((p.y+0.63*p.x-1207.0+231.0*east)/311.0);
    float path=bell((p.x+0.913*p.y-851.0+331.0*warm)/319.0);
    float air=(1.0-near)*(0.21+0.791*sunlit)*veilLight;
    float shadow=brush(p*vec2(0.00197,0.00317)+u_seed.yz+vec2(0.71*warm,0.313*east));
    float shift=0.819+0.37*shadow+0.219*warm;
    vec3 c=roomLight(rock,0.151)*(0.43+0.463*shift+0.311*path);
    c+=sun*ochre*(0.057+0.393*u_p.y)*(0.31+0.819*flank)*shift*rock.r;
    c+=dust*(0.009+0.149*u_p.z)*air*ridge;
    c+=sun*near*flank*max(0.0,edge)*u_p.w*1.193;
    c+=rock*(0.091+0.811*u_p.w)*(road*path+flank*near*0.579);
    return hillsideExposure(c,fn);
  }
`;
