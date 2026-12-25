// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LIGHT_RESPONSE, RADIANCE } from './radiance.js';

// All studies share mouth-blown glass, recessed lead cames and moving
// illumination. Geometry is built in frame heights so circles stay circular.
export const TRACERY = RADIANCE + glsl`
  float sgTime(){return u_theta*max(u_osc,u_wind);}
  vec2 sgWind(){return orbit(sgTime())*min(1.2,u_R);}
  float sgPx(){return 0.84/u_resolution.y;}
  float sgEdge(float d,float width){
    float aa=sgPx();
    return 1.0-smoothstep(width-aa,width+aa,abs(d));
  }
  float sgArch(vec2 p,float r,float point){
    // Two arcs meet on the centreline, tangent to the side jambs.
    return length(vec2(abs(p.x)+r*point,max(0.0,p.y)))-r*(1.0+point);
  }
  vec3 sgTint(float tile){
    float h=fract(tile*0.618034+u_seed.z*0.27);
    vec3 cold=gel(u_pal[1]),warm=gel(u_pal[2]);
    vec3 c=dye(cold,warm,smoothstep(0.22,0.79,h));
    return mix(c,gel(u_pal[3]),0.94*smoothstep(0.78,0.98,h));
  }
  vec3 sgGlass(vec2 p,float seam,float width,float tile,float roughness){
    float t=sgTime();
    vec2 q=p+u_seed.xy;
    float gas=brush(q*34.0)+0.44*brush(q*96.0);
    float stria=brush(vec2(q.x*123.0+gas*1.3,q.y*32.0));
    float ripple=gas*0.56+stria*0.34;
    float beam=sin(p.x*5.8+2.5*p.y+t+1.1*sin(p.y*5.1+u_seed.x));
    float hot=bell(3.6*(beam+0.21*ripple));
    float variation=0.12+0.82*roughness;
    float focus=exp2(clamp(variation*ripple*1.83,-2.2,1.7));
    float beamX=p.x+0.76*p.y-0.36*sin(t+u_seed.z);
    float spill=bell((beamX-0.14)*3.45)+0.46*bell((beamX+0.82)*4.3);
    float backlight=0.42+1.92*spill+0.31*hot;
    float flux=(0.109+0.204*hot+0.072*beam*beam)*focus*backlight;
    flux*=0.38+0.84*fract(tile*0.41421+0.2);
    float aa=sgPx();
    float lead=sgEdge(seam,width);
    float bevel=bell((abs(seam)-width-0.002)/(0.0018+aa));
    float bevelGain=0.0021/(0.0015+aa);
    float glint=bell((p.y+0.2*p.x-0.29*sin(t+tile))*15.0);
    vec3 tint=sgTint(tile);
    vec3 glass=tint*flux+u_pal[0]*0.38;
    glass+=mix(tint,u_pal[3],0.43)*bevel*bevelGain*(0.11+glint*1.17);
    glass+=u_pal[3]*(0.04*spill+0.12*hot)*spill;
    glass*=0.37+0.63*smoothstep(width,width+0.012,abs(seam));
    vec3 metal=u_pal[0]*0.42+u_pal[3]*(0.006+0.025*glint)*bevelGain;
    return mix(glass,metal,lead);
  }
  vec3 sgAir(vec2 p) {
    vec2 q=p*vec2(2.6,4.1)+u_seed.yw+sgWind()*0.45;
    float cloud=billow(q);
    return u_pal[0]+mix(gel(u_pal[1]),gel(u_pal[2]),0.34+0.42*cloud)*0.023*exp2(2.2*cloud);
  }
  vec3 sgDust(vec2 p,float light){
    float t=sgTime();
    vec2 q=(p+0.038*orbit(t))*vec2(18,21)+u_seed.yw;
    vec2 cell=floor(q),h=hash22(cell);
    vec2 d=fract(q)-0.17-h*0.66;
    float aa=sgPx()*20.0;
    float glint=spot(d/(0.024+aa))*0.039/(aa+0.036);
    return u_pal[3]*light*glint*pow(hash12(cell+7.5),3.0)*(0.58+0.42*sin(t+h.y*TAU));
  }
  vec3 sgPrint(vec3 c,vec2 fn){
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),0.5);
    // Follow the backlight along the leadwork rather than attenuating
    // the centre boss and leaving a circle of unlit glass.
    float exposure=0.69+0.16*dot(fn-0.5,vec2(-0.62,0.88));
    float shaft=fn.x-0.48*fn.y+0.11*sin(sgTime());
    vec3 halo=mix(gel(u_pal[1]),u_pal[3],0.32)*0.103*bell(7.6*shaft);
    c+=halo*fn.y;
    c=balanceGel(c,tint,fn)*u_p.x*exposure;
    float y=luma709(c)/0.147;
    return c*(1.0+0.076*y)/sqrt(1.0+y*y);
  }
  // A rose is laid out with a centre boss, two petal rings, a string of
  // roundels and a bevelled frame. All polar distances are converted to
  // world units before antialiasing.
  vec3 sgRose(vec2 p,float size,float petals,float textureAmount,float faceted){
    vec2 q=p/size;
    float r=length(q);
    float a=atan(q.y,q.x+0.000001);
    float unit=TAU/petals;
    float sector=floor(a/unit+0.5);
    float local=a-unit*sector;
    vec2 cell=vec2(cos(local),sin(local))*r;
    float petal=length((cell-vec2(0.51,0))*vec2(0.52,1.0));
    float outer=length(cell-vec2(0.834,0));
    float lobe=length((cell-vec2(0.33,0))*vec2(0.79,1.0));
    float band=min(abs(r-0.14),min(abs(r-0.70),min(abs(r-0.965),abs(r-1.0))));
    float d=min(abs(petal-0.118),min(abs(outer-0.098),abs(lobe-0.067)));
    vec2 gem=cell-vec2(0.834,0);
    float trefoil=length(abs(gem)-vec2(0.031,0.031));
    d=min(d,min(abs(outer-0.076),abs(trefoil-0.029)));
    d=min(d,abs(petal-0.089));
    float bar=abs(sin(0.5*petals*(a+0.5*unit)))*2.0*r/petals;
    if(r<0.145)d=min(abs(r-0.115),abs(length(cell-vec2(0.071,0))-0.018));
    else d=min(d,bar);
    float facet=abs(r-(0.50+0.078*cos(local*petals)))*0.48;
    d=mix(d,min(d,facet),faceted);
    float seam=min(d,band*0.66)*size;
    float tile=mod(sector,petals)+3.0*step(petal,0.118)+8.0*step(outer,0.098)+11.0*step(lobe,0.067);
    if(r<0.14)tile=3.0+step(r,0.115);
    tile+=step(outer,0.076)*1.7+step(trefoil,0.029)*0.85+step(petal,0.089)*2.0;
    vec3 glass=sgGlass(p,seam,0.0031,tile,textureAmount);
    float rim=sgEdge((r-1.03)*size,0.004);
    float outside=smoothstep(1.0-sgPx()/size,1.0+sgPx()/size,r);
    return glass*(1.0-outside)+u_pal[3]*rim*0.135;
  }
  vec3 sgDiamonds(vec2 p,float scale,float seed,float width){
    vec2 grid=turn(PI*0.25)*p*scale;
    vec2 f=fract(grid)-0.5;
    float frame=(0.5-max(abs(f.x),abs(f.y)))/scale;
    float jewel=length(f)-0.294;
    float d=min(frame,abs(jewel)/scale);
    vec2 index=floor(grid);
    float tile=seed+hash12(index+u_seed.zw)*29.0+step(jewel,0.0)*3.31;
    return sgGlass(p,d,width,tile,0.69);
  }
`;

