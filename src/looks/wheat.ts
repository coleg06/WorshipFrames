// SPDX-License-Identifier: Apache-2.0
import { GUSTS } from './location.js';
import { FIELD_DUST } from './still-life.js';
import { glsl } from './shared.js';

// A low lens looking back into the sun. Project stalks at several focus
// distances. Only the near ears resolve individual grains and awns.
const HEADS = GUSTS + glsl`
  // Two 16-bit variates are enough for an individual seed or far stalk.
  vec2 grainHash(float row,float seed){
    uint h=wfHash(floatBitsToUint(seed)^uint(int(row))*1597334677u);
    return vec2(h&65535u,h>>16)/65535.0;
  }
  float straw(float offset,float radius,float blur) {
    float width=sqrt(radius*radius+blur*blur);
    return (1.0-smoothstep(0.39*width,1.55*width,abs(offset)))*radius/width;
  }

  vec2 wheatGate(vec2 fn,float aspect){
    float wide=coverage(aspect);
    vec2 center=vec2(0.749-0.249*min(1.0,aspect/gate),0.384+0.116/wide);
    return filmGate(fn,1.034*wide,center);
  }
  float fromSun(vec2 q){
    return 1.0-2.0*smoothstep(0.717,0.776,q.x);
  }
  vec2 lensPoint(vec3 p) { return p.xy/p.z; }
  // Unit tangent of the head, rotating under the load of the ripening grain.
  vec3 bladeAxis(float angle,vec2 towards) {
    return vec3(sin(angle)*towards.x,cos(angle),sin(angle)*towards.y);
  }
  vec3 arc(vec3 neck,float len,float angle,float flex,vec2 towards,float f) {
    float theta=f*flex*0.5;
    float chord=1.0-theta*theta*(0.166667-0.008333*theta*theta);
    return neck+len*f*chord*bladeAxis(angle+theta,towards);
  }

`;

const GRAIN = glsl`
  // Project the florets separately. Alternating whorls twist around the
  // curved stem, exposing a different amount of each side to the sun.
  // Return coverage, transmitted light and fine highlights.
  vec3 ripeEar(vec2 p,vec3 neck,float len,float angle,float flex,
               vec2 towards,float phase,float blur,float seed,float sunDir) {
    float cover=0.0,light=0.0,fibres=0.0;
    vec3 lateral=vec3(towards.y,0.0,-towards.x);
    float ranks=17.0+floor(4.99*fract(seed));
    for(int j=0;j<22;j++){
      float n=float(j);
      if(n>=ranks)break;
      vec2 h=grainHash(n,seed);
      float f=(n+0.15+0.37*h.x)/ranks;
      vec3 root=arc(neck,len,angle,flex,towards,f);
      vec3 axis=bladeAxis(angle+flex*f,towards);
      vec3 radial=cross(axis,lateral);
      float theta=phase+3.141593*n+f*1.89+(h.y-0.5)*1.27;
      vec3 face=cos(theta)*radial+sin(theta)*lateral;
      float size=(0.62+0.51*bell((f-0.46)*2.82))*(0.87+0.24*h.y);
      float spread=(0.25+0.43*h.x)*(1.0-0.43*f);
      vec3 floret=len*size*(0.105+0.062*h.x)*normalize(axis+face*spread);
      vec2 a=lensPoint(root);
      vec2 b=lensPoint(root+floret);
      vec2 g=b-a;
      float projected=len/root.z;
      float span=max(0.01*projected,length(g));
      float along=dot(p-a,g)/(span*span);
      float radius=size*projected*(0.022+0.008*h.x);
      float across=dot(p-a,vec2(g.y,-g.x))/span;
      // A plump grain with a pinched tip and a translucent, folded hull.
      if(abs(across)>0.391*projected+3.0*blur || along*span < -0.041*projected-3.0*blur)continue;
      float t=clamp(along,0.0,1.0);
      float halfWidth=radius*(0.56+2.13*t)*(1.0-0.96*t*t);
      float d=abs(across)-halfWidth;
      float shell=straw(across,halfWidth,blur);
      shell*=1.0-smoothstep(-0.73*blur,0.083*span+blur,span*max(-along,along-1.0));
      float side=across/(radius+blur);
      float axial=0.5+0.5*dot(face,vec3(0.63*sunDir,0.41,0.66));
      float fold=across+radius*(0.31*face.z-0.039-0.39*t);
      float rib=straw(fold,0.107*radius,blur)+0.64*straw(fold+0.37*radius,0.044*radius,blur);
      float lip=straw(d,0.111*radius,blur);
      float edge=clamp(0.32+0.47*side*sunDir+0.51*t,0.0,1.0);
      float mottling=shell>0.001?brush(vec2(4.81*side,6.43*t)+h*17.0):0.0;
      float value=(0.16+0.86*axial)*(0.19+0.82*t+0.29*h.y)*edge;
      value*=0.62+0.45*h.x+0.69*mottling;
      cover=max(cover,shell);
      light=max(light,shell*value*(0.6+0.4*abs(side)));
      fibres=max(fibres,shell*edge*(0.69*rib+0.76*lip)*(0.21+1.66*axial*axial));
      // The bristles continue from individual glumes and thin toward
      // their tips. Old ears have shorter, sometimes broken awns.
      vec3 awn=len*(0.10+0.37*h.x*h.x)*(axis+face*(0.21+0.41*h.y)+lateral*0.09*(h.x-0.41));
      vec2 strand=lensPoint(root+floret+awn)-b;
      float v=clamp(dot(p-b,strand)/max(1e-8,dot(strand,strand)),0.0,1.0);
      float dist=length(p-b-v*strand);
      float hair=straw(dist,projected*(0.0014+0.0026*h.y)*(1.0-v),blur);
      cover=max(cover,hair);
      float shine=(0.11+0.79*axial)*(0.46+0.73*h.x);
      fibres+=hair*shine;
      float second=dist-projected*0.012*(1.0+2.87*v);
      fibres+=straw(second,projected*0.0017*(1.0-v),blur)*shine*0.46;
    }
    return vec3(cover,light,fibres);
  }

`;

