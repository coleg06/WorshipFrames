// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// A family of closed curves. Work in the plane of the loop, then
// convert the radial distances back to screen space before shading.
// There is no privileged starting spoke or time-dependent random seed.
const SPINDLE = SPECTRAL_LIGHT + glsl`
  float bearing(vec2 p){
    return dot(p,p)>1e-10?atan(p.y,p.x):0.0;
  }
  float ringMask(float d,float halfWidth,float softness){
    float sigma=length(vec2(softness,0.831*opticalPixel()));
    return (1.0-smoothstep(max(0.0,halfWidth-sigma),halfWidth+sigma,abs(d)))
         *min(1.0,1.31*halfWidth/sigma);
  }
  float ringGlint(float d,float width,float softness){
    float sigma=length(vec3(width,softness,0.869*opticalPixel()));
    return width/sigma*bell(d/sigma);
  }
  float radialScale(float angle,vec2 stretch,float radius,float incline){
    vec2 dir=vec2(cos(angle),sin(angle));
    vec2 normal=dir-vec2(-dir.y,dir.x)*incline/radius;
    return 1.0/max(0.071,length(normal*stretch));
  }
`;

// A bundle of flat, polished light guides suspended in the same field
// of reflected light. Resolve the two lips separately. At the far side
// of a loop their images overlap in the out-of-focus core.
export const ORBIT_BRAID = SPINDLE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.24,1.063);
    vec2 m=lampOrbit(u_seed.y,t,travel);
    vec2 n=lampOrbit(u_seed.z+1.631,-t,travel);
    float ar=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn);
    float wings=max(0.0,ar-1.79);
    p.x*=(1.0+0.57*(1.0-smoothstep(0.39,1.317,ar)))/(1.0+0.149*wings);
    vec2 axis=vec2(0.037+0.043*m.y,-0.087+0.047*n.y);
    p-=axis;
    vec3 blue=gel(u_pal[1]),pink=gel(u_pal[2]),light=lampColour();
    vec3 iris=dispersed(u_pal[1],0.79);
    vec3 copper=mix(pink,light,0.317);
    float velvet=1.0+0.101*grainField(p,11.31)+0.077*grainField(p,3.171);
    float mist=grainField(turn(0.327)*p*vec2(0.49,2.113),4.71);
    float detail=grainField(turn(0.327)*p*vec2(0.473,3.13),13.71);
    float x=p.x/(1.0+0.41*wings);
    float skylight=bell((p.y-0.33*x+0.177*sin(2.53*x+0.31*m.x)+0.31*n.y+0.037*mist)*5.39);
    float top=spot((p-vec2(-0.53+0.13*m.x,0.641))*vec2(2.461,5.71));
    float below=spot((p-vec2(0.61+0.191*n.y,-0.317))*vec2(2.43,6.51));
    vec3 c=iris*(0.013+0.083*below+0.027*skylight);
    c+=blue*(0.029*exp(-abs(p.y)*3.7)+0.317*top)+pink*0.153*below;
    c*=velvet*(1.0+0.411*mist+0.117*detail);
    // Accumulate optical density and radiance in two depth ranges.
    // A soft rear reflection cannot mask a guide nearer the lens.
    vec3 nearFace=vec3(0),farFace=vec3(0);
    vec3 nearLight=vec3(0),farLight=vec3(0);
    vec2 density=vec2(0);
    for(int i=0;i<5;i++){
      if(float(i)>=u_p.x)break;
      float v=float(i)/u_p.x;
      float index=TAU*v;
      float tilt=0.217+0.117*m.x+(0.193+0.319*u_p.z)*cos(index+0.71*n.y);
      vec2 q=turn(tilt/(1.0+0.259*wings))*p;
      float stretch=mix(1.271,0.519,smoothstep(0.473,1.794,ar))/(1.0+0.197*wings);
      vec2 scale=vec2(stretch,1.0+0.131*sin(index+0.317*m.y));
      vec2 pos=q*scale;
      float r=length(pos),a=bearing(pos);
      float width=0.439+0.061*sin(index+0.191*n.x);
      float weave=2.0*a+index+0.179*m.x;
      float d=(r-width-0.031*u_p.z*sin(weave))*radialScale(a,scale,width,0.062*u_p.z*cos(weave));
      float h=cos(a-index+0.231*n.y);
      float depth=0.5+0.5*h;
      float fold=0.49+0.49*cos(2.0*a+index+0.39*n.y);
      float w=u_p.y*(0.371+2.93*fold+1.017*depth);
      float soft=0.00031+0.021*(1.0-depth)*(1.0-depth);
      float mask=ringMask(d,w,soft);
      float phi=a-0.713*m.y+index;
      float key=bell(sin(phi)*2.843);
      float fire=bell((cos(phi-0.29)-0.963)*13.41);
      vec3 pigment=dye(blue,pink,0.531+0.437*sin(index+0.673+0.87*h));
      vec3 glint=mix(pigment,copper,0.043+0.63*key);
      // Project the lip of the bevel into the two strip lights. A slow
      // rotation of the guide lets the wider band flare and go quiet.
      float z=clamp(d/w,-1.0,1.0);
      float side=0.5+0.49*sin(2.0*a+index+0.69*n.x);
      float outer=ringGlint(d-0.893*w,0.143*w,soft);
      float inner=ringGlint(d+0.873*w,0.141*w,soft);
      float lip=ringGlint(d-(0.17+0.443*side)*w,0.041*w,soft);
      float bounce=ringGlint(d+(0.473+0.151*h)*w,0.067*w,soft);
      float grazing=abs(z)*abs(z);
      float grazing4=grazing*grazing;
      float veil=0.5+0.489*cos(3.0*a+0.913*cos(a+0.317*n.x)+index+0.519*m.y);
      float glimmer=bell(3.91*sin(2.0*phi+0.671*n.y));
      float crease=ringGlint(d-w*(0.27-0.719*veil),w*0.191,soft);
      float sweep=0.047+0.813*key+0.397*glimmer;
      float offset=(z+0.371*sin(3.0*a+0.41*m.y))*0.21;
      vec3 refraction=dye(blue,pink,0.5+0.479*cos(2.0*a+index+offset+0.719*n.x));
      vec3 prism=dispersed(glint,-0.571+0.49*z);
      vec3 pearl=mix(glint,light,0.119+0.547*fire);
      // A pair of bead reflections fall at different positions and
      // have unequal lengths. The far one fades into the diffuser.
      float along=phi+0.59*sin(a-index+0.37*n.x);
      float forward=1.0-cos(along-0.13*m.y);
      float returning=1.0-cos(along+2.739+0.191*cos(index));
      float aperture=0.019+0.671*soft;
      float bead=bell(forward/aperture)+0.51*bell(returning/(2.93*aperture));
      bead*=0.297+0.713*depth;
      float focus=0.31+0.691*depth;
      float shine=(0.043+2.173*key+1.179*glimmer)*focus;
      float flash=u_p.w*bead*(0.293+0.613*fire+0.391*glimmer+0.91*key);
      float source=0.713+0.169*sin(7.0*a+index+0.517*m.y);
      vec3 body=pigment*(0.019+0.053*grazing4)*sweep;
      body+=refraction*(0.039+0.113*veil+0.239*crease)*focus;
      body+=prism*(0.17*outer+0.271*inner)*sweep;
      float fresnel=mask*(0.247+0.517*grazing4+0.093*side);
      float front=smoothstep(0.23,0.82,depth);
      vec2 weight=vec2(1.0-front,front)*fresnel;
      density+=weight;
      nearFace+=body*weight.y;
      farFace+=body*weight.x;
      vec3 specular=pearl*(inner*(0.19+0.77*side)+outer*(1.0-0.69*side))*shine;
      specular+=prism*(lip+0.67*bounce)*source*(0.219+1.191*key)*u_complexity;
      specular+=refraction*crease*shine*0.193;
      // Fine fibres reflected inside the strip spread into a soft fan
      // as the loop turns away. Keep the close edge polished.
      float glass=0.51+0.47*sin(2.0*a-index+0.571*m.x);
      vec3 edgeTint=mix(iris,copper,glass);
      float chroma=0.173+0.719*glimmer;
      float bar=w*(0.217+0.631*veil);
      float cool=ringGlint(d-bar,0.073*w,soft);
      float warm=ringGlint(d-bar+0.131*w,0.069*w,soft);
      float core=ringGlint(d+0.61*w,0.057*w,soft);
      vec3 order=mix(iris,edgeTint,0.53*key)*cool+copper*warm*0.713;
      specular+=order*chroma*(0.113+1.37*key+0.91*flash);
      specular+=light*(0.11+1.291*flash)*core;
      float lamination=4.0*z+0.419*sin(2.713*z+1.87*h)+0.719*cos(3.0*a+0.79*h)+index;
      float trace=cos(TAU*lamination);
      float footprint=fwidth(lamination)*opticalPixel()*u_resolution.y;
      float resolved=1.0-smoothstep(0.137,0.431,length(vec2(footprint,3.73*soft/w)));
      float line=0.489+0.441*trace*resolved;
      vec3 transmitted=refraction*line*line*mask*(0.091+0.17*key)*focus;
      specular+=transmitted;
      specular+=light*flash*ringGlint(d-0.791*w,0.137*w,soft);
      float slide=phi+0.319*h+0.173*cos(3.0*phi+index)+0.371*m.y;
      float pool=bell(sin(2.0*slide+0.51)*1.43);
      specular+=prism*ringGlint(d+0.91*w,0.00131,soft)*(0.079+0.37*pool);
      vec3 glow=glint*ringGlint(d-0.613*w,0.013+0.671*w,soft)*(0.013+0.13*fire+0.219*flash);
      glow+=pigment*bell(d/0.069)*(0.011+0.073*glimmer);
      float echo=ringGlint(d+0.719*w,0.131*w,soft+0.0023);
      glow+=edgeTint*echo*(0.017+0.149*fire+0.411*key*bead*u_p.w);
      float mirror=ringGlint(d-0.617*w,0.19*w,soft+0.0017);
      glow+=prism*mirror*(0.029+0.277*fire+0.113*flash);
      nearLight+=(glow+specular)*front;
      farLight+=(glow+specular)*(1.0-front);
    }
    vec2 transmit=exp(-density);
    c=mix(farFace/max(0.001,density.x),c,transmit.x);
    c=mix(nearFace/max(0.001,density.y),c,transmit.y);
    vec3 lamp=nearLight+farLight*sqrt(transmit.y);
    return negativeLight(c,lamp,fn);
  }