export const ROSE = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float t=sgTime();
    vec2 q=turn(0.018*sin(t))*(p-vec2(-0.30*aspect,0.22)-0.017*sgWind());
    float size=u_p.y*1.47;
    vec3 glass=sgRose(q,size,10.0+2.0*floor(2.8*u_complexity),u_p.w,0.0);
    float x=p.x+0.31*aspect+1.19*(p.y-0.26)+0.125*sin(t);
    float shaft=bell(x*2.5)+0.75*bell((x-0.24)*12.0)+0.43*bell((x+0.31)*16.0);
    vec3 c=sgAir(p)+glass*1.58;
    c+=gel(u_pal[2])*shaft*u_p.z*0.19;
    c+=u_pal[3]*0.55*bell(length(q+vec2(0.20,-0.05))*6.0)*u_p.z;
    c+=u_pal[3]*bell((length(q)-size)*4.6)*0.053*u_p.z;
    return sgPrint(c+sgDust(p,0.16+0.64*shaft),fn);
  }
`;

export const CAUSTICS = glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    vec2 q=p*u_p.z+sgWind()*0.048;
    q+=vec2(brush(p*8.0+u_seed.zw),brush(p.yx*7.1+u_seed.xy))*0.022*u_p.w;
    float size=u_p.y*(0.68+0.23*u_complexity);
    float r=length(q);
    vec3 c=sgRose(q,size,16.0,0.86,1.0)*0.98;
    float ray=sin(40.0*atan(q.y,q.x+0.0001)+1.2*sin(sgTime())+1.9*brush(q*12.0));
    c+=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.5*ray)*0.11*bell((r-size*0.74)*4.0);
    return sgPrint(c+sgAir(p)*0.71,fn);
  }
`;

export const FACETED = glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=framePoint(fn);
    vec2 q=turn(0.033*sin(sgTime()))*p;
    float r=length(q)/u_p.y;
    float a=atan(q.y,q.x+0.00001);
    float sides=8.0+floor(4.0*u_complexity)*2.0;
    float sector=floor(a*sides/TAU+0.5);
    float phi=a-sector*TAU/sides;
    vec2 f=vec2(cos(phi),sin(phi))*r;
    float tier=floor(f.x*9.6);
    float diagonal=abs(abs(f.y)-0.18*f.x*fract(f.x*9.6));
    float d=min(abs(fract(f.x*9.6+0.5)-0.5)/9.6,min(abs(f.y),diagonal));
    float tile=mod(sector,sides)+tier*7.0+sign(f.y)*2.26;
    vec3 c=sgGlass(p,d,0.0019+0.003*u_p.z,tile,0.36);
    float inner=smoothstep(0.19,0.33,r);
    vec3 boss=sgRose(q,0.275*u_p.y,sides,0.34,0.0);
    c=mix(sgAir(p)+boss,c,inner);
    c+=u_pal[3]*0.095*bell(r*5.6);
    c+=u_pal[3]*u_p.w*0.14*bell((r-0.31)*19.0);
    return sgPrint(c,fn);
  }
