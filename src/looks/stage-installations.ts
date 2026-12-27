// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LANTERN_LIGHT } from './spectral-light.js';

// Fixed side-emitting fibres in four banks. An electronic cue pours
// down each one. The camera picks up the edge, a bright pin of light
// and a much broader disc where the signal is out of focus.
export const SIGNAL_RAIN = LANTERN_LIGHT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.13,1.039);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 m=lampOrbit(u_seed.y+2.71,t,travel);
    vec2 n=lampOrbit(u_seed.z-1.31,-t,travel);
    float air=billow(p*vec2(1.97,2.43)+u_seed.zw+0.217*m);
    vec3 violet=dispersed(u_pal[1],0.17);
    vec3 cyan=dispersed(u_pal[2],-0.171);
    vec3 rose=gel(u_pal[3]);
    vec3 key=lampColour();
    float haze=exp2(1.09*air);
    float left=0.53+0.43*sin(3.137*p.x+0.71*air+0.39*n.y);
    vec3 fill=mix(violet,cyan,left);
    vec3 c=fill*haze*(0.017+0.031*left);
    vec3 gleam=vec3(0.0);
    float wing=smoothstep(0.111,0.513,length((fn-0.5)*vec2(0.991,0.861)));
    float energy=0.053+1.13*wing*wing;
    float aspect=u_resolution.x/u_resolution.y;
    float size=mix(0.639,1.0,smoothstep(0.53,1.63,aspect));
    for(int i=0;i<4;i++){
      float k=float(i);
      float density=u_p.x*(1.143-0.249*k)*(0.83+0.271*u_complexity)/size;
      vec2 camera=(m-0.31*n)*(0.0061+0.0091*k);
      vec2 v=turn(u_p.z+0.021*(1.43-k))*(p+camera);
      // A slight convergence in the distance. The reciprocal stays
      // well-behaved even on a triple-wide wall with the camera tilted.
      float vanishing=1.0+0.157*v.y;
      float pitch=max(0.29,vanishing)/density;
      float x=v.x/pitch+u_seed.y+0.719*k;
      // Integrate both neighbours. Their broad falloff can cross a
      // cell boundary, even if the physical fibre cannot.
      for(int j=0;j<2;j++){
        float lane=floor(x-0.5)+float(j);
        vec2 h=hash22(vec2(lane+0.73*k,u_seed.z+13.91*k));
        vec2 g=hash22(vec2(lane+0.17*u_seed.w,k+0.431));
        float offset=x-lane-0.5;
        float gap=(offset-0.117*(g.y-0.5))*pitch;
        float alive=smoothstep(0.237,0.579,h.x+0.119*u_complexity);
        float level=i==0?0.673:(i==1?1.0:(i==2?0.93:0.71));
        float edge=1.0-smoothstep(0.713,0.997,abs(offset));
        float lamp=0.79+0.211*sin(5.79*h.y+1.17*k+0.717*m.x);
        float intensity=alive*lamp*level*edge*energy;
        // The lamp slides through a repeat with a dark rest on both
        // sides. The seam in the coordinate is always outside the trail.
        float space=0.917+0.719*g.y;
        // Limit the cyclic cue modulation to about 13% of the
        // nominal rate. A fluorescent tip always travels down the rail.
        float cycle=t/TAU+(0.0061+0.0131*g.x)*m.y;
        float along=fract(v.y/space+cycle+h.y+u_seed.x+0.13)-0.13;
        float y=along*space;
        float limit=smoothstep(-0.127,-0.061,along)*(1.0-smoothstep(0.59,0.849,along));
        float width=0.00117*(1.0+0.319*k)*(0.61+0.731*g.x)*size;
        float roughness=abs(1.07-k+0.53*(h.y-0.5));
        float blur=0.000631+u_p.w*0.0173*roughness*roughness*(0.191+0.719*g.y);
        float lens=min(0.231*pitch,blur*size);
        // The lens integrates over both the fibre and the pixel.
        float radius=sqrt(lens*lens+width*width+px*px);
        float response=width/radius;
        float d=gap/radius;
        float trail=smoothstep(-1.37*radius,1.37*radius,y)*exp(-max(0.0,y)*6.93/u_p.y)*limit;
        float resolveLens=smoothstep(0.07,0.731,lens/radius);
        float soft=1.0-smoothstep(0.171,1.11,abs(d));
        float core=mix(bell(1.237*d),soft,0.731*resolveLens);
        float wall=bell((abs(d)-0.769)*3.71)*resolveLens;
        float spill=bell(gap/min(2.51*radius,0.337*pitch));
        float flank=bell((gap+0.91*width)/(0.53*radius+px));
        float reflection=bell((v.y+0.571*m.y-0.37*h.x)*3.71);
        float coat=0.019+0.119*reflection;
        // A row of real diodes. Filter away the gaps at a distance,
        // preserving their integrated power across pixel densities.
        float spacing=(0.0091+0.0047*k)*size;
        float rows=v.y/spacing+0.31*h.x;
        float resolve=1.0-smoothstep(0.063,0.217,radius/spacing);
        float detail=1.0-smoothstep(0.061,0.093,radius/spacing);
        float pair=cos(TAU*rows)*0.371+0.103*cos(2.0*TAU*rows)*detail;
        float chips=1.0+resolve*pair;
        float led=(core+0.23*wall+0.191*flank)*(2.17*trail*chips+coat);
        float tinge=smoothstep(0.251,0.759,g.x+0.029*k);
        vec3 light=mix(violet,cyan,tinge);
        light=mix(light,rose,0.171*pow(h.y,4.0));
        c+=light*intensity*(response*led+0.149*spill*(0.051+trail)*haze);
        // Evaluate perspective at the source, so a soft lamp stays
        // circular even when the camera is close to one end of the row.
        float atHead=max(0.29,1.0+0.157*(v.y-y))/density;
        float axis=lane+0.5+0.117*(g.y-0.5)-u_seed.y-0.719*k;
        float dx=v.x-axis*atHead;
        float disc=min(0.231*atHead,blur*size);
        float gapWidth=0.237*atHead;
        float focal=min(gapWidth,1.173*sqrt(disc*disc+width*width)+size*0.00053);
        focal=sqrt(focal*focal+px*px);
        float pupil=length(vec2(dx,y))/focal;
        float aa=0.067+px/focal;
        float circle=1.0-smoothstep(1.0-aa,1.0+aa,pupil);
        float lampGap=length(vec2(dx,y));
        float halo=bell(lampGap/min(2.37*focal,0.391*pitch));
        float silver=bell((pupil-0.89)/(0.179+aa))*resolveLens;
        float pin=bell(pupil*2.11);
        float shine=0.391*circle+0.273*silver+0.197*pin;
        gleam+=mix(light,key,0.071+0.213*pin)*intensity*limit*(0.473+1.31*response)*shine;
        c+=light*intensity*limit*(0.239*halo+0.057*bell(lampGap/min(5.71*focal,0.371*pitch)));
      }
    }
    float wingGain=0.17+0.73*wing;
    return lanternExposure(c,0.731*gleam,fn,1.159)+glintExposure(gleam,fn)*(0.097+0.171*wingGain);
  }
