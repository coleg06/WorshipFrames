// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';

// The weave and the mineral aggregate are part of the surface. A moving
// light can change their contrast, but their positions stay fixed.
const DAY = LOCATION + LIGHT_MOTION + LIGHT_THROW + glsl`
  // Vary the gust across speed settings without letting a long loop
  // double the arc of a bough or carry a window across the wall.
  float breezeTravel(float cadence){
    float d=lightThrow(cadence,1.49);
    return d*1.28/(1.0+0.563*d);
  }
`;
const SURFACE = DAY + glsl`
  struct Ground {
    float tilt;
    float body;
    float tooth;
    float relief;
  };
  Ground measureWall(vec2 fn,float scale,vec2 bias,float middle,vec2 sun){
    float aspect=u_resolution.x/u_resolution.y;
    float area=coverage(aspect)*scale;
    vec2 limit=0.5-vec2(aspect/gate,1.0)*0.5/area;
    vec2 hold=0.5+bias*limit;
    vec2 q=filmGate(fn,area,hold);
    vec2 dx=sun*vec2(1.0/gate,-1.0);
    float mip=log2(max(1.0,941.0*filmPixel()*(1.0+0.783*u_cameraSafe)/area));
    float light=textureLod(u_material,q,mip).g;
    float coat=textureLod(u_material,q,max(mip,3.67)).g;
    float forms=textureLod(u_material,q,max(mip,5.89)).g;
    vec2 delta=dx*0.00184*exp2(0.58*mip);
    float lee=textureLod(u_material,q-delta,mip).g;
    float lip=textureLod(u_material,q+delta,mip).g;
    float tilt=(coat-forms)/(0.043+forms);
    float body=log2((0.033+forms)/(0.033+middle));
    float tooth=log2((0.081+light)/(0.081+coat));
    return Ground(tilt,body,tooth,(lee-lip)/(0.093+coat+light));
  }
  float slit(float d,float radius,float blur){
    return smoothstep(-radius-blur,-radius+blur,d)*(1.0-smoothstep(radius-blur,radius+blur,d));
  }
  vec3 surfaceLight(vec3 c,vec2 fn) {
    // Broad sunlit areas have a shorter shoulder than small reflections.
    vec2 radial=(fn-0.5)*vec2(1.31,1.13);
    float roof=0.134+0.191*dot(radial,radial);
    float y=luma709(c)/roof;
    return c*(1.0+0.181*y)*inversesqrt(1.0+y*y)+0.09*u_pal[0];
  }
`;

