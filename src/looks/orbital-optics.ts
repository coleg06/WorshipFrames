// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { NIGHT_GATE, NIGHT_LENS, nightAir } from './watchstar.js';

const FRAMING = glsl`
  vec2 viewCenter(vec2 size) {
    return vec2(836.0,470.5);
  }
`;

export const ORBITAL_AIR = nightAir(FRAMING);
export const ORBITAL_LENS = FRAMING + NIGHT_GATE + NIGHT_LENS + glsl`
  // A partly occulted disc exposes a short arc of light. A gentle veil
  // extends beyond it, with no long diffraction rays crossing the planet.
  vec3 glintAt(vec2 ray,float diameter,vec3 tint) {
    float aa=opticalPixel();
    float ss=diameter*diameter;
    float area=ss+0.43*aa*aa;
    float d=length(ray);
    float core=exp(-d*d/area)*ss/area;
    float scatter=exp(-d/(3.371*diameter));
    float flare=exp(-d/(9.471*diameter));
    return mix(tint,vec3(1.0),0.719)*3.19*core+tint*(0.71*scatter+0.119*flare);
  }
  // Light from the Milky Way and unresolved stars. This stays distant
  // and stationary while the illuminated body moves through the shot.
  vec3 deepField(vec2 p,vec3 tint,vec3 accents) {
    vec2 q=turn(0.537)*p;
    float lift=billow(q*vec2(1.73,4.21)+u_seed.xw);
    float nebula=billow(q*vec2(4.7,11.13)+u_seed.yz+lift);
    float m=bell(2.73*(q.y+0.19*lift-0.17));
    float dust=exp2(2.117*lift+1.137*nebula);
    return tint*(0.0043+0.0073*m*dust)+accents*0.00171*m;
  }
`;
