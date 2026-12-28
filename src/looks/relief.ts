// SPDX-License-Identifier: Apache-2.0
import { HEIGHT_WRITE, HEIGHT_READ } from './height.js';
import { RADIANCE } from './radiance.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';

// Heights are stored at half resolution, with both camera passes
// looking through the same gate. A ray can then cross many contours
// without re-evaluating the entire terrain at every step.
export const SURVEY = RADIANCE + HEIGHT_WRITE + glsl`
  float mapScale() {
    float aspect=u_outputRes.x/u_outputRes.y;
    return u_p.x/clamp(pow(aspect/1.777,0.393),0.657,1.83);
  }
  vec2 mapPoint(vec2 fn) {
    return (fn-0.5)*vec2(u_outputRes.x/u_outputRes.y,1.0)*mapScale();
  }
`;

export const MODEL = RADIANCE + LIGHT_MOTION + LIGHT_THROW + HEIGHT_READ + glsl`
  float paperNoise(vec2 p){
    vec2 fibre=turn(0.17)*p;
    return 0.517*grainField(p,213.0)+0.71*grainField(fibre*vec2(0.391,1.0),671.0)
           +0.937*grainField(p,991.0);
  }
  float passLight(float t,float speed,float offset) {
    float travel=lightThrow(min(1.113,speed),1.207);
    float longWave=swingAt(2.119+offset,u_theta,travel);
    return 0.837*swingAt(offset,t,travel)+0.163*longWave;
  }
  // Gentle roll-off on the paper. Keep a separate exposure for leaf
  // and small sunlit crests so it still reads through a light finish.
  vec3 printRelief(vec3 c,float hot,vec2 fn) {
    c=balanceGel(c,gel(u_pal[2]),fn);
    float y=max(luma709(c),0.371*peak3(c))/(0.137+0.397*hot);
    return c*inversesqrt(1.0+y*y)*(1.0+0.047*y)+0.23*u_pal[0];
  }
`;