// A penumbra gets both softer and more transparent when a narrow leaf
// recedes from the screen. Keep the shadow integrated across its width.
const BRANCH = glsl`
  float shelter(float x,float width,float radius) {
    float edge=sqrt(radius*radius+0.043*width*width);
    float span=sqrt(width*width+radius*radius);
    return (width/span)*(1.0-smoothstep(span-edge,span+edge,abs(x)));
  }
  // Project the wind in the local frame of each branch. Petioles start
  // on the moving twig. Independent twisting changes the area they hide.
  float bowAt(float seed,float t,float travel){
    float s=seed+0.079*u_seed.x;
    return swingAt(s+0.921,t,travel)+0.314*swingAt(2.49*s,2.0*t,travel);
  }
  float twig(vec2 p,vec2 root,vec2 end,float bend,float r,float seed,float t,float travel){
    vec2 stem=end-root;
    float len=length(stem);
    vec2 axis=stem/len;
    vec2 side=vec2(-axis.y,axis.x);
    vec2 q=vec2(dot(axis,p-root),dot(side,p-root))/len;
    float s=seed+0.079*u_seed.x;
    float wind=bowAt(seed,t,travel);
    float curl=bend+0.031*wind;
    float softness=r/len;
    float u=clamp(q.x,0.0,1.0);
    float d=length(q-vec2(u,4.0*curl*u*(1.0-u)));
    float trans=1.0-shelter(d,0.0181-0.0141*u,softness);
    if(q.x< -0.731||q.x>1.831||abs(q.y)>0.961+3.0*softness)return 1.0;
    for(int i=0;i<10;i++){
      float k=float(i);
      vec2 h=hash22(vec2(k+u_seed.x,s));
      vec2 g=hash22(vec2(k,s+12.13));
      float pair=floor(k*0.5);
      float joint=hash12(vec2(pair+7.1,s));
      float a=(pair+0.701*joint+0.284*g.x)*0.2;
      float depth=softness*(0.53+0.997*g.y);
      vec2 v=q-vec2(a,4.0*curl*a*(1.0-a));
      float span=(0.141+0.193*h.y)*(1.139-0.39*a);
      float range=1.361*span+3.31*depth;
      if(dot(v,v)>range*range)continue;
      float signY=(h.x+0.743*mod(k,2.0)<0.837)?-1.0:1.0;
      float twist=swingAt(6.63*g.y+s-2.13*a,2.0*t,travel);
      float turnOut=0.291+0.913*g.x+0.197*twist+0.137*wind;
      vec2 tangent=normalize(vec2(1.0,4.0*curl*(1.0-2.0*a)));
      vec2 dir=turn(signY*turnOut)*tangent;
      float x=dot(v,dir);
      float f=clamp(x/span,0.0,1.0);
      float leaf=4.0*f*(1.0-f);
      float arc=signY*span*(0.037+0.113*g.x-0.069*h.x+0.037*twist)*leaf;
      arc+=span*(0.131*g.y-0.087)*leaf*(2.0*f-1.0);
      float projection=0.171+0.829*abs(cos(2.93*h.x+0.493*twist));
      float roll=0.497+0.483*sin(8.373*f+4.69*h.y+twist);
      leaf*=0.863+0.283*roll;
      float width=span*(0.073+0.119*g.y)*projection*leaf*(0.81+0.397*f);
      float dist=length(v-dir*span*f-vec2(-dir.y,dir.x)*arc);
      float shade=shelter(dist,width+0.0027*(1.0-f),depth);
      // Newer tips are nearly translucent. A denser canopy brings in
      // another cluster without switching a branch abruptly on and off.
      float foliage=smoothstep(0.15,0.79,0.7*u_complexity+h.x);
      trans*=1.0-shade*(0.55+0.327*foliage+0.079*h.y);
    }
    return trans;
  }
  // Project a shorter fork growing from the very same point on the
  // curved stem. The whiplash of this twig trails its parent's gust.
  float forked(vec2 p,vec2 root,vec2 tip,vec2 shoot,float bend,float radius,float seed,float t,float travel) {
    float u=0.431;
    float curl=bend+0.031*bowAt(seed,t,travel);
    vec2 v=tip-root;
    vec2 joint=root+u*v+4.0*curl*u*(1.0-u)*vec2(-v.y,v.x);
    float breeze=0.139*bowAt(seed+2.617,t,travel);
    vec2 bud=joint+turn(breeze)*shoot;
    float lead=twig(p,root,tip,bend,radius,seed,t,travel);
    return lead*twig(p,joint,bud,-0.39*bend,0.821*radius,seed+2.617,t,travel);
  }
`;

const LEAVES = DAY + BRANCH;

