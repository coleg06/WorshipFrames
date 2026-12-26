// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { lightEcho, telescope } from './star-map.js';

const FRAMING = glsl`
  const vec2 source=vec2(-0.259,0.311);
  vec4 echoScene(vec2 pin) { return vec4(pin,source); }
  vec2 viewCenter(vec2 size) {
    // A section of the advancing shock on portrait and panoramic walls.
    // Follow the upper limb on a wide wall, keeping the bright
    // knot on the perimeter as the vertical field of view narrows.
    float pan=1.0-smoothstep(453.0,927.0,size.y);
    return vec2(1327.0-0.127*size.x,551.0-87.0*pan);
  }
`;

export const SHOCK_LIGHT = lightEcho(FRAMING);

export const SHOCK_FRONT = telescope(FRAMING) + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 ray=skyPosition(fn);
    float span=fieldSize().y/941.0;
    vec2 base=baseline();
    float spacing=u_p.z;
    vec2 p=ray+(0.0067+0.0091*spacing)*base;
    // The shell curves away from the observer. We see two different
    // path lengths and line strengths for oxygen and hydrogen.
    vec2 point=p*vec2(941.0,-941.0)*0.939+vec2(847.0,484.0);
    vec3 shot=negativeAt(point,plateFootprint(1.0/span)*0.939);
    vec3 medium=negativeAt(point,13.0);
    vec3 spill=negativeAt(point,47.0);
    vec3 volume=textureLod(u_lightField,fn,0.0).rgb;
    float relief=brush(p*3.14+u_seed.yx);
    float range=length(p-source);
    float depth=(range-1.129)*0.603-0.129+0.147*relief;
    float delay=7.13*(length(vec2(range,depth))+depth);
    float phase=lightPhase();
    float travel=crossing();
    float pulse=swingAt(-delay,phase,travel);
    float blush=swingAt(-delay-0.793,phase,travel);
    float column=volume.g/max(0.11,1.0-volume.g);
    float rear=volume.b/max(0.13,1.0-volume.b);
    vec3 ice=mix(vec3(0.231,0.717,1),gel(u_pal[1]),0.397);
    vec3 coral=mix(vec3(1.0,0.361,0.137),gel(u_pal[2]),0.313);
    vec3 ash=mix(ice,coral,smoothstep(0.1,0.39,rear));
    vec3 light=vec3(blush,0.51*(pulse+blush),pulse);
    vec3 gas=shot*exp2(light*(0.339+0.263*spacing));
    gas*=1.0+0.25*(mix(gel(u_pal[2]),gel(u_pal[3]),shot.b)-0.5);
    float oxygen=smoothstep(-0.017,0.027,medium.b-medium.r);
    vec3 bloom=mix(coral,ice,oxygen)*luma709(medium)+spill;
    float emission=0.649+0.349*volume.r+0.617*rear;
    float wide=smoothstep(0.93,1.63,u_outputRes.x/u_outputRes.y);
    float energy=u_p.x*emission*mix(0.653,0.963,wide);
    vec3 c=energy*(gas*1.067+0.319*bloom*exp2(0.473*blush));
    c+=u_pal[0]*0.13+vec3(0.0017,0.0013,0.0021);
    c+=energy*(0.0097*ice*rear+0.0143*ash*column);
    float visibility=volume.r*(1.0-0.731*smoothstep(0.003,0.113,luma709(medium)));
    // A tall crop contains more of the bright arc. Compress the
    // shoulder of the exposure before adding the pinpoint sources.
    float lum=luma709(c);
    float shoulder=1.411-0.997*wide+0.397*smoothstep(0.0,0.37,1.0-span);
    c/=1.0+lum*shoulder;
    c+=sidereal(ray,base,span*opticalPixel(),u_p.y,0.37*spacing,visibility);
    return c;
  }
`;
