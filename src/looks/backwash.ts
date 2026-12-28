// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { MOVING_AIR } from './house-lights.js';
import { RADIANCE } from './radiance.js';

const CURRENT = RADIANCE + glsl`
  // The camera is below the breakers, tilted up through the wave train.
  // Preserve the side light and the downward curl on a portrait screen.
  float angleOfView(){ return u_outputRes.x/u_outputRes.y; }
  float focal(){return max(1.0,angleOfView()/2.137);}
  vec2 waterView(vec2 fn) {
    float aspect=angleOfView();
    return (fn-0.5)*vec2(aspect,1.0)/focal()+vec2(0,0.241*(1.0-1.0/focal()));
  }
  vec2 lamp(){
    return vec2(-min(0.449,0.297*angleOfView()),0.519);
  }
  vec3 sight(vec2 p) {
    return normalize(vec3(p.x,0.499+0.867*p.y,0.867-0.499*p.y));
  }
  float dip(){return 0.73+0.83*u_p.x;}
`;

// A column of entrained air descending with the crest. Two counter-rotating
// eddies churn the cloudy head. Finer air streams shear off the inside edge.
export const UNDERTOW_FIELD = CURRENT + MOVING_AIR + glsl`
  vec2 eddy(vec2 p,vec2 centre,float c,float r) {
    vec2 q=p-centre;
    return centre+turn(c*exp(-dot(q,q)/(r*r)))*q;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=waterView(fn);
    float arc=u_p.y;
    float z=0.713+0.517*u_p.z;
    float x=min(0.433,0.301*angleOfView());
    vec2 m=(p-vec2(x,0.219))*z;
    float tide=carry(1.917*m+u_seed.wy,vec2(-0.817,-1.17),0.193);
    vec2 a=eddy(m+vec2(0.069*tide,0.087*tide),vec2(0.021,-0.037),(0.621+0.369*tide)*arc,0.273);
    vec2 b=eddy(a,vec2(0.179,0.093),-0.331*arc,0.161);
    b=eddy(b,vec2(-0.141,0.119),0.379*arc,0.213);
    float shear=carry(b*4.129+u_seed.wz,vec2(-1.137,-1.491),0.731);
    float roll=carry(a*8.431+u_seed.xw+shear*0.617,vec2(-2.319,-2.451),0.213);
    float froth=carry(b*19.71+u_seed.zw+roll*0.713,vec2(-4.019,-4.13),0.531);
    float spray=carry(b*57.71+u_seed.xy+froth*0.971,vec2(-6.29,-5.73),0.891);
    float mass=dot(vec3(shear,roll,froth),vec3(0.217,0.119,0.061))+0.023*spray;
    // A breaker is a wide front with several rising and sinking
    // lobes. Sunlight falls off through the deep part of the roller.
    float roller=0.047+0.083*sin(10.917*m.x+2.49*shear+0.619*roll);
    float shoulder=0.193+0.217*smoothstep(0.0,0.53,a.x);
    float contour=b.y+roller+mass-0.69*abs(min(0.0,b.x))-0.217*b.x*b.x;
    contour=min(contour,shoulder+mass+0.637*b.y+0.371*b.x);
    float surge=0.193*brush(m*vec2(19.1,21.7)+u_seed.xy+vec2(roll,froth));
    float curl=m.y+0.043*sin(m.x*9.71+1.637*roll)-0.191*shear+surge;
    contour+=0.037*spray+0.037*roll+0.053*froth;
    contour=mix(contour,curl,0.193);
    float drift=carry(m*vec2(12.93,17.71)+u_seed.wy+0.63*tide,vec2(-3.87,-3.731),0.991);
    float d=clamp(0.643+4.671*contour,0.0,1.0)*(0.749+0.411*roll+0.287*froth+0.157*spray);
    float cloud=smoothstep(-0.177,0.107,contour)*max(0.0,d);
    float head=0.411*bell((m.x-0.169)*2.417)+0.061*roll;
    float shell=curl+0.137*drift+0.231*froth+0.051*spray;
    float foam=smoothstep(-0.339,0.177,shell)*head;
    cloud+=foam*(1.0-cloud)+smoothstep(-0.149,0.119,contour)*0.131*drift;
    // Integrate skylight along shafts converging at the sun. Dense
    // water on the far side softens small caustics first.
    vec2 beam=p-lamp();
    float angle=atan(beam.x,0.207-beam.y);
    vec2 lens=vec2(angle,length(beam));
    float broad=carry(lens*vec2(3.971,0.671)+u_seed.xz,vec2(1.71,-0.319),0.419);
    float rays=carry(lens*vec2(13.713,1.117)+u_seed.yx+0.37*broad,vec2(3.741,0.917),0.071);
    float veil=0.5+0.237*broad+0.143*rays;
    float bubbles=max(0.0,cloud);
    float density=bubbles*inversesqrt(1.0+bubbles*bubbles);
    float detail=0.209*froth+0.29*spray+0.239*drift+0.153*roll;
    return vec3(density,0.5+0.5*tanh(2.413*detail),clamp(veil,0.0,1.0));
  }
`;

