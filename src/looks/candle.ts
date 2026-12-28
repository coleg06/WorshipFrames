// SPDX-License-Identifier: Apache-2.0
import { CANDLE_ROOM } from './still-life.js';
import { glsl } from './shared.js';

export const WICK = CANDLE_ROOM + glsl`
  struct Burn {
    float lean;
    float curl;
    float rise;
    float heat;
  };
  // A draft can reach several flames together. Each wick has its own
  // faster, phase-modulated response. Whole harmonics close at the seam,
  // including on short loops where rounding to a fixed 20 s rate aliases.
  Burn ignite(float n, float amount, float time, float duration) {
    float s=dot(u_seed.zw,vec2(0.077,0.19))+n*2.372;
    float breeze=sin(time+0.16*u_seed.x);
    float gust=sin(time*max(1.0,floor(0.41*duration+0.5))+s+0.73*breeze);
    float sway=sin(time*max(2.0,floor((0.81+0.11*n)*duration+0.5))+1.83*s+0.81*gust);
    float tremor=sin(time*max(3.0,floor((1.91+0.13*n)*duration+0.5))+3.3*s+1.2*sway);
    float flick=sin(time*max(4.0,floor((3.07-0.18*n)*duration+0.5))+4.31*s+1.11*gust);
    float tilt=(0.052*breeze+0.094*gust+0.041*sway+0.021*tremor)*amount;
    float curl=(0.025*sway-0.017*gust+0.012*flick)*amount;
    float heat=(0.103*gust+0.094*sway+0.051*tremor+0.024*flick)*amount;
    return Burn(tilt,curl,1.0+heat*0.39+0.027*amount*tremor,1.0+heat);
  }
  Burn draft(float n, float amount, float time, float duration) {
    // Preserve ordinary flame motion. At high speed the fastest tip
    // harmonic would otherwise cross 12 Hz and beat against the frame
    // rate. Round the softened rates in ignite so every wick still loops.
    float knee=1.47*u_loopSec;
    float reserve=0.71*u_loopSec;
    float extra=max(0.0,duration-knee);
    float exposure=min(duration,knee)+reserve*extra/(reserve+extra);
    Burn fire=ignite(n,amount,time,exposure);
    if ((u_speed==1.0 && duration>=2.0) || time==0.0) return fire;
    // A very slow draft has less sway between the same whole harmonics.
    // Limit the extra lean in a strong draft. Warmth, reflected light
    // and the image of the flame all follow the same response.
    Burn rest=ignite(n,amount,0.0,exposure);
    float change=(u_speed-1.0)/(1.0+2.61*u_speed);
    // A short take still has at least one gust and four flicks.
    // Their angular excursion shrinks with the time available.
    change+=(1.0+change)*min(0.0,0.5*duration-1.0);
    return Burn(fire.lean+change*(fire.lean-rest.lean),
                fire.curl+change*(fire.curl-rest.curl),
                fire.rise+change*(fire.rise-rest.rise),
                fire.heat+change*(fire.heat-rest.heat));
  }
`;

