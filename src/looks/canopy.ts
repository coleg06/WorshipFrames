// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LANTERN_LIGHT } from './spectral-light.js';

// The canopy is held at its corners. Three hanging swathes at either
// side of the opening share a breeze but have different spans, tension
// and weight. Their hems travel with the same cloth as the deep folds.
export const SILK_CANOPY = LANTERN_LIGHT + glsl`
  float rollLine(float d,float width,float blur) {
    float scale=inversesqrt(width*width+blur*blur);
    return width*scale*bell(d*scale);
  }
  // Yarn seen along the bias glows in a narrow strip across a fold.
  // The perpendicular yarn has a dimmer, broader reflection.
  float satinLobe(vec3 normal,vec3 axis,vec3 halfVector,float width){
    float twist=dot(axis,halfVector);
    float across=dot(cross(normal,axis),halfVector);
    float delta=dot(normal,halfVector);
    return bell(twist/width)*bell(across*1.731)*smoothstep(0.047,0.83,delta);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.17,1.071);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.531,1.417,aspect);
    vec2 p=framePoint(fn)/(1.0-0.219*tall);
    float px=opticalPixel()/(1.0-0.219*tall);
    vec2 m=lampOrbit(0.317*u_seed.x,t,travel);
    vec2 n=lampOrbit(0.23*u_seed.y-1.317,-t,travel);
    vec3 warp=dispersed(u_pal[1],-0.197);
    vec3 weft=dispersed(u_pal[2],0.177);
    vec3 ivory=lampColour();
    vec3 pink=gel(u_pal[3]);
    vec3 ink=mix(warp,weft,0.391);
    float air=brush(p*vec2(1.31,1.91)+u_seed.xw+0.137*m);
    vec3 c=ink*exp2(1.13*air)*0.037;
    vec3 shine=vec3(0.0);
    float rim=smoothstep(0.103,0.609,length((fn-0.5)*vec2(0.91,1.073)));
    float drape=0.017+0.871*u_p.y;
    vec2 size=vec2(textureSize(u_material,0));
    vec2 plane=turn(u_p.x)*p;
    vec2 along=vec2(cos(u_p.x),-sin(u_p.x));
    vec2 across=vec2(-along.y,along.x);
    for(int i=0;i<6;i++){
      float side=i%2==0?-1.0:1.0;
      float k=floor(float(i)*0.5);
      vec2 h=hash22(vec2(float(i)+0.11,u_seed.w));
      float phase=1.97*k+side*1.241+0.931*h.x;
      float breeze=swingAt(phase,t,travel);
      float lift=swingAt(phase+0.931,t,travel);
      vec2 q=side*plane;
      float glide=0.091*m.x+0.061*breeze;
      float u=q.x+glide;
      float anchor=0.217*(h.y-0.49)+0.17*side;
      float arc=0.5+0.5*cos(2.31*u+anchor+0.39*breeze);
      float heave=sin(3.61*u+phase+0.37*n.x);
      float tail=sin(6.91*u-0.437*phase+0.59*lift);
      float rise=0.031*lift+0.053*breeze;
      float valley=0.127+0.159*k+0.071*(h.y-0.5);
      float hem=valley+rise+0.091*side*sin(1.37*u+0.17*k);
      hem+=drape*(0.68*heave+0.273*tail+0.217*arc);
      float cut=q.y-hem;
      // Propagate the true slopes across one side of the canopy.
      // Finite differences over a pixel quad leave visible pairs of
      // steps along the moving, narrow reflection of the softbox.
      vec2 du=side*along;
      vec2 dArc=-1.155*sin(2.31*u+anchor+0.39*breeze)*du;
      vec2 dHeave=3.61*cos(3.61*u+phase+0.37*n.x)*du;
      vec2 dTail=6.91*cos(6.91*u-0.437*phase+0.59*lift)*du;
      vec2 dHem=(0.091*1.37*side)*cos(1.37*u+0.17*k)*du;
      dHem+=drape*(0.68*dHeave+0.273*dTail+0.217*dArc);
      vec2 dCut=side*across-dHem;
      // Let pleats fan out away from a gather. Resolve the local
      // slope before shading. A small cross fold breaks the long sheen.
      float gather=0.37+0.63*arc;
      float spread=1.0/(0.79+0.691*gather);
      float s=cut*spread;
      float phaseA=2.17*u+0.53*sin(3.71*u+phase+0.51*breeze)+phase;
      float a=21.17*s+phaseA;
      float phaseB=-3.71*u+0.71*cos(1.97*u+1.93*k+0.53*n.y);
      float b=11.71*s+phaseB;
      float tuck=a+0.69*sin(a-0.91)+0.31*sin(1.517*b+0.47*lift);
      float fold=sin(tuck)+0.391*sin(2.17*b+0.31*tuck);
      float roll=0.047+0.261*drape;
      vec2 dGather=0.63*dArc;
      vec2 ds=spread*(dCut-0.691*s*dGather);
      vec2 phaseSlopeA=(2.17+0.53*3.71*cos(3.71*u+phase+0.51*breeze))*du;
      vec2 phaseSlopeB=(-3.71-0.71*1.97*sin(1.97*u+1.93*k+0.53*n.y))*du;
      vec2 da=21.17*ds+phaseSlopeA;
      vec2 db=11.71*ds+phaseSlopeB;
      vec2 dTuck=(1.0+0.69*cos(a-0.91))*da;
      dTuck+=0.31*1.517*cos(1.517*b+0.47*lift)*db;
      vec2 dFold=cos(tuck)*dTuck+0.391*cos(2.17*b+0.31*tuck)*(2.17*db+0.31*dTuck);
      float ridge=0.591*fold+0.941*sin(b);
      float depth=roll*(0.331+0.519*gather)*ridge;
      vec2 grad=roll*((0.331+0.519*gather)*(0.591*dFold+0.941*cos(b)*db)+0.519*dGather*ridge);
      float third=4.371*u+0.31*m.x+0.37*s;
      depth+=0.017*sin(third);
      grad+=0.017*cos(third)*(4.371*du+0.37*ds);
      vec3 normal=normalize(vec3(-grad,1.0));
      // Integrate the leading cosine-squared terms of arc length.
      // The anchors cancel exactly on the hem. Both waves together
      // have derivative less than one, so the grain cannot fold back.
      float allowance=0.119+0.517*drape;
      float arcA=(sin(2.0*a)-sin(2.0*phaseA))/42.34;
      float arcB=(sin(2.0*b)-sin(2.0*phaseB))/23.42;
      float strip=cut+allowance*(0.83*arcA+arcB);
      vec2 dArcA=(cos(2.0*a)*da-cos(2.0*phaseA)*phaseSlopeA)/21.17;
      vec2 dArcB=(cos(2.0*b)*db-cos(2.0*phaseB)*phaseSlopeB)/11.71;
      vec2 dStrip=dCut+allowance*(0.83*dArcA+dArcB);
      vec2 bias=vec2(dStrip.y,-dStrip.x);
      vec2 tangent=bias/max(length(bias),0.000001);
      vec3 axis=normalize(vec3(tangent,dot(grad,tangent)));
      vec3 crossAxis=cross(normal,axis);
      // Carry the actual weave around the hem. Fade unresolved yarn
      // to its local mean on the LED wall to avoid a false grid.
      vec2 yarn=vec2(0.371*h.x+0.391*u+0.041*heave,0.391*h.y-0.853*strip);
      vec2 tex=1.0-abs(mod(yarn,2.0)-1.0);
      vec2 dWarp=(0.391*du+0.041*dHeave)*size.x;
      vec2 dWeft=-0.853*dStrip*size.y;
      float footprint=px*max(0.91*size.y,max(length(dWarp),length(dWeft)));
      float defocus=0.000391+0.0027*abs(k-1.731)+0.00083*abs(lift);
      float lod=log2(max(1.0,length(vec2(footprint,defocus*size.y*0.43))));
      float tooth=luma709(textureLod(u_material,tex,lod).rgb);
      float base=luma709(textureLod(u_material,tex,max(lod,4.71)).rgb);
      float thread=clamp((tooth-base)/(base+0.019),-0.63,0.73);
      vec3 source=normalize(vec3(0.73*side+0.291*m.x,0.53+0.47*n.y,0.671));
      vec3 bounce=normalize(vec3(-0.81*side+0.171*n.x,-0.43,0.37+0.117*breeze));
      vec3 key=normalize(source+vec3(0,0,1));
      vec3 lantern=normalize(bounce+vec3(0,0,1));
      float tilt=dot(normal,source);
      float soft=smoothstep(-0.291,0.911,tilt);
      float glare=satinLobe(normal,axis,key,0.181)+0.31*satinLobe(normal,axis,lantern,0.219);
      float crossLight=satinLobe(normal,crossAxis,lantern,0.291);
      float top=0.5+0.5*sin(b+0.391*fold);
      float hue=0.5+0.417*sin(1.719*u+0.89*k+1.317*side+0.31*n.y);
      vec3 cloth=mix(warp,weft,hue);
      float gate=0.5+0.5*sin(2.91*u-0.831*s+phase+0.831*lift);
      float keyPower=0.13+0.89*gate;
      float shadow=0.137+0.861*smoothstep(-0.917,0.631,depth/roll);
      float grain=1.0+0.619*thread;
      float power=0.317+1.017*rim;
      vec3 face=cloth*(0.023+0.311*soft+0.139*top)*(0.41+0.71*keyPower);
      float reflected=smoothstep(0.17,0.891,tilt)*smoothstep(0.057,0.91,fold+0.31);
      vec3 silk=mix(weft,pink,0.103+0.393*glare+0.271*reflected);
      float gloss=u_p.z*(0.73+0.271*u_complexity);
      face+=silk*(0.673*glare+0.239*crossLight+0.19*reflected*top)*gloss*keyPower;
      face*=power*shadow*grain;
      float distance=cut/max(0.971,length(dCut));
      float blur=sqrt(px*px+defocus*defocus);
      float cover=smoothstep(-blur,blur,distance);
      float edge=rollLine(distance-0.007,0.0039,blur);
      float seam=rollLine(distance-0.0127,0.00137,blur);
      float trim=rollLine(distance-0.0013,0.00191,blur);
      float contact=bell(distance/(0.043+0.031*top));
      float castShadow=1.0-0.73*contact;
      face*=1.0-0.731*seam;
      vec3 hemLight=mix(silk,ivory,0.113+0.39*crossLight);
      float glint=power*(0.057+0.743*keyPower*soft)*grain*u_p.w;
      face+=hemLight*edge*glint*0.491;
      vec3 flash=hemLight*glint*(trim+0.23*edge+0.071*seam);
      flash+=ivory*power*keyPower*shadow*grain*gloss*(0.491*glare*glare+0.179*crossLight+0.127*reflected)*top*cover;
      c=mix(c*castShadow,face,cover);
      shine=shine*castShadow*(1.0-cover)+flash;
    }
    vec3 outLight=lanternExposure(c,shine,fn,1.119)+0.291*glintExposure(shine,fn);
    float level=luma709(outLight)/(0.203+0.61*smoothstep(0.207,0.469,abs(fn.y-0.5)));
    return outLight*inversesqrt(1.0+level*level);
  }
`;
