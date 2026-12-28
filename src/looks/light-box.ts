// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { SPECTRAL_LIGHT } from './spectral-light.js';

// A coloured strip light with a long frosted diffuser, a narrow white
// return and a darker flag. Sample this same room through every facet.
const SOFT_BOX = SPECTRAL_LIGHT + glsl`
  vec3 stripLight(float ray,float spread,vec3 gelA,vec3 gelB,vec3 source){
    float smoothRay=ray/(0.173+spread);
    float soft=bell(smoothRay);
    float side=bell((ray+0.371)/(0.071+spread));
    float sheen=grazing(0.019-ray,0.017+spread,0.071+spread);
    float flag=1.0-0.841*bell((ray+0.149)/(0.063+spread));
    vec3 guide=gelA*(0.031+0.237*soft+0.437*side);
    guide+=gelB*(0.017+0.153*bell((ray-0.417)/0.317));
    return guide*flag+source*sheen*0.369;
  }
  vec2 boxOrbit(vec2 uv){
    float tall=1.0-smoothstep(0.57,1.53,u_resolution.x/u_resolution.y);
    return gelPoint(uv)*vec2(1.0+0.99*tall,1.0);
  }
  float aperture(vec2 fn){
    float zone=length((fn-vec2(0.5))*vec2(1.131,2.21));
    return 0.231+0.819*smoothstep(0.17,0.671,zone);
  }
`;

