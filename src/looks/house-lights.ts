// SPDX-License-Identifier: Apache-2.0
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';

// Each layer starts at the same coordinates for all playback rates.
// Offset its lifetime, keeping its initial position independent of speed.
export const MOVING_AIR = glsl`
  float carry(vec2 p,vec2 velocity,float lead) {
    float rate=max(1.0,max(u_osc,u_wind));
    float span=u_loopSec*u_speed/(20.0*rate);
    float phase=rate*u_phase;
    vec2 start=fract(vec2(lead,lead+0.5));
    vec2 age=fract(start+phase)-start;
    vec2 pass=mod(floor(start+phase),rate);
    float w=0.5-0.5*cos(TAU*(phase+lead));
    // A parcel is replaced only at zero weight and zero derivative.
    vec2 a=p-age.x*velocity*span+vec2(31.0,47.0)*pass.x;
    vec2 b=p-age.y*velocity*span+vec2(17.0,41.0)*pass.y+vec2(47,19);
    return dot(normalize(vec2(w,1.0-w)),vec2(billow(a),billow(b)));
  }
`;

// Packs three frequencies of airborne moisture into a half-resolution
// volume slice. The second rolling motion has a different period so the
// same swirl never crosses a row of spotlights in lockstep.
export function houseAir(camera: string, position: string): string {
  return RADIANCE + MOVING_AIR + camera + `vec3 renderLook(vec2 uv,vec2 fn) {
  vec2 p=${position};
  vec2 flow=p*vec2(2.67,3.78)+u_seed.xw;
  float air=carry(flow,vec2(1.407,1.01),0.193);
  float eddy=carry(flow*2.213+vec2(0.81,-1.07)*air,vec2(1.413,2.13),0.409);
  vec2 curl=vec2(eddy,-air)*0.763;
  float veil=carry(p*vec2(23.13,36.41)+u_seed.zy+curl,vec2(3.173,4.11),0.081);
  return clamp(0.5+0.391*vec3(air,eddy,veil),0.0,1.0);
}
`;
}
export const HOUSE_AIR = houseAir('', 'framePoint(fn)');

// A pinhole camera looks across an empty timber stage. The distance
// between the camera ray and a real fixture axis gives the illuminated
// chord of air. Integrate only up to the backcloth or floor intersection.
export function stageOptics(radius: 12.37 | 18.97): string {
  return `struct Shaft {
  float path;
  float spread;
  float attenuation;
};
Shaft section(vec3 eye,vec3 source,vec3 direction,float slope,float stop) {
  float cosAngle=dot(eye,direction);
  float sinSq=max(0.001,1.0-cosAngle*cosAngle);
  float via=dot(source,eye);
  float along=(via*cosAngle-dot(source,direction))/sinSq;
  float depth=via+along*cosAngle;
  vec3 gap=depth*eye-(source+direction*along);
  float radius=${radius}+max(along,0.0)*slope;
  float distance=length(gap)/radius;
  float chord=radius*sqrt(max(0.014,1.0-distance*distance)/sinSq);
  float extent=smoothstep(-chord,chord,stop-depth);
  float feather=smoothstep(-4.7,37.0,along)*(1.0-smoothstep(0.337,1.167,distance));
  float falloff=1.0/(1.0+0.0017*max(0.0,along));
  float cone=0.69*feather+0.31*bell(distance/1.213)*smoothstep(0.0,18.0,along);
  return Shaft(cone*extent,distance,falloff);
}
float litFloor(vec3 delta,vec3 axis,float slope) {
  float along=dot(delta,axis);
  float radius=${radius}+max(along,0.0)*slope;
  float edge=length(delta-axis*along)/radius;
  float incidence=clamp(axis.y,0.0,1.0);
  return (1.0-smoothstep(0.469,1.233,edge))*incidence;
}
`;
}
export const STAGE_OPTICS = stageOptics(12.37);

