// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { MOVING_AIR } from './house-lights.js';

// Frame the two lancets around the distant tree line. The horizon
// control tilts the composition, keeping the uprights vertical and
// the valley, the sill and the reflection at the same scale.
const CHOIR = STILL_LIFE + glsl`
  float dawnHeight() {
    float wide=smoothstep(1.87,4.73,u_resolution.x/u_resolution.y);
    return 0.221+0.873*(u_p.x-0.135)+0.167*wide;
  }
  float choirSpan() {
    float height=dawnHeight();
    float available=min(734.0/(1.0-height),207.0/height);
    return min(available,1672.0*u_resolution.y/u_resolution.x);
  }
  vec2 eastWall(vec2 fn) {
    vec2 q=vec2((fn.x-0.5)*u_resolution.x/u_resolution.y,dawnHeight()-fn.y);
    return vec2(836,734)+q*choirSpan();
  }
`;

// A cold layer moves along the valley floor beneath a second layer
// of faster high cloud. Integrate illuminated haze from the point
// where light emerges through the stone reveals into the nave.
export const VALE = CHOIR + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=eastWall(fn);
    vec2 a=p-vec2(839,730);
    vec2 cloud=a*vec2(0.00913,0.0287)+u_seed.zx;
    float wind=carry(cloud,vec2(1.91,-0.271),0.215);
    float cirrus=carry(cloud*2.19+wind*0.79,vec2(3.13,0.083),0.371);
    float mist=carry(a*vec2(0.0131,0.0617)+u_seed.yw,vec2(-1.37,0.073),0.73);
    float height=pow(min(abs(a.x)/189.0,1.0),2.0);
    float arch=(u_p.w-0.161)*(111.0+361.0*height);
    float veil=bell((a.y+arch-37.0-11.1*mist)/39.0);
    float t=u_theta*max(1.0,u_osc);
    vec2 lamp=vec2(913.0+31.0*sin(t+1.73),711.0+9.7*sin(t-0.17));
    vec2 ray=p-lamp;
    float d=length(ray);
    // Intersect the receding ray with the opening, including the
    // narrow central mullion. Integrate only luminous sky at each
    // stop. Distant samples have the largest angular footprint.
    float radiance=0.0;
    for(int i=0;i<11;i++) {
      float s=(float(i)+0.5)/11.0;
      vec2 entry=lamp+ray*s;
      float radius=0.051*d*s+0.127*(1.0-s)*d;
      float blur=2.73+radius;
      float wall=abs(entry.x-839.0);
      float slot=smoothstep(14.7-blur,14.7+blur,wall)*(1.0-smoothstep(179.0-blur,179.0+blur,wall));
      float land=1.0-smoothstep(701.0-blur,771.0+blur,entry.y);
      float transmission=negativeAt(entry,blur).r;
      radiance+=slot*land*transmission*s;
    }
    float air=carry(a*vec2(0.0033,0.0051)+u_seed.xw,vec2(0.971,-1.137),0.097);
    float rayLight=radiance*exp2(2.17*air)*exp(-d/(371.0*u_p.y));
    return clamp(vec3(0.5+0.391*wind+0.341*cirrus,
                      0.5+0.491*veil*(0.61+mist),sqrt(0.019*rayLight)),0.0,1.0);
  }
