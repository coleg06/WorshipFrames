// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { AURORA_STARS } from './starlight.js';
import { GUSTS } from './location.js';
import type { LookManifest } from '../types.js';

// Two horizontal current paths at the lower edge of the emission layer.
// These anchors are in the camera's film gate. Multiple returns in each
// path let a single view ray pass through several folds at different depths.
const arcs = [
  [
    [-.217,.281, .071,.631, .193,.687, .371,.577, .613,.317, .729,.427, .831,.48, 1.241,.191],
    [-.28,.721, .093,.779, .291,.731, .523,.541, .539,.423, .391,.279, .463,.119, .737,-.271],
  ],
  [
    [-.117,.349, .181,.439, .413,.291, .457,.171, .683,.273, .719,.626, .913,.531, 1.211,.187],
    [.079,.931, .217,.687, .391,.714, .551,.637, .41,.431, .261,.577, .183,.311, .337,.081],
  ],
  [
    [-.27,.583, .051,.659, .239,.553, .427,.387, .681,.263, .844,.379, .979,.51, 1.197,.681],
    [-.263,.177, -.017,.241, .161,.331, .24,.359, .263,.311, .481,.397, .871,.241, 1.121,.437],
  ],
  [
    [-.23,.638, .097,.603, .267,.663, .381,.591, .531,.647, .627,.579, .837,.537, 1.231,.339],
    [-.227,.369, .031,.169, .187,.313, .346,.39, .294,.267, .371,.191, .673,.131, 1.117,-.137],
  ],
  [
    [-.241,.153, .017,.341, .219,.573, .381,.669, .573,.68, .687,.541, .791,.391, 1.271,.291],
    [-.31,.159, .097,.149, .319,.397, .459,.377, .691,.167, .731,.267, .811,.439, 1.213,.581],
  ],
] as const;

const STEPS = 80;
// Cull eight adjacent segments at once. Each extra
// RGB row rules out three spans with one fetch per viewing direction.
const GROUPS = 2 * STEPS / 8;
const INDEX_ROWS = Math.ceil(GROUPS / 3);
const ROWS = 1 + 2 * STEPS + INDEX_ROWS;
const NIGHT = GUSTS + glsl`
  float skyTravel(){return 1.0+gustChange();}
  vec2 skyWind(float t,float start){return gustOrbit(t,start);}
  float skyline(){
    if(place==0)return 0.946;
    if(place==1)return 1.047;
    if(place==2)return 0.811;
    return place==3?0.705:0.921;
  }
  // The projected geomagnetic field. Rays at different altitudes
  // converge toward one point well beyond the lens.
  vec2 pole(){
    if(place==4) return vec2(0.117,0.658);
    // With the lens tilted up between the spruce tops, the rays
    // converge close to the upper border. Keep the pole above even
    // the highest corner of the film gate.
    if(place==1) return vec2(0.137,0.793);
    if(place==2) return vec2(0.257,0.49);
    if(place==3) return vec2(-0.233,0.417);
    return vec2(0.173,0.433);
  }
  float relief(){
    if(place==4) return 0.0;
    if(place==0) return (u_p.y-1.1)/4.7;
    if(place==1) return (u_p.y-0.14)/0.26;
    if(place==2) return (u_p.x-0.09)/0.21;
    return (u_p.x-0.09)/0.22;
  }
  float height(){
    if(place==0||place==1) return u_p.x;
    if(place==2) return 0.239;
    if(place==4) return 1.637*u_p.y;
    return u_p.y;
  }
  float spread(){
    if(place==4) return 0.531*u_p.x;
    if(place==1) return u_p.z*0.12;
    if(place==2) return 0.48+u_p.z*4.01;
    if(place==3) return 0.181+u_p.z*7.47;
    return 1.0;
  }
  float brightness(){
    if(place==4) return 0.747*u_p.z;
    if(place==0) return u_p.z;
    if(place==1) return 1.18*u_p.w;
    if(place==2) return 0.711;
    return 0.81;
  }
  float lens(float aspect){
    float zoom=place==1 ? 0.182 : 0.257;
    return coverage(aspect)*(1.011+relief()*zoom);
  }
  vec2 axis(float aspect){
    float angle=0.5*aspect/(gate*lens(aspect));
    if(place==4)return vec2(max(angle,0.263),min(0.753+0.027*smoothstep(3.97,5.73,aspect),1.0-0.5/lens(aspect)));
    float peak=place==0 ? 0.724 : (place==1 ? 0.284 : (place==2 ? 0.229 : 0.682));
    float goal=place<2 ? 0.702 : 0.527;
    float shift=place==1 ? 0.21 : 0.183;
    float y=mix(goal,0.5,1.0/coverage(aspect))+shift*relief()*relief();
    return vec2(clamp(peak,angle,1.0-angle),min(y,1.0-0.5/lens(aspect)));
  }
  float rise(float aspect){
    return place==4?1.0+0.703*smoothstep(1.91,5.49,aspect):1.0;
  }
`;

const projection = (reflections = '') => glsl`
  // The pole and the portrait crop are both off axis. Project the corners
  // of the film gate onto the current, including the directions sampled
  // by ripples in the inlet and room for the motion of the field itself.
  // The projection is monotonic on each edge while the pole is out of shot.
  vec2 azimuthRange(float aspect){
    vec2 centre=axis(aspect);
    float pitch=0.5/lens(aspect);
    float top=skyline()-centre.y+pitch;
    if(place==4)top=max(top,0.737);
    float up=top*rise(aspect);
    float water=place==4?0.117:(place==0?0.043:0.0);
    ${reflections}
    float pad=water+up*(0.023+0.032*up);
    vec2 edge=(centre.x-0.5)*gate+vec2(-1,1)*(pitch*aspect+pad);
    vec2 high=(edge-up*pole().x)/(1.0-up*pole().y);
    vec2 range=atan(vec2(min(edge.x,high.x),max(edge.y,high.y)));
    return range+vec2(-0.063,0.063);
  }
`;