export const WAX = WICK + glsl`
  Burn combustion(float n, float amount) {
    // One physical draft spans the entire take. Winding a short
    // fragment several times makes every flicker repeat in lockstep.
    return draft(n,amount,u_theta,u_loopSec*u_speed);
  }

  // Integrate the visible depths of a buoyant soot column, the cool fuel
  // pocket and its blue outer mantle. The carbon tip remains visible
  // through the base. Only the upper flame bends in the draft.
  vec3 plume(vec2 p, vec2 tip, vec2 well, float height, Burn b, float aa, float wick) {
    vec2 q=(p-tip)/height;
    vec2 ember=q*vec2(1.0,0.73);
    vec3 fire=vec3(1.14,0.097,0.006)*spot(ember*64.0)*b.heat;
    vec2 base=0.78*(well-tip)/height;
    float y=(base.y-q.y)/b.rise;
    if (y< -0.20 || y>1.24 || abs(q.x)>0.64) return fire;
    float h=clamp(y,0.0,1.0);
    float column=q.x-b.lean*h*(0.31+0.69*h)-b.curl*(sin(4.6*h)-h*0.71)*h;
    column-=base.x*(1.0-smoothstep(-0.14,0.47,h));
    float fuel=sqrt(max(0.0,1.0-exp(-5.3*h)));
    float radius=(0.185-0.013*b.heat+0.17*b.curl+0.062*base.x)*fuel*pow(1.0-h,0.75);
    float blur=0.008+0.022*smoothstep(0.58,1.0,h)+min(0.042,0.47*aa/height);
    float side=abs(column);
    float edge=side-radius+max(0.0,max(-y,y-1.0))*0.72;
    float mantle=1.0-smoothstep(-1.2*blur,blur,edge);
    float core=side/max(blur,radius);
    float depth=sqrt(max(0.0,1.0-core*core));
    float envelope=smoothstep(-blur,0.104,h)*(1.0-smoothstep(0.69,1.003,y));
    float interior=abs(column+(0.026+0.37*base.x)*sin(4.1*h))/max(blur,radius);
    float gas=(1.0-smoothstep(base.y,base.y+0.284,h))*(1.0-smoothstep(0.12,0.97,interior));
    float charred=wick*(1.0-smoothstep(0.01,0.053,-q.y))*(1.0-smoothstep(0.022,0.071,abs(q.x)));
    float burn=smoothstep(0.090,0.273,h)*(1.0-0.975*gas);
    // Soot cools along the narrowing tip. Light from the hot core
    // crosses a longer path through the warm mantle at the belly.
    float temp=depth*(1.0-0.78*smoothstep(0.57,0.978,h));
    vec3 amber=mix(vec3(1.0,0.225,0.019),vec3(1.0,0.886,0.53),temp);
    float falloff=1.0-smoothstep(0.61,1.04,h);
    float energy=burn*(0.22+pow(depth,2.04)*(1.75+2.76*falloff));
    fire+=amber*energy*mantle*envelope*b.heat*(1.0-0.92*charred);
    float shell=exp(-abs(edge)/(0.014+blur));
    fire+=vec3(1.0,0.29,0.043)*shell*burn*0.28*envelope;
    float blue=smoothstep(0.013,0.149,h)*(1.0-smoothstep(0.117,0.284,h));
    // The blue reaction zone is hollow. Only the tangent rays integrate
    // through enough gas to resolve the rim against the illuminated wax.
    float tangent=bell((edge+0.021)/(0.023+1.19*blur));
    fire+=vec3(0.031,0.136,0.51)*blue*tangent*(1.0-0.72*depth)*(1.0-charred);
    return fire;
  }
  vec3 scatter(vec2 p, vec2 tip, float height, Burn b, float glow) {
    vec2 r=(p-tip)/height-vec2(0.11*b.lean,-0.237*b.rise);
    float d=dot(r,r);
    float lens=0.0079/(0.044+d)+0.032*exp(-d*1.24);
    return vec3(1.0,0.386,0.079)*b.heat*lens*glow;
  }
`;

export const ADVENT_RING = WAX + glsl`
  // Wick tips and wax wells are independent registration points. Using
  // the midpoint of the pillar would put fire in empty air on a bent wick.
  const vec2 TIP[4]=vec2[](vec2(1191,424),vec2(1417,525),vec2(1007,527),vec2(1200,640));
  const vec2 WELL[4]=vec2[](vec2(1186,455),vec2(1412,560),vec2(1001,560),vec2(1210,681));
  const vec4 RADII=vec4(69.0,66.0,74.0,73.0);
  const vec4 HEIGHTS=vec4(90.0,74.0,79.0,98.0);

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=min(mix(0.79,1.32,u_p.x),aspect*mix(1.04,1.49,u_p.x));
    float landscape=smoothstep(0.69,1.52,aspect);
    float center=min(0.50+0.216*landscape,max(0.50,0.988-0.481*scale/aspect));
    center+=0.105*smoothstep(1.85,3.36,aspect);
    float floorY=mix(0.21,0.052*scale,landscape);
    vec2 p=camera(fn,vec2(center,floorY),vec2(1193,892),scale);
    float aa=detailFootprint(scale);
    vec3 plate=roomAt(p,plateFootprint(scale),vec3(0.28,0.44,0.73),WINDOW_LEFT);
    float time=u_theta;
    float daylight=sin(time+u_seed.y*0.14)+0.29*sin(3.0*time+u_seed.x);
    daylight=roomCycle(daylight,sin(u_seed.y*0.14)+0.29*sin(u_seed.x));
    vec3 c=roomLight(plate,0.32)*(0.82+0.047*daylight);
    vec3 warm=fireLight();
    vec3 fire=vec3(0);
    vec3 pigment=sqrt(plate);
    float wick=1.0-smoothstep(0.033,0.098,peak3(pigment));
    float red=smoothstep(0.022,0.087,pigment.r-pigment.g);
    float wax=smoothstep(0.011,0.042,pigment.b-pigment.g+0.63*(pigment.r-pigment.g));
    for(int i=0;i<4;i++) {
      float radius=RADII[i], height=HEIGHTS[i];
      vec2 tip=TIP[i], well=WELL[i];
      Burn b=combustion(float(i),0.27+1.28*u_p.y);
      vec2 delta=(p-well)/radius;
      float xx=delta.x*delta.x;
      float surface=delta.y+0.08*xx;
      float body=(1.0-smoothstep(0.90,1.025,abs(delta.x)))
          *smoothstep(-0.231,-0.015,surface)*(1.0-smoothstep(1.10,1.89,delta.y));
      float waxBody=body*max(wax,red)*smoothstep(0.018,0.053,pigment.b);
      float rose=i==2 ? 0.17+0.55*u_p.w : 0.31;
      vec3 dye=gel(i==2 ? u_pal[2] : u_pal[1]);
      c*=vec3(1.0)+waxBody*rose*(dye-luma709(dye));
      // Light transmitted through the rim decays with distance below
      // the melt pool. The plate itself resolves the irregular drip edges.
      float through=exp(-1.81*xx-abs(surface)*(3.64-1.60*u_p.z));
      float rim=bell(6.7*(surface-0.067))*exp(-1.62*xx);
      vec3 flameColor=i==2 ? vec3(1.0,0.23,0.087) : vec3(1.0,0.228,0.064);
      float energy=(0.41+0.44*u_p.z)*b.heat*(i==2 ? 0.32+0.52*u_p.w : 1.0);
      float textureGain=0.26+1.81*pigment.r+0.33*pigment.b;
      c+=(flameColor*through+warm*rim*0.79)*energy*textureGain*waxBody;
      // A flame above the branches warms their existing highlights. In
      // particular it cannot paint over the occlusion under the wreath.
      vec2 bounce=(p-tip-vec2(b.lean,-0.27*b.rise)*height*0.48)/radius;
      float spill=b.heat*b.heat*3.64/(1.0+dot(bounce,bounce));
      c+=plate*vec3(1.65,0.51,0.067)*spill*(1.0-0.47*waxBody)*smoothstep(-0.35,0.53,bounce.y);
      float halo=(0.33+1.07*u_p.z)*(0.87+0.25*u_complexity);
      fire+=scatter(p,tip,height,b,halo);
      float focus=i==0 ? 1.66 : (i==3 ? 0.48 : 0.89);
      fire+=plume(p,tip,well,height,b,aa+focus,wick);
      vec2 reflection=p-well-vec2(b.lean*12.0,0.64);
      c+=warm*spot(reflection/vec2(19.1,4.9))*0.78*energy*(1.0-wick);
    }
    c*=0.86/(1.0+1.17*luma709(c));
    return c+fire;
  }
`;

