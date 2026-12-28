// SPDX-License-Identifier: Apache-2.0
import { LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';
import { LOOM_PROFILE, TEXTILE } from './textile.js';

// The wing stays tied back against its hook. A slow
// draught reaches the loose velvet drop several feet behind them.
// The pile is cut vertically, catching light across each rounded roll.
const TABS = glsl`
  vec2 backcloth(vec2 fn) {
    return (fn-0.5)*gateSpan()/clothScale();
  }
  float widthOfFold(){ return 0.573*u_p.x/(0.823+0.357*u_complexity); }
  float hanging(float x,float y,float t) {
    float travel=lightThrow(1.17,1.49);
    float side=sin(2.37*x+u_seed.y);
    float billow=breath(3.113*x+1.73*y+u_seed.z,t,travel);
    float lag=breath(0.31-3.71*x+2.17*y,2.0*t,travel*0.73);
    float fall=0.531-y;
    float flow=(0.107*billow+0.033*lag)*u_p.y;
    return x+fall*(flow+0.037*side)+0.013*cos(x*9.31+y*3.17);
  }
`;

export const GATHERS = LOOM_PROFILE + LIGHT_THROW + TABS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=(fn-0.5)*warpSpan(clothScale())/clothScale();
    float t=lightPhase();
    float width=widthOfFold();
    float x=hanging(p.x,p.y,t);
    float u=x/width;
    float weight=brush(vec2(1.17*u,0.271*p.y)+u_seed.wz);
    float tail=brush(vec2(2.37*u+0.39*weight,0.491*p.y)+u_seed.xz);
    float phase=TAU*u+0.879*weight+0.179*tail+u_seed.z;
    float roll=cos(phase-0.43*sin(phase));
    float lap=sin(phase*1.37+0.713*p.y+weight);
    float trough=bell(1.913*(0.917+roll));
    float twist=0.217*cos(1.981*phase-1.73*p.y+0.771*lap);
    float fluting=0.091*sin(3.17*phase+u_seed.z)*smoothstep(-0.27,0.61,weight);
    float drape=0.73*roll+0.317*lap-0.23*trough+0.621*weight+twist+fluting;
    return survey(0.5+0.43*tanh(1.073*width*drape),0.57+0.31*weight);
  }
