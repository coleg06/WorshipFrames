// SPDX-License-Identifier: Apache-2.0
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { glsl } from './shared.js';

// Two clear lancets on the right of a rib-vaulted side aisle. All
// coordinates, including the apparent vanishing point of the sunlight,
// are in the same picture plane as the glass and the stonework.
export const SIDE_AISLE = STILL_LIFE + FINE_DUST + glsl`
  // A beam intersects the wall in a vertical segment. Back-project
  // through the two window reveals; the spread of the penumbra grows
  // with distance from the glass. Both bays see the same morning sun.
  float windowPath(vec2 p,vec2 source,vec2 vanishing,float size,float aa,float seed) {
    float run=source.x-p.x;
    if(run<0.0) return 0.0;
    float projected=run/max(1.0,source.x-vanishing.x);
    float altitude=(p.y-mix(source.y,vanishing.y,projected))/max(0.01,1.0-projected);
    float h=altitude/size;
    float spread=2.17+0.021*run/size+1.37*aa;
    float soft=7.19+0.051*run/size;
    // A steep ray from the foot of the glass hits the sill. Use the
    // leading edge of the stone reveal to find the last visible ray.
    vec2 lip=size>0.9?vec2(1407,419):vec2(1174,493);
    float intercept=(source.x-lip.x)/(source.x-vanishing.x);
    float sill=((lip.y-intercept*vanishing.y)/(1.0-intercept)-source.y)/size;
    float through=smoothstep(-103.0-soft,-89.0+soft,h)*(1.0-smoothstep(sill-29.0-soft,sill+soft,h));
    float glaze=0.937*brush(vec2(h*0.0331,seed))+0.731*brush(vec2(h*0.083,seed+1.0));
    float bar=abs(mod(h+57.0,97.0)-48.5);
    // The leading occludes the beam at its actual height in the
    // window. Integrate a narrow strip of the diamond lattice.
    float glass=0.0;
    if(through>0.0){
      vec2 aperture=vec2(source.x+0.035*altitude,source.y+altitude);
      for(int i=-1;i<=1;i++){
        vec2 stripe=aperture+vec2(5.3*float(i)*size,0.0);
        glass+=textureLod(u_material,stripe/vec2(textureSize(u_material,0)),log2(min(1.37*size*spread,8.0))).b;
      }
    }
    float shadow=(1.0-0.931*bell(bar/(4.7+spread))*(8.71/(7.0+spread)));
    float air=through*shadow*(0.49+0.321*glass)*exp2(glaze*0.871/(1.0+0.061*spread));
    float veil=0.137*bell(h/(171.0+soft));
    float transmit=smoothstep(1.0,46.0*size,run);
    return (air+veil)*transmit*exp(-run*0.001397/(size*u_p.y));
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.631,1.593,aspect);
    float widescreen=smoothstep(1.79,4.13,aspect);
    float zoom=max(1.0,aspect*941.0/1672.0);
    float aa=detailFootprint(zoom);
    float span=941.0*aspect/zoom;
    vec2 focus=vec2(min(836.0+461.0*portrait,1672.0-0.5*span),470.5-109.0*widescreen);
    vec2 p=camera(fn,vec2(0.5),focus,zoom);
    vec3 room=negativeAt(p,plateFootprint(zoom));
    float n=max(1.0,u_osc);
    float phase=u_theta*n;
    float speed=1.0-exp(-0.117*u_loopSec*u_speed/n);
    vec3 field=(texture(u_lightField,fn).rgb-0.5)*2.56;
    float smoke=field.x+0.613*field.y+0.39*field.z;
    float offset=0.137*u_seed.y;
    float cloud=stream(p*vec2(0.0019,0.00317)+u_seed.wy,vec2(1.73,-0.83)*speed,u_phase*n);
    float key=exp2(0.739*cloud);
    float east=0.61*sin(phase+offset)+0.197*cos(u_theta);
    vec2 sun=vec2(-3419.0,7867.0+163.0*east);
    float nearBeam=windowPath(p,vec2(1475,157),sun,1.0,aa,u_seed.x);
    float farBeam=windowPath(p,vec2(1206,317),sun,0.617,aa,u_seed.w);
    // The two planes of light meet the floor at different distances.
    // A far shaft stops behind the stone pier nearest to the camera.
    float front=smoothstep(284.0,301.0,p.x);
    float back=smoothstep(479.0,497.0,p.x);
    float nearDust=nearBeam*front;
    float farDust=farBeam*back;
    float nearFloor=829.0,farFloor=789.0;
    float noise=brush(p*vec2(0.053,0.153)+u_seed.zx);
    float nearHit=nearDust*bell((p.y+noise*4.73-nearFloor)/17.0);
    float farHit=farDust*bell((p.y+noise*2.71-farFloor)/10.73);
    float floorLight=nearHit+farHit;
    float beam=nearDust*(1.0-smoothstep(nearFloor-15.0,nearFloor+9.0,p.y+3.3*noise));
    beam+=0.771*farDust*(1.0-smoothstep(farFloor-9.0,farFloor+6.0,p.y+2.1*noise));
    float window=spot((p-vec2(1476,153))/vec2(97,267));
    window+=0.793*spot((p-vec2(1201,319))/vec2(61,197));
    float pane=smoothstep(0.097,0.591,room.b)*smoothstep(1113.0,1173.0,p.x);
    float shafts=key*u_p.x;
    vec3 shade=mix(vec3(0.103,0.201,0.417),gel(u_pal[1]),0.231);
    vec3 sky=mix(vec3(0.319,0.593,1.0),gel(u_pal[2]),0.197);
    vec3 frost=mix(vec3(0.693,0.913,1.0),gel(u_pal[3]),0.183);
    vec3 sunlit=mix(vec3(1.0,0.603,0.259),gel(u_pal[3]),0.21);
    vec3 c=roomLight(room,0.143)*vec3(0.649,0.713,0.963)*(0.47+key*0.43);
    float columns=1.0-smoothstep(477.0,617.0,p.x);
    float glimmer=bell((p.y-647.0+0.43*p.x)/231.0);
    c*=1.0+(u_p.w-1.0)*0.87*columns;
    c+=sunlit*room.r*columns*key*u_p.w*(0.273+0.439*glimmer);
    c+=room*sky*shafts*(0.27+0.71*window);
    c+=frost*shafts*(0.711*pane+0.103*window);
    c+=shade*(0.009+0.007*field.x);
    float volume=beam*shafts*exp2(1.043*smoke);
    c+=mix(sky,frost,0.239)*volume*(0.143+0.097*field.y);
    c+=frost*shafts*floorLight*(0.031+5.313*room.b+0.041*noise);
    float dust=dustAt(p/941.0,phase+0.47*sin(u_theta),aa/941.0,u_p.z);
    c+=frost*dust*u_p.z*(0.037+2.913*volume+0.113*window);
    float y=luma709(c);
    float knee=0.107+0.057*columns+0.133*smoothstep(0.673,0.91,fn.y);
    knee+=0.91*pane+0.471*floorLight;
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