// A view can bend the two current paths and change their angular width.
// The radiance pass and the visibility test must sample the same curve
// and the same beam width, including for glancing intersections.
type Curtain = {
  bend?: string;
  spreadAngle?: string;
  reflections?: string;
  // A second sheet can carry a different mix of atmospheric emission.
  counterArc?: { density: number; spectrum: string };
};
const profiler = (curtain: Curtain) => `  uniform float u_frameAspect;
#ifdef WF_RGBA8
  float rangeLow=0.0;
  #define WF_PROFILE_ALPHA rangeLow
#endif
  // Each channel has its own gradient on the twilight sky. Find the
  // first edge above the rock face, including pale snow against pale sky.
  // This search costs one pixel per column and is independent of time.
  float ridgeAt(float x) {
    if(place==1) return 1.0;
    float start=place==0?0.591:(place==2?0.468:0.408);
    float stop=place==0?0.91:(place==2?0.727:0.692);
    // The sea and distant snow are twilight blue like the sky. Keep
    // the natural skyline and extinguish the rays above the mist.
    if(place==4)return 0.921;
    // A profile is only a few rows high. Infer the visible height
    // from its full-width columns when matching the landscape mip.
    float pixel=max(u_frameAspect/u_resolution.x,(1.0+0.097*u_cameraSafe)/u_outputRes.y);
    float footprint=place==0?clamp(pixel*941.0/lens(u_frameAspect),1.0,4.1):1.31;
    vec3 clear=landscapeAt(vec2(x,start),footprint);
    float y=start;
    for(int i=0;i<137;i++){
      vec3 v=landscapeAt(vec2(x,y),footprint);
      vec3 jump=clear-v;
      if(max(jump.r,jump.g)>max(0.011,0.131*clear.g)||y>=stop)break;
      clear=mix(clear,v,0.61);
      y+=0.00253;
    }
    float dt=0.001265;
    for(int i=0;i<4;i++){
      vec3 v=landscapeAt(vec2(x,y),place==0?footprint:1.0);
      y+=max(clear.r-v.r,clear.g-v.g)>0.156*clear.g?-dt:dt;
      dt*=0.5;
    }
    return y;
  }
  vec2 current(float s,int index,float time){
    float a=min(6.99997,s*7.0);
    int j=int(a)+index*8;
    float x=fract(a);
    vec2 p0=points[max(index*8,j-1)];
    vec2 p1=points[j];
    vec2 p2=points[j+1];
    vec2 p3=points[min(j+2,index*8+7)];
    vec2 b=0.5*(p2-p0), c=0.5*(p3-p1);
    vec2 q=mix(p1,p2,x*x*(3.0-2.0*x));
    q+=x*(1.0-x)*((1.0-x)*b-x*c);
    float layer=float(index);
    // During a slow or short loop the whole sheet follows the same
    // partial excursion as the small folds and the light they carry.
    float start=0.23*u_seed.x+3.77*layer;
    float storm=time+start;
    float travel=skyTravel();
    float intensity=(0.64+0.49*u_complexity)*(place==3 ? 0.671 : (place==2?0.79:(place==4?0.731:0.91)));
    float w=sin(storm+8.7*s)+0.23*sin(2.0*storm-14.83*s);
    float initial=sin(start+8.7*s)+0.23*sin(2.0*start-14.83*s);
    w=initial+travel*(w-initial);
    float lift=mix(cos(start+6.08*s),cos(storm+6.08*s),travel);
    vec2 wind=skyWind(time,u_seed.z*0.13+layer);
    float eddy=brush(vec2(s*6.87*spread(),1.31*layer)+u_seed.xy+wind*0.68);
    float second=brush(vec2(s*13.24,2.17*layer)+u_seed.wz-0.41*wind);
    float turbulence=place==2?0.55:1.0;
    q.x+=intensity*spread()*(0.051*w+turbulence*0.031*eddy);
    q.y+=intensity*(turbulence*(0.031*eddy+0.014*second)+0.041*lift);
${curtain.bend ?? ''}    if(place==2){
      q.y+=0.461-0.719*u_p.y;
      float lower=max(q.y-0.624,0.0);
      q.y=min(q.y,0.624)+0.081*lower/(0.081+lower);
    }
    else q.y+=0.41*(0.253-height());
    // Lift the spline onto a horizontal electron sheet one altitude unit
    // above the observer. Wind curls in the plane, prior to projection.
    float inv=1.0/max(0.097,skyline()-q.y);
    return vec2((q.x-0.5)*gate,1.0)*inv-pole();
  }
  float halfWidth(float dist,float aa){
    float spreadAngle=${curtain.spreadAngle ?? 'place==2 ? 0.018 : (place==3 ? 0.015 : 0.019)'};
    return 0.017+0.817*spreadAngle*dist+aa;
  }
  float angularPixel(float dist){
    vec2 limits=azimuthRange(u_frameAspect);
    return (limits.y-limits.x)*dist*(1.0+0.309*u_cameraSafe)/min(u_resolution.x,u_outputRes.x);
  }
  // Cull against the same projected endpoints as the radiance pass.
  // Mark a group even for a grazing intersection with just the halo.
  // Hardware interpolation of adjacent flags is a conservative union.
  float visibleSpan(int groupId,vec2 dir,vec2 normal,float time){
    int first=groupId*8;
    int layer=first/segments;
    float start=float(first-layer*segments);
    vec2 a=current(start/float(segments),layer,time);
    for(int k=1;k<=8;k++){
      vec2 b=current((start+float(k))/float(segments),layer,time);
      float lo=dot(a,normal),hi=dot(b,normal);
      float dist=max(0.55,min(dot(a,dir),dot(b,dir)));
      float limit=7.87*halfWidth(dist,angularPixel(dist));
      if(min(lo,hi)<=limit&&max(lo,hi)>=-limit)return 1.0;
      a=b;
    }
    return 0.0;
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    int n=int(gl_FragCoord.y);
`;

