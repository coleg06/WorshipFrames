// SPDX-License-Identifier: Apache-2.0
import { WICK } from './candle.js';
import { glsl } from './shared.js';

// The burner holds a strip of cotton. Its far wider flame has a line
// of separate fuel pockets along the base and a single buoyant tip.
export const WATCH_LIGHT = WICK + glsl`
  vec3 oilFlame(vec2 d,Burn b,float aa,float time) {
    float h=141.0*b.rise;
    if(d.y>12.0 || d.y< -1.18*h || abs(d.x)>99.0) return vec3(0);
    float z=(4.7-d.y)/h;
    float t=clamp(z,0.0,1.0);
    float bend=0.77*b.lean*t*(0.32+0.68*t)+b.curl*t*(sin(4.87*t)-0.27);
    float x=d.x-h*bend;
    // Lower corners cling to the ends of the wick. Above that point
    // the sides open into a soft envelope before the draft draws it in.
    float billow=sin(0.109*d.y+time+4.13*b.lean);
    float flutter=0.89*billow+13.7*b.curl;
    // Warm vapour rises in sheets from individual wick fibres.
    // It rolls to one side before it joins the hotter central jet.
    float warp=sin(0.143*d.x+0.063*d.y+1.87*billow+31.0*b.curl);
    float turnUp=smoothstep(0.0,0.11,t)*(1.0-smoothstep(0.34,0.87,t));
    x+=turnUp*(0.837*warp+1.87*billow+3.13*b.lean);
    float root=23.1+18.3*(1.0-exp(-10.7*t));
    float halfWidth=(root+flutter*t+turnUp*(1.19*warp+0.057*x))*pow(1.0-t,0.807);
    float edge=abs(x)-halfWidth;
    float depth=sqrt(max(0.0,1.0-x*x/max(0.01,halfWidth*halfWidth)));
    float blur=1.11+0.931*aa+4.3*t*t;
    float shell=1.0-smoothstep(-1.71*blur,1.43*blur,edge);
    float cotton=x+0.97+1.273*b.lean;
    float pocket=0.183*sqrt(max(0.0,1.0-cotton*cotton/787.0));
    pocket*=0.98+0.071*flutter+0.29*b.lean+0.125*sin(0.077*x+0.91*sin(time));
    float ignition=smoothstep(-0.104,0.117,z-pocket);
    float blue=bell((z-pocket+0.006)*14.9)*bell((edge+5.41)/(4.31+aa));
    float cap=1.0-smoothstep(0.543,1.029,z);
    float hot=cap*(0.594+0.406*depth-0.11*turnUp*warp);
    vec3 color=mix(vec3(1.0,0.304,0.034),vec3(1.0,0.829,0.407),hot);
    float fade=smoothstep(-0.047,0.063,z);
    float density=0.419+0.941*depth+0.337*bell(5.61*(z-0.21))+0.159*warp*turnUp;
    vec3 flame=color*density*ignition*cap*(1.91+0.59*hot);
    flame+=vec3(0.047,0.152,0.36)*blue*0.411;
    float ember=bell((d.y+0.71*sin(x*0.69))/2.62)*bell(x/21.0);
    return (flame*shell*fade+vec3(0.489,0.049,0.004)*ember)*b.heat;
  }

  // A short hold samples a small change in the existing window haze.
  // Keep the full drift on longer takes, independently of wick flutter.
  float windowAir(vec2 p,vec2 travel,float start) {
    float haze=stream(p,travel,u_phase*max(1.0,u_osc)+start);
    if(u_loopSec*u_speed<20.0 && u_phase>0.0) {
      haze=roomCycle(haze,stream(p,travel,start));
    }
    return haze;
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.79,4.01,aspect);
    float narrow=1.0-smoothstep(0.67,1.41,aspect);
    float scale=1.012+0.39*wide+0.061*narrow;
    vec2 wick=vec2(1378.0,448.0);
    float place=0.821+0.041*narrow+0.084*wide;
    vec2 p=camera(fn,vec2(place,0.524+0.026*narrow+0.073*wide),wick,scale);
    float aa=detailFootprint(scale);
    vec2 d=p-wick;
    vec3 plate=roomAt(p,plateFootprint(scale),vec3(0.216,0.419,0.647),WINDOW_LEFT);
    // Past the window jamb the wall falls into shadow. The visible
    // end of the sill disappears behind the jamb on a panoramic wall.
    float boundary=p.x+0.023*p.y;
    float jamb=1.0-smoothstep(-3.7,41.0,boundary);
    if(jamb>0.0){
      // The dark reveal cuts in front of the shelf. A little reflected
      // light grazes its rounded edge and a second post farther back.
      float x=boundary-11.0;
      float profile=0.07+0.51*bell((p.y-491.0)/319.0);
      float rim=bell((x+23.0)/17.0)+0.39*bell((x+73.0)/24.0);
      float wainscot=bell((x+1049.0)/87.1)+0.379*bell((x+1241.0)/219.1);
      vec2 detail=vec2(0.0041*x,0.0011*p.y)+u_seed.xy;
      vec3 shade=vec3(0.0031,0.0019,0.0014)*(0.87+0.16*brush(detail));
      shade+=vec3(0.031,0.017,0.0061)*profile*(rim+0.171*wainscot);
      shade*=0.51+0.49*smoothstep(-17.0,97.0,-x);
      plate=mix(plate,shade,jamb);
    }
    float duration=u_loopSec*u_speed;
    float time=u_theta;
    Burn b=draft(1.41,0.782,time,duration);
    // Casing reflections follow the slower change in the whole flame,
    // while the tip responds to individual gusts on a much shorter scale.
    Burn envelope=draft(0.97,0.61,time,duration*0.263);
    vec2 beam=vec2(0.177*envelope.lean,-0.412*envelope.rise);
    vec2 ray=d/158.0-beam;
    float warmth=u_p.x;
    vec3 fire=mix(vec3(1.0,0.641,0.294),vec3(1.0,0.237,0.042),warmth);
    fire=mix(fire,gel(u_pal[3]),0.147);
    vec3 wall=mix(vec3(0.231,0.463,0.637),gel(u_pal[1]),0.238);
    // The sill receives light across the full wick. A fast gust in
    // one thread has much less influence there than on the flame tip.
    float energy=0.844*envelope.heat+0.156*b.heat;
    vec3 c=roomLight(plate,0.213);
    // Cool light from outside the window is independent of the wick.
    float wind=windowAir(p*vec2(0.0027,0.0043)+u_seed.xy,vec2(1.63,0.29),0.0);
    float windowLight=(1.0-jamb)*(1.0-smoothstep(391.0,729.0,p.x));
    c+=windowLight*(plate*(0.465+1.18*wind)+wall*u_p.z*(0.016+0.014*wind));
    float mist=windowAir(p*vec2(0.0023,0.0039)+u_seed.zw,vec2(-0.34,-1.061),0.371);
    float transfer=exp2(1.09*mist);
    // The moving pool rakes the grain across the sill. The tank
    // shields the lower part of the base, leaving the top shoulder lit.
    float oak=smoothstep(653.0,797.0,p.y)*(1.0-smoothstep(1141.0,1180.0,p.x));
    float height=0.5-u_p.y;
    vec2 wood=vec2((p.x-1140.0)/(941.0*u_p.w),(p.y-941.0*height)/139.0);
    float pool=spot(wood-0.134*beam)*energy*oak;
    c+=fire*pool*(0.026+1.18*sqrt(plate.r)+0.381*plate.g);
    float brass=smoothstep(0.0027,0.046,plate.r-0.49*plate.b);
    float light=1.0/(1.0+dot(ray,ray));
    float housing=smoothstep(1010.0,1188.0,p.x)*(1.0-smoothstep(657.0,811.0,p.y));
    c+=fire*energy*light*housing*(3.49*plate.r+0.112*brass);
    // This strip of glass has a very different reflection on each side.
    // Match glints to the actual curved edges and metal of the lamp.
    float glass=smoothstep(134.0,211.0,p.y)*(1.0-smoothstep(495.0,553.0,p.y));
    float belt=1.0-smoothstep(168.0,204.0,abs(d.x));
    float facets=plate.r+0.33*plate.b;
    c+=fire*energy*glass*belt*(0.0061+0.176*min(1.0,facets*10.7));
    vec2 rim=vec2(abs(d.x-3.61*b.lean)-158.0+0.00079*(p.y-382.0)*(p.y-382.0),p.y-391.0);
    c+=fire*energy*spot(rim/vec2(3.81+aa,56.0))*(0.013+0.121*brass);
    float screen=dot(ray,ray);
    float flare=0.0119/(0.084+screen)+0.021*exp(-0.62*screen);
    c+=fire*energy*flare*(0.854+0.367*warmth);
    float range=dot(ray,ray*vec2(0.321,0.91));
    c+=fire*transfer*(0.728+0.272*energy)*u_p.z*(0.013+0.0547*u_p.w)/(1.0+range);
    // The upper lip of the burner and the wick face the open flame.
    float crown=bell(d.x/27.31)*bell((d.y-1.0)/7.31);
    c+=vec3(1.0,0.291,0.041)*energy*crown*(0.121+2.1*facets);
    c+=fire*energy*bell(d.x/65.2)*bell((d.y-61.0)/7.91)*(0.086+1.361*plate.r);
    c*=1.0-0.457*narrow;
    c+=oilFlame(d,b,aa,time);
    return c;
  }
`;
