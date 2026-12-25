// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import { glsl } from './shared.js';

export const PRISM_CORRIDOR = ATMOSPHERE + glsl`
  // A sampling interval ends at each luminous arch or at the floor, whichever
  // is closer. Accumulate transmittance in camera order. A nearer emitter
  // remains clear even when there is a dense bank of haze behind it.
  float prismDensity(vec3 p, vec2 drift) {
    vec2 q = vec2(p.x+0.35*p.z, p.y-0.22*p.z) + u_seed.xy;
    vec2 r = vec2(p.z-0.42*p.x, p.y+0.19*p.x) + u_seed.zw;
    float eddy = airNoise(r*1.7+drift.yx);
    float a = airNoise(q*vec2(0.85,1.65)+drift+eddy);
    float b = airNoise(r*vec2(2.3,4.6)-drift+1.2*a);
    float low = exp(-max(0.0,p.y)*4.3);
    float wisp = airNoise(q*vec2(3.2,10.0)+1.4*drift+vec2(b,eddy));
    return 0.28+0.71*a+(0.39+1.72*low)*b*b*(0.60+0.85*wisp);
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    float t = u_theta*u_osc;
    vec2 orbit = vec2(cos(t+0.68),sin(t+0.68));
    vec2 wind = airWind(u_theta*u_osc)*min(1.4,u_R);
    float camera = 0.58*sin(u_seed.x)+u_p.w*orbit.x;
    vec2 ray = airFrame(fn)-vec2(-0.23*camera+0.04*sin(u_seed.w),-0.13+0.012*cos(u_seed.y));
    float eye = 0.63+0.07*sin(u_seed.z);
    float width = 1.40+0.13*cos(u_seed.x);
    float top = 1.71+0.16*sin(u_seed.y);
    // The WF1 control keeps its historical [0.2,1] mapping. Let the
    // minimum leave a thin layer of air around the fixtures.
    float haze = max(0.0,(u_p.y-0.2)/0.8);
    float clearToShow = min(1.0,haze*(255.0/108.0));
    float bank = smoothstep(108.0/255.0,1.0,haze);
    float extinction = 0.032+0.31*haze+0.16*bank;
    float dolly = 2.18 + u_p.w*2.2*orbit.y;
    float spacing = 4.25/u_p.x;
    float floorZ = min(24.0,eye/max(-ray.y,0.001));
    vec2 ground = vec2(camera+ray.x*floorZ,floorZ-dolly);
    vec2 grainUV = ground + u_seed.zw;
    float mottling = airCloud(grainUV*5.5);
    // Roughness breaks up the reflections in the foreground. Average the
    // aggregate out as its projected footprint falls below a pixel.
    float grit = 1.0-smoothstep(0.3,1.5,122.0*floorZ/u_resolution.y);
    float grain = (airNoise(grainUV*vec2(170.0,122.0))-0.5)*grit;
    float matte = exp2(2.54*mottling+0.67*grain);
    // The low bank is advected in world space. It only scatters where the
    // floor catches light and fades as the camera elevation angle increases.
    vec2 lowUV = grainUV*vec2(1.2,0.45) + wind*0.62;
    float lowMist = exp2(3.8*airCloud(lowUV+airCloud(lowUV-wind)));
    vec3 left = airTint(u_pal[1]);
    vec3 right = airTint(u_pal[2]);
    vec3 ice = airTint(u_pal[3]);
    vec3 col = u_pal[0]*0.28;
    float scuff = airNoise(grainUV*vec2(4.0,32.0))-0.5;
    float trans = 1.0;
    float glare = 0.0;
    float nearZ = 0.0;
    for (int i=0; i<9; i++) {
      float n = float(i);
      float z = dolly+n*spacing;
      float power = (0.76+0.24*cos(1.23*n-t+u_seed.w))
        * (0.76+0.24*sin(n*2.73+u_seed.z));
      vec2 q = ray*z+vec2(camera,eye);
      float flank = abs(q.x)-width;
      float ceiling = q.y-top;
      float stopZ = min(floorZ,z);
      float dz = max(0.0,stopZ-nearZ);
      float sampleZ = nearZ+dz*0.67;
      vec2 xy = ray*sampleZ+vec2(camera,eye);
      vec3 gel = mix(left,right,smoothstep(-0.80,0.80,xy.x));
      gel = mix(gel,ice,0.08+0.068*sin(u_seed.y+n));
      float opticalDepth = dz*extinction
        * prismDensity(vec3(xy,sampleZ-dolly),wind);
      float pass = exp(-opticalDepth);
      float dx = abs(xy.x)-width;
      float dy = xy.y-top;
      float distance2 = min(dx*dx+max(dy,0.0)*max(dy,0.0),
                            dy*dy+max(dx,0.0)*max(dx,0.0));
      float spill = 0.014/(0.045+distance2);
      float roof = exp(-2.2*abs(dy)-1.55*abs(dx));
      col += trans*(1.0-pass)*power*(gel*(spill+0.22*roof)+ice*0.008);
      trans *= pass;
      nearZ = stopZ;

      // Extruded black channels hold the inset LED diffusers, with a
      // recessed joint at each bend. Camera defocus increases with distance.
      float edge = max(flank,ceiling);
      float blur = z*(0.72/u_resolution.y+0.00043*n)+0.001;
      float rail = 1.0-smoothstep(0.024-blur,0.028+blur,abs(edge-0.016));
      float join = smoothstep(0.018,0.034,abs(flank-ceiling));
      float gap = smoothstep(0.036,0.064,abs(q.x-0.11*sin(u_seed.w+n)));
      float slot = join*max(gap,1.0-smoothstep(0.02,0.12,abs(flank)));
      float led = (1.0-smoothstep(0.006-blur,0.009+blur,abs(edge))) * slot;
      float base = smoothstep(0.0,0.027+blur,q.y);
      glare += trans*power*base*led;
      float footing = (1.0-smoothstep(0.055,0.067,abs(flank)))*(1.0-smoothstep(0.04,0.05,q.y));
      float halation = exp(-abs(edge)*39.0)+0.25*exp(-abs(edge)*8.8);
      vec3 source = mix(gel,vec3(1.0),0.33);
      col += trans*power*base*(source*led*(2.6/(1.0+blur*43.0))
        + gel*halation*(0.14+0.24*u_p.z) + ice*rail*0.017);

      // Dry, scuffed concrete receives light from the feet of each rail.
      // An elongated specular lobe falls away from each contact point.
      float dxFloor = abs(ground.x)-width;
      float dzFloor = floorZ-z;
      float pool = exp(-3.4*length(vec2(dxFloor,dzFloor)));
      float rough = 0.065+0.18*max(-dzFloor,0.0);
      float mirror = (abs(ground.x)*z/floorZ-width)/rough + 0.64*scuff;
      float spec = exp(-mirror*mirror+1.52*min(dzFloor,0.0))
        * (1.0-smoothstep(-0.045,0.09,dzFloor));
      float groundLight = (0.108+0.145*u_complexity)*pool+0.48*spec;
      col += gel*power*trans*matte*groundLight*smoothstep(0.025,0.16,-ray.y);
      float floorAir = exp(-3.3*abs(dx)-6.2*abs(xy.y-0.095));
      col += gel*power*trans*floorAir*lowMist*u_p.y*clearToShow*dz*0.086;
      trans *= 1.0-0.96*base*max(rail,footing);
    }
    col += ice * exp(-dot(ray,ray)*55.0)*u_p.y*clearToShow*(1.0-0.92*bank)*0.055;
    return airExpose(col,fn)+min(glare*glare*0.44,0.33);
  }
`;

