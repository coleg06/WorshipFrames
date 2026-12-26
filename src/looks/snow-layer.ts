// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// A flake crosses a whole number of rows over the clip. At the last
// instant it occupies its successor's starting position, with the same
// velocity, tilt and brightness. No column has to disappear to reset.
export const FOLLOWSPOT_FLAKES = glsl`
  vec2 successor(vec2 first,vec2 last,float weight) {
    // Keep the distribution wide even halfway through a handoff.
    vec2 v=mix(first,last,weight)-0.5;
    return 0.5+v*(1.0+1.37*weight*(1.0-weight)*(1.0-4.0*v*v));
  }
  float flake(vec2 p,float k,float z,float driftX,float softness,float aa,float clock) {
    float plane=abs(1.79*z-0.73);
    float focus=softness*(0.009+0.0089*z*z)*plane*plane;
    float pitch=(0.043+0.193*z*z)*(1.179-0.319*u_complexity)*(0.197+0.279*u_p.x);
    pitch=max(pitch,3.33*focus);
    float rows=1.27*pitch;
    float descent=(0.069+0.209*z)*(0.93+0.177*sin(k*14.71+u_seed.w));
    float seconds=u_loopSec*u_speed;
    float base=u_seed.w+1.354*k;
    float angle=base+TAU*clock;
    float span=min(1.0,seconds*0.1);
    float wind=driftX*(0.129+0.129*z+0.163*cos(7.17*k));
    vec2 startAngle=vec2(base+2.43*p.y,2.0*base-3.39*p.y);
    vec2 windAngle=vec2(angle+2.43*p.y,2.0*angle-3.39*p.y);
    vec2 initial=sin(startAngle);
    vec2 sway=initial+span*(sin(windAngle)-initial);
    float gust=driftX*(0.033+0.079*z)*(sway.x+0.41*sway.y);
    float x=(p.x-wind*p.y-gust)/pitch+3.09*k+u_seed.z;
    float lane=floor(x);
    vec2 flow=hash22(vec2(lane,k)+u_seed.yw);
    float travel=descent*seconds*(0.81+0.39*flow.x)/rows;
    float count=floor(travel+0.5);
    float ripple=sin(0.5*u_theta)*cos(TAU*flow.y+0.5*u_theta);
    float fall=count*u_phase+(travel-count)*2.0*ripple/TAU;
    float y=p.y/rows-fall+flow.y*19.73;
    // Add the integer offset first. Rounding a large fractional
    // row ID before the handoff can change its hash at the join.
    vec2 offset=u_seed.xz+vec2(7.39,12.63)*k;
    vec2 cell=vec2(lane,floor(y))+offset;
    vec2 next=vec2(lane,floor(y)+count)+offset;
    float w=smoothstep(0.0,1.0,u_phase);
    vec2 seed=successor(hash22(cell),hash22(next),w);
    vec2 jitter=successor(hash22(cell.yx+u_seed.zw),hash22(next.yx+u_seed.zw),w);
    float turns=floor(seconds*(0.131+0.21*flow.y)+0.5);
    float spin=TAU*(seed.y+turns*u_phase)+0.463*span*sin(u_theta);
    float size=(0.00083+0.0034*z)*(0.31+0.831*seed.y+0.371*seed.x)*(0.133+6.41*u_p.y);
    float radius=min(0.331*pitch,sqrt(size*size+focus*focus+0.41*aa*aa));
    float shutter=0.0097*descent;
    float motion=length(vec2(radius,shutter));
    // Reserve the pupil plus the maximum displacement due to shear
    // before placing the centre. Clip the iris in optical coordinates.
    float freedom=min(0.283,max(0.0,0.493-1.469*motion/pitch));
    vec2 tumble=vec2(0.231*cos(spin),0.179*sin(spin));
    vec2 d=fract(vec2(x,y))-0.5+freedom*(tumble+1.531*(0.5-jitter));
    if(max(abs(d.x),abs(d.y))*pitch>1.47*motion) return 0.0;
    vec2 origin=cos(startAngle);
    vec2 change=origin+span*(cos(windAngle)-origin);
    float shear=wind+driftX*(0.033+0.079*z)*(2.43*change.x-1.3899*change.y);
    vec2 delta=d*vec2(pitch,rows);
    delta.x+=delta.y*shear*radius*radius/(motion*motion);
    vec2 pupil=delta/vec2(radius,motion);
    float r=length(pupil);
    float openness=0.763+0.237*cos(2.0*spin);
    float point=spot(pupil/vec2(openness,1.0))*(1.0-smoothstep(0.937,1.29,r));
    float disc=1.0-smoothstep(0.439,1.19,r);
    float light=mix(point,disc,smoothstep(0.41,1.61,focus/size));
    float sparkle=0.43+0.57*smoothstep(0.013,0.331,seed.x);
    return light*size*inversesqrt(motion*radius)*openness*sparkle*(0.197+0.913*seed.y);
  }
`;
