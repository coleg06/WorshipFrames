// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { lightEcho, telescope } from './star-map.js';
import { DIFFRACTION } from './watchstar.js';

const FRAMING = glsl`
  const vec2 cavity=vec2(1293.0,707.0);
  float telescopeScale(){ return 1.043+0.211*u_p.x; }
  vec4 echoScene(vec2 pin) {
    vec2 center=(cavity-vec2(836.0,470.5))*vec2(1.0,-1.0)/941.0;
    return vec4(center+(pin-center)/telescopeScale(),center);
  }
  vec2 viewCenter(vec2 size) {
    return vec2(1277.0-0.209*size.x,641.0);
  }
`;

export const ORION_FIELD = lightEcho(FRAMING);

export const ORION = telescope(FRAMING) + DIFFRACTION + glsl`
  // Three hot stars with common diffraction geometry. The fainter
  // member has a much smaller scattering halo and a close companion.
  vec3 cluster(vec2 fn,vec2 base,float aspect,vec3 hue) {
    float span=min(1.0,aspect)+0.157*smoothstep(1.91,5.13,aspect);
    float portrait=1.0-smoothstep(0.61,1.37,aspect);
    vec2 anchor=vec2(0.237+0.099*portrait,0.739+0.039*portrait);
    vec2 p=(fn-anchor)*vec2(aspect,1.0)+0.00371*base;
    mat2 roll=turn(-0.217);
    float foot=span*0.513;
    float gain=0.831*u_p.w;
    vec3 white=mix(vec3(0.691,0.819,1.0),hue,0.371);
    vec3 first=guidingStar(roll*(p+vec2(0.117,0.061)*span),gain,1.0,0.103,0.339,white,foot);
    vec3 middle=guidingStar(roll*p,0.891*gain,1.0,0.07,0.319,hue,foot*0.859);
    vec2 pair=p-vec2(0.127,0.049)*span;
    vec3 last=guidingStar(roll*pair,0.573*gain,1.0,0.043,0.31,white,foot*0.683);
    vec2 d=pair+vec2(-0.0079,0.0047)*span;
    float area=0.00000079;
    float aa=opticalPixel();
    float sigma=area+0.39*aa*aa;
    last+=white*gain*1.371*exp(-dot(d,d)/sigma)*area/sigma;
    return first+middle+last;
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=telescopeScale();
    float field=fieldSize().y/941.0;
    float span=field/zoom;
    float depth=u_p.z;
    vec2 base=baseline();
    vec2 film=cavity+(nightPoint(fn)-cavity)/zoom;
    vec2 ray=(film-cavity)*vec2(1.0,-1.0)/941.0;
    vec2 q=film+base*vec2(1.0,-1.0)*(3.1+7.19*depth);
    vec3 cloud=negativeAt(q,plateFootprint(1.0/span));
    vec3 ring=negativeAt(q,11.17);
    vec3 haze=negativeAt(q,51.71);
    vec3 fog=textureLod(u_lightField,fn,0.0).rgb;
    float line=fog.g/max(0.13,1.0-fog.g);
    float past=fog.b/max(0.13,1.0-fog.b);
    float shadow=smoothstep(0.063,0.861,luma709(cloud)/(0.006+luma709(ring)));
    float dust=brush(ray*6.71+u_seed.wy+base*0.47*u_p.y);
    float echo=swingAt(-10.71*length(ray)+0.531*dust,lightPhase(),crossing());
    float power=exp2((0.197+0.233*u_p.y)*echo);
    vec3 blue=mix(vec3(0.319,0.579,1.0),gel(u_pal[1]),0.373);
    vec3 pearl=mix(vec3(0.719,0.831,1.0),gel(u_pal[2]),0.217);
    vec3 red=mix(vec3(1.0,0.217,0.139),gel(u_pal[3]),0.367);
    vec3 hue=mix(blue,red,smoothstep(-0.019,0.031,ring.r-ring.b));
    float scatter=(0.317+0.791*fog.r)*(0.573+0.429*line);
    float normal=smoothstep(0.93,1.61,aspect)*(1.0-smoothstep(2.037,4.173,aspect));
    float gain=(0.271+0.539*depth)*scatter*(0.83+0.17*normal);
    vec3 emission=cloud*(vec3(0.673)+0.419*hue);
    emission+=haze*0.167+ring*(0.11+0.21*past);
    vec3 c=emission*power*gain+0.117*u_pal[0];
    c+=vec3(0.0013,0.00171,0.0037)+blue*(0.0041+0.017*line);
    float clarity=fog.r*(0.21+0.773*shadow);
    vec2 map=turn(1.177)*ray+vec2(-2.13,3.71);
    c+=sidereal(map,turn(1.177)*base,span*opticalPixel(),0.579*u_p.w,0.391,clarity);
    c+=cluster(fn,base,aspect,pearl);
    return c;
  }
`;