`;

export const TIFFANY = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=sgTime();
    vec2 q=turn(0.36)*p;
    q.y+=u_p.y*(0.13*sin(4.5*q.x+0.33*sin(t))+0.057*sin(8.4*q.x+0.26*cos(t)));
    q.x+=0.069*cos(6.0*q.y+0.22*sin(t));
    q*=vec2(2.4,4.6+2.1*u_complexity)/u_p.z;
    float f=fract(q.y);
    float stem=abs(sin(PI*q.x))*0.29;
    float leaf=abs(abs(f-0.49)-stem);
    float d=min(min(f,1.0-f),min(leaf,abs(f-0.49)))/7.2;
    d=min(d,abs(fract(q.x+0.5)-0.5)/3.2);
    float tile=floor(q.y)*3.0+floor(q.x)*2.0+step(stem,abs(f-0.49))*3.5+step(0.49,f);
    vec3 glass=sgGlass(p,d,0.003,tile+u_p.w*4.31,0.96);
    return sgPrint(glass+sgAir(p),fn);
  }
`;
export const MOSAIC = glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 view=p+0.016*sgWind();
    float t=sgTime();
    float scale=(7.7+4.38*u_complexity)*u_p.y;
    vec2 q=turn(0.31)*view*scale;
    q+=0.41*vec2(brush(view*3.6+u_seed.xy),brush(view.yx*3.4+u_seed.zw));
    vec2 cell=floor(q);
    vec3 nearest=vec3(10);
    vec2 face=vec2(0);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 id=cell+vec2(i,j);
      vec2 h=hash22(id+u_seed.xy);
      vec2 d=q-id-0.16-0.68*h;
      float depth=dot(d,d);
      if(depth<nearest.x){
        nearest=vec3(depth,nearest.x,73.0*h.x);
        face=d;
      }
      else nearest.y=min(nearest.y,depth);
    }
    float seam=(sqrt(nearest.y)-sqrt(nearest.x))*0.58/scale;

    // Curved strips of drawn glass run through the mosaic. Each roundel
    // is bounded by two lead cames and divided into small fan-shaped panes.
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.56,1.62,aspect);
    vec2 center=(view+vec2(0.322*aspect,-0.312-0.067*tall))*(1.0+0.34*tall);
    float r=length(center);
    float theta=atan(center.y,center.x+1e-7);
    float arc=abs(r-0.333)-0.036;
    float edge=abs(r-0.673)-0.018;
    float border=min(arc,edge);
    float count=arc<edge?23.0:47.0;
    float sector=theta*count/TAU;
    float divider=abs(fract(sector)-0.5)*TAU*r/count;
    float tile=nearest.z;
    float width=0.00184+u_p.w*0.0019;
    if(border<0.0){
      seam=divider;
      face=vec2(fract(sector+0.5)-0.5,(r-(arc<edge?0.333:0.673))*12.0);
      tile=4.9*mod(floor(sector+0.5),count)+0.21;
    }
    seam=min(seam,abs(border));
    float outside=abs(r-0.277);
    seam=min(seam,outside);
    float spoke=8.0*theta/TAU;
    float a=TAU*(fract(spoke+0.5)-0.5)/8.0;
    vec2 petal=r*vec2(cos(a),sin(a))-vec2(0.157,0.0);
    float leaf=(length(petal*vec2(0.53,1.0))-0.048);
    float rose=min(leaf,r-0.055);
    if(rose<0.0){
      face=r<0.055?center*9.1:petal*vec2(4.07,8.53);
      seam=0.069;
      tile=r<0.055?2.71:0.43+0.76*mod(floor(spoke+0.5),8.0);
    }
    seam=min(seam,abs(rose));
    vec3 glass=sgGlass(view,seam,width,tile,0.97);
    vec3 jewel=sgTint(tile),opal=gel(u_pal[3]);
    float radiusLight=0.51+0.17*sin(t+0.91);
    float flare=spot((center-vec2(0.091,0.037)+0.069*sgWind())*4.51);
    float shaft=view.x-0.73*view.y+0.26+0.21*sin(t);
    float shine=bell(shaft*4.46)+0.69*bell((shaft-0.96)*6.14);
    float beam=brush(vec2(shaft*28.1,0.17*cos(t)+u_seed.z));
    float key=0.124+0.44*bell((r-radiusLight)*6.8)+0.43*shine+1.51*flare;
    float facet=dot(face,vec2(sin(tile),cos(tile)));
    float wave=brush(view*32.7+u_seed.wx)+0.38*brush(view*96.4+u_seed.yw);
    float stria=bell(3.27*(sin(9.7*facet+tile+0.41*wave)+wave*0.71));
    float spark=bell(17.8*(r-radiusLight+0.026*wave+0.017*facet));
    float wire=bell((seam-width-0.0014)/(0.00087+sgPx()));
    float inside=smoothstep(width,width+sgPx(),seam);
    float glint=bell(5.71*sin(0.61*tile+2.71*facet+t+0.21*wave));
    glass*=key*exp2(1.29*facet+0.61*wave);
    glass+=jewel*key*stria*inside*(0.059+0.196*u_p.z);
    glass+=mix(jewel,opal,0.57)*inside*glint*key*u_p.z*(0.23+0.83*spark);
    glass+=mix(opal,vec3(1.0),0.36)*wire*u_p.w*key*(0.13+0.69*glint+spark*1.42);
    vec3 sun=mix(opal,vec3(1.0,0.87,0.59),0.51);
    glass+=opal*(0.042+0.04*beam)*shine*shine+sun*0.087*flare;
    glass+=sun*(0.15+0.56*glint)*inside*flare*(1.0-smoothstep(0.0,0.019,rose));
    vec3 c=sgPrint(glass*0.89+sgDust(p,(spark+shine)*u_p.z),fn);
    // Leave room above the shoulder for the small moving edge reflections.
    c+=sun*0.17*flare*flare*inside*inside*bell(rose*14.8)*u_p.x;
    c+=sun*0.143*wire*(1.0-smoothstep(0.0,0.023,abs(rose)))*(0.17+u_p.w);
    return c+mix(jewel,vec3(1.0),0.57)*u_p.z*wire*glint*key*(0.241+0.63*spark);
  }
