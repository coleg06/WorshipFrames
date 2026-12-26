// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { glsl } from './shared.js';

// A long lens across the olive hills. The land stays fixed. Different
// winds move the cirrus in front of the sun and the fog below the ridge.
export const OLIVE_DAWN = LOCATION + glsl`
  float daylight(vec3 c) {
    // The copper sky, the blue ridges, and backlit leaves all meet
    // in this photograph. Keep the actual skyline, including twigs.
    return smoothstep(0.139,0.417,c.r+0.417*(c.r-c.b));
  }
  // Adjacent cloud decks cross at different times. Measure distance
  // from each deck's initial position and actual elapsed seconds so
  // even speeds that share the same winding keep distinct travel.
  float current(vec2 p,float travel,float lead){
    float phase=cycle();
    float turns=max(1.0,max(u_wind,u_osc));
    float span=u_loopSec*u_speed/(20.0*turns);
    vec2 origin=fract(vec2(lead,lead+0.5));
    vec2 age=fract(origin+phase)-origin;
    // Change an air mass only while its contribution is zero.
    vec2 pass=mod(floor(origin+phase),turns);
    float swap=0.5-0.5*cos(TAU*(phase+lead));
    vec2 weights=normalize(vec2(swap,1.0-swap));
    p+=u_seed.xy;
    vec2 wind=vec2(1.0,0.071)*travel*span;
    return dot(weights,vec2(hazePatch(p+vec2(19,31)-age.x*wind+pass.x*vec2(7,23)),
                            hazePatch(p-age.y*wind+pass.y*vec2(13,11))));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float lens=coverage(aspect)*1.01;
    vec2 edge=0.5*vec2(aspect/gate,1.0)/lens;
    // On a portrait wall the optical halo can fill the entire text
    // line. Keep the disc near the right edge and leave cool air below.
    float narrow=1.0-smoothstep(0.731,1.371,aspect);
    vec2 axis=clamp(vec2(0.789-0.037*narrow,0.409),edge,1.0-edge);
    vec2 q=filmGate(fn,lens,axis);
    vec2 p=metres(q);
    float pixel=filmPixel()/lens;
    vec3 plate=landscapeAt(q,941.0*pixel);
    float sky=daylight(plate);
    float foreground=1.0-smoothstep(0.013,0.077,luma709(plate));
    float land=(1.0-sky)*smoothstep(0.229,0.391,q.y);
    vec2 sun=vec2(0.871,0.416-0.113*u_p.z);
    vec2 d=p-metres(sun);
    float r=length(d);
    vec2 bearing=d/max(r,pixel*0.71);
    float diffusion=0.147+0.853*u_p.y;
    float power=0.193+1.517*u_p.w;

    // Project the breaks in a high cloud deck into the sky. A bank of
    // haze near the viewer scatters this light, but the ridge blocks
    // it from reaching the shadowed slopes on this side of the valley.
    float altitude=max(0.0,-d.y);
    float azimuth=d.x/(0.081+altitude);
    float shade=brush(vec2(azimuth*1.971,1.177)+u_seed.zx);
    float scud=current(vec2(azimuth*0.973,0.313),0.741,0.381);
    float lacing=brush(vec2(azimuth*5.139,0.67)+u_seed.wz);
    float breakup=(0.07+0.29*u_complexity)*lacing+0.39*scud;
    float opening=smoothstep(-0.571,0.511,shade+breakup);
    float forward=exp(-2.18*r);
    float overRidge=smoothstep(-0.019,0.037,0.362-sun.y);
    float shafts=opening*forward*smoothstep(0.013,0.119,altitude)*u_p.x*overRidge;

    vec2 deck=p*vec2(2.917,23.57);
    float cloud=current(deck,2.713,0.049);
    float threads=current(deck*vec2(2.117,2.963)+0.39*cloud,5.43,0.317);
    float ice=smoothstep(-0.173,0.519,cloud+0.431*threads);
    float path=1.0+diffusion*(0.317+0.917*ice);
    float light=exp(-path*(0.757+0.071*threads));
    vec3 copper=mix(vec3(1.0,0.374,0.121),gel(u_pal[2]),0.131);
    vec3 golden=mix(vec3(1.0,0.681,0.301),gel(u_pal[3]),0.13);
    vec3 quartz=vec3(1.0,0.934,0.811);
    vec3 air=mix(vec3(0.333,0.347,0.617),gel(u_pal[1]),0.13);

    // Below the cool inversion the sunlight grazes the higher tops,
    // while the valley floor remains in the shadow of the next hill.
    vec3 c=skylight(plate,0.187)*vec3(0.751,0.813,0.923);
    float elevation=0.369-0.041*bell((q.x-0.367)*4.1)-q.y;
    float veil=current(p*vec2(5.791,31.719),2.911,0.081);
    float eddy=current(p*vec2(11.81,83.67)+0.37*veil,5.713,0.451);
    float bank=bell((elevation+0.081+0.023*veil)*9.83);
    float hillside=smoothstep(0.0,0.041,plate.b-plate.r);
    float fog=bank*land*hillside*exp2(0.91*veil+0.637*eddy);
    float slope=smoothstep(-0.59,0.871,0.64*veil+0.931*current(p*3.17,1.91,0.273));
    c*=mix(0.667+0.469*slope*power,0.271+0.41*light+0.147*threads,sky);
    c+=mix(air,golden,0.893*forward)*fog*(0.027+0.043*diffusion);
    float glen=bell((q.y-0.461+0.149*(q.x-0.59)+0.013*eddy)/0.076);
    float glimmer=bell((d.x+0.083+0.063*veil)/0.314)*glen;
    c+=copper*fog*glimmer*power*(0.039+0.049*light)*overRidge;

    // Only the sides of leaves that see the sky acquire a hot rim.
    vec2 toward=-bearing*vec2(1.0/gate,1.0);
    vec3 edgeLight=landscapeAt(q+toward*max(0.00291,pixel),max(3.1,pixel*941.0));
    float rim=max(0.0,daylight(edgeLight)-sky)*mix(0.1,1.0,plate.r*3.0);
    float branch=1.0-smoothstep(0.23,0.387,q.y);
    c+=golden*power*rim*branch*(0.031+0.107*light)*overRidge;
    c+=copper*plate.r*(0.073+0.781*slope)*power*(1.0-sky)*(1.0-hillside);
    float sunward=bell(d.y/(0.109+0.113*diffusion))*bell(d.x/0.893);
    c+=sky*copper*(0.071+0.139*threads+0.089*ice)*sunward*power;
    // Compress diffuse light before adding the solar disc and lens scatter.
    float y=luma709(c);
    float roll=0.101-0.007*narrow+0.341*smoothstep(0.729,0.997,fn.y);
    c*=roll*(1.0-exp(-y/roll))/max(y,0.00001);
    float rays=shafts*sky*power*(0.097+0.241*light);
    c+=mix(copper,golden,0.473)*rays*(1.0-0.43*narrow);
    float radius=0.0113;
    float blur=0.00373+pixel*0.917+0.00437*ice;
    float limb=length(d*vec2(1.0,1.129-0.071*overRidge));
    float disc=1.0-smoothstep(radius-blur,radius+blur,limb);
    float closeGlow=bell(length(d*vec2(0.971,1.039))/(0.021+0.023*diffusion));
    float wideGlow=bell(length(d*vec2(0.671,1.49))/(0.103+0.107*diffusion))*(1.0-0.433*narrow);
    float halo=(sky+0.237*land*overRidge)*(1.0-0.71*foreground);
    c+=power*halo*(copper*0.189*wideGlow+golden*closeGlow*0.584)*(0.331+light);
    // A long, shallow path through the haze scatters the last light
    // parallel to the ridge. A much smaller halo crosses its edge.
    float band=spot(d/vec2(0.217+0.164*diffusion,0.043+0.033*diffusion));
    float panoramic=smoothstep(2.07,4.27,aspect);
    float horizon=(0.073+0.133*light)*mix(1.0,0.21,narrow)*(1.0-0.62*panoramic);
    c+=mix(copper,golden,0.431)*band*horizon*power*halo;
    c+=golden*power*bell(r/0.0237)*(0.109+0.198*light)*overRidge;
    // A little light leaks across the foreground ridge in the lens.
    c+=golden*power*land*(0.157*closeGlow+0.024*wideGlow)*overRidge;
    c+=mix(golden,quartz,0.671)*(0.783+1.93*light)*disc*sky*power;
    return c*(1.0-0.137*panoramic);
  }
`;
