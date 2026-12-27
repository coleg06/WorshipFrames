// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SMALL_REFLECTORS } from './small-reflectors.js';
import { CHAPEL_IRIS } from './brass.js';

// Luminous discs on two chains seen through different parts of the lens.
// Positions and radii in the negative. Some overlapping bulbs are on the
// far side of a strand, giving them their own depth and slower response.
export const COURTYARD_LIGHTS = SMALL_REFLECTORS + CHAPEL_IRIS + glsl`
  const vec3 bulbs[21]=vec3[](
    vec3(1395,4,14), vec3(1384,40,17), vec3(1388,64,19),
    vec3(1366,136,19), vec3(1335,168,17), vec3(1385,230,19),
    vec3(1391,320,21), vec3(1351,399,18), vec3(1386,382,21),
    vec3(1393,477,21), vec3(1337,528,20), vec3(1384,628,21),
    vec3(1349,640,22), vec3(1332,728,23), vec3(1616,73,16),
    vec3(1631,162,16), vec3(1624,221,17), vec3(1592,276,21),
    vec3(1609,408,14), vec3(1628,499,19), vec3(1617,301,13)
  );
  vec3 chainLights(vec2 p,float aa,float t,float span,vec3 bulb,float draft) {
    vec3 total=vec3(0.0);
    for(int i=0;i<21;i++){
      vec3 fixture=bulbs[i];
      if(abs(p.y-fixture.y)>220.0)continue;
      float k=float(i);
      vec2 h=hash22(u_seed.wx+vec2(k,18));
      float depth=i==4||i==7||i==18?0.281:i>13?0.73:0.917;
      float v=fixture.y/941.0;
      float move=swingAt(2.39*depth-1.91*v+u_seed.z,t,span);
      float radiant=swingAt(h.x*TAU,2.0*t,span);
      float radius=fixture.z*u_p.x*(1.0+0.11*move+0.05*depth*draft);
      // Lateral swing increases with distance from the suspension
      // point. A weak secondary glint comes from the cable behind it.
      vec2 centre=fixture.xy+vec2(move*(1.91+9.33*v),1.71*draft*v);
      vec2 chief=(centre-vec2(836,471))/941.0;
      vec2 d=(p-centre)/radius;
      float softness=0.029+0.293*u_p.y+0.113*(1.0-depth);
      vec3 disk=aperture(d*vec2(1.077,0.941),chief,aa/radius,softness);
      float flux=depth*(0.913+0.347*radiant+0.157*move)*(0.69+0.37*h.y);
      vec3 gold=mix(bulb,vec3(1.0,0.291,0.037),u_p.z*(1.0-0.76*depth));
      float distance=length(d);
      float flame=bell(distance/(0.33+0.347*depth));
      float skirt=bell(distance/(1.37+0.913*depth))*(0.057+0.117*u_p.w);
      vec3 glow=gold*disk*(1.0+flame*0.239)+gold*gold*skirt;
      total+=glow*flux*(1.0-smoothstep(3.7,4.81,distance));
    }
    return total;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec4 gate=strands(fn,1267.0,1.019+0.037*u_p.x);
    vec2 p=gate.xy;
    float t=lightPhase(),span=boundedTravel(1.231,1.107);
    float draught=swingAt(0.531*u_seed.x,t,span);
    float roll=swingAt(0.39*u_seed.z,2.0*t,span);
    float beam=brush(2.739*framePoint(fn)+u_seed.wz+vec2(draught,roll)*0.281);
    vec3 lamp=mix(vec3(1.0,0.961,0.871),vec3(1.0,0.377,0.061),u_p.z);
    lamp=mix(lamp,gel(u_pal[3]),0.169);
    vec3 sky=mix(vec3(0.079,0.357,0.741),gel(u_pal[1]),0.47);
    float aa=max(gate.z,1.0);
    // Project the neighbouring unlit leaves behind the two moving
    // chains. Clear the entire old pupil including the out-of-focus
    // fringe and the scatter pass, even with the smallest bulbs.
    float right=smoothstep(1229.0,1287.0,p.x);
    vec2 tree=vec2(1201.0-0.573*(p.x-1287.0)+19.3*beam,p.y);
    vec3 dark=negativeAt(tree,max(aa,13.71));
    vec3 glass=mix(negativeAt(p,aa),dark,right);
    float haze=max(aa,17.91+49.13*u_p.y);
    vec3 scatter=mix(negativeAt(p,haze),negativeAt(tree,haze),right);
    vec3 wall=roomLight(glass,0.433);
    float shimmer=0.741+0.31*beam+0.23*roll+0.151*draught;
    vec3 c=wall*(0.431+0.617*shimmer);
    vec3 direct=vec3(0.0);
    // The mask above covers the original plate only. Let the new
    // flare reach beyond it as the nearest bulbs swing to the left.
    // A 23 px lamp at full size can scatter over 210 source pixels.
    if(p.x>1068.0&&gate.w<1.0){
      direct=chainLights(p,aa,t,span,lamp,draught);
      c+=direct;
    }
    c+=scatter*(0.047+0.279*u_p.y)*(0.513+0.37*shimmer)*u_p.w;
    if(gate.w>0.0)c=mix(c,distantRoom(fn,vec2(831.0,427.0),draught),gate.w);
    float canopy=bell((fn.y-0.89-0.11*roll)/0.371);
    c+=sky*(0.0043+0.041*canopy)*u_p.w*exp2(1.713*beam);
    // On a phone the near chain crosses the title. Keep its edges
    // luminous, taking the extra flare off the bulbs behind the type.
    float narrow=1.0-smoothstep(0.61,1.09,u_resolution.x/u_resolution.y);
    float title=1.0-smoothstep(0.291,0.473,abs(fn.y-0.5));
    float flare=0.241-0.109*narrow*title;
    vec3 light=closeExposure(c,fn,0.931)+flare*direct*(1.0-gate.w);
    // Large defocused discs can overlap on the same word. Meter the
    // sum, preserving the amber tint and the soft edge of each disc.
    float overlap=max(narrow,smoothstep(1.083,1.431,u_p.x));
    float y=luma709(light);
    float peak=max(0.0,y-0.103);
    float excess=peak*peak/(peak+0.073);
    return light*(1.0-title*overlap*excess/max(0.001,y));
  }
`;
