// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import { glsl } from './shared.js';

// Depth planes of out-of-focus practical lights. Field-dependent mechanical
// vignetting clips the pupil into a cat's eye near the edge of the sensor.
// Bound the pupil within its cell, including at maximum size and drift.
const PUPIL = ATMOSPHERE + glsl`
  vec3 opticsLights(vec2 p, float t, float size, float softness, float fringe,
                    float drift, vec3 key, vec3 accent, vec3 white, bool garland) {
    vec3 sum = vec3(0.0);
    for(int i=0; i<9; i++) {
      float layer = float(i);
      float z = layer/8.0;
      float pitch = mix(11.0,1.40,sqrt(z));
      vec2 q = (p + drift*(0.16+0.5*z)*airWind(t+layer))*pitch + u_seed.xy + layer*5.31;
      vec2 cell = floor(q);
      vec2 rand = hash22(cell + u_seed.zw);
      vec2 bulb = hash22(cell.yx+u_seed.xy);
      vec2 center = (cell+0.5-u_seed.xy-layer*5.31)/pitch;
      vec2 d = fract(q)-0.5 + 0.25*(bulb-0.5);
      float radius = size*(0.069+0.098*rand.x)*(0.94+0.06*sin(t+cell.y));
      vec2 disc = d/radius;
      vec2 clip = clamp(center*0.38,vec2(-0.52),vec2(0.52));
      float r = max(length(disc-clip),length(disc+clip));
      float edge = min(0.4,softness*(0.14+0.64*rand.y)+pitch/(u_resolution.y*radius));
      float stop = 1.0-smoothstep(1.0-edge,1.0+edge,r);
      float ring = exp(-abs(r-0.88)*12.0);
      float spill = exp(-dot(d,d)*24.0)*(1.0-smoothstep(0.30,0.37,length(d)));
      float level = (0.58+0.42*rand.y)*(0.86+0.14*sin(t+bulb.x*TAU));
      // Garland hangs in loose arcs. The curtain has vertical strings with
      // gradually varying brightness and a different focal plane.
      float strand = garland
        ? abs(center.y - 0.44*cos(3.6*center.x+layer*1.77) - 0.16*center.x)
        : abs(fract(center.x*3.1+layer*0.27)-0.5);
      float cluster = exp(-strand*strand*15.0);
      float density = (0.055+0.71*cluster)*(0.53+u_complexity);
      float gate = smoothstep(0.97,1.06,rand.y+density);
      vec3 tint = bulb.y<0.36 ? key : (bulb.y<0.60 ? accent : white);
      float radial = 0.09+0.91*smoothstep(0.11,0.50,abs(center.x*0.74+center.y*0.49));
      vec3 glass = tint * (0.74+0.29*ring) + fringe*ring*vec3(0.13,0.045,0.18);
      sum += gate*level*radial*(glass*stop+0.065*tint*spill)*(0.94-0.46*z);
    }
    return sum;
  }
`;

export const BOKEH_CURTAIN = PUPIL + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec3 key = airTint(u_pal[1]);
    vec3 accent = airTint(u_pal[2]);
    vec3 white = airTint(u_pal[3]);
    float t = u_theta*u_wind;
    float b = airCloud(p*vec2(5.0,1.3) + u_seed.zw + 0.5*airWind(t));
    vec3 col = u_pal[0]*0.54 + mix(key,accent,smoothstep(-0.63,0.72,p.x+b))
      * u_p.w * exp2(5.0*b) * 0.045;
    col += opticsLights(p,t,u_p.x,u_p.y,u_p.z,0.19,mix(key,white,0.18),mix(accent,white,0.28),white,false);
    return airExpose(col,fn);
  }