const ROWS = glsl`
  // Root position, distance, visible height of the stem and lean at rest.
  // Two off-centre clumps leave open air over the far field and the sun.
  vec4 tuft(int i) {
    if(i==0)return vec4(0.39,2.913,0.251,0.87);
    if(i==1)return vec4(0.74,2.701,0.211,-0.24);
    if(i==2)return vec4(0.951,1.438,0.379,0.26);
    if(i==3)return vec4(0.19,2.211,0.314,0.41);
    if(i==4)return vec4(0.212,1.29,0.311,-0.294);
    if(i==5)return vec4(0.681,1.883,0.244,0.36);
    if(i==6)return vec4(0.63,1.722,0.174,0.45);
    if(i==7)return vec4(0.021,1.083,0.381,0.267);
    if(i==8)return vec4(0.937,1.167,0.259,-0.271);
    if(i==9)return vec4(0.117,1.0,0.478,0.395);
    return vec4(0.905,0.649,0.183,0.396);
  }
  struct Crop {
    float cover;
    float light;
    float scatter;
  };
  // Integrate each plant as a mask, diffuse light and transmitted light.
  Crop rows(vec2 fn, float sunDir, float px, float t) {
    float aspect=u_resolution.x/u_resolution.y;
    vec2 filmPt=framePoint(fn);
    float wind=0.067+0.93*u_p.y;
    float heightShift=(u_p.x-0.5)*0.264;
    vec3 result=vec3(0.0);
    float narrow=clamp(aspect/1.45,0.43,1.0);
#ifdef FOCUS
    const bool focus=true;
    for(int j=0;j<4;j++) {
      int i=j==0?4:(j==1?8:(j==2?7:9));
#else
    const bool focus=false;
    for(int i=0;i<11;i++) {
      if(i==4||(i>=7&&i<=9))continue;
#endif
      vec4 plant=tuft(i);
      float z=plant.y;
      float rootX=(plant.x-0.5)*aspect;
      if(filmPt.y>plant.z+heightShift+0.97/z-0.188)continue;
      if(abs(filmPt.x-rootX)>0.42*narrow+1.013/z)continue;
      vec2 noise=grainHash(float(i),u_seed.z);
      vec2 pick=grainHash(float(i),u_seed.y);
      float xpos=rootX+(noise.x-0.47)*(focus?0.029:0.125)*narrow;
      float wave=2.76*xpos-t+u_seed.y-0.76*z;
      float sway=wind*(0.153*sin(wave)+0.071*sin(wave*2.0-0.62)+0.039*cos(t*3.0+6.28*pick.y));
      float start=2.76*xpos+u_seed.y-0.76*z;
      float rest=wind*(0.153*sin(start)+0.071*sin(start*2.0-0.62)+0.039*cos(6.28*pick.y));
      sway+=gustChange()*(sway-rest);
      float slant=plant.w*(0.92+0.19*pick.x);
      float bend=(0.82*slant+0.37*sway+0.083*(noise.y-0.53))*narrow;
      float stem=0.091+plant.z+heightShift*(focus?0.67:1.0)+(noise.y-0.5)*(focus?0.03:0.104);
      vec2 towards=normalize(vec2(1.0,(pick.y-0.47)*(focus?0.71:1.72)));
      vec3 root=vec3(xpos,-0.581,1.0)*z;
      vec3 neck=arc(root,stem*z,0.054*slant,bend,towards,1.0);
      float signLean=sign(slant);
      float nod=wind*(0.10*sin(wave+0.63)+0.042*sin(wave*3.0-4.71*noise.x));
      nod+=gustChange()*(nod-wind*(0.10*sin(start+0.63)+0.042*sin(start*3.0-4.71*noise.x)));
      float neckAngle=bend+0.51*slant+nod;
      float load=signLean*(i==9?0.89:0.394+0.76*pick.y)+sway*0.34;
      float len=(0.257+0.042*pick.x)*(0.65+0.67*u_p.z)*(0.47+0.53*narrow);
      vec2 base=lensPoint(neck);
      float defocus=(focus?0.0141:0.0229)*abs(1.0-1.0/z);
      float blur=(focus?0.000761:0.0011)+0.674*px+defocus;
      float away=distance(filmPt,base);
      float extent=len/z;
      if(filmPt.y>base.y+2.31*extent+3.3*blur)continue;
      float elevation=0.21+0.79*smoothstep(-0.06,0.455,fn.y);
      float light=0.76+0.33*noise.x;
      float depth=mix(1.0,0.12,smoothstep(1.0,2.82,z));
      vec3 head=vec3(0.0);
      // Resolve individual spikelets across the foreground cluster.
      // Integrate a softened seed envelope only for the distant rows.
      if(away<2.32*extent+3.4*blur){
        vec2 mid=lensPoint(arc(neck,len,neckAngle,load,towards,0.5));
        vec2 end=lensPoint(arc(neck,len,neckAngle,load,towards,1.0));
        vec2 axis=end-base;
        float q=clamp(dot(filmPt-base,axis)/max(1e-8,dot(axis,axis)),0.0,1.0);
        vec2 curve=4.0*(mid-0.5*(base+end));
        vec2 center=base+q*(axis+curve*(1.0-q));
        vec2 slope=axis+curve*(1.0-2.0*q);
        // One closest-point iteration on the projected spike, before
        // the expensive individual florets and awns near the focus.
        q=clamp(q+dot(filmPt-center,slope)/max(1e-8,dot(slope,slope)),0.0,1.0);
        center=base+q*(axis+curve*(1.0-q));
        float dist=length(filmPt-center);
#ifdef FOCUS
          if(dist<0.84*extent+3.1*blur) {
            head=ripeEar(filmPt,neck,len,neckAngle,load,towards,
                         0.74+1.26*pick.x+0.32*sway,blur,21.4*noise.x,sunDir);
          }
#else
          float size=extent*(0.67+0.39*bell((q-0.42)*3.11));
          vec2 offset=filmPt-center;
          float width=sqrt(blur*blur+0.0031*size*size);
          float detail=0.46+0.17*sin(q*32.0+pick.y*8.0)+0.21*sin(q*51.0+pick.x*15.0);
          float mature=0.54+0.59*bell((q-0.44)*2.31);
          float body=spot(offset/width)*size*0.071/width;
          body*=mature*(0.93+0.15*detail);
          float rimWidth=sqrt(blur*blur*0.589+0.000316*size*size);
          float lip=spot((offset-vec2(sunDir,0.53)*size*0.047)/rimWidth);
          float fibre=straw(dist-0.061*size,0.0031*size,rimWidth);
          head=vec3(body,body*(0.149+0.149*detail),
            (lip*size*0.0096/rimWidth+0.419*fibre)*(0.291+1.139*detail));
#endif
      }
      // The visible part of the bent stalk is a circular arc. Solve
      // its projected height for the fragment before shading the stem.
      float k=clamp((filmPt.y+0.581)/(base.y+0.581),0.0,1.0);
      vec3 pos=arc(root,stem*z,0.054*slant,bend,towards,k);
      k=clamp(k+(filmPt.y-pos.y/pos.z)/(base.y+0.581),0.0,1.0);
      vec2 d=filmPt-lensPoint(arc(root,stem*z,0.054*slant,bend,towards,k));
      float radius=0.00463*(1.09-0.21*k)/z;
      float stemBlur=blur+0.00373*(1.0-smoothstep(0.039,0.419,fn.y))/z;
      float stalk=straw(length(d),radius,stemBlur);
      float rim=straw(d.x-sunDir*radius,0.00111/z,stemBlur)*stalk;
      float alpha=min(1.0,max(head.x,stalk))*depth;
      float core=0.019+0.028*noise.x+0.041*elevation;
      core+=0.061*stalk*(0.61+0.32*sunDir*d.x/(radius+blur));
      float body=core+light*(0.019+0.018*pick.x+head.y*0.457);
      float spec=depth*light*(0.57*rim+(focus?1.391:0.93)*head.z);
      result=mix(result,vec3(1.0,body*elevation,0.0),alpha);
      result.z+=spec*elevation;
    }
    return Crop(result.x,result.y,result.z);
  }
`;