// Blurred shadow coverage has a much lower spatial frequency than the
// fabric. The full-resolution pass samples it at the local surface relief.
export const OLIVE_AIR = LEAVES + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(pow(aspect/gate,0.43),0.55,1.64);
    float halfSpan=0.5*aspect/fit;
    float longStage=smoothstep(1.997,5.333,aspect);
    float nearSide=smoothstep(0.33,1.0,u_complexity);
    vec2 p=framePoint(fn)/fit;
    float t=lightPhase(),travel=breezeTravel(1.147);
    float swing=swingAt(0.583,t,travel);
    float crosswind=swingAt(1.31,2.0*t,travel);
    vec2 push=vec2(0.057*swing+0.017*crosswind,0.037*crosswind);
    float tall=1.0-smoothstep(0.51,1.31,aspect);
    vec2 a=p+vec2(halfSpan+0.229*tall,-0.274*tall)-0.031*swing;
    a*=vec2(1.0-0.313*longStage,1.0-0.23*longStage);
    vec2 b=p-vec2(halfSpan+0.199*tall,-0.19*tall)+0.017*crosswind;
    b.y+=0.073;
    b*=vec2(1.0-0.249*longStage,1.0-0.197*longStage);
    float pixel=0.41*filmPixel()/fit;
    float tree=forked(a,vec2(-0.2,-0.38),vec2(0.47,0.314)+push,vec2(0.397,0.051),-0.096,0.011+pixel,7.13,t,travel);
    tree*=twig(a,vec2(-0.31,-0.17),vec2(0.21,0.62)-0.7*push,0.107,0.031+pixel,3.33,t,travel);
    tree*=twig(a,vec2(0.01,0.73),vec2(0.691,0.371)+1.23*push,0.163,0.024+pixel,10.1,t,travel);
    tree*=forked(b,vec2(0.063,-0.55),vec2(-0.394,0.209)-0.79*push,vec2(-0.397,0.214),0.061,0.0137+pixel,2.6,t,travel);
    tree*=twig(b,vec2(0.13,0.72),vec2(-0.29,-0.17)+1.0*push,0.074,0.043+pixel,5.94,t,travel);
    tree*=twig(b,vec2(0.21,-0.193),vec2(-0.609,0.413)-0.831*push,-0.089,0.017+pixel,19.641,t,travel);
    float dapple=twig(a,vec2(-0.12,0.58),vec2(0.756,0.017)+0.617*push,0.076,0.023+pixel,43.6,t,travel);
    tree*=mix(1.0,dapple,nearSide);
    return vec3(tree);
  }
`;

export const TABLE_LINEN = SURFACE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(pow(aspect/gate,0.43),0.55,1.64);
    vec2 p=framePoint(fn)/fit;
    float t=lightPhase(),travel=breezeTravel(1.147);
    float swing=swingAt(0.583,t,travel);
    float crosswind=swingAt(1.31,2.0*t,travel);
    vec2 key=normalize(vec2(-0.13-0.391*u_p.x,0.871));
    float size=1.328+33.6*(u_p.y-0.006);
    Ground cloth=measureWall(fn,size,vec2(0.971,0.341),0.491,key);
    float weave=u_p.z*(1.0-0.26*u_cameraSafe);
    float flax=cloth.body+1.21*cloth.tilt+weave*(cloth.tooth+0.413*cloth.relief);
    vec2 rayShift=key*(0.029*cloth.body+0.0043*cloth.tilt);
    vec2 light=turn(-0.127-0.479*u_p.x)*(p+rayShift);
    light.y-=0.361*(u_p.x-0.537);
    float beam=slit(light.y-0.18,0.871*u_p.w,0.079);
    float slim=slit(light.y+0.05+0.871*u_p.w,0.046,0.064);
    float lightPath=0.082+0.842*beam+0.517*slim;
    vec2 st=fn+rayShift*fit*vec2(1.0/aspect,1.0);
    float tree=texture(u_lightField,st).r;
    float air=0.857+0.243*u_complexity;
    vec3 moss=gel(u_pal[1]), sage=gel(u_pal[2]), cream=gel(u_pal[3]);
    float opening=clamp(1.0-(1.0-tree)*air,0.013,1.0);
    float fill=0.017+0.041*spot((p+vec2(0.27,-0.13))*1.33);
    // A breeze moves the shade in front of a stationary opening.
    float cloud=0.927+0.137*swing+0.059*crosswind;
    float sun=cloud*lightPath*(0.014+0.279*opening);
    float edge=smoothstep(-0.213,0.62,light.y);
    float bleed=0.793+edge*(0.193+0.279*smoothstep(-0.6,0.531,p.x));
    vec3 dye=pow(mix(moss,sage,0.627),vec3(1.713));
    vec3 reflected=mix(moss,sage,0.195)*fill+mix(dye,cream,0.091+0.431*edge*tree)*sun*bleed*1.56;
    vec3 c=balanceGel(reflected*exp2(1.117*flax),sage,fn);
    return surfaceLight(c,fn);
  }
`;

