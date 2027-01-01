// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// Resolve each point through a finite optical footprint. Only the
// apparent brightness oscillates, never the position of an individual star.
const starField = (pulse: string) => glsl`
  vec3 photographStars(vec2 p,float t,float aa,float spacing,float scale) {
    vec2 cell=p*spacing+u_seed.yz;
    vec2 home=floor(cell);
    vec2 h=hash22(home+u_seed.zw);
    vec2 r=hash22(home.yx+u_seed.xy);
    vec2 d=(fract(cell)-0.5-0.83*(r-0.5))/spacing;
    float magnitude=pow(h.y,6.27);
    float size=0.00019+0.00073*sqrt(magnitude);
    float aperture=size*size+aa*aa*0.44;
    float d2=dot(d,d);
    float star=exp(-d2/aperture)*size*size/aperture;
    float halo=0.047*exp(-d2*97142.0)*magnitude;
    float light=0.146+2.76*magnitude;
    vec3 hue=mix(vec3(0.637,0.81,1.0),vec3(1.0,0.818,0.649),h.x);
    float scintillation=0.87+0.13*${pulse};
    float edge=1.0-smoothstep(0.052,0.085,sqrt(d2)*spacing);
    return hue*(star+halo)*edge*light*scale*scintillation*smoothstep(0.41,0.69,h.x+0.314*u_complexity);
  }
`;

// Preserve the initial brightness at every speed, including Freeze.
// The angular travel of the sky can be very small in a short loop.
export const AURORA_STARS = starField(
  'mix(sin(67.431*h.x),sin(t+67.431*h.x),min(1.0,skyTravel()))',
);
export const STARLIGHT = starField('sin(t+67.431*h.x)');