export const CANDLELIGHT = WAX + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=min(mix(0.925,1.08,smoothstep(1.06,1.76,aspect)),aspect*1.176);
    float place=mix(0.50,0.722,smoothstep(0.72,1.54,aspect))+0.082*smoothstep(1.87,3.39,aspect);
    vec2 tip=vec2(1108,556);
    float lift=mix(0.253,0.346,smoothstep(1.06,1.69,aspect));
    vec2 p=camera(fn,vec2(place,lift),tip,scale);
    float aa=detailFootprint(scale);
    vec3 plate=roomAt(p,plateFootprint(scale),vec3(0.28,0.34,0.56),WINDOW_LEFT);
    vec3 wax=roomAt(p,max(plateFootprint(scale),exp2(3.2*(1.0-u_p.z))),vec3(0.28,0.34,0.56),WINDOW_LEFT);
    float carbon=1.0-smoothstep(0.008,0.084,plate.r);
    float mask=smoothstep(0.009,0.056,plate.r-plate.b);
    vec3 body=mix(plate,wax,1.0-u_p.z);
    vec3 c=roomLight(body,0.18);
    Burn b=combustion(1.0,0.71+0.45*u_complexity);
    float height=214.0+102.0*u_p.y;
    float glow=0.31+1.02*u_p.w;
    float time=u_theta;
    vec3 warm=fireLight();
    vec2 well=(p-vec2(1116,611))/325.0;
    float through=spot(well*vec2(1.82,2.27));
    float key=b.heat*(0.45+0.66*u_p.w);
    c*=0.60+0.046*roomCycle(sin(time+0.3*u_seed.y),sin(0.3*u_seed.y));
    c+=body*vec3(0.71,0.52,0.27)*key*through;
    c+=warm*mask*through*key*(0.12+0.55*body.r);
    vec2 reflection=p-vec2(1112.0+14.0*b.lean,623);
    c+=warm*spot(reflection/vec2(39.0,6.8))*mask*key;
    c*=0.80/(1.0+3.24*luma709(c));
    vec2 pool=well-vec2(0.056*b.lean,0.035-0.173*well.x*well.x);
    float melt=(0.33+0.91*sqrt(body.r))*mask*key;
    c+=warm*melt*(0.49*spot(pool*vec2(5.3,26.4))+0.13*spot(pool*vec2(3.0,12.1)));
    c+=body*0.48*smoothstep(0.68,0.95,body.r)*key;
    c*=mix(0.84,1.0,smoothstep(1.08,1.62,aspect));
    vec3 fire=plume(p,tip,vec2(1116,623),height,b,1.27+aa*(2.11-1.49*u_p.z),carbon);
    fire+=scatter(p,tip,height*(0.57+0.95*u_p.x),b,glow);
    return c+fire;
  }
`;