`;

// A pointed opening with stone reveal, raised brass lip and a diamond
// lattice. The distance to the opening also shapes the scattered light.
export const MULLIONS = glsl`
  vec3 sgOpening(vec2 p,float r,float point,float seed,float bottom) {
    float d=max(sgArch(p,r,point),bottom-p.y);
    float inside=1.0-smoothstep(-sgPx(),sgPx(),d);
    vec3 glass=sgDiamonds(p,9.5+5.7*u_complexity,seed,0.0026);
    float inner=sgEdge(d+0.018,0.004);
    float brass=sgEdge(d-0.008,0.0018);
    float lip=sgEdge(d-0.031,0.0022);
    float stone=0.56+0.23*brush(p*85.0+u_seed.zw);
    vec3 frame=gel(u_pal[1])*(lip*0.031+0.019*exp(-abs(d)*42.0));
    frame+=u_pal[3]*brass*(0.075+0.16*bell((p.y-0.21*sin(sgTime()))*13.0));
    return glass*inside*(1.0-0.87*inner)+stone*frame;
  }
  float sgShaft(vec2 p,float angle,float width,float t){
    float x=p.x+p.y*angle+0.053*sin(t);
    float f=brush(vec2(x*7.0+u_seed.y,0.34*sin(t)));
    float aperture=0.48+0.44*f+0.064*sin(x*80.0+u_seed.x);
    return max(0.0,aperture)*bell(x/width);
  }
`;
export const LANCET = MULLIONS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=sgTime();
    vec2 q=p-vec2(-0.304*u_resolution.x/u_resolution.y,0.12);
    vec3 c=sgAir(p);
    float light=0.0;
    for(int i=0;i<3;i++){
      float k=float(i)-1.0;
      vec2 w=q-vec2(k*0.237,0.09-0.116*abs(k));
      float beam=sgShaft(w,1.75*u_p.y,0.083+0.10*u_p.w,t+k);
      c+=sgOpening(w,0.089,1.12,k*6.42,-0.48);
      c+=sgTint(k+3.93)*beam*(0.14+0.27*u_p.w);
      light+=beam;
    }
    c+=u_pal[3]*(0.16*spot((q-vec2(0.03,0.12))*5.1)+0.064*light);
    return sgPrint(c+sgDust(p,u_p.z*(0.28+1.98*light)),fn);
  }
`;
export const CLERESTORY = MULLIONS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float t=sgTime();
    float span=0.355-0.117*u_complexity;
    float index=floor(p.x/span+0.5);
    vec2 q=p-vec2(index*span,0.385+0.061*cos(1.91*p.x));
    vec3 c=sgAir(p)+sgOpening(q,span*0.303,0.65,index*5.98,-0.183);
    float x=p.x+u_p.y*(p.y-0.35)+0.073*sin(t);
    float u=fract(x/span+0.5)-0.5;
    float transmittance=bell(u/(0.31*u_p.z));
    float mist=0.5+0.43*billow(p*vec2(2,4)+u_seed.yz+sgWind());
    float beam=(0.089+0.36*transmittance)*mist*exp(-max(0.0,0.24-p.y)*3.75);
    vec3 tint=dye(gel(u_pal[1]),gel(u_pal[2]),0.5+0.49*sin(7.0*x+u_seed.w));
    c+=mix(tint,u_pal[3],0.44)*beam;
    c+=tint*0.042*bell((p.y+0.47)*11.0)*(0.48+transmittance);
    return sgPrint(c+sgDust(p,u_p.w*(beam*4.7+0.12)),fn);
  }