`;

// Coloured glass wound in a closed plait. The two strands at a
// crossing have the same radial displacement and opposite depths.
// Use that depth to transmit the light of one through the other.
export const SPIROGRAPH_HALO = SPINDLE + RETURN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.47,1.083);
    vec2 m=lampOrbit(u_seed.y,t,travel);
    vec2 n=lampOrbit(u_seed.x,returnPhase(t),travel);
    vec2 p=framePoint(fn);
    float ar=u_resolution.x/u_resolution.y;
    // Express the rotation in the plane of the rosette. A rotation of
    // the screen plane first shears the curve on tall or panoramic crops.
    // Reserve a little clearance for the outside of the braid. Folds
    // can sit a full ribbon width above the centre of a petal.
    float clearance=(0.011+0.097*u_p.z+1.41*u_p.y);
    float fit=1.0+0.107*smoothstep(0.061,0.151,clearance);
    float gate=0.937+0.069*(1.0-smoothstep(0.57,1.47,ar));
    vec2 stretch=vec2(max(0.301,gate/ar),1.0)*fit;
    float tilt=-0.139+0.061*n.x;
    vec2 q=p*stretch+vec2(-0.003+0.011*m.x,0.003+0.013*n.y);
    float a=bearing(q),r=length(q);
    float count=4.0+floor(3.0*u_complexity);
    float centre=0.389+0.011*n.x-0.027*u_p.z;
    float haze=bell((r-centre)/0.171);
    vec3 teal=gel(u_pal[1]),rose=gel(u_pal[2]),lamp=lampColour();
    vec3 blue=dispersed(u_pal[1],1.173);
    float edge=smoothstep(-0.39,0.39,q.x+0.397*q.y+0.19*m.y);
    vec3 pool=dye(blue,rose,edge);
    float dawn=spot((q-vec2(-0.297-0.11*m.x,0.367+0.17*n.y))*vec2(3.19,5.79));
    float dusk=spot((q-vec2(0.37+0.13*m.x,-0.293+0.071*n.y))*vec2(3.13,6.37));
    vec3 c=blue*(0.013+0.067*dawn)+pool*(0.017+0.013*m.y)*haze;
    c+=teal*dawn*0.043+rose*dusk*0.027;
    // The glass sits above a tray of defocused prismatic reflections.
    // Their image travels a little as the source orbits the plait.
    vec2 size=vec2(textureSize(u_material,0));
    // The caustic comes from the same tray on every screen. On a
    // long stage expose the left and right pools of light separately.
    float wing=max(0.0,ar-1.791);
    vec2 lightFrame=p-vec2(-0.37*wing,0.0);
    vec2 screen=vec2(0.49,0.47)+turn(-0.31)*lightFrame*vec2(size.y/size.x,-1.0)*0.693+0.027*n;
    float feather=1.0-smoothstep(0.379,0.497,max(abs(screen.x-0.5),abs(screen.y-0.5)));
    float lod=log2(max(1.0,opticalPixel()*size.y*0.819));
    vec3 prism=textureLod(u_material,screen,max(3.913,lod)).rgb;
    float incident=luma709(prism)*feather;
    float spill=smoothstep(0.193,0.437,r);
    vec3 ground=mix(rose,teal,smoothstep(-0.21,0.417,prism.r-prism.b));
    c+=ground*(0.011+0.311*spill)*incident*incident;
    c+=pool*0.029*bell((r-centre)/0.103);
    vec2 lowerUV=vec2(0.49,0.531)-(p-vec2(0.381*wing,0.0))*vec2(size.y/size.x,1.0)*0.817-0.037*m;
    vec3 reflected=textureLod(u_material,lowerUV,max(2.71,lod)).rgb;
    float flare=luma709(reflected)*(1.0-smoothstep(0.397,0.499,abs(lowerUV.x-0.5)));
    c+=mix(pool,teal,0.21)*flare*flare*spill*0.173;
    vec2 dir=q/max(r,0.01);
    float visible=smoothstep(0.153,0.263,r)*(1.0-smoothstep(0.697,0.811,r));
    float darkSide=0.5+0.5*dot(dir,vec2(cos(0.69*n.y),sin(0.69*n.y)));
    float amber=bell((q.x-0.17*m.x+0.173*q.y+0.413)/0.117);
    // Correct the first harmonic of the ellipse's arc length. Avoid
    // compressing every petal into the two narrow ends of a wide stage.
    float beta=clamp((stretch.y-stretch.x)/(stretch.y+stretch.x),-0.57,0.69);
    float sweep=a-0.5*beta*sin(2.0*a);
    float stride=1.0-beta*cos(2.0*a);
    float projection=max(0.047,length(dir*stretch));
    float change=dir.x*dir.y*(stretch.y*stretch.y-stretch.x*stretch.x)/projection;
    // As petals get closer, keep their slopes bounded. A wide strand
    // would otherwise crease where adjacent troughs turn tightly.
    float amplitude=(0.023+0.037*u_complexity+0.107*u_p.z)*mix(0.61,1.0,smoothstep(0.51,1.035,ar));
    amplitude*=4.0/(count*fit);
    vec3 lightNear=vec3(0.0),lightFar=vec3(0.0);
    vec3 faceNear=vec3(0.0),faceFar=vec3(0.0);
    float nearMask=0.0,farMask=0.0;
    float tissue=grainField(p,117.13)+0.61*grainField(p,391.37);
    float glassTilt=0.231+0.17*m.x+0.131*n.y;
    float focus=smoothstep(-0.313,0.337,q.y+0.173*q.x-0.17*m.x);
    vec2 lightDir=vec2(cos(0.79+0.71*m.y),sin(0.79+0.71*m.y));
    float room=0.5+0.5*dot(dir,lightDir);
    vec3 pearl=mix(lamp,rose,0.347);
    float footprint=opticalPixel();
    for(int i=0;i<6;i++){
      float k=float(i);
      if(k>=u_p.x)break;
      float index=k/u_p.x;
      float phase=TAU*index+count*(sweep+tilt)+1.717*m.y+0.79*n.x;
      float bulge=cos(phase);
      float b=sin(phase);
      float r0=centre+amplitude*projection*bulge;
      float incline=amplitude*(change*bulge-count*projection*stride*b);
      float scale=radialScale(a,stretch,r0,incline);
      float d=(r-r0)*scale;
      float nearest=smoothstep(-0.61,0.61,b);
      float lift=0.5+0.5*b;
      float soft=0.00009+0.00186*(1.0-lift)*(0.91+1.917*focus);
      float open=0.5+0.5*cos(2.0*a+phase+0.391*m.y);
      float width=u_p.y*(0.813+0.917*lift)*(0.417+0.731*open);
      float glowRadius=0.031+width;
      if(abs(d)>0.237+3.0*width)continue;
      float curve=cos(a+TAU*index+0.57*n.y);
      float roll=0.63*curve+0.319*b;
      float shutter=sin(2.0*a+1.47*index+0.69*n.x);
      float angle=a+0.47*bulge+0.719*m.y;
      float skim=0.5+0.5*cos(angle-0.171*roll);
      float heat=bell((shutter-0.217*bulge)/0.471);
      float spark=bell((shutter-0.219*bulge+0.097)/0.173);
      float rim=0.37+0.913*skim+0.43*heat;
      vec3 colour=dye(teal,rose,0.137+0.673*edge+0.37*curve);
      colour=dye(colour,blue,0.031+0.21*roll+0.243*room);
      vec3 rimTint=mix(colour,lamp,0.063+0.31*heat);
      // Rays at different depths leave the guide at slightly different
      // angles. Keep the width of the caustic in screen space when
      // the projection compresses the far side of a petal.
      float strand=ringMask(d,width,soft)*visible;
      float imageHeight=clamp(d/width,-1.0,1.0);
      // A reflection of the same light travels through the outer
      // strands. Filter it over the projected width of a pixel.
      vec2 inward=vec2(-dir.y,dir.x);
      vec2 glancing=dir*imageHeight+inward*(0.317+0.13*roll);
      vec2 reflectionUV=0.5+turn(glassTilt)*glancing*vec2(0.41,0.367);
      float blur=max(2.13,log2(0.329*size.x*(footprint+soft)/width));
      vec3 sampleLight=textureLod(u_material,reflectionUV,blur).rgb;
      float energy=luma709(sampleLight);
      float returnLight=energy*(1.0+1.93*energy);
      float breakUp=0.5+0.5*cos(3.0*angle+0.31*shutter-0.71*m.x);
      float dim=ringGlint(d+width*roll,0.517*width,soft);
      float fold=ringGlint(d-0.793*width*roll,0.367*width,soft);
      vec3 tube=colour*(0.017+0.079*fold+0.043*open)*(0.31+0.71*rim)*strand;
      tube*=1.0-0.81*dim;
      vec3 prismatic=mix(colour,pearl,0.037+0.49*sampleLight.b);
      tube+=prismatic*returnLight*strand*(0.091+0.597*breakUp);
      float vein=ringGlint(d+width*(0.717*shutter-0.241),0.00083,soft);
      float rim1=ringGlint(d+width,0.00079,soft);
      float rim2=ringGlint(d-width,0.00073,soft);
      float glint=0.157+0.913*heat+0.719*skim;
      float highlight=0.471*rim1+0.351*rim2+0.29*vein*open;
      vec3 spec=highlight*rimTint*(0.417+2.171*u_p.w)*glint;
      float bands=0.0;
      for(int j=0;j<7;j++){
        float lane=float(j)/6.0;
        float height=2.0*lane-1.0;
        float outward=sin(phase+0.513*height+0.137*m.x);
        // Guide the fibres inside the polished rim even at full twist.
        float offset=width*(0.597*height+0.241*outward+0.071*roll);
        float hair=0.00037+0.000391*cos(3.13*height)*cos(3.13*height);
        float focusRay=ringGlint(d-offset,hair,soft+0.00051*abs(height));
        bands+=focusRay*(0.31+0.631*bell((height-roll)/0.419));
      }
      bands*=strand;
      float streak=0.5+0.5*sin(angle+TAU*index);
      spec+=mix(colour,pearl,0.063+0.271*streak)*bands*(0.091+0.617*u_p.w)*glint;
      float lap=0.5+0.5*cos(phase-0.19*bulge+0.313*shutter);
      spec*=visible*(0.371+0.793*lift)*(0.437+0.63*heat+0.639*flare+0.813*incident);
      spec+=mix(lamp,colour,0.17)*spark*fold*rim2*u_p.w*visible*1.71;
      spec+=colour*rim1*bell((lap-0.517)/0.19)*u_p.w*visible;
      spec+=prismatic*strand*returnLight*heat*(0.091+1.179*u_p.w)*breakUp;
      // A strip behind the glass burns along the near edge only.
      float key=bell((q.y+0.91*q.x-0.39*n.x)/0.153);
      spec+=mix(colour,lamp,0.391)*strand*key*(0.013+0.413*u_p.w)*(0.39+1.83*rim1);
      spec+=mix(pearl,teal,0.39)*visible*key*bands*lift*0.41;
      spec+=mix(pearl,lamp,0.41)*u_p.w*(rim1+0.731*rim2+0.51*vein)*spark*visible*2.713;
      nearMask+=strand*nearest;
      farMask+=strand*(1.0-nearest);
      lightNear+=spec*nearest;
      lightFar+=spec*(1.0-nearest);
      faceNear+=tube*nearest;
      faceFar+=tube*(1.0-nearest);
      float scatter=bell(d/glowRadius);
      c+=colour*scatter*visible*rim*(0.003+0.017*heat+0.117*breakUp*incident);
    }
    // Keep blends continuous as a loop turns over at a petal tip.
    float transmit=exp(-0.967*nearMask);
    vec3 surface=faceNear+faceFar*transmit;
    vec3 shine=lightNear+lightFar*sqrt(transmit);
    c*=exp(-0.319*(nearMask+farMask));
    c+=surface*(1.0+tissue*0.047);
    c+=teal*haze*amber*0.031+rose*darkSide*haze*0.013;
    float tiltLight=0.67+0.33*smoothstep(0.137,0.371,abs(q.y));
    return negativeLight(c*tiltLight,shine*tiltLight,fn);
  }
`;
