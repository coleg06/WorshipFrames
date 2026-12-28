// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STARLIGHT } from './starlight.js';
import { GUSTS } from './location.js';
import type { LookManifest } from '../types.js';

// Two horizontal current paths at the lower edge of the emission layer.
// These anchors are in the camera's film gate. Multiple returns in each
// path let a single view ray pass through several folds at different depths.
const arcs = [
  [
    [-.27,.518, .079,.712, .216,.685, .359,.612, .619,.487, .83,.584, .659,.647, 1.29,.614],
    [-.28,.749, .193,.819, .417,.746, .59,.641, .58,.567, .339,.338, .378,.173, .704,-.302],
  ],
  [
    [.186,-.24, .21,.203, .451,.532, .647,.628, .668,.503, .53,.48, .652,.312, 1.113,.253],
    [-.13,.161, .145,.476, .421,.729, .339,.557, .386,.557, .517,.703, .845,.809, 1.161,.814],
  ],
  [
    [-.27,.688, .151,.641, .289,.601, .417,.574, .572,.528, .727,.421, .84,.204, 1.126,-.094],
    [-.22,.64, .033,.452, .08,.425, .179,.354, .083,.183, .37,.127, .457,.037, .64,-.31],
  ],
  [
    [-.216,.239, .097,.394, .284,.526, .481,.568, .674,.507, .787,.406, .757,.207, 1.18,-.028],
    [-.196,.654, .096,.537, .281,.368, .397,.35, .274,.458, .472,.584, .868,.574, 1.17,.353],
  ],
  [
    [-.27,.757, .052,.67, .26,.549, .437,.593, .623,.6, .777,.53, .928,.337, 1.28,-.127],
    [-.32,.317, .082,.164, .209,.289, .36,.367, .543,.331, .636,.148, .72,-.096, .852,-.319],
  ],
] as const;