// Large slivers of cut glass crossing a strip of light. Work in the
// plane of the polished table. The four uneven cuts each have their
// own incidence angle and ray into the room.
export const SHARDS = SOFT_BOX + glsl`
  struct Loft {
    vec3 blue;
    vec3 berry;
    vec3 fire;
    vec3 white;
    vec2 key;
    vec2 fill;
    float blur;
  };

  vec3 facetRay(vec2 slope,vec2 p,vec2 hit,float thick,float roll,Loft room){
    vec3 normal=normalize(vec3(slope,1.0));
    vec3 view=vec3(0,0,-1);
    vec3 clear=refract(view,normal,1.0/1.557);
    vec3 front=reflect(view,normal);
    float rim=1.0-normal.z;
    float fresnel=0.049+0.951*rim*rim*rim*rim*rim;
    vec2 axis=vec2(0.971,0.423);
    float plane=dot(axis,p)+0.349*room.key.x+0.31*roll;
    float rake=0.739*dot(hit,vec2(0.57,1.1));
    float offset=plane+rake;
    float reflection=dot(front,vec3(axis,0.39));
    vec3 reflected=stripLight(reflection+offset,room.blur,room.fire,room.blue,room.white);
    // A ray travelling to the silvered back has to cross the wedge
    // twice. A small angular separation splits the reflected source.
    float path=2.0*thick/(-clear.z);
    vec2 foot=hit+path*clear.xy;
    float glass=dot(clear.xy,vec2(-0.917,1.361));
    float shift=0.073*rim+0.31*path;
    float through=glass+dot(foot,vec2(1.413,0.931))+0.131*p.y-0.293*room.fill.y+0.391*roll;
    vec3 cool=stripLight(through+shift,room.blur,room.blue,room.berry,room.white);
    vec3 warm=stripLight(through-shift,room.blur,room.fire,room.berry,room.white);
    float tilt=dot(foot,vec2(-3.31,0.371))+glass-0.59*room.fill.x;
    float band=bell((tilt+0.331)/0.379);
    vec3 beam=mix(warm,cool,0.473+0.397*sin(tilt*4.17+roll));
    beam+=room.berry*(0.029+0.219*band);
    float streak=0.017+room.blur;
    float carry=0.017/streak;
    vec3 echo=room.blue*bell((tilt+shift)/streak)+room.fire*bell((tilt-shift)/streak);
    beam+=echo*carry*(0.073+0.637*u_complexity);
    float image=dot(foot,vec2(2.17,0.317))-0.519*glass-0.139*room.key.y;
    float caustic=grazing(image,0.013+room.blur,0.073+room.blur);
    float shadow=1.0-0.69*bell((image-0.079)/(0.051+room.blur));
    vec3 fan=mix(room.blue,room.fire,smoothstep(-0.019,0.073,image));
    beam=beam*shadow+fan*caustic*carry*(0.091+0.337*band);
    vec3 transmission=exp(-max(vec3(0.0),vec3(1.0)-room.berry)*path*7.317);
    return reflected*(0.57+1.91*fresnel)+beam*transmission*(1.0-fresnel);
  }

  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.233,1.037);
    vec2 m=lampOrbit(u_seed.x+2.217,t,travel);
    vec2 n=lampOrbit(u_seed.z+1.173,-t,travel);
    vec2 p=framePoint(fn);
    float ratio=u_resolution.x/u_resolution.y;
    float wide=max(0.0,ratio-1.791);
    float tall=1.0-smoothstep(0.473,1.79,ratio);
    float aa=opticalPixel();
    // Tighter spacing and narrower cuts at higher repeat counts. The
    // softest layers enter gradually as the complexity control rises.
    float scale=3.6/max(u_p.x,0.01);
    vec3 pigment=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 iris=dispersed(u_pal[1],-0.937),gold=gel(u_pal[3]),white=lampColour();
    vec2 air=turn(0.637)*(p+vec2(0.031*m.y,0.041*n.y))*vec2(2.793,0.413);
    float haze=grainField(air,2.171)+0.37*grainField(air,9.93)+0.17*grainField(air,23.71);
    float upper=spot((p-vec2(-0.531-0.31*wide+0.191*m.x,0.43))*vec2(2.113,4.71));
    float lower=spot((p-vec2(0.631+0.319*wide+0.19*n.y,-0.493))*vec2(2.531,3.639));
    float shaft=bell((p.x-0.711*p.y+0.339*m.x-0.479+0.097*haze)/0.193);
    vec3 c=iris*(0.019+0.219*upper)+copper*(0.009+0.17*lower)+pigment*(0.009+0.179*shaft);
    c*=0.83+0.37*haze;
    vec3 shine=vec3(0);
    for(int i=0;i<10;i++){
      float k=float(i),f=k/9.0,side=i%2==0?1.0:-1.0;
      vec2 seed=hash22(vec2(k+0.391,u_seed.y));
      float lift=sin(1.731*k+0.917*m.x-0.59*n.y);
      float tumble=0.39*m.x+0.217*n.y+0.39*lift;
      float layer=smoothstep(0.0,0.43,f+u_complexity-0.13);
      float depth=(0.337+0.663*f)*layer;
      if(layer==0.0)continue;
      float focus=0.049*(1.0-smoothstep(0.0,0.751,f))+0.013*smoothstep(0.91,1.0,f);
      float px=length(vec2(1.271*aa,focus));
      float angle=0.671+0.083*side+0.331*(seed.y-0.5)+0.119*tumble;
      float bank=fract(0.337*floor(k*0.5)+0.13+0.139*seed.x);
      bank=0.47+(bank-0.47)*scale;
      float reach=min(1.0,0.179+0.437*ratio);
      vec2 center=vec2(side*((0.319+0.519*bank)*reach+wide*(0.231+0.331*bank)),0.393*(seed.y-0.5)+side*0.031);
      center+=depth*vec2(0.053*m.x-0.031*n.x,0.137*lift+0.063*m.y);
      vec2 q=turn(angle)*(p-center)*side;
      float width=(0.103+0.069*seed.y)*u_p.y*scale*(0.49+0.63*depth)*(1.0-0.391*tall);
      float cut=0.079+0.221*seed.x+0.079*tumble-0.137*tall;
      float limit=width*1.39+0.163+2.0*focus;
      if(abs(q.x)>limit)continue;
      vec3 dyeRay=dye(iris,copper,0.139+0.737*seed.y);
      // Streaks from the narrow end of the prism dissolve into the
      // air behind it. Keep the falloff continuous across the bound.
      float deflect=q.x-width*0.931-0.117*q.y+0.021*haze+0.039*lift;
      float spread=0.027+focus+0.117*abs(q.y);
      float flash=bell(deflect/spread)*0.037/spread;
      float scatter=1.0-smoothstep(0.37*limit,limit,abs(q.x));
      float strip=bell((q.y+0.139*lift-0.137*n.x)/0.361);
      float pool=scatter*strip*(0.39+0.213*haze)*layer;
      c+=(dyeRay*flash+iris*0.169*bell((deflect+0.149)/0.219))*pool;
      float lean=0.039+0.061*lift;
      float edge=q.x+lean*q.y;
      float point=0.41+0.39*seed.y;
      float rake=1.079+1.179*seed.x;
      float bottom=q.y+cut-rake*q.x;
      float top=0.69+0.191*seed.y-q.y-1.19*q.x;
      vec4 dist=vec4(width+edge,width-edge,bottom*inversesqrt(1.0+rake*rake),top*0.643);
      float edgeDist=min(min(dist.x,dist.y),min(dist.z,dist.w));
      if(edgeDist < -px)continue;
      float cover=smoothstep(-px,px,edgeDist);
      float roll=0.639*sin(3.171*k+0.773*m.y)+0.269*n.y;
      vec4 slopes=vec4(0.791+0.417*roll,1.073-0.691*roll,1.331+0.439*lift,0.789+0.513*point);
      vec4 surfaces=dist*slopes;
      float z=min(min(surfaces.x,surfaces.y),min(surfaces.z,surfaces.w));
      // Filter light from the adjacent faces over the same footprint
      // as the silhouette. A normal halfway between faces can reveal
      // a completely different lamp when a corner crosses a pixel.
      vec4 delta=surfaces-z;
      vec4 weight=1.0-smoothstep(vec4(0),px*(slopes+1.013),delta);
      weight/=dot(weight,vec4(1));
      float thick=max(0.0,z);
      Loft room=Loft(iris,dyeRay,copper,white,m,n,focus*1.37);
      vec3 ray=vec3(0);
      if(weight.x>0.0)ray+=weight.x*facetRay(slopes.x*vec2(-1,-lean),p,q,thick,roll,room);
      if(weight.y>0.0)ray+=weight.y*facetRay(slopes.y*vec2(1,lean),p,q,thick,roll,room);
      if(weight.z>0.0)ray+=weight.z*facetRay(slopes.z*normalize(vec2(rake,-1)),p,q,thick,roll,room);
      if(weight.w>0.0)ray+=weight.w*facetRay(slopes.w*normalize(vec2(1.19,1)),p,q,thick,roll,room);
      float arc=bell((q.y-0.191*tumble-0.21*q.x+0.071)/0.311);
      float high=bell((q.y-0.217*m.x+0.193*lift)/0.113);
      float gleam=0.173+0.693*arc+0.671*high+0.319*peak3(ray);
      // Penumbra filters the profile at opticalPixel(). Place its
      // maximum on the inside of the bevel, clear of the silhouette.
      float rim=penumbra(edgeDist-0.737*px,0.0021+focus)*0.0021/(0.0021+focus);
      float ghost=penumbra(edgeDist-0.013,0.0031+focus)*0.0031/(0.0031+focus)*u_complexity;
      // A sliver of the soft box along a ridge. The eye follows it
      // into the colour, then back out as the lamp slides across.
      vec4 profile=smoothstep(vec4(0),(0.0041+1.39*px)*(slopes+1.23),delta);
      float ridge=1.0-2.0/(1.0+dot(vec4(1.0)-profile,vec4(1.0)));
      float path=q.y-0.091*q.x+0.371*m.y-0.437*seed.x+0.519*lift;
      float glow=0.029+0.391*bell(path/0.239)+1.691*bell((path+0.037)/0.073);
      float bloom=bell((path+0.037)/0.183);
      float fire=bell((q.x-0.217*q.y+0.019*roll)/0.169)*bloom;
      float lip=0.0041/(0.0041+px);
      vec3 facet=mix(iris,gold,point)*0.171*ghost+mix(dyeRay,white,0.41)*(1.031*rim+1.519*lip*ridge*glow);
      facet+=dyeRay*0.141*bell(edgeDist/(0.023+focus));
      facet+=mix(dyeRay,white,0.21)*fire*(0.219+0.173*roll);
      float signal=cover*depth;
      ray*=0.957+0.043*grainField(q,137.31);
      float film=0.391+0.877*smoothstep(0.013,0.53,peak3(ray));
      c=mix(c,ray*film+c*0.19,signal);
      // Transmit the low-frequency room light through the next
      // crystal. Strongly attenuate the crisp rims behind the cut.
      shine=shine*(1.0-0.981*cover*smoothstep(0.0,0.827,depth))+facet*gleam*signal;
    }
    float gate=aperture(fn);
    return negativeLight(c*gate,shine*gate,fn);
  }
`;

