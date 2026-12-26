// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { NIGHT_GATE, NIGHT_LENS, nightAir } from './watchstar.js';

// The rim of the sandstone valley is well above the horizon on the
// right. The shadow of the near wall cuts into the far end of the sand.
const FRAMING = glsl`
  vec2 viewCenter(vec2 size) {
    float tall=1.0-smoothstep(0.57,1.0,size.x/size.y);
    return vec2(655.0-49.0*tall,729.0-0.227*size.y);
  }
`;

export const DESERT_AIR = nightAir(FRAMING);
export const DESERT_COMPASS = FRAMING + NIGHT_GATE + NIGHT_LENS + glsl`
  float skyline(float x) {
    // Shared vertices on both sides of each fold, including the
    // small notch just beyond the right-hand pinnacle.
    if(x<141.0) return mix(550.0,666.0,x/141.0);
    if(x<519.0) return mix(666.0,721.0,(x-141.0)/378.0);
    if(x<671.0) return mix(721.0,711.0,(x-519.0)/152.0);
    if(x<1051.0) return mix(711.0,489.0,(x-671.0)/380.0);
    if(x<1200.0) return mix(489.0,459.0,(x-1051.0)/149.0);
    if(x<1359.0) return mix(459.0,382.0,(x-1200.0)/159.0);
    if(x<1411.0) return mix(382.0,430.0,(x-1359.0)/52.0);
    if(x<1501.0) return mix(430.0,379.0,(x-1411.0)/90.0);
    return mix(379.0,197.0,(x-1501.0)/169.0);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.57,1.0,aspect);
    float scale=max(1.0,aspect*941.0/1672.0);
    vec2 p=nightPoint(fn);
    float pixel=plateFootprint(scale);
    vec3 plate=negativeAt(p,pixel);
    vec3 frost=gel(u_pal[1]),coral=gel(u_pal[2]),honey=gel(u_pal[3]);
    vec3 slate=mix(vec3(0.411,0.683,1.19),frost,0.619);
    vec3 gold=mix(honey,vec3(1.0,0.823,0.597),0.337);
    float t=lightPhase();
    vec2 size=fieldSize();
    vec2 center=nightPoint(vec2(0.5));
    float pass=0.5+(509.0-center.x)/size.x;
    float leftEdge=mix(0.171,0.249,tall);
    float dx=(u_p.z-0.619)*0.173;
    // Reframe the pass in portrait without squeezing the rock face.
    vec2 star=vec2(clamp(pass,0.279,0.327)+dx*(1.0-0.39*tall),0.817+0.009*tall);
    star.x=max(star.x,leftEdge);
    vec2 anchor=nightPoint(star);
    float clear=smoothstep(13.0,69.0,skyline(anchor.x)-anchor.y);
    vec2 d=(fn-star)*vec2(aspect,1.0);
    float magnification=mix(0.71,1.0,smoothstep(0.5,1.79,aspect));
    vec3 air=texture(u_lightField,fn).rgb-0.5;
    vec3 cloudCover=texture(u_lightField,star).rgb-0.5;
    float top=skyline(p.x)-p.y;
    float blue=smoothstep(0.007,0.03,plate.b-0.73*plate.r);
    float above=mix(smoothstep(-19.0,37.0,top),blue,bell(top/41.0));
    float pink=smoothstep(-0.09,0.21,plate.r-plate.b);
    float veil=clamp(0.371+1.17*air.r+0.49*air.b,0.0,1.0);
    float starPower=clear*(0.47+1.157*u_p.w);
    float seeing=exp(-1.571*max(0.0,0.373+cloudCover.r+0.423*cloudCover.b));
    float pool=spot(d*vec2(2.817,5.319)/magnification);
    float glowBand=bell((p.y-687.0)/119.0);
    float left=1.0-smoothstep(100.0,947.0,p.x);
    float exposure=exp2(2.719*air.g);
    vec3 tint=mix(slate,coral,clamp(0.087+pink+0.711*glowBand*left,0.0,1.0));
    vec3 sky=mix(plate,tint*luma709(plate)*1.319,0.397)*(1.119-0.339*veil);
    sky+=honey*glowBand*left*0.0193*exposure;
    sky+=slate*(0.0031+0.0167*veil);
    sky+=(coral*0.081+gold*0.149*pool)*veil*veil;
    sky+=gold*starPower*pool*(0.019+0.037*u_p.y);
    vec2 pin=skyPosition(fn);
    vec3 stars=nightStars(pin,24.37,9.1,0.173+0.213*u_p.x,t,honey);
    stars+=nightStars(pin,44.13,12.37,0.09+0.39*u_p.x,t,frost)*0.491;
    sky+=stars*exp(-1.17*veil)*smoothstep(23.0,277.0,top);
    // Cold light from overhead, warm return from the low pass.
    // Foot-slope dust catches the colored sky before the walls do.
    float location=clamp((p.x-387.0)/1137.0,0.0,1.0);
    float dry=smoothstep(0.0007,0.087,luma709(plate));
    float lamp=bell((p.y-766.0+141.0*location)/93.0);
    float light=0.79+0.319*dry+lamp*0.41*exposure;
    vec3 rock=plate*light*mix(vec3(1.0),vec3(0.73)+0.61*coral,0.59);
    rock+=slate*0.0081*dry;
    rock+=mix(coral,gold,0.591)*lamp*exposure*(0.0029+0.0037*left);
    vec3 c=mix(rock,sky,above)+0.379*u_pal[0];
    // A faint reflection of the aperture, separated from the source
    // along the horizontal axis of the cylindrical lens.
    vec2 q=d/magnification;
    float width=0.0017+0.0023*u_p.y;
    float aa=opticalPixel()/magnification;
    float spread=sqrt(width*width+0.467*aa*aa);
    float streak=bell(q.y/spread)*(width/spread)*exp(-abs(q.x)*5.81);
    float ghost=bell((q.y+0.0067)/0.0057)*bell((q.x-0.081)/0.179);
    c+=mix(gold,frost,0.751)*above*starPower*seeing*u_p.x*(0.123*streak+0.011*ghost);
    float knee=0.139+0.231*smoothstep(0.69,0.957,fn.y);
    float lum=luma709(c)/knee;
    c=c/sqrt(1.0+lum*lum);
    vec3 beam=guidingStar(turn(-0.019)*d,starPower,seeing,u_p.x,u_p.y,gold,magnification);
    return c+above*beam/(1.0+beam);
  }
`;
