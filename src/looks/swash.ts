// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { GUSTS } from './location.js';

// A nadir view over a shelf of volcanic sand. Put the long axis along
// the beach, so a positive cross-shore coordinate points into the sea.
const BEACH = GUSTS + glsl`
  vec2 view(vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    return filmGate(fn,coverage(aspect)*1.004,vec2(0.5,0.519-0.019/coverage(aspect)));
  }
  vec2 shoreline(vec2 q){
    vec2 p=metres(q-0.5);
    // Place the active breaker above the lyric zone. As the crop
    // widens the shoreline becomes more nearly parallel to the lens.
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=coverage(aspect);
    float turnIn=mix(0.137,0.073,smoothstep(1.7,4.21,aspect));
    vec2 tangent=normalize(vec2(1.0,-turnIn));
    float along=dot(p,tangent);
    // Compose the reach, surge and breaker width in screen heights,
    // independently of the sand crop. Otherwise a triple-wide wall
    // triples the run-up and brings it through the center of the wall.
    float across=dot(p*vec2(1.0,zoom),vec2(tangent.y,-tangent.x));
    float shift=-0.203+0.379*(u_p.x-0.5);
    float curve=0.087*brush(vec2(2.031*along,u_seed.w)+u_seed.xy);
    curve+=0.024*brush(vec2(6.429*along,u_seed.z)+u_seed.xy);
    return vec2(along,across+shift+u_p.y*curve);
  }
  float front(float x,float t){
    float incidence=0.039*brush(vec2(4.03*x,0.761)+u_seed.xz);
    float shoal=2.14*x+0.713*sin(4.317*x+u_seed.z);
    float surge=t+0.439*shoal+u_seed.w;
    // Shorter push up the beach, longer backwash.
    float tide=sin(surge+0.389*sin(surge));
    float wave=sin(2.0*t-2.3*x+u_seed.z+0.29*sin(shoal));
    // Use the same history offsets for the swash and the dark wet sand.
    float start=t-TAU*cycle();
    float base=start+0.439*shoal+u_seed.w;
    tide=windBend(tide,sin(base+0.389*sin(base)),gustChange());
    wave=windBend(wave,sin(2.0*start-2.3*x+u_seed.z+0.29*sin(shoal)),gustChange());
    return (0.039+0.071*u_p.x)*tide+0.029*wave+incidence;
  }
  float resolveBand(float f,float pixel){return 1.0-smoothstep(0.27,0.71,f*pixel);}
`;

// Track the moving contact line, the phase of each spilling wave,
// and the high-water mark left by the previous few seconds of run-up.
// Most of the surface stays above the water line in this pass.
export const BACKWASH = BEACH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=shoreline(view(fn));
    float t=TAU*cycle();
    float surge=front(p.x,t);
    float history=max(surge,max(front(p.x,t-0.391),front(p.x,t-0.779)));
    history=max(history,max(front(p.x,t-1.17),front(p.x,t-1.571)));
    vec2 parcel=vec2(p.x,p.y+0.89*surge)+u_seed.zx;
    float bay=brush(parcel*vec2(4.19,1.21)+0.531*orbit(t)*windTravel());
    float inlet=brush(parcel*vec2(8.14,2.47)+0.47*orbit(2.0*t)*windTravel()+0.263*bay);
    float tongue=brush(parcel*vec2(17.11,4.73)+orbit(t)*windTravel()+0.29*inlet);
    float reach=(0.067*bay+0.026*inlet+0.009*tongue)*(0.281+0.936*u_p.y);
    float contact=p.y+surge+reach;
    float damp=p.y+history+reach*0.613;
    // Two long swells and a much shorter cross sea. The shoaling
    // wavefronts refract along the curve of the underlying beach.
    vec2 sea=p+u_seed.xy;
    float roll=brush(sea*vec2(2.79,3.41)+0.63*orbit(t)*windTravel());
    float drift=windStream(sea*vec2(5.11,7.37)+0.31*roll,vec2(0.441,-4.61),cycle());
    float shortSea=brush(sea*vec2(17.7,14.7)+0.33*gustOrbit(2.0*t,0.0)+0.37*drift);
    float breaker=TAU*(3.019*p.y+0.093*roll+0.061*drift+0.017*shortSea)+2.0*t+u_seed.z;
    float surge2=0.29*sin(2.0*t+4.33*p.x)+0.167*sin(3.0*t-8.7*p.x+11.7*p.y);
    // On a short take the shoaling front can travel only part
    // of a wavelength. Keep its opening profile under that swell.
    float centre=TAU*(3.019*p.y+0.093*roll+0.061*drift+0.017*shortSea)+u_seed.z;
    float slack=0.29*sin(4.33*p.x)+0.167*sin(-8.7*p.x+11.7*p.y);
    float swell=windBend(sin(breaker+surge2),sin(centre+slack),min(0.0,gustChange()));
    // Pack signed distances with more precision near the wet edge.
    return vec3(0.5+0.489*tanh(contact*5.0),0.5+0.489*swell,0.5+0.489*tanh(damp*4.0));
  }
