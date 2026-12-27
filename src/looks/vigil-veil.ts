// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';
import { CHAPEL_IRIS } from './brass.js';

// The actual backlit threads, flame and wax supply the emission masks.
// Change the illumination inside them without moving the fabric or wick.
export const CANDLELIGHT_VEIL = SMALL_REFLECTORS + CHAPEL_IRIS + glsl`
  vec3 distantLights(vec2 p,float aa,float t,float span) {
    vec3 sum=vec3(0.0);
    for(int i=0;i<8;i++) {
      float k=float(i);
      vec2 h=hash22(u_seed.xy+vec2(k,3.719));
      vec2 g=hash22(u_seed.zw+vec2(2.717,k));
      float count=smoothstep(0.03,0.19,u_p.x-k*0.11);
      float radius=(13.3+39.1*h.x)*(0.69+0.731*u_p.y);
      float turn=t*(1.0+floor(3.0*h.y));
      float drift=swingAt(TAU*g.y,turn,span);
      float sway=swingAt(TAU*h.y+1.93,t,span);
      float farWall=smoothstep(1.839,4.937,u_resolution.x/u_resolution.y);
      float place=(k+0.891*g.x)/7.9;
      float portrait=1.0-smoothstep(0.79,1.71,u_resolution.x/u_resolution.y);
      float origin=mix(973.0,1179.0,portrait);
      float spread=mix(893.0,301.0,portrait)+2031.0*farWall;
      vec2 lamp=vec2(origin-place*spread,637.0-133.0*place+471.0*(h.y-0.5));
      lamp+=vec2(29.37*sway,10.53*drift)*u_p.z;
      vec2 d=(p-lamp)/radius;
      // Measure off-axis distance in the framed gate, including
      // the additional dark wall visible in panoramic output.
      vec2 chief=(lamp-vec2(836.0-1015.5*farWall,470.0))/941.0;
      chief.x/=1.0+1.317*farWall;
      vec3 disc=aperture(d,chief,aa/radius,0.031+0.317*h.x+0.173*u_p.y);
      vec3 warmth=mix(vec3(1.3,0.49,0.17),vec3(0.891,1.83,1.41),g.x);
      float flux=(0.033+0.133*g.y*g.y)*(0.737+0.171*drift+0.097*sway);
      sum+=warmth*disc*count*flux;
    }
    return sum;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    // On wide screens extend the unlit left wall, leaving room for
    // both the complete flame and the translucent rim of beeswax.
    float aspect=u_resolution.x/u_resolution.y;
    // In portrait frame the flame in the upper third, keeping
    // the much dimmer candle body behind the words.
    float tall=1.0-smoothstep(0.981,1.631,aspect);
    float scale=1.021+0.233*smoothstep(1.86,4.71,aspect)+0.249*tall;
    float x=max(1.0-0.333*scale/aspect,0.807-0.123*tall);
    vec2 p=camera(fn,vec2(x,0.529),vec2(1351.0,443.0+91.0*tall),scale);
    float f=max(1.0,plateFootprint(scale));
    // Fade the featureless left edge into the same unlit room. No
    // duplicate flames or end-of-image bands on a panoramic display.
    float wing=1.0-smoothstep(0.0,291.0,p.x);
    vec2 location=vec2(139.0+0.017*p.x,137.0+0.739*p.y);
    vec3 wall=negativeAt(location,77.0+39.0*u_p.y);
    wall*=exp2(0.757*brush(p*vec2(0.00391,0.00173)+u_seed.yx));
    wall*=0.717+0.283*smoothstep(-2317.0,0.0,p.x);
    vec3 veil=mix(negativeAt(p,f),wall,wing);
    vec3 spread=mix(negativeAt(p,max(14.17,f)),wall,wing);
    float t=lightPhase(), span=boundedTravel(1.211,1.147);
    // The flame and the distant lights have different clocks. Keep
    // the quick flame harmonics out of the slow lamps' common swell.
    float flameTime=max(1.0,u_osc)*u_theta+0.317*(1.0-cos(u_theta))-0.083*sin(u_theta);
    float air=swingAt(u_seed.y+0.137,3.0*flameTime,span);
    float hush=swingAt(u_seed.x+0.591,t,span);
    float shiver=swingAt(u_seed.w+1.733,7.0*flameTime,span);
    float draft=swingAt(u_seed.z+0.591,5.0*flameTime,span);
    float heat=0.961+0.091*air+0.139*draft+0.157*shiver;
    vec2 d=p-vec2(1351.0,426.0);
    float altitude=clamp(-d.y/193.0,0.0,1.311);
    float lean=(13.9*air+7.31*shiver+3.17*draft)*(0.29+u_p.z);
    float rise=altitude*(1.0-0.313*altitude);
    float across=(d.x-lean*rise)/79.0;
    float warm=smoothstep(0.003,0.127,veil.r-veil.b);
    float wick=bell((d.x-0.071*d.y)/9.81)*bell((d.y-26.0)/36.0);
    // A backlit thread interrupts the core. Measure local transmission
    // at two scales to retain the weave in front of the brightest part.
    float density=(veil.r-spread.r)/(0.057+spread.r);
    float weave=clamp(1.0+0.831*density,0.41,1.113);
    float edge=glintMask(veil,spread,u_p.x);
    float lit=bell((p.x-1293.0+0.527*p.y-93.0*hush)/181.0);
    float body=bell(d.x/135.0)*smoothstep(5.0,49.0,d.y);
    float tip=1.0-smoothstep(-49.0,27.0,d.y);
    // Sample the source through the weave. The luminous plume can
    // lean and change height while the front threads stay in focus.
    vec2 shift=vec2(lean*rise,0.731*(1.0-heat)*rise*53.0);
    vec3 lamp=negativeAt(p-shift,max(8.0,f));
    float flame=tip*smoothstep(0.379,0.937,lamp.r)*bell(across);
    float mantle=tip*smoothstep(0.071,0.23,veil.g)*bell(across/1.39);
    float radiance=0.717+0.53*heat+0.253*rise*air+0.393*across*shiver;
    float plume=bell(across*(0.73+0.39*altitude))*bell((d.y+99.0*heat)/117.0);
    vec3 honey=mix(vec3(1.0,0.457,0.157),vec3(1.0,0.279,0.049),u_p.w);
    vec3 source=mix(vec3(1.0,0.93,0.753),gel(u_pal[3]),0.211);
    vec3 gold=mix(honey,source,smoothstep(0.139,0.61,altitude));
    vec3 tint=mix(vec3(0.891,0.953,1.041),vec3(1.093,0.843,0.629),u_p.w);
    vec3 silk=roomLight(veil,0.453)*tint*(0.443+0.33*heat+0.213*lit);
    silk*=1.0-0.193*wick;
    silk+=honey*edge*lit*(0.107+0.197*heat);
    silk+=honey*mantle*plume*0.31*heat*weave;
    float glare=smoothstep(0.057,0.47,spread.r);
    // The out-of-focus lights sit behind the organza. Preserve both
    // the high-frequency thread pattern and the deeper folds across them.
    vec3 cloth=negativeAt(p,max(53.0,f));
    float fold=clamp((0.019+veil.r)/(0.026+cloth.r),0.087,1.07);
    float transmit=mix(fold*weave,1.0,wing)*(1.0-0.891*glare);
    silk+=mix(honey,vec3(1.0,0.197,0.011),0.617)*distantLights(p,f,t,span)*transmit;
    // The wax glows most strongly below the melt pool. Follow the
    // recorded lip precisely, including its notch, then fade into red.
    float pool=spot((d-vec2(0.25*lean,69.0))/vec2(127,43));
    float enamel=smoothstep(0.167,0.831,veil.r);
    float lip=max(0.0,density)*pool*warm;
    vec3 wax=vec3(1.0,0.419,0.079)*pool*enamel*(0.081+0.089*heat);
    wax+=source*lip*0.217;
    silk+=vec3(1.0,0.123,0.017)*body*enamel*0.119*heat;
    vec3 direct=gold*flame*weave*radiance*(0.113+0.403*plume)*lamp.r;
    float poolShade=tall*smoothstep(403.0,513.0,p.y);
    float shoulder=1.0-0.53*tall*smoothstep(0.197,0.347,1.0-fn.y);
    return closeExposure(silk*shoulder,fn,0.977)+direct*shoulder+wax*(1.0-0.513*poolShade);
  }
`;