`;
export const TRANSEPT = MULLIONS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    vec2 q=p/vec2(u_p.y*min(1.0,0.64*u_resolution.x/u_resolution.y),u_p.z);
    vec2 w=vec2(abs(q.x)-0.57,q.y-0.14);
    float radius=0.13+0.066*u_complexity;
    float d=sgArch(w,radius,1.06);
    vec3 c=sgAir(p)+sgOpening(w,radius,1.06,1.26,-0.69)*1.46;
    float vault=sgArch(vec2(q.x,q.y+0.15),0.31,1.16);
    c+=gel(u_pal[1])*(0.11*sgEdge(vault,0.008)+0.08*sgEdge(vault-0.037,0.014));
    vec3 rose=sgRose(q-vec2(0,0.335),0.138,8.0,0.67,0.0);
    c+=rose*1.88;
    float shaft=sgShaft(w,0.52,0.215,sgTime());
    c+=mix(gel(u_pal[1]),u_pal[3],0.32)*shaft*0.25;
    c+=gel(u_pal[2])*u_p.w*0.076*exp(-abs(d)*13.0);
    c+=sgDust(p,shaft);
    return sgPrint(c,fn);
  }
`;
export const ABBEY = glsl`
  // Two walls converging on the choir. Project a repeated bay in wall
  // coordinates so that the width, sill and ridge recede together.
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=sgTime();
    vec2 wind=sgWind();
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    float across=clamp(aspect*0.54,0.363,2.11);
    vec2 v=p-vec2(aspect*0.145+0.006*wind.x,-0.079);
    float span=max(0.116,abs(v.x)/across);
    float floorY=v.y+0.311*span;
    float reflection=1.0-smoothstep(-sgPx(),sgPx(),floorY);
    float stone=brush(11.0*p+u_seed.yz);
    float breakUp=0.68*brush(p*vec2(35.0,172.0))+0.32*grainField(p,370.0);
    float spread=reflection*smoothstep(0.0,0.16,-floorY);
    float depth=(1.0/span-1.0)*0.972;
    float bay=floor(depth+0.5);
    vec2 local=vec2((depth-bay)*0.791, (abs(floorY)-0.311*span)/span-0.151);
    local+=spread*vec2(0.033,0.135)*breakUp;
    float fade=smoothstep(0.122,0.36,span)*smoothstep(0.085,0.175,abs(v.x));
    float key=bell((depth-0.07-0.17*wind.x)*1.9);
    float w=0.281;
    float opening=max(sgArch(local,w,0.62),-local.y-0.362);
    float mullion=sgArch(vec2(abs(local.x)-0.131,local.y+0.071),0.111,1.08);
    float rose=length(local-vec2(0.0,0.206))-0.098;
    float cut=max(min(rose,mullion),opening+0.021);
    float aa=sgPx()/span;
    float inside=1.0-smoothstep(-aa,aa,cut);
    vec2 glassPoint=local+vec2(0.13*bay,0);
    float pitch=7.3+u_complexity*4.0;
    vec3 glass=sgDiamonds(glassPoint,pitch,0.72+bay*3.426,0.0023);
    if(rose<aa){
      vec2 petal=(local-vec2(0.0,0.206));
      float a=atan(petal.y,petal.x+0.0001);
      float spoke=abs(sin(3.0*a))*length(petal)/3.0;
      glass=sgGlass(petal,min(spoke,abs(rose+0.067)),0.0024,floor(a*3.0/PI)+3.0,0.47);
    }
    vec3 sun=mix(gel(u_pal[2]),gel(u_pal[3]),0.72);
    vec3 shade=mix(gel(u_pal[1]),gel(u_pal[2]),0.28);
    float cloud=billow(p*2.8+wind*0.42+u_seed.yx);
    float daylight=(0.78+0.54*key)*exp2(1.87*cloud*u_p.z);
    vec3 c=glass*inside*(1.03+0.56*key)*daylight;
    // Ridged stone ribs and the alternating shadow of the pillars.
    float rib=bell((opening-0.007)*130.0)+0.62*bell((opening-0.031)*145.0);
    float jamb=bell((abs(local.x)-0.357)*46.0);
    c+=shade*(0.044+0.027*stone)*(0.27+0.73*jamb);
    float bevel=bell((cut-0.002)/(0.003+aa))+0.72*bell((opening+0.009)/(0.003+aa));
    c+=sun*(0.06*rib+0.27*bevel*0.004/(0.004+aa))*(0.32+u_p.w)*daylight;
    // Shallow vaults span the aisle between the two rows of columns.
    float vault=clamp((v.y-0.36*span)/(0.22*span),0.0,1.0);
    float cap=bell((local.y-0.33)*90.0)+0.54*bell((local.y-0.35)*95.0);
    c+=sun*jamb*cap*0.12;
    c*=fade;
    // The rest of the window wall ends where the choir begins.
    float choirScale=0.71+0.29*smoothstep(0.53,1.29,aspect);
    vec2 choir=vec2(abs(v.x),abs(v.y+0.061))/choirScale-vec2(0.0,0.077);
    float distant=1.0-smoothstep(0.091,0.189,abs(v.x));
    float mirrored=1.0-smoothstep(-0.067,-0.06,v.y);
    choir.x+=breakUp*0.009*mirrored;
    choir.y+=breakUp*0.038*mirrored;
    float rear=max(sgArch(choir,0.102,0.94),-choir.y-0.068);
    vec2 rosePt=choir-vec2(0.0,0.074);
    float ring=length(rosePt);
    float smallArch=max(sgArch(vec2(abs(choir.x-0.031)-0.028,choir.y+0.008),0.0225,0.73),-choir.y-0.047);
    float apse=min(smallArch,ring-0.035);
    float tracery=abs(cos(5.0*atan(rosePt.y,rosePt.x+0.0001)))*ring/5.0;
    float lead=min(abs(ring-0.024),tracery);
    vec2 leadCell=abs(fract(turn(PI*0.25)*choir*61.0)-0.5);
    if(smallArch<0.0)lead=min(leadCell.x,leadCell.y)*0.014;
    float textureLight=0.83+0.52*brush(choir*80.0+u_seed.wy)+0.36*stone;
    float through=(1.0-smoothstep(-sgPx(),sgPx(),apse))*textureLight;
    vec3 back=shade*bell((v.y-0.112)*4.78)*0.074;
    float band=sgEdge(rear,0.0016)+0.52*sgEdge(rear-0.014,0.003);
    back+=sun*band*0.155+sun*0.052*bell((rear-0.004)*62.0);
    back+=mix(shade,sun,0.51+0.38*sin(87.0*choir.y))*through*(0.87-0.7*sgEdge(lead,0.0012));
    back+=sun*(0.15*spot(choir*8.6)+0.25*bell(apse*324.0));
    back+=sun*sgEdge(choir.y+0.058,0.0025)*(1.0-smoothstep(0.068,0.129,choir.x))*0.14;
    c+=back*distant*(1.0-0.63*mirrored);
    float arch=length(vec2(v.x*0.57/across,max(0.0,v.y-0.042)));
    float roof=sin(log(arch+0.011)*8.3+0.18);
    c+=shade*vault*smoothstep(0.21,0.32,v.y)*(0.019+0.046*bell(roof*5.0));
    float near=max(0.061,-v.y);
    vec2 slab=vec2(v.x*0.66,0.398)/near;
    vec2 seam=abs(fract(slab)-0.5);
    float gap=min(seam.x,seam.y);
    float grout=bell(gap*70.0*near*1.67)*smoothstep(0.06,0.24,near);
    float paving=(0.40+0.43*breakUp+0.19*stone)*(1.0-0.86*grout);
    c*=mix(1.0,clamp(paving,0.08,0.76),reflection);
    c+=sgAir(p)*0.58;
    // Project the light through the air and scatter it on the flagstones.
    vec2 ray=vec2(v.x+across*0.97,v.y-0.344);
    float angle=ray.x+ray.y*(1.07+0.18*wind.x);
    float haze=exp2(clamp(cloud*1.6,-1.8,1.5));
    float beam=bell(angle/(0.22*u_p.y));
    float lanes=0.42+0.46*brush(vec2(angle*19.5,1.27+0.27*wind.y))
                    +0.23*brush(vec2(angle*46.0,u_seed.z+wind.x*0.11));
    float glow=spot(ray/(0.155*u_p.y));
    float shafts=beam*(0.18+max(0.0,lanes))*haze*exp(-1.42*abs(ray.y));
    c+=sun*(glow*0.43+shafts*0.27)*(0.5+0.84*u_p.w);
    c+=shade*reflection*0.037*(breakUp+1.08);
    c+=sgDust(p,0.1+2.8*shafts);
    vec3 flare=sun*(0.17*glow*inside*u_p.y*fade+0.32*distant*through*(1.0-mirrored));
    float keyLight=luma709(sun);
    return sgPrint(c+flare,fn)+flare*choirScale*mix(0.69,0.23,smoothstep(0.5,0.94,keyLight));
  }
`;
export const CHANCEL = MULLIONS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float aspect=u_resolution.x/u_resolution.y;
    vec2 q=vec2(abs(p.x),p.y+0.31);
    float r=(0.36+0.27*u_p.y)*min(1.07,aspect);
    float d=sgArch(q,r,u_p.z-0.88);
    vec3 c=sgAir(p);
    vec3 tint=mix(gel(u_pal[1]),gel(u_pal[2]),0.5+0.5*sin(sgTime()+5.0*p.y));
    float ribs=abs(fract((d+0.022)*21.0)-0.5);
    vec3 glass=sgDiamonds(p,6.1+5.26*u_complexity,1.256,0.004);
    float rim=bell(d*27.0)+0.62*bell((d+0.032)*45.0);
    c+=glass*smoothstep(0.02,0.045,d)*(0.39+0.57*ribs);
    c+=tint*(rim*0.14+0.05*exp(-abs(d)*8.3))*u_p.w;
    c+=u_pal[3]*(0.19*sgEdge(d,0.0025)+0.11*sgEdge(d+0.035,0.002));
    float pulse=bell((p.y+0.325*sin(sgTime()+1.47*q.x))*10.0);
    c+=u_pal[3]*pulse*rim*0.40*u_p.w;
    return sgPrint(c,fn);
  }
