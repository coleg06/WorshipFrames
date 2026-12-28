// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';

const WEATHER = WIND_LOCATION + glsl`
  float lens(float aspect){ return (1.018+0.71*(u_p.y-0.09))*coverage(aspect); }
  vec2 summit(float aspect){
    float x=0.5+u_p.x*(aspect/gate)/lens(aspect);
    // As the control scans the range, follow the silhouette of the
    // high peaks on the west and the lower saddle on the east.
    float y=0.211+0.103*smoothstep(0.193,0.417,x);
    y+=0.043*bell((x-0.694)*13.7)-0.011*bell((x-0.55)*21.0);
    y-=0.031*smoothstep(0.89,1.0,x);
    return vec2(x,y);
  }
  vec2 vista(vec2 fn,float aspect){
    float scale=lens(aspect);
    float axis=0.356+(0.144+0.27*(u_p.y-0.28))/coverage(aspect);
    return filmGate(fn,scale,vec2(0.5,clamp(axis,0.5/scale,1.0-0.5/scale)));
  }
`;

// Moving streamers within a single, continuously projected volume.
// Rays through the cloud layer diverge from the sun. The light scattered
// by intervening air never vanishes in the shadow of the ridge.
const INVERSION = WEATHER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    vec2 q=vista(fn,aspect);
    vec2 p=metres(q);
    float upper=windAt(p*vec2(2.39,6.31),1.22);
    float low=windAt(p*vec2(3.68,12.6)+upper*0.71+u_seed.zw,2.21);
    float fine=windAt(p*vec2(10.43,33.1)+vec2(0.71*upper,0.94*low),4.17);
    vec2 sun=summit(aspect);
    vec2 ray=metres(q-sun);
    vec2 dir=ray*inversesqrt(dot(ray,ray)+0.0036);
    float arc=dir.x+0.34*dir.y;
    float phase=cycle();
    float shadow=windStream(vec2(arc*4.71,u_seed.y),vec2(0.77,0.142),phase);
    float detail=windStream(vec2(arc*9.16,u_seed.x),vec2(2.27,0.29),phase);
    float density=0.23*upper+0.64*low+0.31*fine;
    return clamp(0.5+vec3(0.43*upper,0.61*density,0.363*shadow+0.136*detail),0.0,1.0);
  }
`;

const PASS = WEATHER + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float scale=lens(aspect);
    float aa=941.0*filmPixel()/scale;
    vec2 q=vista(fn,aspect);
    vec3 plate=landscapeAt(q,aa);
    vec3 field=texture(u_lightField,fn).rgb-0.5;
    vec2 sun=summit(aspect);
    vec2 ray=metres(q-sun);
    float r=length(ray);
    float upper=1.0-smoothstep(0.339,0.395,q.y);
    float sky=upper*smoothstep(0.053,0.206,plate.r+0.69*(plate.r-plate.b));
    float depth=smoothstep(0.009,0.064,plate.b-0.53*plate.r);
    float valley=spot((q-vec2(0.578,0.651))*vec2(2.53,4.16));
    float distance=depth*(1.0-sky);
    float haze=smoothstep(-0.21,0.37,field.g+0.056);
    float depthBand=0.31+0.69*bell((plate.b-0.071)*23.6);
    float trans=exp(-distance*(0.147+0.64*valley)*depthBand*haze*haze*u_p.z);
    float sunbeam=exp2(1.37*field.b+0.39*field.r);
    float cloud=exp2(1.64*field.r+0.33*field.g);
    float halo=exp(-r*4.21);
    vec3 twilight=mix(vec3(0.513,0.634,0.896),gel(u_pal[1]),0.264);
    vec3 gold=mix(vec3(1.0,0.533,0.193),gel(u_pal[3]),0.178);
    vec3 sunColor=mix(vec3(1.0,0.715,0.419),gel(u_pal[2]),0.137);
    vec3 col=skylight(plate,0.23)*(0.62+0.263*cloud);
    float lightPath=halo*distance*smoothstep(0.34,0.471,q.y);
    vec3 diffuse=twilight*0.126+sunColor*(0.042+0.136*halo)*sunbeam*u_p.w;
    col=mix(diffuse,col,trans);
    col+=gold*lightPath*(0.107+0.081*haze)*sunbeam*u_p.w;
    // The same opening in the cloud lights the natural rim of the dry
    // grass on the opposite face. Snow keeps some cool skylight.
    float steppe=smoothstep(0.031,0.157,plate.r-plate.b)*(1.0-upper);
    col+=gold*plate.r*steppe*cloud*(0.24+0.73*u_p.w);
    col+=gold*sky*(0.43*halo+0.36*exp(-17.0*r))*cloud;
    col*=1.0-0.32*wings(fn.x);
    float shoulder=4.21-0.91*sky*halo;
    col=col*0.94/(1.0+shoulder*luma709(col));
    // The solar disc is fixed at the gap. The skyline and moving cloud
    // opacity determine how much of the limb makes it through.
    float core=pow(1.0+dot(ray,ray)*2881.0,-1.32);
    float corona=exp(-r*11.31);
    float blush=spot(ray*vec2(5.31,13.67));
    float limb=1.0-smoothstep(0.002,0.011+filmPixel()/scale,r);
    vec3 above=landscapeAt(q-vec2(0.0,0.007),max(4.0,aa));
    float lip=upper*smoothstep(0.122,0.319,above.r)*(1.0-sky);
    float fog=0.68+0.36*haze;
    float direct=(0.53*core+0.36*limb)*exp(-0.74*fog);
    col+=sunColor*(0.114*corona+0.057*blush)*(0.2+0.51*sky+0.32*lip)*fog;
    col+=mix(sunColor,vec3(1.0),0.23)*sky*direct;
    float exposure=mix(0.70,1.0,smoothstep(0.67,1.36,aspect));
    return col*exposure*(1.0-0.154*smoothstep(2.04,4.87,aspect));
  }
`;

export const DAYBREAK = { lightSource: INVERSION, fragmentSource: PASS };