`;

export const HEARTHSIDE = PUPIL + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec3 velvet = airTint(u_pal[1]);
    vec3 pine = airTint(u_pal[2]);
    vec3 gold = airTint(u_pal[3]);
    float t = u_theta*u_wind;
    float needles = airCloud(p*vec2(5.2,4.7)+u_seed.xy+0.23*airWind(t));
    float fire = exp(-dot(p+vec2(0.75,0.31),p+vec2(0.75,0.31))*4.3);
    vec3 col = u_pal[0]+(mix(velvet,pine,smoothstep(-0.06,0.64,p.x+needles))*0.018
      + (gold+velvet)*fire*0.068*u_p.w)*exp2(5.2*needles);
    col += u_p.y*opticsLights(p,t,u_p.x,0.19,0.16,u_p.z*0.56,
      mix(velvet,gold,0.52),mix(pine,gold,0.60),gold,true);
    return airExpose(col,fn);
  }
`;

export const SUSPENSION = ATMOSPHERE + glsl`
  float opticsDust(vec2 p, vec2 wind, float seed) {
    float sum = 0.0;
    for (int i=0; i<4; i++) {
      float z = float(i)/3.0;
      float pitch = mix(31.0,4.0,z);
      vec2 q = p*pitch+wind*(0.37+0.52*z)+seed+float(i)*5.81;
      vec2 h = hash22(floor(q)+seed);
      vec2 d = fract(q)-0.5+0.55*(h-0.5);
      float r = length(d);
      float width = 0.013 + 0.023*z;
      float edge = min(0.15,pitch/u_resolution.y+0.036*z);
      float point = 1.0-smoothstep(width-edge,width+edge,r);
      sum += point*pow(h.y,3.0)*(0.5+0.5*u_complexity)*min(1.0,width/edge);
    }
    return sum;
  }
`;

export const NAVE = SUSPENSION + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    vec2 wind = airWind(u_theta*u_osc);
    float depth = 0.52-p.y;
    float angle = u_p.x*1.6+0.032*wind.x;
    float x = (p.x-depth*angle)/(1.0+0.36*depth*u_p.w);
    vec3 stone = airTint(u_pal[1]);
    vec3 ruby = airTint(u_pal[2]);
    vec3 amber = airTint(u_pal[3]);
    float fog = airSmoke(p*vec2(1.9,2.8)+u_seed.xy,wind*0.36);
    float haze = u_p.y*exp2(fog*2.1);
    // Apertures separated by stone piers. Narrow mullions interrupt the
    // sunlight near the window and soften as light travels across the nave.
    float penumbra = 0.009+depth*(0.085+0.12*u_p.w);
    float shards = mix(airNoise(vec2(x*83.0,u_seed.y+0.22*wind.x)),
      airNoise(vec2(x*16.0,u_seed.z)), smoothstep(0.0,0.56,depth));
    vec3 shafts = vec3(0);
    for (int i=0; i<4; i++) {
      float n = float(i);
      float offset = x - (0.72-0.16*n-0.09*n*n);
      float span = i == 1 ? 0.122 : 0.058;
      float aperture = 1.0-smoothstep(span-penumbra,span+penumbra,abs(offset));
      float bar = 1.0-smoothstep(0.003,0.009+penumbra,abs(abs(offset)-0.035));
      float trunk = aperture*(1.0-bar*exp(-depth*7.0));
      float bloom = exp(-offset*offset*32.0)*0.115;
      vec3 glass = i == 0 ? mix(stone,amber,0.66) : (i == 2 ? mix(ruby,amber,0.7) : amber);
      shafts += glass*(trunk*(0.18+0.91*shards)+bloom)*(i == 1 ? 1.35 : 0.36);
    }
    float dust = opticsDust(p,wind*2.4,u_seed.w);
    vec3 col = u_pal[0]+stone*(0.009+0.014*haze);
    col += (amber+0.34*ruby)*0.038*haze*exp(-1.7*depth);
    col += shafts*(0.56*haze+0.35)*exp(-2.65*depth);
    col += (0.17*amber+shafts*1.4)*dust*u_p.z;
    return airShaftExposure(col,fn);
  }