// A stack of smoked filters. The image retained through a filter
// depends on distance through its coating. Catch the strip box again
// in the polished lip a few millimetres below the first reflection.
export const PLANES = SOFT_BOX + glsl`
  // Rays from the moving sheets pass through a single lamp house.
  // Outside its aperture let the signal fade to black; a hard clamp
  // would extrude the end of the source into the edge of the stage.
  vec3 reflectorAt(vec2 p,float focus,float spread) {
    vec2 size=vec2(textureSize(u_material,0));
    vec2 st=p*vec2(size.y/size.x,-1.0);
    float fall=1.0-smoothstep(0.37,0.497,max(abs(st.x),abs(st.y)));
    float radius=length(vec2(size.y*0.931*opticalPixel(),size.y*focus+spread));
    float lod=log2(max(1.0,0.571*radius));
    vec2 a=radius*vec2(0.369,0.137)/size,b=radius*vec2(0.137,-0.369)/size;
    vec3 light=textureLod(u_material,0.5+st+a,lod).rgb+textureLod(u_material,0.5+st-a,lod).rgb;
    light+=textureLod(u_material,0.5+st+b,lod).rgb+textureLod(u_material,0.5+st-b,lod).rgb;
    return light*(0.25*fall);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.231,1.067);
    vec2 m=lampOrbit(u_seed.y+2.591,t,travel);
    vec2 n=lampOrbit(u_seed.w+1.217,-t,travel);
    float ar=u_resolution.x/u_resolution.y;
    float span=max(0.0,ar-1.89);
    float wide=smoothstep(1.91,4.79,ar);
    float tall=1.0-smoothstep(0.49,1.37,ar);
    float zoom=(1.0+0.29*tall)/(1.0+0.137*span);
    vec2 p=framePoint(fn)*zoom;
    vec3 violet=gel(u_pal[1]),copper=gel(u_pal[2]);
    vec3 blue=dispersed(u_pal[1],-0.991),pale=lampColour();
    float roof=spot((p-vec2(-0.39+0.271*m.y,0.517))*vec2(2.53,4.913));
    float bed=spot((p-vec2(0.531+0.311*n.y,-0.493))*vec2(2.17,3.971));
    vec3 c=blue*(0.017+0.139*roof)+copper*(0.019+0.219*bed);
    vec3 film=gel(u_pal[3]);
    vec2 world=framePoint(fn);
    // The unfocused sources are wider than the texture filter. Use
    // their optical profiles directly to keep long diagonals smooth.
    float pool=bell((world.x+0.79+0.417*span+0.21*m.x)/(0.517+0.11*span));
    float shaft=world.y-0.277*p.x-0.119*n.y-0.171;
    float side=bell((world.y+0.391*p.x+0.27*m.y-0.171)/0.213);
    vec3 wing=stripLight(shaft,0.061,blue,copper,mix(pale,blue,0.719*wide));
    c+=pool*(wing*(0.237+0.157*wide)+mix(violet,film,0.31)*side*(0.171+0.107*wide));
    c+=mix(copper,violet,0.471)*bell((world.y-0.119*p.x+0.197*m.x)/0.231)*0.039;
    vec3 caustic=vec3(0);
    float aa=0.917*opticalPixel()*zoom;
    float scale=u_p.x*(0.793+0.411*u_complexity)/3.0;
    for(int i=0;i<7;i++){
      float k=float(i),z=k/6.0,hand=i%2==0?1.0:-1.0;
      float phase=0.493+1.131*k;
      float axis=hand*(0.231+0.413*z)+0.191+0.139*cos(phase+0.371*n.y);
      vec2 camera=vec2(0.247*m.x,0.137*n.y)*(z-0.27);
      vec2 q=turn(axis+0.13*m.y*z)*(p-camera);
      float lift=0.147*sin(phase+0.671*m.y)+0.057*n.x;
      float gap=0.279+0.393*z;
      // Two more distant panes cross the opposite wing of the stage.
      float sideMount=(i==1||i==2)?-hand:hand;
      float y=q.y-sideMount*(lift+gap/scale);
      float width=(0.291+0.137*sin(phase+0.317*m.y))*u_p.y;
      float d=abs(y)-width;
      if(d>0.527)continue;
      float focus=0.017*pow(1.0-z,3.0);
      float px=aa+focus;
      float mask=1.0-smoothstep(-px,px,d);
      float sweep=q.x+hand*y*0.873+0.171*k+0.591*m.x-0.37+0.371*n.y;
      sweep+=wide*(0.179+0.331*hand);
      float key=bell(sweep/0.171);
      float warm=0.5+0.49*sin(phase-0.719*n.x);
      vec3 tint=i%2==0?dye(blue,violet,warm):dye(copper,violet,0.271*warm);
      vec3 glass=stripLight(sweep,focus,tint,blue,pale);
      float oblique=0.511+0.347*sin(phase+0.39*m.x);
      float thickness=0.017+0.019*oblique;
      // Sample in the local plane of each polished face. Its return
      // is offset by twice the depth, with opposite handedness.
      float loc=q.x/zoom;
      // Offset the source on the two remote panels as the frame
      // broadens. Avoid scaling the reflection along a single axis.
      float gate=hand*(k-1.71)*0.037*span;
      if(i==1||i==2)gate-=0.47*span;
      float place=sin(1.217*k+0.713*n.y);
      float index=0.37*oblique+0.13*z;
      vec2 rack=vec2(0.231*n.x+0.17*hand-0.137*place,0.037*m.y);
      vec2 plane=vec2((loc-gate)*0.551,y*(0.571+0.317*z)/zoom);
      vec2 ray=turn(hand*(0.337+0.273*place))*plane+rack;
      vec3 spotLight=reflectorAt(ray,focus,0.719);
      vec3 backLight=reflectorAt(ray*vec2(1.0,-1.0)+vec2(index,-2.0*thickness),focus,2.39);
      float image=luma709(spotLight);
      float specular=smoothstep(0.139,0.717,image);
      float scattered=luma709(backLight);
      vec3 amber=mix(film,tint,0.391);
      vec3 violetRay=mix(blue,violet,0.31+0.37*warm);
      vec3 reflectionColour=dye(violetRay,amber,0.5+0.713*(spotLight.r-spotLight.b));
      float edge=1.0-smoothstep(0.0,thickness+px,abs(d));
      float density=0.731+0.211*y/width;
      float reflection=bell((d+0.141*width)/(0.731*width));
      vec3 transmission=exp(-max(0.0,density)*(vec3(1.0)-tint)*(0.453+1.239*oblique));
      vec3 flag=c*transmission*0.891;
      flag+=tint*(0.009+0.103*reflection+0.051*key);
      flag+=glass*(0.213+0.217*edge+0.131*oblique);
      flag+=reflectionColour*image*(0.191+0.617*oblique);
      flag+=mix(blue,tint,0.31)*backLight.b*0.113;
      flag+=mix(copper,amber,0.29)*backLight.r*0.171;
      float rim=penumbra(d+0.003,0.0027+focus);
      float ghost=penumbra(d+thickness,0.0023+focus);
      float shine=0.117+0.871*key+0.393*bell((sweep-0.237)/0.37);
      float area=0.006/(0.006+focus);
      vec3 lip=mix(pale,tint,0.331)*rim*shine*area;
      lip+=mix(copper,tint,warm)*ghost*shine*area*0.437;
      lip+=tint*edge*shine*(0.171+0.557*oblique);
      lip+=glass*bell((d-0.017)/(0.051+focus))*0.171;
      float returnRim=penumbra(d+0.91*thickness,0.00139+focus);
      float seam=penumbra(d+0.617*thickness,0.271*thickness+focus);
      float facet=clamp(-d/thickness,0.0,1.0);
      float outer=1.0-smoothstep(0.0,px,abs(d+0.53*thickness)-0.471*thickness);
      float glint=bell((loc-0.53*n.x+0.71*hand+0.37*k-1.171+0.23*span)/0.227);
      float prism=bell((sweep-0.177-0.371*z)/0.091);
      float edgeKey=0.091+0.43*glint+0.41*key+0.27*prism+0.39*scattered;
      vec3 lightCut=mix(tint,pale,0.13+0.719*pow(facet,4.0));
      flag=mix(flag,lightCut*(0.037+edgeKey*(0.39+0.53*facet)),area*outer*0.79);
      flag*=1.0-0.451*seam*area;
      float edgeScatter=0.021+0.739*specular+1.117*scattered;
      vec3 rimHue=mix(tint,film,0.179+0.417*image);
      lip+=rimHue*(rim*0.717+edge*0.317+1.431*returnRim)*edgeScatter*area;
      lip+=mix(reflectionColour,pale,0.319)*mask*(0.027+0.713*key)*specular;
      lip+=amber*area*scattered*bell((d+0.31*thickness)/(0.171*thickness+px))*0.71;
      float echo=penumbra(d+1.39*thickness,0.0016+0.271*focus);
      float score=penumbra(d-0.001,0.00119+0.417*focus);
      lip+=lightCut*echo*area*edgeKey*0.547;
      lip+=mix(film,pale,0.49)*score*area*(0.213+1.419*prism+1.31*edgeKey);
      lip+=pale*returnRim*area*glint*(0.617+0.713*image);
      lip+=tint*0.29*specular*key*mask;
      float dust=1.0+0.071*grainField(vec2(q.x,y),181.0);
      c=mix(c,flag*dust,mask);
      caustic=mix(caustic,caustic*transmission*0.861,mask)+lip;
    }
    float veil=aperture(fn);
    return negativeLight(0.87*c*veil,caustic*veil*veil,fn);
  }
`;
