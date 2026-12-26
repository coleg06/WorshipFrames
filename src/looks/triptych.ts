// SPDX-License-Identifier: Apache-2.0
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { MOVING_AIR } from './house-lights.js';
import { WINDOW_DYES } from './window-dyes.js';
import { glsl } from './shared.js';

const LANCET_PLANE = STILL_LIFE + glsl`
  float aisleScale() {
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.609,1.41,aspect);
    return 1.0-0.217*portrait+0.579*smoothstep(1.78,3.97,aspect);
  }
  vec2 triptych(vec2 fn) {
    float scale=aisleScale();
    float dx=max(0.0,251.0-0.5*u_resolution.x/u_resolution.y*941.0/scale);
    return camera(fn,vec2(0,1),vec2(dx,178.0*max(0.0,scale-1.0)),scale);
  }
  float cycle() { return max(1.0,u_osc); }
  float lean() {
    // Project the apparent lean through the depth of the aisle. The
    // azimuth of the morning sunlight changes by about one degree.
    float slope=tan(u_p.y+0.013*sin(cycle()*u_theta+0.17*u_seed.w)+0.007*cos(u_theta));
    // The three openings are on the left wall. Foreshorten the
    // projection as the beam turns back along that wall.
    return 1.807*slope/(1.0+2.43*max(0.0,-slope));
  }
  vec2 skyGaps() {
    float t=cycle()*u_theta+0.13*u_seed.y;
    return vec2(291.0+127.0*sin(t)+61.0*cos(2.0*t),134.0+67.0*sin(t+0.93));
  }
  float sky(vec2 q,vec2 gap) {
    float d=q.x-0.21*q.y;
    return 0.183+2.21*bell((d-gap.x)/68.0)+0.913*bell((d-gap.y)/21.0);
  }
`;

// The camera sees different lengths of illuminated air along each
// sightline. Intersect it with the column of light below each opening.
// Integrate only the visible part of its chord through the original
// glass. The penumbra grows as light travels away from the leading.
export const LANCET_LIGHT = LANCET_PLANE + MOVING_AIR + glsl`
  vec3 aperture(vec2 p,vec3 opening,vec2 gap,float slope,float pixel) {
    float reach=max(0.0,p.y-opening.y);
    float soft=2.17+0.033*reach+pixel;
    float clipped=opening.z-19.0;
    float x=p.x-opening.x;
    float low=max(0.0,p.y-clipped-soft);
    float high=reach;
    // Clip in wall space before dividing. Near a vertical beam
    // the reveal and sill still bound a finite, continuous chord.
    float crossSlope=max(0.00001,abs(slope));
    float across=slope<0.0 ? -x : x;
    low=max(low,(across-43.0-soft)/crossSlope);
    high=min(high,(across+43.0+soft)/crossSlope);
    if(high<=low) return vec3(0);
    float span=high-low;
    float width=1.71+0.061*span+0.009*reach+pixel;
    float lod=log2(min(39.0,width));
    vec3 column=vec3(0);
    for(int i=0;i<12;i++) {
      float h=low+(float(i)+0.5)*span/12.0;
      vec2 q=p-h*vec2(slope,1.0);
      float tip=clamp((q.y-opening.y)/97.0,0.0,1.0);
      float side=42.0*tip*(2.0-tip)-abs(q.x-opening.x);
      float inside=smoothstep(-soft,soft,min(side,clipped-q.y));
      vec3 glass=textureLod(u_material,q/vec2(1672,941),lod).rgb;
      column+=inside*glass*sky(q,gap)*smoothstep(7.0,99.0,h);
    }
    float lengthScale=span/(117.0+0.37*span);
    return column*(lengthScale/12.0)*exp(-0.00157*(high+low)*0.5);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=triptych(fn);
    float slope=lean();
    vec2 gap=skyGaps();
    float pixel=detailFootprint(aisleScale());
    vec3 light=aperture(p,vec3(117,213,642),gap,slope,pixel);
    light+=aperture(p,vec3(254,137,619),gap,slope,pixel);
    light+=aperture(p,vec3(389,239,651),gap,slope,pixel);
    vec2 m=p*vec2(0.0031,0.0047)+u_seed.xz;
    float air=carry(m,vec2(1.61,-0.791),0.067);
    float smoke=carry(3.19*m+air*0.59,vec2(3.23,-1.79),0.331);
    float curtain=brush(vec2((p.x-p.y*slope)*0.041,u_seed.y));
    float distanceY=max(0.0,p.y-293.0);
    light*=exp2(0.79*air+0.319*smoke+0.557*curtain/(1.0+0.0031*distanceY));
    return min(vec3(1),sqrt(light*0.617+0.0087*vec3(0.117,0.37,0.791)*exp2(air)));
  }
`;

