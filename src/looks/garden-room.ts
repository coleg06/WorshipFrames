// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SIDE_LIGHT } from './side-light.js';

// Dawn beyond an open rock-cut doorway. The tree and the reveal
// interrupt the same light reaching the stone and folded linen.
export const GARDEN_ROOM = SIDE_LIGHT + glsl`
  float throughBranches(vec2 q, float phase,float travel) {
    vec2 grain=vec2(3.19,7.63)*q+u_seed.xz;
    float bend=swingAt(u_seed.w+q.y*2.3,phase,travel);
    float reach=swingAt(u_seed.y+0.71*grain.y,2.0*phase,travel);
    vec2 flow=vec2(0.176*bend,0.173*reach);
    float outer=brush(grain+flow);
    float twigs=brush(2.113*grain-0.93*flow);
    float leaves=brush(grain*4.16+2.7*flow);
    return smoothstep(-0.47,0.32,outer+0.47*twigs+0.23*leaves);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.649,1.643,aspect);
    float scale=1.029+0.078*u_p.x+max(0.127*smoothstep(2.11,4.57,aspect),aspect/4.123-1.021);
    float x=max(1.0-0.366*scale/aspect,0.784-0.233*tall);
    vec2 p=roomCamera(fn,vec2(x,0.505),vec2(1321.0,463.0),scale);
    vec2 m=(p-vec2(1419.0,300.0))/941.0;
    float ring=length(m);
    float t=lightPhase(), motion=boundedTravel(1.91,1.17);
    float bend=swingAt(0.43*u_seed.x,t,motion);
    float movement=swingAt(u_seed.y+2.0,2.0*t,motion);
    vec3 daylight=mix(vec3(1.0,0.689,0.427),gel(u_pal[3]),0.37);
    vec3 snow=mix(vec3(1.0,0.937,0.833),gel(u_pal[3]),0.217);
    vec3 stone=alcoveAt(p,roomFootprint(scale),false,0.493);
    vec3 cool=gel(u_pal[1]);
    vec3 bounce=gel(u_pal[2]);
    // Project the passage as seen from the far wall, then soften
    // the shadow where it travels farther from the sill.
    float linen=smoothstep(591.0,667.0,p.y+0.107*(p.x-1131.0));
    float distanceToWall=max(0.0,1133.0-p.x);
    // The rough reveals are slanted. Below the lintel the round
    // stone cuts into the lower right of the sunlit opening.
    float jamb=p.x+0.231*(p.y-232.0);
    float east=1518.0+0.069*(p.y-241.0)-103.0*smoothstep(352.0,516.0,p.y);
    float west=1119.0+31.0*(1.0-smoothstep(159.0,309.0,p.y))+9.0*bell((p.y-443.0)/59.0);
    float door=smoothstep(west-9.0,west+16.0,p.x)*(1.0-smoothstep(east-17.0,east+13.0,p.x));
    float lintel=p.y+0.057*(p.x-1321.0);
    door*=smoothstep(142.0,183.0,lintel)*(1.0-linen);
    float intensity=luma709(stone);
    float face=smoothstep(0.0027,0.093,intensity);
    float air=0.311+1.21*u_p.y;
    float sun=air*(0.793+0.153*bend+0.083*movement);
    float rim=bell((jamb-1133.0+11.0*movement)/63.0);
    vec2 normal=normalize(vec2(0.528,1.0));
    float line=dot(m,normal);
    float lightWidth=0.123+0.013*movement+0.044*u_p.w;
    // Penumbra of leaves across the bench. A distinct beam, seen
    // through the opening, is sampled at three depths in the air.
    vec2 ground=vec2(1.13*m.x+(m.y-0.51)*0.73,1.64*m.y);
    float across=throughBranches(ground,t,motion);
    float dapple=0.0;
    for(int i=0;i<3;i++) {
      float u=(float(i)-1.0)*0.091;
      vec2 samplePos=vec2(m.x+u*line,line*(1.0+u)+0.259*u);
      dapple+=throughBranches(samplePos,t,motion)/3.0;
    }
    float crossing=bell((line-0.158-0.041*bend)/(0.32+0.063*abs(m.x)));
    float shaft=bell((line+0.063-0.011*movement)/(lightWidth+0.04*abs(m.x)));
    shaft*=smoothstep(-0.803,-0.19,m.x)*(1.0-smoothstep(0.05,0.093,m.x));
    float shade=mix(dapple,across,linen);
    float leaves=mix(1.0,0.147+0.853*shade,u_p.z);
    float beam=leaves*(0.247+0.911*crossing+0.313*rim);
    float entrance=door*smoothstep(0.021,0.27,intensity);
    // Shade follows the surface receiving it. Keep the green of
    // the orchard, the blue of the far hills and the pale linen
    // separate instead of putting all three under one orange wash.
    vec3 c=roomLight(stone,0.311)*(0.413+0.041*face);
    c+=stone*daylight*sun*(0.134+face*beam)*(1.0-0.441*entrance);
    c+=stone*bounce*linen*(0.103+0.071*across);
    c+=cool*(0.00117+0.0021*shade)*(1.0-face);
    float scatter=(0.00087+0.0053*shade)*air*crossing*exp(-distanceToWall/561.0);
    float veil=0.029*sun*u_p.w*shaft*(0.413+0.917*dapple);
    float dust=sideDust(m,normal,-0.037,0.771,motion,t,opticalPixel()/scale);
    float litDust=dust*sun*shaft*(0.079+u_p.w)*smoothstep(0.012,0.076,intensity);
    c+=snow*(scatter+veil+litDust)*(1.0-0.961*linen)*(1.0-0.827*door);
    vec3 haze=mix(vec3(0.179,0.421,0.917),cool,0.259);
    c+=haze*(1.0-face)*(0.0013+0.171*c);
    vec3 outside=stone*mix(vec3(0.933,0.981,1.031),daylight,0.193)*(0.239+0.299*sun);
    outside+=haze*0.0071*bell((p.y-414.0)/78.0);
    c=mix(c,outside,entrance);
    // Recover the actual ridge line and the upper branches in the
    // highlights of the negative. Only the brightest, nearly neutral
    // patch of sky radiates. It scatters into a wider amber veil.
    float horizon=bell(m.y/0.031)*bell(m.x/0.083);
    float clear=door*smoothstep(0.481,0.899,intensity);
    vec3 diffuse=negativeAt(clamp(p,vec2(1.0),vec2(1635.0,904.0)),clamp(roomFootprint(scale),8.61,32.0));
    float core=clear*pow(clamp(diffuse.b,0.0,1.0),4.27)*horizon;
    float glow=clear*bell(ring/0.097);
    vec3 amber=mix(vec3(1.0,0.413,0.151),gel(u_pal[3]),0.219);
    c+=amber*sun*(0.457*glow+0.293*clear*horizon);
    c+=snow*sun*core*0.843;
    float rimLight=(0.183-0.084*tall)*smoothstep(0.779,0.979,fn.y)+0.201*smoothstep(0.817,1.0,1.0-fn.y);
    float shoulder=mix(0.167,0.139,tall)+rimLight;
    shoulder+=sun*(0.931*core+(0.179-0.157*tall)*glow);
    float y=luma709(c)/shoulder;
    return c*inversesqrt(1.0+y*y);
  }
`;
