// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { WIND_LOCATION } from './location.js';
import { FINE_DUST } from './still-life.js';

const CANOPY = WIND_LOCATION + glsl`
  float framing(float aspect) {
    return (1.113+0.161*(1.51-u_p.y))*coverage(aspect);
  }
  vec2 travel(float time) {
    float angle=time+0.14*u_seed.y;
    return vec2(0.0091*cos(angle),0.0)*u_p.z;
  }
  vec2 trunk(vec2 fn,float scale) {
    float center=0.238+0.262/coverage(u_resolution.x/u_resolution.y);
    return filmGate(fn,scale,vec2(0.5,center));
  }
  // Keep the source behind the same opening. Apply parallax to the
  // near dust and the drifting mist at their respective depths.
  vec2 clearing(float aspect) {
    return vec2(0.5+u_p.x*(aspect/gate)/framing(aspect),0.238);
  }
  float transmittance(vec3 c) {
    // The red bark is much closer to camera than the cloud of cool
    // marine air. The fog itself carries a small amount of blue to us.
    return smoothstep(0.014,0.148,c.b*0.72+c.g*0.28);
  }
`;

export const CEDARS = CANOPY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=TAU*cycle();
    float aspect=u_resolution.x/u_resolution.y;
    float scale=framing(aspect);
    vec2 p=trunk(fn,scale);
    vec2 sun=clearing(aspect);
    vec2 ray=metres(p-sun);
    // Integrate back from the lens to the opening. A wider footprint at
    // the far end turns thin branches into partial, soft occluders.
    float shaft=0.0;
    float width=941.0*filmPixel()/scale;
    vec2 sweep=vec2(0.015*sin(t+u_seed.w),0.022*cos(t*2.0+u_seed.x));
    for(int i=0;i<14;i++){
      float d=(float(i)+0.5)/14.0;
      vec2 q=mix(sun,p,d)+sweep*(d-d*d);
      vec3 branch=landscapeAt(q,width+5.6*(1.0-d));
      float gap=transmittance(branch);
      float opacity=smoothstep(0.059,0.379,branch.b);
      shaft+=gap*(0.32+0.68*opacity);
    }
    vec2 flow=metres(p+travel(t)*2.61)*vec2(1.42,3.91);
    float air=windAt(flow,1.17);
    float fine=windAt(flow*3.07+1.09*air+u_seed.zy,2.31);
    // Sunlight through the moving crown. The near pine needles cast
    // thinner shadows than the pattern seen in the far fog.
    float bearing=atan(ray.x,max(0.0001,ray.y+0.001));
    float cameraBlur=smoothstep(0.024,0.111,length(ray));
    float leaves=brush(vec2(bearing*4.53,2.3)+u_seed.zw+0.34*orbit(t));
    leaves+=0.42*brush(vec2(bearing*15.21,1.8)+u_seed.xy-0.51*orbit(t));
    // Most of the sun is screened by the high branches. Only a few
    // oblique openings reach the low mist, with a wide penumbra.
    float day=bell((bearing+0.829+0.047*sin(t))*1.62);
    float gap=mix(0.71,0.47+0.42*smoothstep(-0.71,0.86,leaves),cameraBlur);
    gap*=0.63+0.38*day;
    return clamp(vec3(shaft*gap/14.0,0.5+0.39*air,0.5+0.36*fine),0.0,1.0);
  }
`;

export const SUNLIT_GROVE = CANOPY + FINE_DUST + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    float time=TAU*cycle();
    float aspect=u_resolution.x/u_resolution.y;
    float scale=framing(aspect);
    float aa=941.0*filmPixel()/scale;
    vec2 q=trunk(fn,scale);
    vec2 sun=clearing(aspect);
    vec2 ray=metres(q-sun);
    vec3 plate=landscapeAt(q,aa);
    vec3 field=texture(u_lightField,fn).rgb;
    float air=exp2((field.g-0.5)*1.14+(field.b-0.5)*0.53);
    float beam=field.r*field.r;
    float distanceToSun=length(ray);
    float rim=exp(-distanceToSun*4.6);
    float glade=smoothstep(0.023,0.11,plate.b);
    float mask=transmittance(plate);
    float breeze=0.76+0.22*sin(time+0.123*u_seed.w)+0.082*cos(3.0*time+u_seed.y);
    float leafShade=exp2(0.51-u_p.y*0.72);
    float low=spot((ray-vec2(-0.24,0.47))*vec2(1.7,4.2));
    float depth=smoothstep(-0.04,0.071,ray.y)*(1.0-smoothstep(0.37,0.73,ray.y));
    float light=beam*u_p.w*air*breeze*depth*(0.79+0.32*field.b);
    vec3 sunColor=mix(vec3(1.0,0.688,0.272),gel(u_pal[3]),0.23);
    vec3 sky=mix(vec3(0.42,0.59,0.79),gel(u_pal[1]),0.28);
    // Ambient light and canopy shadows on the ferns. Scattered light
    // comes to the eye through the trees, and is blocked by nearby bark.
    vec3 c=skylight(plate,0.41)*(0.191+0.26*air+0.16*breeze*leafShade);
    c+=sky*glade*0.015*air*low;
    c+=plate*sunColor*(1.6*rim+0.79*low*air+2.54*light)*leafShade;
    c+=sunColor*(0.41*light*glade+0.046*mask*air*rim);
    c*=1.0-wings(fn.x)*0.75;
    float sunbreak=spot((ray+vec2(0.013,-0.024))*vec2(3.401,5.72));
    c=c*0.75/(1.0+(4.73-1.71*sunbreak)*luma709(c));
    c+=sunColor*smoothstep(0.029,0.155,plate.r)*light*0.023;
    c+=sunColor*spot(ray*vec2(5.3,6.9))*glade*0.034*air;
    c+=sunColor*rim*mask*(0.051+0.133*exp(-distanceToSun*17.0))*breeze;
    float dust=fineDust(metres(q+travel(time)*5.79),time,aa/941.0);
    c+=sunColor*dust*(0.18+0.69*glade)*light;
    // A panoramic screen frames the clear canopy, losing most of
    // the sheltered ferns below. Compensate for that exposure change.
    float exposure=mix(0.817,1.0,smoothstep(0.67,1.36,aspect));
    return c*exposure*(1.0-0.259*smoothstep(2.08,4.97,aspect));
  }
`;
