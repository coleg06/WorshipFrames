// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// Two passes of ink on uncoated stock. Keep the dot grid and fibres
// registered to the sheet while the illustrations move between prints.
export const RISO_SOURCE = SPECTRAL_LIGHT + glsl`
  float stipple(vec2 point,float tone,float angle,float pitch,float px){
    vec2 dots=fract(turn(angle)*point/pitch)-0.5;
    float radius=sqrt(tone/PI);
    float mask=1.0-smoothstep(radius-px/pitch,radius+px/pitch,length(dots));
    return mix(tone,mask,smoothstep(2.91,6.1,pitch/px));
  }
  float stock(vec2 p,float px){
    vec2 size=vec2(textureSize(u_material,0));
    vec2 q=vec2(0.517,0.491)+0.93*p*size.y/size;
    vec2 at=1.0-abs(mod(q,2.0)-1.0);
    float lod=log2(max(1.0,0.93*size.y*px));
    float fibre=luma709(textureLod(u_material,at,lod).rgb);
    float base=luma709(textureLod(u_material,at,max(4.0,lod)).rgb);
    return clamp(log2((0.01+fibre)/(0.01+base)),-0.71,0.71);
  }
  float bluff(vec2 p,float y,float i,float aa){
    // Fractured cap rock above a long apron of loose scree.
    float x=p.x;
    float ledge=abs(x)-0.317+0.044*sin(7.17*x+i);
    float mesa=smoothstep(-0.061,0.041,ledge+0.031*sin(i));
    float slope=0.117*mesa+0.073*smoothstep(-0.31,0.41,ledge);
    float breaks=0.039*brush(vec2(6.71*x,7.47*i));
    float width=fwidth(x)*(1.0+1.35*u_cameraSafe);
    breaks+=0.011*brush(vec2(24.17*x,1.73*i))*(1.0-smoothstep(0.39,0.89,24.17*width));
    breaks+=0.0041*brush(vec2(78.31*x,0.97*i))*(1.0-smoothstep(0.39,0.89,78.31*width));
    float d=y+slope+breaks-p.y;
    float filterRadius=max(aa,0.73*fwidth(d));
    return smoothstep(-filterRadius,filterRadius,d);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float px=opticalPixel();
    float t=lightPhase(),travel=boundedTravel(1.17,1.031);
    vec2 m=lampOrbit(0.351+u_seed.z,t,travel);
    vec2 n=lampOrbit(1.913+u_seed.w,-t,travel);
    float portrait=1.0-smoothstep(0.63,1.43,aspect);
    float zoom=0.63+0.37*u_p.x;
    float shift=0.123*min(aspect,1.977);
    vec2 sun=vec2(shift*(1.0-0.39*portrait),0.217+0.033*portrait);
    sun+=vec2(0.041*m.x,0.031*n.y)-vec2(0,0.049)*smoothstep(1.07,1.6,u_p.x);
    float radius=(0.087+0.096*u_p.x)*(1.0-0.27*portrait);
    float paper=stock(p,px);
    float grit=grainField(p,575.0);
    // Larger flecks of absorbed ink remain visible when the camera
    // can no longer resolve individual fibres. Modulate the light on
    // both layers in place, keeping the print registered to the paper.
    float speck=m.x*grit+m.y*grainField(p.yx,535.0);
    float fleck=0.473*paper+0.241*mix(grit,speck,u_p.z);
    float pulp=n.x*grainField(0.97*p,87.0)+n.y*grainField(p.yx,103.0);
    fleck+=u_p.z*0.171*pulp;
    float tooth=0.00137*fleck+0.00091*grainField(p,173.0);
    vec2 shiftInk=vec2(1.0,-0.53)*u_p.y/u_outputRes.y;
    float pitch=(0.0131-0.0037*u_complexity)*(1.0+0.37*u_cameraSafe);
    float density=0.191+0.297*u_p.w;
    float first=stipple(p+0.0013*fleck,density,0.29,pitch,px);
    float second=stipple(p+shiftInk,0.36,-0.63,pitch*0.91,px);
    float key=1.0+0.391*fleck+0.113*(first-density);
    vec3 rust=gel(u_pal[2]);
    rust=mix(rust,rust*rust,0.217);
    vec3 sienna=dispersed(u_pal[2],0.29);
    vec3 indigo=dispersed(u_pal[1],-1.719);
    vec3 dark=dye(gel(u_pal[1]),indigo,0.83);
    vec3 apricot=gel(u_pal[3]);
    vec3 night=dye(dark,rust,0.21);
    // Where the two spot colours overlap, multiply their transmission.
    vec3 combined=dark*rust;
    vec3 over=dye(dark,combined,0.59);
    vec2 disc=p-sun;
    float cut=length(disc)-radius+tooth;
    float halo=bell(cut*13.7);
    float edge=1.0-smoothstep(-px,px,cut);
    float border=1.0-smoothstep(-px,px,length(disc+shiftInk)-radius-0.0053+tooth);
    // At small sizes the screen dots integrate into a flat tint.
    // Keep the spacing of the cloud bands and ripples legible too.
    float detail=sqrt(wfDensity());
    float veil=brush((p+0.071*n)*vec2(1.913,28.11*detail)+u_seed.zw);
    float swath=smoothstep(-0.09,0.49,p.y+0.059*veil);
    vec3 c=mix(sienna*0.737,dark*0.139,swath);
    c+=sienna*(0.097+0.093*halo)*bell(disc.y*5.31);
    c+=rust*0.073*(first-density);
    c=mix(c,sienna*0.711,border);
    c=mix(c,mix(sienna,apricot,clamp(0.677+1.19*disc.y+0.083*second,0.0,1.0))*0.901,edge);
    float cloud=smoothstep(0.213,0.309,veil)*smoothstep(0.119,0.263,p.y);
    c=mix(c,rust*0.231,cloud*(0.391+0.17*second)*(1.0-0.793*edge));

    // The two promontories open into a straight horizon. A low sun
    // breaks into horizontal patches of bare paper across the inlet.
    float horizon=-0.057+0.013*n.y-0.019*portrait;
    for(int i=0;i<3;i++){
      float f=float(i);
      float side=i==1?-1.0:1.0;
      float x=(p.x-0.069*m.x*(1.0+f))/zoom;
      float crest=horizon+0.117-0.081*f+0.097*side*x;
      vec2 face=vec2(x-0.107+0.061*f,p.y+tooth);
      float hill=bluff(face,crest-0.037,3.91+1.67*f+0.13*u_seed.x,0.96*px);
      vec3 pigment=mix(rust*0.287,dark*0.091,0.291+0.349*f);
      pigment*=1.0+0.173*(second-0.36);
      c=mix(c,pigment,hill);
    }
    float row=horizon-p.y;
    float water=smoothstep(-px,px,row+tooth);
    float depth=clamp(2.31*row,0.0,1.0);
    vec2 wave=detail*vec2(p.x*9.71,112.1*row/(0.79+0.61*depth));
    float sampleWidth=px*88.49*detail/pow(0.79+0.61*depth,2.0);
    float rip=brush(wave+1.91*m)*(1.0-smoothstep(0.39,0.99,sampleWidth));
    rip+=0.417*brush(wave*vec2(2.47,1.71)+2.31*n)*(1.0-smoothstep(0.31,0.89,1.71*sampleWidth));
    float path=abs(p.x-sun.x+0.109*row)-radius*(0.219+0.451*depth);
    float breakUp=smoothstep(-0.017,0.017,-path+0.187*rip);
    float shine=breakUp*smoothstep(-0.25,0.213,rip);
    vec3 lake=mix(rust*0.351,indigo*0.049,sqrt(depth));
    lake+=sienna*(0.019+0.113*bell(4.37*disc.x))*(1.0+0.73*rip);
    lake+=apricot*shine*(0.641-0.367*depth)*(0.77+0.23*second);
    float glitter=smoothstep(0.39,0.71,rip)*breakUp;
    lake+=apricot*0.21*glitter;
    c=mix(c,lake,water);
    // A spit of rock falls away to the water. The foam line is almost
    // flat in perspective, even under an abrupt change in elevation.
    float bankScale=min(1.0,0.197+0.463*aspect);
    for(int i=0;i<4;i++){
      float f=float(i);
      float side=i%2==0?-1.0:1.0;
      float end=0.043+0.067*f+0.015*side;
      float y=row-end;
      float x=p.x-0.067-0.047*n.x*(1.0+0.27*f);
      float coast=side*x-bankScale*(0.187+0.096*f);
      float ledge=coast/zoom;
      float rock=brush(vec2(11.19*ledge,1.351+3.431*f));
      float fine=1.0-smoothstep(0.391,0.87,72.17*px/zoom);
      float gravel=brush(vec2(72.17*ledge,1.71+1.331*f))*fine;
      float tilt=0.331+0.093*side+0.19*mod(1.0+f,3.0);
      float toe=smoothstep(0.013,0.127,ledge);
      float rise=tilt*ledge;
      float stepUp=smoothstep(0.091,0.171,ledge+0.047*rock);
      float noise=0.047*rock+0.0097*gravel+0.027*sin(18.71*ledge+2.111*f);
      rise+=0.095*stepUp+toe*max(-0.71*tilt*ledge,noise);
      float inlet=0.051*coast+toe*(0.019*rock+0.0027*gravel+0.023*sin(6.71*coast+1.317*f));
      float band=max(0.021*coast,inlet)-y;
      float ridge=rise+y;
      float face=min(ridge,band)+tooth;
      float radiusPx=max(px,0.731*fwidth(face));
      float bank=smoothstep(-radiusPx,radiusPx,face);
      float plate=min(ridge+shiftInk.x*side,band-shiftInk.y)+tooth;
      float overprint=smoothstep(-radiusPx,radiusPx,plate);
      vec3 lead=mix(dark,night,0.21+0.161*f)*(0.159-0.039*f);
      float shade=rise+band+0.0077*rock;
      float low=smoothstep(-px,px,-band);
      float reflected=shade+band+0.047*rip-0.043;
      float inWater=smoothstep(0.01,0.067,reflected)*water*low;
      float scatter=0.761+0.229*second+0.21*rip;
      float falloff=exp(11.91*min(0.0,band));
      c=mix(c,lead*0.83,min(1.0,0.841*inWater*scatter*falloff));
      lead=mix(lead,over*(0.091-0.022*f),0.33*first);
      float scarp=0.81+0.19*smoothstep(0.03,0.15,ridge+0.083*first);
      float grain=0.927+0.21*second;
      float skim=grazing(band,0.00197,0.00271)*smoothstep(0.0,0.071,coast)*smoothstep(-0.19,0.37,rip);
      c=mix(c,lead*grain*scarp,max(overprint,bank));
      c+=sienna*max(0.0,overprint-bank)*0.087;
      c+=apricot*0.107*skim*(1.0-0.73*first);
    }
    c*=mix(1.071,0.801,u_p.w)*max(0.37,key);
    c+=apricot*0.054*smoothstep(0.219,0.591,fleck+0.13*grit);
    return exposeGel(c+0.73*u_pal[0],fn);
  }
`;
