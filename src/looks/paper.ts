// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

export const PAPER_SHORES = RADIANCE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=TAU*drift();
    float aa=1.0/u_resolution.y;
    vec2 q=turn(u_p.x+0.032*sin(t+u_seed.z))*p;
    vec2 wind=reach()*orbit(t);
    vec3 body=gel(u_pal[1]), key=gel(u_pal[2]);
    vec3 c=u_pal[0]*0.99+body*0.025;
    // Small fibres stay attached to the sheets. Blend to their average on
    // a small display, independent of the requested export resolution.
    vec2 grain=q+u_seed.zw;
    float pulp=0.45*brush(grain*82.0)+0.68*brush(grain*340.0)
              +0.45*brush(grain*vec2(620.0,170.0));
    float tooth=0.5+0.5*brush(grain*204.0);
    float arc=0.124*sin(q.x*2.84+0.77+0.38*sin(t))+0.084*cos(q.x*5.9+0.19*cos(t));
    float distance=q.y-arc;
    float base=brush(q*1.45+u_seed.xy+0.18*wind);
    float edge=brush(q*4.74+u_seed.xy+0.27*wind);
    c+=body*0.035*bell((distance+0.18)*3.45);
    for(int i=0;i<12;i++){
      float k=floor(float(i)/2.0);
      float side=mod(float(i),2.0)*2.0-1.0;
      float phase=1.42*k+side+0.04*u_seed.y;
      float spacing=0.075+0.025*cos(phase);
      float contour=0.10+k*(0.093-0.036*u_complexity)+0.025*side;
      float wave=0.028*sin(3.87*q.x+phase+t)+0.017*cos(8.25*q.x-0.5*k-t);
      contour+=u_p.y*(wave+spacing*base+0.012*edge+0.014*cos(phase+2.0*t));
      float d=side*distance-contour+0.00061*pulp;
      float cover=smoothstep(-aa,aa,d);
      // Offset, soft cast shadow plus tight contact at the paper edge.
      float castShade=exp(min(d,0.0)/(0.011+u_p.z*0.031))*u_p.z;
      float contact=exp(-abs(d)*175.0);
      c*=max(0.09,1.0-0.62*castShade-0.54*contact);
      float ramp=clamp(0.09+0.167*k+0.1*side,0.0,1.0);
      vec3 ink=dye(body,key,ramp);
      float light=0.042+0.139*ramp+0.022*sin(phase+q.x*3.0);
      light*=0.73+0.48*bell((q.x+0.41*side+0.17*sin(t+phase))*2.5);
      vec3 sheet=ink*light+u_pal[0]*0.22;
      sheet+=ink*0.046*exp(-abs(d)*42.0);
      float leaf=0.14+0.86*step(0.35,cos(k*1.95+side));
      float glint=bell((q.x+0.51*cos(t+phase))*5.8);
      float gild=bell((d-0.0032)/(0.0016+aa))*0.0024/(0.0019+aa);
      vec3 foil=mix(key,u_pal[3],0.55+0.36*tooth);
      sheet+=foil*(0.16+glint*2.2)*gild*leaf*u_p.w*(0.36+tooth);
      sheet+=u_pal[3]*0.084*bell(d/(0.001+aa));
      c=mix(c,sheet,cover);
    }
    float edgeLight=0.55+0.58*smoothstep(0.11,0.52,abs(fn.y-0.5));
    return balanceGel(c,key,fn)*max(0.0,1.0+0.19*pulp)*edgeLight;
  }