`;

export const THEATRE = TEXTILE + LIGHT_THROW + TABS + glsl`
  const vec2 sheet=vec2(1672,1901);
  float crushed(vec2 st,float px) {
    float w=941.0*px;
    vec2 pos=0.5*vec2(1672,941)+941.0*st;
    pos=vec2(1672,941)-abs(mod(pos,vec2(3344,1882))-vec2(1672,941));
    vec2 q=vec2(pos.x,960.0+max(pos.y,min(73.0,1.917*w)))/sheet;
    float lod=log2(max(1.0,w));
    float grain=textureLod(u_material,q,lod).r;
    float base=textureLod(u_material,vec2(q.x,max(q.y,1019.0/sheet.y)),max(lod,5.13)).r;
    return log2((0.013+grain)/(0.013+base));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=gateSpan().x;
    float px=filmPixel();
    float scale=clothScale();
    vec2 p=backcloth(fn);
    float t=lightPhase();
    float travel=lightThrow(1.217,1.49);
    float pan=breath(0.217,t,travel);
    float tilt=breath(2.137,t,travel);
    float flutter=breath(4.79,t*2.0,travel*0.73);
    vec2 st=vec2(hanging(p.x,p.y,t),-p.y);
    vec2 sampleAt=toLoom(fn,scale);
    float z=altitude(sampleAt);
    vec2 slope=clothSlope(sampleAt,max(1.23*px,0.0017*scale),scale);
    vec3 n=normalize(vec3(-slope,1.0));
    vec3 view=normalize(vec3(-p*0.231,1.0));
    float footprint=max(px/scale,max(length(dFdx(st)),length(dFdy(st))));
    float nap=crushed(st*1.37,1.37*footprint);
    float pile=exp2(nap*(0.197+0.817*u_p.z));
    vec3 shade=gel(u_pal[1]),body=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 silk=mix(shade*shade,mix(shade,body,0.547),0.13+0.741*smoothstep(0.231,0.677,z));
    float facing=max(0.0,dot(n,view));
    float velvet=bell((facing-0.19)*2.731);
    float side=clamp(0.5-0.5*pan,0.0,1.0);
    vec2 lightDir=normalize(vec2(0.891-0.273*tilt,0.217+0.311*pan));
    float lifted=0.69+0.177*tilt;
    float direct=occlusion(sampleAt,z,scale,lightDir,lifted);
    vec3 lamp=normalize(vec3(lightDir,lifted));
    float grazing=max(0.0,dot(n,lamp));
    float skim=velvet*max(0.0,dot(n,normalize(vec3(-lightDir,0.871))));
    float seat=smoothstep(0.411,0.589,z);
    vec2 local=turn(-0.291*tilt)*(p-vec2(0.51*pan,-0.217+0.139*flutter));
    float pool=spot(local*vec2(3.93,2.31));
    float fan=bell((p.x+0.573*pan-0.417*p.y)*2.337);
    float wash=0.257+1.493*pool+0.413*fan;
    float value=0.009+0.037*seat+0.107*direct*grazing;
    vec3 rear=silk*value*wash*pile;
    float edge=(skim*0.173*side+direct*grazing*velvet*0.379)*seat;
    rear+=mix(body,white,0.157)*edge*wash*pile*exp2(0.29*nap)*(0.37+0.913*u_p.z);
    float horizon=smoothstep(-0.441,0.393,p.y);
    float curtain=texture(u_lightField,sampleAt).b;
    float uplight=bell((p.x+0.331*pan-0.131)*4.73)*(1.0-horizon);
    rear+=shade*(0.0041+0.027*pool+0.071*uplight);
    rear+=mix(body,white,0.119)*uplight*(0.107+0.17*curtain)*seat*pile;
    // Stand beside the house-right box. Hold the knot near the
    // right third in portrait. Show the whole tassel even on a
    // panoramic wall, where the backcloth runs beyond the source.
    float height=914.0;
    float span=height*aspect;
    float right=min(1672.0,1283.0+0.237*span);
    vec2 pos=vec2(max(0.0,right-span*(1.0-fn.x)),height*(1.0-fn.y));
    float film=px*height;
    vec2 q=vec2(pos.x,min(941.0-min(71.0,1.57*film),pos.y))/sheet;
    vec3 raw=textureLod(u_material,q,log2(max(1.0,film))).rgb;
    float gold=smoothstep(0.051,0.283,raw.g/max(0.013,raw.r));
    float coverage=smoothstep(0.011,0.039+0.099*gold,raw.r);
    // A cavity in the velvet can be as dark as the empty stage.
    // The cord masks its own lining, including the deepest folds.
    float lining=textureLod(u_material,q-vec2(0.011,0.0),3.97).r;
    coverage=max(coverage,smoothstep(0.007,0.031,lining));
    float backEdge=1257.0+39.0*smoothstep(71.0,237.0,pos.y)-0.139*max(0.0,pos.y-297.0);
    coverage=max(coverage,smoothstep(backEdge,backEdge+97.0,pos.x));
    // The rear drop is set back from the embroidered border. Trace
    // the cast shadow on it, using the wide source's angular spread.
    vec2 shadowUV=q+(vec2(0.027,-0.031)*lightDir)*(1.29-1.031*z);
    float shadeLevel=textureLod(u_material,shadowUV,max(5.97-z,log2(max(film,1.0)))).r;
    float indirect=textureLod(u_material,q,5.37).r;
    float block=smoothstep(0.007,0.233,shadeLevel+0.231*indirect);
    rear*=1.0-0.479*block;
    float fall=bell((p.x-0.77*tilt-0.417*p.y)*2.791);
    float vivid=peak3(body)-min(body.r,min(body.b,body.g));
    // The red channel of the braid is nearly saturated. The finer
    // twists read through the green and blue responses of the metal.
    float tinted=smoothstep(0.03,0.39,vivid);
    float bright=dot(raw,vec3(0.071,0.617,0.312));
    vec3 silver=mix(vec3(1.0),white,0.371)*bright;
    vec3 gilt=mix(1.13*silver,raw*(0.253+1.03*bright),tinted);
    // Use the same dye, pile and floor lighting on both drops.
    // Blending two fixed complementary stops would turn the near
    // velvet grey, even under a saturated gel.
    float roll=smoothstep(0.017,0.217,raw.r);
    vec3 dyeColor=mix(shade*shade,mix(shade,body,0.713),0.119+0.817*roll);
    float graze=smoothstep(0.089,0.593,raw.r);
    vec3 velour=raw.r*(dyeColor+0.137*graze*white);
    velour+=shade*raw.r*0.413*uplight;
    vec3 trim=mix(velour,gilt,gold);
    float pin=bell((p.y-0.171*p.x-0.237*pan+0.199)*4.13);
    trim*=0.269+0.913*fall+0.389*fan+0.661*pin;
    float gleam=gold*(0.371+0.873*pin)*smoothstep(0.173,0.719,bright);
    trim+=white*gleam*0.237;
    vec3 c=mix(rear,trim,coverage);
    return exposure(c,coverage*(0.953*gold*bright+1.137*gleam),fn);
  }
`;
