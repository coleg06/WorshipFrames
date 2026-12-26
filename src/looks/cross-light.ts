// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE, FINE_DUST } from './still-life.js';
import { LIGHT_MOTION } from './light-motion.js';
import { houseAir, STAGE_OPTICS } from './house-lights.js';

const CAMERA = glsl`
  vec3 stageCamera(vec2 fn) {
    float a=u_outputRes.x/u_outputRes.y;
    float h=clamp(1672.0/a,821.0,941.0);
    float shift=1.0-smoothstep(0.639,1.103,a);
    vec2 center=vec2(836.0-shift*191.0,470.5+0.177*(941.0-h));
    return vec3(center+h*vec2(a,-1.0)*(fn-0.5),h);
  }
`;
export const CROSS_HAZE = houseAir(CAMERA, '(stageCamera(fn).xy-vec2(836,470.5))*vec2(1,-1)/941.0');

export const VELVET_SPOTS = STILL_LIFE + CAMERA + STAGE_OPTICS + LIGHT_MOTION + FINE_DUST + glsl`
  // A fixed eye looks slightly upstage. The backcloth meets the deck at
  // y=750. Both the footprint and the illuminated air use this plane.
  vec3 renderLook(vec2 uv,vec2 fn) {
    float a=u_outputRes.x/u_outputRes.y;
    vec3 frame=stageCamera(fn);
    float h=frame.z;
    vec2 p=frame.xy;
    float px=filmPixel()*h;
    // Move the hanging positions apart across a wider cyclorama.
    // Preserve each fixture and brick pier at its original scale.
    float extra=max(0.0,0.5*a*h-836.0);
    float shift=0.461*extra;
    float x=abs(p.x-836.0);
    float middle=clamp(x/(319.0+shift),0.0,1.0);
    float wing=clamp((x-511.0-shift)/(231.0+extra-shift),0.0,1.0);
    float inset=shift*middle+(extra-shift)*wing;
    vec2 mapped=p-vec2(sign(p.x-836.0)*inset,0);
    vec3 room=negativeAt(mapped,px);
    float t=lightPhase();
    float travel=min(1.0,lightTravel(1.17));
    vec3 air=textureLod(u_lightField,fn,0.0).rgb-0.5;
    float floorMask=smoothstep(748.0-px,753.0+px,p.y);
    float mist=exp2(2.17*air.r+1.137*air.g);
    float fog=smoothstep(-0.257,0.47,air.r+air.g+0.439*air.b);
    float grain=fineDust(p/771.0,t,px/391.0);
    vec3 cold=mix(vec3(0.117,0.213,1),gel(u_pal[1]),0.511);
    vec3 warm=mix(vec3(1,0.493,0.121),gel(u_pal[2]),0.391);
    vec3 neutral=mix(vec3(1),gel(u_pal[3]),0.247);
    vec3 fill=mix(cold,warm,smoothstep(379.0,1517.0,p.x));
    vec3 color=roomLight(room,0.311)*0.79;
    float haze=(0.0087+0.0119*fog)*(0.319+0.73*u_p.w);
    color+=fill*haze*mist*(1.0-0.61*floorMask);
    const float lens=1497.0;
    const float deck=365.0;
    vec2 axis=vec2(836,430);
    vec3 eye=normalize(vec3(p-axis,lens));
    float stop=min(deck/max(0.001,eye.y),lens*(deck/320.0)/eye.z);
    vec3 point=eye*stop;
    float wood=clamp(sqrt(11.71*luma709(room)),0.0,1.0);
    float direct=0.0;
    for(int i=0;i<2;i++) {
      float side=i==0?-1.0:1.0;
      vec2 aperture=i==0?vec2(425,151):vec2(1252,150);
      aperture.x+=side*shift;
      float start=side*0.813+u_seed.z*0.137;
      float pan=swingAt(start,t,travel)+0.361*swingAt(start+1.83,t*2.0,travel);
      float dip=swingAt(1.31*side+2.137,t,travel);
      float intensity=0.783+0.207*swingAt(1.74*side,t,travel)+0.151*swingAt(1.21*side+0.953,2.0*t,travel);
      vec3 lamp=i==0?warm:cold;
      vec3 source=vec3(aperture-axis,lens);
      // Project each pan limit back from the lip of the stage.
      // Even a wide sweep keeps the pool on the visible boards.
      float rake=-0.219+1.151*u_p.z*dip;
      float reach=lens+(deck-source.y)*rake;
      float limit=(abs(source.x)+(697.0+0.67*extra)*reach/lens)/(deck-source.y);
      float throwAngle=1.593*(u_p.x-0.979)+2.41*u_p.z*pan;
      float aim=mix(0.751+shift/(deck-source.y),limit,0.5+0.5*tanh(throwAngle));
      vec3 target=normalize(vec3(-side*aim,1.0,rake));
      float slope=u_p.y*0.927;
      vec2 d=p-aperture;
      Shaft cone=section(eye,source,target,slope,stop);
      float pool=litFloor(point-source,target,slope)*floorMask;
      vec3 landing=source+target*((deck-source.y)/target.y);
      float shaft=cone.path*cone.attenuation;
      float edge=1.0-smoothstep(0.117,0.831,cone.spread);
      float textureAir=exp2((0.713+0.633*u_complexity)*(air.g+0.631*air.b));
      // A cone sees haze at its own depth. The cold light arrives
      // upstage of the warm beam where the two cross.
      vec2 locus=fn+vec2(side*95.0,29.0*dip)/(h*vec2(a,1.0))*smoothstep(0.0,887.0,d.y);
      vec3 eddy=textureLod(u_lightField,clamp(locus,0.0,1.0),0.0).rgb-0.5;
      float column=exp2(1.29*eddy.r+1.69*eddy.g+0.69*eddy.b);
      float transmission=0.197*mist+0.227*textureAir+0.417*fog+0.487*column;
      float dust=grain*(0.51+1.33*edge)*u_p.w;
      float light=shaft*((0.157+0.213*edge)*transmission+0.069+1.71*dust);
      // Slight intensity differences across the Fresnel rings remain
      // tied to the fixture angle. Average out sub-pixel striations.
      vec2 projected=target.xy-(source.xy/source.z)*target.z;
      vec2 ray=normalize(projected);
      float depth=max(dot(ray,d),0.0);
      float radial=dot(vec2(ray.y,-ray.x),d)/(13.7+depth*slope);
      float grainAngle=brush(vec2(radial*3.71,start));
      float fine=brush(vec2(radial*9.13,start+7.71));
      float slats=1.0-smoothstep(0.41,1.0,px*9.13/(13.7+depth*slope));
      float fresnel=exp2(0.311*grainAngle+0.239*fine*slats);
      light*=(0.53+0.731*u_p.w)*fresnel;
      vec2 impact=axis+lens*landing.xy/landing.z;
      float extent=dot(impact-aperture,ray)-depth;
      float cutoff=smoothstep(-1.37*px,7.3+0.071*depth,extent);
      light+=0.029*bell(0.639*radial)*smoothstep(1.0,121.0,depth)*mist*cutoff;
      // The coat of worn lacquer scatters back a long, broken
      // reflection. Its return follows the actual moving pool.
      vec2 delta=point.xz-landing.xz;
      float focus=length(delta/vec2(79.0,297.0));
      float bounce=floorMask*bell(focus)*(0.053+0.411*wood);
      float grainLight=0.209+0.697*wood+0.113*air.b;
      float floorLight=pool*grainLight+bounce+floorMask*wood*0.187*bell(focus*0.51);
      vec2 q=turn(-0.799*side)*d;
      float radius=length(q/vec2(14.3,6.9));
      float opening=1.0-smoothstep(0.79,1.05+0.061*px,radius);
      float glass=opening*smoothstep(0.009,0.117,room.b);
      float glare=0.417*spot(d/28.0)+0.053*spot(d/87.0)+0.031*spot(d/162.0);
      float line=spot(d/vec2(119,3.9+0.91*px));
      direct+=0.739*spot(d/141.0)+0.337*pool+0.173*bounce;
      color+=lamp*intensity*(light+floorLight+glare+0.041*line);
      color+=neutral*intensity*(opening*0.231+glass*2.93+0.127*light);
    }
    float y=luma709(color);
    float knee=0.197+direct;
    return color*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