`;
export const NAVE = MULLIONS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn),q=p;
    q.x+=0.08*u_resolution.x/u_resolution.y;
    vec3 c=sgAir(p);
    float t=sgTime();
    float illumination=0.0;
    for(int i=0;i<6;i++){
      float k=float(i);
      float z=exp(-k*0.335);
      vec2 wall=(q-vec2(-0.67*z*min(1.0,u_resolution.x/u_resolution.y*0.62),0.32*z))/z;
      vec3 light=mix(gel(u_pal[2]),u_pal[3],0.18+0.76*fract(0.47*k));
      c+=sgOpening(wall,0.069,0.84,k*9.3,-0.41)*z*0.93;
      float shaft=sgShaft(wall,1.44*u_p.y,0.15+0.13*u_complexity,t+k*0.46);
      float pillar=bell((wall.x-0.115)*21.0/u_p.w);
      c*=1.0-0.46*pillar;
      c+=light*shaft*0.295*z;
      illumination+=shaft*z;
    }
    c+=sgDust(p,u_p.z*(3.4*illumination+0.41));
    return sgPrint(c,fn);
  }
`;
export const GOTHIC = glsl`
  // Looking up into a radial fan vault. Adjacent ribs share an apse, but
  // each bay has separate lancets, a quatrefoil and a ribbon of jewels.
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=sgTime();
    float aspect=u_resolution.x/u_resolution.y;
    float pitch=PI/(6.0+floor(3.85*u_complexity));
    vec2 p=framePoint(fn)/u_p.y;
    p+=vec2(0.246*aspect/u_p.y,0.124)-0.011*sgWind();
    float r=length(p);
    float theta=atan(p.y,p.x+0.00001)+0.016*sin(t);
    float bay=floor(theta/pitch+0.5);
    float angle=theta-bay*pitch;
    vec2 q=vec2(sin(angle),cos(angle))*r;
    float aa=sgPx()/u_p.y;
    float width=sin(pitch*0.5);
    float flank=sin(0.5*pitch-abs(angle))*r;
    // Each pair of pointed arches opens towards the crown of the vault.
    vec2 side=vec2(abs(q.x)-0.381*width,q.y-0.721);
    float opening=sgArch(vec2(side.x,-side.y),0.32*width,1.24);
    float jewel=length(vec2(q.x,q.y-0.452))-0.337*width;
    vec2 gem=vec2(q.x,q.y-0.452);
    float leaf=length(vec2(min(abs(gem.x),abs(gem.y)),max(abs(gem.x),abs(gem.y))-0.138*width))-0.128*width;
    float head=sgArch(vec2(q.x,0.658-q.y),width*0.67,1.29);
    float cut=min(opening,jewel);
    float stone=min(min(abs(head),abs(cut)),abs(flank));
    float lip=abs(stone-0.009);
    float tracery=min(abs(leaf),min(abs(jewel+0.011),abs(opening+0.011)));
    // Arcs of bevelled lozenges above a pair of straight leaded stems.
    vec2 tile=turn(PI*0.25)*q*(8.1+3.4*u_complexity);
    vec2 cell=fract(tile)-0.5;
    float lattice=(0.5-max(abs(cell.x),abs(cell.y)))*0.087;
    float inset=abs(length(cell)-0.275)*0.087;
    float seam=min(min(lattice,inset),tracery);
    float index=hash12(floor(tile)+u_seed.yz+mod(bay,round(TAU/pitch)))*43.0+2.81*step(length(cell),0.28);
    if(jewel<0.0){
      seam=tracery;
      index=2.0+0.48*mod(bay,round(TAU/pitch))+1.63*step(0.0,leaf);
    }
    vec3 glass=sgGlass(q,seam,0.0024,index,0.56);
    float beam=p.x+0.82*p.y-0.507-0.48*sin(t);
    float light=bell(beam*5.31);
    vec3 gold=mix(gel(u_pal[2]),gel(u_pal[3]),0.69);
    vec3 slate=mix(gel(u_pal[1]),gel(u_pal[2]),0.245);
    float fleck=brush(p*73.1+u_seed.xz);
    float sweep=bell((angle-0.053*sin(t+theta))*48.0);
    float high=fn.x;
    float glint=bell((r-0.56-0.39*sin(t+2.0*theta))*19.0);
    float occ=smoothstep(0.0,0.044,stone);
    vec3 c=slate*(0.032+0.023*fleck+0.022*light)*(1.0-0.63*occ);
    float bright=(1.0-smoothstep(-aa,aa,cut))*smoothstep(0.003,0.014,flank);
    c+=glass*(1.32+light*4.15)*bright;
    c+=gold*exp(-stone*27.0)*0.047;
    c+=gold*(sgEdge(stone,0.002)+sgEdge(lip,0.0012)*0.67)*(0.17+0.23*light+glint)*u_p.w;
    // A rosette framed in polished stone, held up by the radial ribs.
    float border=abs(r-0.302);
    if(r<0.33){
      vec3 boss=sgRose(p,0.266,round(TAU/pitch),0.62,0.0);
      c=mix(boss*(1.61+1.52*light)+slate*0.008,c,smoothstep(0.304,0.324,r));
    }
    c+=gold*(bell(border*67.0)*0.064+sgEdge(border-0.012,0.002)*0.325)*(0.75+0.34*light);
    c+=sgAir(p)*0.18+gold*(0.025+0.039*high)*(light+0.94*bell(beam*27.0));
    vec3 spark=sgDust(p,1.1+light*2.73)*u_p.z;
    vec3 flare=gold*glint*sgEdge(lip,0.0017)*u_p.z*0.31*step(0.302,r);
    vec3 core=gold*(light*0.026+0.34*bell(beam*18.2))*bright*step(0.317,r);
    float blade=sgEdge(flank-0.007,0.0017)*u_p.w;
    flare+=gold*(0.09*blade+0.072*sweep*bright*light)*step(0.315,r);
    // The sun glances off the ring at a different angle from the leading.
    vec3 reflected=gold*(0.14+0.31*light)*bell((r-0.284)*218.0)
                   *bell(4.7*sin(theta-0.4-0.85*sin(t)));
    float transmission=mix(0.89,0.37,smoothstep(0.32,0.95,luma709(gold)));
    vec3 key=core*0.41+flare+reflected;
    vec3 glints=flare+reflected+gold*0.096*bell(beam*42.0)*bright*step(0.317,r);
    return sgPrint(c+spark+key,fn)+glints*transmission;
  }
`;
// Irregular concentric lead strips with staggered radial cuts. A pearl
// coating catches a separate travelling colour at grazing angles.
export const OPAL_LEADLIGHT = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=sgTime();
    vec2 p=framePoint(fn);
    vec2 q=p-vec2(0.23*u_resolution.x/u_resolution.y,0.14);
    q+=0.026*orbit(t+u_seed.z)*u_p.y;
    float pitch=0.075+0.076*u_p.x;
    float r=length(q);
    float band=floor(r/pitch);
    float d=mod(r,pitch)-0.5*pitch;
    float phase=atan(q.y,q.x+0.00001)/TAU+0.5;
    float panes=6.0+2.0*floor(0.5*band+2.0*u_complexity);
    float angle=phase*panes+fract(0.71*band);
    float tile=mod(floor(angle),panes)+band*31.17;
    float cut=abs(fract(angle+0.5)-0.5)*TAU*r/panes;
    float edge=min(0.5*pitch-abs(d),cut);
    vec3 glass=sgGlass(p,edge,0.0037,tile,u_p.z);
    float key=bell((q.x+q.y*0.77+0.14+0.41*sin(t))*4.36);
    float film=0.5+0.5*sin(4.53*d/pitch+t+0.52*band);
    vec3 nacre=dye(gel(u_pal[1]),gel(u_pal[2]),film);
    float bevel=bell((abs(d)-pitch*0.36)*156.0);
    glass+=nacre*(0.03+0.16*key)*smoothstep(0.0,0.016,edge);
    glass+=u_pal[3]*(0.26*key*bevel+0.026*film)*u_p.w;
    vec3 c=glass*(0.71+0.53*key)+sgAir(p);
    c+=sgDust(p,0.41*key);
    vec3 light=balanceGel(c*diffuseKey(fn),mix(gel(u_pal[1]),gel(u_pal[2]),0.51),fn);
    // Broad transmitted light rolls off before the polished edges.
    float caustic=key*smoothstep(0.14,0.42,luma709(light));
    float height=abs(d)-0.36*pitch;
    float aa=sgPx();
    float rim=bell(height/(0.0019+aa))*0.003/(0.0021+aa);
    float facet=bell(16.6*dot(q,vec2(cos(t+tile),sin(t+tile))));
    float glint=(0.053*bevel+0.61*rim*facet)*caustic;
    return exposeLight(light,fn)+mix(nacre,u_pal[3],0.69)*glint*u_p.w;
  }
