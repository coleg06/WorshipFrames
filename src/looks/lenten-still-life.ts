// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SIDE_LIGHT } from './side-light.js';

// Top framing keeps the title area above the lit pages and the dish.
// Continue the adjoining dark wall to the left on panoramic displays.
// A tall frame follows the book's gutter or the earthenware rim.
const READING_ROOM = SIDE_LIGHT + glsl`
  vec3 readingGate(vec2 fn,float subject,float scale) {
    float aspect=u_resolution.x/u_resolution.y;
    float height=941.0/scale;
    float width=height*aspect;
    float right=min(subject+0.5*width,1667.0);
    float left=right-width;
    float x=left+fn.x*width;
    float y=5.0+(1.0-fn.y)*height;
    return vec3(x,y,height*filmPixel());
  }
  // Do not let a broad light stripe wash out the centre in a tall
  // crop. Preserve the fine bright edges inside pages and ash instead
  // of flattening the whole printed column to one level.
  vec3 readingExposure(vec3 light,vec2 fn) {
    vec2 off=abs(fn-0.5);
    float shoulder=0.091+0.243*smoothstep(0.327,0.491,off.x)
        +0.393*smoothstep(0.187,0.41,off.y);
    return light*pow(1.0+luma709(light)/shoulder,-0.847);
  }
  // Transient penumbra of trees beyond the window, projected across the
  // floor. A single broad opening and its two neighbours share an edge.
  float shutterLight(vec2 p,float offset,float passing) {
    float line=p.x+0.97*p.y;
    float opening=bell((line-1777.0-offset)/313.0);
    float rim=bell((line-1387.0-offset)/107.0);
    float trees=billow(p*vec2(0.0031,0.0023)+u_seed.zy+vec2(0.537*passing,0.317*passing));
    return (0.893*opening+0.513*rim)*exp2(1.391*trees);
  }
`;

export const BOOK_LIGHT = READING_ROOM + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 gate=readingGate(fn,1409.0,1.021+0.167*u_p.x);
    vec2 p=gate.xy;
    float t=lightPhase(),span=boundedTravel(1.817,1.113);
    float pass=swingAt(u_seed.w*0.771,t,span);
    float focus=swingAt(0.19+0.673*u_seed.z,t,span);
    float f=max(1.0,gate.z);
    vec3 light=mix(vec3(1.0,0.829,0.483),gel(u_pal[3]),0.173);
    vec3 glass=mix(vec3(0.193,0.613,0.317),gel(u_pal[1]),0.371);
    vec3 book=roomAt(p,f,glass,WALL_LEFT);
    vec3 page=roomAt(p,max(17.0,f),glass,WALL_LEFT);
    float edge=(book.r-page.r)/(0.117+page.r);
    float foil=smoothstep(0.037,0.337,book.r-book.b);
    // The deck of pages, ribbon and uncovered wood all face the light
    // at different angles. Meter the edge of the gold separately.
    float fore=bell((p.y+0.159*(p.x-1187.0)-631.0)/71.0);
    float head=bell((p.x-1197.0-243.0*focus+0.771*(p.y-557.0))/97.0);
    float window=shutterLight(p,113.0*pass+173.0,focus);
    float tilt=0.63+0.197*pass+0.27*head;
    float leaf=fore*foil*tilt*(0.071+0.531*max(0.0,edge))*u_p.z;
    float gold=0.731+u_p.y*(0.611+1.19*window);
    float green=(1.0-smoothstep(203.0,363.0,p.y))*smoothstep(573.0,1337.0,p.x);
    vec3 c=roomLight(book,0.311)*(0.231+0.719*gold+0.137*focus);
    c+=glass*green*(0.013+page.g*(0.137+0.251*pass))*u_p.y;
    c+=light*leaf+page*0.057*window;
    vec2 world=(p-vec2(1331,470))/941.0;
    float air=sideDust(world,vec2(0.781,0.627),0.077*pass,0.61,span,t,gate.z/941.0);
    float above=1.0-smoothstep(371.0,571.0,p.y);
    float beam=bell((p.x+1.29*p.y-1717.0-173.0*pass)/263.0);
    c+=light*(above*beam*(0.007+0.009*window)+air*0.279)*(0.391+1.71*u_p.w);
    return readingExposure(c,fn);
  }
`;

export const ASH_DISH = READING_ROOM + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.841,5.31,aspect);
    vec3 gate=readingGate(fn,1249.0,1.017+0.107*u_p.x+0.311*wide);
    gate.y+=wide*181.0;
    vec2 p=gate.xy;
    vec3 dawn=mix(vec3(0.63,0.799,1.0),gel(u_pal[3]),0.193);
    vec3 linen=mix(vec3(0.471,0.219,0.773),gel(u_pal[2]),0.313);
    float t=lightPhase(),span=boundedTravel(1.917,1.113);
    float turn=swingAt(0.981*u_seed.x,t,span);
    float breeze=swingAt(1.709*u_seed.z,t*2.0,span);
    float wind=swingAt(0.791*u_seed.y,t,span);
    float f=max(1.0,gate.z);
    vec3 stone=alcoveAt(p,f,false,0.687);
    vec3 dust=alcoveAt(p,max(13.0,f),false,0.687);
    float depth=luma709(stone)-luma709(dust);
    vec2 clay=(p-vec2(1239.0,593.0))/vec2(183.0,131.0);
    float dish=1.0-smoothstep(0.87,1.17,length(clay));
    // Direct light is interrupted by a deep window reveal. It catches
    // the relief in the ash while the rougher stone scatters it.
    float beam=p.x+1.31*p.y+249.0*wind+31.0*breeze;
    float split=0.87*bell((beam-1667.0)/209.0)+1.43*bell((beam-2019.0)/157.0);
    float cut=shutterLight(p,-101.0+231.0*turn,wind);
    // The grazing patch crosses the slate first, then climbs the
    // bowl. Its passing shadow changes the contrast in the ash.
    float frame=bell((beam+69.0*turn-1847.0)/97.0);
    float rake=(0.841*split+0.417*cut)*(1.0-0.733*frame);
    float sun=0.247+(0.31+0.857*u_p.y)*(0.181+1.151*rake);
    float silk=smoothstep(1327.0,1547.0,p.x)*smoothstep(0.003,0.093,stone.b-stone.g);
    float fold=bell((beam+41.0*breeze-2237.0)/131.0);
    vec3 c=roomLight(stone,0.193)*sun;
    c+=linen*silk*(0.153+0.73*fold+0.107*breeze)*stone.b*u_p.w;
    c+=dawn*(1.013*dish+0.093)*rake*max(0.0,depth)*u_p.y;
    vec2 world=(p-vec2(1271.0,551.0))/941.0;
    float particles=sideDust(world,vec2(0.697,0.717),0.177+0.073*breeze,0.93,span,t,gate.z/941.0);
    float scatter=(0.0051*rake+particles*0.237)*(0.853+0.257*turn);
    c+=dawn*scatter*(0.131+1.71*u_p.z);
    return readingExposure(c*1.097,fn);
  }
`;
