// SPDX-License-Identifier: Apache-2.0
import { WIND_LOCATION } from './location.js';
import { glsl } from './shared.js';

// Three layers, projected at different depths. The faster, finer eddies
// follow the bends of the lower layer as they pass through the valley.
// Cache in scene space so edges survive portrait and panoramic crops.
export const RIDGE_WEATHER = WIND_LOCATION + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(fn);
    float high=windAt(p*vec2(2.18,4.02)+u_seed.wy,1.49);
    float low=windAt(p*vec2(3.19,11.14)+vec2(0.39,0.73)*high,2.21);
    vec2 ripple=p*vec2(9.61,33.7)+vec2(0.59*low,0.73*low+0.41*high);
    float wisps=windAt(ripple+u_seed.xy,4.91);
    return clamp(vec3(0.5)+vec3(high,low,wisps)*0.427,0.0,1.0);
  }
`;

const RANGE = WIND_LOCATION + glsl`
  struct View {
    vec2 uv;
    vec3 rock;
    vec3 air;
    float footprint;
  };
  View overlook(vec2 fn,float scale,vec2 axis){
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=scale*coverage(aspect);
    vec2 radius=vec2(aspect/gate,1.0)/(2.0*aperture);
    vec2 q=filmGate(fn,aperture,clamp(axis,radius,1.0-radius));
    float px=941.0*filmPixel()/aperture;
    vec3 air=texture(u_lightField,q).rgb-0.5;
    return View(q,landscapeAt(q,px),air,px);
  }
  float veil(vec3 v,float f) {
    return smoothstep(-0.32,0.46,0.53*v.r+v.g+f*v.b);
  }
  vec3 filmic(vec3 c, float shoulder){
    return c/(1.0+shoulder*luma709(c));
  }
`;

// The atmospheric blue in the shadows separates the distant spruce
// forest from wet green needles close to the lens.
export const VALLEY_MIST = RANGE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float scale=(u_p.x-0.68)/0.97;
    View s=overlook(fn,1.01+0.37*scale,vec2(0.418,0.456));
    vec2 q=s.uv;
    vec3 a=s.air;
    float thin=smoothstep(0.001,0.026,s.rock.b-0.48*s.rock.g);
    float pass=q.y-0.63*q.x;
    float slope=bell((pass-0.011+0.102*a.g)*7.9);
    float ravine=spot((q-vec2(0.617,0.52))*vec2(2.47,3.45));
    float light=exp2(1.28*a.r+0.31*a.b);
    float depth=u_p.y*(0.146+0.854*thin);
    float soft=veil(a,0.45);
    float mist=soft*soft*depth*(0.091+0.39*ravine+0.68*slope);
    vec3 spruce=skylight(s.rock,0.34)*(0.74+0.19*light);
    vec3 vapor=mix(vec3(0.48,0.656,0.706),gel(u_pal[2]),0.28);
    vec3 ice=mix(vec3(0.814,0.951,0.919),gel(u_pal[3]),0.32);
    float scattering=1.0-exp(-0.97*mist);
    vec3 c=mix(spruce,vapor*u_p.z*(0.081+0.113*light),scattering);
    // Cross light on the bathed slope behind the nearest trees.
    float flank=spot((q-vec2(0.79,0.676))*vec2(5.41,4.21));
    c+=s.rock*flank*ice*light*u_p.z*0.93;
    c+=ice*thin*depth*(0.004+0.018*light)*u_p.z;
    return filmic(c,2.38);
  }
`;

