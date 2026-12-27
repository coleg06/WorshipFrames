// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { MOVING_AIR } from './house-lights.js';
import { LOCATION } from './location.js';

const RIDGE = LOCATION + glsl`
  // A long lens across the valley, aimed at the church on the
  // near ridge. Keep the roof, tower and roots of the cypresses
  // in shot when a shallow wall cuts away the ground and sky.
  vec2 sightline(vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    vec2 span=vec2(aspect/gate,1.0)/coverage(aspect);
    float x=clamp(0.791-0.171*span.x,0.5*span.x,1.0-0.5*span.x);
    float y=0.5+0.087*(1.0-span.y);
    return vec2(x,y)+span*vec2(fn.x-0.5,0.5-fn.y);
  }
`;

// Different wind speeds at three elevations. The low bank slides
// up the hillside and loses heat to the night air. A thinner bank
// is caught between two distant ridges. Cirrus crosses above both.
export const MIST_BANKS = RIDGE + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(sightline(fn));
    float fall=0.13+0.57*u_p.z;
    vec2 high=turn(0.17)*(p-0.5);
    float striae=carry(high*vec2(2.91,16.3)+u_seed.wy,vec2(1.37,0.181),0.31);
    float wind=carry(high*vec2(6.71,37.3)+0.593*striae+u_seed.xw,vec2(3.17,-0.217),0.671);
    vec2 field=turn(-0.017)*p;
    float roll=carry(field*vec2(3.931,13.73)+u_seed.wz,vec2(1.773,-0.193),0.49);
    float distant=carry(field*vec2(9.21,37.7)+u_seed.xy+fall*roll,vec2(2.173,0.19),0.913);
    vec2 slope=vec2(p.x,p.y+0.071*p.x-0.023*p.x*p.x);
    vec2 nearField=slope*vec2(6.13,20.31)+u_seed.wz;
    float driftLow=carry(nearField+0.317*roll,vec2(3.973,-0.339),0.079);
    float curl=carry(nearField*2.917+u_seed.yw+driftLow*fall,vec2(7.417,-0.417),0.517);
    vec3 air=vec3(0.67*striae+0.473*wind,0.731*roll+0.511*distant,0.77*driftLow+0.397*curl);
    return 0.5+0.81*air*inversesqrt(1.0+2.69*air*air);
  }
`;

export const VESPERS = RIDGE + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 q=sightline(fn);
    float px=941.0*filmPixel()/coverage(u_outputRes.x/u_outputRes.y);
    vec3 plate=landscapeAt(q,px);
    vec3 air=texture(u_lightField,fn).rgb-0.5;
    float intensity=luma709(plate);
    float height=q.y;
    float rise=0.5-u_p.x;
    float softness=u_p.y;
    float lift=u_p.z;
    float ember=u_p.w;
    vec3 ink=gel(u_pal[1]),rose=gel(u_pal[2]),amber=gel(u_pal[3]);
    vec3 cool=mix(vec3(0.13,0.32,0.697),ink,0.553);
    vec3 fire=mix(vec3(1.0,0.331,0.073),amber,0.279);
    float sunset=bell((height-0.521)*7.71);
    float west=bell((q.x-0.187)*2.31);
    float dusk=ember*sunset*(0.23+0.771*west);
    // The western horizon stays luminous out past the last mountain.
    float afterglow=bell((height-0.527)*13.9)*bell((q.x+0.021)*(6.73+2.17*(coverage(u_outputRes.x/u_outputRes.y)-1.0)));
    float orange=smoothstep(-0.029,0.183,plate.r-plate.b);
    float sky=(1.0-smoothstep(0.537,0.617,height))*smoothstep(0.013,0.077,intensity);
    float halo=exp2(1.017*air.x);
    float cloud=clamp(0.339+0.919*air.x,0.0,1.0);
    float gleam=0.091+0.713*ember;
    vec3 sunlit=mix(rose,fire,orange*0.679);
    vec3 daylight=mix(cool,sunlit,0.217+0.561*orange);
    // Shorter wavelengths persist in the cool light on the hillside.
    vec3 day=mix(vec3(0.739,0.831,1.11),vec3(1.27,0.91,0.67),orange);
    vec3 c=plate*day*(0.537+0.163*ember+0.673*dusk);
    c+=daylight*intensity*(0.271+0.223*halo);
    c*=1.0-0.629*cloud*sky;
    c+=sky*(sunlit*(0.023+0.093*dusk)*cloud+fire*(0.107*dusk+0.38*gleam*afterglow))*halo;
    // Distant vapour is held behind the hill. The foreground drifts
    // down the slope, thinning at the top of the trees and the masonry.
    float bank=0.781-0.291*q.x+0.119*q.x*q.x;
    float nearSide=smoothstep(-0.047,0.013,height-bank);
    float channel=0.071*lift*(air.y+0.23*sin(7.31*q.x+u_seed.x));
    float above=height-rise-channel+0.049;
    float back=bell(above/(0.071*softness))*(1.0-nearSide);
    float tree=1.0-smoothstep(0.006,0.043,intensity);
    back*=1.0-tree*smoothstep(0.461,0.683,q.x);
    float vapour=back*exp2(3.39*air.y)*(0.439+0.711*lift);
    float coverageFar=1.0-exp(-vapour);
    vec3 fogLight=mix(cool,rose,0.457)*0.157+fire*gleam*(0.053+0.119*west);
    c=mix(c,fogLight*exp2(0.571*air.y),coverageFar);
    float trail=height-rise-0.119-0.033*cos(4.39*q.x+u_seed.z)+0.113*air.y*lift;
    float low=bell(trail/(0.111*softness));
    float shelter=1.0-0.63*tree*smoothstep(0.49,0.679,q.x)*(1.0-nearSide);
    float rollOff=low*shelter*exp2(3.317*air.z+0.713*air.y);
    float density=1.0-exp(-rollOff*(0.283+0.671*lift));
    vec3 fog=mix(cool,rose,0.213+0.217*west)*(0.053+0.071*gleam);
    c=mix(c,(fog+0.019*fire*gleam)*exp2(1.317*air.z),density);
    // Warm interior light filtered through the narrow sanctuary windows.
    vec2 panePos=metres(q-vec2(0.8147,0.622));
    float panes=spot(panePos*vec2(21,28));
    float pool=panes+0.417*spot((panePos-vec2(0.049,0))*vec2(23,27));
    float glass=smoothstep(0.029,0.257,plate.r-plate.b)*pool;
    float lamp=gleam*(1.0+0.29*air.z);
    c+=fire*lamp*(0.049*pool+1.283*glass)*(1.0-0.637*density);
    c+=u_pal[0]*0.149;
    float edge=smoothstep(0.297,0.619,length((fn-0.5)*vec2(0.739,1.0)));
    float knee=0.123+0.259*edge+0.79*glass+0.297*afterglow/sqrt(coverage(u_outputRes.x/u_outputRes.y));
    float level=max(luma709(c),0.351*peak3(c));
    return c*inversesqrt(1.0+level*level/(knee*knee));
  }
`;
