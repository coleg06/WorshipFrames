// SPDX-License-Identifier: Apache-2.0
import { MODEL, SURVEY } from './relief.js';
import { glsl } from './shared.js';

// A survey from above. The larger passes trace the watershed,
// branching into scree and crags as the sample spacing allows.
export const DIVIDE = SURVEY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=turn(-0.53+0.391*sin(u_seed.w))*mapPoint(fn);
    vec2 s=p+u_seed.xy;
    vec2 spur=vec2(brush(1.31*s),brush(1.171*s+0.29*u_seed.zw));
    vec2 basin=p+0.117*spur;
    float river=basin.y+0.139*sin(3.791*basin.x-0.387)+0.097*spur.y;
    float shelf=length(vec2(river,0.023));
    float fold=brush(0.839*s+0.137*spur);
    float crag=brush(2.39*s-0.213*spur);
    float bend=1.17+0.271*fold;
    // The divide is narrow on the sunward bank. Beyond it a less
    // severe chain of foothills continues into the wings.
    float fissure=brush(7.31*s+0.319*spur)+0.47*brush(13.19*s-0.37*crag);
    float toe=exp2(-3.77*length(vec2(shelf-bend+0.031*fissure,0.037)));
    float crest=max(0.079,0.417+0.157*spur.x+0.097*crag+0.019*fissure);
    // Round the watershed where the near and far slopes meet. A
    // simple minimum folds the rock along a perfectly smooth spline.
    float nearSlope=shelf/crest;
    float farSlope=exp2(-4.319*(shelf-crest));
    float diff=max(0.0,0.169-abs(nearSlope-farSlope));
    float rise=min(nearSlope,farSlope)-diff*diff*(0.25/0.169);
    float h=0.093+0.577*rise+0.109*spur.x-0.071*spur.y+0.173*fold;
    h+=smoothstep(0.337,0.891,shelf)*(0.53*toe+0.079+0.153*crag);
    vec2 q=vec2(2.519,1.997)*basin+u_seed.zw;
    float scale=0.279;
    float sharp=1.0;
    float detail=2.193*mapScale()*opticalPixel();
    float stone=0.0;
    float folds=0.0;
    for(int i=0;i<9;i++){
      float x=brush(q+vec2(-0.083*stone,0.21*folds));
      float breaking=sqrt(x*x+0.0017)-0.039;
      float resolution=1.0-smoothstep(0.27,0.73,detail);
      float face=0.293-breaking;
      h+=scale*resolution*face*sharp*smoothstep(0.01,0.42,h);
      folds+=resolution*x*scale;
      sharp=mix(0.379,1.117,smoothstep(-0.579,0.117,face));
      // Wind and weather soften the smallest rock faces.
      scale*=(0.461+0.083*u_complexity)*(1.0-0.17*smoothstep(3.0,7.0,float(i)));
      detail*=2.071;
      q=turn(0.747)*q*2.071+vec2(0.093*x,-0.091*stone)+vec2(2.173,3.41);
      stone=x;
    }
    h=0.147+(h-0.147)*smoothstep(0.153,0.317,h);
    return survey(h,clamp(0.5+0.717*folds,0.0,1.0));
  }
`;

export const HILLSHADE = MODEL + glsl`
  float contour(float level,float stroke,float dx) {
    float d=abs(fract(level+0.5)-0.5);
    float width=length(vec2(stroke,dx));
    float print=bell(d/max(0.001,width))*stroke/max(0.001,width);
    return print*(1.0-smoothstep(0.183,0.479,width));
  }
  // Rays from the face to a low sun. A wider disc and the haze
  // between peaks soften the shadow of a more distant summit.
  float horizon(vec2 fn,vec2 dir,float h,float lift,float relief,float px){
    float visible=1.0;
    float d=1.319*px;
    for(int i=0;i<15;i++){
      float raised=altitude(fn+dir*d)-h;
      float slope=raised*relief/d;
      float penumbra=0.107+0.713*d+0.277*px/d;
      float clear=smoothstep(-penumbra,penumbra,lift-slope);
      visible=min(visible,mix(clear,1.0,smoothstep(0.17,0.47,d)));
      d=d*1.418+0.0013;
    }
    return visible;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float h=altitude(fn);
    float px=opticalPixel();
    float phase=lightPhase();
    float sweep=passLight(phase,1.13,0.317);
    float altitudeAngle=passLight(phase,1.113,2.071);
    float drifting=passLight(2.0*phase,0.979,4.913);
    vec2 lamp=turn(0.919*sweep-0.37)*vec2(-0.917,0.397);
    float rise=0.417+0.137*altitudeAngle;
    vec3 ray=normalize(vec3(lamp,rise));
    float relief=0.337*u_p.w;
    vec2 slope=slopeAt(fn,1.213*px);
    vec2 shoulder=slopeAt(fn,0.009+px);
    vec3 normal=normalize(vec3(-relief*(0.741*slope+0.259*shoulder),1));
    vec2 toSun=lamp*vec2(u_resolution.y/u_resolution.x,1.0);
    float direct=horizon(fn,toSun,h,rise,relief,px);
    float sky=clamp(0.497+0.437*normal.z+0.13*normal.y,0.17,1.0);
    float aspect=dot(ray,normal);
    float day=max(0.0,aspect)*(0.131+0.869*direct);
    float grit=paperNoise(p);
    float cliff=texture(u_lightField,fn).b;
    float levels=u_p.y*(0.83+0.617*u_complexity);
    float v=h*levels;
    float snow=smoothstep(0.493,0.769,h+0.031*grit+0.063*normal.z);
    vec3 low=gel(u_pal[1]),rock=gel(u_pal[2]),light=gel(u_pal[3]);
    vec3 talus=mix(low,rock,smoothstep(0.093,0.631,h));
    talus=mix(talus,light,0.731*snow);
    talus*=exp2(0.153*grit+0.159+0.461*(cliff-0.5))*smoothstep(0.11,0.391,h);
    float wash=bell((p.x-0.643*p.y+0.417*drifting)*2.73);
    vec3 fill=(0.039+0.021*wash)*low*sky;
    vec3 sun=day*(0.19+0.271*h)*mix(0.457+0.543*light,vec3(1),snow);
    vec3 c=talus*(fill+sun)+0.013*low*sky;
    float valley=1.0-smoothstep(0.079,0.471,h);
    float mist=0.29+0.79*bell((p.y+0.47*p.x+0.279*sweep)*5.13);
    float stratus=smoothstep(-0.57,0.71,billow(vec2(2.73,7.31)*p+vec2(0.61*sweep,0.311*drifting)));
    c+=valley*mix(low,rock,0.169+0.177*stratus)*(0.0067+(0.009+0.019*stratus)*mist);
    float ridge=levels*max(0.193,length(slope));
    float dx=0.917*px*ridge;
    float width=u_p.z*0.00023*ridge;
    float ink=contour(v,width,dx);
    float indexLine=contour(v/3.0,0.633*width,dx/3.0);
    float glint=bell((p.y-0.339*p.x-0.183*drifting)*6.179);
    float thread=ink*(0.037+0.079*glint)+indexLine*(0.117+0.419*wash);
    float aboveWater=smoothstep(0.159,0.19,h);
    thread*=aboveWater;
    c*=1.0-0.413*ink*aboveWater;
    c+=thread*light*(0.373+0.627*direct);
    return printRelief(c,min(1.0,thread+0.29*day*snow),fn);
  }
`;