`;

// Convolve each polished edge with its focal and pixel footprint.
const LIT_METAL = LANTERN_LIGHT + glsl`
  float tubeLine(float delta,float size,float blur){
    float scale=inversesqrt(size*size+blur*blur);
    return size*scale*bell(delta*scale);
  }
  float tubeEdge(float delta,float soft,float hard,float blur){
    float width=0.5*(soft+hard);
    float local=mix(soft,hard,smoothstep(-blur,blur,delta));
    float gain=width*inversesqrt(width*width+blur*blur);
    return gain*exp(-delta*delta/(local*local+blur*blur));
  }
`;

// Floating opal glass rings, with the luminous face recessed between
// a pair of polished flanges. Project each inclined ring from its own
// plane, retaining a circular cross-section in close-up.
export const ORBITAL = LIT_METAL + glsl`
  struct Diffuser {
    vec3 colour;
    vec3 reflection;
    float depth;
    float alpha;
    float shade;
  };
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.219,1.047);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.817,4.781,aspect);
    float upright=1.0-smoothstep(0.63,1.57,aspect);
    float px=opticalPixel();
    vec2 p=framePoint(fn);
    vec2 m=lampOrbit(0.17*u_seed.x,t,travel);
    vec2 b=lampOrbit(0.37*u_seed.z+1.71,-t,travel);
    vec3 violet=dispersed(u_pal[1],-0.317);
    vec3 pink=dispersed(u_pal[2],0.217),coral=gel(u_pal[3]);
    vec3 milk=lampColour();
    float fog=billow(p*2.71+0.37*m+u_seed.xw);
    float air=exp2(0.931*fog);
    vec3 ground=mix(violet,pink,0.5+0.43*sin(3.31*p.x+0.37*b.x+fog));
    float edge=smoothstep(0.179,0.521,length((fn-0.5)*vec2(0.917,1.17)));
    vec3 c=ground*air*(0.031+0.043*edge);
    vec3 shine=vec3(0);
    Diffuser rings[4];
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k,u_seed.x));
      float side=i%2==0?-1.0:1.0;
      float phase=1.731*k+0.357*u_seed.y;
      float sweep=swingAt(phase,t,travel);
      float roll=swingAt(0.87+phase,-t,travel);
      // Keep the closest side out of the lyric block. The same
      // installation hangs vertically on a tall screen.
      // All four hoops turn around the same pivot, nested in
      // separate spherical shells so their faces cannot intersect.
      float scaleRig=(0.433+0.567*u_p.x)*(1.0-0.367*upright);
      float spacing=(0.121+0.019*wide)*scaleRig;
      float radius=(0.479+0.157*wide)*scaleRig+spacing*k;
      float alpha=(0.163+0.391*u_p.y)*(1.0+0.317*roll);
      float tilt=alpha*side;
      float yaw=0.319*side+0.451*sweep+0.071*k+1.571*upright;
      float wings=0.427*max(0.0,aspect-1.87);
      vec2 centre=vec2(side*wings+0.057*m.x,0.029*b.y);
      vec2 q=turn(-yaw)*(p-centre);
      float focal=3.37;
      float cosine=cos(tilt);
      float slope=sin(tilt)/focal;
      // Eliminate the perspective divide. This form also works when
      // an extra-wide display includes rays parallel to a ring plane.
      float scale=cosine-slope*q.y;
      vec2 conic=vec2(q.x*cosine,q.y);
      float d=length(conic);
      vec2 radial=conic/max(0.00001,d);
      vec2 grad=vec2(cosine*radial.x,radial.y+slope*radius);
      float distance=(d-radius*scale)/max(0.319,length(grad));
      float aperture=smoothstep(0.151,0.731,d/(radius*cosine));
      float facing=radial.y*sin(tilt);
      float nearSide=0.5-0.5*facing;
      float glassSize=i==1?0.073:(i==0?0.027:(i==2?0.089:0.011));
      glassSize=mix(glassSize,0.031+1.17*glassSize,wide);
      // Perspective foreshortens the same clearance at the back.
      float room=0.473*spacing/(1.0+radius*facing/focal);
      float nominal=u_p.z*glassSize*(0.417+0.719*nearSide);
      float width=room*nominal*inversesqrt(nominal*nominal+room*room);
      float focus=0.00051+0.0097*abs(0.217*k-0.371+0.437*facing);
      float aa=sqrt(px*px+focus*focus);
      float band=1.0-smoothstep(width-aa,width+aa,abs(distance));
      float lens=clamp(distance/max(width,px),-1.0,1.0);
      float z=sqrt(max(0.0,1.0-lens*lens));
      float broad=0.173+0.827*smoothstep(-0.83,0.67,radial.x*side-0.23*radial.y);
      // Travel changes the tempo of the sweep without changing its
      // radius. The reflector cannot disappear halfway through a loop.
      float clock=phase+1.73+t+(0.317-0.39*travel)*sin(t);
      vec2 bulb=vec2(sin(clock),cos(clock));
      float u=dot(radial,bulb);
      float v=dot(radial,vec2(-bulb.y,bulb.x));
      float gate=smoothstep(0.073,0.781,u);
      float wrap=smoothstep(-0.791,0.797,sin(4.171*k+u+1.931*v+1.17*radial.y));
      float slit=bell((v+0.37*lens-0.13*b.y)*4.391);
      float key=gate*bell(v*6.391);
      float moving=gate*bell((v-0.091*facing)*2.317);
      float dark=1.0-0.797*tubeLine(distance+(0.219-0.19*v)*width,0.256*width,aa);
      vec3 rim=mix(violet,pink,wrap);
      vec3 glass=mix(rim,coral,0.097+0.617*moving);
      float strength=0.417+0.617*smoothstep(0.073,0.871,h.y+0.271*u_complexity);
      float zone=smoothstep(-0.713,0.583,0.73*radial.y*side+0.59*v+0.37*m.x);
      float power=u_p.w*strength*(0.071+0.791*edge)*aperture;
      float tint=0.31*broad+0.63*moving+0.071;
      float spill=bell(distance/(1.97*width+0.049));
      float shadow=bell((distance-0.71*width)/(1.53*width+0.019));
      float screen=0.049+0.951*zone;
      // Reflections of two flags crossing the rotating curved surface.
      float softbox=0.5+0.5*dot(radial,vec2(sweep,roll));
      float stripe=tubeLine(distance-(0.43+0.271*cos(2.79*v+side))*width,0.137*width,aa);
      float ricochet=tubeLine(distance+(0.41+0.391*radial.x-0.161*m.y)*width,0.269*width,aa);
      float recess=tubeLine(distance+(-0.383*v+0.089*m.x)*width,0.297*width,aa);
      float sliver=tubeLine(distance+(v+0.117*tint)*width/0.41,0.103*width,aa);
      float dyeStrip=tubeLine(distance+(0.49-0.137*v)*width,0.193*width,aa);
      vec3 metal=rim*(0.021+0.047*z+0.17*slit+0.391*dyeStrip);
      metal*=dark*(0.071+0.831*broad+0.93*moving);
      metal+=mix(coral,rim,0.491)*(0.13*stripe+0.371*ricochet)*(0.117+0.931*key);
      metal+=milk*sliver*(0.031+0.47*gate);
      metal*=1.0-0.89*recess;
      float core=tubeLine(distance-(0.37+0.213*v)*width,0.119*width,aa);
      float shelf=tubeEdge(distance+0.921*width,0.0013,0.109*width,aa);
      float flange=tubeEdge(distance-0.913*width,0.157*width,0.00091,aa);
      // A polished internal face returns a broken line of the
      // moving source. Vary the reflection, keeping the tube still.
      float slight=grainField(vec2(0.039*radial.y,distance),241.0);
      float curve=0.573+0.171*radial.x+0.239*v+0.131*facing;
      float bounce=bell((radial.y-0.371*v+0.19*m.y+0.047*lens)*5.17);
      float fire=tubeLine(distance+width*curve,0.073*width,aa);
      float cut=tubeLine(distance+width*(curve-0.157),0.027*width,aa);
      metal+=glass*(0.213+0.071*slight)*bounce*(0.417+0.491*z);
      float hair=tubeEdge(distance-0.73*width,0.00073,0.00103,aa);
      float contact=band*(0.997-0.019*z);
      vec3 tintPlate=metal*power*contact;
      vec3 aura=glass*power*air*(0.069+0.119*key);
      tintPlate+=aura*(spill+0.47*bell(distance/(0.139+width*2.31)))*tint;
      float surface=0.117+0.831*slit+0.497*zone;
      float cabinet=smoothstep(0.19,0.93,softbox+0.197*v);
      vec3 shineAt=glass*power*surface*(1.13*core+0.511*flange)*(0.031+cabinet+0.871*moving);
      shineAt+=mix(rim,milk,0.137+0.791*key)*power*shelf*(0.173+1.37*tint)*screen;
      shineAt+=milk*key*power*(0.839*flange+0.031*band*z+1.13*core);
      vec3 highlight=mix(rim,milk,0.57+0.31*moving);
      shineAt+=highlight*power*((fire+cut*0.51)*3.71*screen+hair*(0.091+1.37*cabinet))*surface;
      shineAt+=mix(glass,milk,0.73)*power*1.73*bounce*(flange+0.91*core+0.071*dyeStrip*band);
      float shade=1.0-0.479*shadow*aperture;
      rings[i]=Diffuser(tintPlate,shineAt,radius*facing,contact,shade);
      c*=shade*(1.0-contact);
    }
    // The order at one crossing can be the reverse of the order
    // on the far side. Integrate visibility along the actual ray.
    for(int i=0;i<4;i++){
      float visible=1.0;
      float shade=1.0;
      for(int j=0;j<4;j++){
        if(i==j)continue;
        float depth=rings[i].depth-rings[j].depth;
        float closer=smoothstep(-0.071,0.071,depth);
        visible*=1.0-closer*rings[j].alpha;
        shade*=mix(1.0,rings[j].shade,smoothstep(-0.217,0.217,depth));
      }
      c+=rings[i].colour*visible*shade;
      shine+=rings[i].reflection*visible;
    }
    float highlights=0.037+0.311*edge*edge;
    vec3 outLight=lanternExposure(c,shine,fn,1.131)+glintExposure(0.79*shine,fn)*highlights;
    float level=luma709(outLight)/(0.237+0.971*smoothstep(0.219,0.441,abs(p.y)));
    return outLight*inversesqrt(1.0+level*level);
  }
