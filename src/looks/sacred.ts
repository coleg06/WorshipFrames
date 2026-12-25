// SPDX-License-Identifier: Apache-2.0
import { RADIANCE } from './radiance.js';
import { LENS } from './lens.js';
import { glsl } from './shared.js';

const SACRED = LENS + glsl`
  vec3 sanctuaryPrint(vec3 c,vec2 fn){
    // Let the sun, metal edges and candle flames keep a small core above
    // diffuse white while broad banks of colour roll off gradually.
    float falloff=diffuseKey(fn);
    float margin=smoothstep(0.23,0.46,abs(fn.y-0.5));
    float knee=0.107+0.33*margin;
    float y=luma709(c)*falloff/knee;
    return falloff*c*(1.0+0.143*y)/sqrt(1.0+y*y);
  }
  float timber(vec2 q){
    vec2 a=abs(q)-vec2(0.036,0.57);
    vec2 b=abs(q-vec2(0,0.237))-vec2(0.322,0.035);
    return min(max(a.x,a.y),max(b.x,b.y));
  }
`;

// Keep fine wood texture and the hill silhouettes at the output resolution.
// Only the slow, broad sky density is sampled at half resolution.
export const STORM_LIGHT = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 v=p*vec2(1.91,4.37)+u_seed.xy;
    float storm=stream(v+0.67*brush(1.67*v),vec2(1.93,-0.26)*u_p.y,drift());
    float veil=stream(v*vec2(2.4,2.11)+storm,vec2(-2.17,0.64),drift()+0.23);
    return clamp(vec3(0.5+0.25*storm,0.5+0.25*veil,0.0),0.0,1.0);
  }