const ARCH = glsl`
  vec2 portico(vec2 p,float width,float fit,float slant){
    float radius=0.731*u_p.z;
    float side=0.049+0.133*smoothstep(0.67,2.419,width);
    // Keep the crown of even a wide fanlight in frame. Both the bar
    // and the penumbra follow the direction of the incident light.
    float retreat=max(1.0,radius/(0.399*width));
    vec2 q=p-vec2(side*width,0.009);
    q*=retreat;
    q.x-=slant*q.y;
    q.y+=0.367*slant*q.x;
    q.y*=max(1.0,fit*radius/(0.413*retreat));
    return q;
  }
`;

export const WINDOW_SHADE = LEAVES + ARCH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(pow(aspect/gate,0.39),0.697,1.149);
    vec2 p=framePoint(fn)/fit;
    float t=lightPhase(),travel=breezeTravel(1.129);
    float wind=swingAt(2.61,t,travel), breeze=swingAt(1.31,2.0*t,travel);
    float slant=0.591-0.927*u_p.x;
    vec2 q=portico(p,aspect/fit,fit,slant);
    // Express the canopy in aperture radii. All three roots lie
    // outside the widest pane even when the gust reverses.
    float size=0.337/(0.731*u_p.z);
    float aa=0.433*filmPixel()*size/fit;
    vec2 branch=q*size;
    vec2 push=vec2(0.053*wind,0.057*breeze);
    float tree=forked(branch,vec2(0.433,-0.531),vec2(0.103,0.049)+0.037*wind-push,vec2(-0.301,0.139),-0.077,0.013+aa,2.9,t,travel);
    tree*=twig(branch,vec2(0.52,0.123),vec2(-0.081,0.237)+0.061*breeze-push,0.063,0.015+aa,6.19,t,travel);
    tree*=twig(branch,vec2(-0.57,-0.46),vec2(0.093,-0.12)+0.061*wind,-0.079,0.029+aa,1.57,t,travel);
    return vec3(tree);
  }
`;

export const HIGH_ARCH = SURFACE + ARCH + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(pow(aspect/gate,0.39),0.697,1.149);
    vec2 p=framePoint(fn)/fit;
    float t=lightPhase(),travel=breezeTravel(1.129);
    float wind=swingAt(2.61,t,travel), breeze=swingAt(1.31,2.0*t,travel);
    float slant=0.591-0.927*u_p.x;
    vec2 key=normalize(vec2(slant,0.91));
    Ground wall=measureWall(fn,1.03,vec2(-0.137,0.107),0.438,key);
    float relief=u_p.w*(1.0-0.31*u_cameraSafe);
    float body=2.193*wall.body*u_p.y+(1.39*wall.tooth+1.893*wall.tilt)*relief;
    vec2 ray=key*(0.0141*wall.body*u_p.y+0.006*wall.tilt*relief);
    float radius=0.731*u_p.z;
    vec2 q=portico(p+ray,aspect/fit,fit,slant);
    // A segmental fanlight over a pair of long panes. The top of the
    // opening is further from the wall and throws a wider penumbra.
    float dist=length(vec2(q.x,1.071*max(0.0,q.y)))-radius;
    float aa=0.61*filmPixel()/fit;
    float soft=0.012+aa+0.021*smoothstep(-0.53,0.43,q.y-1.043*slant*q.x);
    float aperture=1.0-smoothstep(-soft,soft,dist);
    float transom=slit(q.y,0.023,soft);
    float upright=slit(q.x,0.016,soft);
    float lead=slit(abs(q.x)-q.y,0.009,soft*1.39)*smoothstep(-0.006,0.021,q.y);
    float pane=1.0-max(transom,max(upright,lead));
    // The panes are not perfectly planar. Let shallow variations in
    // thickness focus the light slightly, without moving the masonry.
    vec2 glass=vec2(4.13,2.731)*q+u_seed.yz;
    float ripple=0.233*brush(1.7*glass)+0.107*brush(6.18*glass);
    float caustic=1.0+ripple;
    float sky=0.5*(1.0-smoothstep(-0.24,0.32,dist));
    vec2 st=fn+ray*fit*vec2(1.0/aspect,1.0);
    float tree=texture(u_lightField,st).r;
    float occlusion=1.0-(0.736+0.236*u_complexity)*(1.0-tree);
    float cloud=0.83+0.137*wind+0.041*breeze;
    float ambient=spot((p+vec2(0.58,0.183))*vec2(0.83,1.37));
    float wash=0.049+0.167*sky*sky+0.061*ambient*cloud;
    float sun=aperture*pane*(0.034+0.371*occlusion)*caustic*exp2(1.73*wall.relief*relief);
    sun*=cloud*(1.237+0.391*q.y);
    vec3 ash=gel(u_pal[1]),grey=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 lit=pow(mix(ash,grey,0.29),vec3(1.39))*wash+pow(mix(white,grey,0.116),vec3(1.947))*sun;
    return surfaceLight(balanceGel(lit*exp2(body),grey,fn),fn);
  }
`;

