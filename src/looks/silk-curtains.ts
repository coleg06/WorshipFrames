// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { NETTING } from './organdy.js';
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';
import { WOVEN_LIGHT } from './woven-light.js';

// Two ranks of organza crests. The filling shifts as each strip bows,
// bringing opposite edges of the gold selvedge into the light.
export const DUAL_HORIZON = SPECTRAL_LIGHT + RETURN_LIGHT + NETTING + glsl`
  float threadLobe(float d,float w,float blur) {
    float scale=inversesqrt(w*w+blur*blur);
    return w*scale*bell(d*scale);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float phase=lightPhase(),travel=boundedTravel(1.37,1.077);
    vec2 pull=lampOrbit(u_seed.w+1.37,phase,travel);
    vec2 fill=lampOrbit(u_seed.y+0.93,returnPhase(phase),travel);
    vec2 p=framePoint(fn);
    float px=opticalPixel();
    vec3 indigo=gel(u_pal[1]),amber=gel(u_pal[2]),silk=gel(u_pal[3]);
    vec3 metal=mix(amber,silk,0.411);
    vec3 lamp=mix(silk,vec3(1),0.531);
    float reach=bell((p.x-0.68*pull.x-0.433*p.y)/0.691);
    float air=exp2(0.817*billow(p*vec2(1.17,2.713)+0.171*pull+u_seed.yx));
    float glow=bell((p.y+0.337+0.091*fill.y-0.137*pull.x*p.x)/0.337);
    float warm=spot(vec2((p.x+0.737*fill.x)/0.391,(p.y-0.427)/0.219));
    vec3 base=indigo*(0.017+0.023*reach+0.071*glow*reach)*air;
    base+=silk*0.009*reach+metal*(0.079*warm*air);
    vec3 gleam=vec3(0);
    for(int i=0;i<8;i++) {
      float side=float(i%2)*2.0-1.0;
      float layer=float(i/2);
      vec2 key=turn(0.371*side+0.331*layer)*pull;
      vec2 shade=turn(1.037*side-0.219*layer)*fill;
      float x=p.x*side+0.191*key.x+0.117*shade.y;
      float a=3.087*x+0.729*side+0.517*layer+key.y;
      float b=5.139*x+1.177*shade.x+1.431*side-0.741*layer;
      float height=u_p.x+(1.781-layer)*u_p.w;
      height+=u_p.y*(0.817*sin(a)+0.259*sin(b)+0.161*key.y);
      float slope=u_p.y*(2.52208*cos(a)+1.33100*cos(b));
      float metric=inversesqrt(1.0+slope*slope);
      float y=(side*p.y-height)*metric;
      float radius=u_p.z*(2.319-0.429*layer);
      float twist=1.031-0.61*layer+0.317*shade.x+0.931*sin(2.317*x+1.119*layer+key.x);
      float face=cos(twist),lean=sin(twist);
      float depth=sqrt(face*face+0.0039);
      float width=radius*depth;
      // Defocus the distant edge. Preserve the width and energy
      // of the hem as it turns almost edge-on to the camera.
      float blur=length(vec2(1.173*px,0.00039+0.00073*(layer-2.13)*(layer-2.13)));
      float edge=width-abs(y);
      float coverage=smoothstep(-blur,blur,edge);
      float turnOver=face/depth;
      float resolved=width*inversesqrt(width*width+3.719*blur*blur);
      float s=clamp(y/width,-1.0,1.0);
      float across=s*turnOver;
      float flare=sin(2.971*across+0.837*x-0.69*shade.y);
      float tilt=(twist-0.353*across+0.227*flare)*side;
      vec3 normal=vec3(sin(tilt)*vec2(slope,-1)*metric,cos(tilt));
      vec3 halfKey=normalize(vec3(0.317*key.y,0.419*shade.x,0.927));
      float blaze=bell((1.0-abs(dot(normal,halfKey)))/0.051);
      // A narrower source runs across the bias of the weave. The
      // dark side of the fold still receives a cool bounce.
      vec3 bounce=normalize(vec3(-0.327*shade.y,0.43*side,0.73));
      vec3 warp=vec3(vec2(1,slope)*metric,0);
      vec3 weft=cross(normal,warp);
      float grazing=dot(weft,bounce);
      float flash=threadLobe(grazing,0.117,0.857*blur/width);
      flash*=bell(dot(warp,bounce)/0.579);
      float sheen=bell((s-0.791*lean)/0.519);
      float shift=bell((x-0.737*shade.y+0.163*s)/0.393);
      float glint=bell((x+0.917*key.x-0.171*s)/0.217);
      float warmth=smoothstep(-0.593,0.817,0.29*side+0.791*sin(1.317*x+1.213*layer+0.913*key.y));
      float hot=bell((x+0.897*key.x-0.19*s-0.21*side)/0.173);
      vec3 dyeColour=dye(indigo,amber,warmth);
      float gloss=0.073+0.373*blaze+0.151*shift+0.137*glint+0.391*hot;
      vec3 cloth=netting(vec2(0.531*x+0.173*layer,across),437.0*blur/width);
      float fibre=mix(0.173,sqrt(luma709(cloth)),resolved);
      vec3 lining=mix(dyeColour,silk,0.019+0.077*blaze);
      float edgeLight=threadLobe(edge,0.00111+0.023*width,blur);
      float strength=0.611+0.917*u_complexity;
      float amount=clamp(0.571+0.679*fibre+0.139*blaze,0.0,0.87)*coverage;
      float shadow=1.0-0.573*bell((y+0.91*width+0.019)/0.027);
      base*=shadow*(1.0-amount);
      gleam*=1.0-amount;
      base+=dyeColour*depth*gloss*bell(y/(0.037+width))*0.497;
      base+=lining*(0.093+1.453*fibre)*(0.473+1.137*sheen)*gloss*coverage;
      vec3 thread=mix(dyeColour,mix(lamp,metal,0.389),0.137+0.47*sheen+0.36*blaze);
      float luster=(0.311+0.611*glint+0.79*hot)*(0.087+0.993*blaze+0.347*sheen);
      gleam+=thread*fibre*fibre*luster*3.739*coverage;
      gleam+=mix(dyeColour,lamp,0.437)*flash*(0.571+1.113*shift)*fibre*coverage;
      gleam+=mix(metal,lamp,hot)*strength*edgeLight*resolved*
        (0.057+0.417*blaze+0.271*shift+0.497*glint+0.791*hot+0.371*flash)*(0.437+0.663*sheen);
    }
    float outer=smoothstep(0.171,0.801,length((fn-0.5)*vec2(1.17,1.937)));
    return negativeLight(base*(0.133+1.179*outer),gleam*(0.121+1.307*outer),fn);
  }
`;

