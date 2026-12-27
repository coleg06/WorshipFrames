// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';

// A flake crosses a whole number of rows over the clip. At the last
// instant it occupies its successor's starting position, with the same
// velocity, tilt and brightness. No column has to disappear to reset.
export const FALLING_SNOW = glsl`
  // Size and trajectory live in screen heights. An ultrawide crop
  // of the distant landscape should not accelerate nearby flakes.
  vec2 snowGate(vec2 fn) {
    return vec2((fn.x-0.5)*u_resolution.x/u_resolution.y+0.889,1.0-fn.y);
  }
  float advance(float travel,float count,float offset) {
    // At least one row, even on slow two-second loops. The derivative
    // of the correction can never take more than 29% of the descent.
    float ripple=sin(0.5*u_theta)*cos(TAU*offset+0.5*u_theta);
    float limit=0.29*count;
    return count*u_phase+limit*tanh((travel-count)/limit)*2.0*ripple/TAU;
  }
  float flake(vec2 p,float k,float z,float driftX,float softness,float aa,float clock,vec2 optics) {
    float plane=abs(1.79*z-0.73);
    float focus=softness*(0.009+0.0089*z*z)*plane*plane;
    float pitch=(0.043+0.193*z*z)*(1.179-0.319*u_complexity)*optics.x;
    float wind=driftX*(0.129+0.129*z+0.163*cos(7.17*k));
    float bound=abs(wind)+abs(driftX)*(0.033+0.079*z)*3.82;
    float extent=length(vec2(1.0,bound));
    pitch=max(pitch,3.41*extent*focus);
    float rows=1.27*pitch;
    float descent=(0.069+0.209*z)*(0.93+0.177*sin(k*14.71+u_seed.w));
    float seconds=u_loopSec*u_speed;
    float base=u_seed.w+1.354*k;
    float angle=base+TAU*clock;
    float span=min(1.0,seconds*0.1);
    vec2 startAngle=vec2(base+2.43*p.y,2.0*base-3.39*p.y);
    vec2 windAngle=vec2(angle+2.43*p.y,2.0*angle-3.39*p.y);
    vec2 initial=sin(startAngle);
    vec2 sway=initial+span*(sin(windAngle)-initial);
    float gust=driftX*(0.033+0.079*z)*(sway.x+0.41*sway.y);
    float x=(p.x-wind*p.y-gust)/pitch+3.09*k+u_seed.z;
    float lane=floor(x);
    vec2 flow=hash22(vec2(lane,k)+u_seed.yw);
    float travel=descent*seconds*(0.81+0.39*flow.x)/rows;
    float count=max(1.0,floor(travel+0.5));
    float fall=advance(travel,count,flow.y);
    float y=p.y/rows-fall+flow.y*19.73;
    // Add the integer offset first. Rounding a large fractional
    // row ID before the handoff can change its hash at the join.
    vec2 offset=u_seed.xz+vec2(7.39,12.63)*k;
    vec2 cell=vec2(lane,floor(y))+offset;
    vec2 next=vec2(lane,floor(y)+count)+offset;
    // Hold one particle for its entire flight whenever the top or
    // bottom of its path is outside the camera. On short loops a row
    // can be visible at both ends. Only these rows need a handoff.
    float top=(floor(y)-flow.y*19.73)*rows;
    float w=top+rows<0.0?1.0:top+count*rows>1.0?0.0:smoothstep(0.0,1.0,u_phase);
    vec2 seed=mix(hash22(cell),hash22(next),w);
    vec2 jitter=mix(hash22(cell.yx+u_seed.zw),hash22(next.yx+u_seed.zw),w);
    float turns=floor(seconds*(0.131+0.21*flow.y)+0.5);
    float spin=TAU*(seed.y+turns*u_phase)+0.463*span*sin(u_theta);
    float grain=(0.00083+0.0034*z)*optics.y;
    float size=grain*(0.31+0.831*seed.y+0.371*seed.x);
    float blur=focus*focus+0.41*aa*aa;
    // The camera's shutter belongs to the source exposure. Changing
    // playback speed leaves the frozen first frame pixel-identical.
    float shutter=0.0097*descent;
    float cap=0.347*pitch/extent;
    float radius=min(cap,sqrt(size*size+blur));
    float motion=length(vec2(radius,shutter));
    float pupilMax=min(cap,sqrt(2.31*grain*grain+blur));
    vec2 reach=1.31*vec2(pupilMax*extent,length(vec2(pupilMax,shutter)));
    vec2 margin=max(vec2(0.0),0.493-reach/vec2(pitch,rows));
    // The only vertical handoff is at most 0.342 rows. Its peak
    // derivative (0.513) is below the minimum vertical speed (0.71).
    vec2 freedom=min(margin,vec2(0.397,0.171));
    vec2 offsetInRow=vec2(0.717,1.0)*(1.0-2.0*jitter);
    vec2 d=fract(vec2(x,y))-0.5+freedom*(offsetInRow+vec2(0.269*cos(spin),0.0));
    if(any(greaterThan(abs(d)*vec2(pitch,rows),reach))) return 0.0;
    vec2 origin=cos(startAngle);
    vec2 change=origin+span*(cos(windAngle)-origin);
    float shear=wind+driftX*(0.033+0.079*z)*(2.43*change.x-1.3899*change.y);
    vec2 delta=d*vec2(pitch,rows);
    delta.x+=delta.y*shear*radius*radius/(motion*motion);
    vec2 pupil=delta/vec2(radius,motion);
    float r=length(pupil);
    float openness=0.763+0.237*cos(2.0*spin);
    // Only a resolved aperture has a flat core. Small flakes fall off
    // like a point image, including at the edge of the pupil.
    float resolved=smoothstep(1.37,3.59,radius/aa);
    float point=spot(pupil/vec2(openness,1.0)*(1.483-0.413*resolved));
    point*=1.0-smoothstep(0.691,1.29,r);
    float disc=1.0-smoothstep(0.439,1.19,r);
    float light=mix(point,disc,resolved*smoothstep(0.41,1.61,focus/size));
    float sparkle=0.43+0.57*smoothstep(0.013,0.331,seed.x);
    return light*size*inversesqrt(motion*radius)*openness*sparkle*(0.197+0.913*seed.y);
  }
`;
