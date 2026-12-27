// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// Late light on a honed floor. Evaluate the projected window and the
// shadows of leaves on the stone plane. The aggregate stays put, even
// where a passing highlight picks out individual polished chips.
export const FROSTED_TERRAZZO_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  float casement(vec2 p,float softness) {
    vec2 halfSpan=vec2(0.719,1.351);
    vec2 d=abs(p)-halfSpan;
    vec2 edge=1.0-smoothstep(vec2(-softness),vec2(softness),d);
    float bars=abs(abs(p.x)-0.231);
    float lead=1.0-0.891*grazing(bars,0.029,0.029+0.357*softness);
    float rail=1.0-0.791*penumbra(p.y-0.371,0.051+0.391*softness);
    return edge.x*edge.y*lead*rail;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 size=vec2(textureSize(u_material,0));
    float aspect=u_resolution.x/u_resolution.y;
    float t=lightPhase(),travel=boundedTravel(1.239,1.073);
    vec2 air=lampOrbit(0.937+0.113*u_seed.z,t,travel);
    vec2 sun=lampOrbit(2.471+0.13*u_seed.x,-t,travel);
    float forward=1.0/(1.0+0.619*fn.y);
    vec2 floorPos=vec2((fn.x-0.5)*aspect,fn.y*1.619)*forward;
    vec2 p=floorPos-vec2(0.0,0.531);
    float extent=min(size.x/aspect,size.y)/(0.853+1.269*u_p.x);
    vec2 anchor=vec2(0.49,0.51)+0.41*(hash22(u_seed.wz)-0.5);
    vec2 crop=(size-extent*vec2(aspect,1.0))*anchor;
    vec2 st=(crop+extent*vec2(floorPos.x+0.5*aspect,1.0-floorPos.y))/size;
    float px=filmPixel()*extent*forward*max(1.0,1.619*forward);
    float focus=fn.y-0.297;
    float blur=4.39*focus*focus;
    float lod=0.5*log2(max(1.0,px*px+blur*blur));
    vec3 grain=textureLod(u_material,st,lod).rgb;
    vec3 bed=textureLod(u_material,st,max(lod,4.61)).rgb;
    float fleck=luma709(grain);
    float joint=luma709(bed);
    float detail=sqrt(wfDensity());
    float structure=brush(p*8.71+u_seed.zy);
    float wisp=brush(17.71*p+0.79*air+u_seed.xw);
    float leaf=billow(3.713*detail*p+0.479*air+u_seed.zw+0.17*wisp);
    float cover=0.09+0.91*smoothstep(-0.317,0.17,leaf);
    vec2 q=turn(-0.591+0.021*sun.y)*(p-vec2(0.151*sun.x,0.063*sun.y));
    float side=smoothstep(1.87,3.31,aspect);
    float haze=0.049+0.017*air.x;
    vec2 bay=q*1.257+vec2(0.41,-0.411);
    float mask=casement(bay,haze);
    if(side>0.0){
      // Two further windows cast light from the same wall,
      // separated by piers and foreshortened across the floor.
      float left=casement(bay+vec2(1.913,-1.271),haze+0.013);
      float right=casement(bay-vec2(1.913,-1.271),haze+0.013);
      mask+=side*0.891*(left+right);
    }
    float sky=0.357*bell(6.3*(q.x-0.39))+0.147*bell(4.13*(q.x+0.617));
    float lit=mask*(0.139+0.861*cover);
    float frost=max(0.0,fleck-joint+0.021*structure);
    float mica=smoothstep(0.031,0.291,frost);
    float lobe=bell((q.y+0.219+0.27*sun.y+0.131*structure)*7.371);
    float polish=u_p.y*(0.031+0.619*mica)*(0.23+0.91*lobe);
    float finish=clamp(0.69+u_p.z*0.71,0.0,1.41);
    vec3 ink=gel(u_pal[1]),sand=gel(u_pal[2]),white=lampColour();
    vec3 stone=mix(ink,sand,0.247+0.573*smoothstep(0.051,0.369,fleck));
    // Retain the variations of coloured glass and serpentine as
    // changes in tone even with a fully neutral custom palette.
    vec3 lab=linearToOklab(stone);
    float chroma=length(lab.yz);
    float glass=chroma*inversesqrt(chroma*chroma+0.0019);
    lab.yz+=glass*1.7*(linearToOklab(grain).yz-vec2(0.009,0.026));
    vec3 chips=gel(max(vec3(0.0),oklabToLinear(lab)));
    float face=0.073+1.537*max(0.013,mix(joint,fleck,finish));
    float light=0.071+0.11*sky+0.491*lit;
    vec3 c=chips*light*face*(0.961+0.157*u_p.z*structure);
    // A frosted fanlight just past the floor reflects as an
    // elongated pool. Grit blurs the outline in the matrix.
    // The shadow tracks the sun. The reflected frame is fixed
    // relative to the floor, even when a cloud dulls its outline.
    vec2 mirror=turn(-0.591)*p;
    float edge=mirror.y-0.431-0.179*mirror.x+0.039*(joint-fleck)+0.0091*structure;
    float pool=bell((mirror.x+0.093)*2.971);
    float window=bell((edge+0.039)*6.173)+0.391*bell((edge-0.019)*19.37);
    float post=1.0-0.89*bell((mirror.x+0.117)*23.17);
    float glossy=window*pool*post*(0.047+0.179*u_p.y)*(0.107+1.13*mica)*smoothstep(0.091,0.631,fn.y);
    vec3 reflection=white*(0.71*lit*polish+0.073*sky*cover+glossy*(0.69+0.43*cover));
    return lanternExposure(c,reflection,fn,1.079);
  }
`;