export const UNDERTOW = CURRENT + glsl`
  // Short waves carry more slope than displacement. Evaluate them on
  // the displaced swell, with a separate direction and dispersion per
  // octave. The projected pixel increases rapidly near grazing incidence.
  vec2 waveSlope(vec2 sea,float footprint){
    float rate=0.0371*u_loopSec*u_speed;
    vec2 axis=vec2(0.837,0.547);
    float k=5.717*u_p.z;
    float energy=0.071+0.043*u_p.y;
    vec2 slope=vec2(0);
    vec2 offset=vec2(0);
    float start=u_seed.w;
    for(int i=0;i<18;i++){
      vec2 v=normalize(axis+vec2(0.337,0.67));
      float phase=dot(sea+offset,v)*k+start;
      float frequency=rate*sqrt(k);
      // A short loop can close on a small orbital displacement
      // instead of advancing every wavelength a full cycle.
      float turns=floor(frequency+0.5);
      float shift=2.0*(frequency-turns)*sin(0.5*u_theta)*cos(start+0.5*u_theta);
      float t=phase-(u_theta*turns+shift);
      float s=sin(t),c=cos(t);
      float resolved=1.0-smoothstep(0.673,1.919,k*footprint);
      float a=energy*resolved;
      slope+=v*(a*c*(1.0+0.417*s));
      offset+=v*(a*0.917*s/k);
      axis=turn(2.39996)*axis;
      energy*=0.917;
      k*=1.367;
      start+=u_seed.x+1.917*float(i);
    }
    return slope;
  }
  // Thin, bright edges and a source reflection on larger bubbles.
  vec2 bubbleCell(vec2 q,vec2 tag,float px) {
    vec2 h=hash22(tag+u_seed.xy);
    vec2 k=hash22(tag.yx+u_seed.zw);
    float radius=0.016+0.076*k.x*k.x*k.x;
    float blur=(0.017+0.031*h.x)*smoothstep(0.773,0.96,k.y);
    float aa=min(0.147,length(vec2(0.937*px,0.0031+blur)));
    vec2 d=q-(0.473-1.51*(radius+aa))*(2.0*h-1.0);
    float r=length(d);
    float voidArea=radius*radius;
    float disk=1.0-smoothstep(radius-aa,radius+aa,r);
    float rim=bell((r-0.817*radius)/(0.131*radius+aa));
    float glint=spot((d-vec2(-0.37,0.327)*radius)/(0.279*radius+aa));
    float area=voidArea/(voidArea+0.671*aa*aa);
    float roundOff=1.0-smoothstep(1.0,1.51,r/(radius+aa));
    return vec2(area*roundOff*(0.027*disk+0.397*rim+1.781*glint),smoothstep(0.067,0.831,k.y));
  }
  float bubbles(vec2 p,float scale,float id,float px){
    float t=TAU*drift();
    float seconds=u_loopSec*u_speed;
    float phase=4.17*p.y+u_seed.z+id;
    float current=sin(phase)+min(1.0,seconds/11.0)*(sin(phase+t)-sin(phase));
    float x=(p.x+0.119*p.y+0.017*current)*scale+id;
    vec2 lane=hash22(vec2(floor(x),id)+u_seed.xw);
    float steps=scale*(0.041+0.051*lane.x)*seconds;
    // Birth at the wave front, loss into the distance. Stagger the
    // lifetimes so a swath of bubbles never fades on the same frame.
    // A lane resets only when its light and its slope are both zero.
    float age=fract(u_phase+lane.y);
    float fade=smoothstep(0.0,0.147,min(age,1.0-age));
    float row=scale*p.y-(age-lane.y)*steps+19.73*lane.x;
    vec2 cell=vec2(floor(x),floor(row));
    vec2 point=fract(vec2(x,row))-0.5;
    float aa=px*scale;
    vec2 light=bubbleCell(point,cell+vec2(id,u_seed.w),aa);
    return light.x*light.y*fade*(1.0-smoothstep(0.107,0.351,aa));
  }
  // The whitecap is on the surface, seen through the same waves as
  // the sun. Mip filtering opens out along the receding water plane.
  vec2 whitecap(vec2 water,vec2 slope,float height,float footprint) {
    float span=u_loopSec*u_speed/(21.0*max(1.0,u_wind));
    float lift=span*inversesqrt(1.0+span*span);
    // The orbit is identically zero at the cover frame. Subtracting
    // two sines after adding the bias can retain a compiler residual.
    vec2 swell=lift*turn(-0.63)*orbit(TAU*drift());
    vec2 sea=water+0.117*swell+0.029*slope;
    vec2 q=(sea/height-vec2(0.091,1.183))*vec2(-0.277,0.496)+0.5;
    vec2 rim=smoothstep(vec2(0.127,0.043),vec2(0.497),abs(q-0.5));
    float band=(1.0-rim.x)*(1.0-rim.y);
    float lod=log2(length(vec2(1.51,521.0*footprint/height)));
    float foam=luma709(textureLod(u_material,q,lod).rgb);
    float cloud=luma709(textureLod(u_material,q,lod+3.21).rgb);
    return band*vec2(foam,cloud);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=waterView(fn);
    float px=opticalPixel()/focal();
    vec3 mist=texture(u_lightField,fn).rgb;
    vec3 ray=sight(p);
    float height=dip();
    float path=height/max(0.091,ray.y);
    vec2 water=ray.xz*path;
    vec2 slope=waveSlope(water,px*path*path/height);
    vec3 n=normalize(vec3(-slope.x,1,-slope.y));
    // The angular footprint widens through the critical angle. Average
    // the sky and the reflection of the depths over a cone of facets.
    float facing=dot(n,ray);
    const float eta=1.333;
    float limit=sqrt(1.0-1.0/(eta*eta));
    float rough=0.083+0.107*smoothstep(0.0,0.031,px*path*path);
    float window=smoothstep(limit-rough,limit+rough,facing);
    vec3 tangent=ray-facing*n;
    float critical=1.0-dot(tangent,tangent)*eta*eta;
    float skyCos=sqrt(0.5*(critical+length(vec2(critical,rough*1.37))));
    vec3 sky=normalize(eta*tangent+skyCos*n);
    vec3 sun=refract(sight(lamp()),vec3(0,-1,0),eta);
    float scattering=length(lamp()-p);
    float gleam=max(0.0,1.0-dot(sky,sun));
    float sunbeam=exp(-4.1*scattering*height);
    float beams=exp2(5.217*(mist.b-0.5));
    vec3 sapphire=gel(u_pal[1]),teal=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 base=u_pal[0]+sapphire*(0.003+0.017*fn.y);
    vec3 open=mix(teal,vec3(0.001,0.823,0.883),0.721);
    vec3 blue=mix(sapphire,vec3(0.001,0.071,0.229),0.761);
    vec3 deep=exp(-path*vec3(1.397,0.537,0.311));
    vec3 c=base+blue*exp(-0.717*scattering)*0.091;
    c+=open*(0.189*sunbeam+0.081*exp(-1.87*scattering))*beams;
    float glare=1.183*bell(6.497*scattering);
    vec3 bloom=mix(open,white,0.391);
    c+=bloom*glare*(0.437+0.371*beams);
    float reflected=0.79-0.73*smoothstep(-0.83,0.16,reflect(ray,n).y);
    // Water-to-air Fresnel response. Integrate the transmission at
    // the critical angle over the small, unresolved ripples.
    float incident=max(facing,0.001);
    vec2 ca=vec2(eta*incident,incident),cb=vec2(skyCos,eta*skyCos);
    vec2 reflection=(ca-cb)/(ca+cb);
    float transmitted=1.0-0.5*dot(reflection,reflection);
    vec3 surface=white*(13.71*exp(-311.0*gleam)+0.631*exp(-23.37*gleam));
    float dome=0.47+0.53*sky.y;
    surface+=open*(0.043+0.213*dome*dome+0.419*sunbeam);
    vec3 inner=mix(blue,open,0.691*sunbeam)*(0.179*reflected+0.129*beams);
    vec2 cap=whitecap(water,slope,height,px*path*path/height);
    float wet=(0.217*cap.y+0.911*cap.x)*smoothstep(0.41,0.921,ray.y);
    // Scattering in the entrained air intercepts the direct beam.
    surface*=exp(-1.579*wet);
    vec3 silver=mix(open,white,0.33+0.49*window);
    c+=deep*mix(inner,surface,window*transmitted);
    c+=silver*deep*wet*(0.093+1.137*window+2.13*sunbeam)*(0.713+0.411*beams);
    // A short optical path sees individual bubbles along the lip.
    // Backlight at the sunward edge softens to blue deeper in the curl.
    vec2 dp=vec2(0.009,-0.013)*focal()/vec2(angleOfView(),1.0);
    float occlusion=0.43*texture(u_lightField,fn-dp).x
                   +0.329*texture(u_lightField,fn-3.73*dp).x
                   +0.241*texture(u_lightField,fn-9.17*dp).x;
    float wall=smoothstep(0.067,0.737,mist.x);
    float rim=clamp(0.319+mist.x-occlusion,0.0,1.0);
    vec3 froth=mix(open,white,0.013+0.37*rim*rim);
    float gather=smoothstep(0.061,0.47,mist.x-occlusion);
    froth=mix(mix(froth,blue,0.263*occlusion),white,0.119*gather);
    float air=mist.x*(0.657+0.891*mist.g);
    float foam=air*exp(-0.583*scattering-0.211*height);
    float inScatter=exp2((mist.y-0.5)*2.973-2.53*occlusion+1.371*rim+0.71*(cap.x-cap.y));
    c=mix(c,froth*inScatter,1.0-exp(-1.373*foam));
    float spray=bubbles(p,19.71,13.1,px)+0.831*bubbles(p,61.31,9.37,px);
    // Fine inclusions are swept down in the roller while free
    // bubbles rise. The two populations cross along the decaying lip.
    vec2 lip=p-vec2(min(0.433,0.301*angleOfView()),0.219);
    vec2 caught=turn(0.379+0.79*u_p.y*spot(lip*3.179))*lip;
    float tiny=bubbles(caught*vec2(1,-1),117.3,43.17,px);
    c+=mix(white,open,0.397)*(spray*(0.009+0.371*wall+0.079*sunbeam)+0.691*tiny*wall);
    float roof=smoothstep(0.181,0.537,fn.y-0.5);
    float ceiling=0.129+1.51*roof*roof+0.137*spray+0.157*tiny*wall+0.097*gather*rim;
    float level=max(luma709(c),0.289*peak3(c));
    return c*inversesqrt(1.0+level*level/(ceiling*ceiling));
  }
`;