`;

export const GOOD_FRIDAY = SACRED + glsl`
  float foothill(vec2 q){
    mat2 stepBy=mat2(1.63,1.275,-1.275,1.63);
    vec2 second=stepBy*q+vec2(9.1,5.7);
    return 0.62*brush(q)+0.33*brush(second)+0.18*brush(stepBy*second+vec2(9.1,5.7));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float fit=mix(0.65,1.0,smoothstep(0.55,1.37,aspect));
    float scale=(0.263+0.224*u_p.x)*fit;
    vec2 center=vec2(0.244*aspect,-0.238+0.52*scale);
    vec2 camera=0.016*u_p.y*orbit(t);
    vec2 q=(p-center-camera)/scale;
    float aa=0.75/(u_resolution.y*scale);
    vec2 sun=p-center-vec2(-0.071*fit,0.192*scale)-0.023*orbit(t+u_seed.y);
    float sunlit=exp(-2.61*length(sun));
    vec2 weather=(texture(u_lightField,fn).rg-0.5)*4.0;
    float storm=weather.r;
    float veil=weather.g;
    vec3 plum=gel(u_pal[1]),bronze=gel(u_pal[2]),gold=gel(u_pal[3]);
    float air=exp2(1.93*storm+0.72*veil);
    vec3 c=u_pal[0]+plum*(0.016+0.036*air)*u_p.z;
    c+=bronze*(0.041+0.18*air)*sunlit*u_p.z;
    float azimuth=atan(sun.x,max(0.003,sun.y));
    float ray=brush(vec2(4.13*azimuth,u_seed.w)+0.31*orbit(t));
    ray+=0.44*brush(vec2(13.4*azimuth,u_seed.z)-0.41*orbit(t));
    c+=gold*sunlit*(0.056+0.169*max(0.0,0.42+ray)*smoothstep(-0.01,0.17,sun.y)*exp2(0.91*veil))*u_p.w;
    c+=gold*(0.51*exp(-13.7*length(sun))+3.47*spot(sun*57.0))*u_p.w;
    // The side of the timber faces the low key. A shallow bevel,
    // occlusion and scattered rim light keep the silhouette legible.
    q.x+=0.012*q.y;
    float d=timber(q);
    float side=timber(q+vec2(0.019,0.011));
    float sideFace=1.0-smoothstep(-aa,aa,side);
    float backLight=smoothstep(-0.021,0.022,side-d);
    c=mix(c,bronze*0.009+gold*0.072*sunlit,sideFace);
    float wood=brush(q*vec2(82.3,3.4)+u_seed.wx);
    float grain=0.0022*wood+0.0013*brush(q*83.7+u_seed.zy);
    float edge=bell((d+0.4*aa+grain)/(0.002+aa));
    float back=smoothstep(0.0,0.026,-d);
    vec3 oak=u_pal[0]*0.48+plum*(0.009+0.006*wood);
    oak+=bronze*0.012*(1.0-back)+gold*0.027*bell((q.x+0.032)*185.0);
    float light=exp(-7.66*length(sun));
    c=mix(c,oak,1.0-smoothstep(-aa,aa,d+grain));
    c+=gold*u_p.w*light*(0.41*edge+0.053*exp(-11.3*abs(d)));
    c+=gold*u_p.w*sunlit*backLight*0.086*bell((d-0.019)*13.2);
    c+=bronze*0.035*backLight*bell((d+0.008)*104.0);
    // More distant hills receive light from the clearing behind the cross.
    if(p.y<0.059)for(int i=0;i<5;i++){
      float k=float(i);
      float x=p.x-camera.x*k*0.25;
      float n=foothill(vec2(x*3.65+u_seed.w,k*3.16+u_seed.y));
      float y=-0.21-0.059*k+0.073*n;
      y+=0.093*bell(3.6*(x+0.67+0.23*sin(k)));
      if(i==3)y=-0.334+0.112*bell(4.72*(x-center.x))+0.033*n;
      if(i==4)y+=0.088*sin(4.5*x);
      float fade=exp(-k*0.93);
      float fog=bell((p.y-y+0.024+veil*0.071)*17.0);
      float relief=foothill(vec2(x*16.1+5.4*(y-p.y),p.y*3.6)+6.8*k);
      float rim=bell((p.y-y)*27.4);
      vec3 hill=u_pal[0]+plum*(0.008+0.043*fade);
      hill+=bronze*0.063*fade+gold*(0.16*fade+0.063*rim)*sunlit;
      hill*=exp2(0.74*relief+0.51*veil);
      hill+=gold*(0.051*fade+0.018)*fog*sunlit;
      float coverage=1.0-smoothstep(-0.002,0.003,p.y-y);
      if(i<3)coverage*=smoothstep(-aa,aa,d);
      c=mix(c,hill,coverage);
    }
    c+=gold*spot(sun*46.0)*1.56*smoothstep(-aa,aa,d)*u_p.w;
    c+=stars(p-camera*2.4,15.3,2.71,t,0.46*u_complexity,0.33,gold)*sunlit;
    return sanctuaryPrint(c,fn);
  }