const field = (curtain: Curtain) => `    if(n==0){
      float x=axis(u_frameAspect).x+(fn.x-0.5)*u_frameAspect/(gate*lens(u_frameAspect));
      // Broad irradiance reflected in the snow comes from this same
      // arc, including the width and position changes during a loop.
      float spill=0.0;
      for(int j=0;j<16;j++){
        float s=(float(j)+0.5)/16.0;
        vec2 arc=current(s,0,time)+pole();
        float ground=0.5+arc.x/(gate*arc.y);
        spill+=bell((x-ground)*5.663)*smoothstep(0.37,1.42,arc.y);
      }
      float light=1.0-exp(-0.209*spill);
      float y=ridgeAt(x);
#ifdef WF_RGBA8
      float hi=floor(y*255.0);
      return vec3(hi/255.0,light,y*255.0-hi);
#else
      return vec3(y,light,0.0);
#endif
    }
    vec2 range=azimuthRange(u_frameAspect);
    float angle=mix(range.x,range.y,fn.x);
    vec2 dir=vec2(sin(angle),cos(angle));
    vec2 normal=vec2(-dir.y,dir.x);
    if(n<=prefix){
      vec3 flags=vec3(0.0);
      for(int j=0;j<3;j++){
        int g=(n-1)*3+j;
        if(g<groups)flags[j]=visibleSpan(g,dir,normal,time);
      }
      return flags;
    }
    int first=n-1-prefix;
    int layer=first/segments;
    float t=float(first-layer*segments)/float(segments);
    vec2 a=current(t,layer,time);
    vec2 b=current(t+1.0/float(segments),layer,time);
    float lo=dot(a,normal),hi=dot(b,normal);
    float dist=max(0.55,min(dot(a,dir),dot(b,dir)));
    float aa=angularPixel(dist);
    float width=halfWidth(dist,aa);
    if(min(lo,hi)>7.86*width || max(lo,hi)<-7.86*width)return vec3(0.0);
    // Integrate a finite cross-section over the whole segment. Partial
    // hits on either side of a shared edge add up to one. A grazing hit
    // travels farther through the curtain and lights up the fold.
    float span=hi-lo;
    // A ray nearly parallel to the ribbon lights a range of depths.
    // Estimate its centroid through a finite-width Gaussian. The
    // weighted midpoint stays continuous as the incidence changes sign.
    float u=0.5-clamp(0.5*(lo+hi)*span/(span*span+1.49*width*width),-0.5,0.5);
    float l=smoothstep(-width,width,lo);
    float h=smoothstep(-width,width,hi);
    float path=abs(span)>0.0001?abs(h-l)/abs(span):
      0.75/width*max(0.0,1.0-(lo/width)*(lo/width));
    // Diffuse some of the current farther into a faint outer halo.
    // Keep its integral constant across upright and edge-on segments.
    float soft=width*7.86;
    l=smoothstep(-soft,soft,lo);
    h=smoothstep(-soft,soft,hi);
    float halo=abs(span)>0.0001?abs(h-l)/abs(span):
      0.75/soft*max(0.0,1.0-(lo/soft)*(lo/soft));
    path=mix(path,halo,place==3?0.186:0.219);
    float radial=dot(mix(a,b,u),dir);
    if(radial<=0.38)return vec3(0);
    float s=t+u/float(segments);
    vec2 wind=skyWind(time,0.138*u_seed.z);
    vec2 p=vec2(s*9.1+u_seed.x,1.76*float(layer)+u_seed.w);
    float storm=brush(p+wind*0.52);
    float folds=brush(p*3.86+0.47*wind);
    float band=brush(p*8.03-0.56*wind);
    float at=0.73*storm+0.19*folds+0.08*band;
    float light=0.092+1.48*smoothstep(-0.473,0.768,at);
    float phase=12.71*s+u_seed.w+3.12*float(layer);
    float blast=mix(sin(phase),sin(phase+time),min(1.0,skyTravel()));
    light*=0.728+0.389*blast+0.43*bell((s-0.57)*6.74);
    // Fields of precipitating electrons travel with the arc. Filter
    // out fine structure projected into less than a few pixels.
    float pixels=abs(span)*float(segments)/max(aa,0.00001);
    float cluster=brush(vec2(19.39*s,float(layer)*3.27)+0.349*wind+u_seed.xw);
    float fibre=brush(vec2(53.71*s,float(layer)*1.31)+0.231*wind+u_seed.zy);
    float line=brush(vec2(129.81*s,float(layer)*1.97)+0.361*wind+u_seed.yz);
    float rays=1.11*cluster+1.147*fibre*smoothstep(151.0,391.0,pixels)
       +0.53*line*smoothstep(369.0,736.0,pixels);
    float exposure=0.63+u_complexity*0.51;
    float flare=exp2(exposure*(0.19*folds+0.11*band+rays));
    float density=1.0;
    density*=smoothstep(0.0,0.151,min(s,1.0-s))*smoothstep(0.38,0.704,radial);
    if(place==0)density*=layer==0 ? 1.219 : 0.397;
    if(place==1)density*=layer==0 ? 1.08 : ${curtain.counterArc?.density ?? 0.183};
    if(place==2)density*=layer==0 ? 1.41 : 1.137*bell((s-0.317)*5.31);
    if(place==3)density*=layer==0 ? 1.57 : 0.073;
    if(place==4)density*=layer==0 ? 1.173 : 0.563;
    // The red component persists longer. Integrate a wider transverse
    // range, without the fast fine rays that animate the lower green arc.
    float lower=0.123*density*light*flare*min(3.96,length(a-b)*path);
    float upper=0.101*density*(0.227+0.813*light)*min(2.16,length(a-b)*halo);
    float weight=max(0.00001,lower+upper);
    float depth=(1.0+(place==2?0.59:1.0)*(0.009*band+0.024*folds))/radial;
    float w=min(1.0,weight);
#ifdef WF_RGBA8
    // Range needs more precision than an intensity. Interpolate its
    // two bytes independently and reconstruct them linearly below.
    // Keep the two light intensities separate from this distance.
    float d=255.0*clamp(0.343*depth,0.0,1.0);
    rangeLow=fract(d);
    // Keep the same total power cap as the half-float path.
    vec2 power=vec2(lower,upper)*(w/weight);
    return vec3(floor(d)/255.0,sqrt(max(vec2(0.0),power)));
#endif
    // Premultiply range by total emission. An interpolated miss then
    // fades the curtain naturally while preserving the height of the hit.
    return vec3(clamp(0.343*depth,0.0,1.0),lower/weight,upper/weight)*w;
  }
`;