// Graduated silk collars. Elliptical bias, scalloping and tilt vary
// together. The warp follows the edge, even on the compressed side of
// the oval. Use closed harmonics so the cloth has no angular seam.
export const SILK_HALO = WOVEN_LIGHT + RETURN_LIGHT + NETTING + glsl`
  vec2 braidPhase(vec2 a,vec2 b) {
    return vec2(a.x*b.x-a.y*b.y,a.y*b.x+a.x*b.y);
  }
  float haloThread(float d,float w,float aa) {
    float k=inversesqrt(w*w+aa*aa);
    return w*k*bell(d*k);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.219,1.073);
    vec2 tide=lampOrbit(u_seed.z+0.79,t,travel);
    vec2 reflection=lampOrbit(u_seed.w+1.137,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    vec2 centre=vec2(u_p.w,0.041)+0.027*reflection;
    float gap=u_p.x;
    float oval=u_p.y;
    float px=opticalPixel();
    vec3 slate=gel(u_pal[1]),citrine=gel(u_pal[2]),flax=gel(u_pal[3]);
    vec3 pearl=mix(flax,vec3(1),0.691);
    vec3 honey=dye(citrine,flax,0.317);
    float atmosphere=exp2(0.913*billow(p*vec2(1.813,2.417)+0.19*reflection+u_seed.xy));
    float pool=spot((p+0.491*tide)/vec2(0.47,0.363));
    float outer=bell((length(p-centre)-1.51*gap)/0.311);
    vec3 c=slate*(0.011+0.027*outer+0.057*pool)*atmosphere;
    vec3 highlights=vec3(0);
    for(int j=0;j<5;j++) {
      float k=4.0-float(j);
      vec2 m=turn(0.527*k)*tide;
      vec2 n=turn(1.117*k)*reflection;
      float orientation=0.291+0.167*k+0.217*m.x;
      mat2 spin=turn(orientation);
      vec2 metric=vec2(1.0,oval);
      vec2 shift=centre+gap*0.053*k*vec2(m.x,n.y);
      vec2 q=spin*(p-shift);
      vec2 v=metric*q;
      float r=length(v);
      float radius=gap*(0.723+0.437*k+0.073*n.x);
      vec2 axis=v/max(r,0.137*radius);
      vec2 second=turn(0.917*k+0.613*m.y)*braidPhase(axis,axis);
      vec2 third=turn(1.317*n.x+0.417*k)*braidPhase(axis,second);
      vec2 fifth=turn(0.737*m.x)*braidPhase(third,second);
      float form=1.0+0.131*second.x+0.061*third.y+0.031*fifth.x;
      float dr=-0.262*second.y+0.183*third.x-0.155*fifth.y;
      vec2 azimuth=vec2(-axis.y,axis.x);
      vec2 across=axis-azimuth*dr/form;
      vec2 gradient=transpose(spin)*(metric*across);
      float scale=inversesqrt(max(0.031,dot(gradient,gradient)));
      vec2 crossEdge=mix(vec2(0,1),gradient*scale,smoothstep(0.137,0.341,r/radius));
      vec2 tangent=vec2(-crossEdge.y,crossEdge.x);
      float y=(r-radius*form)*scale;
      float wave=0.291*m.y+0.619*second.x+0.471*third.y;
      float spread=u_p.z*(0.739+0.151*k);
      float width=min(0.311*radius,spread)*(0.193+0.73*cos(wave));
      float d=width-abs(y);
      float blur=length(vec2(1.239*px,0.00061+0.00051*(k-1.77)*(k-1.77)));
      float focus=width*inversesqrt(width*width+7.17*blur*blur);
      float opening=smoothstep(0.27,0.531,r/radius);
      float mask=smoothstep(-blur,blur,d)*opening;
      float s=clamp(y/width,-1.0,1.0);
      float fold=1.11*wave-0.67*s+0.39*sin(3.71*s+0.719*n.y+third.y);
      vec3 normal=vec3(crossEdge*sin(fold),cos(fold));
      vec3 warp=vec3(tangent,0.0);
      vec3 key=normalize(vec3(0.53*tide.x,0.719+0.233*tide.y,1.071));
      vec3 fill=normalize(vec3(-0.71-0.217*reflection.y,-0.477*reflection.x,0.817));
      float sheen=silkLobe(normal,warp,key,vec2(0.233,0.673));
      float flash=silkLobe(normal,warp,fill,vec2(0.173,0.331));
      // Wind the thread all the way around the collar. Derive the
      // footprint before the angle wraps so the seam does not flash.
      float angle=axis.x==0.0 ? 0.5*PI*sign(axis.y) : atan(axis.y,axis.x);
      float cycle=angle/TAU+0.137*k+0.057*n.x;
      float radial=r-radius*form;
      float distance=max(r,0.137*radius);
      float warpSpan=1672.0*length(metric*azimuth)/(TAU*distance);
      float yarnSpan=1611.0*length(metric*(axis-radius*azimuth*dr/distance));
      float lod=length(vec2(warpSpan,yarnSpan))*blur;
      vec3 sampleWeave=netting(vec2(cycle,clamp(3.971*radial,-1.0,1.0)),lod);
      float fibre=clamp(0.491+4.319*sampleWeave.b+1.13*sampleWeave.r,0.49,2.691);
      float glaze=bell((s-0.77*wave)/0.773);
      float face=0.5+0.5*dot(crossEdge,tide);
      float weight=smoothstep(-0.571,0.863,dot(axis,n)+0.217*second.x);
      vec3 ink=dye(slate,honey,weight*0.87);
      float keyLight=0.047+0.139*glaze+0.347*sheen+0.063*face;
      float lamp=bell((dot(axis,m)-0.79)/0.271);
      float light=0.39+0.611*lamp+0.347*sheen;
      float rim=haloThread(d,0.00139+width*0.023,blur)*opening;
      float shadow=1.0-0.513*bell((y-width*0.89-0.023)/0.029);
      float opacity=clamp(0.397+0.171*fibre+0.117*sheen,0.0,0.971)*mask;
      c*=shadow*(1.0-opacity);
      highlights*=1.0-opacity;
      c+=ink*fibre*keyLight*mask*(0.169+0.571*face+0.193*lamp);
      // The soft spill follows the cloth width. Do not extend a
      // directional glint all the way into the eye of a small collar.
      float spill=bell(y/(1.369*width+0.013));
      c+=ink*spill*opening*(0.019+0.029*lamp+0.011*face);
      vec3 weft=mix(flax,pearl,0.73*flash);
      highlights+=weft*fibre*mask*focus*(0.271*sheen+0.571*flash)*light;
      highlights+=mix(ink,pearl,face)*rim*focus*
        (0.371+0.971*u_complexity)*(0.13+0.571*sheen+0.719*flash+0.33*glaze+0.317*lamp);
    }
    float meter=clothExposure(fn);
    return negativeLight(c*meter,highlights*(meter*1.317),fn);
  }
`;
