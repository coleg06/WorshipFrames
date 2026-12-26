// SPDX-License-Identifier: Apache-2.0
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { WINDOW_DYES } from './window-dyes.js';
import { glsl } from './shared.js';

// At grazing incidence the light separates into transmitted colour
// behind the lead cames, and a mobile grazing highlight on the rolls
// of limestone. Both stay registered to the same raking close-up.
export const GOTHIC = STILL_LIFE + FINE_DUST + WINDOW_DYES + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float phone=1.0-smoothstep(0.637,1.691,aspect);
    float wide=smoothstep(1.85,4.97,aspect);
    float scale=(1.011+(u_p.y-0.7)*0.691)*max(1.0,aspect*941.0/1672.0);
    vec2 pivot=vec2(1671.0-209.0*phone,231.0*wide);
    vec2 p=camera(fn,vec2(1),pivot,scale);
    float pixel=plateFootprint(scale);
    vec3 plate=negativeAt(p,pixel);
    float n=max(1.0,u_osc);
    float t=u_theta*n;
    float travel=1.0-exp(-0.131*u_loopSec*u_speed/n);
    vec2 film=p/941.0;
    vec2 key=vec2(1241.0+383.0*sin(t+0.13*u_seed.w),201.0+159.0*cos(t));
    float cloud=stream(film*vec2(2.57,2.11)+u_seed.yx,vec2(1.97,-0.391)*travel,u_phase*n);
    float band=dot(p-key,vec2(0.879,-0.477));
    float sweep=bell(band/313.0);
    float hair=bell((band+39.0*cloud)/43.0);
    float second=bell((band+217.0)/143.0);
    float cover=exp2(0.969*cloud);
    float veil=(0.49+0.97*sweep+0.33*second)*cover;
    vec3 shade=mix(vec3(0.079,0.187,0.291),gel(u_pal[1]),0.241);
    vec3 emerald=mix(vec3(0.119,0.593,0.493),gel(u_pal[2]),0.197);
    vec3 warm=mix(vec3(1.0,0.539,0.209),gel(u_pal[3]),0.211);
    vec3 pearl=mix(vec3(1.0,0.871,0.607),gel(u_pal[3]),0.147);
    // Ochre stone, red glass and green grisaille have disjoint local
    // chroma. The bright yellow panes admit a stronger direct beam.
    float green=smoothstep(-0.009,0.019,plate.g-0.743*plate.r);
    float amber=smoothstep(0.091,0.39,plate.g)*smoothstep(0.379,0.697,plate.g/max(0.031,plate.r));
    float ruby=smoothstep(0.031,0.137,plate.r-6.71*plate.g);
    float light=smoothstep(0.017,0.14,peak3(plate));
    float pane=max(max(green,amber),ruby)*light;
    float stone=(1.0-pane)*smoothstep(0.019,0.231,plate.r);
    vec3 glazed=mix(plate,stainedGlass(plate),0.819*pane);
    vec3 c=roomLight(glazed,0.19)*0.277;
    c+=shade*(0.007+0.005*cover);
    float arch=smoothstep(419.0,587.0,p.x-0.421*p.y);
    float transmitted=0.0;
    if(arch>0.0) {
      float footprint=max(1.0,pixel);
      vec3 farField=negativeAt(p,13.1+footprint);
      vec3 close=negativeAt(p,5.37+footprint);
      float corner=max(0.0,luma709(plate-close));
      float luster=corner*smoothstep(0.001,0.039,corner);
      vec3 source=mix(pearl,emerald,0.37*green*(1.0-amber));
      float ray=veil*u_p.x;
      vec3 sun=glazed*(0.293+0.537*source)*ray;
      vec3 highlight=pearl*ray*(0.17+2.17*hair)*luster;
      float lens=brush(p*vec2(0.091,0.187)+u_seed.zw);
      float sparkle=smoothstep(0.391,0.837,lens+0.317*hair);
      float metal=stone*(0.151+0.357*veil)*u_p.w*(0.419+0.581*u_p.x);
      // The light grazes the stone and flashes on individual chips
      // as the narrowest part of the caustic crosses their normals.
      vec3 bright=sun*pane+warm*metal*plate.r;
      bright+=highlight*stone*u_p.w;
      bright+=highlight*(0.29+1.87*sparkle)*u_p.z*pane;
      bright+=stainedGlass(farField)*ray*(0.009+0.041*sweep);
      c+=bright*arch;
      transmitted=smoothstep(0.017,0.291,luma709(farField))*arch;
    }
    // Occlude suspended dust at the slanted foreground reveal.
    // Only bright panes bloom through the lens during the sweep.
    float flare=spot((p-key)/vec2(319,237))*transmitted;
    c+=warm*flare*cover*0.053*u_p.z*u_p.x;
    float dust=dustAt(film,t+0.331*sin(u_theta),detailFootprint(scale)/941.0,u_complexity*u_p.z);
    c+=pearl*dust*u_p.z*(0.071*transmitted+0.23*flare)*veil*u_p.x;
    float y=luma709(c);
    float knee=0.161+0.173*smoothstep(0.649,0.971,fn.x);
    knee+=0.613*smoothstep(0.687,0.931,fn.y);
    return c/(1.0+y/knee);
  }
`;