export const ADOBE = SURFACE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float fit=clamp(pow(aspect/gate,0.491),0.637,1.67);
    vec2 p=framePoint(fn)/fit;
    float t=lightPhase(),travel=breezeTravel(1.237);
    float swing=swingAt(1.147,t,travel);
    float tilt=swingAt(2.039,t,travel);
    float angle=0.51;
    vec2 key=turn(-angle)*vec2(-0.91,0.416);
    float scale=1.019+1.81*(u_p.z-0.30);
    vec2 bias=0.21*sin(u_seed.zx);
    Ground wall=measureWall(fn,scale,bias,0.243,key);
    float relief=u_p.y*(1.0-0.193*u_cameraSafe);
    float rough=wall.tooth+1.34*wall.tilt;
    float height=wall.body+0.81*wall.tilt;
    vec2 ray=p+0.037*key*height*relief;
    vec2 aperture=turn(-angle)*ray;
    float x=aperture.x-0.147;
    float soft=0.023+0.073*smoothstep(-0.63,0.731,aperture.y);
    float width=0.553*u_p.x;
    float beam=slit(x,width,soft+0.073);
    float flare=slit(x+width+0.19,0.037,soft);
    float line=slit(x+width+0.269,0.021,soft+0.023)*u_complexity;
    float cloud=airAt(p*vec2(1.07,1.39),1.37*travel);
    // A cloud edge travels over the fixed slits. Only the bright
    // part of the shaft sweeps across the wall.
    float pool=bell((x-0.391*swing+0.41*aperture.y)*2.47);
    float clarity=clamp(0.63+(0.241+0.437*u_complexity)*cloud+0.073*tilt+0.571*pool,0.247,1.37);
    float glow=bell(x/(width+0.38));
    float shade=1.0-0.631*slit(aperture.y+0.371,0.037,0.119);
    float grazing=exp2(2.1*relief*wall.relief);
    vec3 clay=gel(u_pal[1]),sand=gel(u_pal[2]),glaze=gel(u_pal[3]);
    float spill=0.029+0.123*glow;
    float roughness=0.91+0.279*u_complexity;
    float sun=(beam*0.393+0.371*flare+0.293*line)*shade*clarity;
    vec3 base=pow(mix(clay,sand,0.427),vec3(1.89))*spill;
    vec3 shine=pow(mix(sand,glaze,0.151),vec3(1.67))*sun*grazing;
    float textureEV=0.823*wall.body+roughness*1.193*rough*relief;
    return surfaceLight(balanceGel((base+shine)*exp2(textureEV),sand,fn),fn);
  }
`;