export const MISTY_RIDGES = RANGE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float scale=(u_p.z-1.3)/4.2;
    float height=(u_p.x-0.16)/0.46;
    View s=overlook(fn,1.09+0.24*scale,vec2(0.716,0.375+0.192*height));
    vec2 q=s.uv;
    vec3 a=s.air;
    vec3 base=s.rock;
    vec3 cool=mix(vec3(0.37,0.51,0.72),gel(u_pal[1]),0.27);
    vec3 dusk=mix(vec3(1.0,0.51,0.284),gel(u_pal[3]),0.22);
    float mist=veil(a,0.52);
    float high=smoothstep(0.021,0.149,base.r-0.39*base.b);
    float cloud=exp2(1.61*a.r+0.16*a.b+0.42*a.g);
    float band=q.y+0.34*q.x-0.93;
    float fog=bell((band+0.127*a.r+0.047*a.b)*5.32);
    float distant=smoothstep(0.009,0.064,base.b-0.59*base.r);
    float lit=smoothstep(0.51,0.8,q.x)*smoothstep(0.026,0.19,base.r);
    float glow=spot((q-vec2(0.046,0.519))*vec2(3.47,9.81));
    vec3 c=skylight(base,0.33)*(0.68+u_p.w*(0.18+0.41*high*cloud));
    // The last alpenglow retreats up the cliff as thin cloud crosses
    // the gap to the west. A cool bank travels below the sunlit rocks.
    float snowline=0.225-0.32*a.r-0.16*a.g;
    float sun=1.0-smoothstep(snowline-0.072,snowline+0.075,q.y);
    c+=dusk*base*lit*u_p.w*(0.58+1.18*cloud)*sun;
    c+=glow*dusk*cloud*u_p.w*(0.14+0.61*high);
    float banks=u_p.y*distant*fog*mist;
    c=mix(c,cool*(0.11+0.19*cloud),1.0-exp(-1.73*banks));
    float crack=spot((q-vec2(0.782,0.109))*vec2(3.64,7.41));
    return filmic(c,3.92-1.37*crack);
  }
`;

export const DAWN_CANYON_HORIZON = RANGE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float zoom=(u_p.x-1.4)/4.2;
    View s=overlook(fn,1.008+0.43*zoom,vec2(0.246,0.486));
    vec2 q=s.uv;
    vec3 a=s.air;
    vec3 base=s.rock;
    float wind=exp2(1.46*a.r+0.43*a.g);
    float light=exp2(1.56*a.g+0.71*a.b);
    float ledge=q.y-0.074*q.x+0.021*a.g;
    float gap=bell((ledge-0.459)*11.37);
    float valley=bell((ledge-0.56)*14.3)+0.13*bell((ledge-0.633)*37.6);
    float open=smoothstep(0.057,0.18,luma709(base));
    float nearRock=1.0-smoothstep(0.018,0.064,base.b+0.27*base.g);
    float sky=1.0-smoothstep(0.44,0.53,q.y);
    float sun=spot((q-vec2(0.216,0.448))*vec2(5.78,14.86));
    vec3 sand=mix(vec3(0.91,0.48,0.24),gel(u_pal[2]),0.243);
    vec3 copper=mix(vec3(1.0,0.51,0.192),gel(u_pal[3]),0.14);
    vec3 gold=mix(vec3(1.0,0.777,0.44),copper,0.72*u_p.w);
    vec3 c=skylight(base,0.34)*mix(vec3(0.63,0.81,1.17),vec3(1.29,0.91,0.71),u_p.w);
    c*=0.67+0.28*mix(light,wind,sky);
    c+=copper*base*gap*wind*u_p.w*0.39;
    c+=gold*u_p.y*open*(sun*1.17+0.118*gap)*wind;
    // The light is behind the spire. Separate thin, high ribbons of
    // dust on the valley floor from openings in the ceiling of cloud.
    float dust=(1.0-nearRock)*valley*veil(a,0.59)*u_p.z;
    c=mix(c,sand*(0.127+0.148*light),1.0-exp(-1.83*dust));
    c+=sand*base.r*nearRock*(0.18+0.39*light)*u_p.y;
    float gleam=spot((q-vec2(0.048,0.469))*vec2(11.3,18.4));
    return filmic(c,4.77-1.85*gleam);
  }
`;