`;

// Consecutive vaulted frames lean in a slow helix. Each crown is cut
// from folded metal with an inset luminous edge. The polished deck
// shows each reflection directly beneath its own pair of feet.
export const LIGHT_VAULT = LIT_METAL + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),travel=boundedTravel(1.217,1.041);
    vec2 m=lampOrbit(0.173*u_seed.y,t,travel);
    vec2 n=lampOrbit(0.291*u_seed.x+1.17,-t,travel);
    float px=opticalPixel();
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.671,1.671,aspect);
    float widthRatio=1.0+0.83*max(0.0,aspect-1.877);
    float extent=mix(0.93,0.641,tall);
    vec2 p=framePoint(fn);
    float air=billow(vec2(3.19,2.371)*p+0.197*m+u_seed.zw);
    float glow=exp2(1.17*air);
    float grain=grainField(vec2(0.117,1.0)*p,311.0);
    float deck=grainField(p*vec2(0.019,1.0),173.0);
    float angle=2.17*p.x+0.37*air+0.53*m.y;
    vec3 left=dispersed(u_pal[1],-0.219);
    vec3 right=dispersed(u_pal[2],0.091);
    vec3 ice=gel(u_pal[3]),white=lampColour();
    float gelMix=0.49+0.461*sin(angle);
    vec3 fill=mix(left,right,gelMix);
    vec3 c=fill*glow*0.041;
    vec3 shine=vec3(0.0);
    float rim=smoothstep(0.131,0.53,length((fn-0.5)*vec2(1.11,1.417)));
    float phase=fract(t/TAU+0.023*m.y+0.319);
    // Only depth determines a frame's shape and lighting. At the
    // handoff, the first and last frames carry no light or opacity.
    for(int i=0;i<9;i++){
      float depth=(float(i)+phase)/9.0;
      float on=smoothstep(0.019,0.39,depth)*(1.0-smoothstep(0.871,0.997,depth));
      float size=0.197*exp(2.217*depth)*(0.317+0.683*u_p.x);
      float lean=u_p.y*(depth-0.531)*0.841+0.171*m.x;
      float rise=0.613-0.091*tall;
      float foot=-rise*size;
      float floorY=p.y+0.033;
      float distanceDown=max(0.0,foot-floorY);
      float reflection=1.0-smoothstep(-0.039-px,0.047+px,floorY-foot);
      // The feet are plumb. Twist bends the crown away from its
      // supports. Near the floor the bend and its derivative vanish,
      // so the real and reflected profiles meet without a kink.
      float roughness=0.19*grain+0.271*deck;
      float refraction=reflection*(0.00049+0.013*distanceDown)*roughness;
      float up=abs(floorY-foot)/size;
      float span=extent+0.097*tall;
      float archY=0.913+0.517*tall;
      float offset=0.053*m.x+0.047*n.x*size;
      float lx=((p.x+refraction)/widthRatio-offset)/size;
      float slopeX=0.731*lean*up/(1.0+up);
      float skew=0.731*lean*(up-log(1.0+up));
      vec2 q=vec2(lx-skew,up-rise);
      float bend=smoothstep(0.0,0.291,abs(q.x)*size);
      // The rounded apex and the tangent into each upright have
      // continuous normals. Project the bevel along the local normal.
      float abscissa=sqrt(q.x*q.x+0.047);
      float shoulder=q.y+0.157;
      float corner=sqrt(shoulder*shoulder+0.039);
      vec2 arc=vec2(abscissa/span+0.317,(shoulder+corner)*0.5*archY);
      float radius=length(arc);
      vec2 normal=arc/radius;
      float nx=normal.x*q.x/(span*abscissa);
      float ny=normal.y*0.5*archY*(1.0+shoulder/corner)-slopeX*nx;
      float jacobian=max(0.137,length(vec2(nx/widthRatio,ny)));
      float d=(radius-1.417)*size/jacobian;
      float groove=0.173*size;
      float tube=0.0087*size*u_p.z;
      float blur=0.00053+0.00391*abs(0.641-depth)+0.129*distanceDown;
      float aa=sqrt(px*px+blur*blur);
      float taper=exp(-distanceDown*(8.73+0.93*roughness));
      float brightness=mix(1.0,(0.39+0.171*roughness)*taper,reflection);
      float coat=smoothstep(-aa,aa,d+0.21*groove)*(1.0-smoothstep(groove-aa,groove+aa,d));
      float sweep=13.91*depth+t+1.17*m.y;
      float side=q.x/sqrt(q.x*q.x+0.091);
      float pan=0.5+0.47*sin(7.73*depth+0.77*side+0.53*bend+0.73*n.y);
      vec3 gelColor=mix(left,right,pan);
      float crest=bell(q.x*2.37);
      float source=0.5+0.5*cos(9.17*depth+1.71*side+1.37*n.y);
      float along=0.61*normal.y+0.391*q.y;
      float run=bell((along-0.371-0.517*cos(sweep+1.71*side))*5.371);
      float top=smoothstep(0.53,0.913,normal.y);
      float gate=0.117+0.731*source+0.271*crest+0.319*top;
      float fillet=0.13+0.731*smoothstep(-0.63,0.53,side*n.y+normal.y);
      float slope=0.51+0.213*sin(sweep-1.113*along+0.471*side);
      float flare=bell((along+0.091-0.61*sin(sweep))*14.37);
      float band=tubeLine(d-slope*groove,0.21*groove,aa);
      float bevel=tubeLine(d-0.901*groove,0.091*groove,aa);
      float wire=tubeLine(d-0.843*groove,0.017*groove,aa);
      float line=tubeLine(d-0.113*groove,tube,aa);
      float trim=tubeEdge(d+0.13*groove,0.0013+0.017*groove,0.137*groove,aa);
      float edge=tubeEdge(d-0.417*groove,0.039*groove,0.071*groove,aa);
      vec3 glass=mix(gelColor,ice,0.053+0.271*run);
      float highlight=gate*(0.091+0.891*run+0.317*top);
      // Cut the annular strip from the same sheet. The azimuth
      // follows the bend and the second axis measures the distance
      // across the strip. The grain stays on the metal as it turns.
      float vane=atan(q.x,0.071+up);
      vec2 materialAt=vec2(0.5+0.231*vane,0.271+0.193*d/groove+0.373*depth);
      vec2 src=vec2(textureSize(u_material,0));
      float spanAcross=0.193*src.y/groove;
      float footprint=max(1.0,max(aa*spanAcross,px*src.x*0.237/size));
      float levelOfDetail=log2(footprint);
      float grainY=luma709(textureLod(u_material,materialAt,levelOfDetail).rgb);
      float density=1.0-smoothstep(0.0029,0.0197,blur);
      float finish=density*clamp((grainY-0.061)*9.17,-0.43,0.83);
      float fleck=density*smoothstep(0.097,0.273,grainY);
      float occlusion=tubeLine(d-0.31*groove,0.059*groove,aa);
      float grade=(0.783+0.171*fillet)*(1.0+1.371*finish);
      float stripe=tubeLine(d+0.061*groove,0.109*groove,aa);
      float brushed=0.057+0.137*bevel+0.173*band+0.217*stripe+0.071*run;
      float gleam=tubeLine(d-(0.731+0.089*sin(sweep-0.71*along))*groove,0.017*groove,aa);
      vec3 material=mix(gelColor,ice,0.053+0.317*band)*brushed*grade;
      material*=1.0-0.719*occlusion;
      material+=mix(gelColor,white,0.29)*run*(0.31*band+0.079*fillet);
      material+=mix(white,gelColor,0.83)*top*(0.043*wire+0.079*edge);
      material+=mix(gelColor,white,0.51)*(0.071+0.91*run)*fleck*(0.37+0.71*band);
      float cavity=bell((d-1.11*groove)/(0.113*size));
      float opacity=on*coat*mix(1.0,0.351*taper,reflection);
      float power=on*u_p.w*brightness*(0.831+0.31*u_complexity)*(0.073+0.997*rim)*(0.59+0.619*depth);
      float halo=bell(d/(0.089*size+0.019));
      float volume=bell(d/(0.37*size+0.091));
      c*=1.0-0.719*cavity*on*brightness;
      c=mix(c,material*power,opacity);
      shine*=1.0-opacity;
      c+=glass*glow*power*(0.071*halo*gate+0.041*volume*highlight);
      c+=glass*glow*power*0.071*bell((floorY-foot)/(0.091+0.17*size))*halo;
      shine+=glass*gate*power*(1.317*line+0.291*trim+0.193*wire);
      shine+=mix(gelColor,white,0.63)*highlight*power*(0.573*edge+0.497*wire);
      shine+=mix(white,ice,0.291)*power*flare*(0.717*bevel+0.791*line);
      shine+=white*power*gleam*(0.031+0.93*run+0.271*flare);
    }
    vec3 light=lanternExposure(c,shine,fn,1.137)+0.43*glintExposure(shine,fn);
    float level=luma709(light)/(0.219+0.71*smoothstep(0.217,0.413,abs(p.y)));
    return light*inversesqrt(1.0+level*level);
  }
`;
