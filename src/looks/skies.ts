// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { glsl } from './shared.js';
import { telescope, lightEcho } from './star-map.js';

const FRAMING = glsl`
  const vec2 focus=vec2(459.0,307.0);
  const vec2 association=vec2(0.137,0.092);
  float scaleAtFocus() { return 1.096+0.109*(u_p.x-1.4); }
  // Use the same ray to the stars in the half-resolution light pass.
  vec4 echoScene(vec2 pin) {
    vec2 center=(focus-vec2(836.0,470.5))*vec2(1.0,-1.0)/941.0;
    return vec4(center+(pin-center)/scaleAtFocus(),center+association);
  }
  vec2 viewCenter(vec2 size) {
    return vec2(463.0+0.173*size.x,281.0);
  }
`;

export const STAR_NURSERY = lightEcho(FRAMING);

export const NEBULA = telescope(FRAMING) + glsl`
  // An embedded group of young hot stars lights the near face of the
  // cloud. Through the dusty column the blue end is lost first.
  vec3 youngStar(vec2 d,float size,float px,vec3 tint) {
    float d2=dot(d,d);
    size*=min(1.0,px/opticalPixel());
    px=starFootprint(px);
    float sigma=size*size;
    float area=sigma+0.419*px*px;
    float core=exp(-d2/area)*sigma/area;
    float halo=1.0+d2/(sigma*8.1+area);
    float scatter=exp(-sqrt(d2)/(13.17*size));
    return 3.719*core*mix(tint,vec3(1.0),0.73)
          +tint*(0.179/(halo*halo)+0.0371*scatter);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float zoom=scaleAtFocus();
    float span=fieldSize().y/(941.0*zoom);
    float px=opticalPixel()*span;
    float depth=u_p.w;
    vec2 base=baseline();
    vec2 plate=focus+(nightPoint(fn)-focus)/zoom;
    vec2 ray=(plate-focus)*vec2(1.0,-1.0)/941.0;
    vec2 offset=base*(6.173+15.173*depth);
    vec2 point=plate+offset*vec2(1.0,-1.0);
    vec3 body=negativeAt(point,plateFootprint(1.0/span));
    vec3 soft=negativeAt(point,8.7);
    vec3 haze=negativeAt(point,43.9);
    vec3 layer=textureLod(u_lightField,fn,0.0).rgb;
    float valley=smoothstep(-0.019,0.023,soft.b-soft.r);
    float glow=layer.g/max(0.17,1.0-layer.g);
    float extinction=exp2(-u_p.z*(1.0-layer.r)*(1.517+2.71*depth));
    vec2 local=ray+offset/941.0-association;
    vec2 variation=(hash22(u_seed.zx+17.3)-0.5)*0.024;
    float d=length(local);
    vec3 light=mix(vec3(0.57,0.751,1.0),gel(u_pal[3]),0.197);
    vec3 gas=mix(vec3(0.103,0.789,0.943),gel(u_pal[1]),0.319);
    vec3 ember=mix(vec3(1.0,0.327,0.071),gel(u_pal[2]),0.251);
    vec3 fire=youngStar(local,0.001873,px,light);
    fire+=youngStar(local-vec2(0.023,0.0171)+variation,0.000713,px,light);
    fire+=youngStar(local+vec2(0.0513,-0.0237)-variation.yx,0.0011,px,light);
    fire+=youngStar(local+vec2(0.0237,0.0073)+variation.yx,0.00053,px,light);
    fire+=youngStar(local-vec2(0.0631,0.0097)-variation,0.00057,px,mix(light,ember,0.391));
    // Light from the association catches the ionisation
    // boundary before it reaches the smaller towers behind it.
    float rim=max(0.0,body.r-body.b);
    float edge=max(0.0,soft.r-soft.b);
    float projected=13.1*d+depth*5.17*(0.631-valley);
    float echo=swingAt(-projected,lightPhase(),crossing());
    float power=exp2(0.739*echo);
    float lightFall=1.0/(1.0+7.37*d*d);
    float knit=1.0+0.839*lightFall*power;
    vec3 dust=body*mix(vec3(0.951,0.711,0.471),gas+0.367,valley);
    dust+=ember*(0.931*rim+0.317*edge)*knit;
    dust+=haze*(0.191+0.373*glow);
    float exposure=u_p.y*(0.691+0.377*layer.r);
    vec3 c=dust*(0.367+0.637*extinction);
    c+=valley*(gas*(0.0037+0.0297*glow)+light*0.037*lightFall*extinction);
    c+=fire*(0.137+0.931*extinction);
    c*=exposure;
    c+=u_pal[0]*0.193+vec3(0.0013,0.0013,0.0021);
    float visible=extinction*mix(0.067,1.0,valley);
    float density=0.317+0.491*lightFall;
    c+=sidereal(ray,base,px,density,depth,visible)*0.833;
    return c;
  }
`;
