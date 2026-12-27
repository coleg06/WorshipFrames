// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { TOUR } from './tour.js';
import { glsl } from './shared.js';

// On stage, looking out across the seats. The flown rig sits in front
// of the house. Sweep physical targets across the apron and intersect
// the same cones with the airborne haze and the plane of the deck.
export const ARENA_HAZE = TOUR + glsl`
  float flownLight(int i){
    if(i==0)return 268.0;
    if(i==1)return 362.6;
    if(i==2)return 467.6;
    if(i==3)return 1238.0;
    if(i==4)return 1340.8;
    return 1434.6;
  }
  // Radiance on the stage falls off with the illuminated area.
  // Normalise to the footprint of a short downlight at deck level.
  float pool(vec3 delta,vec3 axis,float slope) {
    float along=dot(delta,axis);
    float radius=12.37+max(0.0,along)*slope;
    float distance=length(delta-axis*along)/radius;
    float nearRadius=12.37+573.0*slope;
    float ratio=min(1.13,nearRadius/radius);
    return bell(1.131*distance)*max(0.0,axis.y)*ratio*ratio;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    Venue stage=stageCamera(fn,475.0,499.0,true);
    vec2 p=stage.p;
    float px=stage.pixel;
    float phase=lightPhase();
    float travel=min(1.139,lightTravel(1.079));
    float yaw=swingAt(u_seed.w+0.391,phase,travel);
    float roll=swingAt(u_seed.z,phase,travel);
    float haze=u_p.z;
    float wash=u_p.w;
    float wrap=stage.wing/(stage.wing+617.0);
    vec3 field=texture(u_lightField,fn).rgb-0.5;
    float mist=vapor(field,haze);
    float dust=fineDust(p/941.0,phase,px/941.0);
    vec3 cold=gel(u_pal[1]),warm=gel(u_pal[2]),ember=gel(u_pal[3]);
    float deck=smoothstep(844.0-px,849.0+px,p.y);
    vec3 base=stage.base;
    vec3 c=roomLight(base,0.23)*(0.479+0.31*wash-0.31*deck);
    float split=smoothstep(-0.97,0.971,(p.x-836.0)/(519.0+stage.wing)+0.317*yaw);
    vec3 gelWash=mix(cold,warm,split);
    float air=bell((p.y-417.0-117.0*roll)/207.0);
    c+=gelWash*wash*mist*(0.0037+0.039*haze*air)*(1.0-0.937*deck);
    c+=base*gelWash*wash*(0.391+0.731*air*mist);
    float floorStop=156.3/max(0.0001,stage.eye.y);
    float stop=min(1.417*stage.lens/stage.eye.z,floorStop);
    vec3 point=stage.eye*stop;
    float hot=0.0;
    for(int i=0;i<6;i++){
      float k=float(i);
      float side=i<3?-1.0:1.0;
      float row=i<3?k:5.0-k;
      vec2 aperture=vec2(flownLight(i)+side*stage.wing,150.0);
      vec2 d=p-aperture;
      float signal=0.717*k+u_seed.w;
      float sweep=swingAt(u_seed.x+0.491*k,phase,travel);
      float lead=swingAt(signal+2.713,phase*2.0,travel);
      float pan=side*(0.371-0.437*row)+u_p.x*(0.951*sweep+0.241*lead);
      float aim=(691.0+0.81*stage.wing)*pan;
      float reach=0.389+0.005*row+0.009*lead;
      vec3 landing=vec3(reach*aim,156.3,reach*stage.lens);
      vec3 source=vec3(aperture-vec2(836.0,499.0),stage.lens)*0.691;
      vec3 axis=normalize(landing-source);
      float slope=u_p.y*(0.337+0.087*row)*(1.0-0.537*wrap);
      Shaft beam=section(stage.eye,source,axis,slope,stop);
      float focus=pool(point-source,axis,slope)*deck;
      // The lens grows with the panorama. Normalise the optical path
      // to the focal length before measuring atmospheric extinction.
      float throwScale=1391.0/stage.lens;
      beam.attenuation/=mix(beam.attenuation,1.0,throwScale);
      float sweepX=836.0+aim;
      float spill=bell((p.x-sweepX)/(61.0+1671.0*slope))*bell((p.y-889.0)/77.0);
      float level=0.691+0.231*lead+0.179*sweep;
      float shift=0.53+0.31*sweep+0.179*side+0.091*lead;
      vec3 lamp=dye(cold,warm,smoothstep(0.11,0.91,shift));
      lamp=dye(lamp,ember,0.119*bell((row-1.0)*3.73)*(0.591+0.391*yaw));
      float focusRay=1.0-0.537*smoothstep(0.33,0.937,beam.spread)*smoothstep(23.0,119.0,d.y);
      float flux=throughAir(beam,mist,dust,0.31);
      float height=max(31.0,d.y);
      float slopeX=(sweepX-aperture.x)/(349.0+156.3/reach);
      float ray=atan(d.x,height)-atan(slopeX);
      float feather=1.0-smoothstep(0.31,0.871,79.3*px/length(vec2(d.x,height)));
      float lines=brush(vec2(79.3*ray+1.17*field.y,signal));
      float veins=brush(vec2(23.7*ray+field.z,signal-0.37*field.x));
      flux*=focusRay*(0.241+1.307*haze)*(1.0-0.091*wrap);
      flux*=exp2(0.211*lines*feather+0.273*veins+0.39*field.x+0.431*field.z);
      float lensPort=spot(d/14.91);
      float core=smoothstep(0.019,0.31,base.r)*lensPort;
      float sleeve=smoothstep(-21.0,13.0,d.y);
      float fringe=spot(d/27.0)+0.183*spot(d/103.0);
      fringe*=0.33+0.67*sleeve;
      float flare=spot(d/vec2(117.0,2.13+px))*2.13/(2.13+px);
      c+=lamp*level*(flux+0.293*fringe+0.073*flare);
      c+=mix(lamp,vec3(1.0),0.513)*level*(1.719*core+0.491*lensPort);
      float gloss=0.023+3.13*base.r;
      float reflected=573.0/max(573.0,length(landing-source));
      float bounce=spill*(0.0013+0.461*base.r)*reflected*axis.y*(0.127+0.873*deck);
      c+=lamp*level*(gloss*1.491*focus+bounce);
      c+=base*lamp*level*(1.0-sleeve)*spot(d/97.0);
      hot=max(hot,(1.371*core+0.391*lensPort)*level);
    }
    return developStage(c,hot);
  }
`;
