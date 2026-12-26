// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { RADIANCE } from './radiance.js';
import { MOVING_AIR, STAGE_OPTICS } from './house-lights.js';
import { LIGHT_MOTION } from './light-motion.js';

const FRAME = glsl`
  float frameHeight() { return min(941.0,1672.0*u_outputRes.y/u_outputRes.x); }
  vec2 fixture(vec2 fn) {
    vec2 size=frameHeight()*vec2(u_outputRes.x/u_outputRes.y,1.0);
    vec2 center=vec2(1266.0-0.232*size.x,303.0);
    vec2 mid=clamp(center,0.5*size,vec2(1672,941)-0.5*size);
    return mid+(fn-0.5)*size*vec2(1,-1);
  }
`;

export const HANGING_HAZE = RADIANCE + MOVING_AIR + FRAME + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=(fixture(fn)-vec2(836,470.5))*vec2(1,-1)/941.0;
    vec2 flow=p*vec2(3.171,4.73)+u_seed.xw;
    float sweep=carry(flow,vec2(1.519,1.239),0.193);
    float wave=carry(1.871*flow+0.973*sweep,vec2(1.731,2.317),0.409);
    vec2 shear=vec2(wave,-sweep)*0.83;
    float veil=carry(flow*vec2(6.31,5.51)+shear+u_seed.zy,vec2(3.171,4.11),0.081);
    return clamp(0.5+0.391*vec3(sweep,wave,veil),0.0,1.0);
  }