`;

// A foot, stem and bowl turned on a common axis. Compute the visible front
// of the bowl analytically, then shade both parts in one reflected room.
const TURNED_CUP = SACRED + glsl`
  // A raised bead and its derivative in the lathe profile.
  vec2 moulding(float h,float center,float span,float depth){
    float x=(h-center)/span;
    return depth*bell(x)*vec2(1.0,-2.0*x/span);
  }
  float goldLine(float d,float w,float aa){
    float r=sqrt(w*w+aa*aa);
    return bell(d/r)*w/r;
  }
  vec3 goldRoom(vec3 normal,float tilt,float t,float polish,float aa){
    vec3 view=normalize(vec3(0,tilt,1));
    vec3 ray=reflect(-view,normal);
    float edge=1.0-clamp(dot(normal,view),0.0,1.0);
    // Tall windows split by mullions. Near the foot the image of the
    // table replaces the windows as the curve turns underneath the bowl.
    float lift=ray.y;
    float yaw=atan(ray.x,ray.z+0.00001)+0.081*sin(t+u_seed.x);
    float longitude=yaw+0.136*lift;
    float blur=0.024+0.11/(polish+0.41)+2.7*aa;
    float horizon=smoothstep(-0.74,-0.47,lift+0.052*cos(yaw*2.0));
    float strip=bell((longitude+1.07)/(blur+0.31));
    float rail=1.0-0.83*bell((longitude+0.96)/(blur*0.53));
    float sash=1.0-0.87*bell((lift+0.127+0.017*yaw)/(0.019+aa));
    float light=strip*rail*sash*horizon;
    light+=0.64*horizon*bell((longitude-1.85)/(blur+0.054));
    float pin=bell((longitude+1.44)/(blur*0.41))+
              0.71*bell((longitude-0.92)/(blur*0.39));
    float floorLight=bell((lift+0.67+0.08*sin(yaw*2.0))/(0.089+aa));
    float bounce=bell((longitude-1.47)/0.54)+0.77*bell((longitude+1.28)/0.65);
    vec3 drape=gel(u_pal[1]),bronze=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 brass=mix(bronze,gold,0.53);
    vec3 gleam=mix(gold,vec3(peak3(gold)),0.62);
    vec3 c=bronze*(0.009+0.043*bounce+0.027*edge);
    c+=drape*(0.016+0.055*horizon)*bell((yaw-0.61)*3.87);
    c+=brass*(0.047+0.103*polish)*floorLight*(0.43+0.74*bounce);
    c+=brass*(0.081*light+0.058*bounce+0.034*bell(2.1*lift));
    c+=gold*polish*(0.56*light+0.35*pin*(0.19+0.81*horizon)+0.38*edge*edge*edge);
    c+=gleam*polish*light*(0.17+1.37*bell((longitude+1.24)/(blur*0.87)));
    float table=bell((lift+0.87+0.11*ray.x)/(0.061+aa));
    c+=gold*polish*table*(0.072+0.24*bell((ray.x+0.44)*7.0));
    return c;
  }
  vec3 turnedCup(vec3 c,vec2 q,float t,float aa,float width,float tilt,
                 float gap,float polish,bool rings){
    vec3 amber=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec3 glint=mix(gold,vec3(peak3(gold)),0.49);
    float x=q.x,y=q.y;
    float foot=0.248+0.21*(width-0.31);
    if(abs(x)>max(foot,width)+0.03+aa||y< -0.12-aa||y>1.15+aa)return c;
    // Spun foot, reeded collars and rounded knop. Their different slopes
    // break up the reflected beams even on a very narrow stem.
    if(y<0.55&&abs(x)<foot+0.015+aa){
      float z0=sqrt(max(0.0,foot*foot-x*x));
      float front=y+tilt*z0,stepY=0.039+0.069*gap;
      float plateY=(y-stepY)/tilt;
      float plate=length(vec2(x,plateY));
      float base=min((plate-foot)*tilt,max(abs(x)-foot,max(-front,front-stepY)));
      float slope=0.59*cos(front*TAU/stepY);
      vec3 plateN=normalize(vec3(x/foot,slope,z0/foot));
      if(front>stepY){
        float roll=0.43+0.24*sin(plate*88.0);
        plateN=normalize(vec3(roll*x/foot,1.0,-roll*plateY/foot));
      }
      float h=y+tilt*z0*(1.0-smoothstep(0.013,0.159,y))*0.56;
      float shelf=stepY+0.008;
      float rise=max(0.0,h-shelf);
      vec2 profile=vec2(0.026,0.0)+(foot-0.07)*exp(-rise*30.0)*vec2(1,-30);
      profile+=moulding(h,0.215-gap*0.24,0.012,0.021);
      profile+=moulding(h,0.338,0.010,0.02);
      profile+=moulding(h,0.44,0.018,0.046);
      profile+=moulding(h,0.477,0.019,0.072);
      float v=(h-0.266)/0.065;
      float bulb=sqrt(max(0.0001,1.0-v*v));
      if(0.074*bulb>profile.x)profile=vec2(0.074*bulb,-1.138*v/bulb);
      profile+=moulding(h,0.266,0.006,0.005);
      float axis=clamp(x/profile.x,-1.0,1.0);
      float z=sqrt(max(0.0,1.0-axis*axis));
      vec3 n=normalize(vec3(axis,-profile.y,z));
      float side=(abs(x)-profile.x)*inversesqrt(1.0+profile.y*profile.y);
      float d=max(side,max(shelf-h,h-0.53));
      float distance=min(base,d);
      if(distance<aa){
        float join=1.0-smoothstep(-aa,aa,d);
        vec3 metal=goldRoom(normalize(mix(plateN,n,join)),tilt,t,polish,aa);
        float lip=goldLine(front-0.009,0.005,aa)+goldLine(front-stepY,0.006,aa);
        lip+=goldLine((plate-0.209)*tilt,0.003,aa);
        metal+=gold*polish*lip*(1.0-join)*(0.074+0.37*bell((x+0.103)*21.0));
        metal*=0.36+0.64*smoothstep(0.0,0.019,front);
        c=mix(c,metal,1.0-smoothstep(-aa,aa,distance));
      }
    }
    if(y<0.427)return c;
    // Project an ellipsoid along a slightly elevated viewing direction.
    // Solving for the visible root keeps lips and chased bands concentric.
    float rise=rings?0.512:0.527,center=0.987;
    float b=width*width/(rise*rise);
    float u=y-center;
    float A=1.0+b*tilt*tilt;
    float B=u*b*tilt;
    float C=x*x+b*u*u-width*width;
    float disc=B*B-A*C;
    float depth=(sqrt(max(0.0,disc))-B)/A;
    float h=y+tilt*depth;
    float outer=-disc/(2.0*A*width);
    float silhouette=max(outer,y-1.0);
    bool nearRim=y>=1.0-tilt*width-5.0*(aa+0.0069);
    if(outer>aa&&!nearRim)return c;
    float a=atan(x,max(0.001,depth));
    vec3 n=normalize(vec3(x,(h-center)*b,depth));
    float antialias=1.0-smoothstep(0.06,0.33,aa*5.3/width);
    float lower=smoothstep(0.483,0.546,h)*(1.0-smoothstep(0.687,0.771,h));
    float folds=(rings?32.0:21.0)*a+0.36*sin(h*13.2);
    n.xz=turn(0.097*sin(folds)*lower*antialias)*n.xz;
    float sweep=rings?0.703:0.671+0.031*cos(folds*0.5);
    vec2 wire=moulding(h,0.966,0.006,0.0027);
    wire+=moulding(h,0.952,0.005,0.0017);
    wire+=moulding(h,0.907,0.007,0.0032);
    wire+=moulding(h,0.799,0.009,0.0031);
    wire+=moulding(h,sweep,0.012,0.0027);
    if(rings)wire+=moulding(h,0.656,0.008,0.0027);
    n.y-=wire.y*antialias;
    vec3 metal=goldRoom(normalize(n),tilt,t,polish,aa);
    // Small hammered facets and a narrow braid chased around the rim.
    float band=smoothstep(0.805,0.817,h)*(1.0-smoothstep(0.889,0.902,h));
    float weave=0.85+(rings?0.017:0.026)*cos((rings?37.0:19.0)*a);
    float ornament=goldLine(h-weave,0.0043,aa)+0.61*goldLine(h-1.70+weave,0.0036,aa);
    float chasing=goldLine(h-0.956,0.0039,aa)+goldLine(h-0.895,0.0048,aa);
    chasing+=goldLine(h-0.793,0.0048,aa)+goldLine(h-sweep,0.0042,aa);
    metal*=1.0-0.42*band;
    metal+=gold*polish*(0.17*chasing+0.091*ornament*antialias);
    metal*=1.0+0.14*grainField(q,204.0)+0.053*brush(q*vec2(14.3,119.7));
    c=mix(c,metal,1.0-smoothstep(-aa,aa,silhouette));
    // An elliptical opening with a dark well and a polished rolled lip.
    if(!nearRim)return c;
    vec2 well=vec2(x,(y-1.0)/tilt)/width;
    float r=length(well);
    float edge=(r-1.0)*width*max(0.001,r)/max(0.001,length(vec2(well.x,well.y/tilt)));
    float a1=bell((well.x+0.556+0.052*sin(t))*10.0);
    float a2=bell((well.x-0.72)*7.0);
    vec3 inside=u_pal[0]*0.5+amber*(0.014+0.085*r*r);
    inside+=gold*(0.044+0.51*a1+0.21*a2)*smoothstep(0.47,0.94,r);
    float wine=length(well-vec2(0,-0.34));
    inside*=0.32+0.68*smoothstep(0.74,0.92,wine);
    inside+=amber*goldLine(wine-0.83,0.037,aa/width)*(0.042+0.18*a1);
    c=mix(c,inside,1.0-smoothstep(-aa,aa,edge));
    float rim=goldLine(edge,0.0069,aa);
    c+=glint*rim*polish*(0.17+1.04*a1+0.69*a2+0.17*bell(well.y*2.32));
    return c;
  }

  vec3 cupSetting(vec2 p,vec2 q,vec2 fn,float t,float aa,float movement,
                  float haze,float energy,bool rings){
    vec3 fabric=gel(u_pal[1]),earth=gel(u_pal[2]),gold=gel(u_pal[3]);
    vec2 wind=orbit(t)*movement;
    float smoke=billow(p*vec2(3.27,5.83)+0.54*wind+u_seed.zw);
    float curtain=0.94*p.x-0.18*p.y+0.066*smoke+0.043*wind.x;
    float folds=brush(vec2(curtain*7.43,p.y*0.82)+u_seed.xy);
    float fill=0.57+0.43*smoothstep(0.08,0.46,abs(fn.x-0.5));
    vec3 c=u_pal[0]+fabric*fill*(0.026+0.034*exp2(folds*2.15+smoke*1.31));
    float side=rings?-1.0:1.0;
    vec2 v=vec2(side*q.x,q.y);
    float slope=v.x-0.62*(v.y-1.0)+0.079*wind.x;
    float glass=0.28*bell((slope-0.044)*5.71)+0.73*bell((slope+0.36)*4.93);
    float panel=0.31*bell((slope+0.66)*11.7)+0.56*bell((slope-0.459)*4.87);
    float fleck=smoothstep(0.5,1.34,v.y)*(0.69+0.31*smoke);
    c+=earth*(glass+panel)*fleck*energy*0.34;
    float sun=spot((v-vec2(0.16,1.28))*vec2(1.23,1.46));
    float beam=bell((slope-0.073)*2.19)+0.53*bell((slope+0.52)*4.81);
    c+=earth*(0.11*beam+0.18*sun)*exp2(smoke*1.78)*energy;
    c+=gold*sun*energy*(0.11+0.38*bell((slope-0.23)*7.14));
    c*=1.0-0.69*fleck*bell((slope+0.176)*8.24);
    if(!rings){
      // Three high lancets behind the altar. The window is well beyond
      // the focal plane of the engraving. Its spill catches suspended haze.
      float paneLight=0.0;
      for(int j=-1;j<=1;j++){
        float sidePane=float(j);
        vec2 z=v-vec2(0.31+0.313*sidePane+0.036*wind.x,1.41-0.15*abs(sidePane));
        float arch=length(vec2(abs(z.x)+0.061,max(0.0,z.y)))-0.168;
        float glassLight=1.0-smoothstep(-0.068,0.072,arch);
        float strip=1.0-0.68*bell((z.y+0.171)*16.3)-0.53*bell((z.y+0.47)*19.6);
        paneLight+=glassLight*strip*smoothstep(-0.59,0.01,z.y);
      }
      float shaftLight=0.61+0.39*brush(vec2(slope*12.3+u_seed.w,0.18*cos(t)));
      float oblique=bell((slope+0.36+0.062*smoke)*5.15)+0.31*bell((slope-0.093)*9.1);
      vec3 light=mix(gold,vec3(1.0),0.29);
      c*=0.14+0.23*fill+0.121*beam;
      c+=light*paneLight*energy*(0.137+0.53*haze);
      c+=mix(light,earth,0.47)*(0.42+0.69*haze)*oblique*shaftLight*energy*0.51;
      c+=fabric*0.031*exp2(2.11*folds)*smoothstep(0.044,0.47,abs(fn.x-0.5));
    }
    // Defocused candles beyond the far edge of the altar. Keep the
    // small cores bright while the haze absorbs the spill.
    float candles=0.0;
    float aspect=u_resolution.x/u_resolution.y;
    float compact=1.0-smoothstep(0.57,1.32,aspect);
    if(!rings){
      for(int i=0;i<4;i++){
        float k=float(i);
        float height=(i==0?0.491:(i==1?0.343:(i==2?0.422:0.541)))+0.031*sin(u_seed.x+4.71*k);
        float x=i==3?0.925:0.047+(0.067+0.044*compact)*k;
        vec2 d=vec2((fn.x-x)*aspect,fn.y-height);
        d.x+=0.005*wind.x;
        float flicker=0.82+0.13*sin(3.0*t+4.31*k)+0.05*cos(5.0*t+1.9*k);
        float flame=spot(d*vec2(73.9,37.4)/flicker);
        float wax=bell(d.x*39.4)*(1.0-smoothstep(-0.049,-0.027,d.y));
        vec3 waxColor=earth*(0.083+0.27*bell((d.y+0.038)*12.34));
        c=mix(c,waxColor,0.68*wax);
        c+=gold*haze*flicker*0.44*exp(-length(d)*15.81);
        c+=gold*haze*0.21*pupil(d/0.051,fn-0.5,0.39);
        candles+=flame*flicker;
      }
    }
    // Rows of votives blend into soft lens discs at different depths.
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 lane=p*(13.4-3.22*k)+u_seed.xy+3.3*k+wind*(0.057+0.024*k);
      vec2 h=hash22(floor(lane)+u_seed.wy);
      vec2 d=fract(lane)-0.5-0.64*(h-0.5);
      float radius=0.067+0.073*h.x;
      if(h.y+0.22*u_complexity<=0.76||dot(d,d)>4.0*radius*radius)continue;
      float flare=pupil(d/radius,fn-0.5,0.31);
      float mask=smoothstep(0.76,1.0,h.y+0.22*u_complexity);
      c+=gold*haze*mask*flare*fill*(0.064+0.14*h.x)*(rings?1.0:0.26);
    }
    float y=luma709(c)/0.145;
    c*=inversesqrt(1.0+y*y);
    c+=mix(gold,vec3(peak3(gold)),0.41)*1.02*candles*haze;
    if(rings){
      vec2 r=q-vec2(0,0.713);
      float d0=length(r);
      for(int i=0;i<3;i++){
        float k=float(i);
        float span=0.465+u_p.z*0.63*k+0.015*sin(t+1.73*k);
        float d=d0-span;
        // Five blur radii include the moving flecks, even on a small stage.
        if(abs(d)>0.35+5.0*aa)continue;
        float arc=0.5+0.5*cos(5.41*r.x+3.22*r.y+2.33*k+t);
        float sheen=arc*(0.07*bell(d*36.0)+0.56*goldLine(d,0.0034,aa));
        if(i==1)sheen+=0.18*arc*goldLine(d-0.016,0.0029,aa);
        c+=gold*sheen*energy;
        if(i!=1){
          vec2 pin=r-span*vec2(sin(t+2.21*k),cos(t+2.21*k));
          c+=gold*energy*(0.36*spot(pin*77.0)+0.066*spot(pin*14.4));
        }
      }
    }
    // The cloth has long folds in perspective and a broad, off-axis cast
    // shadow. Only a small contact shadow lies directly under the foot.
    float table=1.0-smoothstep(0.146,0.23,q.y+0.021*smoke);
    if(table>0.0){
      float silk=brush(p*vec2(7.6,32.5)+u_seed.wz);
      float threads=grainField(vec2(p.x*0.19,p.y),345.0);
      float fold=v.y+0.048*v.x+0.039*brush(p*vec2(4.2,5.7)+u_seed.wx);
      float shine=bell((fold+0.179+0.021*silk)*19.4);
      float hem=bell((fold+0.196+0.021*silk)*81.0);
      float accent=bell((fold-0.116)*17.1);
      float shadow=spot((v+vec2(0.31,0.047))*vec2(1.81,10.9));
      float contact=spot((v+vec2(0.0,0.027))*vec2(3.74,32.7));
      vec3 textile=rings?mix(fabric,earth,0.16):mix(fabric,earth,0.39);
      vec3 cloth=textile*(0.013+0.038*shine+0.026*accent);
      float bounce=bell((v.x+0.66*v.y-0.06)*5.49)*bell(v.y*5.34);
      cloth+=gold*(0.21*bounce+0.012*accent+0.027*hem)*energy;
      cloth+=earth*(0.085+0.045*threads)*bell((v.x-0.23)*7.1)*bell(v.y*11.74)*energy;
      cloth*=exp2(0.87*silk+0.37*threads)*(1.0-0.86*shadow)*(1.0-0.97*contact);
      if(!rings){
        // A velvet runner, stitched at the fold of the altar. Its double
        // gold line softens through the depth of field towards the corners.
        float runner=v.y+0.043*v.x+0.016*silk+0.035*brush(p*vec2(4.23,6.1)+u_seed.zw);
        float groove=runner+0.163;
        float shadowHem=bell((groove+0.057)*26.4);
        float fringe=bell((groove-0.019)*61.31);
        float width=0.0026+aa+0.004*abs(v.x);
        float stitch=bell(groove/width)+0.53*bell((groove-0.037)/width);
        float light=0.41+0.52*bell((v.x-0.24)*1.67);
        vec3 wine=mix(textile,fabric,0.44)*vec3(1.37,0.88,0.84);
        cloth=wine*(0.012+0.019*accent+0.038*shine+0.021*fringe);
        cloth+=wine*0.061*bell((runner-0.093)*17.51)*light;
        cloth*=exp2(0.91*silk+0.47*threads)*(1.0-0.81*shadowHem);
        cloth+=gold*(0.31*bounce+0.133*accent*light+0.027*fringe)*energy;
        cloth+=gold*(0.23+0.13*threads)*stitch*light*energy*0.009/(0.008+width);
        cloth*=(1.0-0.83*shadow)*(1.0-0.988*contact);
      }
      c=mix(c,cloth,table);
    }
    return c;
  }
  vec3 altarScene(vec2 fn,float t,float size,vec2 center,float width,float tilt,
                  float gap,float polish,float wind,float haze,bool rings){
    vec2 p=framePoint(fn);
    vec2 q=(p-center)/size;
    float aa=0.64*opticalPixel()/size;
    vec3 c=cupSetting(p,q,fn,t,aa,wind,haze,polish,rings);
    c=turnedCup(c,q,t,aa,width,tilt,gap,polish,rings);
    vec2 spark=q-vec2(-width*0.56,1.0+0.82*tilt*width);
    vec3 key=gel(u_pal[3]);
    c+=key*polish*(0.18+0.078*sin(t))*starburst(spark,0.41,0.18);
    c+=stars(p+0.058*orbit(t),13.7,1.19,t,u_complexity*0.42,0.41,key);
    // A pale metal reflects more light. Portrait compositions also meter
    // more of the bowl. Roll off diffuse light without muting glints.
    float portrait=1.0-smoothstep(0.61,1.54,u_resolution.x/u_resolution.y);
    float y=luma709(c);
    float mid=0.079+0.075*(1.0-exp(-max(0.0,y-0.079)/0.075));
    float pale=0.83*smoothstep(0.51,0.84,luma709(gel(u_pal[2])));
    float amount=max(portrait,pale)*(1.0-smoothstep(0.289,0.73,y));
    return c*mix(1.0,min(1.0,mid/max(0.0001,y)),amount);
  }