`;

// Long high windows in alternating bays. Diffuse colour falls onto the
// floor through a deep stone reveal. Glazing bars cast a second shadow.
export const HIGH_WINDOWS = TRACERY + LIGHT_RESPONSE + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=sgTime();
    vec2 p=framePoint(fn);
    float pitch=0.14+0.23*u_p.y;
    float camera=0.044*orbit(t).x*u_p.x;
    vec2 q=p;
    q.x=(p.x+camera)*(1.0-0.19*p.y);
    q.y+=0.069*p.x*p.x;
    float k=floor(q.x/pitch+0.5);
    vec2 v=vec2(q.x-pitch*k,q.y-0.127+0.064*sin(2.76*k));
    float radius=pitch*0.389;
    float frame=max(sgArch(v,radius,0.58),-0.36-v.y);
    float inside=1.0-smoothstep(-sgPx(),sgPx(),frame);
    float arch=abs(sgArch(vec2(abs(v.x)-radius*0.47,v.y+0.046),radius*0.44,0.71));
    float crossbar=abs(mod(v.y+0.03,0.114)-0.057);
    float lead=min(min(abs(v.x),arch),crossbar);
    float tile=k*4.27+0.37*floor((v.y+0.03)/0.114)+0.56*step(0.0,v.x);
    vec3 glass=sgGlass(p,lead,0.0032,tile,u_p.z);
    float key=bell((p.x+0.45*p.y-0.63*cos(t+0.67))*3.18);
    float reveal=bell((frame-0.012)*107.0);
    vec3 amber=gel(u_pal[3]),rose=gel(u_pal[2]),night=gel(u_pal[1]);
    vec3 c=u_pal[0]+night*(0.011+0.026*key);
    c+=amber*reveal*0.031*u_p.w;
    c=mix(c,glass*(0.71+1.31*key),inside);
    float slope=0.37+0.19*sin(t);
    vec2 ray=vec2(q.x+slope*(0.09-q.y),q.y);
    float haze=stream(p*vec2(2.15,3.41)+u_seed.xy,vec2(-1.7,0.35),drift());
    float width=abs(fract(ray.x/pitch)-0.5);
    float shaft=bell((width-0.38)*5.19);
    shaft*=1.0-smoothstep(-0.17,0.18,v.y);
    shaft*=0.64+0.48*bell((p.x-0.38*cos(t))*3.14);
    c+=mix(rose,amber,0.46)*shaft*(0.039+0.151*key)*exp2(1.92*haze)*u_p.w;
    c+=sgDust(p,shaft*0.94*u_p.w);
    c+=night*0.023*exp2(2.34*haze);
    float portrait=1.0-smoothstep(0.61,1.54,u_resolution.x/u_resolution.y);
    c*=1.0-0.28*portrait;
    vec3 light=c*diffuseKey(fn);
    return exposeLight(light,fn)+light*0.072*smoothstep(0.62,1.53,luma709(light));
  }
`;
