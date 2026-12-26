// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

// A locked camera under the fan. Use the spare height on wide
// screens to catch the springing of the ribs or the higher tracery.
const FAN = LIGHT_MOTION + glsl`
  vec2 fanGate() {
    float a=u_outputRes.x/u_outputRes.y;
    return vec2(a,1.0)*min(941.0,1672.0/a)*(0.829+0.162*u_p.x);
  }
  vec2 stonePoint(vec2 fn,vec2 size) {
    float aim=0.5*size.y+(941.0-size.y)*(1.0-u_p.x);
    vec2 axis=vec2(1391.0-0.433*size.x,aim);
    return clamp(axis,size*0.5,vec2(1672,941)-size*0.5)+size*(fn-0.5)*vec2(1,-1);
  }
`;

export const CORBEL_SKY = STILL_LIFE + FAN + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=stonePoint(fn,fanGate());
    // Off-camera, clouds cross the sun. The change in projected
    // direction follows the turn of the vault towards the ceiling.
    vec2 q=p/941.0;
    vec2 pane=vec2(q.x+0.43*q.y,q.y+0.33*q.x*q.x);
    float large=carry(pane*vec2(2.17,1.41)+u_seed.xy,vec2(-2.81,-0.61),0.147);
    float broken=carry(pane*vec2(4.93,3.73)+u_seed.zw,vec2(-6.13,-1.51),0.437);
    float air=carry(q*vec2(5.11,7.81)+u_seed.xw,vec2(-1.73,-2.13),0.361);
    return clamp(0.5+0.411*vec3(large,broken,air),0.0,1.0);
  }
`;

export const FAN_VAULT = STILL_LIFE + FAN + FINE_DUST + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=fanGate();
    vec2 p=stonePoint(fn,size);
    float fp=size.y*filmPixel();
    vec3 stone=negativeAt(p,fp);
    vec3 local=negativeAt(p,max(fp,13.0));
    vec3 sky=textureLod(u_lightField,fn,0.0).rgb-0.5;
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    float rise=swingAt(0.11*u_seed.z+0.31,t,travel);
    vec2 q=(p-vec2(1475,799))/941.0;
    // Raking light catches the lip of a carving before it reaches
    // the darker recess behind it. Never light a joint like a face.
    float relief=log2((0.016+stone.r)/(0.016+local.r));
    float depth=smoothstep(-1.47,0.59,relief);
    float key=q.y-0.38*q.x+0.42+0.195*rise+0.35*(u_p.x-0.5);
    float arch=bell(key*4.71)+0.67*bell(9.17*(key+0.319));
    float cloud=smoothstep(-0.269,0.233,sky.r+0.47*sky.g);
    float direct=(0.093+0.811*u_p.y)*(0.131+1.233*cloud)*(0.63+1.03*arch);
    vec3 shade=mix(vec3(0.169,0.347,0.71),gel(u_pal[1]),0.357);
    vec3 light=mix(vec3(1,0.897,0.743),gel(u_pal[2]),0.163);
    vec3 air=mix(vec3(1,0.673,0.343),gel(u_pal[3]),0.291);
    vec3 diffuse=vec3(0.74,0.99,1.47)*stone*(0.161+0.105*cloud);
    vec3 c=roomLight(diffuse,0.291)+shade*(0.0081+0.019*local.r);
    c+=light*stone*direct*(0.31+0.689*depth);
    float path=spot((q+vec2(0.111,0.49))/vec2(0.681,0.731));
    float veil=exp2(1.11*sky.b)*path;
    float dust=fineDust(q,t+0.3*u_seed.y,size.y*opticalPixel()/941.0);
    float metering=0.67+0.26*smoothstep(769.0,1672.0,size.x);
    c+=air*direct*(veil*(0.009+0.013*arch)+dust*arch*path);
    c*=metering/(1.0+0.67*luma709(c));
    return c;
  }
`;
