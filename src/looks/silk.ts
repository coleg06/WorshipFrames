// SPDX-License-Identifier: Apache-2.0
import { BROAD_SWEEP } from './sway.js';
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Softbox reflections on dyed cloth. The viewing direction is +Z. Treating
// the folds as a height field gives us a continuous normal across each roll.
const CLOTH = RADIANCE + glsl`
  vec3 fabricPrint(vec3 c,vec2 fn){
    float drop=spot((fn-0.5)*vec2(3.12,4.04));
    vec3 exposed=c*(1.0-0.62*drop);
    float y=luma709(exposed);
    float knee=0.123+0.76*smoothstep(0.215,0.503,abs(fn.y-0.5));
    // Retain the contrast of the nap and micro-reflections above the knee.
    return u_pal[0]*0.38+exposed*(1.0+0.14*y/knee)/sqrt(1.0+y*y/(knee*knee));
  }
`;

export const VELVET = CLOTH + BROAD_SWEEP + glsl`
  // One surface for both the dye and the light. The warp follows
  // the long gathers, the shorter weft buckles across the grain.
  vec3 velvetRoll(vec2 q,float t,vec2 m,float motion){
    // These two diagonally gathered sets of folds don't have a common
    // pitch. Broad compression pockets fold back into the key light.
    float x=q.x,y=q.y,scale=u_p.y*(0.73+0.54*u_complexity);
    float pinch=sin(1.71*x+2.4*y+t)+0.41*sin(-3.34*x+2.61*y+u_seed.z-t);
    float rest=sin(1.71*x+2.4*y)+0.41*sin(-3.34*x+2.61*y+u_seed.z);
    pinch=windBend(pinch,rest,motion);
    float crease=brush(q*vec2(1.35,2.62)+0.23*m+u_seed.zy);
    float a=(y+0.17*pinch+0.137*crease)*scale*4.3+0.74*windBend(sin(2.64*x+t+u_seed.x),sin(2.64*x+u_seed.x),motion);
    float b=1.76*a-3.25*x+2.34*crease+windBend(sin(t+1.6*x),sin(1.6*x),motion);
    float drape=0.58*sin(a+0.29*sin(b))+0.247*sin(b)+(0.037+0.122*u_complexity)*cos(2.74*a+3.44*x);
    drape+=0.32*crease+0.44*pinch;
    float h=0.22*u_p.x*drape/scale;
    return vec3(h,pinch,drape);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float turns=broadTurns(),motion=flexChange(turns);
    float t=u_theta*turns,flutter=u_osc*u_theta;
    mat2 bias=turn(-0.52+0.11*sin(u_seed.x));
    vec2 q=bias*framePoint(fn);
    vec2 m=windBend(orbit(t+u_seed.y),orbit(u_seed.y),motion);
    q+=0.118*m+0.04*min(u_R,1.4)*orbit(flutter);
    float x=q.x,y=q.y;
    vec3 surface=velvetRoll(q,t,m,motion);
    float h=surface.x,pinch=surface.y,drape=surface.z;
    // A derivative shared by two screen pixels leaves visible steps
    // in specular bands. Measure the slope about each actual sample.
    float px=opticalPixel();
    vec2 d=vec2(max(0.00093,0.736*px),0.0);
    vec2 gradient=vec2(
      velvetRoll(q+d,t,m,motion).x-velvetRoll(q-d,t,m,motion).x,
      velvetRoll(q+d.yx,t,m,motion).x-velvetRoll(q-d.yx,t,m,motion).x
    )/(2.0*d.x);
    vec3 n=normalize(vec3(-transpose(bias)*gradient,1.0));
    vec2 axis=turn(u_p.w+0.27*windBend(sin(t+u_seed.z),sin(u_seed.z),motion))*vec2(0.64,0.77);
    float lean=dot(n.xy,axis);
    float fresnel=pow(max(0.0,1.0-n.z),1.40);
    float edge=smoothstep(-0.68,0.72,x-0.37*y+0.28*pinch+0.21*m.y);
    float key=bell((lean-0.47)*4.4),fill=bell((lean+0.53)*3.05);
    float side=0.22+0.78*smoothstep(-0.9,0.61,drape-0.27*lean);
    // A low, raking strip catches the upright pile. Convolve its
    // highlight with the pixel footprint as a crest recedes.
    float aperture=inversesqrt(0.0057+26.0*px*px);
    float skim=bell((lean-0.29)*aperture)*bell(1.6*(x+0.4*m.x))*aperture*0.0755;
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]);
    vec3 c=cool*(0.009+0.079*side+u_p.z*(0.26*fill+0.24*fresnel))*(1.13-edge);
    c+=warm*(0.019+0.17*key+u_p.z*(0.12*fill+0.49*fresnel))*(0.04+edge);
    c+=mix(cool,u_pal[3],0.32+0.63*edge)*u_p.z*(0.33*skim+0.064*key);
    // Sample the short pile in cloth coordinates. Fade the finer
    // fibres as the screen loses resolution, without changing the
    // weave spacing or sliding the texture over the folds.
    vec2 fibre=q+vec2(0.071*h,0.46*h+0.017*pinch);
    float felt=grainField(fibre*vec2(0.47,1.0),107.0);
    float nap=grainField(fibre*vec2(0.33,1.0),443.0);
    float filament=grainField(fibre*vec2(0.139,1.0),877.0);
    float brushLight=0.69*felt+nap+filament*0.77;
    float grazing=bell((lean-0.19)*2.71);
    c+=mix(cool,warm,edge)*(0.019+0.041*fill)*grazing*u_p.z;
    return fabricPrint(c*side*exp2((0.19+0.17*grazing)*brushLight+0.59*drape),fn);
  }
`;