`;

export const CHALICE = TURNED_CUP + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*drift();
    float aspect=u_resolution.x/u_resolution.y;
    float fit=mix(0.59,1.0,smoothstep(0.54,1.55,aspect));
    float size=(0.387+0.212*u_p.x)*fit;
    vec2 center=vec2((0.174+0.067*fit)*aspect,-0.332)+0.005*u_p.y*orbit(t)*reach();
    return altarScene(fn,t,size,center,0.326,0.144,0.151,u_p.w,u_p.y,u_p.z,false);
  }
`;

export const COMMUNION_RINGS = TURNED_CUP + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=u_theta*u_osc;
    float aspect=u_resolution.x/u_resolution.y;
    float fit=smoothstep(0.54,1.55,aspect);
    float size=mix(0.319,0.586,fit);
    vec2 center=vec2(-(0.151+0.064*fit)*aspect,-0.323)-0.005*orbit(t);
    return altarScene(fn,t,size,center,0.484*u_p.x,0.51*u_p.y,u_p.z,u_p.w,0.61,0.68,true);
  }
`;

export const PENTECOST = SACRED + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    vec3 red=gel(u_pal[2]),amber=gel(u_pal[3]),night=gel(u_pal[1]);
    vec2 q=p*(0.83+0.61*u_p.x);
    vec2 v=q*vec2(3.78,2.27)+u_seed.xy;
    float wind=stream(v,vec2(1.67,3.61),drift()+0.36);
    float heat=stream(1.86*v+0.93*wind*u_p.y,vec2(0.96,4.7),drift());
    float shimmer=stream(4.13*v+heat+wind,vec2(1.16,4.8),drift()+0.17);
    float braid=wind+0.53*heat+0.23*shimmer;
    float fuel=0.43*smoothstep(0.04,0.49,abs(fn.x-0.5))+0.28*wind-0.085;
    float y=fn.y-fuel-0.096*heat;
    float w=0.051+0.123*u_p.z;
    float line=bell(y/w),light=exp(-max(0.0,y)*3.91);
    float hot=smoothstep(0.09,0.61,-y+0.087*shimmer);
    vec3 c=u_pal[0]+night*(0.022+0.049*bell((y-0.19)/0.23))*exp2(1.45*heat);
    c+=red*0.22*light*exp2(1.89*braid);
    c+=amber*(0.094*line+0.48*hot+0.044*light)*u_p.w*exp2(2.18*heat);
    c+=red*0.22*bell((y+0.13)/w)*exp2(1.62*wind);
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 grid=p*(12.0+8.1*k)+k*18.27+u_seed.yz;
      grid.x+=0.31*sin(6.7*p.y+2.65*k+t)+0.18*wind;
      grid.y-=(16.0+k*10.0)*drift();
      vec2 id=vec2(floor(grid.x),mod(floor(grid.y),16.0+k*10.0));
      vec2 h=hash22(id);
      vec2 pos=fract(grid)-0.5-0.53*(hash22(id+0.371)-0.5);
      float spark=spot(pos*vec2(24.6,9.32));
      float flare=spot(pos*vec2(8.3,5.63));
      float gate=smoothstep(0.982,1.012,h.y+0.067*u_complexity);
      float fade=(1.0-smoothstep(0.141,0.228,length(pos)))*bell((y-0.17)*3.18);
      c+=amber*gate*fade*(spark*1.23+0.13*flare)*u_p.w;
    }
    float narrow=1.0-smoothstep(0.56,1.71,u_resolution.x/u_resolution.y);
    c*=1.0-0.32*narrow*bell(2.67*p.y);
    return sanctuaryPrint(c,fn);
  }
`;