export const FIELD_WIND = HEADS + ROWS + glsl`
  // Several rows behind the focal plane. Project a short arched region
  // per head and integrate a broad specular lobe across its upper side.
  // A single travelling gust lightens the seed heads as they bend.
  vec3 distant(vec2 q,float t,float wind){
    vec3 stand=vec3(0.0);
    if(q.y<0.436 || q.y>0.971)return stand;
    vec2 p=metres(q-0.5);
    float fade=smoothstep(0.479,0.588,q.y)*(1.0-smoothstep(0.813,0.971,q.y));
    for(int i=0;i<4;i++){
      float k=float(i);
      float z=5.1-0.87*k;
      float pitch=z*6.49;
      float root=p.x*pitch+u_seed.z+31.2*k;
      float lane=floor(root+0.5);
      for(int n=-1;n<=1;n++){
        float id=lane+float(n);
        vec2 h=grainHash(id,k+0.56+u_seed.x);
        vec2 v=grainHash(id,k+1.43+u_seed.w);
        float x=(root-id-0.68*(h.x-0.5))/pitch;
        float height=0.397+0.089*k+(v.x-0.49)*(0.392+0.121*k);
        float wave=2.76*(p.x-x)-t+u_seed.y-0.68*z;
        float shift=wind*(0.087*sin(wave)+0.032*sin(2.0*wave+2.31*v.y));
        float start=2.76*(p.x-x)+u_seed.y-0.68*z;
        shift+=gustChange()*(shift-wind*(0.087*sin(start)+0.032*sin(2.0*start+2.31*v.y)));
        float angle=(h.y-0.477)*2.44+shift*2.67;
        float thin=0.0247*(0.69+0.97*v.y);
        vec2 local=turn(-angle)*vec2(x*z-shift,p.y*z-height);
        float r=local.x+(v.y-0.31)*1.21*local.y*local.y;
        float body=spot(vec2(r/thin,local.y*9.2));
        float edge=spot(vec2((r-0.014)/0.0183,local.y*7.82));
        float light=bell((angle-0.43)*2.31)*(0.29+0.71*v.y);
        float weight=1.0-smoothstep(1.18,1.5,abs(root-id));
        stand+=weight*vec3(0.46*body,body*0.036,edge*(0.015+0.111*light));
      }
    }
    return fade*stand/(1.0+0.91*stand.x);
  }

  vec3 renderLook(vec2 uv,vec2 fn){
    float t=TAU*cycle();
    vec2 q=wheatGate(fn,u_resolution.x/u_resolution.y);
    float sunDir=fromSun(q);
    vec3 stalks=distant(q,t,0.067+0.93*u_p.y);
    Crop field=rows(fn,sunDir,opticalPixel(),t);
    stalks=stalks*(1.0-field.cover)+vec3(field.cover,field.light,field.scatter);
    return clamp(vec3(stalks.x,stalks.yz*4.0),0.0,1.0);
  }
`;