export const MOONLIT_CANYON_MIST = RANGE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float distance=(u_p.x-0.12)/0.24;
    float spacing=(u_p.z-6.0)/9.0;
    View s=overlook(fn,1.013+0.157*spacing,vec2(0.564,0.414+0.178*distance));
    vec2 q=s.uv;
    vec3 a=s.air;
    vec3 base=s.rock;
    vec3 silver=mix(vec3(0.707,0.828,1.0),gel(u_pal[3]),0.18);
    vec3 air=mix(vec3(0.19,0.33,0.61),gel(u_pal[2]),0.148);
    float glen=smoothstep(0.017,0.071,base.b-0.89*base.r);
    float bowl=spot((q-vec2(0.339,0.535))*vec2(2.61,5.42));
    float rock=smoothstep(0.018,0.055,base.r)*smoothstep(0.32,0.72,q.x);
    float opening=exp2(1.73*a.r+0.69*a.g);
    float fog=veil(a,0.49);
    fog*=fog*(0.037+0.844*bowl)*(1.0-0.97*rock);
    // Use a second sample above the ledge. The reflected sky on snow
    // and stone picks out the actual steps and cracks in the near wall.
    vec2 stepUp=vec2(0.00042,-0.0013-0.0096*spacing);
    vec3 above=landscapeAt(q+stepUp,1.1+s.footprint);
    float frost=smoothstep(0.074,0.471,base.b);
    float ledge=smoothstep(0.005,0.09,base.g-above.g);
    float rim=(0.42+0.58*opening)*u_p.w*rock;
    float glow=spot(q*vec2(2.97,4.66));
    vec3 c=skylight(base,0.367)*(0.61+distance*0.33+0.18*opening);
    c+=silver*(frost+0.27*ledge)*rim*0.141;
    c+=silver*glow*(0.059+0.17*opening)*u_p.w;
    float haze=(0.079+0.921*glen)*fog*u_p.y*(0.41+1.26*distance);
    c=mix(c,air*(0.19+0.28*opening),1.0-exp(-1.7*haze));
    c+=air*base.b*glen*glow*u_p.y;
    return filmic(c*1.14,1.37);
  }
`;

// Wind follows the slope. Different heights travel at different speeds.
// Attenuation and forward scattering are accumulated back to front so
// that a denser billow can pass in front of a sunlit one.
export const CLOUD_BANK = WIND_LOCATION + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=turn(0.214)*metres(fn);
    float speed=0.19+1.61*u_p.y;
    float wide=windAt(p*vec2(2.38,4.93),1.34*speed);
    float roll=windAt(p*vec2(3.76,8.17)+wide*vec2(0.54,0.94),2.67*speed);
    float v=0.0,light=0.0;
    for(int i=0;i<3;i++){
      float k=float(i);
      float s=1.0+0.64*k;
      vec2 wind=p*s*vec2(5.37,10.36)+k*vec2(37.48,21.94);
      wind+=vec2(0.61*wide-0.53*roll,0.43*wide+0.33*roll);
      float neck=windAt(wind,2.78*s*speed);
      float density=0.17*wide+0.41*roll+neck*0.37;
      float opacity=0.71*smoothstep(-0.18+0.038*k,0.43,density);
      v=mix(v,1.0,opacity);
      light=mix(light,0.27+0.115*k+0.23*neck,opacity);
    }
    return clamp(vec3(v,light,0.5+0.39*wide),0.0,1.0);
  }
`;

export const CLOUD_SEA = RANGE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    View s=overlook(fn,1.047+0.268*u_p.x,vec2(0.563,0.493-0.117*u_p.x));
    vec2 q=s.uv;
    vec3 cover=s.air+0.5;
    vec3 base=s.rock;
    vec3 silver=mix(vec3(0.776,0.818,1.0),gel(u_pal[3]),0.24);
    vec3 warm=mix(vec3(1.0,0.61,0.39),gel(u_pal[2]),0.21);
    vec3 air=mix(vec3(0.329,0.367,0.611),gel(u_pal[1]),0.191);
    float sun=spot(q*vec2(2.8,4.51));
    float ridge=smoothstep(0.006,0.047,base.b-0.69*base.r);
    // Preserve the rock profile against the wind. A few thin streamers
    // cross the submerged portion of each hill only.
    float nearWall=smoothstep(0.259,0.428,q.x+q.y-1.05);
    float altitude=smoothstep(0.16,0.52,q.y);
    float edge=1.0-smoothstep(0.013,0.112,base.b);
    float vapor=mix(ridge,1.0,edge*altitude*0.28)*(1.0-0.81*nearWall);
    vec2 sunRay=vec2(-0.006,-0.012);
    float edgeLight=smoothstep(0.013,0.317,cover.r-texture(u_lightField,q+sunRay).r);
    vec3 key=mix(silver,warm,sun);
    float beam=exp2((cover.b-0.5)*1.9);
    float scatter=0.12*cover.r+cover.g;
    vec3 cloud=air*0.081;
    cloud+=key*(0.176*scatter+edgeLight*0.029)*beam*(0.23+u_p.w);
    vec3 c=skylight(base,0.36)*(0.77+0.22*beam);
    float opacity=vapor*(0.019+u_p.z)*(0.017+cover.r*1.12);
    c=mix(c,cloud,1.0-exp(-1.71*opacity));
    c+=warm*sun*base.r*(0.37+0.91*u_p.w)*beam;
    return filmic(c,1.73);
  }
`;
