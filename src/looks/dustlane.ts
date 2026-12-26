// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { lightEcho, telescope } from './star-map.js';
import { DIFFRACTION } from './watchstar.js';

const FRAMING = glsl`
  vec2 viewCenter(vec2 size) { return vec2(836.0,470.5); }
  vec4 echoScene(vec2 pin) {
    vec2 band=turn(u_p.x)*pin;
    return vec4(band,vec2(-0.429,0.141));
  }
`;

export const DUST_FIELD = lightEcho(FRAMING);

export const INTERSTELLAR = telescope(FRAMING) + DIFFRACTION + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_outputRes.x/u_outputRes.y;
    vec2 size=fieldSize()/941.0;
    float span=size.y;
    vec2 view=skyPosition(fn);
    mat2 orientation=turn(u_p.x);
    // Meter the long axis against the diagonal of the entire frame.
    // Turning the field never exposes the two ends of the dust lane.
    float halfDiagonal=0.5*length(size);
    float scale=0.813/max(0.673,halfDiagonal);
    vec2 base=orientation*baseline();
    vec2 st=orientation*view;
    vec2 lane=st+base*0.00137;
    lane.y-=0.147*min(1.0,span*1.97);
    vec2 p=lane*scale;
    vec2 coord=vec2(836.0,470.5)+p*vec2(941.0,-941.0);
    float opacity=1.0-smoothstep(0.339,0.487,abs(p.y));
    vec3 shot=opacity*negativeAt(coord,plateFootprint(1.0/(span*scale)));
    vec3 blurred=opacity*negativeAt(coord,13.1);
    vec3 wide=opacity*negativeAt(coord,41.7);
    vec3 layers=textureLod(u_lightField,fn,0.0).rgb;
    float gas=u_p.y;
    float extinction=layers.r;
    float light=layers.g/max(0.17,1.0-layers.g);
    float glow=layers.b/max(0.17,1.0-layers.b);
    vec3 blue=mix(vec3(0.271,0.393,0.819),gel(u_pal[1]),0.461);
    vec3 rose=mix(vec3(0.937,0.349,0.439),gel(u_pal[2]),0.457);
    vec3 pearl=mix(vec3(1.0,0.831,0.659),gel(u_pal[3]),0.331);
    // The luminous bulge lies behind a closer, clumpy dust lane.
    // The foreground knots screen the distant star clusters too.
    float local=luma709(shot);
    float laneLight=luma709(wide);
    float openings=smoothstep(0.083,0.87,local/(0.009+laneLight));
    float depth=1.0-smoothstep(0.0,0.029,laneLight);
    float clear=mix(openings,0.903,depth);
    float shadow=exp(-gas*max(0.0,luma709(blurred-shot))*3.91);
    vec3 dye=mix(blue,rose,smoothstep(-0.023,0.097,blurred.r-blurred.b));
    vec3 body=shot*(vec3(0.597)+0.391*dye)+0.273*dye*local;
    vec3 c=u_pal[0]*0.237+vec3(0.00127,0.00153,0.0037);
    float fall=exp2(-1.11*gas*(1.0-extinction));
    float energy=gas*fall*(0.417+0.413*glow);
    c+=body*energy*shadow+laneLight*dye*0.119*gas;
    float veil=opacity*smoothstep(0.0007,0.022,laneLight);
    c+=blue*0.0047+veil*(0.0123*blue*light+0.0079*rose*glow);
    float lum=luma709(c);
    c*=inversesqrt(1.0+pow(lum/0.231,2.0));
    float stars=u_p.z;
    float px=opticalPixel()*span;
    vec2 sky=st+vec2(-3.19,2.76);
    float visibility=clear*extinction;
    vec3 field=sidereal(sky,base,px,stars*0.437,0.573,visibility);
    vec3 distant=starLayer(sky+0.00137*base,79.39,27.49,0.719*stars,px);
    c+=field*(0.631+0.377*visibility)*stars;
    c+=distant*stars*min(1.0,laneLight*17.31)*visibility;
    // Set the beacon on the clear side of the lane. As the field turns
    // level, let it pass through the dark lower sky below the bulge.
    float shift=sin(u_p.x);
    float room=smoothstep(0.421,1.193,abs(shift)*size.x);
    vec2 home=vec2(0.5-0.273*tanh(4.73*shift),0.213+0.497*room);
    vec2 beacon=home-baseline()*0.0117/size;
    vec2 ray=(fn-beacon)*vec2(aspect,1.0);
    // Attenuate the point once, before diffraction at the aperture.
    float through=textureLod(u_lightField,clamp(beacon,0.0,1.0),0.0).r;
    float screen=0.731+0.231*min(1.0,aspect);
    float flux=(0.371+0.513*sqrt(through))*u_p.w;
    c+=guidingStar(turn(0.171)*ray,flux,1.0,0.317,0.337,pearl,screen);
    return c;
  }
`;
