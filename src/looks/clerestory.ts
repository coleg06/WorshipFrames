// SPDX-License-Identifier: Apache-2.0
import { FINE_DUST, STILL_LIFE } from './still-life.js';
import { glsl } from './shared.js';

// A high clear window seen obliquely through the thickness of the wall.
// Trace a bundle of parallel sunlight back through the photographed lead
// lattice. A changing deck of clouds and the dust inside move separately.
export const CLERESTORY = STILL_LIFE + FINE_DUST + glsl`
  float paneRay(float x,float y,float blur) {
    vec2 size=vec2(textureSize(u_material,0));
    float transmission=textureLod(u_material,vec2(x,y)/size,log2(max(1.0,blur))).g;
    return smoothstep(0.073,0.837,transmission);
  }
  float lancet(vec2 p,float rake,float width,float aa) {
    // The reveal cuts off the lower rays from the sill. Project the
    // image of the glass onto the plane perpendicular to the beam.
    float depth=max(0.0,p.x-557.0);
    float spread=0.97+width*0.000717*depth;
    float y=293.0+(p.y-293.0-rake*depth)/spread;
    if(p.x<525.0 || y<71.0 || y>537.0) return 0.0;
    float path=0.000051*depth*depth;
    float blur=1.71+aa+0.0037*depth+path*width;
    float lower=372.0+width*39.0;
    float frame=smoothstep(168.0-blur,192.0+blur,y)*(1.0-smoothstep(lower-blur,lower+blur,y));
    float glass=0.0;
    for(int i=0;i<5;i++) {
      float x=532.0+12.37*float(i);
      float v=y+(x-557.0)*rake;
      glass+=paneRay(x,v,blur);
    }
    float slit=glass*0.2*frame*smoothstep(531.0,617.0,p.x);
    float sight=1.0-smoothstep(445.0,473.0,y+121.0*rake);
    return slit*mix(1.0,sight,smoothstep(579.0,699.0,p.x));
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float narrow=1.0-smoothstep(0.697,1.557,aspect);
    float wide=smoothstep(1.79,4.613,aspect);
    float scale=1.159+0.087*wide-0.31*narrow;
    float aa=detailFootprint(scale);
    vec2 anchor=vec2(558.0,296.0);
    // Even at the right stop there must be enough room beyond the
    // reveal to see the shaft. Map the whole control into that range.
    float slide=(u_p.z+0.45)/0.9;
    float position=mix(0.119+0.611*slide,0.147+0.321*slide,narrow);
    vec2 p=camera(fn,vec2(position,0.794+0.067*narrow),anchor,scale);
    // A shadowed transept continues past the measured walls. Neither
    // window light nor a second opening is copied into the wings.
    float outside=max(0.0,max(-p.x,p.x-1672.0));
    float reach=outside/(191.0+outside);
    // A wider vertical field sees the shadowed courses below the arch.
    float base=smoothstep(829.0,1011.0,p.y);
    float drop=max(p.y-829.0,0.0);
    vec2 samplePos=p-vec2(0.0,drop*drop/(drop+103.0));
    vec2 wall=vec2(p.x<0.0?113.0+217.0*reach:767.0+341.0*reach,samplePos.y);
    vec3 hall=negativeAt(wall,5.73+9.71*reach)*vec3(0.397,0.513,0.711);
    float feather=smoothstep(-47.0,119.0,max(-p.x,p.x-1672.0));
    vec2 bounds=clamp(samplePos,vec2(0.0),vec2(1672,941));
    vec3 plate=negativeAt(bounds,max(plateFootprint(scale),17.13*base+feather*13.7));
    plate=mix(plate,hall*(1.0-0.71*reach),feather)*(1.0-0.89*base);
    float fill=0.49+0.71*u_p.w;
    float fan=(u_p.y-0.35)/0.75;
    float rate=max(1.0,u_osc);
    float time=u_theta;
    float travel=1.0-exp(-0.147*u_loopSec*u_speed/rate);
    vec2 film=p/941.0;
    vec3 field=(texture(u_lightField,fn).rgb-0.5)*2.56;
    float cloud=stream(vec2(0.0017,0.0047)*p+u_seed.yw,vec2(2.87,0.57)*travel,u_phase*rate);
    float key=exp2(0.913*cloud);
    vec2 d=p-anchor;
    float azimuth=0.613+0.007*sin(time*rate+0.17*u_seed.y)+0.0043*sin(time);
    float mask=lancet(p,azimuth,0.17+0.93*fan,aa);
    float altitude=d.y-d.x*azimuth;
    float span=67.0+fan*0.257*max(0.0,d.x);
    float scatter=bell(altitude/span)*smoothstep(0.0,156.0,d.x);
    float forward=exp(-max(0.0,d.x)*0.00139);
    float path=altitude/(1.0+fan*0.00059*max(0.0,d.x));
    float stripe=brush(vec2(path*0.039,1.87+0.179*cloud));
    float bar=1.0-0.61*bell((path-6.1)/(8.03+0.0047*abs(d.x)));
    float bands=exp2(0.81*stripe+0.39*brush(vec2(path*0.111,u_seed.x)));
    float veil=0.971*field.x+0.641*field.y+0.373*field.z;
    float smoke=0.337+0.491*smoothstep(-0.65,1.07,veil);
    float hush=1.0-0.447*narrow;
    float light=u_p.x*hush;
    vec3 gold=mix(vec3(1.0,0.511,0.221),gel(u_pal[2]),0.147);
    vec3 linen=mix(vec3(1.0,0.851,0.539),gel(u_pal[3]),0.169);
    vec3 slate=mix(vec3(0.147,0.293,0.581),gel(u_pal[1]),0.219);
    float ledge=smoothstep(0.057,0.227,plate.r);
    float glass=smoothstep(0.197,0.913,plate.g);
    vec3 c=roomLight(plate,0.18)*mix(vec3(0.491,0.791,1.313),vec3(1.0),ledge);
    c*=0.531+0.41*key;
    c+=gold*ledge*plate.r*key*light;
    c+=linen*glass*key*light*1.093;
    float beam=(0.83*mask*bar*bands+(0.029+0.319*fan)*scatter)*forward*key;
    float air=light*fill*smoke*beam;
    c+=mix(gold,linen,0.283)*air*(0.423+0.107*stripe);
    c+=slate*fill*(0.0031+0.017*smoke);
    float bloom=spot((d-vec2(19.0,17.0))/vec2(119.0,221.0));
    c+=gold*bloom*(0.011+0.147*light)*key;
    float dust=fineDust(film,time*rate+0.31*sin(time),aa/941.0);
    c+=linen*dust*(0.047+3.117*air)*fill;
    float y=luma709(c);
    // Meter the window itself, including its lower panes. A
    // screen-space gradient would darken the bottom half of the glass.
    float high=smoothstep(0.601,0.941,fn.y);
    float knee=0.091+0.071*high+0.277*ledge+1.413*glass;
    knee+=0.073*scatter*(1.0-narrow);
    return c*inversesqrt(1.0+(y/knee)*(y/knee));
  }
`;
