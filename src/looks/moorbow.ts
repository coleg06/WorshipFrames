// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';
import { MOVING_AIR } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

const MOOR = LOCATION + glsl`
  vec2 field(vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    float span=1.0/coverage(aspect);
    vec2 size=vec2(aspect/gate,1.0)*span;
    vec2 center=vec2(0.739-0.093*size.x,0.563);
    vec2 offset=clamp(center-0.5*size,vec2(0.0),max(vec2(0),1.0-size));
    return offset+size*vec2(fn.x,1.0-fn.y);
  }
`;

// Different winds carry the cloud ceiling, the curtain of falling rain,
// and the low mist that hangs over distant hills.
export const RAIN_SQUALL = MOOR + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=field(fn);
    vec2 p=metres(q-vec2(0.713,0.571));
    vec2 wind=vec2(-1.81,0.071);
    float low=carry(p*vec2(3.31,4.69)+u_seed.xw,wind,0.113);
    float cloud=carry(p*vec2(6.93,13.41)+u_seed.zy+1.36*low,wind*1.663,0.571);
    // Rain travels down and left with the prevailing wind. In the
    // sheared frame it falls along +Y; detached wisps run ahead.
    vec2 rain=turn(-0.237)*p;
    float shower=carry(rain*vec2(7.37,1.37)+u_seed.wz,vec2(-0.397,1.039),0.217);
    float fine=carry(rain*vec2(28.13,5.79)+0.59*shower+u_seed.yx,vec2(-1.791,4.369),0.759);
    float mist=carry(p*vec2(4.91,17.31)+u_seed.yz,wind*1.39,0.319);
    vec3 value=vec3(low+0.391*cloud,shower+0.247*fine,mist)*0.639;
    return 0.5+value*inversesqrt(1.0+4.0*value*value);
  }
`;

export const RAINBOW = MOOR + LIGHT_MOTION + glsl`
  // A rainbow subtends an angle at the eye. Project directions through
  // the entire camera gate, even if only one side of the arc is visible.
  // The primary has red on the outside, around 42 degrees, and violet
  // towards 40 degrees. The secondary is broader and reversed.
  vec3 spectrum(float d,float aa) {
    vec3 x=vec3(d)-vec3(0.591,0.089,-0.419);
    vec3 band=vec3(0.599,0.553,0.594);
    vec3 width=sqrt(band*band+aa*aa);
    vec3 a=x/width;
    vec3 color=exp(-a*a)*band/width;
    // Superimpose neighbouring wavelengths and diffuse white light
    // instead of painting three isolated stripes on the cloud.
    float spread=1.0+aa*aa;
    float diffuse=exp(-d*d/spread)*inversesqrt(spread);
    color.r+=0.113*color.b;
    return color*vec3(1.0,0.91,0.617)+vec3(0.167,0.217,0.253)*diffuse;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 q=field(fn);
    float scale=coverage(u_outputRes.x/u_outputRes.y);
    vec3 film=landscapeAt(q,941.0*filmPixel()/scale);
    vec3 air=textureLod(u_lightField,fn,0.0).rgb-0.5;
    vec2 screen=metres(q-0.5)*vec2(1.0,-1.0);
    vec3 anti=normalize(vec3(-0.365,-0.447,1.0));
    vec3 look=normalize(vec3(screen,1.37));
    float theta=degrees(acos(clamp(dot(look,anti),-1.0,1.0)));
    float width=0.26+5.341*u_p.z;
    float pixel=degrees(opticalPixel()/scale/1.37);
    float d=(theta-41.03)/width;
    float aa=0.671*pixel/width;
    float t=lightPhase();
    float move=swingAt(0.391,t,min(1.0,lightTravel(1.0)));
    float gap=swingAt(1.97,t,min(1.0,lightTravel(1.0)));
    // The rain occupies the valley in front of the far grey peaks.
    // Hold it behind the ridge, including small breaks between rocks.
    float cloud=smoothstep(-0.013,0.033,film.b-film.r);
    float valley=1.0-smoothstep(0.527,0.681,q.y);
    float sky=valley*mix(1.0,cloud,smoothstep(0.493,0.633,q.y));
    float storm=exp2(1.173*air.x+0.317*air.z);
    float rain=exp2(1.459*air.y+0.439*air.x);
    float clearing=bell((q.x-0.739+0.079*air.x-0.073*move)*3.571);
    float base=clearing*(0.823+0.27*gap);
    vec2 point=screen-1.37*anti.xy/anti.z;
    float direction=atan(point.y,point.x);
    float opening=bell(4.37*(direction-0.671-0.147*move));
    float depth=length(point);
    vec2 ray=vec2(direction*18.7+0.231*gap,depth*3.73+u_seed.x);
    float streak=brush(ray+air.xy*0.67);
    float pass=bell((depth-1.069-0.173*gap)*2.39);
    float scatter=exp2(0.497*streak+1.271*air.x+0.779*air.y);
    float shafts=opening*scatter*pass;
    float light=u_p.y;
    vec3 sun=mix(vec3(1.0,0.777,0.491),gel(u_pal[3]),0.119);
    vec3 cold=mix(vec3(0.477,0.659,0.881),gel(u_pal[1]),0.219);
    vec3 moss=mix(vec3(0.917,0.837,0.619),gel(u_pal[2]),0.119);
    vec3 land=mix(film,moss*luma709(film),0.163);
    float sunlit=exp2(1.719*air.z+0.739*air.x);
    float gold=smoothstep(0.003,0.173,film.r-film.b);
    float wash=0.351+light*(0.229+0.631*base)*sunlit;
    land*=wash*(0.417+0.309*gold);
    land+=sun*0.0137*light*base*gold*sunlit;
    vec3 skyColor=mix(film,cold*luma709(film),0.347)*(0.231+0.217*storm);
    float spray=bell((q.y-0.527)*3.39);
    float curtain=smoothstep(0.133,0.513,q.y+0.093*air.z);
    float backlight=smoothstep(0.017,0.131,luma709(film));
    skyColor+=spray*curtain*(cold*0.0137*rain*backlight+sun*0.0431*shafts*light);
    // Diffuse scattered light fills the inside of the bow. The zone
    // between the two orders receives less light.
    float dry=smoothstep(42.1,43.91,theta)*(1.0-smoothstep(49.3,51.1,theta));
    float breaks=smoothstep(-0.51,0.231,air.y+0.41*air.x);
    float moisture=smoothstep(0.071,0.567,q.y+0.121*air.x);
    float wet=(0.021+0.939*base+0.231*shafts)*(0.351+0.839*breaks);
    wet*=0.073+0.927*moisture;
    float presence=wet*u_p.x;
    skyColor*=exp(-0.417*dry*base*u_p.x*moisture);
    skyColor+=presence*vec3(0.047,0.049,0.043)*(1.0-smoothstep(-0.39,1.07,d));
    vec3 colors=spectrum(d,aa)+0.109*spectrum((51.67-theta)/(1.71*width),aa/1.71);
    skyColor+=presence*0.179*colors;
    vec3 c=mix(land,skyColor,sky);
    c+=0.129*u_pal[0]+cold*0.0019;
    float knee=0.167+0.279*smoothstep(0.147,0.691,luma709(c));
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