`;

// A little paper theatre lit from behind. Keep one coordinate system
// for the exposed face of a sheet and another along its torn edge so
// the flat pulp does not stretch over the contours of the mountain.
export const PRINTED_DAWN = SPECTRAL_LIGHT + glsl`
  float tooth(vec2 at,float blur) {
    vec2 st=vec2(at.x,0.367+0.611*at.y);
    float f=luma709(textureLod(u_material,st,blur).rgb);
    return clamp(2.19*(f-0.513),-0.83,0.919);
  }
  float hill(vec2 p,float index) {
    float k=index+0.31*u_seed.w;
    float x=p.x*pow(wfDensity(),0.37);
    // Long spurs and steep, split peaks. Vary the silhouette,
    // preserving a low pass between the two nearer mountains.
    float bank=0.5+0.5*sin(1.121*x+3.173*k);
    float ridge=brush(vec2(1.71*x,k+2.3));
    float crests=0.69-abs(brush(vec2(3.137*x+ridge,1.31*k)));
    float peaks=brush(vec2(8.117*x,k));
    float veining=brush(vec2(21.31*x+0.73*peaks,k));
    return 0.103*ridge+0.149*bank*(crests-0.391)+0.019*peaks+0.0083*veining;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.279,1.07);
    vec2 m=lampOrbit(0.19*u_seed.z,t,travel);
    vec2 n=lampOrbit(1.91+0.37*u_seed.x,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float portrait=1.0-smoothstep(0.49,1.41,aspect);
    float wide=smoothstep(1.89,4.97,aspect);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 dims=vec2(textureSize(u_material,0));
    // Each face is a single crop. The irregular inclusions in this
    // stock reveal the axis of a mirrored or repeated sheet at once.
    float grainLog=log2(max(1.0,px*dims.y*0.69));
    vec2 skyUv=vec2(0.53,0.51)+p*vec2(min(0.431,0.903/aspect),-0.91);
    float paper=tooth(skyUv,grainLog);
    float fluff=0.63*paper+0.37*grainField(p,113.0);
    float offset=0.19+0.617*u_p.w;
    float pulp=offset*fluff;
    vec3 indigo=gel(u_pal[1]);
    vec3 copper=gel(u_pal[2]);
    vec3 gilt=gel(u_pal[3]);
    vec3 ivory=mix(gilt,vec3(1.0),0.273);
    float frameSize=min(0.417,aspect*0.399);
    float radius=u_p.y*min(frameSize/0.37,1.0-0.391*portrait+0.091*wide);
    float pan=min(aspect,(0.487*aspect-radius)/0.36);
    float centreY=min(0.184+0.071*portrait,0.441-radius);
    vec2 sun=vec2(pan*u_p.x,centreY+0.031*m.y);
    vec2 q=p-sun;
    float d=length(q)-radius+0.00119*fluff;
    float aa=0.97*px;
    float above=smoothstep(-0.13,0.513,p.y+0.013*pulp);
    float horizon=bell((p.y-0.013)*4.31);
    float falloff=bell((p.x-sun.x)/(0.337+radius));
    float shaft=bell((q.x-0.117*q.y)/(0.249+0.47*radius));
    float bloom=exp(-9.1*max(d,0.0));
    float tone=0.5+0.5*sin(0.731*p.x+0.39*n.x);
    float opening=0.27+0.73*falloff;
    vec3 c=0.117*indigo*(0.19+above*0.83);
    c+=copper*(0.009+0.263*horizon+0.043*opening+0.027*tone);
    c+=gilt*(0.079*falloff+0.041*shaft)*horizon;
    c+=mix(copper,gilt,0.41)*0.319*bloom*(0.317+0.43*above);
    c*=1.0+0.361*pulp;
    // A cut disc of burnished copper catches an oblique ribbon of
    // light. The leaf and the patch of worn sizing share the paper tooth.
    float rayLength=radius*0.57;
    float face=1.0-smoothstep(-aa,aa,d);
    float rim=penumbra(d+0.0017,0.00191);
    float top=smoothstep(-0.63,0.91,q.y/radius+0.047*pulp);
    float stroke=0.67*q.y-0.39*q.x+0.073*m.x+0.19*n.y+0.013*pulp;
    float glint=bell(stroke/(0.47*rayLength));
    vec2 leafAt=vec2(0.391,0.517)+clamp(q/radius,vec2(-1),vec2(1))*vec2(0.313,-0.451);
    float leaf=tooth(leafAt,log2(max(1.0,px*dims.x*0.313/radius)));
    float worn=smoothstep(0.137,0.391,leaf+0.171*fluff);
    float gold=grainField(q*vec2(1.0,0.71),53.0)+0.317*grainField(q,171.0);
    float leafKey=smoothstep(-0.047,0.631,gold+leaf+0.117*fluff);
    float seam=penumbra(stroke+0.023*gold,0.031*radius);
    float flash=0.091+0.317*top+0.797*glint+0.63*seam;
    vec3 disc=mix(copper,gilt,0.157+0.61*top+0.21*glint);
    disc*=0.317+0.437*top+0.371*glint;
    disc*=max(0.431,1.013+0.437*leaf*offset-0.17*worn);
    disc+=ivory*flash*(0.093+0.569*leafKey+0.37*worn);
    float discShadow=length(q+vec2(0.003,0.005))-radius;
    float occlusion=0.5-0.5*clamp((0.371*q.x+0.91*q.y)/radius,-1.0,1.0);
    c*=1.0-0.31*occlusion*bell(discShadow/0.0079);
    c=mix(c,disc,face)+ivory*rim*(0.17+0.517*top);
    vec2 atm=p*vec2(2.73,17.73)+u_seed.zy;
    float wisp=billow(atm+vec2(0.57*m.x+0.47*n.x,0.11*m.y));
    float vapour=smoothstep(0.079,0.71,wisp+0.17*fluff);
    float clouds=vapour*bell((p.y-0.107)*4.91);
    c=mix(c,mix(copper,gilt,0.17)*(0.39+0.061*pulp),0.791*clouds);
    // The leaf's exposure follows the same optical path as its colour.
    // A ridge that occludes the disc must hide its glints as well.
    float visibleSun=face*(1.0-0.791*clouds);
    // Each cut sheet translates rigidly at its own depth. Fibres on
    // its torn lip are integrated over the local pixel footprint.
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0;
      float side=i%2==0?1.0:-1.0;
      float stride=0.017+0.107*z*z;
      vec2 pt=p-vec2(stride*m.x,0.171*stride*n.y);
      float scale=(1.13-0.31*z)*(1.0+0.27*portrait);
      vec2 land=vec2(scale*pt.x+3.917*k+0.217*u_seed.x,pt.y);
      float h=hill(land,k)*u_p.z;
      float flank=smoothstep(-0.373,0.831,side*pt.x+0.273*sin(2.31*k));
      float edge=-0.013-0.093*k+0.107*flank+z*(0.191*flank-0.031);
      edge+=h+0.041*wide+0.059*portrait*flank;
      float delta=pt.y-edge;
      float travelX=min(0.357+0.137*z,0.783/(aspect+0.31));
      float sheetU=0.5+0.093*sin(1.371*k)+side*travelX*pt.x;
      vec2 st=vec2(sheetU,clamp(0.267-1.029*delta,0.017,0.913));
      float footprint=max(px*1.03,fwidth(delta)*0.831);
      float lod=log2(max(1.0,footprint*dims.y));
      vec3 lip=textureLod(u_material,st,lod).rgb;
      float cover=mix(smoothstep(0.037,0.649,luma709(lip)),1.0,1.0-smoothstep(-0.053,-0.019,delta));
      float exposed=smoothstep(0.19,0.641,lip.b)*bell(delta/0.029);
      vec2 bodyUv=vec2(sheetU,0.5+0.091*cos(1.77*k)-0.753*pt.y);
      float textureValue=tooth(bodyUv,grainLog);
      float fine=offset*(0.83*textureValue+0.17*grainField(pt,171.0));
      float bounce=bell((pt.x-sun.x)/(0.357+0.013*k));
      float wash=0.79+0.291*flank+0.371*bounce;
      float scatter=0.67+0.33*bell(delta/0.179);
      vec3 pigment=dye(copper,indigo,smoothstep(0.031,0.721,z));
      vec3 layer=pigment*(0.257*exp(-3.57*z)+0.0039)*wash*scatter;
      layer+=gilt*(0.019+0.157*bounce)*exp(-7.17*z);
      layer*=max(0.27,1.0+0.73*fine);
      vec3 edgeLight=mix(copper,ivory,0.39+0.47*bounce);
      float rimPower=(0.057+0.379*bounce)*exp(-2.39*z);
      layer+=edgeLight*rimPower*exposed;
      float grazing=0.5+0.5*clamp((sun.x-pt.x)*dFdx(delta)/px,-1.0,1.0);
      layer+=copper*bounce*exp(-2.73*z)*(0.091+0.091*grazing)*bell(delta/0.047);
      float shadow=(0.739+0.26*grazing)*(0.537*bell(delta/0.0171)+0.19*bell(delta/0.043));
      c*=1.0-shadow;
      c=mix(c,layer,cover);
      visibleSun*=1.0-cover;
    }
    vec3 positive=c+0.337*u_pal[0];
    // Meter the paper on a broad oval. Burnish the sun in its own
    // coordinates instead of cutting the sky's exposure across the leaf.
    float wing=abs(fn.x-0.5);
    float gate=length(vec2(0.491*wing,p.y));
    float clear=smoothstep(0.137+0.037*portrait,0.557,gate);
    float headroom=0.121-0.009*portrait+clear*clear*0.361;
    float gilding=smoothstep(-1.019,1.317,0.91*q.y/radius-0.25*q.x/radius);
    float roll=smoothstep(0.129,0.487,abs(sun.x/aspect));
    float filled=smoothstep(0.11,0.277,radius/sqrt(aspect));
    float lift=smoothstep(-0.083+0.391*filled,0.99,q.y/radius-0.23*q.x/radius);
    float crossLight=bell((q.x/radius-0.173*m.x+0.137)*1.719);
    float cap=mix(0.61,0.31,smoothstep(0.18,0.37,radius));
    float ceiling=0.129-0.027*filled+0.023*roll+0.053*gilding+0.037*leafKey;
    ceiling+=cap*lift*lift*(0.47+0.53*crossLight)*(0.917+0.319*leafKey);
    headroom=mix(headroom,ceiling,visibleSun);
    float level=luma709(positive)/headroom;
    return positive*inversesqrt(1.0+level*level);
  }
`;