const emission = (curtain: Curtain) => AURORA_STARS + `  vec3 currentLight(vec2 q,float t){
    float up=skyline()-q.y;
    if(up<0.0)return vec3(0);
    // For a wide fjord view place the arc farther out over the inlet
    // so both the current and the islands stay in the lens.
    float aspect=u_resolution.x/u_resolution.y;
    up*=rise(aspect);
    vec2 az=vec2((q.x-0.5)*gate,1.0)-pole()*up;
    // The direction of magnetic north changes across the field of view.
    vec2 storm=skyWind(t,0.14*u_seed.z);
    float arc=brush(q*vec2(3.13,2.71)+0.24*storm+u_seed.zy);
    float wave=brush(q*vec2(5.71,3.77)+arc*0.427-0.23*storm+u_seed.zw);
    az.x+=up*((0.029*up+0.011)*arc+0.0091*wave);
    float h=up/length(az);
    float angle=atan(az.x,az.y);
    vec2 range=azimuthRange(aspect);
    float extent=range.y-range.x;
    float path=(angle-range.x)/extent;
    if(path<=0.0||path>=1.0)return vec3(0);
    // Field-aligned rays are fine structure within the sheet, not
    // discrete strips of it. Vary the curl with altitude before
    // looking up the substructure along the magnetic meridian.
    float line=angle+0.0069*arc+0.0036*wave;
    vec2 ion=vec2(line*23.84+u_seed.y,1.31*up+u_seed.z);
    float pencil=brush(ion+0.72*storm);
    float threads=brush(ion*2.692-1.17*storm+0.47*pencil);
    float ribs=brush(ion*6.317+1.41*storm+0.29*threads);
    float density=min(u_resolution.x,u_outputRes.x)*2.72/extent;
    float resolved=smoothstep(231.0,643.0,density/(1.0+0.381*u_cameraSafe));
    float stripe=pencil*0.717+0.719*threads+0.441*resolved*ribs;
    float beam=brush(vec2(line*5.98,up*0.931)+u_seed.zx+0.71*storm);
    float activity=smoothstep(-0.531,0.571,wave+beam*0.76+arc*0.61);
    float streak=1.369*beam+stripe*(0.59+0.923*activity);
    float ray=exp2(streak*(0.244+u_complexity*0.24)*(place==3?1.34:1.0));
    vec4 pulse=vec4(0.0);
    float curtain=place==2 ? 0.433 : 0.257+1.956*height();
    for(int r=0;r<prefix;r++){
      vec3 visibility=textureLod(u_lightField,vec2(path,(float(r)+1.5)/rows),0.0).rgb;
      for(int j=0;j<3;j++){
        int groupId=r*3+j;
        if(groupId>=groups||visibility[j]<=0.0)continue;
        for(int m=1;m<=8;m++){
          int i=8*groupId+m;
          vec4 f=textureLod(u_lightField,vec2(path,(float(i+prefix)+0.5)/rows),0.0);
          float sum=f.g+f.b;
          if(sum<0.00046)continue;
#ifdef WF_RGBA8
          float depth=max(f.r+f.a/255.0,0.003);
          f.gb*=f.gb;
#else
          float depth=max(f.r/sum,0.003);
#endif
          float nearHeight=0.343*h/depth+0.016*wave+0.005*threads;
          float vertical=curtain*(0.731+0.146*beam+0.156*arc+0.057*pencil);
          float altitude=(nearHeight-1.0)/max(0.071,vertical);
          float falloff=i<=segments?(place==3?0.071:0.086):(place==2?0.117:0.21);
          float green=smoothstep(-falloff,falloff,altitude)*exp2(-2.843*max(0.0,altitude));
          green+=0.13*bell((altitude-0.123)*4.23)+0.097*bell((altitude-0.334)*1.61);
          float crimson=bell((altitude-1.184)*0.843)*smoothstep(-0.36,0.53,altitude);
          float skirt=bell((altitude-0.079)*6.21);
          if(place==0){
            // A brief band of pink nitrogen light follows the
            // low edge of the brightest folds above the lake.
            float strike=i>segments ? 0.0 : smoothstep(0.053,0.497,beam+0.43*pencil+0.377*arc);
            skirt=bell((altitude-0.031)*14.71)*(0.037+1.131*strike);
          }
          float floorLight=smoothstep(-0.091,0.134,altitude);
          float bloom=bell((altitude-0.183)*1.49)*floorLight;
          // At the pass, the distant red storm lights the air
          // between the observer and the base of the curtain.
          if(place==3){
            // The nearest active layer is seen nearly edge-on,
            // through red light from a wide range of distances.
            bloom=bell((altitude+0.813)*0.47);
            crimson=bell((altitude-0.631)*0.691);
            green=bell((altitude-0.271)*1.91);
          }
          green*=smoothstep(-1.46*falloff,0.0,altitude);
${curtain.counterArc?.spectrum ?? ''}          pulse+=vec4(f.g*green,f.b*crimson,f.g*skirt,f.b*bloom);
        }
      }
    }
    float cloud=brush(vec2(angle*3.21,q.y*1.1)+u_seed.xy+0.32*skyWind(t,0.0));
    float brights=exp2(1.51*cloud+0.98*arc+0.34*wave)*ray;
    vec3 polar=mix(vec3(0.186,1.0,0.154),gel(u_pal[1]),0.109);
    vec3 coral=mix(vec3(1.0,0.166,0.401),gel(u_pal[2]),0.103);
    float transmission=place==3?1.0:smoothstep(0.006,0.193,up);
    float body=brights*pulse.x;
    // A long exposure integrates the high-energy red light over a
    // broader patch than the lower, rapidly reacting green layer.
    float wash=0.73+0.39*cloud+0.26*arc;
    float highAir=pulse.y*exp(-0.593*body)*0.739*wash;
    float base=pulse.z*mix(0.691,brights,0.63);
    float fog=pulse.w*wash*0.79;
    if(place==4||place==1){
      // A grazing ray crosses several short spans of the same
      // fold. Limit their combined glare before adding white light.
      body/=1.0+0.469*body;
      base/=1.0+0.391*base;
    }
    vec3 c;
    if(place==0){
      float plume=bell((q.x-0.263+0.117*cloud)*4.73);
      float heat=bell((q.x-0.837+0.113*arc)*6.27);
      vec3 mint=mix(vec3(0.031,1.0,0.297),polar,0.233);
      vec3 pink=mix(vec3(1.0,0.039,0.457),coral,0.297);
      float detail=exp2(0.39*streak);
      float ribbon=(0.77+0.63*plume+0.573*heat)*detail;
      c=mint*(1.927*body*ribbon+0.227*fog);
      c+=pink*base*(0.791+1.391*plume+0.931*heat)*detail;
      c+=vec3(0.43,1.0,0.57)*0.71*body;
      c+=vec3(0.327,0.131,0.769)*highAir*0.879;
      c+=vec3(0.097,0.047,0.317)*wash*0.019;
    }else if(place==1){
      vec3 ice=mix(vec3(0.24,1.0,0.753),gel(u_pal[1]),0.18);
      float high=0.383+0.681*smoothstep(0.137,0.761,up);
      c=ice*(1.983*body+0.63*fog);
      c+=vec3(0.316,0.496,0.963)*highAir*1.36*high;
      c+=mix(vec3(0.691,1.0,0.197),ice,smoothstep(0.39,0.911,q.x))*1.47*base;
      c+=vec3(0.049,0.51,0.712)*0.43*body*high;
    }else if(place==2){
      // Thin, low arc over the ridge. In quiet air the emission
      // from the upper layer is barely visible. Green rays briefly
      // flare in the folds and light a narrow veil above the snow.
      float fan=bell((q.x-0.681+0.091*arc)*3.971);
      vec3 green=mix(vec3(0.071,1.0,0.319),gel(u_pal[1]),0.103);
      vec3 lime=mix(vec3(0.573,1.0,0.147),green,0.491);
      c=green*(1.663*body+0.29*fog)*(0.791+0.47*fan);
      c+=lime*base*(1.813+1.31*fan);
      c+=vec3(0.131,0.46,1.0)*highAir*0.493;
      c+=coral*highAir*0.39*fan;
    }else if(place==4){
      // Blue hour over open water. Long cobalt and lilac rays
      // fan out from the cooler, more active lower curtain.
      float plume=bell((q.x-0.691+0.139*wave)*3.379);
      vec3 sea=mix(vec3(0.079,0.617,1.0),gel(u_pal[2]),0.131);
      vec3 iris=mix(vec3(0.51,0.131,1.0),gel(u_pal[1]),0.137);
      vec3 blue=mix(sea,iris,smoothstep(0.143,0.721,up));
      float column=exp2(0.741*streak+0.369*threads);
      float glow=0.637+0.51*column+0.317*plume;
      float white=smoothstep(0.051,0.537,body+base);
      vec3 edge=mix(vec3(0.063,0.941,0.931),vec3(0.513,1.0,0.931),white);
      c=blue*(1.741*body*glow+0.313*fog)+edge*base*2.317*glow;
      c+=iris*highAir*1.413*glow;
      c+=vec3(1.0,0.257,0.419)*0.319*plume*highAir*column;
    }else{
      // Distant oxygen glow over the pass. Most of the sharp green
      // lower edge is below the summit. A few brighter columns of
      // light extend up from the diffuse, long-lived red emission.
      float flare=0.143+1.27*bell((q.x-0.391+0.139*arc)*4.119);
      float column=exp2(1.47*beam+1.191*pencil+0.731*threads+0.39*resolved*ribs);
      vec3 crimson=mix(vec3(1.0,0.0091,0.079),coral,0.117);
      vec3 violet=mix(vec3(0.297,0.109,1.0),gel(u_pal[2]),0.101);
      float glow=pulse.w*(0.51+0.431*wash)+pulse.y*0.391;
      float upper=bell((up-0.313+0.071*cloud)*3.39);
      float beams=(0.59*pulse.y+0.39*pulse.w)*column;
      float shoot=bell((up-0.239-0.137*beam)*4.37);
      float highlight=bell(7.31*(pencil+0.371*threads-0.517))*shoot;
      beams+=highlight*column*pulse.y*0.571;
      c=crimson*flare*(0.93*glow+0.61*beams);
      c+=violet*(0.29*highAir+0.139*beams)*upper;
      c+=mix(crimson,vec3(1.0,0.417,0.319),0.107)*0.231*body*flare;
      c+=vec3(0.113,0.137,0.379)*base*0.053;
    }
    // A bright field line scatters into all three channels. The thin
    // luminous edges remain visible after the projection exposure.
    float hot=smoothstep(0.133,1.347,body+0.27*base);
    if(place==3)hot*=0.023;
    c+=vec3(0.87,1.0,0.68)*(body+base)*0.387*hot;
    return c*brightness()*transmission;
  }
`;