`;

export const CATHEDRAL_DAWN = CHOIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=eastWall(fn);
    float pixel=choirSpan()*filmPixel();
    vec3 image=negativeAt(p,pixel);
    vec3 air=texture(u_lightField,fn).rgb;
    vec2 q=p-vec2(839,730);
    float t=u_theta*max(1.0,u_osc);
    float sky=air.x-0.5;
    float fog=air.y-0.5;
    vec3 cool=gel(u_pal[1]),rose=gel(u_pal[2]),gold=gel(u_pal[3]);
    float peak=peak3(image);
    float blue=image.b-image.r;
    float height=abs(q.x);
    float opening=(1.0-smoothstep(179.0,187.0,height))*
                  (1.0-smoothstep(819.0,828.0,p.y));
    float view=opening*smoothstep(0.013,0.079,blue+0.257*peak);
    float rim=opening*smoothstep(0.157,0.571,image.r);
    float ridge=rim*smoothstep(0.021,0.441,image.r-image.b);
    // Keep the far ridgeline and the wet flags in focus. Only
    // the thin cloud strata catch the pink of the rising sun.
    float dawn=bell((q.y+29.0+41.0*sky)/(119.0*u_p.y));
    vec3 sunlight=mix(cool,rose,dawn);
    float high=1.0-smoothstep(-121.0,-19.0,q.y);
    float middle=bell((q.y+319.0)/267.0);
    vec3 dawnSky=mix(image,sunlight*luma709(image)*2.13,0.217+0.171*high);
    float drift=exp2(2.917*sky);
    dawnSky*=0.289+0.293*middle*drift;
    dawnSky+=rose*(0.037*high*drift+0.137*dawn)*smoothstep(0.121,0.413,sky);
    float vapor=sky+0.193*brush(vec2(q.x*0.037+sin(t)*1.39,q.y*0.17));
    vec3 low=mix(rose,gold,0.21)*(0.017+0.049*dawn)*rim;
    dawnSky*=1.0-0.71*ridge;
    float haze=(0.21+u_p.z)*fog;
    dawnSky+=mix(cool,gold,0.41)*haze*0.17;
    vec3 stone=image*(0.517+0.513*cool+0.613*sky);
    float pulse=0.553+0.379*sin(t+0.63)+0.113*sin(2.0*t-0.71);
    vec3 c=mix(stone,dawnSky,max(view,rim))+low*(0.37+0.791*pulse);
    float width=51.0*u_p.y;
    float direct=spot(vec2((q.x-91.0)/width,(q.y+19.0)/(0.63*width)));
    vec3 source=mix(rose,gold,0.739);
    c+=source*(0.049+0.317*pulse)*direct*rim;
    float slit=bell((q.y+9.0-3.39*vapor)/(5.97+4.31*vapor))*ridge*direct;
    float sun=bell((q.y+12.0+7.317*vapor)/(27.0+11.0*vapor));
    vec3 glare=mix(rose,gold,0.319+0.17*sun);
    // Near-white palettes transmit more energy than coral glass.
    // Preserve local cloud contrast at the same incident exposure.
    float meter=0.301/max(0.329,luma709(glare));
    float horizonLight=meter*sun*ridge*(0.267+0.297*pulse)*exp2(vapor*1.973);
    float stream=air.z*air.z*(0.31+u_p.z);
    c+=source*stream*(0.37+1.17*pulse);
    c+=rose*bell(q.y/(181.0*u_p.y))*(0.0019+0.071*stream+0.004*pulse);
    float floorLight=smoothstep(863.0,881.0,p.y);
    // The flags reflect the same dawn as the lancets above. Preserve
    // their diffuse colour where no specular light reaches the stone.
    float reflection=floorLight*smoothstep(0.073,0.351,(image.r-image.b)/max(0.013,peak));
    vec3 bounce=mix(glare,source,0.49);
    bounce/=max(0.319,luma709(bounce));
    c=mix(c,bounce*luma709(c),0.87*reflection);
    vec3 polish=mix(image*gold,bounce*luma709(image*gold),0.91*reflection);
    c+=floorLight*polish*(0.371+1.37*pulse)*exp2(1.37*sky);
    c+=cool*(0.0013+0.0037*stream)+u_pal[0]*0.57;
    float end=smoothstep(0.183,0.471,abs(fn.y-0.5));
    float knee=0.121+0.511*end+0.093*smoothstep(0.39,0.51,abs(fn.x-0.5));
    float y=luma709(c)/knee;
    vec3 white=mix(vec3(1),gold,0.637);
    vec3 diffuse=c/mix(1.0+y,sqrt(1.0+y*y),0.489);
    return diffuse+glare*horizonLight+white*slit*(0.393+1.193*pulse)*sqrt(meter);
  }
`;