export const HARVEST = HEADS + GRAIN + FIELD_DUST + '\n#define FOCUS\n' + ROWS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*cycle();
    float px=opticalPixel();
    float aspect=u_resolution.x/u_resolution.y;
    vec2 p=vec2((fn.x-0.5)*aspect,fn.y);
    float scale=1.034*coverage(aspect);
    vec2 film=wheatGate(fn,aspect);
    vec2 ray=metres(film-vec2(0.749,0.393));
    float r=length(ray);
    float glow=0.27+1.16*u_p.w;
    vec3 gold=mix(vec3(1.0,0.528,0.137),gel(u_pal[3]),0.29);
    vec3 day=mix(gold,vec3(1.0,0.803,0.489),0.63);
    vec3 amber=mix(vec3(1.0,0.391,0.081),gel(u_pal[2]),0.24);
    float wind=0.067+0.93*u_p.y;
    float aa=941.0*px/scale;
    vec3 plate=landscapeAt(film,aa+0.941*smoothstep(0.487,0.762,film.y));
    // The distant crop is behind the focal plane. The wave of light
    // among the ears travels with the wind that bends the near stalks.
    float row=sin(p.x*2.76-t+u_seed.y+0.33*film.y);
    row=windBend(row,sin(p.x*2.76+u_seed.y+0.33*film.y),gustChange());
    float air=windAt(metres(film)*vec2(1.741,12.56),1.31);
    float cloud=windAt(metres(film)*vec2(3.1,27.4)+air*0.29+u_seed.wx,2.37);
    float transmission=exp2(0.74*air+cloud*0.31);
    float field=smoothstep(0.448,0.562,film.y);
    float furrow=brush(p*vec2(8.2,3.7)+u_seed.xz+0.39*gustOrbit(t,0.0));
    float clear=0.79+0.307*row*wind+0.33*furrow;
    float veil=glow*exp(-3.17*r);
    float disk=smoothstep(0.104,0.346,plate.g);
    vec3 c=skylight(plate,0.29)*mix(0.79*transmission,clear,field);
    c+=amber*plate.r*(0.18+0.42*field)*glow*clear;
    c+=day*disk*transmission*glow*0.35;
    c+=gold*veil*transmission*0.042;
    float lightAcross=glow*(0.53+0.74*exp(-1.54*abs(ray.x)))*clear;
    float sunDir=fromSun(film);
    vec3 fieldLight=texture(u_lightField,fn).rgb;
    vec3 husk=mix(gold,day,0.56);
    c=c*(1.0-fieldLight.x)+lightAcross*(amber*fieldLight.y+husk*fieldLight.z)*0.25;
    Crop ear=rows(fn,sunDir,px,t);
    c=c*(1.0-ear.cover)+lightAcross*(amber*ear.light+husk*ear.scatter);
    c+=day*veil*0.37*fineDust(p,t,px)*smoothstep(0.331,0.547,film.y);
    c+=amber*veil*(0.021*bell(ray.y*4.34)+0.19*exp(-r*21.0));
    float solar=smoothstep(0.31,0.942,plate.g);
    c+=day*solar*glow*transmission*0.83;
    float knee=0.184+0.09*ear.scatter+0.34*disk+0.39*solar+0.134*bell(19.0*r);
    return c*0.91/(1.0+luma709(c)/knee);
  }
`;