const SKY = glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=lens(aspect);
    float t=TAU*cycle();
    float aa=filmPixel()/aperture;
    vec2 q=filmGate(fn,aperture,axis(aspect));
    vec2 p=metres(q-0.5);
    vec3 photo=landscapeAt(q,941.0*aa);
    vec3 ridge=texture(u_lightField,vec2(fn.x,0.5/rows)).rgb;
#ifdef WF_RGBA8
    ridge.r+=ridge.b/255.0;
#endif
    float drop=q.y-ridge.r;
    float horizon=1.0-smoothstep(-0.00122-aa,0.0023+aa,drop);
    if(place==1){
      // A needle can be narrower than a texel. Estimate how much of
      // the dusk sky each sample contains, then remove its blue spill
      // before relighting the snow under the aurora. Using the original
      // sky as the foreground colour gives every outline a blue fringe.
      float y=q.y;
      float key=min(0.37,0.104+0.197*y+0.218*y*y);
      float clear=photo.b/key;
      float blue=photo.b-max(photo.r,photo.g);
      float hue=smoothstep(0.004,0.057,blue);
      horizon=smoothstep(0.103,0.847,clear)*hue;
      vec3 snowTint=vec3(0.57,0.836,1.104);
      vec3 ice=snowTint*min(0.057,photo.g)*exp(-3.6*horizon);
      photo=mix(photo,ice,smoothstep(0.004,0.029,photo.b));
    }
    // A silhouette may straddle a source texel. Recover its colour
    // from the first snow sample under the skyline to avoid copying
    // the daylight sky into the edge. Blend once, in the final step.
    if(place==4){
      float openSea=smoothstep(0.097,0.341,q.x);
      float headland=mix(0.829,0.919,openSea);
      float haze=mix(0.133,0.049,openSea);
      // The original coastal sky is brighter than its silhouette.
      // Recover a little more of the sky between the dark summits.
      float rock=smoothstep(0.007,0.035,luma709(photo));
      float clear=mix(rock,1.0,openSea);
      horizon=1.0-smoothstep(headland-haze,headland,q.y);
      horizon+=(1.0-horizon)*clear*(1.0-smoothstep(0.841,0.919,q.y));
    }
    if(place!=1&&place!=4&&abs(drop)<0.006+2.0*aa){
      float stepIn=place==0?0.003+1.63*aa:0.00149+aa;
      vec2 inside=vec2(q.x,max(q.y,ridge.r+stepIn));
      vec3 rock=landscapeAt(inside,941.0*aa);
      photo=min(photo,rock*1.18+0.0031);
    }
    float ice=place==3 ? u_p.w : (place==1 ? 0.417 : 0.743);
    float snow=smoothstep(0.004,0.073,photo.g);
    // Let the sky illuminate the snow face below the mixed edge.
    if(place==0)snow*=smoothstep(0.0,0.003+aa,drop);
    vec3 glacier=mix(vec3(0.31,0.62,0.921),gel(u_pal[1]),0.167);
    if(place==3)glacier=vec3(0.691,0.704,0.637);
    float incident=ice*brightness()*(0.52+1.23*ridge.g);
    float cover=place==1?1.0:1.0-horizon;
    vec3 land=skylight(photo,0.213)*(0.37+0.39*incident);
    land+=glacier*snow*incident*0.034;
    if(place==1){
      // Snow lying on the footholds of the lower branches sees a
      // broad area of sky. The fine wet tips stay in silhouette.
      float cone=0.341+0.731*smoothstep(0.479,0.991,q.y);
      land*=vec3(0.723,0.811,0.993)*cone;
      land+=photo*vec3(0.139,0.557,1.037)*incident*cone;
    }
    if(place==0){
      float water=smoothstep(0.939,0.953,q.y);
      if(water>0.01){
        float surf=windAt(p*vec2(14.1,172.0),3.41);
        vec2 surface=vec2(q.x+0.019*surf,0.721-(q.y-0.94)*4.2+0.057*surf);
        vec3 reflection=currentLight(surface,t);
        land+=water*(glacier*incident*photo.g+0.138*reflection)*exp2(1.73*surf);
      }
    }
    vec3 bounced=mix(vec3(0.031,0.286,0.228),gel(u_pal[1]),0.13);
    vec3 iceLight=place==3 ? vec3(0.386,0.217,0.361):vec3(0.501,0.247,0.376);
    vec3 fill=place<2 ? bounced : mix(iceLight,bounced,0.576);
    land+=fill*(0.139*incident*ridge.g*snow*cover);
    land+=photo*fill*incident*0.78*cover;
    if(place==0){
      float wall=snow*(1.0-smoothstep(0.917,0.953,q.y));
      land+=vec3(0.061,1.0,0.36)*0.043*wall*incident*ridge.g;
      land+=vec3(1.0,0.097,0.417)*wall*0.0081*incident;
    }
    if(place==3){
      // Retain the cold sky fill in crevices. The brighter plateau
      // picks up the warmest light directly below the moving arc.
      float spill=bell((q.x-0.369)*3.19);
      vec3 grey=vec3(luma709(land));
      vec3 tint=mix(vec3(0.671,0.793,1.219),vec3(1.27,0.651,0.97),spill);
      land=mix(land,grey,0.591)*tint*vec3(0.579,0.517,0.63);
      land+=snow*incident*tint*(0.007+0.019*spill);
    }
    if(place==2||place==3){
      if(place==2)land*=vec3(0.821,0.941,1.119);
      float bounce=incident*snow*(0.237+ridge.g*1.61);
      land+=(place==3?vec3(0.023,0.006,0.009):vec3(0.0098,0.023,0.0173))*bounce;
    }
    if(place==4){
      land=skylight(photo,0.093)*vec3(0.683,0.763,0.681);
      float level=866.53/941.0;
      float sea=smoothstep(level-aa,level+0.001+aa,q.y);
      if(sea>0.0){
        // Wind pushes small wave trains through the reflected sky.
        // The first row of water sees the shore, the nearest sees
        // nearly to the zenith through the most inclined facets.
        float depth=clamp((q.y-level)*12.57,0.0,1.0);
        vec2 far=p*vec2(12.17,196.7);
        float swell=windAt(far+u_seed.xy,1.851);
        float chop=windAt(far*2.094+0.371*swell,3.139);
        float face=0.63*swell+0.691*chop;
        float shift=0.047+0.149*depth;
        vec2 hit=vec2(q.x+0.25*face*shift,0.849-0.42*depth+face*shift);
        vec3 reflected=currentLight(hit,t);
        float silver=exp2(1.73*face);
        vec3 water=skylight(photo,0.137)*(0.657+0.391*silver);
        water+=vec3(0.021,0.131,0.347)*(0.027+0.019*silver);
        // A low, fast train of wind ripples picks out broken
        // slivers of light between the broad swells. Fade to the
        // average return as those ripples fall below a pixel.
        float gloss=1.0-smoothstep(0.29,1.313,aa*417.0);
        float ripple=brush(far*vec2(1.739,2.119)+0.437*chop+gustOrbit(t,0.71));
        float glint=1.0+gloss*(exp2(1.43*ripple-0.119)-1.0);
        reflected/=1.0+1.79*luma709(reflected);
        water+=reflected*(0.081+0.091*silver)*glint*smoothstep(0.021,0.346,depth);
        land=mix(land,water,sea);
      }else{
        land+=glacier*photo*0.217*incident;
      }
    }
    if(horizon<0.001) return land;
    float starlight=place==0||place==2 ? u_p.w : 0.71;
    vec3 night=mix(vec3(0.008,0.014,0.032),gel(u_pal[0])*0.031,0.219);
    float steppe=skyline()-q.y;
    float horizonRoll=bell((steppe-0.101)*6.81);
    float column=brush(p*vec2(3.1,0.467)+gustOrbit(t,0.0)*0.62+u_seed.wz);
    float color=exp2(0.897*column);
    vec3 glow=vec3(0.142,0.166,0.247);
    float depth=1.0-smoothstep(0.008,0.43,skyline()-q.y);
    float spectral=exp2(0.67*brush(p*2.79+u_seed.wz));
    vec3 stars=photographStars(p,t,aa,26.19,0.64)
      +photographStars(p+vec2(-0.18,0.36),t,aa,50.71,0.386)
      +photographStars(p+vec2(-0.29,0.61),t,aa,79.31,0.103);
    float extinction=smoothstep(0.0,0.261,skyline()-q.y);
    vec3 aurora=currentLight(q,t);
    if(place==1){
      // A cool crown curls out from the zenith. The thinner part
      // of the arc is bluer than the brilliant fold at its edge.
      float line=0.51+0.49*brush(p*vec2(5.71,1.91)+0.71*gustOrbit(t,u_seed.y));
      float activity=luma709(aurora);
      vec3 violet=vec3(0.117,0.381,1.191);
      vec3 jade=vec3(0.219,0.993,0.713);
      vec3 edge=mix(violet,jade,smoothstep(0.053,0.271,activity+0.101*line));
      aurora=0.379*aurora+edge*activity*0.83;
      aurora+=vec3(0.351,0.351,0.939)*0.19*activity;
    }
    if(place==2){
      // A distant spiral arm, projected along the summit. Extinction
      // breaks the band into clusters. Small, unresolved stars form a
      // soft background behind the bright ones in the same field.
      vec2 dust=turn(-0.893)*(p-vec2(-0.397,-0.271));
      dust.y+=0.117*dust.x*dust.x;
      vec2 halo=dust*vec2(3.71,8.27)+u_seed.xw;
      float knots=brush(halo);
      float billow=brush(halo.yx*2.93+0.891*knots+u_seed.zy);
      float fine=brush(halo*7.53+0.739*billow)*smoothstep(0.29,0.79,1.0-aa*71.0);
      float grit=brush(halo*vec2(43.1,17.3)+u_seed.yz);
      float silk=brush(halo*vec2(83.1,39.3)+u_seed.wx);
      float grain=grit*(1.0-smoothstep(0.47,1.71,aa*169.0));
      grain+=0.73*silk*(1.0-smoothstep(0.47,1.71,aa*313.0));
      float cloud=0.613*knots+0.39*billow+0.39*fine+0.317*grain;
      float offset=dust.y+0.047*knots+0.017*billow;
      float ribbon=bell(offset*8.31);
      float core=bell((dust.x-0.311)*2.917)*bell((offset+0.021)*17.31);
      float lane=bell((offset-0.021+0.051*cloud)*31.7);
      float light=exp2(0.899*cloud+0.59*grain-1.513*lane);
      stars+=photographStars(p+vec2(0.293,-0.663),t,aa,57.39,2.317)*ribbon;
      stars+=photographStars(p+vec2(0.597,0.417),t,aa,37.13,1.419)*ribbon;
      stars+=photographStars(p+0.392,t,aa,87.31,0.971)*ribbon;
      stars+=photographStars(p-vec2(0.317,0.493),t,aa,44.21,0.471)*core;
      stars+=vec3(0.0131,0.0177,0.0301)*ribbon*light;
      stars+=vec3(0.039,0.0261,0.021)*core*light;
    }
    float exposure=1.0-0.237*wings(fn.x);
    vec3 c=night*0.274+photo*0.0069+glow*depth*0.067*spectral;
    // Diffuse emission from outside the line of sight. It is strongest
    // just above the low horizon during a red geomagnetic storm.
    float scatter=0.6+0.4*color;
    float width=smoothstep(-0.061,0.348,q.x)*(1.0-smoothstep(0.771,1.211,q.x));
    if(place==4){
      c+=photo*0.247+vec3(0.091,0.217,0.836)*horizonRoll*0.109*color;
      vec3 air=mix(vec3(0.153,0.217,1.0),vec3(0.173,0.617,0.917),ridge.g);
      c+=air*bell((0.631-q.y)*5.21)*0.063*color;
      stars+=photographStars(p+vec2(-0.391,0.107),t,aa,38.57,0.791);
    }else if(place==3){
      float oval=spot((q-vec2(0.393,0.531))*vec2(2.87,5.724));
      c=night*0.49+vec3(1.0,0.073,0.173)*oval*color*0.137;
      c+=vec3(0.167,0.109,0.539)*width*scatter*0.031;
      c+=vec3(0.617,0.131,0.149)*horizonRoll*0.109*color;
      stars+=photographStars(p-0.271,t,aa,33.79,1.237)*(1.0-smoothstep(0.0,0.479,q.y));
    }else if(place==2){
      float oval=spot((q-vec2(0.671,0.29))*vec2(2.53,2.27));
      c+=vec3(0.131,0.321,0.671)*oval*color*0.011;
      c+=vec3(0.246,0.37,0.613)*horizonRoll*0.039;
      c+=vec3(0.319,0.247,0.291)*depth*0.071*exp2(0.93*column);
    }else{
      vec3 halo=place==1 ? vec3(0.113,0.321,0.596):vec3(0.195,0.064,0.396);
      c+=halo*width*scatter*0.028;
      if(place==0){
        stars+=photographStars(p-vec2(0.719,0.631),t,aa,43.13,0.953);
        c+=vec3(0.213,0.073,0.617)*0.051*width*exp2(1.317*column);
      }
      if(place==1){
        stars+=photographStars(p+vec2(0.61,-0.19),t,aa,42.71,1.313);
        c+=vec3(0.061,0.129,0.533)*0.041*exp2(1.71*column);
      }
      c+=vec3(0.142,0.247,0.183)*horizonRoll*0.051*color;
    }
    // Distant stars merge into the background airglow. Dusk is
    // usually warmer than the sky towards the geomagnetic zenith.
    float dusk=bell((steppe-0.232)*3.13);
    vec3 twilight=place==4?vec3(0.141,0.367,0.881):place==3 ? vec3(0.349,0.614,0.739) :
      (place==1 ? vec3(0.283,0.71,0.784) : vec3(0.99,0.539,0.299));
    float iceMist=brush(p*vec2(2.11,3.86)+u_seed.yx+0.129*gustOrbit(t,0.0));
    c+=twilight*(place==2?0.009:0.026)*dusk*exp2(iceMist+0.71*column);
    c+=fill*0.084*exp2(0.731*iceMist+column)*dusk*brightness();
    c*=place<2||place==4 ? 0.496 : 0.349;
    stars*=starlight*extinction*exp(-luma709(aurora)*18.7);
    c+=aurora;
    if(place!=1){
      // A thin foreground veil crosses the light in front of the peaks.
      float weather=windAt(p*vec2(2.73,7.19),1.437);
      float mist=smoothstep(-0.259,0.839,weather+0.197*column);
      float altitude=place==3?0.047:(place==4?0.11:0.192);
      mist*=mist*bell((steppe-altitude+0.059*column)*(place==3?11.1:6.47));
      // A soft veil attenuates the whole sky and scatters a fraction of
      // the aurora back towards the lens. Avoid outlining the cloud.
      float opacity=1.0-exp(-(place==4?0.263:(place==3?0.391:0.647))*mist);
      vec3 veil=0.477*night+0.233*aurora+0.0091*fill;
      c=mix(c,veil,opacity);
      stars*=exp(-6.791*mist);
      if(place==4) {
        // Cumulus in the underlying long exposure hides the stars too.
        float reference=luma709(landscapeAt(q,73.0));
        float ceiling=smoothstep(0.741,1.069,luma709(photo)/max(0.006,reference));
        stars*=mix(1.0,ceiling,smoothstep(0.119,0.469,q.y))*(1.0-smoothstep(0.41,0.681,q.y));
      }
    }
    c+=stars;
    float cropped=1.0-smoothstep(0.68,1.57,aspect)+smoothstep(2.064,3.867,aspect);
    exposure*=(place<2 ? 1.091 : 1.16)*(1.0-0.144*cropped);
    // In a vertical crop of the pines the brightest fold passes
    // directly through the title area. Retain the edge light overhead.
    if(place==3)exposure*=1.19;
    if(place==1)exposure*=0.741+0.259*smoothstep(0.391,1.03,aspect);
    float side=smoothstep(0.211,0.414,abs(fn.x-0.5));
    float top=1.0-smoothstep(0.097,0.273,1.0-fn.y);
    // Keep broad sheets translucent and reserve the brightest
    // highlights for a small number of nearly tangent field lines.
    float light=luma709(c);
    float narrow=max(0.0,aurora.g-0.391*aurora.b);
    if(place==3)narrow=0.239*aurora.r;
    if(place==1)narrow=0.73*aurora.g+0.171*aurora.b;
    if(place==4)narrow=0.679*aurora.g+0.137*aurora.b;
    float core=1.0-exp(-0.612*narrow);
    float limit=(place==0?1.347:1.537)*(1.0-0.51*cropped);
    float diffuse=place==0?0.096:0.109;
    float shoulder=place==0?core:sqrt(core);
    // A nearly parallel ray may put a full exposure in a tiny
    // patch of the centre. Roll off its highlights with a smooth
    // shoulder, leaving the dark sky untouched. The upper and
    // outside arcs still have room to flare above the words.
    float rim=smoothstep(0.113,0.387,abs(fn.y-0.5));
    float margin=0.897*smoothstep(0.201,0.457,abs(fn.x-0.5));
    float reach=rim+margin*(1.0-rim);
    float reserve=0.051+0.413*reach;
    float glint=0.056*core+limit*core*core*shoulder;
    float weight=0.041+0.959*reach*reach;
    float peak=mix(glint*reserve/(glint+reserve),glint,weight);
    float headroom=diffuse+0.013*side+0.137*top+peak;
    float high=smoothstep(0.51,1.41,light);
    c=mix(c,vec3(light),0.146*high);
    c*=exposure*headroom*(1.0-exp(-light*0.947/headroom))/max(0.00001,light);
    return mix(land,c,horizon);
  }