const STEPS = 80;
// Cull eight adjacent segments at once. Each extra
// RGB row rules out three spans with one fetch per viewing direction.
const GROUPS = 2 * STEPS / 8;
const INDEX_ROWS = Math.ceil(GROUPS / 3);
const ROWS = 1 + 2 * STEPS + INDEX_ROWS;
const NIGHT = GUSTS + glsl`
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
    if(place==1) return vec2(-0.133,0.511);
    if(place==2) return vec2(0.257,0.49);
    if(place==3) return vec2(-0.179,0.562);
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

const PROJECTION = glsl`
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
type Curtain = { bend: string; spreadAngle: string; wind: string; profileWind?: string };
const profiler = (curtain?: Curtain) => `  uniform float u_frameAspect;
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
    vec3 clear=landscapeAt(vec2(x,start),1.31);
    float y=start;
    for(int i=0;i<137;i++){
      vec3 v=landscapeAt(vec2(x,y),1.31);
      vec3 jump=clear-v;
      if(max(jump.r,jump.g)>max(0.011,0.131*clear.g)||y>=stop)break;
      clear=mix(clear,v,0.61);
      y+=0.00253;
    }
    float dt=0.001265;
    for(int i=0;i<4;i++){
      vec3 v=landscapeAt(vec2(x,y),1.0);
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
    float storm=time+0.23*u_seed.x+3.77*layer;
    float intensity=(0.64+0.49*u_complexity)*(place==3 ? 0.671 : (place==2?0.79:(place==4?0.731:0.91)));
    float w=sin(storm+8.7*s)+0.23*sin(2.0*storm-14.83*s);
    vec2 wind=${curtain?.profileWind ?? 'orbit(time+u_seed.z*0.13+layer)'};
    float eddy=brush(vec2(s*6.87*spread(),1.31*layer)+u_seed.xy+wind*0.68);
    float second=brush(vec2(s*13.24,2.17*layer)+u_seed.wz-0.41*wind);
    float turbulence=place==2?0.55:1.0;
    q.x+=intensity*spread()*(0.051*w+turbulence*0.031*eddy);
    q.y+=intensity*(turbulence*(0.031*eddy+0.014*second)+0.041*cos(storm+6.08*s));
${curtain?.bend ?? ''}    if(place==2){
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
    float spreadAngle=${curtain?.spreadAngle ?? 'place==2 ? 0.018 : (place==3 ? 0.015 : 0.019)'};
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

const field = (curtain?: Curtain) => `    if(n==0){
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
    vec2 wind=${curtain ? curtain.wind + '(time,0.138*u_seed.z)' : 'orbit(time+0.138*u_seed.z)'};
    vec2 p=vec2(s*9.1+u_seed.x,1.76*float(layer)+u_seed.w);
    float storm=brush(p+wind*0.52);
    float folds=brush(p*3.86+0.47*wind);
    float band=brush(p*8.03-0.56*wind);
    float at=0.73*storm+0.19*folds+0.08*band;
    float light=0.092+1.48*smoothstep(-0.473,0.768,at);
    float blast=sin(12.71*s+time+u_seed.w+3.12*float(layer));
${curtain?.profileWind ? '    blast=windBend(blast,sin(12.71*s+u_seed.w+3.12*float(layer)),min(0.0,gustChange()));\n' : ''}    light*=0.728+0.389*blast+0.43*bell((s-0.57)*6.74);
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
    if(place==0)density*=layer==0 ? 1.126 : 0.261;
    if(place==1)density*=layer==0 ? 1.08 : 0.183;
    if(place==2)density*=layer==0 ? 1.21 : 0.124;
    if(place==3)density*=layer==0 ? 1.19 : 0.159;
    if(place==4)density*=layer==0 ? 1.014 : 0.281;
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

const emission = (curtain?: Curtain) => STARLIGHT + `  vec3 currentLight(vec2 q,float t){
    float up=skyline()-q.y;
    if(up<0.0)return vec3(0);
    // For a wide fjord view place the arc farther out over the inlet
    // so both the current and the islands stay in the lens.
    float aspect=u_resolution.x/u_resolution.y;
    up*=rise(aspect);
    vec2 az=vec2((q.x-0.5)*gate,1.0)-pole()*up;
    // The direction of magnetic north changes across the field of view.
    vec2 storm=${curtain ? curtain.wind + '(t,0.14*u_seed.z)' : 'orbit(t+0.14*u_seed.z)'};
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
    float curtain=0.257+1.956*height();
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
          float falloff=i<=segments?(place==3?0.071:0.086):0.21;
          float green=smoothstep(-falloff,falloff,altitude)*exp2(-2.843*max(0.0,altitude));
          green+=0.13*bell((altitude-0.123)*4.23)+0.097*bell((altitude-0.334)*1.61);
          float crimson=bell((altitude-1.184)*0.843)*smoothstep(-0.36,0.53,altitude);
          float skirt=bell((altitude-0.079)*6.21);
          float floorLight=smoothstep(-0.091,0.134,altitude);
          float bloom=bell((altitude-0.183)*1.49)*floorLight;
          green*=smoothstep(-1.46*falloff,0.0,altitude);
          pulse+=vec4(f.g*green,f.b*crimson,f.g*skirt,f.b*bloom);
        }
      }
    }
    float cloud=brush(vec2(angle*3.21,q.y*1.1)+u_seed.xy+0.32*${curtain?.profileWind ? 'gustOrbit(t,0.0)' : 'orbit(t)'});
    float brights=exp2(1.51*cloud+0.98*arc+0.34*wave)*ray;
    vec3 polar=mix(vec3(0.186,1.0,0.154),gel(u_pal[1]),0.109);
    vec3 coral=mix(vec3(1.0,0.166,0.401),gel(u_pal[2]),0.103);
    float transmission=smoothstep(0.006,place==3?0.132:0.193,up);
    float body=brights*pulse.x;
    // A long exposure integrates the high-energy red light over a
    // broader patch than the lower, rapidly reacting green layer.
    float wash=0.73+0.39*cloud+0.26*arc;
    float highAir=pulse.y*exp(-0.593*body)*0.739*wash;
    float base=pulse.z*mix(0.691,brights,0.63);
    float fog=pulse.w*wash*0.79;
    vec3 c;
    if(place==0){
      float current=0.78+0.73*bell((q.x-0.661)*3.9);
      float high=bell((q.y-0.216+0.147*cloud)*2.31);
      c=polar*(1.41*body+0.419*fog)*current;
      c+=vec3(0.394,1.0,0.073)*base*1.423;
      c+=vec3(0.513,0.893,0.861)*0.849*body*high;
      c+=coral*highAir*high*1.294;
      c+=vec3(0.107,0.053,0.231)*high*wash*0.091;
    }else if(place==1){
      vec3 ice=mix(vec3(0.24,1.0,0.753),gel(u_pal[1]),0.18);
      float high=0.383+0.681*smoothstep(0.137,0.761,up);
      c=ice*(1.983*body+0.63*fog);
      c+=vec3(0.316,0.496,0.963)*highAir*1.36*high;
      c+=mix(vec3(0.691,1.0,0.197),ice,smoothstep(0.39,0.911,q.x))*1.47*base;
      c+=vec3(0.049,0.51,0.712)*0.43*body*high;
    }else if(place==2){
      float fire=bell((q.x-0.657+0.14*arc)*2.179);
      c=vec3(0.267,1.0,0.211)*(2.27*body+1.657*base);
      c+=vec3(1.0,0.879,0.442)*0.746*fog;
      c+=coral*(1.132*highAir+0.047*fog)*(0.967+0.936*fire);
      c+=vec3(0.671,0.056,0.286)*fire*0.0079*exp2(1.17*arc);
    }else if(place==4){
      vec3 edge=vec3(0.347,1.0,0.211);
      vec3 sea=mix(vec3(0.041,0.971,0.529),gel(u_pal[2]),0.159);
      c=sea*(1.734*body+0.39*fog)+edge*1.87*base;
      c+=vec3(0.217,0.386,1.0)*highAir*(1.16+0.36*arc);
      c+=vec3(1.0,0.261,0.273)*0.491*base*smoothstep(0.17,0.43,body);
    }else{
      float rose=0.46+0.72*bell((q.x-0.709)*5.16);
      c=vec3(0.161,1.0,0.221)*(1.917*body+1.096*base+0.293*fog);
      c+=vec3(0.987,0.103,0.376)*rose*highAir*1.837;
      c+=vec3(0.131,0.264,0.367)*fog;
    }
    // A bright field line scatters into all three channels. The thin
    // luminous edges remain visible after the projection exposure.
    float hot=smoothstep(0.133,1.347,body+0.27*base);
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
      float headland=0.797+0.081*smoothstep(0.097,0.346,q.x);
      horizon=1.0-smoothstep(headland-0.121,headland,q.y);
    }
    if(place!=1&&place!=4&&abs(drop)<0.006+2.0*aa){
      vec2 inside=vec2(q.x,max(q.y,ridge.r+0.00149+aa));
      vec3 rock=landscapeAt(inside,941.0*aa);
      photo=min(photo,rock*1.18+0.0031);
    }
    float ice=place==3 ? u_p.w : (place==1 ? 0.417 : 0.743);
    float snow=smoothstep(0.004,0.073,photo.g);
    vec3 glacier=mix(vec3(0.31,0.62,0.921),gel(u_pal[1]),0.167);
    if(place==3)glacier=vec3(0.691,0.704,0.637);
    float incident=ice*brightness()*(0.52+1.23*ridge.g);
    float cover=place==1?1.0:1.0-horizon;
    vec3 land=skylight(photo,0.213)*(0.37+0.39*incident);
    land+=glacier*snow*incident*0.034;
    if(place==1)land*=0.741;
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
    if(place==3){
      // Snow scatters the diffuse sky. Neutralise the blue daylight
      // cast before adding wide crimson and narrow green illumination.
      float spill=bell((q.x-0.624)*3.12);
      vec3 grey=vec3(luma709(land));
      vec3 tint=mix(vec3(1.231,0.931,0.994),vec3(0.864,1.046,0.901),spill);
      land=mix(land,grey,0.773)*tint*vec3(0.444,0.431,0.389);
      land+=snow*incident*tint*(0.006+0.009*spill);
    }
    if(place==2||place==3){
      if(place==2)land*=vec3(1.071,0.964,0.819);
      float bounce=incident*snow*(0.237+ridge.g*1.61);
      land+=vec3(0.297,0.697,0.523)*bounce*(place==3?0.017:0.033);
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
        vec3 water=skylight(photo,0.137)*(0.811+0.431*silver);
        water+=vec3(0.021,0.131,0.347)*(0.027+0.019*silver);
        reflected/=1.0+1.63*luma709(reflected);
        water+=reflected*(0.033+0.027*silver)*smoothstep(0.021,0.346,depth);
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
    if(place==2){
      // A faint, edge-on band of unresolved stars. Preserve the empty
      // dark between the curtains instead of filling it with a nebula.
      vec2 dust=turn(0.681)*(p-vec2(0.063,0.086));
      float ribbon=bell((dust.y+0.039*brush(dust*7.21))*5.14);
      float sparkle=exp2(1.91*brush(dust*vec2(7.14,26.7)+u_seed.xy));
      stars+=photographStars(p+0.392,t,aa,87.31,0.79)*ribbon;
      stars+=vec3(0.0115,0.0124,0.0179)*sparkle*ribbon;
    }
    float exposure=1.0-0.237*wings(fn.x);
    vec3 c=night*0.274+photo*0.0069+glow*depth*0.067*spectral;
    // Diffuse emission from outside the line of sight. It is strongest
    // just above the low horizon during a red geomagnetic storm.
    float scatter=0.6+0.4*color;
    float width=smoothstep(-0.061,0.348,q.x)*(1.0-smoothstep(0.771,1.211,q.x));
    if(place==4){
      c+=photo*0.247+vec3(0.091,0.217,0.836)*horizonRoll*0.109*color;
      c+=bounced*bell((0.692-q.y)*4.927)*0.086*color;
    }else if(place==3){
      float oval=spot((q-vec2(0.744,0.478))*vec2(2.31,4.724));
      c=night*0.321+vec3(0.631,0.063,0.313)*oval*color*0.011;
      c+=vec3(0.031,0.123,0.871)*width*scatter*0.012;
      c+=vec3(0.142,0.284,0.253)*horizonRoll*0.043*color;
    }else if(place==2){
      float oval=spot((q-vec2(0.671,0.29))*vec2(2.53,2.27));
      c+=vec3(0.791,0.126,0.367)*oval*color*0.0131;
      c+=vec3(0.246,0.37,0.613)*horizonRoll*0.034;
    }else{
      vec3 halo=place==1 ? vec3(0.113,0.321,0.596):vec3(0.195,0.064,0.396);
      c+=halo*width*scatter*0.028;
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
      float opacity=1.0-exp(-(place==4?0.263:0.647)*mist);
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
    if(place==1)exposure*=0.741+0.259*smoothstep(0.391,1.03,aspect);
    float side=smoothstep(0.211,0.414,abs(fn.x-0.5));
    float top=1.0-smoothstep(0.097,0.273,1.0-fn.y);
    // Keep broad sheets translucent and reserve the brightest
    // highlights for a small number of nearly tangent field lines.
    float light=luma709(c);
    float narrow=max(0.0,aurora.g-0.391*aurora.b);
    float core=1.0-exp(-0.612*narrow);
    float limit=(place==0?1.347:1.537)*(1.0-0.51*cropped);
    float diffuse=place==0?0.096:0.109;
    float shoulder=place==0?core:sqrt(core);
    float headroom=diffuse+0.013*side+0.137*top+0.056*core+limit*core*core*shoulder;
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
  curtain?: Curtain,
): Sky {
  const knots = tracks.flatMap(track => Array.from({ length: 8 }, (_, i) =>
    'vec2(' + track[2*i]!.toFixed(4) + ',' + track[2*i+1]!.toFixed(4) + ')')).join(',');
  const header = 'const int place=' + place + ';\n'
    + 'const int segments=' + STEPS + ';\nconst float rows=' + ROWS + '.0;\n'
    + 'const int groups=' + GROUPS + ';\nconst int prefix=' + INDEX_ROWS + ';\n' + camera + PROJECTION;
  return {
    lightSource: header + '\nconst vec2 points[16]=vec2[16](' + knots + ');\n'
      + profiler(curtain) + '    float time=' + phase + ';\n' + field(curtain),
    lightProfileRows: ROWS,
    fragmentSource: header + emission(curtain) + foreground,
  };
}

function sky(place: Style): Sky {
  return auroraView(place, arcs[place], NIGHT, SKY, 'TAU*cycle()', {
    wind: 'gustOrbit',
    profileWind: 'gustOrbit(time,u_seed.z*0.13+layer)',
    spreadAngle: 'place==2 ? 0.018 : (place==3 ? 0.015 : 0.019)',
    bend: glsl`
      float start=0.23*u_seed.x+3.77*layer;
      float initial=sin(start+8.7*s)+0.23*sin(2.0*start-14.83*s);
      q.x+=intensity*spread()*0.051*gustChange()*(w-initial);
      q.y+=intensity*0.041*gustChange()*(cos(storm+6.08*s)-cos(start+6.08*s));
    `,
  });
}

export const AURORA_OVER_PEAKS = sky(0);
export const NORTHERN_PINES_AURORA = sky(1);
export const STARLIT_ALPINE = sky(2);
export const MIDNIGHT_PASS = sky(3);
export const NORTHERN_CURTAINS = sky(4);
