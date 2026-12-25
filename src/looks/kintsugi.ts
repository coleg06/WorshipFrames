// SPDX-License-Identifier: Apache-2.0
import { RADIANCE } from './radiance.js';
import { glsl } from './shared.js';

// A macro view of a wheel-thrown bowl. The splits on one side of a break
// stop at the join and leave the glaze of the other fragment undisturbed.
export const GOLD_KINTSUGI_SOURCE = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=u_theta*u_osc;
    float travel=min(1.65,2.1*u_R/max(1.0,u_osc));
    vec2 camera=travel*orbit(t);
    float portrait=1.0-smoothstep(0.59,1.24,u_resolution.x/u_resolution.y);
    vec2 v=p+0.086*camera;
    if(sin(u_seed.x)>0.15)v.x=-v.x;
    if(cos(u_seed.z)<-0.32)v.y=-v.y;
    v-=vec2(0.28,0.02)*portrait;
    float zoom=u_p.x*(0.53+0.48*u_complexity);
    float px=opticalPixel();
    vec2 q=turn(0.54*sin(u_seed.z)+0.20*cos(u_seed.w))*v*zoom;
    q+=0.071*vec2(cos(u_seed.x),sin(u_seed.w));

    // Deflect each crack at several scales, from the initial split to the
    // chips picked out of the rim. These offsets stay fixed to the body.
    float glaze=brush(q*3.07+u_seed.xy);
    float kiln=brush(q*8.79+u_seed.wy);
    float slip=brush(q*26.9+u_seed.zw);
    float tooth=grainField(v,112.2);
    float sand=grainField(v,475.0);
    vec2 f=q+vec2(0.052*glaze+0.017*kiln,-0.036*kiln+0.026*glaze);
    f+=vec2(0.008,-0.0056)*slip+vec2(0.0038,0.0049)*tooth;
    float split=f.x+0.27-0.83*f.y+0.92*max(0.0,f.y+0.17)-1.34*max(0.0,f.y-0.19);
    float left=f.y-0.14+0.31*(f.x+0.39)+0.84*min(0.0,f.x+0.62);
    float right=f.x-0.52+0.76*f.y+0.67*min(0.0,f.y+0.04);
    float top=f.y-0.38+0.53*f.x-0.43*max(0.0,f.x-0.47);
    float foot=f.x+0.60-0.54*f.y-0.83*min(0.0,f.y+0.21);
    float low=f.y+0.31+0.16*f.x+0.78*max(0.0,f.x-0.1);
    bool lhs=split<0.0;
    bool far=right>0.0;
    vec3 seams=vec3(abs(split)*0.90,
        lhs?abs(left):abs(right)*0.82,
        lhs?(left<0.0?abs(foot):1.0):(far?abs(top)*0.86:abs(low)));
    // Extend the broken lip to either side on panoramic walls.
    float side=lhs?f.x+1.57-0.32*f.y+0.67*max(f.y-0.05,0.0):
        f.x-1.66+0.37*f.y-0.92*min(f.y+0.17,0.0);
    float fork=lhs?f.y+0.15+0.36*(f.x+1.6):f.y+0.17-0.57*(f.x-1.69);
    bool outer=lhs?side<0.0:side>0.0;
    if(outer)seams=vec3(1.0,abs(fork),abs(side));
    else seams.z=min(seams.z,abs(side));
    float nearest=min(seams.x,min(seams.y,seams.z));
    float second=max(min(seams.x,seams.y),min(max(seams.x,seams.y),seams.z));
    float dist=nearest/zoom;
    float fragment=lhs?(left>0.0?0.75:step(0.0,foot)*0.49):
      (far?0.43+step(0.0,top)*0.57:step(low,0.0)*0.91+0.09);

    if(outer)fragment=0.46+step(0.0,fork)*0.53;

    // Grazing light runs along the wheel marks. The small difference in
    // tilt between pieces shows up in specular reflections across a repair.
    // Start while the reflected key is crossing the upper rim.
    vec2 phase=vec2(sin(t+0.74),cos(t+0.74));
    vec2 radial=(v+vec2(0.42,0.86))*vec2(0.91,1.08);
    float ring=length(radial)+0.004*fragment+0.0032*glaze+0.0037*kiln+0.0028*slip;
    float fine=1.0-smoothstep(0.36,1.12,px*115.0);
    float wheel=sin(225.0*ring+0.48*kiln)+0.52*sin(478.0*ring+0.93*kiln)*fine;
    float shoulder=bell((ring-1.34)*11.0);
    float rim=bell((ring-1.35)*61.0)+0.36*bell((ring-1.285)*96.0);
    float pool=0.38+0.18*sin(17.6*ring)+0.32*glaze+0.18*kiln+0.19*slip;
    float lip=smoothstep(1.21,1.54,ring+0.074*slip+0.029*tooth+0.052*kiln);
    float drip=bell((ring-1.34+0.051*slip+0.028*tooth)*24.0);
    float key=ring-1.12-0.28*phase.y-0.13*phase.x*v.x+0.087*fragment;
    float grain=0.91+0.056*wheel+0.19*tooth+0.23*sand;
    float glint=bell((key+0.011*wheel+0.008*tooth+0.007*slip)*17.2);
    float light=0.22+0.78*bell((v.x-0.59*phase.x+0.44*v.y)*2.6);
    vec3 clay=gel(u_pal[1]),shine=gel(u_pal[3]);
    vec3 leaf=mix(gel(u_pal[2]),shine,0.16);
    vec3 tint=clay*mix(vec3(1),clay,0.50);
    tint=mix(tint,clay*1.17,lip);
    vec3 c=u_pal[0]+tint*(0.022+0.109*max(0.0,pool)+0.047*shoulder)*grain;
    c*=0.73+0.58*fragment;
    c+=mix(clay,shine,0.38)*light*(0.054*bell(3.86*key)+0.19*glint+0.048*rim)*grain;
    c+=mix(clay,shine,0.55)*(0.04*drip+0.017*lip)*grain;
    float softbox=bell((key+0.013*slip+0.016*tooth+0.004*wheel)*35.7);
    c+=shine*softbox*light*0.19*grain;

    // Fine glaze crazing and speckles. Unresolved hairlines lose contrast.
    float craze=abs(slip+0.21*kiln+0.16*tooth);
    float line=1.0-smoothstep(0.013,0.051+px*36.0,craze);
    c*=1.0-0.21*line*min(1.0,0.0014/px);
    float mica=tooth+0.28*sand;
    c+=mix(leaf,shine,0.72)*smoothstep(0.45,0.76,mica)*light*(0.14+0.45*shoulder);
    c+=leaf*0.21*smoothstep(0.36,0.74,mica+0.14*kiln)*drip;
    float y=luma709(c)/0.153;
    c*=inversesqrt(1.0+y*y);
    c+=shine*softbox*light*0.042*grain;

    // The raised lacquer has an occluded edge and a rounded, burnished
    // crown. Widen the leaf where a piece of ceramic has chipped away.
    float chip=bell(second*51.0);
    float size=nearest==seams.x?1.33:(nearest==seams.y?1.01:0.77);
    float fill=max(0.36,1.29+0.52*kiln+0.64*slip+0.29*tooth+6.9*chip);
    float w=0.57*u_p.y/1080.0*size*fill;
    // Integrate the inlay between its two edges, even below one pixel.
    vec2 slope=vec2(dFdx(dist),dFdy(dist))*u_resolution.y;
    float aa=0.64*px*clamp(length(slope),1.0,2.0);
    float area=smoothstep(-aa,aa,dist+w)-smoothstep(-aa,aa,dist-w);
    float groove=bell(dist/(1.9*w+0.75*px));
    c*=1.0-0.84*groove;
    c+=leaf*0.032*exp(-dist*59.0)*light;
    float burn=bell((dist-2.21*w)/(0.0015+0.53*px));
    c+=mix(leaf,shine,0.19)*burn*0.14*light*min(1.0,0.0017/px);
    vec2 normal=slope*inversesqrt(dot(slope,slope)+0.007);
    float facing=dot(normal,vec2(0.68*phase.x,0.72+0.26*phase.y));
    float edge=clamp(dist/max(w,aa),0.0,1.0);
    float spec=bell((edge-0.36*facing-0.25-0.11*sand)*4.2);
    spec=mix(0.41,spec,smoothstep(0.2,1.32,w/aa));
    float lamp=bell((v.x+0.47*v.y-0.59*phase.x+0.18*phase.y+0.068*kiln)*5.5);
    vec3 gold=mix(leaf*leaf,leaf,0.49)*(0.32+0.29*light+0.29*facing*edge);
    gold+=mix(leaf,shine,0.66)*(0.14+0.53*spec+0.61*lamp)*(1.0-0.59*edge);
    gold+=shine*(1.54*lamp+0.38*light)*spec;
    c+=u_p.z*area*gold*(0.94+0.39*tooth+0.38*sand);
    c+=shine*(u_p.z*lamp*0.041)*bell(dist/(0.008+1.1*w));
    // A worn band of brushed slip follows the turned lip of the bowl.
    float mark=ring-1.39+0.0031*tooth;
    float stripe=bell(mark/(0.0019+px))+0.47*bell((mark-0.012)/(0.0017+px));
    float wear=smoothstep(-0.33,0.53,0.48*glaze+0.59*kiln+0.74*tooth+sand+0.15);
    c+=mix(leaf,shine,0.21)*stripe*wear*light*0.58*min(1.0,0.0025/px)*u_p.z;
    return c;
  }
`;