`;

type Sky = Pick<LookManifest, 'lightSource' | 'lightProfileRows' | 'fragmentSource'>;
type Style = 0 | 1 | 2 | 3 | 4;
type Track = readonly [
  number, number, number, number, number, number, number, number,
  number, number, number, number, number, number, number, number,
];

// The profile and exposure shader must share projection, track count,
// angular resolution and time. Change the framing and foreground without
// copying the two-pass integration of the magnetic field.
export function auroraView(
  place: Style, tracks: readonly [Track, Track], camera: string, foreground: string, phase: string,
  curtain: Curtain,
): Sky {
  const knots = tracks.flatMap(track => Array.from({ length: 8 }, (_, i) =>
    'vec2(' + track[2*i]!.toFixed(4) + ',' + track[2*i+1]!.toFixed(4) + ')')).join(',');
  const header = 'const int place=' + place + ';\n'
    + 'const int segments=' + STEPS + ';\nconst float rows=' + ROWS + '.0;\n'
    + 'const int groups=' + GROUPS + ';\nconst int prefix=' + INDEX_ROWS + ';\n' + camera + projection(curtain.reflections);
  return {
    lightSource: header + '\nconst vec2 points[16]=vec2[16](' + knots + ');\n'
      + profiler(curtain) + '    float time=' + phase + ';\n' + field(curtain),
    lightProfileRows: ROWS,
    fragmentSource: header + emission(curtain) + foreground,
  };
}

function sky(place: Style): Sky {
  return auroraView(place, arcs[place], NIGHT, SKY, 'TAU*cycle()', {
    spreadAngle: 'place==2 ? 0.013 : (place==3 || place==1 ? 0.015 : 0.019)',
  });
}

export const AURORA_OVER_PEAKS = sky(0);
export const NORTHERN_PINES_AURORA = sky(1);
export const STARLIT_ALPINE = sky(2);
export const MIDNIGHT_PASS = sky(3);
export const NORTHERN_CURTAINS = sky(4);