export const SANCTUARY = STILL_LIFE + FINE_DUST + STAGE_OPTICS + glsl`
  vec2 fresnelLamp(int i) {
    if(i==0) return vec2(188.0,118.0);
    if(i==1) return vec2(390.0,120.0);
    if(i==2) return vec2(1296.0,118.0);
    return vec2(1496.0,113.0);
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float fit=smoothstep(0.687,1.722,aspect);
    float narrow=1.0-smoothstep(0.721,1.417,aspect);
    float aa=detailFootprint(1.0);
    float extension=max(0.0,(941.0*aspect-1670.0)*0.5);
    float center=mix(1301.0,836.0,fit);
    vec2 p=camera(fn,vec2(0.5),vec2(center,470.5),1.0);
    // Insert further widths of black drape between the lighting
    // positions on a panoramic wall. Keep the lanterns round.
    float x=p.x-836.0;
    float panel=abs(x)-extension;
    float room=smoothstep(0.0,143.0,-panel)*smoothstep(0.0,457.0,extension);
    float corner=panel+room*67.0*sin(0.00377*x+0.731);
    float fold=abs(mod(corner+317.0,634.0)-317.0);
    float wall=panel<0.0?fold:sign(x)*panel;
    vec2 cloth=vec2(836.0+wall,p.y);
    vec3 plate=negativeAt(cloth,plateFootprint(1.0));
    float apron=smoothstep(776.0-aa,784.0+aa,p.y);
    float outside=smoothstep(609.0,665.0,panel);
    vec3 cedar=mix(vec3(1,0.641,0.269),gel(u_pal[2]),0.21);
    vec3 cool=mix(vec3(0.057,0.291,0.781),gel(u_pal[1]),0.281);
    vec3 warm=mix(vec3(1,0.384,0.109),gel(u_pal[3]),0.163);
    float rate=max(1.0,u_osc);
    float time=u_theta;
    vec2 film=p/941.0;
    vec3 airField=(texture(u_lightField,fn).rgb-0.5)*2.56;
    float loft=airField.x;
    float vapor=0.93*loft+0.733*airField.y+0.517*airField.z;
    float boundary=0.19+0.159*(1.0-smoothstep(0.17,0.87,film.y));
    float fog=smoothstep(-0.397,1.029,vapor-boundary+0.086*sin(3.17*film.x+time));
    float mist=exp2(0.613*loft+0.277*airField.y);
    float turbulence=0.319+0.681*u_complexity;
    float grain=fineDust(film,time,aa/941.0);
    float lens=1407.0+1.63*extension;
    vec2 image=p-vec2(836.0,493.0);
    vec3 eye=normalize(vec3(image,lens));
    float floorDepth=339.0/max(0.00001,eye.y);
    float stop=min(floorDepth,1.172*lens/eye.z);
    vec3 point=eye*stop;
    vec3 c=roomLight(plate,0.193)*mix(0.831,0.139,outside);
    c+=cool*(0.0031+0.0081*mist+0.43*plate.b);
    c+=cedar*outside*plate.r*(0.041+0.071*bell((p.y-571.0)/279.0)*mist);
    float amount=u_p.y*mix(1.0,0.603,narrow);
    for(int i=0;i<4;i++){
      float k=float(i);
      float side=i<2?-1.0:1.0;
      bool inner=i==1 || i==2;
      vec2 aperture=fresnelLamp(i)+vec2(side*extension,0);
      vec2 d=p-aperture;
      // Stagger pan accelerations across the rig so that the four
      // beams never surge in the same direction at the loop joint.
      float seed=1.761*k+0.19*u_seed.y;
      float angle=time*rate+0.109*sin(time+seed);
      float dimmer=0.834+0.267*sin(angle+seed)+0.143*cos(2.0*angle+seed*0.719);
      float swing=radians(u_p.z)*sin(angle+0.819*k+0.141*u_seed.y);
      float slope=u_p.x*(inner?0.171:0.132);
      vec3 source=vec3(aperture-vec2(836,493),lens)*0.969;
      float reachAcross=inner?0.451:0.217;
      // The fixtures face downstage, even on a panoramic wall.
      float pan=-side*(reachAcross+0.273*(1.0-exp(-0.00237*extension)))+swing;
      vec3 axis=normalize(vec3(pan,1.0,inner?-0.079:-0.171));
      Shaft cone=section(eye,source,axis,slope,stop);
      float pool=apron*litFloor(point-source,axis,slope);
      float dust=grain*(0.63+0.77*cone.attenuation);
      float scatter=0.141*mist+(0.41+0.313*turbulence)*fog;
      float yaw=(d.x-pan*d.y)/max(63.0,d.y);
      float leaf=brush(vec2(yaw*69.31+0.21*loft,seed))*(1.0-smoothstep(0.183,0.461,aa*69.31/max(63.0,d.y)));
      float slat=exp2(0.236*leaf+0.39*brush(vec2(yaw*13.74,seed)));
      float shade=1.0-0.31*smoothstep(0.4,0.7,cone.spread);
      float glow=(0.083+0.491*scatter)*cone.path;
      glow*=shade*slat*(0.217+1.33*cone.attenuation*cone.attenuation);
      vec3 lamp=inner?mix(cool,vec3(0.271,0.561,1),0.314):warm;
      float level=amount*dimmer;
      // The light cannot start on the ceiling above a fixture. The
      // concentric lens and barn doors are present in the material.
      vec2 q=turn(0.39*side)*d;
      float baffle=length(q/vec2(21.1,16.3));
      float lensGlow=1.0-smoothstep(0.77,1.069+0.031*aa,baffle);
      float fresnel=smoothstep(0.033,0.169,plate.r)*lensGlow;
      float flare=0.896*spot(d/32.0)+0.14*spot(d/96.0);
      float stretch=spot(d/vec2(103.0,3.3+aa));
      flare+=0.047*stretch;
      float exposed=cone.path*(0.009+1.271*dust)*turbulence;
      float polished=0.151+1.13*sqrt(plate.r*7.73);
      float returnLight=pool*polished*(0.871+0.473*loft+0.087*airField.z);
      vec3 landing=source+axis*((339.0-source.y)/axis.y);
      float heel=pool*bell((point.x-landing.x)/73.0)*plate.r;
      float bounce=bell((p.y-773.0)/179.0)*bell((d.x-pan*d.y)/191.0);
      glow+=0.113*bounce*(0.127+1.21*fog);
      c+=lamp*level*(glow+exposed+returnLight+flare+2.31*heel);
      c+=mix(lamp,vec3(1.0),0.37)*level*(3.19*fresnel+0.893*lensGlow);
    }
    float y=luma709(c);
    float ends=smoothstep(0.159,0.374,abs(fn.y-0.5));
    float knee=0.164+0.893*ends+1.49*(1.0-smoothstep(141.0,211.0,p.y));
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
