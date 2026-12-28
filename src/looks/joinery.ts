// SPDX-License-Identifier: Apache-2.0
import { LOCATION } from './location.js';
import { LIGHT_MOTION, LIGHT_THROW } from './light-motion.js';
import { FINE_DUST } from './still-life.js';
import { glsl } from './shared.js';

// A bright garden beyond a bank of walnut shutters. Dappled shade is
// resolved separately, in degrees of sky and without the sharp timber.
const DAY = LOCATION + LIGHT_MOTION + LIGHT_THROW + glsl`
  float travelAt(float speed) {
    float d=lightThrow(speed,1.49);
    return 1.33*d/(1.0+0.59*d);
  }
`;
export const WOODLAND = DAY + glsl`
  // Iris images of local gaps in the foliage. An irregular offset is
  // stable in each cell, the tree moves as a whole in the wind.
  float glints(vec2 p,float distance,float softness,vec2 wind) {
    vec2 q=p*distance+u_seed.xz+0.179*wind;
    vec2 coarse=floor(q),uv=fract(q)-0.5;
    float light=0.0;
    for(int j=-1;j<=1;j++){
      for(int i=-1;i<=1;i++){
        vec2 cell=vec2(i,j);
        vec2 h=hash22(coarse+cell+u_seed.yz);
        vec2 k=hash22(coarse+cell+u_seed.xw+distance);
        vec2 delta=uv-cell-0.857*(h-0.5);
        delta+=0.091*wind*(k-0.5);
        float radius=0.211+0.241*k.x;
        float f=length(delta);
        float hole=1.0-smoothstep(radius-softness,radius+softness,f);
        light+=hole*smoothstep(0.413,0.87,k.y);
      }
    }
    return light;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float t=lightPhase(),range=travelAt(1.16);
    vec2 wind=vec2(swingAt(2.119,t,range),swingAt(1.916,2.0*t,range));
    float ratio=u_resolution.x/u_resolution.y;
    vec2 p=framePoint(fn)/sqrt(ratio);
    vec2 q=p+0.061*wind+u_seed.yz;
    float tree=hazePatch(q*2.47+0.071*wind);
    float holes=0.72*smoothstep(-0.591,0.813,0.97*tree+0.417*p.y);
    holes+=0.273*glints(p,6.78,0.141,wind)+0.164*glints(p,11.16,0.227,wind);
    // Branches and cloud pass the sun. Keep its angular position
    // and circular falloff fixed in the camera.
    vec2 offset=(fn-vec2(0.839,0.907))*vec2(ratio,1.0);
    float sun=spot(offset*(2.97/clamp(sqrt(ratio/gate),0.72,1.51)));
    float air=airAt(p*vec2(2.37,3.17),0.873*range);
    return vec3(min(1.0,holes),sun,clamp(0.5+0.83*air,0.0,1.0));
  }
`;