`;

export const DICHROIC = ATMOSPHERE + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    float t = u_theta*u_osc;
    vec3 key = airTint(u_pal[1]);
    vec3 fill = airTint(u_pal[2]);
    vec3 rim = airTint(u_pal[3]);
    vec3 col = u_pal[0] + mix(key, fill, smoothstep(-0.67,0.64,p.x))*0.022;
    // A stack of tilted filters. Each pane absorbs part of the transmitted
    // light before reflecting the softbox and the narrow polished bevel.
    for (int i=0; i<7; i++) {
      float n = float(i);
      vec2 h = hash22(u_seed.zw + vec2(n,0.0));
      float phase = t + h.x*TAU;
      float angle = u_p.x + 1.05*(h.y-0.5) + 0.083*sin(phase);
      vec2 normal = vec2(cos(angle),sin(angle));
      float x = dot(normal,p) - 0.248*(n-3.0) + 0.12*cos(phase);
      float y = dot(vec2(-normal.y,normal.x),p);
      float width = 0.112+0.176*h.x;
      float edge = abs(x)-width;
      float focus = max(0.95/u_resolution.y,u_p.y*(0.026+1.8*abs(h.x-0.47)));
      float mask = 1.0-smoothstep(-focus,focus,edge);
      float fresnel = exp(-abs(edge)*11.0);
      float strip = exp(-abs(edge)*1.45/focus);
      float coating = 0.5+0.5*sin(4.0*x+2.1*y+phase);
      float specular = exp(-abs(y-0.56*cos(phase))*4.8);
      float weight = (i==0 || i==3 || i==5) ? u_complexity : 1.0;
      vec3 glass = mix(key,fill,mix(h.y,coating,u_p.w));
      col *= 1.0 - mask*weight*(vec3(0.50)-glass*0.30);
      col += glass*weight*mask*(0.016+0.22*fresnel)*(0.22+specular);
      vec3 edgeTint = mix(glass,rim,0.25+0.63*specular);
      col += edgeTint*weight*u_p.z*(0.082*fresnel + (0.28+1.4*specular)*strip);
    }
    // A broad reflection may span the full frame. Give the glass a single
    // exposure shoulder so an edge never changes brightness at lyric height.
    return airExpose(col,vec2(0.5));
  }
`;

export const ACRYLIC = ATMOSPHERE + glsl`
  vec3 renderLook(vec2 uv, vec2 fn) {
    float t = u_theta*u_wind;
    vec2 p = airFrame(fn);
    float tilt = u_p.z+0.19*sin(u_seed.z);
    p = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p;
    // Frost is bonded to the sheet. It remains stationary as the lights
    // behind it drift, and gets filtered at the preview sampling frequency.
    float frost = airNoise(p*min(640.0,u_resolution.y*0.5)+u_seed.xy)-0.5;
    p.x += frost*u_p.x*0.087;
    vec3 col = u_pal[0] + u_pal[1]*0.012;
    float count = clamp(u_p.y+floor(4.0*u_complexity)-2.0,3.0,11.0);
    for (int i=0; i<11; i++) {
      float n = float(i);
      if (n>=count) break;
      vec2 h = hash22(vec2(n,u_seed.x)+u_seed.zw);
      float phase = t+TAU*h.y;
      float x = ((n+0.5+0.51*(h.x-0.5))/count-0.5)*1.88+0.11*cos(phase);
      float y = p.y - (h.y-0.5)*0.59 + 0.17*sin(phase);
      float d = length(vec2(p.x-x,max(0.0,abs(y)-0.19-0.42*h.x)));
      float width = u_p.x*(0.17+0.82*h.y);
      float r = d/width;
      float side = 1.0/(1.0+1.62*r*r);
      vec3 tint = airTint(i%3==0 ? u_pal[1] : (i%3==1 ? u_pal[2] : u_pal[3]));
      float lamp = 0.56+0.44*sin(phase+y*3.5);
      col += tint*lamp*side*(0.11+0.22*u_p.w);
      col += mix(tint,vec3(1.0),0.17)*lamp*exp(-7.0*r*r)*(0.61-0.45*u_p.w);
    }
    return airExpose(col*(1.0+frost*0.095*u_p.w),fn);
  }
`;
