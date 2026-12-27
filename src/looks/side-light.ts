// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Air lit by a source to one side of an otherwise dark room. A
// narrow shaft catches only grains crossing it at the right depth.
export const SIDE_LIGHT = STILL_LIFE + BOUNDED_LIGHT + glsl`
  // The main exposure occupies 1672 × 941 pixels. The second
  // exposure is a view along the same wall or worktop, stored
  // below it with a gutter so the mipmaps do not meet at the join.
  vec2 roomCamera(vec2 fn,vec2 screen,vec2 subject,float scale) {
    vec2 ray=(fn-screen)*vec2(u_resolution.x/u_resolution.y,-1.0);
    return subject+ray*(941.0/scale);
  }
  float roomFootprint(float scale) {
    return 941.0*filmPixel()/scale;
  }
  vec3 alcoveAt(vec2 p,float footprint,bool right,float fill) {
    vec2 size=vec2(textureSize(u_material,0));
    float aspect=u_resolution.x/u_resolution.y;
    float beyond=right ? p.x-1672.0 : -p.x;
    float advance=smoothstep(1.778,2.147,aspect);
    float overlap=mix(17.0,301.0,advance);
    float weight=smoothstep(-overlap,-2.0,beyond);
    // At thumbnail sizes both levels sampled by the trilinear filter
    // must stay on the same exposure, even with a non-power-of-two atlas.
    footprint=min(footprint,32.0);
    float edge=1.1*exp2(ceil(log2(max(1.0,footprint))));
    vec2 q=clamp(p,vec2(0.0),vec2(1672.0-edge,941.0-edge));
    vec3 mainView=negativeAt(q,footprint);
    if(right) {
      float table=smoothstep(407.0,603.0,p.y);
      // Balance the cool shadow at the end of the first wall against
      // the warmer plaster. Let the table recede into a single shadow.
      float west=smoothstep(-591.0,-251.0,beyond)*(1.0-table);
      mainView=mix(mainView,vec3(1.451,0.941,0.659)*luma709(mainView),0.813*west);
      fill*=mix(0.883,0.412-0.082*smoothstep(-121.0,1371.0,beyond),table);
    }
    // Colour correction starts before the overlap, so finish it
    // before returning even when the second exposure is out of shot.
    if(beyond<=-overlap)return mainView;
    float z=(size.y-960.0)/941.0;
    float x=(beyond+301.0)*z;
    float y=p.y*z;
    // Match both vanishing lines at the back of the table.
    if(right)y+=13.71*bell((p.y-481.0)/222.0);
    vec2 outside=vec2(right?x:size.x-x,960.0+max(edge,y));
    vec3 room=negativeAt(outside,max(1.0,footprint*z));
    float light=1.0-0.281*smoothstep(0.0,2317.0,beyond);
    return mix(mainView,room*(fill*light),weight);
  }

  float sideDust(vec2 metres,vec2 direction,float beam,float depth,float travel,float phase,float pixel) {
    float scattered=0.0;
    for(int i=0;i<3;i++) {
      float layer=float(i);
      float pitch=8.19+3.83*layer;
      vec2 grid=metres*pitch+u_seed.xy+layer*13.751;
      vec2 cell=floor(grid);
      vec2 place=hash22(cell+u_seed.zw+layer*4.32);
      vec2 fate=hash22(cell.yx+u_seed.xw+layer*8.71);
      float offset=TAU*fate.x;
      float z=0.33*layer+0.14*swingAt(offset,phase,travel);
      vec2 delta=fract(grid)-0.5-(place-0.5)*0.307;
      delta-=vec2(0.164*swingAt(offset+2.431,phase,travel),
                  0.197*swingAt(offset,-phase,travel));
      float size=0.0051+0.0113*place.y;
      float blur=0.053*abs(z-0.317);
      float area=size*size;
      float spread=area+blur*blur+pow(min(0.107,0.68*pitch*pixel),2.0);
      float local=exp(-dot(delta,delta)/spread)*(area/spread);
      // The nearer motes cross the projected beam before the far ones.
      float cut=dot(metres,direction)+beam+0.131*z;
      float shaft=bell(cut/(0.113+0.109*depth));
      float count=smoothstep(0.962-0.191*u_complexity,1.0,fate.y);
      scattered+=shaft*count*local*(0.319+0.681*place.x);
    }
    return scattered;
  }

  // The direct light can have a much brighter core near the edge of
  // the screen. On a tall canvas, bring the mid-tones into a softer
  // shoulder as the subject moves in behind the words.
  vec3 sideExposure(vec3 c,vec2 fn,float low,float high) {
    vec2 d=(fn-0.5)*vec2(1.0,1.37);
    float shoulder=mix(low,high,smoothstep(0.155,0.527,length(d)));
    float relative=luma709(c)/shoulder;
    return c*inversesqrt(1.0+relative*relative);
  }
`;
