// SPDX-License-Identifier: Apache-2.0
import { WAX } from './candle.js';
import { FINE_DUST } from './still-life.js';
import { glsl } from './shared.js';

// View along an iron stand. Each chimney has its own tilted rim, glass
// thickness, wick and focus distance. Light travels through red glass
// below the front lip and reaches the lens directly above it.
export const RUBY_VIGIL = WAX + FINE_DUST + glsl`
  struct Cup {
    vec2 tip;
    vec2 well;
    vec2 lip;
    float width;
    float focus;
  };
  Cup votive(int i) {
    if(i==0) return Cup(vec2(186,683),vec2(178,700),vec2(163,557),155.0,0.63);
    if(i==1) return Cup(vec2(353,608),vec2(351,625),vec2(347,513),106.0,1.37);
    if(i==2) return Cup(vec2(477,559),vec2(473,571),vec2(464,479),90.0,3.13);
    if(i==3) return Cup(vec2(583,522),vec2(581,533),vec2(577,465),77.0,5.83);
    return Cup(vec2(674,502),vec2(671,512),vec2(667,454),69.0,8.19);
  }

  vec3 glassFire(vec2 p,Cup v,Burn b,float height,float pixel,float blur) {
    vec2 dist=abs(p-v.tip);
    if(dist.x>0.69*height+blur || dist.y>1.37*height+blur) return vec3(0);
    vec3 fire=plume(p,v.tip,v.well,height,b,pixel+blur,1.0);
    // Beyond the focal plane, integrate the edge of the flame over
    // the iris. Keep a sharp plane of focus on the closest black wick.
    if(blur>0.91 && dist.x<0.65*height+blur && dist.y<1.31*height+blur){
      float z=blur*0.81;
      vec3 sum=fire;
      for(int j=0;j<8;j++){
        float k=float(j);
        vec2 offset=z*sqrt((k+0.51)*0.125)*vec2(cos(2.4*k),sin(2.4*k));
        sum+=plume(p+offset,v.tip,v.well,height,b,pixel+0.87*blur,1.0);
      }
      fire=mix(fire,sum/9.0,smoothstep(0.91,1.57,blur));
    }
    return fire;
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float narrow=1.0-smoothstep(0.71,1.57,aspect);
    float wide=smoothstep(1.79,3.9,aspect);
    float scale=1.003+0.216*wide+0.344*narrow;
    float aa=detailFootprint(scale);
    float position=min(185.0*scale/(aspect*941.0),mix(0.111,0.319,narrow));
    vec2 p=camera(fn,vec2(position,0.257+0.071*wide-0.153*narrow),vec2(186,697),scale);
    // The stand ends on this side of the aisle. Continue with shadowed
    // pillars, keeping the chapel window well away from the floor.
    float depth=max(0.0,p.x-1551.0);
    float beyond=smoothstep(0.0,193.0,depth);
    float turn=depth/(613.0+depth);
    vec2 hall=vec2(814.0+414.0*turn,p.y+(437.0-p.y)*turn*0.17);
    vec3 base=negativeAt(vec2(min(1669.0,p.x),p.y),plateFootprint(scale));
    float soft=smoothstep(0.783,1.813,u_p.y);
    float distance=smoothstep(161.0,757.0,p.x);
    float aperture=1.0+soft*(3.17+19.0*distance);
    vec3 low=negativeAt(vec2(min(1669.0,p.x),p.y),max(plateFootprint(scale),aperture));
    float vault=bell((p.y-131.0)/419.0);
    float aisle=depth/941.0;
    float shaft=bell((aisle-0.93-0.00021*p.y)/0.291);
    float screen=0.31+0.69*bell(2.13*sin(3.51*aisle+0.00039*p.y));
    float grille=0.69+0.31*bell(1.31*sin(15.1*aisle));
    vec3 dusk=vec3(0.009,0.023,0.031)*(0.09+0.93*shaft)*screen*grille*vault;
    vec3 wallLight=negativeAt(hall,max(11.0,aperture))*(0.77-0.53*turn);
    vec3 material=mix(base,low,0.93*soft*(0.34+0.66*distance));
    vec3 plate=mix(material,wallLight+dusk,beyond);
    float edges=1.0-smoothstep(921.0,1703.0,p.x);
    vec3 lamp=fireLight();
    vec3 ruby=vec3(1.0,0.049,0.012);
    float time=u_theta;
    float turns=max(1.0,u_wind);
    vec3 c=roomLight(plate,0.293);
    float cloud=stream(p*vec2(0.0027,0.0047)+u_seed.xz,vec2(1.23,-0.25),turns*u_phase+0.39);
    float wall=1.0-smoothstep(273.0,599.0,p.y);
    float skylight=0.5+0.39*cloud;
    c+=wall*skylight*(0.47*plate+gel(u_pal[1])*0.0053);
    float lit=0.0;
    float warmth=0.187+1.43*u_p.z;
    for(int i=0;i<5;i++){
      Cup v=votive(i);
      float k=float(i);
      float height=0.829*v.width+11.1;
      float blur=v.focus*(0.59+1.963*soft);
      float radius=v.width;
      Burn b=draft(k+0.29,0.719+0.231*u_complexity,time,u_loopSec*u_speed);
      vec2 dx=p-v.lip;
      float x=dx.x/radius;
      float arc=sqrt(max(0.0,1.0-x*x));
      float slope=0.061*smoothstep(0.1,2.1,k);
      float distance=dx.y-dx.x*slope-arc*0.207*radius;
      float boundary=blur+aa+0.037*radius;
      float inside=smoothstep(-boundary,boundary,distance);
      vec2 q=(p-v.tip)/radius;
      float path=1.0/max(0.493,arc);
      // Longer paths through the curved outer wall transmit deep red.
      float rolled=bell((distance-0.071*radius)/(0.065*radius+boundary));
      vec3 glass=exp(-path*vec3(0.28,1.69,4.02)*(1.0+0.47*rolled));
      vec3 fire=glassFire(p+vec2(rolled*0.019*radius,0.0),v,b,height,aa,blur);
      float spill=bell((distance+0.03*radius)/(boundary+0.18*radius));
      // The glass refracts the sides of the flame unevenly. Its
      // flutes modulate light; an incandescent ember connects the
      // darker fuel pocket to the visible hook of the wick.
      float rib=brush(vec2(p.x*0.129,p.y*0.0097)+k);
      glass*=vec3(0.973,0.943,0.913)+vec3(0.112,0.26,0.29)*rib;
      vec3 filterColor=mix(vec3(1),glass,inside);
      c+=fire*filterColor*warmth;
      vec2 soot=q*vec2(1.0,0.69);
      c+=lamp*b.heat*warmth*(0.43*spot(soot*27.0)+0.043*spot(soot*8.1));
      float gas=length((soot+vec2(0.01,0.048))*vec2(1.0,1.27));
      float mantle=bell((gas-0.083)/(0.019+boundary/radius));
      c+=vec3(0.221,0.042,0.013)*mantle*b.heat*warmth;
      c+=lamp*spill*warmth*b.heat*bell((q.x-0.49*b.lean)/0.14)*0.243;
      // Illuminate the existing facets in the glass, the uneven wax
      // and the nearby shelf, without throwing light through ironwork.
      float flame=b.heat*warmth;
      float gain=1.0/(1.0+dot(q,q));
      float red=smoothstep(0.011,0.119,plate.r-plate.g*1.571);
      float wax=smoothstep(0.0061,0.1,plate.g)*bell(q.y/0.207)*bell(q.x/0.64);
      float body=smoothstep(0.017,0.139,plate.r);
      float ring=smoothstep(0.77,0.951,arc)*rolled;
      c+=gain*flame*(lamp*0.49*wax+red*ruby*body*(0.211+0.31*plate.r));
      c+=lamp*flame*body*ring*(0.023+0.113*plate.g);
      vec2 ember=vec2(q.x-0.21*b.lean,q.y+0.279*b.rise);
      float radiance=dot(ember,ember)+0.021;
      c+=mix(lamp,ruby,0.67*inside)*flame*(0.0047/radiance+0.023*exp(-1.21*radiance));
      lit+=flame*gain;
    }
    float wood=edges*smoothstep(587.0,911.0,p.y);
    c+=mix(lamp,ruby,0.413)*min(2.1,lit)*wood*plate.r*0.273;
    float count=clamp(0.317*u_complexity+1.147*(u_p.x-0.281),0.047,1.0);
    float airTime=time*turns+0.41*sin(time);
    float grain=dustAt(p/941.0,airTime,aa/941.0,count);
    grain+=0.731*dustAt(p/1377.0+1.721,airTime,aa/1377.0,count);
    c+=lamp*grain*min(1.49,lit+0.239*wall)*(0.413+0.711*soft)*u_p.x;
    c+=lamp*lit*0.0021;
    return c*(1.0-0.397*narrow*smoothstep(0.131,0.327,fn.y));
  }
`;
