// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// Three inks, on separate screens, on the same printed page. The
// dots open and close with the stage light. Their registration never
// follows the sweep, even when the print is reduced to a thumbnail.
export const HALFTONE_SWEEP_SOURCE = LANTERN_LIGHT + FILM_PIXEL + glsl`
  float screenInk(vec2 p,float exposure,float pitch,float angle,float px){
    vec2 q=turn(angle)*p/pitch;
    float tone=clamp(exposure,0.0,1.0);
    // Grow a circular spot until adjacent dots join. Subtract the
    // area which lies outside the square cell near its corners.
    vec2 cell=fract(q+0.5)-0.5;
    float r2=dot(cell,cell);
    float excess=max(4.0*r2-1.0,0.0);
    float threshold=PI*r2-0.5707963*excess*sqrt(excess)*(1.115-0.115*excess);
    float value=tone;
    float edge=clamp(px/pitch,0.017,0.51);
    float cover=smoothstep(-edge,edge,value-threshold);
    cover*=smoothstep(0.0,0.073,tone);
    cover=mix(cover,1.0,smoothstep(0.927,1.0,tone));
    return mix(tone,cover,smoothstep(2.73,5.37,pitch/px));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 size=vec2(textureSize(u_material,0));
    float aspect=u_resolution.x/u_resolution.y;
    float height=min(size.y,size.x/aspect);
    vec2 span=height*vec2(aspect,1.0);
    vec2 anchor=vec2(0.829,0.537);
    vec2 target=vec2(0.719,0.471);
    vec2 offset=clamp(size*anchor-span*target,vec2(0),size-span);
    vec2 pos=offset+span*vec2(fn.x,1.0-fn.y);
    vec2 st=pos/size;
    vec2 p=framePoint(fn);
    float t=lightPhase(),travel=boundedTravel(1.071,1.021);
    vec2 m=lampOrbit(1.17+u_seed.w,t,travel);
    vec2 n=lampOrbit(2.91+u_seed.x,-t,travel);
    float frequency=sqrt(wfDensity());
    // Wider stages get a coarser screen. Size against the requested
    // output, so resizing a preview never changes the printed pattern.
    float press=(0.0081+0.249*u_p.x)/frequency;
    float width=1.0+0.529*smoothstep(1.91,4.73,aspect);
    float line=4.37*(1.0+1.35*u_cameraSafe)/u_outputRes.y;
    float pitch=length(vec2(press*width,line));
    // Larger dots carry less edge area per square inch. At thumbnail
    // size the difference remains visible as optical dot gain.
    float spread=0.713+0.457/(0.319+press*67.71);
    float interest=u_p.y;
    float ink=u_p.z;
    float px=opticalPixel();
    float lod=log2(max(1.0,height*filmPixel()));
    float negative=textureLod(u_material,st,lod).g;
    float soft=textureLod(u_material,st,lod+1.53).g;
    float silver=log2((0.017+negative)/(0.017+soft));
    float highlight=smoothstep(0.121,0.691,negative);
    float openAir=smoothstep(0.013,0.099,negative);
    float stage=smoothstep(0.009,0.337,negative);
    // Pivot about the original light on the edge of the negative.
    // The background silhouettes occlude the light in every pass.
    float portrait=1.0-smoothstep(0.719,1.391,aspect);
    vec2 source=mix(pos,vec2(size.y*0.813*fn.x,pos.y),portrait);
    vec2 from=source/size.y+vec2(0.079,0.213);
    float angle=atan(from.x,from.y);
    float smoke=brush(vec2(3.91*angle+0.131*n.y,2.71*from.y+0.313*m.y)*frequency+u_seed.xy);
    float x=angle-0.771+0.479*m.x+0.079*smoke;
    float distanceToSpot=length(from);
    float haze=bell(1.91*x);
    float backlight=bell((st.x-0.833+0.109*m.x)*4.93)*bell((st.y-0.511+0.157*n.x)*4.71);
    float beam=bell(6.49*x)+0.581*bell(13.91*(x-0.19));
    float comb=cos(21.73*interest*x+0.417*n.x);
    float fan=(0.69+0.317*comb)*(0.191+0.811*haze);
    float roll=bell((angle-0.519+0.459*n.y-0.173*smoke)*3.31);
    float scatter=(beam*0.437+fan*0.61+0.219*roll)/(0.79+0.481*distanceToSpot);
    float bounce=bell((st.x+0.339*st.y-0.893+0.381*n.x)*4.13);
    float fill=(0.191+0.229*bounce+0.437*scatter+0.127*backlight)*spread;
    float reflected=(0.301*bounce+0.793*scatter+0.171*backlight)*spread;
    float hazeTint=stage*(0.317+0.771*reflected)+0.331*highlight;
    float tooth=grainField(p,337.1);
    float dry=grainField(p,89.7);
    float stain=clamp(0.043*dry+0.107*tooth,-0.137,0.137);
    vec2 point=p+0.21*(hash22(u_seed.zw)-0.5);
    float cyan=screenInk(point,openAir*(0.13+0.69*fill+stain),pitch,0.197,px);
    float middle=screenInk(point+pitch*vec2(0.31,0.17),hazeTint+stain*openAir,pitch,1.2441976,px);
    float bright=screenInk(point+pitch*vec2(-0.091,0.43),highlight*0.79+reflected*openAir*0.389,pitch,0.7205988,px);
    vec3 dark=gel(u_pal[1]),blue=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 split=dispersed(u_pal[2],-2.693);
    float paper=1.0+0.241*tooth;
    vec3 night=dark*openAir*fill*0.117;
    vec3 colour=night+dark*cyan*0.113+blue*middle*0.167;
    float opposite=0.013+0.447*roll;
    colour=mix(colour,split*(0.171*bright+0.051*cyan),opposite*ink);
    vec3 continuous=mix(dark,blue,stage)*(0.121*openAir+0.167*stage)*(0.151+reflected);
    float center=spot((fn-0.5)*vec2(3.73,4.17));
    colour=mix(continuous,colour,ink*(1.0-0.43*center))*paper;
    float rim=clamp(silver,0.0,1.41)*stage*(1.0-ink)*(0.13+0.87*bright);
    vec3 flare=white*(0.027*rim+0.161*bright*stage*(1.0-0.253*center)+0.139*highlight);
    colour*=0.39+0.61*openAir;
    return lanternExposure(colour,flare,fn,1.109);
  }
`;
