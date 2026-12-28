// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { ATMOSPHERE } from './atmosphere.js';
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { BEND } from './sway.js';
import { glsl } from './shared.js';

export const PRISM_CORRIDOR = ATMOSPHERE + FOUNDRY + GLINT_ZONE + glsl`
  // A sampling interval ends at each luminous arch or at the floor, whichever
  // is closer. Accumulate transmittance in camera order. A nearer emitter
  // remains clear even when there is a dense bank of haze behind it.
  float prismDensity(vec3 p, vec2 drift) {
    vec2 q = vec2(p.x+0.35*p.z, p.y-0.22*p.z) + u_seed.xy;
    vec2 r = vec2(p.z-0.42*p.x, p.y+0.19*p.x) + u_seed.zw;
    float eddy = airNoise(r*1.7+drift.yx);
    float a = airNoise(q*vec2(0.85,1.65)+drift+eddy);
    float b = airNoise(r*vec2(2.3,4.6)-drift+1.2*a);
    float low = exp(-max(0.0,p.y)*4.3);
    float wisp = airNoise(q*vec2(3.2,10.0)+1.4*drift+vec2(b,eddy));
    return 0.28+0.71*a+(0.39+1.72*low)*b*b*(0.60+0.85*wisp);
  }

  // An inverted U folded from an anodised channel. The inside corner
  // and the outside corner have different radii but the same centre.
  float portal(vec2 q,vec2 extent){
    vec2 d=vec2(abs(q.x),q.y)-extent+0.117;
    return min(max(d.x,d.y),0.0)+length(max(d,vec2(0)))-0.117;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.19,1.119);
    vec2 m=lampOrbit(0.517+u_seed.x,t,travel);
    vec2 n=lampOrbit(0.717+u_seed.y,-t,travel);
    vec2 wind=airWind(t)*min(1.41,u_R);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.57,1.13,aspect);
    float wide=smoothstep(1.917,4.813,aspect);
    float size=1.0+0.517*wide-0.237*tall;
    float px=opticalPixel()/size;
    vec2 p=airFrame(fn)/size;
    vec2 shift=vec2(0.171*sin(u_seed.z),0.0)+u_p.w*vec2(m.x,0.13*n.x);
    float eye=0.719+shift.y;
    float camera=shift.x*(1.0-0.43*tall);
    float advance=u_p.w*1.119*m.y;
    float horizon=-0.057-0.011*sin(u_seed.w)-0.113*shift.y;
    vec2 ray=p-vec2(-0.251*camera,horizon);
    float first=2.219+advance;
    float spacing=4.17/u_p.x;
    vec2 arch=vec2(1.357-0.47*tall,1.701+0.097*cos(u_seed.y));
    float haze=clamp((u_p.y-0.2)/0.8,0.0,1.0);
    float fog=0.011+0.171*haze+0.157*haze*haze;
    float floorZ=min(31.0,eye/max(-ray.y,0.001));
    vec2 ground=vec2(camera+ray.x*floorZ,floorZ-advance);
    float deck=smoothstep(0.013,0.057,-ray.y);
    // Reproject the scuffed stage from the same position as the portals.
    // Keep the fixtures fixed to their contact points during camera drift.
    vec2 floorRay=vec2(ground.x,-0.719)/max(0.631,ground.y);
    vec2 stage=mix(ray,floorRay,deck);
    vec2 st=vec2(0.5,0.567)+vec2(0.563,-1.0)*stage*vec2(0.913-0.417*wide,0.773-0.231*tall);
    // Roll the extreme corners into the lens field smoothly. The
    // outermost part of the deck stays visible at maximum camera sway.
    vec2 off=st-0.5;
    vec2 bounds=off*off/(0.491*0.491);
    vec2 gate=pow(1.0+bounds*bounds*bounds,vec2(-1.0/6.0));
    st=0.5+off*gate;
    float footprint=px*941.0*max(1.0,floorZ/max(0.631,ground.y));
    vec3 theatre=textureLod(u_material,clamp(st,0.0,1.0),log2(max(1.0,footprint))).rgb;
    theatre*=gate.x*gate.y;
    vec2 textureUV=ground+u_seed.zw;
    float grain=airNoise(textureUV*vec2(4.71,13.13))-0.5;
    float polish=0.259+0.419*airNoise(3.13*textureUV)+min(1.613,25.17*luma709(theatre));
    float lowMist=exp2(3.31*airCloud(textureUV*vec2(1.31,0.317)+wind*0.71));
    vec2 airCoord=ray*vec2(3.91,7.13)+0.67*wind+u_seed.xw;
    float vapour=exp2(3.13*airSmoke(airCoord,0.73*wind));
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]);
    vec3 ice=mix(lampColour(),vec3(1),0.39);
    vec3 accent=dispersed(u_pal[2],1.719);
    float beam=airNoise(vec2(3.17*ray.x+0.17*n.x,1.57*ray.y+0.173*m.y));
    vec3 c=0.031*ice*spot(ray*vec2(4.17,5.71))*beam;
    float trans=1.0,hot=0.0,previous=0.0;
    for(int i=0;i<9;i++) {
      float k=float(i);
      float z=first+k*spacing;
      vec2 q=ray*z+vec2(camera,eye);
      float stopZ=min(floorZ,z);
      float dz=max(0.0,stopZ-previous);
      float sampleZ=previous+dz*0.71;
      previous=stopZ;
      vec2 air=ray*sampleZ+vec2(camera,eye);
      float depth=prismDensity(vec3(air,sampleZ-advance),wind);
      float pass=exp(-dz*fog*depth);
      float seed=1.137*k+0.17*u_seed.x;
      float cue=0.5+0.5*(cos(seed)*n.x-sin(seed)*n.y);
      float drive=0.37+0.93*cue*cue;
      float pivot=0.5+0.23*m.x+0.317*sin(k*1.13-0.537*n.x);
      vec3 colour=mix(left,right,smoothstep(-arch.x,arch.x,q.x)*0.87+0.13*pivot);
      colour=mix(colour,accent,0.23*(1.0-cue));
      float d=portal(air,arch);
      float flood=0.0051/(0.043+d*d);
      float low=bell((air.y-0.073)*7.1);
      float fan=bell((abs(air.x)-arch.x+0.917*air.y)*4.71);
      float plume=(0.117+0.73*depth*depth)*(0.39+0.51*vapour);
      c+=trans*(1.0-pass)*drive*colour*((flood+0.059*fan)*plume+0.041*lowMist*low*deck);
      trans*=pass;
      // The near side, recess and back flange span the depth of the
      // fixture. The LED cover and its return occupy the same opening.
      float edge=portal(q,arch);
      float channel=clamp(floorZ-z,0.0,0.147);
      float back=portal(q+ray*channel,arch);
      float aa=length(vec2(z*px,0.001+0.00037*k*k));
      float base=smoothstep(-aa,aa,q.y);
      float lift=smoothstep(0.061-aa,0.103+aa,q.y);
      float flange=max(min(edge,back)-0.057,-max(edge,back)-0.057);
      float rail=1.0-smoothstep(-aa,aa,flange);
      float face=1.0-smoothstep(0.047-aa,0.047+aa,abs(edge));
      float seam=abs(abs(q.x)-arch.x+0.191);
      float join=1.0-softTrace(seam,0.011,aa)*smoothstep(arch.y-0.17,arch.y,q.y);
      float slot=softTrace(edge,0.013,aa)*join;
      float lamp=slot*lift;
      float core=softTrace(edge,0.0053,aa)*join*lift;
      float shoulder=softTrace(abs(edge)-0.033,0.0031,aa);
      float front=softTrace(edge+0.023,0.0041,aa);
      float lip=softTrace(abs(back)-0.051,0.0037,aa);
      float rake=bell((q.y+0.713*abs(q.x)-1.217+0.77*n.x)*4.3);
      float accentLight=0.113+0.813*rake+0.391*cue;
      float line=softTrace(abs(edge)-0.051,0.00191,aa);
      float run=abs(q.x)+arch.y-q.y;
      float chase=bell((run-1.417-1.271*n.x-0.13*k)*3.17);
      float scoop=softTrace(back+0.047,0.0031,aa)*smoothstep(0.047,0.137,channel);
      float spread=0.017+u_p.z*0.017;
      float returned=softTrace(edge-spread,0.0067,aa)*lift;
      vec3 spill=mix(colour,accent,0.17+0.213*chase);
      vec3 housing=colour*(0.006+0.17*lip*accentLight)+ice*(0.043+0.29*chase)*scoop;
      vec3 metal=(ice*0.413*shoulder+colour*(0.017+0.471*front))*accentLight;
      metal+=line*ice*(0.071+0.471*chase);
      vec3 source=mix(housing,metal,face)+lamp*(1.71*colour+0.379*ice)*drive;
      source+=ice*core*(0.73+1.371*chase)+spill*returned*u_p.z*(0.091+0.51*rake)*drive;
      float halo=bell(edge/(0.031+0.023*u_p.z));
      float bloom=bell(edge/(0.109+0.181*u_p.z));
      // The cast foot runs just past the channel on both sides. Clip
      // the ray to its top and the deck before testing the side faces.
      const float top=0.059;
      vec2 nose=q-0.047*ray;
      float dzTop=clamp((nose.y-top)/max(-ray.y,0.001),0.0,0.241);
      float dzDeck=clamp(0.047+floorZ-z,0.0,0.241);
      float u=abs(nose.x+ray.x*dzTop)-arch.x;
      float v=abs(nose.x+ray.x*dzDeck)-arch.x;
      float width=max(min(u,v),-max(u,v));
      float side=max(width-0.103,max(-nose.y,nose.y+0.241*ray.y-top));
      float cap=smoothstep(top-aa,top+aa,nose.y)*(1.0-smoothstep(0.103-aa,0.103+aa,abs(u)));
      float cheek=smoothstep(0.103-aa,0.103+aa,abs(abs(nose.x)-arch.x));
      // The upright enters the socket from above. Its front and side
      // hide the rear of the cap. Only the near lip covers the rail.
      float cut=abs(q.x+ray.x*clamp(dzTop-0.047,0.0,0.147))-arch.x;
      float across=abs(q.x)-arch.x;
      float overlap=max(min(cut,across),-max(cut,across))-0.057;
      float post=1.0-smoothstep(-aa,aa,max(overlap,top-q.y));
      float boot=(1.0-post)*(1.0-smoothstep(-aa,aa,side));
      vec3 light=colour*drive*((0.039+0.117*u_p.z)*halo+0.057*u_p.z*bloom);
      float roundover=softTrace(nose.y-top,0.0071,aa)*(1.0-cheek);
      float falloff=bell((abs(q.x)-arch.x-0.017*n.y)*19.7);
      vec3 mount=colour*(0.023+0.071*falloff+0.071*cap)*(1.0-0.73*cheek);
      mount+=ice*(0.013+0.057*cap+0.073*roundover)*(0.53+0.47*drive);
      mount+=colour*drive*0.177*falloff*cap;
      vec2 bolt=vec2(abs(u)-0.081,abs(dzTop-0.121)-0.079);
      float blur=aa/max(0.17,-ray.y);
      float washer=softTrace(length(bolt)-0.0091,0.0043,blur);
      mount=mix(mount,ice*0.29,cap*washer);
      if(boot>0.0) {
        float finish=grainField(nose*vec2(0.47,1.0),289.0);
        mount*=1.0+0.19*finish*(1.0-smoothstep(0.31,1.71,289.0*aa));
      }
      float fade=smoothstep(0.0,0.117+aa,q.y);
      light*=fade;
      float bounce=0.137*fan*haze*fade*(0.13+0.87*vapour)*bell(edge*2.71);
      c+=trans*mix(base*(light*(1.0-0.77*rail)+source*rail),mount,boot);
      c+=trans*colour*drive*bounce*(1.0-rail)*(1.0-boot);
      hot+=trans*drive*lamp*base*(1.0-boot);
      // Reflect the entire inverted arch in the horizontal deck. Only
      // the light behind the floor intersection reaches the camera here.
      vec2 mirror=q*vec2(1.0,-1.0);
      float reflected=portal(mirror,arch);
      float depthGap=z-floorZ;
      float rough=0.017+0.049*max(0.0,depthGap)+aa;
      float smear=softTrace(reflected+0.043*grain,0.043,rough);
      float pool=spot(vec2(abs(ground.x)-arch.x,depthGap)*vec2(4.317,2.97));
      float gain=smoothstep(-0.017,0.097,depthGap);
      // The base shades the concrete and occludes the first part of
      // the mirror image. Let the contact shadow follow its footprint.
      vec2 contact=abs(vec2(abs(ground.x)-arch.x,depthGap+0.0735))-vec2(0.103,0.1205);
      vec2 gap=max(contact,vec2(0));
      float shadow=0.47*spot(gap*vec2(16.0,9.0))+0.39*spot(gap*vec2(43.0,21.0));
      float visible=(1.0-base*rail)*(1.0-boot)*(1.0-shadow*deck);
      float lampReturn=visible*deck*((0.071+0.091*u_complexity)*pool+1.313*gain*smear);
      c+=trans*mix(colour,ice,0.11)*drive*lampReturn*polish;
      hot+=trans*visible*gain*smear*deck*polish*0.71;
      trans*=visible;
    }
    // Use the scuffs and seams of the plate. The colour of the floor
    // comes from the fixtures on this stage, including the far wings.
    vec3 incident=mix(left,right,smoothstep(-0.73,0.73,ray.x));
    vec3 paint=mix(ice,incident,0.557);
    paint*=0.77/max(0.57,luma709(paint));
    vec3 concrete=paint*luma709(theatre);
    float reach=smoothstep(0.007,0.053,-ray.y);
    c+=trans*(concrete*reach+ice*0.041*haze*spot(7.13*ray));
    c+=mix(left,right,0.5)*0.017*haze*min(2.0,vapour)*bell(7.31*ray.y);
    float cap=0.117-0.019*tall+(0.713-0.139*tall)*glintZone(fn)*smoothstep(0.131,0.97,hot);
    float level=luma709(c)/cap;
    return u_pal[0]*0.23+c*inversesqrt(1.0+level*level);
  }
`;

