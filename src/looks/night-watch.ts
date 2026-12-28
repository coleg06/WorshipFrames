// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';
import { STARLIGHT } from './starlight.js';

const HEAVENS = WIND_LOCATION + STARLIGHT + glsl`
  // Thin tropospheric clouds drift through a fixed celestial field.
  // Project them onto a lower plane, rather than moving any stars.
  float vapour(vec2 p,float t){
    vec2 track=turn(0.231)*p;
    vec2 q=track*vec2(1.473,3.917)+u_seed.xw;
    float lift=windAt(q*0.781,1.391);
    float column=windAt(q+vec2(0.531,0.119)*lift,1.791);
    float wisps=windAt(q*vec2(1.947,2.913)+0.473*column,2.61);
    float trails=brush(q*vec2(4.07,9.17)+0.891*wisps+0.371*orbit(2.0*t));
    float fine=0.31+0.373*u_complexity;
    float weather=column+0.743*lift+fine*(wisps+0.319*trails);
    return smoothstep(-0.389,1.173,weather);
  }
  vec3 starsAt(vec2 p,float t,float pixel) {
    return photographStars(p,t,pixel,23.71,0.937)
      +photographStars(p+vec2(-0.327,0.73),3.0*t,pixel,42.39,0.671)
      +photographStars(p+vec2(0.183,0.314),t,pixel,67.31,0.291);
  }
`;

export const GALAXY = HEAVENS + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float t=TAU*cycle();
    float zoom=coverage(aspect);
    float pixel=filmPixel()/zoom;
    vec2 p=framePoint(fn)/zoom;
    float narrow=1.0-smoothstep(0.573,1.77,aspect);
    float width=0.417+u_p.x*5.47;
    // A tracking mount holds equatorial coordinates steady. The width
    // controls the dust envelope, independent of the stellar point spread.
    float angle=u_p.z/(1.0+0.747*(zoom-1.0));
    vec2 axis=turn(-angle)*(p-vec2(0.0,0.047/zoom));
    vec3 ray=normalize(vec3(axis,1.273));
    float longitude=atan(ray.x,ray.z)+0.417*narrow;
    float latitude=asin(ray.y);
    vec2 q=vec2(0.5+0.697*longitude,0.5-1.27*latitude/width);
    vec2 edge=abs(q-0.5);
    float visible=(1.0-smoothstep(0.409,0.497,edge.x))*(1.0-smoothstep(0.317,0.496,edge.y));
    float footprint=941.0*pixel*max(1.0,1.0/width);
    vec3 photograph=landscapeAt(q,max(1.073,footprint));
    vec3 diffuse=landscapeAt(q,max(5.13,footprint));
    vec3 field=landscapeAt(q,41.71);
    float band=bell(latitude*6.79/width);
    vec3 gas=mix(diffuse,photograph,0.673);
    float light=luma709(gas);
    float transmission=clamp(light/(0.00191+luma709(field)),0.053,1.0);
    float opticalDepth=1.0-transmission;
    gas*=exp2((0.49-u_p.y)*1.789*opticalDepth);
    gas+=max(vec3(0.0),field-gas)*(1.0-u_p.y)*0.347;
    vec3 grains=max(vec3(0),photograph-1.149*diffuse);
    vec3 violet=mix(vec3(0.249,0.279,0.917),gel(u_pal[1]),0.291);
    vec3 blush=mix(vec3(0.917,0.476,0.417),gel(u_pal[2]),0.29);
    vec3 pearl=mix(vec3(1.0,0.93,0.813),gel(u_pal[3]),0.181);
    vec3 hue=mix(violet,blush,smoothstep(0.003,0.111,light));
    float luminosity=exp2(0.417*brush(p*vec2(3.17,5.47)+u_seed.zy));
    vec3 nebula=gas*(vec3(0.617,0.613,0.697)+0.47*hue);
    nebula+=0.117*max(vec3(0),field)*hue+0.011*violet*band*luminosity;
    vec3 stars=starsAt(p,t,pixel);
    stars+=photographStars(p+u_seed.xx,2.0*t,pixel,77.49,0.417)*band*transmission;
    stars+=grains*visible*pearl*(0.691+0.839*u_p.w);
    vec3 c=(nebula*visible+stars*(0.39+u_p.w*1.073));
    // A dim layer of scattered light and passing cirrus partially
    // obscures the stars. Extinction is strongest on the low horizon.
    float low=1.0-smoothstep(-0.573,0.289,p.y);
    float weather=vapour(p,t);
    float cover=weather*(0.281+0.619*low);
    float shadow=exp(-1.739*cover);
    c*=shadow;
    vec3 night=mix(vec3(0.113,0.179,0.479),gel(u_pal[1]),0.261);
    float airglow=windAt(p*vec2(1.19,2.713),0.831);
    c+=night*(0.009+0.014*low+0.019*cover)*exp2(0.611*airglow);
    c+=blush*0.014*low*cover;
    c+=violet*0.111*cover*max(vec3(0),field)*visible;
    // Preserve a few luminous knots near the core while spreading the
    // intensity of the unresolved stars over the wider dust envelope.
    float brightness=luma709(c);
    float edgeLight=smoothstep(0.19,0.47,abs(fn.x-0.5));
    float roll=0.203+0.369*edgeLight+0.473*smoothstep(0.03,0.231,luma709(stars));
    return c*roll*(1.0-exp(-1.097*brightness/roll))/max(0.00001,brightness);
  }
