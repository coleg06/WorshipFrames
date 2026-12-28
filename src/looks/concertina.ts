// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';

// Two open fans of heavy cotton stock. A peak and the next valley are
// held at fixed angles. The two faces unfold to their lengths on paper
// before sampling the fibres, so the tooth follows the foreshortening.
export const CONCERTINA = LOCATION + LIGHT_MOTION + LIGHT_THROW + glsl`
  struct Page {
    float f;
    float valley;
    float sector;
    float peak;
    float radius;
    float cut;
  };
  float valleyAt(float sector) {
    return 0.47+0.117*sin(1.73*sector+0.27*u_seed.w);
  }
  Page creaseAt(vec2 q,float angle,float leaf,float extent) {
    float radius=max(0.081,length(q));
    float phi=atan(q.x,q.y);
    float spoke=phi/angle+0.271*sin(u_seed.y)+0.09+0.217*leaf;
    float f=fract(spoke);
    float valley=valleyAt(floor(spoke));
    float part=min(f/valley,(1.0-f)/(1.0-valley));
    // A straight cut projects as a chord between two creases.
    float section=f<valley?valley:1.0-valley;
    float reach=cos(0.5*angle*section)/cos((part-0.5)*angle*section);
    float tip=0.48*u_p.y*angle*extent;
    float cut=radius-(extent+0.093*sin(2.39*phi+1.7))*reach;
    cut+=0.193*tip*part;
    return Page(f,valley,floor(spoke),1.0-part,radius,cut);
  }
  struct Fold {
    vec3 pigment;
    float peak;
    float edge;
  };
  Fold fan(vec2 p,vec2 centre,float angle,float extent,vec3 source,float leaf,float scale){
    Page page=creaseAt(p-centre,angle,leaf,extent);
    float ratio=u_resolution.x/u_resolution.y;
    float radius=page.radius;
    float pitch=radius*angle;
    float aa=min(0.121,1.041*filmPixel()/(pitch*scale));
    float f=page.f;
    float valley=page.valley;
    float rise=0.48*u_p.y;
    float left=f/valley;
    float right=(1.0-f)/(1.0-valley);
    float height=page.peak;
    float ll=length(vec2(valley,rise));
    float lr=length(vec2(1.0-valley,rise));
    float paperAlong=f<valley?left*ll:ll+lr*(1.0-right);
    float dx=pitch*(paperAlong/(ll+lr)-f);
    vec2 outwards=(p-centre)/radius;
    vec2 across=vec2(outwards.y,-outwards.x);
    vec2 sheet=p+across*dx;
    float area=coverage(ratio)/scale+0.319;
    vec2 st=0.5+sheet*vec2(1.0/gate,-1.0)/area;
    float mip=log2(max(1.0,941.0*filmPixel()*max(ll/valley,lr/(1.0-valley))/(area*scale)));
    float fibres=textureLod(u_material,st,mip).g;
    float tooth=log2((fibres+0.107)/0.91);
    float crease=0.00217+0.00037*tooth;
    float width=min(0.161,aa+crease/pitch);
    float ridge=min(f,1.0-f);
    float land=bell(ridge/width)*(width-aa)/width;
    float trough=bell((f-valley)/width);
    // For a pixel straddling a mountain fold, use the actual slope
    // from each adjacent sector, just as at an interior valley.
    float face=smoothstep(valley-width,valley+width,f);
    float crest=f-floor(f+0.5);
    float next=f>1.0-width?1.0:0.0;
    float prev=f<width?1.0:0.0;
    float slopeL=rise/valleyAt(page.sector+next);
    float slopeR=rise/(1.0-valleyAt(page.sector-prev));
    if(abs(crest)<width) face=1.0-smoothstep(-width,width,crest);
    vec2 dir=vec2(dot(source.xy,across),dot(source.xy,outwards));
    vec3 key=vec3(dir,source.z);
    float h=rise*angle*height;
    vec3 normalL=normalize(vec3(slopeL,-h,1.0));
    vec3 normalR=normalize(vec3(-slopeR,-h,1.0));
    float a=dot(normalL,key),b=dot(normalR,key);
    // Test angular clearance, not distance from a crest. Each face
    // sees only the ridge on the opposite side of its own valley.
    float runL=next>0.0?0.0:f;
    float runR=prev>0.0?0.0:1.0-f;
    float elevation=source.z-h*dir.y;
    float rimL=elevation-max(0.0,dir.x)*slopeL*runL/max(0.001,1.0-runL);
    float rimR=elevation-max(0.0,-dir.x)*slopeR*runR/max(0.001,1.0-runR);
    float accessL=smoothstep(-0.143,0.17,rimL);
    float accessR=smoothstep(-0.143,0.17,rimR);
    float mouth=1.0/(1.0+2.137*rise*(1.0-height));
    float reflection=mix(max(0.0,b),max(0.0,a),face);
    float scatter=0.17+0.217*reflection*(1.0-height);
    float direct=mix(max(a,0.0)*accessL,max(b,0.0)*accessR,face);
    vec2 light=(p+0.37*source.xy)*(2.0*leaf-1.0)-vec2(0.123,0.173);
    float lift=0.171+0.897*spot(light*vec2(1.51,0.83));
    float shade=bell((light.x+light.y*0.67-0.55)*5.07);
    lift*=1.0-0.581*shade;
    float paper=exp2(1.477*tooth+0.093*grainField(sheet,713.0));
    float base=0.019+scatter*mouth*0.249;
    vec3 body=gel(u_pal[1]),fold=gel(u_pal[2]),edge=gel(u_pal[3]);
    vec3 stock=mix(body,fold,0.47*leaf);
    vec3 lit=mix(pow(fold,vec3(1.793)),edge,0.679*leaf);
    vec3 c=stock*base+lit*direct*lift*(0.271+0.187*leaf);
    // The crushed crest is made of the same stock as its faces.
    float exposure=0.39*direct+0.61*max(max(a,b),0.0);
    vec3 crown=stock*base+lit*exposure*lift*(0.337+0.159*leaf);
    c=mix(c,crown,land*0.687);
    c*=paper*(1.0-0.271*trough);
    float line=page.cut+0.00107*grainField(p,149.0)+0.00037*tooth;
    return Fold(c,height,line);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float ratio=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(ratio/gate,0.47),0.59,1.871);
    vec2 p=framePoint(fn)/scale;
    float t=lightPhase();
    float range=lightThrow(1.093,1.149);
    float swing=swingAt(0.461,t,range)*u_p.z;
    float elevation=swingAt(1.939,2.0*t,range)*u_p.z;
    vec3 source=normalize(vec3(-0.691+swing,0.363+elevation,0.79));
    float field=ratio/scale;
    float extent=1.403+0.281*max(0.0,field-gate);
    float pitch=u_p.x/(0.837+0.321*u_complexity);
    float angle=0.617*pitch;
    vec2 axis=vec2(-0.391*field,-1.097);
    vec2 second=vec2(-0.429*field,-1.143);
    Fold nearFan=fan(p,axis,angle,extent,source,1.0,scale);
    Fold farFan=fan(-p,second,0.791*pitch,extent,vec3(-source.xy,source.z),0.0,scale);
    float aa=0.961*filmPixel()/scale;
    // Project back to the cut itself so the teeth move with the
    // shadow. Use the height there to refine the ray intersection.
    float baseGap=0.071+u_p.x*u_p.y*0.173*(1.0-farFan.peak);
    vec2 beam=source.xy/source.z;
    float lift=u_p.x*u_p.y*0.193;
    Page first=creaseAt(p-axis+beam*(baseGap+0.5*lift),angle,1.0,extent);
    float gap=baseGap+lift*first.peak;
    Page caster=creaseAt(p-axis+beam*gap,angle,1.0,extent);
    float soft=0.303*gap+aa;
    float shadow=1.0-smoothstep(-soft,soft,caster.cut);
    float penumbra=0.39*exp(-max(0.0,nearFan.edge)*10.71);
    vec3 back=farFan.pigment*(1.0-penumbra)*(1.0-0.681*shadow);
    float edge=bell(nearFan.edge/(0.0023+aa))*0.0023/(0.0023+aa);
    vec3 front=nearFan.pigment+gel(u_pal[3])*edge*(0.073+0.211*nearFan.peak);
    vec3 c=mix(front,back,smoothstep(-aa,aa,nearFan.edge));
    c=balanceGel(c,gel(u_pal[2]),fn);
    float face=mix(nearFan.peak,farFan.peak,smoothstep(-aa,aa,nearFan.edge));
    float y=luma709(c)/(0.159+0.077*face);
    return c*(1.0+0.073*y)*inversesqrt(1.0+y*y)+0.093*u_pal[0];
  }
`;
