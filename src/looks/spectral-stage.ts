// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';
import { RETURN_LIGHT, SPECTRAL_LIGHT } from './spectral-light.js';

// The voices of the ribbon are bundles of fused silica. Project the
// circular cross sections along the curve of the lead wire. A different
// view of the same drawn glass emerges where each bundle twists.
export const SONIC_RIBBON = SPECTRAL_LIGHT + FILM_PIXEL + RETURN_LIGHT + glsl`
  float wireProfile(float d,float w,float blur){
    float q=inversesqrt(w*w+blur*blur);
    return w*q*bell(d*q);
  }
  // Height and its analytic world-space derivative. Keep the
  // shoulders of the wave round where a high crest approaches the
  // top or bottom of the screen, even for portrait and wide crops.
  vec2 glassWave(float x,float lane,float fit,vec2 m,vec2 n){
    float freq=u_p.y;
    float width=u_p.z;
    float wave=u_p.x*min(1.0,0.411+0.673*fit);
    float west=0.113+0.229*n.y;
    float swell=0.413+0.673*bell((x-west)*1.713);
    float slopeS=-2.0*1.713*1.713*(x-west)*(swell-0.413);
    float lean=0.079+0.137*n.x;
    float tilt=tanh(x);
    float beat=x*freq+u_seed.z+0.97*m.x+lane*0.173;
    float echo=x*freq*1.931+u_seed.w+1.39*n.y+lane*0.713;
    float harmonic=0.117+0.213*u_complexity;
    float lead=sin(beat)+harmonic*sin(echo);
    float slope=freq*(cos(beat)+1.931*harmonic*cos(echo));
    float splitAngle=3.241*x+0.91*m.y+0.77*n.x+lane*0.419;
    float split=0.537+0.811*cos(splitAngle);
    float spreadSlope=-0.811*3.241*sin(splitAngle);
    float centre=wave*swell*lead+width*lane*split+lean*tilt-0.071;
    float rate=wave*(swell*slope+slopeS*lead)+width*lane*spreadSlope+lean*(1.0-tilt*tilt);
    float shoulder=max(abs(centre)-0.143,0.0);
    float k=inversesqrt(1.0+shoulder*shoulder/(0.243*0.243));
    return vec2(centre-sign(centre)*shoulder*(1.0-k),rate*k*k*k/fit);
  }
  vec3 strandSample(float x,float y,float lod){
    vec3 a=textureLod(u_material,vec2(fract(x),y),lod).rgb;
    float seam=abs(fract(x+0.5)-0.5);
    if(seam>=0.107)return a;
    vec3 b=textureLod(u_material,vec2(fract(x+0.5),y),lod).rgb;
    return mix(b,a,smoothstep(0.0,0.107,seam));
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.171,1.119);
    vec2 m=lampOrbit(u_seed.x+0.97,t,travel);
    vec2 n=lampOrbit(u_seed.z+1.73,returnPhase(t),travel);
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(aspect*0.887,0.617,1.319);
    vec2 p=framePoint(fn);
    float x=p.x/fit;
    float px=opticalPixel();
    float freq=u_p.y;
    float width=u_p.z;
    float edge=smoothstep(0.259,0.491,abs(fn.x-0.5));
    float power=u_p.w;
    vec3 red=gel(u_pal[1]),amber=gel(u_pal[2]),orange=gel(u_pal[3]);
    vec3 pearl=lampColour();
    vec3 violet=dispersed(red,-1.411),rose=dispersed(red,-0.517);
    vec3 azure=dispersed(red,-2.037);
    float horizon=0.5+0.419*sin(1.913*x+u_seed.w+0.613*n.x);
    vec3 air=mix(azure,rose,horizon);
    float mist=brush(p*2.37+0.193*m+u_seed.xy);
    float low=bell((p.y+0.279-0.137*n.x+0.173*x)*3.719);
    vec3 body=air*(0.019+0.047*low)*exp2(1.437*mist);
    body+=red*0.047*spot((p-vec2(0.31*m.x,0.537))*vec2(2.717,4.33));
    vec3 caustic=vec3(0);
    for(int i=0;i<5;i++){
      float j=float(i);
      float lane=j-2.0;
      float depth=0.25*j;
      vec2 seed=hash22(vec2(j+1.1,u_seed.z)+u_seed.wx);
      // Step along the tangent and sample the curve there. A
      // screen-column projection alone pinches sharp turns and makes
      // the glow stretch vertically down a steep face.
      vec2 spine=glassWave(x,lane,fit,m,n);
      float gap=p.y-spine.x;
      float push=gap*spine.y/(1.0+spine.y*spine.y);
      float advance=push*inversesqrt(1.0+push*push/(0.113*0.113));
      float along=x+advance/fit;
      vec2 nearest=glassWave(along,lane,fit,m,n);
      float rate=nearest.y;
      float scale=inversesqrt(1.0+rate*rate);
      float d=sign(gap)*length(vec2(advance,p.y-nearest.x));
      float phaseR=2.169*along+0.671*lane+1.817*n.y+u_seed.x;
      float radius=(0.013+0.378*width)*(0.617+0.221*depth)*(1.0+0.391*sin(phaseR));
      float blur=(1.0-depth)*(1.0-depth)*0.0143;
      float footprint=length(vec2(0.753*px,blur));
      float coord=clamp(d/radius,-1.0,1.0);
      float normalZ=sqrt(max(0.0,1.0-coord*coord));
      float spill=bell(d/(0.041+radius*1.79))*(0.319+0.681*scale);
      float roll=0.491*sin(3.119*along+lane*0.43+m.y+u_seed.y);
      float fall=0.5+0.497*sin(2.71*x+lane*1.07+roll+n.x);
      vec3 tint=mix(mix(violet,rose,depth),mix(red,amber,0.273),fall*fall);
      vec3 fume=mix(tint,azure,0.377*(1.0-depth));
      float cue=bell((0.797*x-0.41*m.x+0.061*lane)*2.419);
      float turn=0.5+0.47*cos(3.71*x+1.31*lane+1.57*n.x+u_seed.y);
      float dim=0.319+0.611*depth;
      float band=1.0-smoothstep(radius-footprint,radius+footprint,abs(d));
      // Short packets follow the length of the ribbon. The same
      // displacement controls the illuminated haze and the glass.
      float arrival=3.77*x+1.71*lane+u_seed.y;
      float signal=swingAt(arrival,-t,travel);
      float pulse=exp(5.11*min(0.0,signal-1.0));
      vec3 packet=mix(violet,amber,0.51+0.44*sin(5.13*x+lane+u_seed.y));
      float metal=power*(0.283+cue+0.371*turn+0.419*pulse);
      body+=packet*dim*metal*0.119*pulse*spill;
      body+=fume*spill*dim*(0.017+0.073*metal);
      if(abs(d)>1.27*radius+3.17*length(vec2(0.009,footprint)))continue;
      vec3 plane=normalize(vec3(-rate*coord*scale,coord*scale,normalZ));
      vec3 view=normalize(vec3(-0.331*p,1.0));
      vec3 light=normalize(vec3(-0.39+0.341*m.x,0.937,0.137+0.317*m.y));
      vec3 halfRay=normalize(light+view);
      float shine=pow(max(0.0,dot(plane,halfRay)),7.0);
      float glancing=pow(1.0-normalZ,2.137);
      float azimuth=asin(0.951*coord);
      float materialY=0.137+0.177*j+0.0391*(azimuth+roll);
      float footprintY=37.01*max(filmPixel(),footprint)/max(0.001,radius*max(0.237,normalZ));
      float lod=log2(max(1.0,footprintY));
      float materialX=0.5+0.611*(along+0.97*m.x/freq)+0.077*lane*seed.x;
      vec3 silica=strandSample(materialX,materialY,lod);
      float vitreous=pow(max(0.0,luma709(silica)),1.197);
      float arc=0.5+0.499*sin(5.31*x+1.317*lane+1.79*m.y+3.571*coord+u_seed.x);
      float flux=0.417+0.761*cue+1.391*shine+0.791*glancing+1.617*pulse;
      vec3 facet=mix(tint,azure,0.853*arc*arc*(1.0-turn));
      facet=mix(facet,mix(orange,red,0.297),0.79*turn*turn*arc*depth);
      facet=mix(facet,packet,0.617*pulse);
      vec3 lightBand=facet*(0.017+0.037*glancing+0.147*shine);
      lightBand+=facet*vitreous*flux*(0.613+3.519*power);
      float flash=shine*shine+0.797*arc*arc*glancing+0.331*pulse*pulse;
      lightBand+=mix(facet,pearl,0.541)*flash*vitreous*power*1.37;
      float occupation=band*(0.257+0.231*depth+0.371*glancing);
      body=mix(body,dim*lightBand,occupation);
      caustic*=1.0-occupation;
      // A few taut tracer fibres separate from the main cable.
      for(int line=0;line<3;line++){
        float k=float(line);
        float leadAngle=2.094*k+roll+0.531*sin(0.451*phaseR)+1.79*seed.x;
        float z=cos(leadAngle);
        float offset=radius*(0.79+0.169*k)*sin(leadAngle);
        float lamp=bell((0.39*sin(leadAngle+1.31*m.x)+x-0.13*n.x)*4.79);
        float spark=swingAt(arrival+0.61*k,-t,travel);
        float head=exp(17.71*min(0.0,spark-1.0));
        float strength=(0.317+1.477*lamp*lamp+2.71*head)*dim*metal;
        float wire=wireProfile(d-offset,0.00069+0.00131*power,footprint);
        // A small trace from a second internal reflection of the
        // light source picks out the dispersion on one side.
        float offsetB=offset+0.091*radius*cos(leadAngle+roll);
        float spectral=wireProfile(d-offsetB,0.00083,footprint);
        vec3 core=mix(facet,pearl,0.069+0.273*lamp*lamp+0.417*head);
        float outer=wireProfile(d-offset,0.0051+0.0027*power,footprint);
        vec3 secondary=mix(azure,amber,0.5+0.471*cos(leadAngle));
        caustic+=(core*wire+0.117*outer*facet+0.279*spectral*secondary)*strength*(0.131+0.87*smoothstep(-0.771,0.213,z));
      }
    }
    float point=smoothstep(0.197,1.913,peak3(caustic));
    float limit=0.123+0.361*smoothstep(0.261,0.493,abs(p.y));
    limit+=edge*(0.093+0.517*point);
    float density=smoothstep(0.009,0.287,peak3(body));
    vec3 image=u_pal[0]*0.417+body*(0.421+0.817*density)+caustic*(0.877+0.791*point);
    float exposure=luma709(image)/limit;
    return image*inversesqrt(1.0+exposure*exposure);
  }
`;