export const LED_CURTAINS = ATMOSPHERE + BEND + glsl`
  // A shallow-focus photograph of a suspended pixel installation. Each
  // strand has a real pitch, depth and dimmer phase. Defocus widens the
  // lens image while conserving the integrated power of the emitter.
  vec3 curtainPlane(vec2 p, float t, float layer, float pitch, float focus,
                    vec3 key, vec3 fill, vec3 accent, float mist) {
    float seed = u_seed.y+layer*12.31;
    float motion=flexChange(u_osc);
    float swing=windBend(sin(t+layer+u_seed.w),sin(layer+u_seed.w),motion);
    // Offset rails recede in depth. A draft moves the bottom of
    // each cable farther than its mounting point at the truss.
    float reach=clamp(0.57-p.y,0.0,1.13);
    float lean=(0.033+0.023*layer)*swing+0.047*(layer-0.83);
    float x=(p.x+lean*reach*reach)*pitch+seed;
    float lane=floor(x);
    vec2 variation=hash22(vec2(lane,seed));
    float dx=fract(x)-0.5+0.19*(variation.x-0.5);
    float phase=seed+variation.x*TAU;
    float play=windBend(sin(t+phase),sin(phase),motion);
    dx+=0.037*play*reach*reach;
    float y=p.y*pitch*1.78+0.72*variation.y+u_seed.z;
    float dy=(fract(y)-0.5)/1.78;
    vec2 diode=hash22(vec2(lane,floor(y))+seed);
    float aa=max(0.001,(0.79+1.17*u_cameraSafe)*pitch/u_resolution.y);
    // Project the emitter once at its own height. Bending the
    // cable through every fragment would shear the image of the iris.
    float offset=(floor(y)+0.5-u_seed.z-0.72*variation.y)/(1.78*pitch);
    float drop=clamp(0.57-offset,0.0,1.13);
    float bend=(lean*pitch+0.037*play)*(drop*drop-reach*reach);
    vec2 bulb=vec2(dx+bend,dy);
    float axis=p.x-bulb.x/pitch;
    vec2 centre=vec2(axis*inversesqrt(1.0+0.68*axis*axis),offset);
    float focusPlane=0.19*centre.x+0.097*centre.y+0.13*variation.x;
    float radius=focus*(0.71+0.43*variation.y+0.087*diode.x);
    // Leave the edge of the blur inside the cell even at the more
    // strongly defocused side of a panoramic projection.
    radius=clamp(radius*(1.0+focusPlane),0.021,0.174);
    // The front barrel clips the image of the pupil away from
    // the optical axis. A thin bright edge follows the iris blades.
    vec2 field=centre*vec2(0.57,0.77);
    vec2 lens=bulb*vec2(1.077,0.933);
    float rim=length(lens);
    float barrel=length(lens-0.619*radius*field)-0.193*radius;
    float blade=atan(lens.y,lens.x+0.000001);
    float opening=radius*(1.0+0.014*cos(9.0*blade+1.73*layer));
    float r=max(rim,barrel);
    float blur=0.123*radius+aa;
    float d=r-opening;
    float window=1.0-smoothstep(0.222,0.271,length(bulb));
    float disc=1.0-smoothstep(-blur,blur,d);
    float edge=exp(-abs(d+0.09*radius)/blur);
    float pupil=(0.759*disc+0.511*edge)*window;
    float scatter=exp(-abs(dx)*12.1)*(1.0-smoothstep(0.23,0.34,abs(dx)));
    float flux=0.012/(0.0021+radius*radius+aa*aa);
    float pulse = t + 1.22*layer + u_seed.x;
    float wave = sin(0.51*lane-pulse) + u_p.y*0.63*cos(0.89*lane+2.0*t+seed);
    float initial=sin(0.51*lane-(1.22*layer+u_seed.x)) + u_p.y*0.63*cos(0.89*lane+seed);
    wave=windBend(wave,initial,motion);
    float crest = exp(-abs(offset-0.33*wave)*9.5);
    float gate = smoothstep(0.14,0.91,variation.x+0.22*u_complexity);
    float packet = 0.094+1.64*crest*u_p.w;
    float light=windBend(cos(pulse+lane*0.73),cos(1.22*layer+u_seed.x+lane*0.73),min(0.0,motion));
    float envelope=0.54+0.46*light;
    float strength=gate*packet*envelope*(0.59+0.73*diode.y);
    float color=smoothstep(-0.71,0.71,0.53*wave+0.81*sin(seed+lane*1.76));
    vec3 gel=mix(key,fill,color);
    gel=mix(gel,accent,0.36*crest*variation.y);
    vec3 core=mix(gel,vec3(1.0),0.13*crest+0.083*diode.y);
    // The mid-distance curtain resolves to a lens inside a socket.
    // Keep its centre in focus and haze the adjacent planes.
    float sharp=1.0-smoothstep(0.039,0.083,radius+aa);
    float chip=radius*0.41;
    float emitter=exp(-dot(lens,lens)/(chip*chip+aa*aa))*chip*chip/(chip*chip+aa*aa);
    vec3 lamp=(core*pupil+vec3(1.0,0.937,0.873)*0.789*sharp*emitter*window)*flux;
    float fringe=window*edge*dot(field,lens/radius);
    lamp+=gel*vec3(0.39,0.13,-0.31)*fringe*flux;
    float heat=exp(-dot(bulb,bulb)*37.0)*window;
    float bloom=exp(-dot(bulb,bulb)*17.0)*(1.0-smoothstep(0.167,0.281,length(bulb)));
    lamp+=gel*u_p.z*(0.279*bloom+0.267*heat);
    float bleed=exp(-abs(p.y-0.33*wave)*8.3);
    float spill=gate*(0.094+1.64*bleed*u_p.w)*envelope;
    vec3 glaze=mix(mix(key,fill,color),accent,0.38*bleed*variation.y);
    float cable=0.0051/(aa+0.0051)*exp(-abs(dx)/(aa+0.006));
    cable*=1.0-smoothstep(0.21,0.33,abs(dx));
    vec3 air=glaze*spill*(scatter*0.139*mist*u_p.z+0.071*sharp*cable);
    return strength*max(lamp,vec3(0.0))+air;
  }

  vec3 renderLook(vec2 uv, vec2 fn) {
    vec2 p = airFrame(fn);
    float t = u_theta*u_osc;
    vec2 wind = airWind(u_theta*u_osc)*min(1.3,u_R);
    vec3 key = airTint(u_pal[1]);
    vec3 fill = airTint(u_pal[2]);
    vec3 accent = airTint(u_pal[3]);
    // Lock fixture spacing to the requested output when preview resolution changes.
    float cadence = min(u_p.x*0.73,u_outputRes.y/(7.0+9.0*u_cameraSafe));
    float fog = airCloud(p*vec2(1.6,1.2)+u_seed.zw+wind*0.62);
    float mist = exp2(2.1*fog);
    float rim = smoothstep(0.14,0.72,length(p*vec2(0.83,1.14)));
    vec3 wash = mix(key,fill,smoothstep(-0.61,0.69,p.x+fog));
    vec3 col = u_pal[0]*0.83+wash*(0.006+0.029*rim*mist*u_p.z);
    vec3 curtains = curtainPlane(p,t,0.0,cadence*1.90,0.137,key,fill,accent,mist)*0.36;
    curtains += curtainPlane(p,t,1.0,cadence,0.046,key,fill,accent,mist);
    curtains += curtainPlane(p,t,2.0,cadence*0.44,0.169,key,fill,accent,mist)*1.9;
    // A little indirect light follows the strongest wave into the
    // suspended haze. Keep the centre still usable for lyrics.
    float travel=flexChange(u_osc);
    float position=windBend(sin(t+u_seed.z),sin(u_seed.z),min(0.0,travel));
    float beam=exp(-abs(0.221*position-p.y-0.171*p.x-0.179*fog)*7.7);
    col+=wash*beam*mist*u_p.w*(0.006+0.037*rim);
    col+=curtains*(0.121+1.29*rim);
    return airExpose(col,fn);
  }
`;