export const LED_CURTAINS = ATMOSPHERE + glsl`
  // A shallow-focus photograph of a suspended pixel installation. Each
  // strand has a real pitch, depth and dimmer phase. Defocus widens the
  // lens image while conserving the integrated power of the emitter.
  vec3 curtainPlane(vec2 p, float t, float layer, float pitch, float focus,
                    vec3 key, vec3 fill, vec3 accent, float mist) {
    float seed = u_seed.y+layer*12.31;
    float x = (p.x+0.008*sin(t+layer+u_seed.w)*p.y)*pitch+seed;
    float lane = floor(x);
    vec2 variation = hash22(vec2(lane,seed));
    float dx = fract(x)-0.5+0.21*(variation.x-0.5);
    float y = p.y*pitch*1.78 + 0.72*variation.y+u_seed.z;
    float dy = (fract(y)-0.5)/1.78;
    float radius = focus*(0.78+0.39*variation.y);
    float aa = max(0.012,(0.82+u_cameraSafe)*pitch/u_resolution.y);
    float blur = min(0.175,aa+0.18*radius);
    vec2 bulb = vec2(dx,dy);
    float r = length(bulb);
    float pupil = (1.0-smoothstep(radius-blur,radius+blur,r))*(1.0-smoothstep(0.23,0.28,r));
    float scatter = exp(-abs(dx)*8.8)*(1.0-smoothstep(0.29,0.39,abs(dx)));
    float flux = 0.012/(0.003+radius*radius+aa*aa);
    float pulse = t + 1.22*layer + u_seed.x;
    float wave = sin(0.51*lane-pulse) + u_p.y*0.63*cos(0.89*lane+2.0*t+seed);
    float offset = (floor(y)+0.5-u_seed.z-0.72*variation.y)/(1.78*pitch);
    float crest = exp(-abs(offset-0.33*wave)*9.5);
    float gate = smoothstep(0.14,0.91,variation.x+0.22*u_complexity);
    float packet = 0.094+1.64*crest*u_p.w;
    float strength = gate*packet*(0.54+0.46*cos(pulse+lane*0.73));
    float color = smoothstep(-0.62,0.62,0.57*wave+0.81*sin(seed+lane*1.76));
    vec3 gel = mix(key,fill,color);
    gel = mix(gel,accent,0.38*crest*variation.y);
    vec3 core = mix(gel,vec3(1.0),0.26*crest);
    float bloom = exp(-dot(bulb,bulb)*27.0)*(1.0-smoothstep(0.20,0.28,abs(dy)));
    float bleed = exp(-abs(p.y-0.33*wave)*8.3);
    float spill = gate*(0.094+1.64*bleed*u_p.w)*(0.54+0.46*cos(pulse+lane*0.73));
    vec3 glaze = mix(mix(key,fill,color),accent,0.38*bleed*variation.y);
    return strength*(core*pupil*flux+gel*bloom*0.24*u_p.z)
      + glaze*spill*scatter*0.21*mist*u_p.z;
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    float t = u_theta*u_osc;
    vec2 wind = airWind(u_theta*u_osc)*min(1.3,u_R);
    vec3 key = airTint(u_pal[1]);
    vec3 fill = airTint(u_pal[2]);
    vec3 accent = airTint(u_pal[3]);
    // Lock fixture spacing to the requested output when preview resolution changes.
    float cadence = min(u_p.x*0.73,u_outputRes.y/(7.0+9.0*u_cameraSafe));
    float fog = airCloud(p*vec2(1.6,1.2)+u_seed.zw+wind*0.62);
    float mist = exp2(2.1*fog);
    float rim = smoothstep(0.14,0.72,length(p*vec2(0.83,1.14)));
    vec3 wash = mix(key,fill,smoothstep(-0.61,0.69,p.x+fog));
    vec3 col = u_pal[0]*0.83+wash*(0.006+0.029*rim*mist*u_p.z);
    vec3 curtains = curtainPlane(p,t,0.0,cadence*1.90,0.137,key,fill,accent,mist)*0.36;
    curtains += curtainPlane(p,t,1.0,cadence,0.046,key,fill,accent,mist);
    curtains += curtainPlane(p,t,2.0,cadence*0.44,0.169,key,fill,accent,mist)*1.9;
    col += curtains*(0.18+1.38*rim);
    return airExpose(col,fn);
  }
`;