// A sheer curtain of pleated dichroic film. A continuous normal field
// splits a transmission through the sheet and a reflection of the room.
// The lantern, the fold and the virtual camera stay in the same space.
export const PRISM_CURTAIN = SPECTRAL_LIGHT + FILM_PIXEL + RETURN_LIGHT + glsl`
  // Map the two projected ray differentials into texels. A mirrored
  // source can cross much more glass per pixel than a transmitted one.
  // Do this before sampling so the level stays stable within a quad.
  vec3 dichroicRoom(vec2 v,mat2 rayMap,float diffusion) {
    vec2 pole=inversesqrt(vec2(0.831)+v*v);
    vec2 st=vec2(0.5)+vec2(0.491,-0.491)*v*pole;
    vec2 size=vec2(textureSize(u_material,0));
    vec2 scale=0.491*0.831*size*pole*pole*pole*opticalPixel();
    vec2 dx=rayMap[0]*scale,dy=rayMap[1]*scale;
    float blur=length(vec2(diffusion,filmPixel()))*max(size.x,size.y);
    float footprint=dot(dx,dx)+dot(dy,dy)+blur*blur;
    return textureLod(u_material,st,0.5*log2(max(1.0,footprint))).rgb;
  }
  // Project d(x,y,1) onto the tangent plane of a unit vector.
  mat2x3 tangentMap(vec3 direction,mat2 slope) {
    vec3 x=vec3(slope[0],0),y=vec3(slope[1],0);
    return direction.z*mat2x3(x-direction*dot(x,direction),y-direction*dot(y,direction));
  }
  // A long softbox and its coloured return behind the curtain.
  // Integrate the luminous strips in the projected direction instead
  // of magnifying the edge of a few bright texels across the sheet.
  float curtainBand(float d,float width,vec2 gradient) {
    float footprint=opticalPixel()*length(gradient);
    float scale=inversesqrt(width*width+footprint*footprint);
    return width*scale*bell(d*scale);
  }
  vec3 studioStrips(vec2 ray,mat2 rayMap,float frost) {
    vec2 pole=inversesqrt(vec2(0.831)+ray*ray);
    vec2 v=0.491*ray*pole;
    vec2 scale=0.491*0.831*pole*pole*pole;
    mat2 lens=mat2(scale.x,0,0,scale.y)*rayMap;
    // Project the three bright strips on the measured glass. The
    // upper white return lifts off the cyan seam on the curved face.
    vec2 lead=vec2(-0.555,1.0);
    float turnUp=max(0.0,v.x+0.179);
    vec2 rear=vec2(-0.55-4.61*turnUp,1.0);
    vec2 amber=vec2(-1.531,1.0);
    float a=dot(v,lead)-0.008;
    float b=v.y-0.55*v.x-0.275-2.305*turnUp*turnUp;
    float c=dot(v,amber)+0.651;
    float blue=bell((v.x+0.173)/0.337);
    float warm=bell((v.x-0.297)/0.137);
    float upper=bell((v.x+0.063)/0.23);
    float ribbon=curtainBand(a,0.009+frost,lead*lens);
    float slit=curtainBand(b,0.024+frost,rear*lens);
    float rim=curtainBand(c,0.021+frost,amber*lens);
    vec3 strip=vec3(0.011,0.197,0.317)*bell((a-0.053)/0.087)*blue;
    strip+=vec3(0.053,0.531,0.697)*ribbon*blue;
    strip+=vec3(0.713,0.319,0.071)*bell((v.x+0.157)/0.071)*ribbon;
    strip+=vec3(0.639,0.67,0.727)*slit*upper;
    strip+=vec3(0.219,0.237,0.261)*bell((b-0.023)/0.071)*upper;
    strip+=vec3(0.391,0.183,0.067)*warm*(0.29*bell(c/0.073)+rim);
    return strip;
  }
  // Integrate the bright thread over a lens footprint, even when
  // the projected width falls between two samples on a small preview.
  float creaseLight(float d,float w) {
    float aa=1.591*opticalPixel();
    float scale=inversesqrt(w*w+aa*aa);
    return w*scale*bell(d*scale);
  }
  vec3 curtainLight(vec3 source,vec3 cool,vec3 warm,vec3 tint,vec3 lamp) {
    vec3 shade=cool*source.b+warm*source.r+tint*source.g*0.879;
    float glint=min(source.r,min(source.g,source.b));
    return shade+lamp*glint*glint*0.797;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.317,1.071);
    vec2 lift=lampOrbit(u_seed.x+1.71,t,travel);
    vec2 sway=lampOrbit(u_seed.z-0.37,returnPhase(t),travel);
    vec2 p=gelPoint(fn);
    float fit=clamp(u_resolution.x*0.939/u_resolution.y,0.477,1.0);
    float pitch=fit*u_p.x;
    float bias=u_p.z*fit;
    float amplitude=u_p.y*fit;
    float wave=3.47*p.y+1.417*p.x+u_seed.w+1.317*lift.x;
    float tide=2.13*p.x-2.51*p.y+u_seed.y+1.137*sway.y;
    float overlap=0.297+0.213*u_complexity;
    // Derivatives of the bias-cut fabric give the actual local pitch.
    float at=p.x+bias*p.y+amplitude*(sin(wave)+overlap*cos(tide));
    vec2 axis=vec2(1,bias)+amplitude*(cos(wave)*vec2(1.417,3.47)-overlap*sin(tide)*vec2(2.13,-2.51));
    float phase=TAU*at/pitch+u_seed.x;
    float fold=0.717*sin(phase)+0.317*sin(2.0*phase+0.671*sway.x);
    float drift=2.937*p.x-1.337*p.y+0.719*lift.y;
    float twist=0.139*sin(drift);
    vec3 normal=normalize(vec3((fold+twist)*axis+vec2(0.0,0.191*cos(drift)),1));
    vec3 view=normalize(vec3(-p*0.571,1));
    vec3 reflectRay=reflect(-view,normal);
    vec3 ray=refract(-view,normal,0.671);
    float facing=clamp(dot(normal,view),0.0,1.0);
    float fresnel=0.043+0.957*pow(1.0-facing,5.0);
    float crease=sin(phase*0.5)*pitch/(3.141593*max(0.23,length(axis)));
    float edge=u_p.w*fit;
    float ridge=creaseLight(crease,0.381*edge);
    float iris=creaseLight(crease,0.101*edge);
    float soft=bell(crease/(edge*1.173));
    float fall=0.5+0.497*sin(2.113*p.x-2.539*p.y+1.471*lift.x+u_seed.z);
    // Transport the derivative of the bias cut through both interfaces.
    // Matrices have one column per axis of the projected film plane.
    vec2 swell=vec2(1.417,3.47),crossing=vec2(2.13,-2.51);
    mat2 hessian=-amplitude*(sin(wave)*outerProduct(swell,swell)
                      +overlap*cos(tide)*outerProduct(crossing,crossing));
    float dFold=0.717*cos(phase)+0.634*cos(2.0*phase+0.671*sway.x);
    vec2 skew=vec2(2.937,-1.337);
    vec2 dSlope=axis*(TAU*dFold/pitch)+0.139*cos(drift)*skew;
    mat2 slopes=outerProduct(axis,dSlope)+(fold+twist)*hessian;
    slopes-=outerProduct(vec2(0.0,0.191*sin(drift)),skew);
    mat2x3 dn=tangentMap(normal,slopes);
    mat2x3 dv=tangentMap(view,mat2(-0.571));
    float cosine=dot(normal,view);
    vec2 change=normal*dv+view*dn;
    mat2 n=mat2(dn),v=mat2(dv);
    mat2 reflectionMap=2.0*(outerProduct(normal.xy,change)+cosine*n)-v;
    float eta=0.671;
    float projected=sqrt(1.0-eta*eta*(1.0-cosine*cosine));
    float loss=eta*cosine-projected;
    mat2 rayMap=-eta*v+loss*(n-(eta/projected)*outerProduct(normal.xy,change));
    vec2 creaseSlope=cos(0.5*phase)*normalize(axis)-crease*(axis*hessian)/dot(axis,axis);
    vec2 softness=-2.0*soft*crease*creaseSlope/(1.173*1.173*edge*edge);
    mat2 shiftMap=mat2(0.293,0,0,-0.213)*
      ((0.831+0.31*soft)*rayMap+0.31*outerProduct(ray.xy,softness));
    mat2 screenMap=mat2(1.03,0,0,1.791);
    mat2 front=mat2(1.27,0,0,1.59)*reflectionMap+0.619*screenMap;
    mat2 focus=screenMap+1.471*rayMap;
    // Curvature remains at a stationary point of the projected ray.
    // Average a small cone of neighbouring normals even there, to
    // avoid a thin over-sharp strip sliding through an otherwise
    // frosted image of the room.
    float curvature=TAU*dot(axis,axis)*normal.z*normal.z/pitch;
    float aperture=opticalPixel()*curvature;
    float roughness=0.0047+0.0091*fall*fall;
    float diffusion=0.0077+0.0073*fall*fall;
    float ground=length(vec2(diffusion,0.227*aperture));
    float silver=length(vec2(roughness,0.57*aperture));
    float angular=opticalPixel()*sqrt(dot(dn[0],dn[0])+dot(dn[1],dn[1])+0.137*curvature*curvature);
    vec2 screen=p*vec2(1.03,1.791);
    vec2 backdrop=screen+vec2(0.51*sway.x,0.31*lift.y);
    vec2 flash=reflectRay.xy*vec2(1.27,1.59)+0.619*screen+vec2(0.73*lift.x,0.39*sway.y);
    vec3 reflection=dichroicRoom(flash,front,silver);
    vec2 shift=ray.xy*vec2(0.293,-0.213)*(0.831+0.31*soft);
    vec2 bent=backdrop+1.471*ray.xy;
    vec3 softbox=vec3(studioStrips(bent-shift,focus-shiftMap,ground).r,
                      studioStrips(bent,focus,ground).g,
                      studioStrips(bent+shift,focus+shiftMap,ground).b);
    vec3 transmission=mix(softbox,dichroicRoom(bent,focus,ground*1.73),0.191);
    vec3 copper=gel(u_pal[2]),rose=gel(u_pal[1]);
    vec3 violet=dispersed(rose,-1.273);
    vec3 ice=dispersed(rose,-2.017);
    vec3 gold=gel(u_pal[3]);
    vec3 white=lampColour();
    vec3 dye=mix(violet,rose,fall*fall);
    vec3 polar=mix(ice,gold,0.5+0.493*sin(drift+u_seed.z+1.719*sway.y));
    float wings=smoothstep(0.039,0.511,abs(fn.x-0.5));
    float arc=bell(2.39*(p.y-0.319*sin(2.17*p.x+u_seed.z+0.91*sway.x)));
    vec3 behind=curtainLight(transmission,mix(ice,dye,0.617),copper,rose,white);
    vec3 face=curtainLight(reflection,polar,gold,dye,white);
    vec3 sky=mix(violet,rose,0.5+0.47*sin(tide));
    vec3 body=sky*(0.013+0.057*arc)+dye*(0.009+0.037*soft);
    body+=behind*(0.219+0.337*arc)*(1.0-fresnel);
    body+=face*(0.073+0.579*fresnel+0.41*ridge);
    vec3 light=normalize(vec3(-0.47+0.337*lift.x,0.293+0.19*sway.y,0.91));
    float power=47.0/(1.0+89.0*angular*angular);
    float fire=pow(max(0.0,dot(normal,normalize(view+light))),power)*sqrt(power/47.0);
    float grain=brush(vec2(23.1*at,5.93*p.y)+u_seed.xy);
    float fleck=brush(vec2(61.1*at,18.913*p.y)+u_seed.yz);
    float span=length(vec3(axis,0.267))*opticalPixel();
    float coarse=1.0-smoothstep(0.149,0.319,23.1*span);
    float detail=1.0-smoothstep(0.053,0.147,61.1*span);
    float mineral=exp2(0.051*grain*coarse+0.049*fleck*detail);
    body*=mineral;
    mat2 bend=mat2(0.13*hessian[0].y,-0.37*n[0].x,0.13*hessian[1].y,-0.37*n[1].x);
    vec3 second=dichroicRoom(flash+vec2(0.13*axis.y,-0.37*normal.x),front+bend,silver);
    vec3 rim=curtainLight(second,ice,copper,polar,white);
    float gleam=creaseLight(crease+0.477*edge,edge*0.073)+creaseLight(crease-0.477*edge,edge*0.073);
    body+=rim*(0.097+0.139*fire)*arc;
    vec3 caustic=mix(dye,white,0.193)*fire*(0.037+0.337*arc);
    caustic+=mix(rose,copper,fall)*ridge*(0.017+0.139*arc);
    caustic+=gleam*(0.173*polar+0.597*rim);
    caustic+=mix(polar,white,0.131)*iris*(0.079+0.141*arc+0.631*peak3(face));
    return negativeLight(body*(0.193+1.473*wings),caustic*(0.157+1.617*wings),fn);
  }
`;
