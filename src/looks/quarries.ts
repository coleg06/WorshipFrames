// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';
import { GLASS } from './glass.js';
import { MOVING_AIR } from './house-lights.js';
import { RADIANCE } from './radiance.js';

// The out-of-focus canopy travels behind the window. Two swathes
// of branches move across the sun at different depths and speeds.
export const GARDEN = RADIANCE + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn)*1.62;
    float t=u_theta*max(1.0,u_osc);
    vec2 breeze=vec2(sin(t-0.73),sin(t-0.91)*0.41+0.063*sin(u_theta));
    vec2 q=p+u_seed.zx*0.19;
    float crown=carry(q*vec2(2.71,3.33),vec2(0.783,-0.443),0.119);
    float leaves=brush(8.13*q+0.71*breeze+0.83*crown);
    float holes=smoothstep(-0.193,0.411,0.63*crown+0.59*leaves);
    float opening=bell(2.731*(p.x-0.41*p.y-0.41*breeze.x-0.19));
    float shafts=bell(13.9*(p.x+0.361*p.y-0.413*breeze.y+0.291));
    vec3 forest=gel(u_pal[1]),edge=gel(u_pal[2]),sky=gel(u_pal[3]);
    vec3 field=forest*(0.101+0.053*crown+0.053*leaves);
    field+=edge*(0.021+0.677*opening+0.253*shafts);
    field+=sky*(0.413+1.537*opening+1.07*shafts)*holes;
    return wfPackRadiance(field);
  }
`;

// The transmitted image is refracted through different slopes of
// mouth-blown glass. Use the resolved height of the ripples for the
// small slopes. Leave the lead and surface patina fixed in the pane.
export const QUARRIES = GLASS + FILM_PIXEL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.931,4.817,aspect);
    float zoom=1.0+0.971*(u_p.z-0.25);
    float span=min(941.0,1672.0/aspect)/zoom;
    vec2 slack=vec2(1672,941)-span*vec2(aspect,1.0);
    vec2 pivot=vec2(836.0,470.5)+slack*vec2(0.361,-0.397+0.251*wide);
    vec2 st=(pivot+span*vec2(p.x,-p.y))/vec2(1672,941);
    float pixel=filmPixel()*span;
    float lod=log2(max(1.0,pixel));
    vec3 pane=textureLod(u_material,st,lod).rgb;
    vec3 body=textureLod(u_material,st,max(3.67,lod+0.5)).rgb;
    vec3 fog=textureLod(u_material,st,6.73).rgb;
    float depth=luma709(pane);
    float relief=(depth-luma709(body))/max(0.021,luma709(body));
    float pitch=(7.71+0.39*pixel);
    vec2 d=vec2(pitch/1672.0,pitch/941.0);
    float soft=max(2.91,lod);
    vec2 slope=vec2(
      luma709(textureLod(u_material,st+d*vec2(1,0),soft).rgb)-luma709(textureLod(u_material,st-d*vec2(1,0),soft).rgb),
      luma709(textureLod(u_material,st-d*vec2(0,1),soft).rgb)-luma709(textureLod(u_material,st+d*vec2(0,1),soft).rgb)
    );
    vec2 curvature=slope/(0.09+length(slope));
    float t=u_theta*max(1.0,u_osc);
    vec2 axis=vec2(cos(t-0.71),sin(t-0.71));
    float fold=dot(curvature,axis);
    vec2 lens=curvature*u_p.x;
    vec3 light=splitRay(0.89*p+0.277*lens,0.037*lens);
    // Translucent seeds in the glass, the ribbon of sky returned
    // by the surface and the diffuse wash do not peak together.
    float local=bell(6.317*(fold-0.217+0.157*sin(t+3.31*p.x)));
    float direct=dot(vec2(1,-0.49),p)-0.437*sin(t+1.913);
    float gleam=bell(5.173*direct);
    float edge=smoothstep(0.073,0.733,relief);
    // Thin lead strips stay opaque even when their neighbours are
    // flooded with light. Keep the local sample in the coverage test.
    float metal=1.0-smoothstep(0.011,0.061,min(depth,luma709(body)));
    vec3 key=gel(u_pal[3]),shade=gel(u_pal[1]);
    float transmission=(0.617+0.891*u_p.x)*(1.0-0.71*metal);
    float warm=smoothstep(0.079,0.613,(pane.r-pane.b)/max(peak3(pane),0.013));
    float clear=smoothstep(0.041,0.681,min(pane.r,min(pane.g,pane.b)));
    vec3 pigment=mix(shade,gel(u_pal[2]),warm);
    vec3 tint=depth*pigment/max(luma709(pigment),0.211);
    vec3 glass=mix(pane,tint,(0.373+0.173*(1.0-warm))*(1.0-clear)*(1.0-metal));
    light=mix(light,vec3(luma709(light)),0.339);
    float gleaming=0.313+0.71*bell((direct-0.63)*3.139);
    vec3 c=glass*(0.069+(0.51+1.13*gleaming)*light*transmission);
    c+=depth*shade*(0.043*(1.0-metal));
    vec3 flash=mix(vec3(1,0.819,0.51),key,0.613);
    c+=flash*edge*u_p.y*(0.017+0.387*local+0.193*gleam)*min(1.0,depth*4.13);
    c+=fog*key*u_p.y*(0.009+0.181*gleam);
    c+=u_pal[0]*0.213;
    // Reflect the sky from clear glass without erasing the fine
    // relief, or exposing the metal as a coloured strip of glass.
    vec3 silver=vec3(1.0,0.951,0.893)*depth*(0.181+0.41*luma709(light));
    c=mix(c,silver,metal*0.93);
    vec3 sky=mix(vec3(luma709(light)),light,0.51);
    vec3 reflected=depth*flash*(0.343+1.317*sky);
    c=mix(c,reflected,clear*0.387);
    float side=smoothstep(0.137,0.487,abs(fn.x-0.5));
    float high=smoothstep(0.671,0.971,fn.y);
    float knee=0.091+0.117*side+0.507*high;
    float spark=edge*local*u_p.y*smoothstep(0.071,0.573,depth);
    c+=flash*(0.239*spark+0.179*clear*high);
    float y=luma709(c)/knee;
    vec3 exposed=c/mix(1.0+y,sqrt(1.0+y*y),0.619);
    // Roll saturated highlights toward the colour of the source.
    return mix(exposed,luma709(exposed)*flash,0.67*smoothstep(0.41,1.21,peak3(exposed)));
  }
`;
