// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// A stack of folded, anodised fins. Track each score line in the
// coordinate system of its own fold. The bent shoulder reflects
// the same moving light as the two planes of the pressed sheet.
export const RELAY = RADIANCE + BOUNDED_LIGHT + glsl`
  float polish(float d,float width,float aa){
    float w=length(vec2(width,aa));
    return width/w*bell(d/w);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float phase=lightPhase();
    float travel=boundedTravel(1.057,1.391);
    float slide=swingAt(u_seed.x,phase,travel);
    float nod=swingAt(u_seed.y,phase,travel);
    float roll=swingAt(u_seed.z+0.937,2.0*phase,travel);
    float key=0.091+1.43*u_p.y;
    float aspect=u_outputRes.x/u_outputRes.y;
    float scale=clamp(pow(aspect/1.777,0.571),0.441,2.193);
    vec2 p=(fn-0.5)*vec2(aspect,1)/scale;
    float px=opticalPixel()/scale;
    float pitch=mix(0.497,0.131,u_complexity);
    float angle=0.431+0.823*u_p.x;
    float rake=(0.129+0.039*roll)*min(1.0,1.777/aspect);
    vec2 view=turn(rake)*p+vec2(0.133*slide,0.049*nod);
    float height=length(vec2(view.y,0.179*pitch));
    float shoulder=view.y/height;
    float bend=angle*height;
    float distance=(view.x-bend)/pitch+fract(u_seed.w);
    float slope=length(vec2(1.0,angle*shoulder));
    float wing=smoothstep(0.139,0.53,length((fn-0.5)*vec2(0.87,1.791)));
    float pixel=px/pitch;
    float index=floor(distance);
    float x=fract(distance);
    float y=view.y*length(vec2(1.0,angle));
    float nearEdge=x/slope;
    float farEdge=(1.0-x)/slope;
    float bevel=0.5-0.5*shoulder;
    vec3 dark=gel(u_pal[1]),dye=gel(u_pal[2]),white=gel(u_pal[3]);
    vec2 cut=hash22(vec2(index+u_seed.w,u_seed.x));
    float local=swingAt(-1.271*index+u_seed.z,phase,travel);
    float follow=swingAt(-0.741*index+u_seed.w,2.0*phase,travel);
    // Each fin hands the brighter part of the moving band to the
    // next fin. Blend complete signals on short, quiet loops.
    float lane=0.23*local+0.79*follow;
    float path=0.93*index-3.79*y+u_seed.w;
    float handoff=mix(bell(2.11*(1.0-cos(path))),
                      bell(2.11*(1.0-cos(path-phase))),min(travel,1.0));
    float cue=0.109+0.571*smoothstep(-0.39,1.03,local+0.319*follow)+0.47*handoff;
    float pulse=0.57*bell(5.73*(y+0.291*lane+0.119*nod))+0.63*handoff;
    float strip=bell(9.71*(y-0.17*local+0.317*follow+0.17*slide));
    float gloss=0.39+0.29*shoulder+0.19*local;
    vec3 lamp=mix(dye,white,smoothstep(0.11,0.99,gloss)*0.697);
    vec3 metal=mix(dark,dye,0.131+0.271*bevel+0.17*cut.x);
    float surface=0.137+0.67*bevel+0.107*lane;
    float box=0.591+0.391*roll+0.183*sin(1.071*index+1.3*y)-0.21*tanh(4.19*view.y);
    float band=x+0.119*view.y-box;
    float sheen=bell(band*3.73);
    float scratch=0.61*grainField(vec2(x*pitch,y*0.043)+cut,257.0)
                 +0.31*grainField(vec2(x*pitch,y*0.11)+cut,123.0);
    // Lay the brush marks lengthwise inside each fin. Distance along
    // the fold is continuous across the bend, even at maximum rake.
    vec2 at=vec2(0.5+0.223*cut.x-0.107-0.267*y,0.079+0.319*cut.y+0.549*x);
    float texel=float(textureSize(u_material,0).y);
    float lod=log2(max(1.0,texel*pixel*0.571*slope));
    float grain=textureLod(u_material,at,lod).r;
    float stock=textureLod(u_material,at,max(5.1,lod)).r;
    float tooth=log2((grain+0.0097)/(stock+0.0097));
    float velvet=0.47+0.37*surface+0.131*local;
    // Two flags reflected in the anodised face flank a long softbox.
    // The radius of the fold catches a narrow return at its crown.
    float crown=bell((shoulder-0.31*nod+0.19)/0.391);
    float flag=bell((band+0.291+0.137*shoulder)/0.107);
    float halo=bell((x+0.237*roll-0.33+0.179*shoulder)/0.113);
    float burnish=bell((band+0.137+0.071*shoulder+0.011*tooth)/0.197);
    float bounce=bell((y+0.291*lane+0.071*cut.x-0.113)/0.383);
    vec3 face=metal*(0.019+0.057*surface+0.169*sheen*velvet)*(1.0-0.77*flag);
    face+=mix(lamp,metal,0.517)*(0.061+0.163*bounce)*burnish;
    float rakeLight=bell((view.x+0.417*view.y-0.671*slide+0.173*roll)/0.267);
    face+=lamp*(0.041*halo+0.139*crown*(0.23+0.79*sheen))*velvet;
    face+=lamp*rakeLight*(0.331*crown+0.163*flag+0.079*halo);
    face*=exp2(clamp(tooth,-1.7,1.7)*(0.379+0.43*burnish+0.217*crown));
    face+=lamp*(0.047+0.027*cut.y)*polish(band-0.13,0.039,pixel);
    face*=exp2(scratch*0.37*(1.0-smoothstep(0.47,1.49,257.0*px*slope)));
    // Small rebates occlude the edges of the diffuser and the
    // foil inset. Keep the slender highlights integrated in previews.
    float fillet=polish(farEdge-0.157,0.017,pixel);
    float notch=polish(farEdge-0.179,0.047,pixel);
    face*=1.0-0.731*notch;
    float joint=smoothstep(0.043-pixel,0.043+pixel,nearEdge)
               *smoothstep(0.043-pixel,0.043+pixel,farEdge);
    // A lightly frosted diffuser spans several neighbouring rails.
    // Integrate the hot lines over its wider central penumbra.
    float penumbra=length(vec2(pixel,0.031*(1.0-wing)));
    float ledge=polish(farEdge-0.123,0.019,penumbra);
    float glint=polish(farEdge-0.137,0.0047,penumbra);
    float rim=polish(farEdge-0.049,0.0041,penumbra);
    float rail=polish(nearEdge-0.051,0.0117,penumbra);
    float stitch=polish(farEdge-0.167,0.0039,penumbra);
    float fold=bell(2.317*(shoulder-0.217+0.293*nod));
    float shine=0.31*sheen+0.391*fold+0.271*pulse;
    float edge=cue*(0.33+2.71*pulse);
    float diff=polish(nearEdge-0.051,0.081,pixel);
    float air=polish(nearEdge-0.051,0.219,pixel);
    vec3 c=dark*0.003+joint*face;
    float accent=strip*(0.37+0.47*cue+0.071*shoulder);
    c+=white*(0.49*shine*rim+0.317*rail*handoff);
    vec3 brass=mix(white,vec3(1.0,0.649,0.331),0.531);
    float edgeKey=0.017+0.137*crown+0.117*sheen+0.73*accent+0.391*rakeLight;
    c+=brass*edgeKey*(0.371*ledge+0.791*glint)*exp2(0.21*tooth);
    c+=white*(0.071+1.17*accent)*stitch;
    c+=mix(dye,white,0.51)*((0.09+0.573*accent)*fillet+0.069*strip*notch);
    c+=lamp*rail*edge+dark*(0.357*diff+0.091*air)*edge;
    c+=lamp*(0.061*fold+0.031*pulse)*sheen*joint;
    c+=lamp*joint*bell((nearEdge-0.059)*23.73)*edge*0.273;
    float fade=smoothstep(0.0,0.031,min(nearEdge,farEdge));
    c=mix(dark*0.003,c,fade)*key;
    c=mix(0.039*dye+0.017*dark,c,0.617+0.383*wing);
    c*=0.377+0.731*wing;
    float ceiling=0.137+(0.319+0.579*wing)*smoothstep(0.093,0.579,rail*edge+0.353*rim*shine+0.81*stitch*accent);
    float level=max(luma709(c),0.28*peak3(c))/ceiling;
    return u_pal[0]*0.23+c*inversesqrt(1.0+level*level);
  }
`;