`;


// The light source is below the horizon. A sphere illuminated from that
// direction gives the horns of the crescent their tapered profile. The
// darker part of the disc remains very faintly visible by earthshine.
export const CRESCENT = HEAVENS + glsl`
  float basin(vec3 n,vec3 axis,float r) {
    float d=length(n-normalize(axis));
    return 1.0-smoothstep(0.79*r,1.23*r,d);
  }
  vec2 crater(vec3 n,vec3 axis,float size,vec3 sun,float pixel){
    vec3 delta=n-normalize(axis);
    float r=length(delta);
    float width=0.093*size+1.53*pixel;
    float slope=dot(delta,sun)/size;
    float wall=bell((r-size)/width)*size/(size+9.31*pixel);
    return vec2(0.41*wall-0.21*(1.0-smoothstep(size-width,size+width,r)),wall*slope);
  }
  vec3 moon(vec2 p,float pixel,vec3 sun){
    vec3 n=normalize(vec3(p,sqrt(max(0.0,1.0-dot(p,p)))));
    vec2 surface=n.xy+0.071*n.z;
    float terrain=brush(surface*7.13)+0.593*brush(surface*15.17);
    vec3 plain=normalize(n+0.097*terrain*vec3(1,0.7,0));
    float maria=basin(plain,vec3(-0.271,0.431,0.71),0.31);
    maria+=basin(plain,vec3(0.339,0.36,0.91),0.193);
    maria+=basin(plain,vec3(0.559,0.127,0.83),0.249);
    maria+=basin(plain,vec3(0.659,-0.241,0.73),0.157);
    maria+=basin(plain,vec3(0.899,0.211,0.393),0.113);
    maria+=basin(plain,vec3(-0.731,-0.111,0.669),0.251);
    vec2 ejecta=crater(n,vec3(0.09,-0.71,0.719),0.059,sun,pixel);
    ejecta+=crater(n,vec3(0.49,-0.43,0.717),0.071,sun,pixel);
    ejecta+=crater(n,vec3(-0.327,0.139,0.916),0.061,sun,pixel);
    ejecta+=crater(n,vec3(0.578,0.577,0.617),0.041,sun,pixel);
    float fine=1.0-smoothstep(0.006,0.021,pixel);
    float rocks=brush(surface*23.73)+0.681*fine*brush(surface*67.63);
    float albedo=0.709-0.317*min(1.0,maria)+0.089*terrain+0.109*rocks+0.27*ejecta.x;
    float incidence=dot(sun,n)+0.011*terrain+0.017*rocks+0.079*ejecta.y;
    // Lunar regolith has a broad response near the illuminated limb.
    float light=max(0.0,incidence);
    float scatter=light/(light+n.z+0.157);
    float direct=mix(light,scatter,0.693);
    vec3 solar=mix(vec3(1,0.894,0.721),gel(u_pal[3]),0.137);
    vec3 earth=vec3(0.413,0.547,0.719)*0.022*pow(max(n.z,0.0),0.613);
    return max(0.071,albedo)*(earth+solar*4.368*direct);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float aspect=u_resolution.x/u_resolution.y;
    float zoom=coverage(aspect)*1.011;
    vec2 limit=vec2(aspect/gate,1)*0.5/zoom;
    vec2 axis=clamp(vec2(0.717,0.714),limit,1.0-limit);
    vec2 q=filmGate(fn,zoom,axis);
    float aa=filmPixel();
    vec3 landscape=landscapeAt(q,941.0*aa/zoom);
    vec2 p=framePoint(fn);
    float t=TAU*cycle();
    float narrow=1.0-smoothstep(0.571,1.611,aspect);
    float wide=smoothstep(2.117,4.713,aspect);
    vec2 centre=vec2((0.287-0.131*narrow)*aspect,0.144+0.127*narrow+0.039*wide);
    float size=u_p.x*(0.493-0.137*narrow+0.136*wide);
    vec2 delta=p-centre;
    float r=length(delta);
    vec2 location=delta/size;
    float disc=1.0-smoothstep(size-aa,size+aa,r);
    float dark=1.0-0.657*u_p.z;
    vec2 terminator=normalize(vec2(0.493,-0.869));
    vec3 sun=vec3(terminator*sqrt(1.0-dark*dark),-dark);
    vec2 ground=metres(q);
    vec3 tint=mix(vec3(0.119,0.219,0.417),gel(u_pal[1]),0.246);
    vec3 silver=mix(vec3(0.691,0.789,0.887),gel(u_pal[2]),0.129);
    float weather=vapour(p/zoom+0.419,t);
    float altitude=1.0-smoothstep(0.571,0.789,q.y);
    float mist=weather*u_p.w*altitude;
    float glow=spot((q-vec2(1.019,0.769))*vec2(2.47,5.937));
    float dawn=0.697+0.213*cos(t+0.473*u_seed.w);
    vec3 c=skylight(landscape,0.287)*vec3(0.241,0.361,0.504);
    c*=0.681+0.249*dawn+0.411*glow;
    float shore=windAt(ground*vec2(4.617,38.7),1.63);
    float fog=bell((q.y-0.876+0.017*shore)*16.71)*smoothstep(0.029,0.169,landscape.g);
    c+=vec3(0.913,0.416,0.319)*0.147*fog*glow*dawn;
    c+=silver*fog*exp2(shore)*0.061;
    vec3 stars=starsAt(p,t,aa);
    float clear=1.0-smoothstep(0.033,0.47,q.y);
    stars*=smoothstep(0.097,0.587,luma709(stars));
    c+=stars*clear*0.189*(1.0-disc)*exp(-6.193*mist);
    // Forward scattering through suspended ice around the bright arc.
    vec2 toward=delta-0.693*size*terminator;
    float distance=length(toward);
    float cone=u_p.y*(0.731+0.349*u_p.z);
    float inner=bell((r-size)/(0.0023+aa+0.049*size));
    float side=0.5+0.5*dot(terminator,delta)/max(r,0.0001);
    float bounce=(0.39+u_p.z)*(0.913+0.791*mist);
    float halo=0.027*bell(distance/cone)+0.049*bell(distance/(0.773*size));
    float mistRing=bell((r-size)/(0.0031+aa+0.19*size))*(0.027+0.199*mist);
    float crescent=side*side*side*(inner*0.119+mistRing);
    c+=silver*(halo+crescent)*bounce;
    if(disc>0.0)c+=moon(location,aa/size,sun)*disc*exp(-2.93*mist);
    c+=tint*(0.013+0.016*mist)*altitude;
    float front=windAt(p/zoom*vec2(3.719,21.91)+0.619*weather,1.71);
    float cirrus=mist*(0.749+0.293*front);
    c=mix(c,silver*(0.074+0.296*halo)+c*0.379,cirrus);
    return c;
  }
`;