`;

export const TIDELINE = BEACH + glsl`
  // Tufts of aerated water stretch into channels on the backwash.
  // The longest fingers survive the first part of the next inundation.
  vec3 aeration(vec2 run,float phase,float pixel){
    vec2 q=run*vec2(11.79,7.119)+u_seed.xw;
    vec2 breath=orbit(phase)*windTravel();
    float strand=brush(q+0.371*breath);
    float cap=brush(q*vec2(0.743,1.347)+vec2(0.719,1.0)*strand+0.433*gustOrbit(2.0*phase,0.0));
    float draw=brush(q*vec2(2.117,3.37)+vec2(0.473*strand,0.931*cap)+0.51*breath);
    vec2 tips=q*vec2(5.941,8.31)+vec2(0.79*draw+0.49*strand,0.931*cap);
    float fine=brush(tips+0.23*gustOrbit(3.0*phase,0.0))*resolveBand(117.0,pixel);
    float lace=brush(tips*vec2(2.071,3.417)+draw+0.529*fine)*resolveBand(249.0,pixel);
    float air=0.313*strand+0.329*cap+0.479*draw+0.463*fine+0.359*lace;
    float rib=0.919*strand+0.517*cap+0.37*draw+0.21*fine;
    return vec3(air,rib,0.371*draw+0.667*fine+0.427*lace);
  }
  // The receding film drains around turbulent patches of water.
  // Trace stretched sheets of bubbles along the folds, including the
  // rotating eddies which repeatedly tear and reconnect the strands.
  vec2 rivulets(vec2 q,vec3 foam,float t,float pixel) {
    float broad=brush(q*0.731+0.47*gustOrbit(t,0.0));
    float roll=brush(q.yx*1.179+0.481*broad+0.39*gustOrbit(2.0*t,0.0));
    vec2 field=q+vec2(0.741*roll-0.439*foam.x,0.853*broad+0.347*foam.z);
    float high=brush(field*2.539+0.319*foam.y+0.171*gustOrbit(3.0*t,0.0));
    float mid=brush(field+0.373*roll+0.223*high);
    float low=brush(field*vec2(0.79,0.419)+vec2(0.373*high,0.691*mid));
    float fine=brush(field.yx*5.413+0.49*foam.y+0.373*high)*resolveBand(139.0,pixel);
    // A raised arc outlines only the windward sides of these folds.
    float band=mid+0.451*high+0.277*low+0.193*fine;
    float d=abs(band-0.119*foam.z);
    float width=0.091+0.063*smoothstep(-0.51,0.67,roll+foam.x);
    float r=sqrt(width*width+9381.0*pixel*pixel);
    float arc=bell(d/r)*width/r;
    float froth=smoothstep(0.017,0.638,high+0.521*low+0.713*fine);
    float fringe=bell((low+0.437*mid-0.173*high)/(0.089+71.0*pixel));
    return vec2(arc*(0.317+0.863*froth),0.43*froth+0.79*fringe);
  }
  // Short capillary wave normals break a long reflection into facets.
  vec2 chop(vec2 p,float t,float aa){
    vec2 axis=vec2(0.871,0.491);
    vec2 normal=vec2(0.0);
    float f=74.1;
    float power=0.063;
    float start=u_seed.w;
    // Bound short ripples to independent patches. A single plane
    // wave would leave a row of identical points across open water.
    float wind=brush(p*vec2(7.31,11.3)+0.627*gustOrbit(t,0.0));
    float fetch=brush(p*vec2(18.71,8.67)+0.273*wind+0.421*gustOrbit(t*2.0,0.0));
    for(int i=0;i<10;i++){
      // The finest resolved band must not replay sixteen full crests in
      // a two-second loop. Count the crossings across the whole take.
      float rate=0.537*sqrt(f);
      float waves=rate*u_loopSec*u_speed/20.0;
      float cycleCount=max(1.0,floor(waves+0.5));
      float angle=f*dot(p,axis)+start+(TAU*u_phase)*cycleCount+0.039*sqrt(f)*sin(16.7*dot(p,axis.yx)+start+t);
      angle+=2.731*wind*cos(start)+1.439*fetch*sin(start);
      float resolved=1.0-smoothstep(0.361,1.61,f*aa);
      float ripple=cos(angle);
      if(waves<1.0 && u_phase!=0.0){
        float rest=f*dot(p,axis)+start+0.039*sqrt(f)*sin(16.7*dot(p,axis.yx)+start);
        rest+=2.731*wind*cos(start)+1.439*fetch*sin(start);
        ripple=windBend(ripple,cos(rest),waves-1.0);
      }
      normal+=power*axis*ripple*resolved;
      axis=turn(1.911+0.47*sin(6.89*float(i)+u_seed.x))*axis;
      f*=1.286;
      power*=0.949;
      start+=4.11*u_seed.z+float(i)*1.77;
    }
    // A specular highlight is very sensitive to the small ripples
    // that ride on a long swell. Avoid a regular grid of crossings.
    vec2 detail=p*vec2(59.71,94.31)+0.67*normal+0.491*wind+u_seed.yw;
    vec2 grain=vec2(brush(detail+0.414*gustOrbit(t*2.0,0.0)),
                    brush(turn(1.331)*detail+0.517*gustOrbit(t*3.0,0.0)));
    return normal+grain*0.113*resolveBand(91.0,aa)+0.021*vec2(wind,fetch);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=coverage(aspect);
    float film=filmPixel();
    float aa=film/zoom;
    // Project the ripples and foam back onto the sand for fine detail.
    float projection=1.0/sqrt(zoom);
    float time=TAU*cycle();
    vec2 q=view(fn);
    vec2 p=shoreline(q);
    vec3 field=textureLod(u_lightField,fn,0.0).rgb;
    vec3 signals=clamp((field-0.5)/0.489,-0.998,0.998);
    float level=0.2*atanh(signals.x);
    float wet=0.25*atanh(signals.z);
    float surge=front(p.x,time);
    float pull=clamp(8.0*(front(p.x,time-0.43)-surge),-1.0,1.0);
    float curl=0.379+0.791*u_p.y;
    float slide=windBend(sin(2.17*p.x+time+u_seed.y),sin(2.17*p.x+u_seed.y),gustChange());
    vec2 tide=vec2(0.073*slide,0.74*surge);
    float air=brush(p*vec2(3.31,6.39)+u_seed.xy+tide);
    vec2 run=p+tide*vec2(curl,1.0);
    run.x+=0.019*air;
    run.y+=0.011*air;
    run.y*=projection;
    float waterPixel=film*projection;
    vec3 foam=aeration(run,time,waterPixel);
    float grain=grainField(run+0.0007*foam.xy,713.0);
    float edge=level+0.0039*foam.y+0.0019*foam.x;
    float footprint=max(0.00071,1.27*film);
    float water=smoothstep(-footprint,footprint,edge);
    float wetSand=smoothstep(-0.117,0.034,wet);
    vec3 ground=landscapeAt(q,941.0*aa);
    vec3 ash=skylight(ground,0.137);
    vec3 night=mix(vec3(0.019,0.173,0.223),gel(u_pal[1]),0.119);
    vec3 jade=mix(vec3(0.069,0.367,0.381),gel(u_pal[2]),0.129);
    vec3 salt=mix(vec3(0.823,0.941,1.0),gel(u_pal[3]),0.057);
    float moon=spot((p-vec2(-0.579,0.313))*vec2(2.697,1.931));
    float reflection=bell((wet+0.037+0.007*foam.y)/0.031);
    float puddle=bell((edge+0.041+0.029*air)/0.041);
    vec3 c=ash*(0.531-0.239*wetSand);
    c+=wetSand*(night*0.021+salt*(0.014*reflection+0.007*puddle)*exp2(0.839*air));
    c+=wetSand*moon*salt*0.033*u_p.w;
    c*=1.0-0.481*bell((edge+0.0037)/(0.0031+aa));
    if(water>0.0){
      vec2 face=p*vec2(1.0,projection);
      vec2 slope=chop(face+0.016*air+0.002*foam.y,time,waterPixel);
      float depth=smoothstep(0.029,0.531,level);
      float bay=brush(vec2(4.813*p.x,0.173*air)+u_seed.wy+0.619*gustOrbit(time,0.0));
      float width=(0.022+0.073*u_p.z)*(0.973+0.553*bay);
      float incoming=0.5-0.5*pull;
      // The roller advances over the run-up before it falls back.
      float crestLine=0.134+0.671*surge+0.021*air+0.037*bay;
      float shoal=bell((level-crestLine)/(0.027+width));
      float clear=1.0-smoothstep(0.051,0.237,edge);
      // A cloudy sky produces a band of soft sheen, with short ripples
      // catching the brightest part of the sky only along that band.
      float spread=sqrt(1.0+89173.0*waterPixel*waterPixel);
      float heave=sin(56.47*p.y+3.17*air+4.0*time+0.53*foam.y);
      float slack=sin(56.47*p.y+3.17*air+0.53*foam.y);
      heave=windBend(heave,slack,min(0.0,gustChange()));
      vec2 specular=slope-vec2(-0.047,-0.119)+0.051*air;
      specular.y+=0.031*heave;
      float glimmer=spot(specular*vec2(13.37,9.713)/spread)/(spread*spread);
      float beam=exp2(0.413*air+0.137*foam.x+0.097*grain);
      vec3 sea=ash*(0.593*clear+0.043);
      sea+=mix(jade,night,depth)*(0.091+0.207*depth)*(0.357+0.631*beam);
      sea+=salt*(0.007+0.013*moon)*beam;
      float facing=clamp(slope.y*1.61+slope.x*0.47,-0.637,0.637);
      sea*=exp2(0.379*facing+0.109*heave);
      vec3 horizon=mix(jade,salt,0.41);
      sea+=horizon*glimmer*(0.013+0.073*moon*moon)*u_p.w*(0.437+depth);
      // Flecks of reflected light are confined to the small hot part of the sky.
      float flash=glimmer*glimmer;
      sea+=salt*flash*(0.437*moon*moon)*u_p.w*depth;

      // Short lived, approximately isotropic turbulence at the crest.
      // Long fingers form only in the shallower, returning sheet.
      vec2 parcel=face+vec2(0.11*tide.x,0.271*surge*projection)+u_seed.xy;
      float boil=brush(parcel*21.31+0.591*gustOrbit(time*2.0,0.0));
      float froth=brush(parcel*59.311+0.371*boil+0.413*gustOrbit(time*3.0,0.0));
      float spray=brush(parcel*136.37+0.447*froth+0.419*gustOrbit(time*4.0,0.0))*resolveBand(136.37,waterPixel);
      float roil=0.61*boil+0.529*froth+0.377*spray+0.189*grain;
      // A crest spilling down the beach feeds a trailing sheet of
      // bubbles. The breaker is not an opaque band. Unbroken tongues
      // of water and shadow move between the separate small plumes.
      float drive=0.5+0.5*signals.y;
      float crest=exp2(0.69*roil+0.217*foam.z)*(0.37+0.73*drive);
      float lift=shoal*crest;
      float curlShadow=bell((level-crestLine-0.047+0.013*foam.y)/(0.021+0.287*width));
      sea*=1.0-0.391*curlShadow*drive;
      float rise=smoothstep(0.353,0.917,lift);
      float activeBore=smoothstep(0.057,0.951,drive+0.411*bay+0.191*air);
      float wash=1.0-smoothstep(crestLine,crestLine+0.093+width,edge);
      float foamFront=rise*(0.417+0.637*activeBore);

      // At the leading edge the water spreads faster than the last
      // bubbles. During retreat it tears the film into long fingers.
      float draw=smoothstep(-0.447,0.619,foam.y+0.447*foam.z+0.141*pull);
      vec2 rip=run*vec2(26.79,14.37+6.9*incoming);
      rip.y+=3.71*surge+0.27*foam.y;
      vec2 traces=rivulets(rip+u_seed.zx,foam,time,waterPixel);
      float carry=wash*(0.37+0.431*incoming+0.31*drive);
      float fingers=draw*(0.119+0.627*traces.x+0.439*traces.y);
      float broken=0.091+0.219*draw+0.231*traces.x;
      float runup=carry*(fingers+0.49*broken)*smoothstep(0.0,0.037,edge);
      float widthLip=0.0017+0.0067*smoothstep(-0.361,0.719,foam.x+0.447*boil);
      float lip=bell((edge-0.529*widthLip)/(widthLip+film));
      float border=lip*(0.331+0.39*draw+0.411*traces.y);
      float bubbles=0.43*spray+0.397*grain+0.221*foam.z;
      float aerated=0.117+0.697*smoothstep(0.011,0.939,traces.y+0.41*traces.x+bubbles);
      float mass=foamFront*(aerated+0.319*traces.x);
      float breakers=0.631+0.613*u_complexity;
      mass*=0.873+0.169*breakers;
      float frothCover=clamp(mass+runup+border,0.0,1.0);
      float light=exp2(0.297*air+0.331*roil+0.691*bubbles*breakers);
      float tip=smoothstep(0.643,1.117,foamFront+0.71*bubbles+0.497*traces.x);
      // Low light rakes the upper faces of the breakers. Keep
      // individual edges sharp as water spreads through the shadow.
      float key=smoothstep(0.749,0.901,fn.y+0.019*air);
      float lit=0.171+0.523*key;
      float flecks=smoothstep(0.31,0.913,spray+0.671*grain+0.431*traces.x);
      float silver=(0.061+0.389*key)*tip+0.259*flecks+0.171*border;
      vec3 foamBody=salt*(light*lit*(0.713+0.287*activeBore)+silver);
      vec3 result=mix(sea,foamBody,frothCover);
      c=mix(c,result,water);
    }
    float wide=smoothstep(2.1,4.316,aspect);
    return c*(0.793-0.111*wide);
  }
`;