// Inclined boards of constant thickness with a little eased lip at the
// front. An eye below the window can see the undersides. Each passing
// ray meets the lip first, the broad soffit next, or the garden beyond.
export const WALNUT = DAY + FINE_DUST + glsl`
  struct Slat {
    float index;
    float start;
    float lip;
    float rear;
    float run;
    float span;
    float x;
    float tilt;
  };
  Slat slatAt(vec2 p,float pitch,float radius){
    // Back up for wide fields so even the extreme ray sees a clear
    // gap beyond the rear edge. Never shorten a board in projection.
    float eye=max(5.271,4.937*radius);
    float lift=0.281*eye;
    vec3 ray=normalize(vec3(p.x,p.y+lift,eye));
    ray.xz=turn(-0.34)*ray.xz;
    vec2 slope=ray.xy/ray.z;
    vec2 front=vec2(-tan(0.34)*eye,-lift)+slope*eye;
    float level=front.y/pitch+0.113+0.204*sin(u_seed.y);
    // Change rows in clear air. A footprint centred just above the
    // front is still allowed to see the very top of this board.
    float idx=ceil(level-0.089);
    float start=(idx-level)*pitch;
    float lip=pitch*0.093;
    float rake=0.187+0.022*sin(7.33*idx+u_seed.z);
    float span=pitch*(0.951+0.029*cos(idx*1.173+u_seed.x));
    float rear=lip+span*(rake+slope.y);
    float run=clamp((start-lip)/max(0.061,rake+slope.y),0.0,span);
    return Slat(idx,start,lip,rear,run,span,front.x+slope.x*run,slope.y+rake);
  }
  // A different sawn strip for each piece. The fibres travel along X
  // from the face around the eased arris and into the underside.
  vec2 veneer(Slat board,float face,float px){
    vec2 h=hash22(vec2(board.index,u_seed.w));
    float depth=board.run+clamp(board.start,0.0,board.lip);
    float offset=0.113+0.741*h.y;
    float x=board.x*0.137+0.371+0.089*h.x;
    vec2 q=vec2(x,offset+0.213*depth);
    float tilt=mix(board.tilt,1.0,face);
    float mip=log2(max(1.0,391.0*px/max(0.173,tilt)));
    vec3 sampleAt=textureLod(u_material,q,mip).rgb;
    float paint=dot(sampleAt,vec3(0.29,0.59,0.12));
    float textureEV=log2((0.037+paint)/0.157);
    float warmth=clamp(0.13+0.27*h.y+0.41*paint,0.0,1.0);
    return vec2(textureEV+0.47*(h.x-0.5),warmth);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float scale=clamp(sqrt(aspect/gate),0.67,1.81);
    float t=lightPhase(),range=travelAt(1.09);
    float shear=swingAt(0.68,t,range);
    float sway=swingAt(2.763,t,range);
    vec2 p=framePoint(fn)/scale;
    vec2 axis=turn(u_p.z)*p;
    float pitch=u_p.x*(1.127-0.239*u_complexity);
    float radius=0.5*length(vec2(aspect,1.0))/scale;
    Slat slat=slatAt(axis,pitch,radius);
    float px=filmPixel()/scale;
    float aa=min(0.062*pitch,1.17*px+0.00073+0.0026*smoothstep(0.25,1.043,abs(p.x+0.139)));
    float height=slat.start-slat.lip;
    float gap=slat.start-slat.rear;
    float edge=0.017*pitch;
    float hit=smoothstep(-aa,aa,slat.start)*(1.0-smoothstep(-aa,aa,gap));
    float face=1.0-smoothstep(-aa,aa,height);
    float bevel=bell(height/(aa+edge))*edge/(aa+edge);
    vec2 stock=veneer(slat,face,px);
    vec3 shadow=gel(u_pal[1]),amber=gel(u_pal[2]),white=gel(u_pal[3]);
    vec3 wood=mix(shadow,amber,stock.y);
    vec3 sky=texture(u_lightField,fn).rgb;
    float sun=sky.g*(0.73+0.21*shear)+0.037;
    float shaft=u_p.y*(0.129+0.581*sun+0.241*sky.r);
    float key=0.231+0.731*sky.r+0.361*sky.g;
    // Light rebounding from the next board is strongest near the
    // opening. Its grazing rays reveal the darker cut front edge.
    float depth=slat.run/slat.span;
    float rise=0.61+0.159*sway;
    float bounce=smoothstep(rise-0.443,rise+0.431,depth);
    float edgeLight=exp(-abs(gap)/(0.069*pitch+aa));
    float escape=0.21+0.271*bounce+0.381*edgeLight;
    vec3 underside=wood*(0.021+0.447*escape*shaft);
    vec3 cap=wood*(0.007+0.027*shaft);
    vec3 panel=mix(underside,cap,face)*exp2(0.876*stock.x);
    float gleam=0.47+0.37*smoothstep(-0.3,0.63,slat.x+0.21*shear);
    panel+=mix(amber,white,0.23)*shaft*bevel*gleam*(0.59+0.71*key);
    panel+=white*edgeLight*shaft*key*0.481;
    vec3 light=mix(amber,white,0.23+0.471*sky.g);
    vec3 leaves=mix(amber,gel(1.0-shadow),0.361);
    vec3 veil=mix(leaves,light,clamp(0.137+0.817*sky.r+0.61*sun,0.0,1.0));
    vec3 view=veil*shaft*key*(1.131+2.17*sun);
    // The air extends continuously across the interval between two
    // adjacent boards. Fade the glow of the rear edge at the row
    // boundary while the front edge remains periodic.
    float flank=abs(slat.start-pitch*floor(slat.start/pitch+0.5));
    float front=exp(-flank/(0.017+0.18*pitch));
    float tail=exp(-abs(gap)/(0.019+0.171*pitch));
    float rear=tail*smoothstep(0.0,0.163,0.911-slat.start/pitch)*smoothstep(-0.089,0.097,slat.start/pitch);
    float skyEdge=front+(1.0-front)*rear;
    float mist=(0.031+0.161*skyEdge)*(0.397+sky.b);
    float dust=fineDust(p,t,px);
    vec3 haze=light*shaft*(mist+0.479*dust)*sun;
    vec3 scene=mix(view,panel,hit)+haze;
    vec3 metered=balanceGel(scene,amber,fn);
    float y=luma709(metered);
    float shoulder=0.117+0.349*sky.g*sky.g*sky.g;
    float a=y/shoulder;
    return metered*(1.0+0.076*a)*inversesqrt(1.0+a*a)+0.09*u_pal[0];
  }
`;