export const LANCET_BEAMS = LANCET_PLANE + FINE_DUST + WINDOW_DYES + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=triptych(fn);
    float pixel=plateFootprint(aisleScale());
    // A panoramic screen sees a longer shadowed wall. In portrait
    // the masonry continues below the lower course of the window.
    float drop=max(0.0,p.y-903.0);
    vec2 wall=vec2(p.x,p.y-drop*drop/(drop+37.0));
    float pier=max(0.0,p.x-1639.0);
    vec3 room=negativeAt(wall,pixel+0.091*drop);
    if(pier>0.0){
      // Continue around the pier into an unlit return wall. Use
      // the ashlar between the ribs, clear of the carved capital.
      float reach=pier/(1271.0+pier);
      vec2 next=vec2(681.0+1017.0*reach,wall.y+reach*(231.0-0.67*wall.y));
      vec3 farWall=negativeAt(next,pixel+5.73-3.91*reach);
      float reveal=smoothstep(0.0,151.0,pier);
      room=mix(room,farWall*(0.271+0.719*reveal),smoothstep(0.0,31.0,pier));
    }
    if(drop>0.0){
      vec2 course=vec2(381.0+0.61*wall.x,721.0+drop*0.619);
      room=mix(room,negativeAt(course,pixel+2.0),smoothstep(0.0,53.0,drop))*exp(-0.006*drop);
    }
    vec3 field=texture(u_lightField,fn).rgb;
    vec3 ray=stainedGlass(field*field/0.617);
    float t=cycle()*u_theta;
    float clear=sky(p,skyGaps());
    float windows=spot((p-vec2(253,364))/vec2(307,341));
    float glass=smoothstep(0.073,0.433,room.g)*windows;
    vec3 shade=mix(vec3(0.073,0.201,0.497),gel(u_pal[1]),0.119);
    vec3 beam=mix(vec3(0.939,0.977,0.971),gel(u_pal[2]),0.213);
    vec3 sun=mix(vec3(1.0,0.913,0.617),gel(u_pal[3]),0.171);
    float arch=smoothstep(541.0,1537.0,p.x);
    vec3 glassLight=mix(room,stainedGlass(room),smoothstep(0.069,0.373,room.g)*windows);
    vec3 c=roomLight(glassLight,0.197)*(0.279+0.173*clear*windows);
    c+=room*shade*arch*(3.97+1.39*clear);
    c+=shade*(0.011+0.013*windows);
    c+=glassLight*sun*u_p.x*(0.131+0.931*glass*clear);
    c+=sun*u_p.x*windows*(0.0041+0.0091*clear);
    float air=(0.371+1.37*u_p.w)*u_p.x;
    c+=air*ray*beam;
    float dust=dustAt(p/941.0,t+0.317*cos(u_theta),detailFootprint(aisleScale())/941.0,u_p.z);
    c+=sun*dust*u_p.z*(0.019+2.71*air*peak3(ray)+0.31*glass);
    float y=luma709(c);
    float edge=1.0-smoothstep(0.053,0.237,max(fn.x,p.x/1672.0));
    float knee=0.147+0.731*edge+0.521*smoothstep(0.687,0.939,fn.y);
    return c/(1.0+y/knee);
  }
`;