`;

export const FILAMENTS = STILL_LIFE + FRAME + STAGE_OPTICS + LIGHT_MOTION + glsl`
  // The shorter axis gives a conservative bound on the clearance
  // between the aperture and an in-focus bulb.
  float gap(vec2 p,vec2 center,vec2 size) {
    return size.x*(length((p-center)/size)-1.0);
  }
  // Integrate an aperture over the distant chains of lamps. The four
  // near pendants and their sockets stay on the plane of focus.
  vec3 defocus(vec2 p,float foot,float radius) {
    vec3 sharp=negativeAt(p,foot);
    if(p.y>504.0 || radius<=0.0) return sharp;
    float right=min(gap(p,vec2(1267,338),vec2(67,139)),
                    gap(p,vec2(1487,147),vec2(39,88)));
    float left=min(gap(p,vec2(119,105),vec2(43,88)),
                   gap(p,vec2(275,208),vec2(27,61)));
    radius=clamp(0.761*min(left,right),0.0,radius);
    float falloff=smoothstep(0.0,6.0,radius);
    float blur=max(foot,radius*0.53);
    vec3 energy=negativeAt(p,blur);
    vec2 ray=vec2(1,0);
    for(int i=0;i<12;i++) {
      ray=turn(2.39996)*ray;
      vec2 offset=radius*sqrt((float(i)+1.0)/13.0)*ray;
      energy+=negativeAt(p+offset,blur);
    }
    return mix(sharp,energy/13.0,falloff*(1.0-smoothstep(465.0,504.0,p.y)));
  }
  // At three successive focus distances, the entrance pupil clips
  // rays increasingly far from the optical axis. A narrow glint must
  // not get brighter as its defocused image grows.
  float specks(vec2 p,vec2 field,float t,float travel,float px) {
    float light=0.0;
    for(int i=0;i<3;i++) {
      float k=float(i);
      float pitch=5.13+k*4.617;
      vec2 basis=p*pitch+u_seed.xz+k*13.73;
      vec2 tile=floor(basis);
      vec2 shape=hash22(tile+u_seed.yw+3.77*k);
      vec2 loc=hash22(tile.yx+u_seed.zx+11.37*k);
      float a=TAU*loc.x;
      float b=TAU*loc.y;
      vec2 d=vec2(swingAt(a,t,travel),swingAt(b,t,travel));
      vec2 offset=fract(basis)-0.5-0.293*(loc-0.5)-d*vec2(0.113,0.119);
      float z=0.37*shape.y+0.313*k;
      float near=1.0-z;
      float r=(0.0013+u_p.x*near*near)*pitch;
      float foot=0.639*px*pitch;
      float widen=sqrt(r*r+foot*foot);
      vec2 clip=field*r*0.197;
      float radius=max(length(offset-clip),length(offset+clip));
      float softness=foot+r*(0.217+0.117*near);
      float disk=1.0-smoothstep(widen-softness,widen+softness,radius);
      float mask=smoothstep(0.629-0.253*u_complexity,0.963,shape.x);
      float lightRatio=(0.029+0.119*z)*r*r/(widen*widen);
      float edge=1.0-smoothstep(0.393,0.499,max(abs(fract(basis).x-0.5),abs(fract(basis).y-0.5)));
      light+=mask*lightRatio*edge*disk*(0.71+0.29*swingAt(a+b,2.0*t,travel));
    }
    return light;
  }
  float sharpLamp(vec2 p,vec2 center,vec2 size) {
    return 1.0-smoothstep(1.0,1.31,length((p-center)/size));
  }
  float circuit(float lag,float t,float travel) {
    float pulse=swingAt(lag+0.17*u_seed.w,t,travel);
    float level=swingAt(1.21*lag+1.03,2.0*t,travel);
    return 0.981+0.273*pulse+0.109*level;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float span=frameHeight();
    vec2 p=fixture(fn);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.0));
    vec2 g=(p-vec2(836.0,470.5))/941.0;
    vec2 dia=p-vec2(1267.0,367.0);
    float mainLamp=sharpLamp(p,vec2(1267,338),vec2(67,139));
    float left=sharpLamp(p,vec2(119,105),vec2(43,88));
    float middle=sharpLamp(p,vec2(275,208),vec2(27,61));
    float right=sharpLamp(p,vec2(1487,147),vec2(39,88));
    float focus=max(max(left,middle),max(mainLamp,right));
    float cord=(1.0-smoothstep(2.7,14.3,abs(p.x-1264.0)))*(1.0-smoothstep(184.0,211.0,p.y));
    float radius=(1.0-max(cord,focus))*941.0*(u_p.x-0.0057);
    vec3 film=defocus(p,span*filmPixel(),radius);
    vec3 room=textureLod(u_lightField,fn,0.0).rgb-0.5;
    float haze=exp2(1.771*room.r+0.913*room.g+0.429*room.b);
    vec3 velvet=mix(vec3(0.109,0.209,0.797),gel(u_pal[1]),0.481);
    vec3 cool=mix(vec3(0.177,0.491,1.0),gel(u_pal[2]),0.459);
    vec3 amber=mix(vec3(1.0,0.417,0.113),gel(u_pal[3]),0.231);
    // Incandescent filaments cool towards amber as they dim. Meter
    // each circuit locally so the black sockets never flash on.
    float remotePhase=6.73*g.x+2.137*g.y+0.917*sin(g.x*13.31);
    float hero=circuit(1.39,t,travel);
    float current=circuit(remotePhase,t,travel);
    current=mix(current,hero,mainLamp);
    current=mix(current,circuit(4.12,t,travel),left);
    current=mix(current,circuit(5.78,t,travel),right);
    current=mix(current,circuit(7.49,t,travel),middle);
    float hot=smoothstep(0.001,0.037,film.r-film.b);
    vec3 warm=current*vec3(1,0.67+0.33*current,0.43+0.57*current);
    float filament=hot*smoothstep(0.17,0.89,film.r);
    vec3 glass=film*mix(vec3(0.817),warm*(0.739+u_p.y),hot);
    glass+=amber*filament*current*0.393;
    vec3 eye=normalize(vec3(p-vec2(836,470),1381.0));
    // A soft pair of backlights rake the suspended dust and haze.
    // The cone and filament illuminate the same drifting volume.
    float arc=swingAt(3.17,t,travel);
    vec3 key=normalize(vec3(-0.413-0.173*arc,1.0,-0.21));
    vec3 fill=normalize(vec3(0.559+0.107*swingAt(0.779,t,travel),1.0,-0.31));
    Shaft shaft=section(eye,vec3(761,-801,1753),key,0.239,2307.0);
    Shaft edge=section(eye,vec3(-773,-611,1617),fill,0.317,2393.0);
    float beam=shaft.path+0.519*edge.path;
    float scatter=u_p.z*haze;
    // The opaque brass lampholder intercepts the backlight. Scatter
    // in front of the socket remains visible. The clear envelope
    // transmits most of the incident light right up to the rim.
    float socket=1.0-smoothstep(19.1,22.1+span*filmPixel(),abs(p.x-1263.9));
    socket*=smoothstep(222.0,237.0,p.y)*(1.0-smoothstep(278.0,289.0,p.y));
    socket=max(socket,1.0-smoothstep(0.84,1.11,length((p-vec2(1264,220))/vec2(10.1,15.3))));
    float transmit=1.0-0.873*socket;
    float glint=spot(dia/vec2(153.0,137.0));
    float halation=spot(dia/vec2(48.0,73.0));
    float glow=(0.041*glint+0.093*halation)*hero;
    float dust=specks(g,fn-0.5,t,travel,span*opticalPixel()/941.0);
    vec3 c=glass+u_pal[0]*0.179;
    c+=velvet*(0.0019+0.0097*scatter*transmit+0.313*film.b*(1.0-hot));
    c+=cool*beam*scatter*0.081*transmit;
    c+=amber*glow*(0.63+1.07*scatter);
    vec3 incident=mix(cool,amber,0.339+0.541*glint);
    c+=dust*u_p.y*incident*(0.573+3.491*glint+1.71*beam);
    return c;
  }
`;
